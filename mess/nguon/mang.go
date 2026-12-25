//go:build !gia

package main

import (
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
