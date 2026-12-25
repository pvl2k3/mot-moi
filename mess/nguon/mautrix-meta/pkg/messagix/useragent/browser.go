package useragent

// Browser describes the browser that the session cookies were created in, so
// that later requests with the same session identify themselves the same way.
type Browser struct {
	UserAgent       string `json:"ua"`
	SecCHUA         string `json:"ch_ua,omitempty"`
	FullVersionList string `json:"full,omitempty"`
	Platform        string `json:"platform,omitempty"`
	PlatformVersion string `json:"platform_version,omitempty"`
	Name            string `json:"name,omitempty"`
	OS              string `json:"os,omitempty"`
}

// DefaultBrowser is used for sessions that don't have a known login browser.
var DefaultBrowser = &Browser{
	UserAgent:       UserAgent,
	SecCHUA:         SecCHUserAgent,
	FullVersionList: SecCHFullVersionList,
	Platform:        SecCHPlatform,
	PlatformVersion: SecCHPlatformVersion,
	Name:            BrowserName,
	OS:              OSName,
}
