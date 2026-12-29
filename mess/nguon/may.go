package main

import (
	"context"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/rs/zerolog"
	"go.mau.fi/util/dbutil"
	"go.mau.fi/util/exhttp"
	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/database"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/status"
	"maunium.net/go/mautrix/event"
	"maunium.net/go/mautrix/id"
)

// May đứng vào chỗ máy chủ Matrix của bridgev2. Không có Matrix nào cả: phòng, người, tin
// đều quy ra việc báo cho app qua HangRa.
//
// Cách đặt tên trong cầu:
//
//	bot            @may:may
//	chỗ nối của app @f1:may
//	người Facebook @u<số>:may
//	phòng          !<số cuộc>.<số tài khoản>:may
//	tin            $<số tài khoản>.<mã tin> hoặc $<số tài khoản>.<mã tin>|<phần>
//	cảm xúc        $c|<mã sự kiện của tin>|<số người thả>
//	               (có số tài khoản vì hai tài khoản nối cùng lúc có thể ở chung một nhóm)
//	tệp            mxc://may/t-<base64url mã tệp>   (tải khi cần)
//	               mxc://may/l-<sha256>             (ảnh đại diện, đã nằm trong máy)
type May struct {
	br     *bridgev2.Bridge
	kho    *dbutil.Database
	ong    *Ong
	ra     *HangRa
	log    zerolog.Logger
	thuMuc string

	mu     sync.Mutex
	choKQ  map[id.EventID]chan ketQua // chờ kết quả gửi, theo mã sự kiện app đưa vào
	cho    map[string]string          // số tài khoản Facebook → chỗ nối (f1)
	tu     map[string]int64           // số tài khoản Facebook → lúc nối lần đầu (ms)
	im     map[string]bool            // đang ngắt: đừng báo từng cuộc bị xoá
	tt     map[string]map[string]any  // trạng thái mới nhất từng chỗ nối
	tepGui map[string]string          // mã tạm → đường dẫn tệp app nhờ gửi
	noi    map[string]time.Time       // số tài khoản Facebook → nối được từ lúc nào, đang mất nối thì không có

	matNoi func(chu string) // vừa mất nối
}

const mien = "may"

var mxBot = id.UserID("@may:" + mien)

func moMay(kho *dbutil.Database, ong *Ong, thuMuc string, log zerolog.Logger) *May {
	return &May{
		kho: kho, ong: ong, ra: moHangRa(kho, ong, log), log: log, thuMuc: thuMuc,
		choKQ: map[id.EventID]chan ketQua{}, cho: map[string]string{}, tu: map[string]int64{},
		im: map[string]bool{}, tt: map[string]map[string]any{}, tepGui: map[string]string{},
		noi: map[string]time.Time{}, matNoi: func(string) {},
	}
}

var (
	_ bridgev2.MatrixConnector                   = (*May)(nil)
	_ bridgev2.MatrixConnectorWithEventSizeLimit = (*May)(nil)
)

func (m *May) Init(br *bridgev2.Bridge)        { m.br = br }
func (m *May) Start(ctx context.Context) error { return nil }
func (m *May) PreStop()                        {}

// Stop: cầu đã ngắt khỏi Facebook, sắp đóng kho. Đợi mấy việc vừa tới được ghi xong đã.
func (m *May) Stop()                                            { m.ra.lang(300*time.Millisecond, 3*time.Second) }
func (m *May) GetHTTPClientSettings() exhttp.ClientSettings     { return caiHTTP() }
func (m *May) ServerName() string                               { return mien }
func (m *May) BotIntent() bridgev2.MatrixAPI                    { return &Y{m: m, mx: mxBot, bot: true} }
func (m *May) GetEventSizeLimit(context.Context, id.RoomID) int { return 8 << 20 }

func (m *May) GetCapabilities() *bridgev2.MatrixCapabilities {
	return &bridgev2.MatrixCapabilities{AutoJoinInvites: true, BatchSending: true}
}

// ---- tên gọi ----

func mxNguoi(u networkid.UserID) id.UserID { return id.UserID("@u" + string(u) + ":" + mien) }
func mxCho(acc string) id.UserID           { return id.UserID("@" + acc + ":" + mien) }

