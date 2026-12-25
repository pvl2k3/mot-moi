package main

import (
	"regexp"
	"strings"

	"go.mau.fi/mautrix-meta/pkg/messagix/useragent"
)

// Phiên Facebook sinh ra ở trình duyệt nào thì cầu phải khai đúng trình duyệt đó. Cùng một phiên mà lúc là
// Chrome trên Windows, lúc là Chrome trên Linux thì với Facebook giống như phiên bị người khác lấy mất.

var (
	uaDung = regexp.MustCompile(`^Mozilla/5\.0 \([ -~]{5,80}\) AppleWebKit/537\.36 \(KHTML, like Gecko\) Chrome/(\d{2,3})\.[\d.]{3,20} Safari/537\.36( Edg/[\d.]{3,20})?$`)
	chDung = regexp.MustCompile(`^("[ -~]{1,40}";v="[\d.]{1,20}"(, )?){1,5}$`)
	osDung = regexp.MustCompile(`^"(Windows|macOS|Linux|Chrome OS)"$`)
	soDung = regexp.MustCompile(`^"[\d.]{0,20}"$`)
)

// docMay: những gì trình duyệt tự khai lúc đăng nhập. Không phải Chrome, Edge trên máy tính, hoặc thiếu mục
// chính, thì trả về nil: đi thẳng thì cầu dùng cách khai mặc định của thư viện, đi qua máy tính thì vao từ chối.
func docMay(m map[string]string) *useragent.Browser {
	b := &useragent.Browser{
		UserAgent: m["ua"], SecCHUA: m["ch"], Platform: m["os"],
		FullVersionList: m["day"], PlatformVersion: m["osban"], Name: "Chrome",
	}
	x := uaDung.FindStringSubmatch(b.UserAgent)
	if x == nil || strings.Contains(b.UserAgent, "Mobile") || !chDung.MatchString(b.SecCHUA) || !osDung.MatchString(b.Platform) ||
		!strings.Contains(b.SecCHUA, `"Chromium";v="`+x[1]+`"`) {
		return nil
	}
	if !chDung.MatchString(b.FullVersionList) {
		b.FullVersionList = b.SecCHUA
	}
	if !soDung.MatchString(b.PlatformVersion) {
		b.PlatformVersion = `""`
	}
	if x[2] != "" {
		b.Name = "Edge"
	}
	b.OS = strings.Trim(b.Platform, `"`)
	return b
}
