//go:build gia

package main

// Facebook giả để thử: cùng bộ mã của cầu, chỉ thay phần nói chuyện với Facebook.
// Không có dòng nào ở đây nằm trong bản chạy thật.

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"go.mau.fi/util/configupgrade"
	"go.mau.fi/util/exhttp"
	"go.mau.fi/util/l10n"
	"go.mau.fi/util/ptr"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/database"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/simplevent"
	"maunium.net/go/mautrix/bridgev2/status"
	"maunium.net/go/mautrix/event"
	"maunium.net/go/mautrix/mediaproxy"

	"go.mau.fi/mautrix-meta/pkg/connector"
	"go.mau.fi/mautrix-meta/pkg/messagix/loginerrors"
	"go.mau.fi/mautrix-meta/pkg/messagix/socket"
	"go.mau.fi/mautrix-meta/pkg/messagix/table"
	"go.mau.fi/mautrix-meta/pkg/metaid"
	"go.mau.fi/mautrix-meta/pkg/msgconv"
	"go.mau.fi/mautrix-meta/pkg/msgconv/mediadl"
)

type MangGia struct {
	br   *bridgev2.Bridge
	mu   sync.Mutex
	gui  []string // nhật ký những gì "Facebook" nhận được
	so   int
	hong string // "chac" | "khongro": lần gửi kế tiếp hỏng kiểu nào
	tep  map[string][]byte
	cu   map[string][]*bridgev2.BackfillMessage // tin cũ từng cuộc, mới nhất nằm cuối
	hoi  map[string]int                         // số lần hỏi lấy bù từng cuộc
	sot  func(networkid.PortalKey, int64)
	tran int64                     // cỡ tệp lớn nhất chương trình cho tải
	doc  atomic.Int64              // đã đọc trên máy khác tới giờ này
	hoiX int                       // chừng này lần hỏi tin cũ tới đây sẽ hỏng
	mc   *msgconv.MessageConverter // phần đổi tin THẬT của thư viện, để thử đúng thứ sẽ chạy
}

var mangGia *MangGia

func moMang() (Mang, error) {
	mangGia = &MangGia{tep: map[string][]byte{}, cu: map[string][]*bridgev2.BackfillMessage{}, hoi: map[string]int{}}
	// lấy bù: đợi ngắn lại cho bài thử
	n := 5 * time.Millisecond
	if x, err := time.ParseDuration(os.Getenv("GIA_BU_NGHI")); err == nil {
		n = x
	}
	buChoNgo = 300 * time.Millisecond
	buChoNoi, buNhip, buNghi = 400*time.Millisecond, 100*time.Millisecond, [2]time.Duration{n, n}
	for i := range buLui {
		buLui[i] = 150 * time.Millisecond
	}
	if duongPC != "" {
		mangGia.ghi("đường %s", duongPC)
	}
	return mangGia, nil
}

var tenGia = map[string]string{"900": "Chủ Tài Khoản", "901": "Mẹ", "902": "Anh Hai", "903": "Bạn Cũ", metaAI: "Meta AI"}

const metaAI = "156025504001094"

func (g *MangGia) ghi(f string, a ...any) {
	g.mu.Lock()
	g.gui = append(g.gui, fmt.Sprintf(f, a...))
	g.mu.Unlock()
}

func (g *MangGia) lay() []string {
	g.mu.Lock()
	defer g.mu.Unlock()
	x := g.gui
	g.gui = nil
	return x
}

func (g *MangGia) Init(br *bridgev2.Bridge) { g.br, g.mc = br, msgconv.New(br, nil) }
func (g *MangGia) Start(context.Context) error {
	b, _ := os.ReadFile(g.soVang())
	for _, d := range strings.Split(string(b), "\n") {
		var v viecGia
		if json.Unmarshal([]byte(d), &v) == nil {
			g.vang(&v)
		}
	}
	return nil
}

func (g *MangGia) SetMaxFileSize(n int64) { g.tran = n }

func (g *MangGia) SetHistoryGapHandler(f func(networkid.PortalKey, int64)) { g.sot = f }

// soVang: Facebook giả nhớ tin tới lúc cầu không nối qua cả những lần tắt mở, như Facebook thật.
func (g *MangGia) soVang() string { return filepath.Join(g.br.Matrix.(*May).thuMuc, "vang.jsonl") }