func (m *May) ParseGhostMXID(u id.UserID) (networkid.UserID, bool) {
	s, ok := strings.CutSuffix(string(u), ":"+mien)
	if !ok {
		return "", false
	}
	s, ok = strings.CutPrefix(s, "@u")
	return networkid.UserID(s), ok
}

func (m *May) FormatGhostMXID(u networkid.UserID) id.UserID { return mxNguoi(u) }

func (m *May) GhostIntent(u networkid.UserID) bridgev2.MatrixAPI {
	return &Y{m: m, mx: mxNguoi(u), uid: string(u)}
}

// NewUserIntent: chủ tài khoản luôn "có mặt", nên tin gửi từ điện thoại của họ hiện đúng là tin mình gửi.
func (m *May) NewUserIntent(_ context.Context, u id.UserID, token string) (bridgev2.MatrixAPI, string, error) {
	return &Y{m: m, mx: u, toi: true}, "may", nil
}

func maPhong(k networkid.PortalKey) id.RoomID {
	return id.RoomID(fmt.Sprintf("!%s.%s:%s", k.ID, k.Receiver, mien))
}

// tachPhong trả lại số cuộc và số tài khoản Facebook.
func tachPhong(r id.RoomID) (cuoc, chu string) {
	s := strings.TrimSuffix(strings.TrimPrefix(string(r), "!"), ":"+mien)
	i := strings.LastIndexByte(s, '.')
	if i < 0 {
		return s, ""
	}
	return s[:i], s[i+1:]
}

func maTin(chu, mid string) id.EventID { return id.EventID("$" + chu + "." + mid) }

func maTinPhan(chu string, mid networkid.MessageID, phan networkid.PartID) id.EventID {
	if phan != "" {
		mid += networkid.MessageID("|" + string(phan))
	}
	return maTin(chu, string(mid))
}

func maCx(tin id.EventID, nguoi networkid.UserID) id.EventID {
	return id.EventID("$c|" + strings.TrimPrefix(string(tin), "$") + "|" + string(nguoi))
}

func tachCx(e id.EventID) (tin, nguoi string, ok bool) {
	s, ok := strings.CutPrefix(string(e), "$c|")
	if !ok {
		return "", "", false
	}
	i := strings.LastIndexByte(s, '|')
	if i < 0 {
		return "", "", false
	}
	return s[:i], s[i+1:], true
}

// midCua: mã tin cho app, đã bỏ số tài khoản.
func midCua(e id.EventID) string {
	s := strings.TrimPrefix(string(e), "$")
	if i := strings.IndexByte(s, '.'); i > 0 && strings.Trim(s[:i], "0123456789") == "" {
		return s[i+1:]
	}
	return s
}

func (m *May) GenerateDeterministicRoomID(k networkid.PortalKey) id.RoomID { return maPhong(k) }

func (m *May) GenerateDeterministicEventID(_ id.RoomID, k networkid.PortalKey, mid networkid.MessageID, phan networkid.PartID) id.EventID {
	return maTinPhan(string(k.Receiver), mid, phan)
}

func (m *May) GenerateReactionEventID(_ id.RoomID, tin *database.Message, nguoi networkid.UserID, _ networkid.EmojiID) id.EventID {
	return maCx(tin.MXID, nguoi)
}

// ---- tệp ----

func (m *May) GenerateContentURI(_ context.Context, ma networkid.MediaID) (id.ContentURIString, error) {
	return id.ContentURIString("mxc://" + mien + "/t-" + base64.RawURLEncoding.EncodeToString(ma)), nil
}

func (m *May) ParseContentURI(_ context.Context, u id.ContentURIString) (networkid.MediaID, error) {
	s, ok := strings.CutPrefix(string(u), "mxc://"+mien+"/t-")
	if !ok {
		return nil, fmt.Errorf("không phải tệp Messenger: %s", u)
	}
	return base64.RawURLEncoding.DecodeString(s)
}

func maTep(u id.ContentURIString) string { return strings.TrimPrefix(string(u), "mxc://"+mien+"/") }

func (m *May) duongAnh(ma string) (string, bool) {
	h, ok := strings.CutPrefix(ma, "l-")
	if !ok || len(h) != 64 || strings.Trim(h, "0123456789abcdef") != "" {
		return "", false
	}
	return filepath.Join(m.thuMuc, "anh", h), true
}

// ---- tài khoản ----

