package cookies

import (
	"testing"

	"go.mau.fi/mautrix-meta/pkg/messagix/useragent"
)

func TestGetBrowser(t *testing.T) {
	var none *Cookies
	if none.GetBrowser() != useragent.DefaultBrowser || (&Cookies{}).GetBrowser() != useragent.DefaultBrowser {
		t.Fatal("expected default browser")
	}
	b := &useragent.Browser{UserAgent: "x"}
	if (&Cookies{Browser: b}).GetBrowser() != b {
		t.Fatal("expected login browser")
	}
}