// vang: có thêm so tin trên Facebook mà cầu không được báo, tin cuối ở giờ ts, cách nhau hai giây.
func (g *MangGia) vang(v *viecGia) {
	g.mu.Lock()
	defer g.mu.Unlock()
	ds := g.cu[v.Cuoc]
	for i := range v.So {
		ts := v.Ts - int64(v.So-1-i)*2000
		u := []string{v.Chu, "901", "902"}[i%3] // chu: số của chủ tài khoản
		ds = append(ds, &bridgev2.BackfillMessage{ConvertedMessage: &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage, Content: nhanGia("Lúc vắng " + strconv.FormatInt(ts, 10))}}},
			Sender: bridgev2.EventSender{IsFromMe: u == v.Chu, Sender: networkid.UserID(u)}, ID: networkid.MessageID(fmt.Sprintf("fb:v.%s.%d", v.Cuoc, ts)), Timestamp: time.UnixMilli(ts)})
	}
	slices.SortStableFunc(ds, func(a, b *bridgev2.BackfillMessage) int { return a.Timestamp.Compare(b.Timestamp) })
	g.cu[v.Cuoc] = ds
}
func (g *MangGia) GetName() bridgev2.BridgeName {
	return bridgev2.BridgeName{NetworkID: "gia", DisplayName: "Giả"}
}
func (g *MangGia) GetDBMetaTypes() database.MetaTypes {
	return (&connector.MetaConnector{}).GetDBMetaTypes()
}
func (g *MangGia) GetCapabilities() *bridgev2.NetworkGeneralCapabilities {
	return &bridgev2.NetworkGeneralCapabilities{ImplicitReadReceipts: true, DeleteAllParts: true}
}
func (g *MangGia) GetConfig() (string, any, configupgrade.Upgrader) {
	return "", nil, configupgrade.NoopUpgrader
}
func (g *MangGia) GetBridgeInfoVersion() (int, int)    { return 1, 1 }
func (g *MangGia) GetLoginFlows() []bridgev2.LoginFlow { return nil }
func (g *MangGia) LoadUserLogin(_ context.Context, l *bridgev2.UserLogin) error {
	l.Client = &KhachGia{g: g, l: l}
	return nil
}
func (g *MangGia) CreateLogin(_ context.Context, u *bridgev2.User, luong string) (bridgev2.LoginProcess, error) {
	if luong == "messenger-history-restore" {
		return &DangNhapGia{g: g, u: u}, nil
	}
	if luong != "facebook" {
		return nil, bridgev2.ErrInvalidLoginFlowID
	}
	return &DangNhapGia{g: g, u: u}, nil
}

func (g *MangGia) Download(_ context.Context, ma networkid.MediaID, _ map[string]string) (mediaproxy.GetMediaResponse, error) {
	b, ok := g.tep[string(ma)]
	if !ok {
		return nil, fmt.Errorf("không có tệp %s", ma)
	}
	if int64(len(b)) > g.tran {
		return nil, mediadl.ErrTooLargeFile
	}
	return &mediaproxy.GetMediaResponseData{Reader: io.NopCloser(bytes.NewReader(b)), ContentType: "image/png", ContentLength: int64(len(b))}, nil
}

// ---- đăng nhập ----

type DangNhapGia struct {
	g    *MangGia
	u    *bridgev2.User
	xong *bridgev2.LoginStep
}

func (d *DangNhapGia) Cancel() {}
func (d *DangNhapGia) Start(context.Context) (*bridgev2.LoginStep, error) {
	return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeCookies}, nil
}

// StartWithOverride: mở tin mã hoá cũ của tài khoản đã nối, hỏi chọn cách trước như thật
func (d *DangNhapGia) StartWithOverride(_ context.Context, l *bridgev2.UserLogin) (*bridgev2.LoginStep, error) {
	d.xong = &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeComplete, CompleteParams: &bridgev2.LoginCompleteParams{UserLoginID: l.ID, UserLogin: l}}
	return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeUserInput, StepID: "fi.mau.meta.history_restore",
		UserInputParams: &bridgev2.LoginUserInputParams{Fields: []bridgev2.LoginInputDataField{{ID: "history"}}}}, nil
}

func (d *DangNhapGia) SubmitCookies(ctx context.Context, c map[string]string) (*bridgev2.LoginStep, error) {
	if c["xs"] == "" || c["datr"] == "" {
		return nil, loginerrors.MissingCookies
	}
	if c["xs"] == "xacminh" {
		return nil, fmt.Errorf("%w: %w", loginerrors.Checkpoint, io.EOF)
	}
	ul, err := d.u.NewLogin(ctx, &database.UserLogin{ID: networkid.UserLoginID(c["c_user"]), RemoteName: tenGia[c["c_user"]]}, nil)
	if err != nil {
		return nil, err
	}
	d.xong = &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeComplete, CompleteParams: &bridgev2.LoginCompleteParams{UserLoginID: ul.ID, UserLogin: ul}}
	if c["xs"] == "coma" {
		return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeUserInput, StepID: "fi.mau.meta.history_pin",
			UserInputParams: &bridgev2.LoginUserInputParams{Fields: []bridgev2.LoginInputDataField{{ID: "pin"}}}}, nil
	}
	go ul.Client.Connect(context.Background())
	return d.xong, nil
}

