package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/rs/zerolog"
	"go.mau.fi/util/exhttp"
	"golang.org/x/net/proxy"
)

// Đường ra mạng. Bình thường đi thẳng từ máy chủ. Khi app đưa địa chỉ đường vòng (SOCKS5, do ssh trên
// máy tính của chủ tài khoản mở sẵn) thì mọi thứ gửi tới Facebook đi ra từ máy tính đó. Đường vòng đứt thì
// báo lỗi, không bao giờ tự quay về đi thẳng: Facebook coi máy chủ là chỗ lạ rồi đăng xuất.
// Chỉ các kho tệp công cộng trong khoTep, không kèm phiên đăng nhập, mới tải thẳng từ máy chủ. Mọi tên khác đều đi qua
// máy tính, kể cả nơi Facebook chuyển hướng tới và địa chỉ số: ssh bên đó không biết tên thì từ chối và nhật ký ghi lại tên.

var duongPC string // trống là đi thẳng

const hanNoi = 15 * time.Second

var noiThang = &net.Dialer{Timeout: hanNoi, KeepAlive: 30 * time.Second}

// Ảnh, video thường nằm ở fbcdn.net và fbsbx.com, tệp trong cuộc mã hoá có thể nằm ở kho của WhatsApp, ảnh động ở Giphy và Tenor.
var khoTep = []string{"fbcdn.net", "fbsbx.com", "cdn.whatsapp.net", "fna.whatsapp.net", "mmg.whatsapp.net", "giphy.com", "tenor.com"}

// quaPC: tên máy này có phải đi qua máy tính của chủ tài khoản không.
func quaPC(may string) bool {
	may = strings.TrimSuffix(strings.ToLower(may), ".")
	for _, d := range khoTep {
		if may == d || strings.HasSuffix(may, "."+d) {
			return false
		}
	}
	return true
}

func noiMay(ctx context.Context, mang, dc string) (net.Conn, error) {
	may, _, err := net.SplitHostPort(dc)
	if err != nil {
		return nil, err
	}
	if duongPC == "" || !quaPC(may) {
		return noiThang.DialContext(ctx, mang, dc)
	}
	s, err := proxy.SOCKS5("tcp", duongPC, nil, noiThang)
	if err != nil {
		return nil, err
	}
	// Tới được cổng mà máy tính kia đã tắt thì lời chào không ai trả lời, nên phải có hạn riêng.
	cx, xong := context.WithTimeout(ctx, hanNoi)
	defer xong()
	c, err := s.(proxy.ContextDialer).DialContext(cx, "tcp", dc)
	if err != nil {
		// Tên máy nằm trong lời báo: ssh trên máy tính chỉ cho đi tới những tên đã ghi sẵn, thiếu tên nào thì nhìn đây là biết.
		zerolog.Ctx(ctx).Warn().Err(err).Msg("Không đi được qua máy tính tới " + may)
		return nil, fmt.Errorf("đường qua máy tính: %s: %w", may, err)
	}
	return c, nil
}

// datDuong đặt đường ra cho mọi chỗ trong chương trình. Gọi một lần, trước khi mở cầu.
func datDuong(pc string) error {
	if pc != "" {
		may, _, err := net.SplitHostPort(pc)
		if ip := net.ParseIP(may); err != nil || ip == nil || !ip.IsLoopback() {
			return errors.New("địa chỉ đường qua máy tính không đúng")
		}
	}
	duongPC = pc
	t := http.DefaultTransport.(*http.Transport)
	t.DialContext = noiMay
	if pc != "" {
		// Thư viện tự đọc các biến này rồi đi đường khác, phải bỏ trước khi nó dùng lần đầu.
		for _, k := range []string{"HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy"} {
			_ = os.Unsetenv(k)
		}
		t.Proxy = nil
	}
	return nil
}

func caiHTTP() exhttp.ClientSettings { return exhttp.SensibleClientSettings.WithDial(noiMay) }