// choCua: số tài khoản Facebook → chỗ nối trong app (f1..f5).
func (m *May) choCua(ctx context.Context, chu string) string {
	m.mu.Lock()
	a := m.cho[chu]
	m.mu.Unlock()
	if a != "" {
		return a
	}
	ul, err := m.br.DB.UserLogin.GetByID(ctx, networkid.UserLoginID(chu))
	if err != nil || ul == nil {
		return ""
	}
	a = ul.UserMXID.Localpart()
	m.mu.Lock()
	m.cho[chu] = a
	m.mu.Unlock()
	return a
}

// tuLuc: lúc nối tài khoản này lần đầu. Tin cũ hơn không báo là tin mới.
func (m *May) tuLuc(ctx context.Context, chu string) int64 {
	m.mu.Lock()
	t := m.tu[chu]
	m.mu.Unlock()
	if t != 0 {
		return t
	}
	err := m.kho.QueryRow(ctx, "SELECT tu FROM mm_tk WHERE chu=$1", chu).Scan(&t)
	if errors.Is(err, sql.ErrNoRows) {
		t = time.Now().UnixMilli()
		_, err = m.kho.Exec(ctx, "INSERT INTO mm_tk(chu, tu) VALUES($1, $2) ON CONFLICT DO NOTHING", chu, t)
	}
	if err != nil {
		m.log.Err(err).Msg("Không đọc được lúc nối tài khoản")
		return time.Now().UnixMilli()
	}
	m.mu.Lock()
	m.tu[chu] = t
	m.mu.Unlock()
	return t
}

func (m *May) quenTK(ctx context.Context, chu string) {
	m.mu.Lock()
	delete(m.cho, chu)
	delete(m.tu, chu)
	delete(m.im, chu)
	delete(m.noi, chu)
	m.mu.Unlock()
	_, _ = m.kho.Exec(ctx, "DELETE FROM mm_tk WHERE chu=$1", chu)
	_, _ = m.kho.Exec(ctx, "DELETE FROM mm_ho WHERE chu=$1", chu)
	_, _ = m.kho.Exec(ctx, "DELETE FROM mm_soat WHERE chu=$1", chu)
}

// tenNguoi đọc thẳng từ kho, không qua bộ nhớ đệm của cầu: hàm này chạy cả bên trong giao dịch, mà đệm có ổ khoá riêng,
// chỗ khác có thể đang giữ ổ khoá đó để đợi ghi kho, thành ra hai bên đợi nhau mãi.
func (m *May) tenNguoi(ctx context.Context, uid string) (ten, anh string) {
	if uid == "" {
		return "", ""
	}
	g, err := m.br.DB.Ghost.GetByID(ctx, networkid.UserID(uid))
	if err != nil || g == nil {
		return "", ""
	}
	return g.Name, maTep(g.AvatarMXC)
}

// ---- phòng ----

type phong struct {
	Ma, Ten, Anh string
	Nhom         bool
	An           bool // phòng gom (cộng đồng), không phải cuộc trò chuyện
	Quyen        *event.PowerLevelsEventContent
}

// ghi trong cột nhom: 0 riêng, 1 nhóm, 2 phòng gom
func (m *May) docPhong(ctx context.Context, r id.RoomID) (*phong, error) {
	var p phong
	var nhom int
	var quyen sql.NullString
	err := m.kho.QueryRow(ctx, "SELECT ten, anh, nhom, quyen FROM mm_phong WHERE id=$1", r).Scan(&p.Ten, &p.Anh, &nhom, &quyen)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	} else if err != nil {
		return nil, err
	}
	p.Ma, p.Nhom, p.An = string(r), nhom == 1, nhom == 2
	if quyen.String != "" {
		p.Quyen = &event.PowerLevelsEventContent{}
		_ = json.Unmarshal([]byte(quyen.String), p.Quyen)
	}
	return &p, nil
}

