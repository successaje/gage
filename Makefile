# Gage: development tasks. Run `make help` for the list.

SHELL := /bin/bash
# Some gno installs carry a stale built-in root; always pass the real one.
export GNOROOT ?= $(shell gno env GNOROOT 2>/dev/null)
RPC ?= 127.0.0.1:26657

.PHONY: help dev chain seed settle-demo test test-gno test-cli test-web e2e lint fmt build-cli deploy-local deploy-testnet

help: ## Show this help
	@grep -E '^[a-z0-9-]+:.*##' $(MAKEFILE_LIST) | sed -E 's/:.*## /\t/' | sort

dev: build-cli ## Local chain + seeded example claims + web app on :3000
	@( cd gno && exec gnodev local -empty-blocks -empty-blocks-interval 1 ) & CHAIN=$$!; \
	trap 'kill $$CHAIN 2>/dev/null' EXIT INT TERM; \
	echo "Waiting for the chain on $(RPC)..."; \
	for i in $$(seq 1 60); do curl -sf http://$(RPC)/status >/dev/null && break; sleep 1; done; \
	curl -sf http://$(RPC)/status >/dev/null || { echo "gnodev did not start"; exit 1; }; \
	scripts/seed.sh; \
	cd web && npm run dev

chain: ## Local chain only (gnodev, with gnoweb on :8888)
	cd gno && gnodev local -empty-blocks -empty-blocks-interval 1

seed: build-cli ## Stake on the example claims of a running local chain
	scripts/seed.sh

settle-demo: build-cli ## Settle the short-lived example once it has expired (local chain)
	scripts/settle-demo.sh

test: test-gno test-cli test-web ## Every unit test

test-gno: ## Gno packages and realms
	cd gno && gno test ./...

test-cli: ## CLI unit tests
	cd cli/gage && go test .

test-web: ## Web unit tests and type check
	cd web && npm test && npm run typecheck

e2e: ## Playwright end-to-end tests (needs `make chain` and `make seed`)
	cd web && npm run e2e

lint: ## Linters and format checks
	cd gno && gno lint ./...
	@out="$$(gofmt -l cli/gage)"; if [ -n "$$out" ]; then echo "gofmt needed:"; echo "$$out"; exit 1; fi
	cd cli/gage && go vet .
	cd web && npm run lint && npm run format:check

fmt: ## Format everything
	cd gno && gno fmt -w ./...
	gofmt -w cli/gage
	cd web && npm run format

build-cli: ## Build the CLI to bin/gage
	@mkdir -p bin
	cd cli/gage && go build -o ../../bin/gage .

deploy-local: ## Nothing to do: gnodev loads the gno/ workspace by itself
	@echo "gnodev loads every package under gno/ at startup and reloads on change. Run 'make chain'."

deploy-testnet: ## Deploy to Onyx: make deploy-testnet KEY=<gnokey key name>
	KEY="$(KEY)" scripts/deploy-testnet.sh
