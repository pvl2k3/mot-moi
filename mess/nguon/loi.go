package main

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"go.mau.fi/util/l10n"
	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/status"

	"go.mau.fi/mautrix-meta/pkg/connector"
	"go.mau.fi/mautrix-meta/pkg/messagix/httpclient"
)

// loiNguoi là lỗi viết sẵn cho người đọc. Mọi lỗi khác chỉ ghi vào nhật ký.
type loiNguoi struct{ chu string }

func (l loiNguoi) Error() string { return l.chu }
func loi(chu string) error       { return loiNguoi{chu} }

// ---- trạng thái nối ----

const (
	loiDangNhapLai = "Facebook đã kết thúc phiên này. Đăng nhập lại để nối tiếp."
	loiXacMinh     = "Facebook đòi xác minh tài khoản. Mở facebook.com, làm theo hướng dẫn ở đó, rồi quay lại đây đăng nhập lại."
)

// dichTT: st là ok | noi | dut | mat | loi (cùng bộ chữ với các nguồn khác trong app).
func dichTT(s *status.BridgeState) map[string]any {
	x := map[string]any{}
	switch s.StateEvent {
	case status.StateConnected, status.StateBackfilling:
		x["st"] = "ok"
	case status.StateConnecting, status.StateStarting, status.StateRunning:
		x["st"] = "noi"
	case status.StateTransientDisconnect:
		x["st"], x["loi"] = "dut", "Mất nối với Messenger, đang tự nối lại."
	case status.StateBadCredentials:
		x["st"], x["loi"] = "mat", loiDangNhapLai
		switch s.Error {
		case connector.FBChallengeRequired, connector.FBCheckpointRequired, connector.FBConsentRequired:
			x["loi"], x["xacminh"] = loiXacMinh, true
			if u, _ := s.Info["open_url"].(string); strings.HasPrefix(u, "https://") {
				x["mo"] = u
			}
		case connector.FBAccountSuspended:
			x["loi"] = "Facebook báo tài khoản này đang bị khoá. Mở facebook.com để xem lý do và khiếu nại."
		}
	case status.StateLoggedOut:
		x["st"] = "chua"
	default:
		x["st"], x["loi"] = "dut", "Messenger đang lỗi, app sẽ tự thử lại."
		if s.Error != "" {
			x["ma"] = string(s.Error)
		}
	}
	return x
}

// ---- gửi không được ----

var cauGui = []struct{ co, chu string }{
	{"not connected to Facebook", "Messenger đang mất nối. Đợi nối lại rồi gửi lại."},
	{"no response from Facebook", "Facebook không trả lời, không rõ tin đã đi chưa. Kiểm tra trong Messenger trước khi gửi lại."},
	{"didn't confirm that the message was sent", "Facebook không xác nhận tin đã gửi, không rõ tin đã đi chưa. Kiểm tra trong Messenger trước khi gửi lại."},
	{"rate limited by Facebook", "Facebook chặn vì gửi quá nhiều trong thời gian ngắn. Đợi vài phút rồi gửi lại."},
	{"logged out of Facebook", loiDangNhapLai},
	{"check your account on the website", loiXacMinh},
	{"you don't have permission", "Facebook không cho gửi vào cuộc trò chuyện này."},
	{"rejected by Facebook", "Facebook từ chối tin này. Nếu lặp lại, mở Facebook xem tài khoản có thông báo gì không."},
	{"failed to reach Facebook", "Không tới được Facebook, không rõ tin đã đi chưa. Kiểm tra trong Messenger trước khi gửi lại."},
	{"failed to reupload media", "Không tải được tệp lên Facebook."},
	{"failed to download media", "Không đọc được tệp cần gửi."},
	{"failed to convert", "Facebook không nhận loại nội dung này."},
	{"log in to Facebook again to send media", "Phiên này không gửi được tệp. Đăng nhập lại Messenger rồi thử lại."},
}