func (m *May) baoPhong(ctx context.Context, r id.RoomID) error {
	p, err := m.docPhong(ctx, r)
	if err != nil || p == nil || p.An {
		return err
	}
	cuoc, chu := tachPhong(r)
	acc := m.choCua(ctx, chu)
	if acc == "" {
		return nil
	}
	if !p.Nhom && (p.Ten == "" || p.Anh == "") { // cuộc riêng mang số của người kia; cầu điền tên phòng chậm hơn một nhịp
		ten, anh := m.tenNguoi(ctx, cuoc)
		if p.Ten == "" {
			p.Ten = ten
		}
		if p.Anh == "" {
			p.Anh = anh
		}
	}
	var so int
	_ = m.kho.QueryRow(ctx, "SELECT COUNT(*) FROM mm_nguoi WHERE phong=$1 AND tt='join'", r).Scan(&so)
	return m.ra.them(ctx, "phong", map[string]any{"acc": acc, "conv": cuoc, "nhom": p.Nhom, "ten": p.Ten, "anh": p.Anh, "sl": so})
}

func (m *May) GetPowerLevels(ctx context.Context, r id.RoomID) (*event.PowerLevelsEventContent, error) {
	p, err := m.docPhong(ctx, r)
	if err != nil {
		return nil, err
	}
	if p == nil || p.Quyen == nil {
		return &event.PowerLevelsEventContent{Users: map[id.UserID]int{mxBot: 9001}}, nil
	}
	return p.Quyen, nil
}

func (m *May) GetMembers(ctx context.Context, r id.RoomID) (map[id.UserID]*event.MemberEventContent, error) {
	hang, err := m.kho.Query(ctx, "SELECT mxid, tt, ten FROM mm_nguoi WHERE phong=$1", r)
	if err != nil {
		return nil, err
	}
	defer hang.Close()
	kq := map[id.UserID]*event.MemberEventContent{}
	for hang.Next() {
		var u, tt, ten string
		if err = hang.Scan(&u, &tt, &ten); err != nil {
			return nil, err
		}
		kq[id.UserID(u)] = &event.MemberEventContent{Membership: event.Membership(tt), Displayname: ten}
	}
	return kq, hang.Err()
}

func (m *May) GetMemberInfo(ctx context.Context, r id.RoomID, u id.UserID) (*event.MemberEventContent, error) {
	var tt, ten string
	err := m.kho.QueryRow(ctx, "SELECT tt, ten FROM mm_nguoi WHERE phong=$1 AND mxid=$2", r, u).Scan(&tt, &ten)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	} else if err != nil {
		return nil, err
	}
	return &event.MemberEventContent{Membership: event.Membership(tt), Displayname: ten}, nil
}

func (m *May) ghiNguoi(ctx context.Context, r id.RoomID, u id.UserID, tt event.Membership, ten string) error {
	if tt == event.MembershipInvite { // không có ai phải bấm nhận lời
		tt = event.MembershipJoin
	}
	_, err := m.kho.Exec(ctx, `INSERT INTO mm_nguoi(phong, mxid, tt, ten) VALUES($1, $2, $3, $4)
		ON CONFLICT(phong, mxid) DO UPDATE SET tt=excluded.tt, ten=CASE WHEN excluded.ten<>'' THEN excluded.ten ELSE mm_nguoi.ten END`, r, u, tt, ten)
	return err
}

// ---- tin theo lô (lịch sử, tin bị lỡ) ----

func (m *May) BatchSend(ctx context.Context, r id.RoomID, req *mautrix.ReqBeeperBatchSend, them []*bridgev2.MatrixSendExtra) (*mautrix.RespBeeperBatchSend, error) {
	p, err := m.docPhong(ctx, r)
	if err != nil {
		return nil, err
	}
	cuoc, chu := tachPhong(r)
	acc := m.choCua(ctx, chu)
	tl := &mautrix.RespBeeperBatchSend{}
	var sus []map[string]any
	var cuoi int64
	for i, e := range req.Events {
		tl.EventIDs = append(tl.EventIDs, e.ID)
		if p == nil || p.An || acc == "" {
			continue
		}
		uid, laTin := m.aiGui(e.Sender, chu)
		cuoi = max(cuoi, e.Timestamp)
		var x *bridgev2.MatrixSendExtra
		if i < len(them) {
			x = them[i]
		}
		su := m.suTu(ctx, r, p, acc, cuoc, uid, laTin, e.ID, e.Type, &e.Content, e.Timestamp, x)
		if su == nil {
			continue
		}
		if su["viec"] == "tin" {
			if req.Forward && req.SendNotification && !laTin && e.Timestamp >= m.tuLuc(ctx, chu) {
				su["moi"] = true
			}
			su["lo"] = true
			if !req.Forward {
				su["xua"] = true // kéo lên hoặc lấy bù: không bao giờ là tin mới, kể cả tin của mình
			}
		}
		sus = append(sus, su)
	}
	if req.MarkReadBy != "" && cuoi > 0 && acc != "" && p != nil && !p.An {
		sus = append(sus, map[string]any{"viec": "docroi", "acc": acc, "conv": cuoc, "den": cuoi})
	}
	return tl, m.ra.nhieu(ctx, sus)
}