func (d *DangNhapGia) SubmitUserInput(ctx context.Context, x map[string]string) (*bridgev2.LoginStep, error) {
	if h := x["history"]; h == "restore" || h == "recovery_code" {
		o := map[string]string{"restore": "pin", "recovery_code": "recovery_code"}[h]
		return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeUserInput, UserInputParams: &bridgev2.LoginUserInputParams{Fields: []bridgev2.LoginInputDataField{{ID: o}}}}, nil
	}
	if p := x["pin"]; p != "" && p != "123456" {
		return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeUserInput, Instructions: l10n.Message{Key: "x:login.step.history_pin_wrong.instructions", Params: l10n.Params{"attempts": 4}},
			UserInputParams: &bridgev2.LoginUserInputParams{Fields: []bridgev2.LoginInputDataField{{ID: "pin"}}}}, nil
	}
	go d.xong.CompleteParams.UserLogin.Client.Connect(context.Background())
	return d.xong, nil
}

// ---- khách ----

type KhachGia struct {
	g *MangGia
	l *bridgev2.UserLogin
}

func (k *KhachGia) khoa(cuoc string) networkid.PortalKey {
	return networkid.PortalKey{ID: networkid.PortalID(cuoc), Receiver: k.l.ID}
}

func (k *KhachGia) ai(u string) bridgev2.EventSender {
	return bridgev2.EventSender{IsFromMe: u == string(k.l.ID), Sender: networkid.UserID(u)}
}

func (k *KhachGia) Connect(ctx context.Context) {
	k.l.BridgeState.Send(status.BridgeState{StateEvent: status.StateConnected})
}
func (k *KhachGia) ReadWatermark(networkid.PortalID) int64 { return k.g.doc.Load() }
func (k *KhachGia) Disconnect()                            {}
func (k *KhachGia) IsLoggedIn() bool                       { return true }
func (k *KhachGia) LogoutRemote(context.Context)           { k.g.ghi("thoat %s", k.l.ID) }
func (k *KhachGia) IsThisUser(_ context.Context, u networkid.UserID) bool {
	return string(u) == string(k.l.ID)
}

func thongTin(u string) *bridgev2.UserInfo {
	return &bridgev2.UserInfo{Name: ptr.Ptr(tenGia[u]), Avatar: &bridgev2.Avatar{ID: networkid.AvatarID("a" + u), Get: func(context.Context) ([]byte, error) { return anhGia(u), nil }}}
}

func (k *KhachGia) GetUserInfo(_ context.Context, gh *bridgev2.Ghost) (*bridgev2.UserInfo, error) {
	if tenGia[string(gh.ID)] == "" {
		return nil, nil
	}
	return thongTin(string(gh.ID)), nil
}

func (k *KhachGia) thongTinCuoc(cuoc string, con bool) *bridgev2.ChatInfo {
	x := &bridgev2.ChatInfo{CanBackfill: con, Members: &bridgev2.ChatMemberList{IsFull: true}}
	ds := []string{string(k.l.ID), cuoc}
	loai := database.RoomTypeDM
	if cuoc[0] != '9' {
		ds, loai = []string{string(k.l.ID), "901", "902", "903"}, database.RoomTypeDefault
		x.Name = ptr.Ptr("Gia đình")
	} else {
		x.Members.OtherUserID = networkid.UserID(cuoc)
	}
	x.Type = &loai
	kieu := table.ONE_TO_ONE
	switch {
	case cuoc == "903":
		kieu = table.ENCRYPTED_OVER_WA_ONE_TO_ONE
	case cuoc[0] == '8': // nhóm mã hoá
		kieu = table.ENCRYPTED_OVER_WA_GROUP
	case loai == database.RoomTypeDefault:
		kieu = table.GROUP_THREAD
	}
	x.ExtraUpdates = func(_ context.Context, p *bridgev2.Portal) bool {
		pm := p.Metadata.(*metaid.PortalMetadata)
		doi := pm.ThreadType != kieu
		pm.ThreadType = kieu
		return doi
	}
	for _, u := range ds {
		x.Members.Members = append(x.Members.Members, bridgev2.ChatMember{EventSender: k.ai(u), UserInfo: thongTin(u)})
	}
	return x
}

func (k *KhachGia) GetChatInfo(_ context.Context, p *bridgev2.Portal) (*bridgev2.ChatInfo, error) {
	return k.thongTinCuoc(string(p.ID), false), nil
}

func (k *KhachGia) GetCapabilities(_ context.Context, p *bridgev2.Portal) *event.RoomFeatures {
	kem := event.CapLevelFullySupported
	if p.ID == "903" { // giả làm cuộc mã hoá
		kem = event.CapLevelDropped
	}
	f := &event.FileFeatures{MimeTypes: map[string]event.CapabilitySupportLevel{"*/*": event.CapLevelFullySupported}, Caption: kem, MaxCaptionLength: 2000, MaxSize: tranGui}
	return &event.RoomFeatures{ID: "gia" + string(p.ID), Reply: event.CapLevelFullySupported, Reaction: event.CapLevelFullySupported, ReactionCount: 1, Delete: event.CapLevelFullySupported, MaxTextLength: tranChu, TypingNotifications: true,
		File: event.FileFeatureMap{event.MsgImage: f, event.MsgVideo: f, event.MsgFile: f, event.MsgAudio: f, event.CapMsgGIF: f}}
}

