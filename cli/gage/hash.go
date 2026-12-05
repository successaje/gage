package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"strconv"
)

// commitHash must equal gno.land/p/gage/gage.CommitHash: the hex SHA-256 of
//
//	"gage/v1|" len(input):input "|" len(salt):salt "|" len(addr):addr "|" claimID
func commitHash(input, salt, challenger string, claimID uint64) string {
	pre := "gage/v1|" +
		strconv.Itoa(len(input)) + ":" + input + "|" +
		strconv.Itoa(len(salt)) + ":" + salt + "|" +
		strconv.Itoa(len(challenger)) + ":" + challenger + "|" +
		strconv.FormatUint(claimID, 10)
	sum := sha256.Sum256([]byte(pre))
	return hex.EncodeToString(sum[:])
}

// newSalt returns 32 random hex characters (128 bits).
func newSalt() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