// aiGui: tài khoản Matrix giả → số Facebook, và có phải chính chủ không.
func (m *May) aiGui(mx id.UserID, chu string) (uid string, toi bool) {
	if u, ok := m.ParseGhostMXID(mx); ok {
		return string(u), string(u) == chu
	}
	if mx == mxBot {
		return "", false
	}
	return chu, true
}

// ---- trạng thái ----

func (m *May) SendBridgeStatus(ctx context.Context, s *status.BridgeState) error {
	acc := s.UserID.Localpart()
	if s.RemoteID == "" || acc == "" {
		return nil
	}
	x := dichTT(s)
	x["acc"], x["uid"] = acc, string(s.RemoteID)
	m.mu.Lock()
	if m.im[string(s.RemoteID)] {
		m.mu.Unlock()
		return nil
	}
	m.tt[acc] = x
	_, dangNoi := m.noi[string(s.RemoteID)]
	if x["st"] != "ok" {
		delete(m.noi, string(s.RemoteID))
	} else if !dangNoi {
		m.noi[string(s.RemoteID)] = time.Now()
	}
	m.mu.Unlock()
	m.ong.nhanh("tt", saoMap(x))
	if dangNoi && x["st"] != "ok" {
		m.matNoi(string(s.RemoteID))
	}
	return nil
}

// noiDuoc: tài khoản này đang nối liên tục từ d trở lên.
func (m *May) noiDuoc(chu string, d time.Duration) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	t, ok := m.noi[chu]
	return ok && time.Since(t) >= d
}

func saoMap(x map[string]any) map[string]any {
	y := make(map[string]any, len(x)+1)
	for k, v := range x {
		y[k] = v
	}
	return y
}

type ketQua struct {
	mid  id.EventID
	loi  string
	chac bool // chắc chắn là chưa gửi được
}

func (m *May) SendMessageStatus(ctx context.Context, s *bridgev2.MessageStatus, e *bridgev2.MessageStatusEventInfo) {
	if len(s.DeliveredTo) > 0 {
		cuoc, chu := tachPhong(e.RoomID)
		if acc := m.choCua(ctx, chu); acc != "" {
			ma := e.NewEventID
			if ma == "" {
				ma = e.SourceEventID
			}
			var ds []string
			for _, u := range s.DeliveredTo {
				if g, ok := m.ParseGhostMXID(u); ok && string(g) != chu {
					ds = append(ds, string(g))
				}
			}
			if len(ds) > 0 {
				_ = m.ra.them(ctx, "danhan", map[string]any{"acc": acc, "conv": cuoc, "mid": midCua(ma), "uid": ds})
			}
		}
	}
	m.mu.Lock()
	c := m.choKQ[e.SourceEventID]
	m.mu.Unlock()
	if c == nil {
		return
	}
	var k ketQua
	switch s.Status {
	case event.MessageStatusSuccess:
		k.mid = e.NewEventID
	case event.MessageStatusPending:
		return
	default:
		k.loi, k.chac = dichLoiGui(s), s.IsCertain
		if s.InternalError != nil {
			m.log.Warn().Err(s.InternalError).Str("loai", e.EventType.Type).Bool("chac", s.IsCertain).Msg("Gửi không được")
		}
	}
	select {
	case c <- k:
	default:
	}
}

func (m *May) lapCho(e id.EventID) (chan ketQua, func()) {
	c := make(chan ketQua, 1)
	m.mu.Lock()
	m.choKQ[e] = c
	m.mu.Unlock()
	return c, func() {
		m.mu.Lock()
		delete(m.choKQ, e)
		m.mu.Unlock()
	}
}

func (m *May) thuMucTam() string {
	d := filepath.Join(m.thuMuc, "tam")
	_ = os.MkdirAll(d, 0o700)
	return d
}
