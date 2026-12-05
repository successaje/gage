package main

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"golang.org/x/term"
)

const ugnotPerGnot = 1_000_000

// formatGnot renders ugnot as GNOT with up to six decimals and no trailing
// zeros: 1500000 -> "1.5", 1234567000000 -> "1,234,567".
func formatGnot(ugnot int64) string {
	neg := ugnot < 0
	if neg {
		ugnot = -ugnot
	}
	s := commas(ugnot / ugnotPerGnot)
	if frac := ugnot % ugnotPerGnot; frac != 0 {
		s += "." + strings.TrimRight(fmt.Sprintf("%06d", frac), "0")
	}
	if neg {
		s = "-" + s
	}
	return s
}

// parseAmount reads "5gnot", "2.5 GNOT", "1500000ugnot" or a bare number
// (taken as GNOT) and returns ugnot.
func parseAmount(s string) (int64, error) {
	s = strings.ToLower(strings.ReplaceAll(strings.TrimSpace(s), " ", ""))
	s = strings.ReplaceAll(s, ",", "")
	if s == "" {
		return 0, errors.New("amount is required, for example 5gnot")
	}
	if strings.HasSuffix(s, "ugnot") {
		n, err := strconv.ParseInt(strings.TrimSuffix(s, "ugnot"), 10, 64)
		if err != nil || n <= 0 {
			return 0, errors.New("invalid ugnot amount")
		}
		return n, nil
	}
	s = strings.TrimSuffix(s, "gnot")
	whole, frac, _ := strings.Cut(s, ".")
	if whole == "" {
		whole = "0"
	}
	if len(frac) > 6 {
		return 0, errors.New("GNOT has at most 6 decimal places")
	}
	frac += strings.Repeat("0", 6-len(frac))
	w, err1 := strconv.ParseInt(whole, 10, 64)
	f, err2 := strconv.ParseInt(frac, 10, 64)
	if err1 != nil || err2 != nil || w < 0 || w > (1<<62)/ugnotPerGnot {
		return 0, errors.New("invalid amount; use for example 5gnot or 1500000ugnot")
	}
	n := w*ugnotPerGnot + f
	if n <= 0 {
		return 0, errors.New("amount must be positive")
	}
	return n, nil
}

func commas(n int64) string {
	s := strconv.FormatInt(n, 10)
	neg := strings.HasPrefix(s, "-")
	s = strings.TrimPrefix(s, "-")
	out := ""
	for len(s) > 3 {
		out = "," + s[len(s)-3:] + out
		s = s[:len(s)-3]
	}
	if neg {
		s = "-" + s
	}
	return s + out
}

// roughDuration renders a duration with at most two units: "2h 10m".
func roughDuration(d time.Duration) string {
	if d < 0 {
		d = 0
	}
	s := int64(d.Seconds())
	switch {
	case s < 60:
		return fmt.Sprintf("%ds", s)
	case s < 3600:
		return fmt.Sprintf("%dm %ds", s/60, s%60)
	case s < 86400:
		return fmt.Sprintf("%dh %dm", s/3600, s%3600/60)
	}
	return fmt.Sprintf("%dd %dh", s/86400, s%86400/3600)
}

func shortAddr(a string) string {
	if len(a) < 16 {
		return a
	}
	return a[:8] + "…" + a[len(a)-4:]
}

// ---- colour ----

var useColor = term.IsTerminal(int(os.Stdout.Fd())) && os.Getenv("NO_COLOR") == "" && os.Getenv("TERM") != "dumb"

func paint(code, s string) string {
	if !useColor {
		return s
	}
	return "\x1b[" + code + "m" + s + "\x1b[0m"
}

func bold(s string) string  { return paint("1", s) }
func dim(s string) string   { return paint("2", s) }
func ember(s string) string { return paint("38;5;208", s) }
func green(s string) string { return paint("38;5;78", s) }
func red(s string) string   { return paint("38;5;203", s) }
func amber(s string) string { return paint("38;5;214", s) }

func stateLabel(state string) string {
	switch state {
	case "open":
		return ember("OPEN")
	case "expiring":
		return amber("EXPIRING")
	case "broken":
		return red("BROKEN")
	case "held":
		return green("HELD")
	case "pending":
		return dim("PENDING")
	}
	return strings.ToUpper(state)
}

// wrap breaks text into lines of at most width runes, indented.
func wrap(text, indent string, width int) string {
	var out strings.Builder
	line := 0
	for _, w := range strings.Fields(text) {
		n := len([]rune(w))
		if line > 0 && line+1+n > width {
			out.WriteString("\n")
			line = 0
		}
		if line == 0 {
			out.WriteString(indent)
		} else {
			out.WriteString(" ")
			line++
		}
		out.WriteString(w)
		line += n
	}
	return out.String()
}