func (k *KhachGia) HandleMatrixMessage(ctx context.Context, m *bridgev2.MatrixMessage) (*bridgev2.MatrixMessageResponse, error) {
	k.g.mu.Lock()
	hong := k.g.hong
	k.g.hong = ""
	k.g.so++
	so := k.g.so
	k.g.mu.Unlock()
	switch hong {
	case "chac":
		return nil, bridgev2.WrapErrorInStatus(io.EOF).WithMessage("not connected to Facebook").WithIsCertain(true)
	case "khongro":
		return nil, bridgev2.WrapErrorInStatus(io.EOF).WithMessage("no response from Facebook").WithIsCertain(false)
	}
	tep := ""
	if m.Content.URL != "" {
		b, err := k.g.br.Bot.DownloadMedia(ctx, m.Content.URL, nil)
		if err != nil {
			return nil, err
		}
		tep = fmt.Sprintf(" tep=%s:%s:%d:%dx%d", m.Content.MsgType, m.Content.GetFileName(), len(b), m.Content.Info.Width, m.Content.Info.Height)
	}
	tl := ""
	if m.ReplyTo != nil {
		tl = " tl=" + string(m.ReplyTo.ID)
	}
	if m.Content.FormattedBody != "" {
		tl += " html=" + m.Content.FormattedBody
	}
	chu := m.Content.Body
	if m.Content.URL != "" {
		chu = m.Content.GetCaption()
	}
	if m.Content.FormattedBody != "" { // đúng thứ thư viện sẽ gửi cho Facebook
		if m.Portal.Metadata.(*metaid.PortalMetadata).ThreadType.IsWhatsApp() {
			t := k.g.mc.TextToWhatsApp(ctx, m.Portal, m.Content)
			tl += fmt.Sprintf(" that=%q", t.GetText())
			for _, l := range t.GetCommands() {
				tl += fmt.Sprintf(" lenh=%s,%d,%d", l.GetCommandType(), l.GetOffset(), l.GetLength())
			}
		} else {
			viec, err := k.g.mc.ToMeta(ctx, nil, m.Event, m.Content, nil, nil, 1, false, m.Portal, 0)
			if err != nil {
				return nil, err
			}
			t := viec[0].(*socket.SendMessageTask)
			tl += fmt.Sprintf(" that=%q", t.Text)
			if d := t.MentionData; d != nil {
				tl += fmt.Sprintf(" nhac=%s|%s|%s|%s", d.MentionTypes, d.MentionIDs, d.MentionOffsets, d.MentionLengths)
			}
		}
	}
	k.g.ghi("gui %s %q txn=%s%s%s", m.Portal.ID, chu, m.InputTransactionID, tep, tl)
	return &bridgev2.MatrixMessageResponse{DB: &database.Message{ID: networkid.MessageID(fmt.Sprintf("fb:gui%d", so)), SenderID: networkid.UserID(k.l.ID), Timestamp: time.Now()}}, nil
}

func (k *KhachGia) PreHandleMatrixReaction(_ context.Context, m *bridgev2.MatrixReaction) (bridgev2.MatrixReactionPreResponse, error) {
	return bridgev2.MatrixReactionPreResponse{SenderID: networkid.UserID(k.l.ID), Emoji: m.Content.RelatesTo.Key, MaxReactions: 1}, nil
}
func (k *KhachGia) HandleMatrixReaction(_ context.Context, m *bridgev2.MatrixReaction) (*database.Reaction, error) {
	k.g.ghi("cx %s %s", m.TargetMessage.ID, m.PreHandleResp.Emoji)
	return &database.Reaction{}, nil
}
func (k *KhachGia) HandleMatrixReactionRemove(_ context.Context, m *bridgev2.MatrixReactionRemove) error {
	k.g.ghi("bocx %s", m.TargetReaction.MessageID)
	return nil
}
func (k *KhachGia) HandleMatrixMessageRemove(_ context.Context, m *bridgev2.MatrixMessageRemove) error {
	k.g.ghi("xoa %s", m.TargetMessage.ID)
	return nil
}
func (k *KhachGia) HandleMatrixReadReceipt(_ context.Context, m *bridgev2.MatrixReadReceipt) error {
	x := ""
	if m.ExactMessage != nil {
		x = string(m.ExactMessage.ID)
	}
	k.g.ghi("xem %s %s ngam=%v", m.Portal.ID, x, m.Implicit)
	return nil
}
func (k *KhachGia) HandleMatrixTyping(_ context.Context, m *bridgev2.MatrixTyping) error {
	k.g.ghi("go %s %v", m.Portal.ID, m.IsTyping)
	return nil
}

func (k *KhachGia) ResolveIdentifier(ctx context.Context, u string, tao bool) (*bridgev2.ResolveIdentifierResponse, error) {
	if tenGia[u] == "" {
		return nil, nil
	}
	gh, err := k.g.br.GetGhostByID(ctx, networkid.UserID(u))
	if err != nil {
		return nil, err
	}
	x := &bridgev2.ResolveIdentifierResponse{Ghost: gh, UserID: networkid.UserID(u), UserInfo: thongTin(u)}
	if tao {
		x.Chat = &bridgev2.CreateChatResponse{PortalKey: k.khoa(u), PortalInfo: k.thongTinCuoc(u, false)}
	}
	return x, nil
}

