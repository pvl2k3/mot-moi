package main

import (
	"context"
	"html"
	"regexp"
	"strconv"
	"strings"

	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/event"
	"maunium.net/go/mautrix/id"

	"go.mau.fi/mautrix-meta/pkg/msgconv"
)

// suTu đổi một sự kiện của cầu thành việc báo cho app. nil = không có gì để báo.
func (m *May) suTu(ctx context.Context, r id.RoomID, p *phong, acc, cuoc, uid string, toi bool, ma id.EventID, loai event.Type, c *event.Content, ts int64, x *bridgev2.MatrixSendExtra) map[string]any {
	goc := map[string]any{"acc": acc, "conv": cuoc, "uid": uid, "toi": toi, "ts": ts}
	switch loai {
	case event.EventMessage, event.EventSticker:
		nd, ok := c.Parsed.(*event.MessageEventContent)
		if !ok {
			return nil
		}
		_, chu := tachPhong(r)
		if rel := nd.RelatesTo; rel != nil && rel.Type == event.RelReplace && rel.EventID != "" {
			moi := nd
			if nd.NewContent != nil {
				moi = nd.NewContent
			}
			goc["viec"], goc["mid"] = "sua", midCua(rel.EventID)
			dich(goc, moi, c.Raw, loai)
			return goc
		}
		goc["viec"], goc["mid"], goc["nhom"] = "tin", midCua(ma), p.Nhom
		goc["ai"], _ = m.tenNguoi(ctx, uid)
		dich(goc, nd, c.Raw, loai)
		if rel := nd.RelatesTo; rel != nil {
			if e := rel.GetNonFallbackReplyTo(); e != "" {
				goc["tl"] = midCua(e)
			}
		}
		if c.Raw[msgconv.SilentMessageKey] == true {
			goc["im"] = true // người gửi chọn không báo: vẫn là tin mới, vẫn tính là nhắc tới mình, chỉ không hiện thông báo
		}
		if nd.Mentions != nil {
			for _, u := range nd.Mentions.UserIDs {
				if u == mxCho(acc) || u == mxNguoi(networkid.UserID(chu)) {
					goc["nhac"] = true
				}
			}
			if nd.Mentions.Room {
				goc["nhac"] = true
			}
		}
		return goc
	case event.EventReaction:
		rc, ok := c.Parsed.(*event.ReactionEventContent)
		if !ok {
			return nil
		}
		goc["viec"], goc["mid"], goc["icon"] = "cx", midCua(rc.RelatesTo.EventID), rc.RelatesTo.Key
		goc["ai"], _ = m.tenNguoi(ctx, uid)
		return goc
	case event.EventRedaction:
		rc, ok := c.Parsed.(*event.RedactionEventContent)
		if !ok {
			return nil
		}
		if tin, nguoi, ok := tachCx(rc.Redacts); ok {
			_, chu := tachPhong(r)
			goc["viec"], goc["mid"], goc["icon"] = "cx", midCua(id.EventID(tin)), ""
			goc["uid"], goc["toi"] = nguoi, nguoi == chu
			return goc
		}
		goc["viec"], goc["mid"] = "xoa", midCua(rc.Redacts)
		if rc.Reason == "Message disappeared" {
			goc["het"] = true
		}
		return goc
	}
	return nil
}