func dichLoiGui(s *bridgev2.MessageStatus) string {
	chu := s.Message
	if chu == "" && s.InternalError != nil {
		chu = s.InternalError.Error()
	}
	for _, c := range cauGui {
		if strings.Contains(strings.ToLower(chu), strings.ToLower(c.co)) {
			return c.chu
		}
	}
	switch {
	case errors.Is(s.InternalError, bridgev2.ErrNotLoggedIn):
		return "Messenger chưa đăng nhập hoặc đang mất nối."
	case strings.Contains(strings.ToLower(chu), "too large"), strings.Contains(strings.ToLower(chu), "too long"):
		return "Nội dung vượt mức Messenger cho phép."
	case strings.Contains(strings.ToLower(chu), "too old"):
		return "Tin này quá cũ, Messenger không cho làm nữa."
	}
	if s.IsCertain {
		return "Messenger không nhận: " + rutGon(chu)
	}
	return "Không rõ tin đã đi chưa. Kiểm tra trong Messenger trước khi gửi lại."
}

func rutGon(s string) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) > 160 {
		return string(r[:160]) + "…"
	}
	return string(r)
}

// ---- đăng nhập ----

var loiDN = map[string]string{
	"FI.MAU.META_MISSING_COOKIES":           "Chưa đủ dữ liệu đăng nhập. Cần đăng nhập xong facebook.com trước, rồi lấy lại.",
	"FI.MAU.META_CHALLENGE_ERROR":           loiXacMinh,
	"FI.MAU.META_CHECKPOINT_ERROR":          loiXacMinh,
	"FI.MAU.META_CONSENT_ERROR":             "Facebook đang chờ tài khoản này đồng ý một thông báo. Mở facebook.com, bấm cho xong, rồi đăng nhập lại ở đây.",
	"FI.MAU.META_TOKEN_ERROR":               "Facebook vừa cho đăng nhập đã đẩy ra ngay. Mở facebook.com xem có cảnh báo gì, đợi ít nhất một giờ rồi hãy thử lại.",
	"FI.MAU.META_RATE_LIMITED":              "Facebook đang chặn vì thử đăng nhập nhiều lần. Đợi vài giờ rồi hãy thử lại, đừng thử liên tục.",
	"FI.MAU.META_INBOX_LOAD_FAILED":         "Đăng nhập được nhưng Facebook không trả danh sách tin nhắn. Đợi vài phút rồi thử lại.",
	"FI.MAU.META_ACCOUNT_SUSPENDED":         "Facebook báo tài khoản này đang bị khoá. Mở facebook.com để xem lý do và khiếu nại.",
	"FI.MAU.META_PASSWORD_RESET_REQUIRED":   "Facebook bắt đổi mật khẩu. Đổi xong trên facebook.com rồi đăng nhập lại ở đây.",
	"FI.MAU.META_ACCOUNT_RECOVERY_REQUIRED": "Facebook bắt làm thủ tục khôi phục tài khoản. Làm xong trên facebook.com rồi đăng nhập lại ở đây.",
}

func dichLoiDN(err error) error {
	var n loiNguoi
	if errors.As(err, &n) {
		return n
	}
	var re bridgev2.RespError
	if errors.As(err, &re) {
		if c := loiDN[re.ErrCode]; c != "" {
			return loi(c)
		}
	}
	var pre *bridgev2.RespError
	if errors.As(err, &pre) && pre != nil {
		if c := loiDN[pre.ErrCode]; c != "" {
			return loi(c)
		}
	}
	return dichLoi(err)
}

