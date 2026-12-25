//go:build !gia

package main

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/rs/zerolog"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/store"
	waLog "go.mau.fi/whatsmeow/util/log"
	"maunium.net/go/mautrix/bridgev2/database"

	"go.mau.fi/mautrix-meta/pkg/messagix"
	"go.mau.fi/mautrix-meta/pkg/messagix/cookies"
	"go.mau.fi/mautrix-meta/pkg/messagix/httpclient"
	"go.mau.fi/mautrix-meta/pkg/messagix/types"
	"go.mau.fi/mautrix-meta/pkg/messagix/useragent"
	"go.mau.fi/mautrix-meta/pkg/metaid"
)

const (
	uaChrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36"
	chChrome = `"Not-A.Brand";v="99", "Google Chrome";v="157", "Chromium";v="157"`
)

var mayThu = map[string]string{"ua": uaChrome, "ch": chChrome, "os": `"Windows"`, "osban": `"19.0.0"`,
	"day": `"Not-A.Brand";v="99.0.0.0", "Google Chrome";v="157.0.8103.78", "Chromium";v="157.0.8103.78"`}

type soGhi struct {
	mu    sync.Mutex
	qua   []string // tên máy xin đi qua PC
	thang []string // địa chỉ chương trình tự nối tới
	xin   []*http.Request
}

func (s *soGhi) lay() (qua, thang []string, xin []*http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return slices.Clone(s.qua), slices.Clone(s.thang), slices.Clone(s.xin)
}

// dungThu: Facebook giả (TLS) nằm sau một SOCKS5 giả, đứng thay ssh trên PC.
func dungThu(t *testing.T) (*soGhi, string) {
	s := &soGhi{}
	t.Setenv("TMPDIR", os.TempDir()) // moCau đổi chỗ để tệp tạm, bài sau cần lại chỗ cũ
	fb := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		s.mu.Lock()
		s.xin = append(s.xin, r.Clone(context.Background()))
		s.mu.Unlock()
		w.WriteHeader(404)
	}))
	t.Cleanup(fb.Close)
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = l.Close() })
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			go func() {
				defer c.Close()
				b := make([]byte, 300)
				if _, err := io.ReadFull(c, b[:2]); err != nil {
					return
				}
				_, _ = io.ReadFull(c, b[:b[1]])
				_, _ = c.Write([]byte{5, 0})
				if _, err := io.ReadFull(c, b[:5]); err != nil {
					return
				}
				if b[3] != 3 {
					s.mu.Lock()
					s.qua = append(s.qua, "KHÔNG PHẢI TÊN MIỀN")
					s.mu.Unlock()
					return
				}
				n := int(b[4])
				_, _ = io.ReadFull(c, b[:n+2])
				s.mu.Lock()
				s.qua = append(s.qua, string(b[:n]))
				s.mu.Unlock()
				if binary.BigEndian.Uint16(b[n:n+2]) != 443 {
					return
				}
				d, err := net.Dial("tcp", fb.Listener.Addr().String())
				if err != nil {
					return
				}
				defer d.Close()
				_, _ = c.Write([]byte{5, 0, 0, 1, 0, 0, 0, 0, 0, 0})
				go func() { _, _ = io.Copy(d, c); _ = d.Close() }()
				_, _ = io.Copy(c, d)
			}()
		}
	}()
	cu, cuD, cuP := noiThang.Control, http.DefaultTransport.(*http.Transport).DialContext, http.DefaultTransport.(*http.Transport).Proxy
	noiThang.Control = func(_, dc string, _ syscall.RawConn) error {
		s.mu.Lock()
		s.thang = append(s.thang, dc)
		s.mu.Unlock()
		return nil
	}
	httpclient.DisableTLSVerification = true
	t.Cleanup(func() {
		noiThang.Control = cu
		duongPC = ""
		http.DefaultTransport.(*http.Transport).DialContext = cuD
		http.DefaultTransport.(*http.Transport).Proxy = cuP
		httpclient.DisableTLSVerification = false
	})
	return s, l.Addr().String()
}