// dich đổi nội dung tin. loai: text, photo, video, gif, voice, audio, file, sticker, loc, call, note.
func dich(su map[string]any, nd *event.MessageEventContent, raw map[string]any, loai event.Type) {
	su["loai"], su["chu"] = "text", nd.Body
	tep := func(l string) {
		su["loai"], su["chu"] = l, nd.GetCaption()
		t := map[string]any{"id": maTep(nd.URL), "ten": nd.GetFileName()}
		if i := nd.Info; i != nil {
			t["mime"], t["size"] = i.MimeType, int64(i.Size)
			if i.Width > 0 && i.Height > 0 {
				t["w"], t["h"] = int(i.Width), int(i.Height)
			}
			if i.Duration > 0 {
				t["dai"] = int(i.Duration)
			}
		}
		su["tep"] = t
	}
	if loai == event.EventSticker {
		tep("sticker")
		return
	}
	switch nd.MsgType {
	case event.MsgNotice:
		dichGhiChu(su, nd.Body, raw)
	case event.MsgImage:
		tep("photo")
	case event.MsgVideo:
		if nd.Info != nil && nd.Info.MauGIF {
			tep("gif")
		} else {
			tep("video")
		}
	case event.MsgAudio:
		if nd.MSC3245Voice != nil {
			tep("voice")
		} else {
			tep("audio")
		}
	case event.MsgFile:
		tep("file")
	case event.MsgLocation:
		su["loai"] = "loc"
		if la, lo, ok := toaDo(nd.GeoURI); ok {
			su["geo"] = map[string]any{"lat": la, "lon": lo}
		}
		if strings.HasPrefix(nd.Body, "Live location sharing started") {
			su["chu"] = "Đang chia sẻ vị trí trực tiếp"
		}
		su["chu"] = strings.TrimSpace(su["chu"].(string))
	default:
		if a := nd.BeeperActionMessage; a != nil && a.Type == event.BeeperActionMessageCall {
			su["loai"] = "call"
			su["goi"] = map[string]any{"video": a.CallType == event.BeeperActionMessageCallTypeVideo, "nho": goiNho.MatchString(nd.Body)}
			return
		}
		if strings.HasPrefix(nd.FormattedBody, "<blockquote>Reply to") && strings.Contains(nd.FormattedBody, "Facebook story") {
			su["story"] = true
			if k := hrefRe.FindStringSubmatch(nd.FormattedBody); k != nil {
				su["mo"] = html.UnescapeString(k[1])
			}
		}
		if nd.Body == "Bumped a message" {
			su["chu"] = "Đã nhắc lại tin này"
		}
		for _, l := range nd.BeeperLinkPreviews {
			if l == nil || l.CanonicalURL == "" && l.MatchedURL == "" {
				continue
			}
			u := l.CanonicalURL
			if u == "" {
				u = l.MatchedURL
			}
			k := map[string]any{"url": u, "ten": l.Title, "mota": l.Description}
			if l.ImageURL != "" {
				k["anh"] = maTep(l.ImageURL)
			}
			su["link"] = k
			break
		}
	}
	if u, _ := raw["external_url"].(string); u != "" {
		su["mo"] = u
	}
}

var (
	goiNho  = regexp.MustCompile(`(?i)missed|nhỡ|bỏ lỡ`)
	toaDoRe = regexp.MustCompile(`^geo:(-?[0-9.]+),(-?[0-9.]+)`)
	hrefRe  = regexp.MustCompile(`href="([^"]+)"`)
	urlRe   = regexp.MustCompile(`https?://[^\s]+`)
	tuXoa   = regexp.MustCompile(`(?i)disappearing message`)
)

func toaDo(u string) (lat, lon float64, ok bool) {
	k := toaDoRe.FindStringSubmatch(u)
	if k == nil {
		return
	}
	lat, e1 := strconv.ParseFloat(k[1], 64)
	lon, e2 := strconv.ParseFloat(k[2], 64)
	return lat, lon, e1 == nil && e2 == nil
}

// Câu cầu nối tự viết bằng tiếng Anh, đổi sang tiếng Việt.
func dichGhiChu(su map[string]any, chu string, raw map[string]any) {
	su["loai"] = "note"
	if raw["fi.mau.meta.undecryptable"] == true {
		su["chu"], su["cho"] = "Tin mã hoá chưa mở được, đang chờ máy người gửi gửi lại.", true
		return
	}
	co := func(ds ...string) bool {
		for _, d := range ds {
			if strings.HasPrefix(chu, d) {
				return true
			}
		}
		return false
	}
	if u := urlRe.FindString(chu); u != "" {
		su["mo"] = u
	}
	switch {
	case strings.Contains(chu, "can only be viewed once"), strings.Contains(chu, "can only be viewed twice"), strings.Contains(chu, "can only be replayed"), strings.Contains(chu, "view once"):
		su["chu"] = "Ảnh hoặc video chỉ xem được một lần. Mở Messenger trên điện thoại để xem."
	case co("Took a screenshot"):
		su["chu"] = "Đã chụp màn hình cuộc trò chuyện."
	case co("Recorded the screen"):
		su["chu"] = "Đã quay màn hình cuộc trò chuyện."
	case co("Unsupported", "Unrecognized", "Unknown", "Please open"):
		su["chu"] = "Loại tin này app chưa đọc được. Mở Messenger để xem."
	case co("Failed to", "Too large", "Couldn't", "Error"), strings.Contains(chu, "too large"):
		su["chu"] = "Không lấy được tệp trong tin này. Mở Messenger để xem."
	case tuXoa.MatchString(chu):
		su["chu"] = dichTuXoa(chu)
	}
}

var gioRe = regexp.MustCompile(`(\d+)\s*(second|minute|hour|day|week)s?`)

func dichTuXoa(chu string) string {
	k := gioRe.FindAllStringSubmatch(chu, -1)
	if k == nil {
		return "Đã tắt chế độ tin tự xoá."
	}
	ten := map[string]string{"second": "giây", "minute": "phút", "hour": "giờ", "day": "ngày", "week": "tuần"}
	var ds []string
	for _, x := range k {
		ds = append(ds, x[1]+" "+ten[x[2]])
	}
	return "Đã bật tin tự xoá sau " + strings.Join(ds, " ") + "."
}
