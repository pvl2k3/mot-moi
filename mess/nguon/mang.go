//go:build !gia

package main

import (
	"context"
	"time"

	"go.mau.fi/mautrix-meta/pkg/connector"
)

// moMang: mạng Facebook thật, qua mautrix-meta.
func moMang() (Mang, error) {
	mc := &connector.MetaConnector{Config: connector.Config{
		DisplaynameTemplate:             `{{or .DisplayName .Username "Người dùng Facebook"}}`,
		MinFullReconnectIntervalSeconds: 3600,
		ForceRefreshIntervalSeconds:     72000,
		CacheConnectionState:            true,
		DisableViewOnce:                 true,
		E2EEBackfill:                    true,
		ThreadBackfill:                  connector.ThreadBackfillConfig{BatchCount: 5, BatchDelay: 2 * time.Second},
	}}
	return mc, mc.Config.PostProcess()
}

// voiMay gắn trình duyệt của lần đăng nhập này để thư viện khai theo.
func voiMay(ctx context.Context, m map[string]string) context.Context {
	if b := docMay(m); b != nil {
		return context.WithValue(ctx, connector.ContextKeyLoginBrowser, b)
	}
	return ctx
}