// dichLoi: lỗi chung khi nói chuyện với Facebook.
func dichLoi(err error) error {
	var n loiNguoi
	var ms bridgev2.MessageStatus
	switch {
	case err == nil:
		return nil
	case errors.As(err, &n):
		return n
	case errors.As(err, &ms):
		return loi(dichLoiGui(&ms))
	case errors.Is(err, bridgev2.ErrNotLoggedIn):
		return loi("Messenger chưa đăng nhập hoặc đang mất nối.")
	case errors.Is(err, context.DeadlineExceeded), errors.Is(err, context.Canceled):
		return loi("Facebook trả lời quá lâu. Thử lại sau.")
	case errors.Is(err, httpclient.ErrRateLimited):
		return loi(loiDN["FI.MAU.META_RATE_LIMITED"])
	case errors.Is(err, httpclient.ErrTokenInvalidated):
		return loi(loiDangNhapLai)
	case errors.Is(err, httpclient.ErrChallengeRequired), errors.Is(err, httpclient.ErrCheckpointRequired), errors.Is(err, httpclient.ErrConsentRequired):
		return loi(loiXacMinh)
	case errors.Is(err, mautrix.MNotFound):
		return loi("Không còn trên Messenger.")
	}
	return loi("Messenger báo lỗi: " + rutGon(err.Error()))
}

// Lời nhắc ở bước mở lịch sử mã hoá.
var loiNhac = map[string]string{
	"login.step.history_restore.instructions":                    "",
	"login.step.history_check_failed.instructions":               "Chưa kiểm tra được lịch sử đã lưu. Thử lại, hoặc bỏ qua để dùng luôn.",
	"login.step.history_unconfirmed.instructions":                "Messenger chưa xác nhận xong. Thử lại, hoặc bỏ qua để dùng luôn.",
	"login.step.history_restore_unavailable.instructions":        "Phiên này không mở được lịch sử. Muốn có tin cũ thì đăng nhập lại lần nữa.",
	"login.step.history_pin_limit.instructions":                  "Đã nhập sai mã PIN quá số lần. Đặt lại PIN trong Messenger trên điện thoại rồi mới mở lịch sử lại được.",
	"login.step.history_recovery_code.instructions":              "",
	"login.step.history_recovery_code_only.instructions":         "Lịch sử của tài khoản này khoá bằng mã khôi phục 40 ký tự, không phải PIN.",
	"login.step.history_recovery_code_invalid.instructions":      "Mã khôi phục phải đủ 40 ký tự.",
	"login.step.history_recovery_code_failed.instructions":       "Mã khôi phục không mở được lịch sử. Xem lại rồi thử lần nữa.",
	"login.step.history_restore_busy.instructions":               "Lịch sử đang được mở rồi. Đợi một chút rồi thử lại.",
	"login.step.history_save_failed.instructions":                "Chưa lưu được. Thử lại.",
	"login.step.history_queue_failed.instructions":               "Chưa xếp được việc tải lịch sử. Thử lại.",
	"login.step.history_recovery_code_save_failed.instructions":  "Chưa lưu được. Để trống ô mã rồi bấm tiếp để thử lưu lại.",
	"login.step.history_recovery_code_queue_failed.instructions": "Chưa xếp được việc tải lịch sử. Để trống ô mã rồi bấm tiếp để thử lại.",
	"login.step.history_pin.instructions":                        "",
	"login.step.history_pin_invalid.instructions":                "PIN phải đủ 6 chữ số.",
	"login.step.history_pin_restore_failed.instructions":         "Chưa mở được lịch sử bằng PIN này. Thử lại hoặc bỏ qua.",
	"login.step.history_pin_save_failed.instructions":            "Chưa lưu được. Để trống ô PIN rồi bấm tiếp để thử lưu lại.",
	"login.step.history_pin_queue_failed.instructions":           "Chưa xếp được việc tải lịch sử. Để trống ô PIN rồi bấm tiếp để thử lại.",
}

func dichNhac(n l10n.Message) string {
	_, k, _ := strings.Cut(n.Key, ":")
	if strings.HasPrefix(k, "login.step.history_pin_wrong") {
		if so, ok := n.Params["attempts"]; ok {
			return fmt.Sprintf("Sai PIN. Messenger còn cho thử %v lần.", so)
		}
		return "Sai PIN."
	}
	if c, ok := loiNhac[k]; ok {
		return c
	}
	return n.Text
}
