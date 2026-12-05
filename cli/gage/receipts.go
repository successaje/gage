package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// Receipt is everything needed to reveal a commit. The web app imports and
// exports the same JSON. Without the salt a commit can never be revealed, so
// the receipt is written to disk before the commit transaction is sent.
type Receipt struct {
	Version      int    `json:"version"` // always 1
	ChainID      string `json:"chainId"`
	Registry     string `json:"registry"`
	ClaimID      uint64 `json:"claimId"`
	Input        string `json:"input"`
	Salt         string `json:"salt"`
	Hash         string `json:"hash"`
	Challenger   string `json:"challenger"`
	CommitHeight int64  `json:"commitHeight"` // 0 until the commit is in a block
	CreatedAt    string `json:"createdAt"`    // RFC 3339

	file string // where it was loaded from; not serialised
}

// gageHome is where receipts and the fuzz cache live.
func gageHome() string {
	if h := os.Getenv("GAGE_HOME"); h != "" {
		return h
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return ".gage"
	}
	return filepath.Join(home, ".gage")
}

func receiptDir(chainID string) string {
	return filepath.Join(gageHome(), "receipts", chainID)
}

func newReceipt(cfg *config, id uint64, input, salt, challenger string) *Receipt {
	return &Receipt{
		Version:    1,
		ChainID:    cfg.chainID,
		Registry:   cfg.registry,
		ClaimID:    id,
		Input:      input,
		Salt:       salt,
		Hash:       commitHash(input, salt, challenger, id),
		Challenger: challenger,
		CreatedAt:  time.Now().UTC().Format(time.RFC3339),
	}
}

// validate checks a receipt is complete and that its hash matches its
// contents, so a damaged or edited file is caught before a reveal.
func (r *Receipt) validate() error {
	switch {
	case r.Version != 1:
		return fmt.Errorf("unsupported receipt version %d", r.Version)
	case r.ClaimID == 0 || r.Salt == "" || r.Challenger == "" || r.ChainID == "" || r.Registry == "":
		return errors.New("receipt is incomplete")
	case r.Hash != commitHash(r.Input, r.Salt, r.Challenger, r.ClaimID):
		return errors.New("receipt hash does not match its input, salt, challenger and claim")
	}
	return nil
}

// save writes the receipt with owner-only permissions.
func (r *Receipt) save() error {
	if r.file == "" {
		dir := receiptDir(r.ChainID)
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return err
		}
		r.file = filepath.Join(dir, fmt.Sprintf("%d-%s.json", r.ClaimID, r.Hash[:8]))
	}
	b, err := json.MarshalIndent(r, "", "  ")
	if err != nil {
		return err
	}
	tmp := r.file + ".tmp"
	if err := os.WriteFile(tmp, append(b, '\n'), 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, r.file)
}

func loadReceipt(file string) (*Receipt, error) {
	b, err := os.ReadFile(file)
	if err != nil {
		return nil, err
	}
	var r Receipt
	if err := json.Unmarshal(b, &r); err != nil {
		return nil, fmt.Errorf("%s is not a receipt: %w", file, err)
	}
	if err := r.validate(); err != nil {
		return nil, fmt.Errorf("%s: %w", file, err)
	}
	r.file = file
	return &r, nil
}

// loadReceipts returns the valid receipts for a chain, oldest first.
func loadReceipts(chainID string) ([]*Receipt, error) {
	entries, err := os.ReadDir(receiptDir(chainID))
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var out []*Receipt
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".json") {
			continue
		}
		r, err := loadReceipt(filepath.Join(receiptDir(chainID), e.Name()))
		if err != nil {
			fmt.Fprintln(os.Stderr, "warning:", err)
			continue
		}
		out = append(out, r)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].CreatedAt < out[j].CreatedAt })
	return out, nil
}

// Commit mirrors one entry of the registry's GetCommits JSON.
type Commit struct {
	Claim        uint64 `json:"claim"`
	Challenger   string `json:"challenger"`
	Hash         string `json:"hash"`
	Height       int64  `json:"height"`
	RevealFrom   int64  `json:"revealFrom"`
	RevealUntil  int64  `json:"revealUntil"`
	RevealHeight int64  `json:"revealHeight"`
	Status       string `json:"status"` // pending, held, broke, expired
}

// findCommit looks up the on-chain commit for a receipt, or nil.
func (c *chain) findCommit(r *Receipt) (*Commit, error) {
	for offset := 0; ; offset += 100 {
		var page struct {
			Total int      `json:"total"`
			Items []Commit `json:"items"`
		}
		if err := c.evalJSON(fmt.Sprintf("GetCommits(%d,%d,100)", r.ClaimID, offset), &page); err != nil {
			return nil, err
		}
		for i := range page.Items {
			if page.Items[i].Hash == r.Hash {
				return &page.Items[i], nil
			}
		}
		if offset+100 >= page.Total {
			return nil, nil
		}
	}
}
