# Research notes

What we verified about Gno before and while writing Gage. Everything here was
checked against **Gno v1.8.0**, the version installed on the development
machine (`gno env GNOROOT` points at its source), either by reading the docs
and source shipped with that version or by running code on a local `gnodev`
chain. Where a section says "measured", the numbers come from our own runs.

Links go to the same files in the Gno repository. The rendered docs are at
<https://docs.gno.land>.

Later design choices refer back to these sections by number. They are recorded
in [decisions.md](decisions.md).

## 1. Networks

Source: [docs/resources/gnoland-networks.md](https://github.com/gnolang/gno/blob/master/docs/resources/gnoland-networks.md)

| Network | Chain ID | RPC | Notes |
|---|---|---|---|
| Mainnet | `gnoland-1` | `https://rpc.gno.land:443` | Launched 2026-09-12. Transfers start locked. No faucet. |
| Onyx / Test17 | `onyx-1` | `https://rpc.onyx.testnets.gno.land:443` | Current testnet, launched 2026-09-28. Runs mainnet's code. Has a faucet and open transfers. |
| Staging | `staging` | `https://rpc.staging.gno.land:443` | Rolling chain rebuilt from `master`. State is best effort. |
| Local | `dev` | `http://127.0.0.1:26657` | `gnodev`. |

Consequences for Gage:

- The hackathon brief named `onyx-1`. That is still the current testnet.
- Gage moves GNOT between accounts, so it cannot work on mainnet while
  transfers are locked. Testnet first; mainnet is on the roadmap.
- WebSocket endpoints exist (`wss://<rpc>/websocket`) but serve the same
  request and response methods as HTTP. **There is no event subscription**
  (see section 7).

## 2. Interrealm rules (v2)

Source: [docs/resources/gno-interrealm-v2.md](https://github.com/gnolang/gno/blob/master/docs/resources/gno-interrealm-v2.md).
The older `gno-interrealm.md` is marked outdated in v1.8.0.

- A **crossing function** is declared with `cur realm` as its first parameter:
  `func Stake(cur realm, id uint64, expiry int64)`. Only crossing functions of
  `/r/` packages can be called by a transaction (`MsgCall`).
- Another realm calls it with `fn(cross(cur), ...)`. That shifts the realm
  context, so inside the callee `cur.Previous()` is the caller.
- `cur.Previous().IsUserCall()` is true only for a plain user transaction.
  `IsUser()` is also true for `maketx run` scripts.
- A realm's `init` may take the realm too: `func init(cur realm)`. It can make
  cross calls, which is how a claim realm registers itself when it is deployed.
  (Pattern seen in `examples/gno.land/r/demo/defi/foo20`.)
- `realm` values cannot be stored. To remember a caller, store its address or
  package path.
- **Borrow rules** decide whose storage authority a function body runs with:
  1. Code declared in a realm `/r/X` always runs with `/r/X`'s authority, no
     matter who calls it.
  2. A `/p/` or stdlib *method* called on an object allocated by another realm
     runs with that realm's authority.
  3. A *closure* runs with the authority of the realm in which it was
     created, wherever it is stored and whoever calls it.
- Objects are stamped with the realm that allocated them. A value read from
  another realm is read-only.
- `/p/` packages cannot import `/r/` packages and keep no state after `init`.

We confirmed rules 1 and 3 with a spike on gnodev before designing the
registry: a closure created by a `/p/` function while the claim realm was
running is later executed by the registry with the claim realm's authority.

## 3. Panics and realm boundaries

Source: section 9 of the interrealm v2 spec, and
[docs/resources/gno-security-guide.md](https://github.com/gnolang/gno/blob/master/docs/resources/gno-security-guide.md) section 6.1.

- Inside one realm context, `panic` and `recover` behave as in Go.
- **A panic that unwinds across a realm boundary aborts the whole
  transaction.** A `defer`/`recover` in the calling realm does not catch it.
- `revive(fn)` can catch such a panic, but it is enabled only in tests.
- Running out of gas also aborts the transaction and cannot be caught.

So a registry that calls a claim function declared in another realm cannot
recover that function's panic. The recovery has to happen on the claim's side
of the boundary. This drives decision 1.

## 4. Coins: the banker

Source: [gnovm/stdlibs/chain/banker/banker.gno](https://github.com/gnolang/gno/blob/master/gnovm/stdlibs/chain/banker/banker.gno),
[docs/resources/effective-gno.md](https://github.com/gnolang/gno/blob/master/docs/resources/effective-gno.md) ("Verifying inbound Coin payments").

- The banker lives in the `chain/banker` package. `chain` holds `Coin`,
  `Coins`, `Emit` and `PackageAddress`.
- A realm spends its own coins with
  `banker.NewBanker(banker.BankerTypeRealmSend, cur)` and
  `SendCoins(cur.Address(), to, coins)`. The `cur` value is the authorisation.
- Reading balances needs no authority: `banker.NewReadonlyBanker()`.
- Coins attached to a transaction (`-send`) are moved to the realm before the
  function runs. `unsafe.OriginSend()` (package `chain/runtime/unsafe`) reports
  them. It reports the coins of the *original* transaction, so a function that
  trusts it must also require `cur.Previous().IsUserCall()`. Otherwise a
  script or a wrapper realm could keep the coins and still pass the check.

## 5. Render and gnoweb

Source: [docs/users/explore-with-gnoweb.md](https://github.com/gnolang/gno/blob/master/docs/users/explore-with-gnoweb.md),
`examples/gno.land/p/nt/svg/v0`.

- gnoweb shows the Markdown returned by a realm's `Render(path string) string`.
  The URL `/r/ns/realm:some/path` calls `Render("some/path")`.
- `$source` after a realm path opens gnoweb's source view.
- Rendered pages load images only from gnoweb's own assets and from `data:`
  SVG URIs. Raw HTML is off by default. An inline SVG is therefore embedded as
  `![alt](data:image/svg+xml;base64,...)`.
- A Render path can also return a raw SVG string. gnoweb will not display it
  as an image, but any client can fetch it with `vm/qrender`. The web app
  serves the badge that way.

## 6. Queries

Source: [docs/builders/query-state-api.md](https://github.com/gnolang/gno/blob/master/docs/builders/query-state-api.md),
[docs/resources/rpc-endpoints.md](https://github.com/gnolang/gno/blob/master/docs/resources/rpc-endpoints.md).

All are ABCI queries (`abci_query` over JSON-RPC), read-only and free:

| Path | Data | Returns |
|---|---|---|
| `vm/qeval` | `<pkgpath>.<expression>` | printed values, e.g. `("text" string)` |
| `vm/qrender` | `<pkgpath>:<path>` | the Render output |
| `vm/qfile` | `<pkgpath>` or `<pkgpath>/<file>` | file list, or one file's content |
| `vm/qeval_json`, `vm/qpkg_json`, `vm/qobject_json`, `vm/qtype_json` | | Amino JSON |
| `bank/balances/<addr>` | | balances |

- `vm/qeval` can call any exported non-crossing function with literal
  arguments. Gage's "try it" console is exactly that: `Try(id, "input")`.
- Strings come back in Go syntax, so a client has to unquote them.
- `vm/qfile` is what makes "the claim is its source" checkable by anyone: the
  code of every deployed package can be read from the chain.
- The local node answers browser requests with
  `Access-Control-Allow-Origin: *` (measured), so a web page can query it
  directly.

## 7. Events

Source: [gnovm/stdlibs/chain/emit_event.gno](https://github.com/gnolang/gno/blob/master/gnovm/stdlibs/chain/emit_event.gno),
[docs/builders/rpc-clients.md](https://github.com/gnolang/gno/blob/master/docs/builders/rpc-clients.md).

- A realm emits an event with `chain.Emit(type, key, value, ...)`. Events are
  part of the transaction result.
- The RPC interface is request and response only. Following events means
  polling or running an indexer such as
  [gnolang/tx-indexer](https://github.com/gnolang/tx-indexer).

## 8. Gas

Source: [docs/resources/gas-fees.md](https://github.com/gnolang/gno/blob/master/docs/resources/gas-fees.md),
and a search of `gnovm/stdlibs`.

- A transaction declares `--gas-wanted` and pays `--gas-fee` in full, even if
  it fails after inclusion.
- **Realm code cannot read gas usage.** No standard library package exposes
  the gas meter. A realm cannot give a callee a gas budget either.
- Measured on gnodev with the example claims: `Stake` and `Commit` use about
  7 million gas each, a `Reveal` that holds 9 to 10 million, a `Reveal` that
  breaks about 11 million.

## 9. Storage deposit

Source: [docs/resources/storage-deposit.md](https://github.com/gnolang/gno/blob/master/docs/resources/storage-deposit.md).

A transaction that grows a realm's storage locks a deposit from the caller, in
addition to the gas fee. Measured on gnodev:

| Call | Storage added | Deposit |
|---|---|---|
| `Stake` | 2,124 bytes | 212,400 ugnot |
| `Commit` | 2,706 bytes | 270,600 ugnot |
| `Reveal` that breaks | 3,184 bytes | 318,400 ugnot |

That is 100 ugnot per byte on gnodev. The rate is a chain parameter and may
differ on other networks. The interfaces mention this cost wherever they
explain what a transaction will take from the user.

## 10. Deploying and calling

Source: [docs/users/interact-with-gnokey.md](https://github.com/gnolang/gno/blob/master/docs/users/interact-with-gnokey.md),
[docs/resources/configuring-gno-projects.md](https://github.com/gnolang/gno/blob/master/docs/resources/configuring-gno-projects.md).

- Deploy: `gnokey maketx addpkg -pkgpath <path> -pkgdir <dir> -gas-fee ...
  -gas-wanted ... -broadcast -chainid <id> -remote <rpc> <key>`.
- Call: `gnokey maketx call -pkgpath <path> -func <Name> -args ... -send
  <coins> ...`.
- A package has a `gnomod.toml` with `module = "<pkgpath>"` and `gno = "0.9"`.
  The module path must equal the deployment path.
- A package can only be deployed under a namespace its deployer controls. On
  the public networks that is the deployer's own address (`gno.land/r/g1.../`)
  or a registered name.
- A `private = true` package can be re-uploaded and its values cannot be
  stored elsewhere. Claim realms must not be private.

## 11. gnodev

Source: [docs/resources/gnodev.md](https://github.com/gnolang/gno/blob/master/docs/resources/gnodev.md).

- `gnodev local` runs an in-memory chain (chain id `dev`, RPC on
  `127.0.0.1:26657`, gnoweb on `127.0.0.1:8888`). It loads the workspace it is
  started in (a directory with `gnowork.toml`) and reloads on file changes.
  Packages from the Gno `examples/` folder load on demand.
- It funds a well-known development account,
  `g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5`, and prints its mnemonic at
  startup. Packages in the workspace are deployed by that account.
- `-empty-blocks -empty-blocks-interval 1` produces a block every second,
  which Gage needs because its timing is in blocks.
- On our machine `gnodev` failed with `failed loading stdlib "errors"` until
  `GNOROOT` was set explicitly (`GNOROOT="$(gno env GNOROOT)"`). The Makefile
  always sets it.

## 12. Testing with `gno test`

Source: [docs/resources/gno-testing.md](https://github.com/gnolang/gno/blob/master/docs/resources/gno-testing.md),
`gnovm/tests/stdlibs/testing`.

- A test that calls crossing functions is declared
  `func TestX(cur realm, t *testing.T)`.
- `testing.SetRealm(testing.NewUserRealm(addr))` sets the caller,
  `testing.SetOriginSend`, `testing.IssueCoins` and `testing.SkipHeights`
  control coins and block height.
- Two things we learned the hard way:
  - `testing.SetRealm` applies to the frame that calls it. Setting the caller
    inside a helper function has no effect on a call made by the test.
  - Bank balances are reset between test functions while realm state persists
    for the whole package run. Balance assertions must stay inside one test.
- `uassert.AbortsWithMessage` (from `gno.land/p/nt/uassert/v0`) asserts that a
  cross call aborts with a given message.

## 13. Wallet: Adena

Source: <https://docs.adena.app/integrations/> (pages "Establish connection",
"Get account info", "Get network info", "Sign and send a transaction",
"Switch network", "Add a custom network", "Errors").

- The extension injects an `adena` object with `AddEstablish(name)`,
  `GetAccount()`, `GetNetwork()`, `SwitchNetwork(chainId)`,
  `AddNetwork({chainId, rpcUrl, chainName})`, `DoContract(request)` and
  `On("changedAccount" | "changedNetwork", cb)`.
- Every method resolves to `{ code, status, type, message, data }` with
  `status` `"success"` or `"failure"`. The docs say to branch on `type`, for
  example `ALREADY_CONNECTED`, `WALLET_LOCKED`, `TRANSACTION_REJECTED`,
  `TRANSACTION_FAILED` (with `data.log`).
- `DoContract` takes `{ messages: [{ type, value }], memo? }`:
  - call: `type: "/vm.m_call"`, `value: { caller, send, pkg_path, func, args }`
  - deploy: `type: "/vm.m_addpkg"`,
    `value: { creator, deposit, package: { name, path, files: [{ name, body }] } }`
- A successful `DoContract` returns `data: { hash, height, ... }`.
- `gasFee` and `gasWanted` are not documented for `DoContract`; the wallet
  chooses them. We have not been able to test against a live Adena install
  from this environment. The adapter follows the documentation and is listed
  as unverified in [submission.md](submission.md).

## 14. JavaScript clients

- `@gnolang/tm2-js-client` 4.0.0 and `@gnolang/gno-js-client` 4.0.0.
  `GnoWallet.fromMnemonic`, `wallet.connect(new GnoJSONRPCProvider(rpc))`,
  `callMethod(path, func, args, endpoint, funds, maxDeposit, fee)` and
  `deployPackage(pkg, endpoint, ...)` sign and broadcast in the browser.
- The web app uses them only for the local development wallet. Reads use
  plain `fetch` against the JSON-RPC endpoint.

## 15. Go client

- `github.com/gnolang/gno/gno.land/pkg/gnoclient` provides `QEval`, `Render`,
  `Call`, and signers from a gnokey keybase or from a mnemonic held in
  memory. The CLI is built on it.

## Notes from building the web client

- The `status` JSON-RPC method takes one optional parameter (`heightGte`). Over
  HTTP POST it refuses an empty positional list (`"params": []` gives
  `Invalid params: expected 1 parameters ([heightGte]), got 0`); an empty
  object (`"params": {}`) works. Found with the end-to-end tests on gnodev,
  Gno v1.8.0.
- `vm/qeval` responses do not report gas used, so a client cannot show the gas
  cost of a check from a query alone.
- A transaction lands a block or two after the height a client last read.
  Clients that turn "open for N blocks" into an absolute expiry add a small
  margin, otherwise a stake for exactly `MinDuration` blocks is refused.