func chiQuaPC(t *testing.T, s *soGhi, socks string, can ...string) {
	t.Helper()
	qua, thang, _ := s.lay()
	for _, d := range thang {
		if d != socks {
			t.Fatalf("có đường đi thẳng tới %s", d)
		}
	}
	for _, m := range can {
		if !slices.Contains(qua, m) {
			t.Fatalf("%s không đi qua PC, chỉ thấy %v", m, qua)
		}
	}
}

func TestQuaPC(t *testing.T) {
	for m, co := range map[string]bool{
		"www.facebook.com": true, "facebook.com": true, "GATEWAY.facebook.com": true, "web-chat-e2ee.facebook.com.": true, "rupload.facebook.com": true,
		"www.messenger.com": true, "meta-ohttp-relay-prod.fastly-edge.com": true,
		"scontent.fsgn2-4.fna.fbcdn.net": false, "cdn.fbsbx.com": false, "media-sin6-1.cdn.whatsapp.net": false, "mmg.whatsapp.net": false, "media2.giphy.com": false,
		// chỗ lạ, kể cả nơi Facebook chuyển hướng tới, không được đi thẳng
		"auth.meta.com": true, "www.fb.com": true, "v.whatsapp.net": true, "157.240.7.35": true, "2a03:2880::1": true, "fbcdn.net.vn": true, "xfbcdn.net": true, "": true,
	} {
		if quaPC(m) != co {
			t.Errorf("%s: %v", m, !co)
		}
	}
	for _, d := range []string{"8.8.8.8:1080", "localhost:1080", "abc", "10.0.0.2:22"} {
		if datDuong(d) == nil {
			t.Errorf("nhận địa chỉ lạ %s", d)
		}
	}
	duongPC = ""
}