func (k *KhachGia) FetchMessages(_ context.Context, q bridgev2.FetchMessagesParams) (*bridgev2.FetchMessagesResponse, error) {
	k.g.mu.Lock()
	defer k.g.mu.Unlock()
	ds := k.g.cu[string(q.Portal.ID)]
	moc := time.Now().Add(time.Hour)
	if q.AnchorMessage != nil {
		moc = q.AnchorMessage.Timestamp
	}
	var cho choDoc
	if q.Cursor != "" {
		if err := json.Unmarshal([]byte(q.Cursor), &cho); err != nil || strings.HasPrefix(cho.MessageID, "fb:") {
			return nil, fmt.Errorf("chỗ đọc lạ: %s", q.Cursor)
		}
		moc = time.UnixMilli(cho.Timestamp)
		k.g.hoi[string(q.Portal.ID)]++
	}
	if k.g.hoiX > 0 && (q.Forward || q.Cursor != "") {
		k.g.hoiX--
		if q.Forward {
			go k.g.sot(q.Portal.PortalKey, 0)
		}
		return nil, errors.New("failed to backfill history")
	}
	var ra []*bridgev2.BackfillMessage
	for _, m := range ds {
		if q.Forward && q.AnchorMessage != nil && m.Timestamp.After(moc) || (!q.Forward || q.AnchorMessage == nil) && m.Timestamp.Before(moc) {
			ra = append(ra, m)
		}
	}
	con := false
	if len(ra) > q.Count {
		ra, con = ra[len(ra)-q.Count:], true
	}
	tl := &bridgev2.FetchMessagesResponse{Messages: slices.Clone(ra), HasMore: con, Forward: q.Forward, MarkRead: false}
	if q.Cursor != "" {
		if len(ra) > 0 {
			cho = choDoc{ra[0].Timestamp.UnixMilli(), strings.TrimPrefix(string(ra[0].ID), "fb:")}
		}
		b, _ := json.Marshal(cho)
		tl.Cursor = networkid.PaginationCursor(b)
	}
	return tl, nil
}

// ---- đưa việc vào, như thể Facebook báo tới ----

type viecGia struct {
	Viec string `json:"viec"` // cuoc | tin | sua | xoa | cx | xem | go | chuadoc | tt | ten
	Cuoc string `json:"cuoc"`
	Uid  string `json:"uid"`
	Mid  string `json:"mid"`
	Chu  string `json:"chu"`
	Loai string `json:"loai"`
	Tl   string `json:"tl"`
	Icon string `json:"icon"`
	Ts   int64  `json:"ts"`
	So   int    `json:"so"`
	St   string `json:"st"`
	Nhac bool   `json:"nhac"`
	// Loai "that": tin dựng từ bảng của Facebook, đổi bằng đúng mã của thư viện
	Tieu  string              `json:"tieu"`  // tiêu đề của phần kèm không có ảnh
	Nguon string              `json:"nguon"` // link nguồn của phần kèm, nhiều link thì cách nhau một khoảng trắng
	Cta   string              `json:"cta"`   // loại nút của phần kèm, như xma_rtc_missed_video là cuộc gọi
	Anh   string              `json:"anh"`   // "kem": tin có ảnh gửi kèm, "xma": phần kèm có ảnh, "hong": phần kèm có ảnh mà không tải được
	Kieu  *socket.MentionData `json:"kieu"`
}

// that dựng một tin như bảng Facebook gửi về rồi đổi bằng mã thật của thư viện.
func (g *MangGia) that(ctx context.Context, k *KhachGia, p *bridgev2.Portal, y bridgev2.MatrixAPI, v *viecGia) (*bridgev2.ConvertedMessage, error) {
	so := func(s string) int64 { n, _ := strconv.ParseInt(s, 10, 64); return n }
	m := &table.WrappedMessage{LSInsertMessage: &table.LSInsertMessage{Text: v.Chu, SenderId: so(v.Uid), ThreadKey: so(v.Cuoc), MessageId: v.Mid}}
	if d := v.Kieu; d != nil {
		m.MentionIds, m.MentionTypes, m.MentionOffsets, m.MentionLengths = d.MentionIDs, d.MentionTypes, d.MentionOffsets, d.MentionLengths
		g.mc.ObserveMentionFormat(ctx, d, m.ThreadKey, m.SenderId)
	}
	xma := func(tieu, nguon, anh string) {
		x := &table.WrappedXMA{LSInsertXmaAttachment: &table.LSInsertXmaAttachment{TitleText: tieu, PreviewUrl: anh}}
		if nguon != "" || v.Cta != "" {
			x.CTA = &table.LSInsertAttachmentCta{ActionUrl: nguon, Type_: v.Cta}
		}
		m.XMAAttachments = append(m.XMAAttachments, x)
	}
	g.mc.DirectMedia = v.Anh != "hong"
	switch v.Anh {
	case "kem":
		m.BlobAttachments = append(m.BlobAttachments, &table.LSInsertBlobAttachment{AttachmentType: table.AttachmentTypeImage, AttachmentFbid: "1", Filename: "a.png", PreviewUrl: "https://example.com/a.png", PreviewUrlMimeType: "image/png"})
	case "xma":
		xma("", "", "https://example.com/a.png")
	case "hong":
		mediadl.SetHTTP(exhttp.SensibleClientSettings)
		xma("", "", "http://127.0.0.1:9/a.png")
	}
	for i, n := range strings.Fields(v.Nguon) {
		xma(v.Tieu, n, "")
		if i == 0 {
			v.Tieu = ""
		}
	}
	if v.Tieu != "" || (v.Cta != "" && v.Nguon == "") {
		xma(v.Tieu, "", "")
	}
	return g.mc.ToMatrix(ctx, p, nil, k.l, y, networkid.MessageID(v.Mid), m)
}