func TestDocMay(t *testing.T) {
	b := docMay(mayThu)
	if b == nil || b.Name != "Chrome" || b.OS != "Windows" || b.UserAgent != uaChrome || !strings.Contains(b.FullVersionList, "8103") {
		t.Fatalf("%+v", b)
	}
	sua := func(k, v string) map[string]string {
		m := map[string]string{}
		for a, b := range mayThu {
			m[a] = b
		}
		m[k] = v
		return m
	}
	edge := sua("ua", uaChrome+" Edg/157.0.0.0")
	edge["ch"] = `"Microsoft Edge";v="157", "Not-A.Brand";v="99", "Chromium";v="157"`
	if b = docMay(edge); b == nil || b.Name != "Edge" {
		t.Fatalf("edge %+v", b)
	}
	if b = docMay(sua("day", "")); b == nil || b.FullVersionList != chChrome {
		t.Fatalf("thiếu danh sách đầy đủ %+v", b)
	}
	for _, m := range []map[string]string{nil, sua("ua", ""), sua("ua", "curl/8"), sua("ua", uaChrome+"\r\nX: y"), sua("ch", ""), sua("ch", chChrome+"\n"), sua("os", `"iOS"`),
		sua("ua", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0"), sua("ch", strings.ReplaceAll(chChrome, "157", "140"))} {
		if b = docMay(m); b != nil {
			t.Errorf("nhận nhầm %v", m)
		}
	}
}

func moThu(t *testing.T, socks, dir string) *Cau {
	t.Helper()
	if err := datDuong(socks); err != nil {
		t.Fatal(err)
	}
	mang, err := moMang()
	if err != nil {
		t.Fatal(err)
	}
	c, err := moCau(t.Context(), &Ong{ra: io.Discard}, dir, strings.Repeat("ab", 32), mang, zerolog.Nop())
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func moLai(ctx context.Context, socks, dir string) {
	if datDuong(socks) != nil {
		return
	}
	mang, err := moMang()
	if err != nil {
		return
	}
	if c, err := moCau(ctx, &Ong{ra: io.Discard}, dir, strings.Repeat("ab", 32), mang, zerolog.Nop()); err == nil {
		c.dong()
	}
}

func doi(t *testing.T, f func() bool) {
	t.Helper()
	for i := 0; i < 200; i++ {
		if f() {
			return
		}
		time.Sleep(50 * time.Millisecond)
	}
	t.Fatal("đợi quá 10 giây")
}

func dungUA(t *testing.T, xin []*http.Request) {
	t.Helper()
	if len(xin) == 0 {
		t.Fatal("Facebook giả không nhận được gì")
	}
	for _, r := range xin {
		if r.UserAgent() != uaChrome {
			t.Fatalf("%s khai %q", r.URL, r.UserAgent())
		}
		if h := r.Header.Get("sec-ch-ua-platform"); h != "" && h != `"Windows"` {
			t.Fatalf("%s khai %s", r.URL, h)
		}
	}
}

// Đăng nhập, rồi mở lại như lúc app khởi động lại: cả hai lần đều đi qua PC và khai đúng trình duyệt.
func TestDangNhapVaMoLai(t *testing.T) {
	s, socks := dungThu(t)
	dir := t.TempDir()
	c := moThu(t, socks, dir)
	ck := map[string]string{"c_user": "100", "xs": "x", "datr": "d", "sb": "s"}
	cx, xong := context.WithTimeout(t.Context(), 4*time.Second)
	defer xong()
	if _, err := c.vao(cx, &Lenh{Acc: "f1", Cookies: ck, May: mayThu}); err == nil {
		t.Fatal("Facebook giả trả 404 mà vẫn vào được")
	}
	chiQuaPC(t, s, socks, "www.facebook.com")
	_, _, xin := s.lay()
	dungUA(t, xin)

	b := docMay(mayThu)
	u, err := c.br.GetUserByMXID(t.Context(), mxCho("f1"))
	if err != nil {
		t.Fatal(err)
	}
	k := &cookies.Cookies{Platform: types.Facebook, Browser: b}
	k.UpdateValues(map[cookies.MetaCookieName]string{"c_user": "100", "xs": "x", "datr": "d", "sb": "s"})
	if err = c.br.DB.UserLogin.Insert(t.Context(), &database.UserLogin{BridgeID: c.br.ID, UserMXID: u.MXID, ID: "100", RemoteName: "Chủ",
		Metadata: &metaid.UserLoginMetadata{Platform: types.Facebook, Cookies: k, Browser: b}}); err != nil {
		t.Fatal(err)
	}
	c.dong()
	_ = c.m.kho.Close()
	_ = tepGiu.Close()

	s.mu.Lock()
	s.xin, s.qua, s.thang = nil, nil, nil
	s.mu.Unlock()
	cx2, thoi := context.WithCancel(t.Context())
	xongMo := make(chan struct{})
	go func() { defer close(xongMo); moLai(cx2, socks, dir) }() // còn trong lúc nối lại thì chưa trả về
	doi(t, func() bool { _, _, x := s.lay(); return len(x) > 1 })
	thoi()
	select {
	case <-xongMo:
	case <-time.After(10 * time.Second): // thư viện ngủ giữa hai lần nối, bài thử không cần đợi
	}
	chiQuaPC(t, s, socks, "www.facebook.com")
	_, _, xin = s.lay()
	dungUA(t, xin)
	if !strings.Contains(xin[0].Header.Get("Cookie"), "xs=x") {
		t.Fatal("mất phiên sau khi mở lại")
	}
}

// Facebook chuyển hướng sang tên lạ, hay phần dán không phải Chrome, Edge: không có gì đi ra từ máy chủ.
func TestKhongLot(t *testing.T) {
	s, socks := dungThu(t)
	c := moThu(t, socks, t.TempDir())
	defer c.dong()
	for _, m := range []string{"auth.meta.com", "www.fb.com", "157.240.7.35", "la.example.com"} {
		if k, err := noiMay(t.Context(), "tcp", m+":443"); err == nil {
			_ = k.Close()
		}
	}
	chiQuaPC(t, s, socks, "auth.meta.com", "www.fb.com", "KHÔNG PHẢI TÊN MIỀN", "la.example.com")
	s.mu.Lock()
	s.qua, s.thang = nil, nil
	s.mu.Unlock()
	opera := map[string]string{"ua": uaChrome + " OPR/141.0.0.0", "ch": chChrome, "os": `"Windows"`}
	for _, m := range []map[string]string{nil, opera} {
		_, err := c.vao(t.Context(), &Lenh{Acc: "f1", Cookies: map[string]string{"c_user": "100", "xs": "x", "datr": "d", "sb": "s"}, May: m})
		if err == nil || !strings.Contains(err.Error(), "Không nhận ra trình duyệt") {
			t.Fatalf("%v: %v", m, err)
		}
	}
	if qua, thang, _ := s.lay(); len(qua)+len(thang) != 0 {
		t.Fatalf("đã gửi đi %v %v", qua, thang)
	}
}

// Hai đường nối giữ lâu: tin thường (gateway) và tin mã hoá (web-chat-e2ee).
func TestDuongGiuLau(t *testing.T) {
	s, socks := dungThu(t)
	if err := datDuong(socks); err != nil {
		t.Fatal(err)
	}
	k := &cookies.Cookies{Platform: types.Facebook, Browser: docMay(mayThu)}
	k.UpdateValues(map[cookies.MetaCookieName]string{"c_user": "100", "xs": "x"})
	cli := messagix.NewClient(k, zerolog.Nop(), &messagix.Config{ClientSettings: caiHTTP()})
	d := cli.GetHTTP().GetWebsocketDialer()
	if _, _, err := websocket.Dial(t.Context(), "wss://gateway.facebook.com/ws/lightspeed", d); err == nil {
		t.Fatal("404 mà nối được")
	}
	wm := whatsmeow.NewClient(&store.Device{}, waLog.Noop)
	wm.MessengerConfig = &whatsmeow.MessengerConfig{UserAgent: k.GetBrowser().UserAgent, BaseURL: "https://www.facebook.com", WebsocketURL: "wss://web-chat-e2ee.facebook.com/ws/chat"}
	_ = wm.Connect() // chứng chỉ giả nên hỏng, chỉ cần xem đi đường nào
	chiQuaPC(t, s, socks, "gateway.facebook.com", "web-chat-e2ee.facebook.com")
}

// PC tắt: có hạn, báo lỗi, không quay về đi thẳng.
func TestPCTat(t *testing.T) {
	s, _ := dungThu(t)
	l, _ := net.Listen("tcp", "127.0.0.1:0") // nhận nối mà không trả lời, như lúc PC mất mạng
	defer l.Close()
	if err := datDuong(l.Addr().String()); err != nil {
		t.Fatal(err)
	}
	cx, xong := context.WithTimeout(t.Context(), 1500*time.Millisecond)
	defer xong()
	luc := time.Now()
	if _, err := noiMay(cx, "tcp", "www.facebook.com:443"); err == nil || time.Since(luc) > 3*time.Second {
		t.Fatal(err, time.Since(luc))
	}
	_ = l.Close()
	if _, err := noiMay(t.Context(), "tcp", "www.facebook.com:443"); err == nil {
		t.Fatal("cổng đóng mà vẫn nối được")
	}
	chiQuaPC(t, s, l.Addr().String())
}

func TestMayLuuCungPhien(t *testing.T) {
	b, err := json.Marshal(&metaid.UserLoginMetadata{Browser: docMay(mayThu)})
	if err != nil {
		t.Fatal(err)
	}
	var m metaid.UserLoginMetadata
	if err = json.Unmarshal(b, &m); err != nil || m.Browser.UserAgent != uaChrome {
		t.Fatal(err, m.Browser)
	}
	_ = useragent.DefaultBrowser
}