func (g *MangGia) khach(acc string) *KhachGia {
	for _, l := range g.br.GetAllCachedUserLogins() {
		if l.UserMXID.Localpart() == acc {
			return l.Client.(*KhachGia)
		}
	}
	return nil
}

func nhanGia(chu string) *event.MessageEventContent {
	return &event.MessageEventContent{MsgType: event.MsgText, Body: chu, Mentions: &event.Mentions{}}
}

func (g *MangGia) phan(k *KhachGia, v *viecGia) []*bridgev2.ConvertedMessagePart {
	nd := nhanGia(v.Chu)
	loai, them := event.EventMessage, map[string]any{}
	tep := func(t event.MessageType, ten, mime string) {
		g.mu.Lock()
		g.tep["m"+v.Mid] = anhGia(v.Mid)
		if v.So > 0 { // tệp nặng chừng này MB
			g.tep["m"+v.Mid] = append(g.tep["m"+v.Mid], make([]byte, v.So*1000*1000)...)
		}
		g.mu.Unlock()
		u, _ := g.br.Matrix.GenerateContentURI(context.Background(), networkid.MediaID("m"+v.Mid))
		nd.MsgType, nd.URL, nd.Info = t, u, &event.FileInfo{MimeType: mime, Size: len(g.tep["m"+v.Mid]), Width: 320, Height: 200, Duration: 0}
		nd.Body, nd.FileName = ten, ""
		if v.Chu != "" {
			nd.Body, nd.FileName = v.Chu, ten
		}
	}
	switch v.Loai {
	case "photo":
		tep(event.MsgImage, "anh.png", "image/png")
	case "video":
		tep(event.MsgVideo, "video.mp4", "video/mp4")
	case "gif":
		tep(event.MsgVideo, "gif.mp4", "video/mp4")
		nd.Info.MauGIF = true
	case "voice":
		tep(event.MsgAudio, "audio.m4a", "audio/mp4")
		nd.MSC3245Voice, nd.Info.Duration = &event.MSC3245Voice{}, 5000
	case "file":
		tep(event.MsgFile, "Hop dong.pdf", "application/pdf")
	case "sticker":
		tep(event.MsgImage, "nhandan.png", "image/png")
		loai = event.EventSticker
	case "loc":
		nd.MsgType, nd.GeoURI = event.MsgLocation, "geo:10.776889,106.700806"
	case "call":
		nd.BeeperActionMessage = &event.BeeperActionMessage{Type: event.BeeperActionMessageCall, CallType: event.BeeperActionMessageCallTypeVideo}
	case "link":
		nd.BeeperLinkPreviews = []*event.BeeperLinkPreview{{LinkPreview: event.LinkPreview{CanonicalURL: "https://example.com/bai", Title: "Tiêu đề bài", Description: "Mô tả"}}}
	case "note":
		nd.MsgType = event.MsgNotice
	case "mahoa":
		nd.MsgType, nd.Body = event.MsgNotice, "Decrypting message failed, waiting for sender to re-send..."
		them["fi.mau.meta.undecryptable"] = true
	}
	if v.Nhac {
		nd.Mentions.UserIDs = append(nd.Mentions.UserIDs, k.l.UserMXID)
	}
	return []*bridgev2.ConvertedMessagePart{{Type: loai, Content: nd, Extra: them}}
}

func (g *MangGia) nhanTin(k *KhachGia, v *viecGia) *bridgev2.ConvertedMessage {
	c := &bridgev2.ConvertedMessage{Parts: g.phan(k, v)}
	if v.Tl != "" {
		c.ReplyTo = &networkid.MessageOptionalPartID{MessageID: networkid.MessageID(v.Tl)}
	}
	return c
}

func (g *MangGia) dua(acc string, v *viecGia) error {
	k := g.khach(acc)
	if k == nil {
		return fmt.Errorf("chưa đăng nhập %s", acc)
	}
	luc := time.Now()
	if v.Ts != 0 {
		luc = time.UnixMilli(v.Ts)
	}
	meta := func(t bridgev2.RemoteEventType) simplevent.EventMeta {
		return simplevent.EventMeta{Type: t, PortalKey: k.khoa(v.Cuoc), Sender: k.ai(v.Uid), Timestamp: luc}
	}
	var e bridgev2.RemoteEvent
	switch v.Viec {
	case "cuoc": // có trong danh sách, kèm so tin cũ
		g.mu.Lock()
		ds := g.cu[v.Cuoc]
		for i := range v.So {
			u := []string{string(k.l.ID), "901", "902"}[i%3]
			if v.Cuoc[0] == '9' && u != string(k.l.ID) {
				u = v.Cuoc
			}
			ds = append(ds, &bridgev2.BackfillMessage{ConvertedMessage: &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage, Content: nhanGia("Tin cũ số " + strconv.Itoa(i+1))}}},
				Sender: k.ai(u), ID: networkid.MessageID(fmt.Sprintf("fb:cu.%s.%d", v.Cuoc, i+1)), Timestamp: luc.Add(time.Duration(i-v.So) * time.Minute)})
		}
		g.cu[v.Cuoc] = ds
		g.mu.Unlock()
		m := meta(bridgev2.RemoteEventChatResync)
		m.CreatePortal = true
		x := &simplevent.ChatResync{EventMeta: m, ChatInfo: k.thongTinCuoc(v.Cuoc, true)}
		if v.So > 0 {
			x.LatestMessageTS = luc
		}
		e = x
	case "tin":
		m := meta(bridgev2.RemoteEventMessage)
		m.CreatePortal = true
		if v.Loai == "that" {
			e = &simplevent.Message[any]{EventMeta: m, ID: networkid.MessageID(v.Mid),
				ConvertMessageFunc: func(ctx context.Context, p *bridgev2.Portal, y bridgev2.MatrixAPI, _ any) (*bridgev2.ConvertedMessage, error) {
					return g.that(ctx, k, p, y, v)
				}}
			break
		}
		if v.Loai == "nangcap" { // tin mã hoá tới lại, lần này mở được
			m.Type = bridgev2.RemoteEventMessageUpsert
			v.Loai = ""
			nd := g.nhanTin(k, v)
			e = &simplevent.PreConvertedMessage{EventMeta: m, ID: networkid.MessageID(v.Mid), Data: nd,
				HandleExistingFunc: func(_ context.Context, _ *bridgev2.Portal, _ bridgev2.MatrixAPI, co []*database.Message) (bridgev2.UpsertResult, error) {
					return bridgev2.UpsertResult{SubEvents: []bridgev2.RemoteEvent{&simplevent.Message[any]{EventMeta: m.WithType(bridgev2.RemoteEventEdit), TargetMessage: networkid.MessageID(v.Mid),
						ConvertEditFunc: func(context.Context, *bridgev2.Portal, bridgev2.MatrixAPI, []*database.Message, any) (*bridgev2.ConvertedEdit, error) {
							return &bridgev2.ConvertedEdit{ModifiedParts: []*bridgev2.ConvertedEditPart{nd.Parts[0].ToEditPart(co[0])}}, nil
						}}}}, nil
				}}
			break
		}
		e = &simplevent.PreConvertedMessage{EventMeta: m, ID: networkid.MessageID(v.Mid), Data: g.nhanTin(k, v)}
	case "sua":
		e = &simplevent.Message[any]{EventMeta: meta(bridgev2.RemoteEventEdit), TargetMessage: networkid.MessageID(v.Mid),
			ConvertEditFunc: func(_ context.Context, _ *bridgev2.Portal, _ bridgev2.MatrixAPI, co []*database.Message, _ any) (*bridgev2.ConvertedEdit, error) {
				return &bridgev2.ConvertedEdit{ModifiedParts: []*bridgev2.ConvertedEditPart{{Part: co[0], Type: event.EventMessage, Content: nhanGia(v.Chu)}}}, nil
			}}
	case "xoa":
		e = &simplevent.MessageRemove{EventMeta: meta(bridgev2.RemoteEventMessageRemove), TargetMessage: networkid.MessageID(v.Mid)}
	case "cx":
		t := bridgev2.RemoteEventReaction
		if v.Icon == "" {
			t = bridgev2.RemoteEventReactionRemove
		}
		e = &simplevent.Reaction{EventMeta: meta(t), TargetMessage: networkid.MessageID(v.Mid), Emoji: v.Icon}
	case "xem":
		e = &simplevent.Receipt{EventMeta: meta(bridgev2.RemoteEventReadReceipt), LastTarget: networkid.MessageID(v.Mid), ReadUpTo: luc}
	case "nhan":
		e = &simplevent.Receipt{EventMeta: meta(bridgev2.RemoteEventDeliveryReceipt), Targets: []networkid.MessageID{networkid.MessageID(v.Mid)}}
	case "chuadoc":
		e = &simplevent.MarkUnread{EventMeta: meta(bridgev2.RemoteEventMarkUnread), Unread: true}
	case "go":
		e = &simplevent.Typing{EventMeta: meta(bridgev2.RemoteEventTyping), Timeout: 10 * time.Second}
	case "matcuoc":
		e = &simplevent.ChatDelete{EventMeta: meta(bridgev2.RemoteEventChatDelete), OnlyForMe: true}
	case "tenphong":
		e = &simplevent.ChatInfoChange{EventMeta: meta(bridgev2.RemoteEventChatInfoChange), ChatInfoChange: &bridgev2.ChatInfoChange{ChatInfo: &bridgev2.ChatInfo{Name: ptr.Ptr(v.Chu)}}}
	case "tatcuoc":
		den := event.MutedForever
		if v.Ts != 0 {
			den = luc
		}
		e = &simplevent.ChatInfoChange{EventMeta: meta(bridgev2.RemoteEventChatInfoChange), ChatInfoChange: &bridgev2.ChatInfoChange{ChatInfo: &bridgev2.ChatInfo{UserLocal: &bridgev2.UserLocalPortalInfo{MutedUntil: &den}}}}
	case "tt":
		s := status.BridgeState{StateEvent: status.BridgeStateEvent(v.St), Error: status.BridgeStateErrorCode(v.Loai)}
		k.l.BridgeState.Send(s)
		return nil
	case "vang":
		if v.Ts == 0 {
			v.Ts = luc.UnixMilli()
		}
		v.Chu = string(k.l.ID)
		b, _ := json.Marshal(v)
		f, err := os.OpenFile(g.soVang(), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
		if err != nil {
			return err
		}
		defer f.Close()
		if _, err = f.Write(append(b, '\n')); err != nil {
			return err
		}
		g.vang(v)
		return nil
	case "dongbo": // Facebook báo cuộc này có tin mới hơn, như lúc vừa nối lại
		g.mu.Lock()
		cuoi := g.cu[v.Cuoc][len(g.cu[v.Cuoc])-1].Timestamp
		g.mu.Unlock()
		e = &simplevent.ChatResync{EventMeta: meta(bridgev2.RemoteEventChatResync), LatestMessageTS: cuoi}
	case "dadoc":
		g.doc.Store(v.Ts)
		return nil
	case "hoatdong": // Facebook báo cuộc này có hoạt động mới mà không kèm tin nào
		g.sot(k.khoa(v.Cuoc), v.Ts)
		return nil
	case "hoihong":
		g.mu.Lock()
		g.hoiX = v.So
		g.mu.Unlock()
		return nil
	case "noitu": // như đã nối tài khoản này từ lúc ts
		m := g.br.Matrix.(*May)
		_ = m.tuLuc(context.Background(), string(k.l.ID))
		m.mu.Lock()
		m.tu[string(k.l.ID)] = v.Ts
		m.mu.Unlock()
		_, err := m.kho.Exec(context.Background(), "UPDATE mm_tk SET tu=$1", v.Ts)
		return err
	case "boho": // như kho của bản trước, chưa có mốc nào
		_, err := g.br.Matrix.(*May).kho.Exec(context.Background(), "DROP TABLE mm_ho; DROP TABLE mm_soat")
		return err
	case "hong":
		g.mu.Lock()
		g.hong = v.Loai
		g.mu.Unlock()
		return nil
	default:
		return fmt.Errorf("việc giả lạ: %s", v.Viec)
	}
	g.br.QueueRemoteEvent(k.l, e)
	return nil
}

func init() {
	// lệnh "gia": bài thử của app đưa việc vào; "gialay": Facebook giả đã nhận được gì
	bangLenh["gia"] = lenhBang{func(c *Cau, _ context.Context, q *Lenh) (any, error) {
		var v viecGia
		if err := json.Unmarshal([]byte(q.Chu), &v); err != nil {
			return nil, err
		}
		return nil, mangGia.dua(q.Acc, &v)
	}, 10 * time.Second}
	bangLenh["giahoi"] = lenhBang{func(c *Cau, ctx context.Context, _ *Lenh) (any, error) { // đã hỏi lấy bù mấy lần, còn mấy mốc, mấy mốc đang lấy
		mangGia.mu.Lock()
		hoi := maps.Clone(mangGia.hoi)
		mangGia.mu.Unlock()
		var moc, dang int
		err := c.m.kho.QueryRow(ctx, "SELECT COUNT(*), COUNT(CASE WHEN den>0 THEN 1 END) FROM mm_ho").Scan(&moc, &dang)
		return map[string]any{"hoi": hoi, "moc": moc, "dang": dang}, err
	}, 10 * time.Second}
	bangLenh["gialay"] = lenhBang{func(*Cau, context.Context, *Lenh) (any, error) {
		return map[string]any{"ds": append([]string{}, mangGia.lay()...)}, nil
	}, 10 * time.Second}
}

// anhGia: ảnh PNG 320x200, màu theo tên, để nhìn hình chụp còn phân biệt được.
func anhGia(ten string) []byte { return vePNG(strings.TrimSpace(ten)) }

func voiMay(ctx context.Context, m map[string]string) context.Context {
	if b := docMay(m); b != nil {
		mangGia.ghi("trình duyệt %s trên %s", b.Name, b.OS)
	}
	return ctx
}
