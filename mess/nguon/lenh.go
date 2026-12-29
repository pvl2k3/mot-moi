package main

import (
	"context"
	"errors"
	"fmt"
	"html"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"os"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf16"

	"go.mau.fi/util/random"
	_ "golang.org/x/image/webp"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/database"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/provisionutil"
	"maunium.net/go/mautrix/event"
	"maunium.net/go/mautrix/id"
	"maunium.net/go/mautrix/mediaproxy"

	"go.mau.fi/mautrix-meta/pkg/messagix/table"
	"go.mau.fi/mautrix-meta/pkg/metaid"
	"go.mau.fi/mautrix-meta/pkg/msgconv/textfmt"
)

const (
	tranGui  = 25 * 1000 * 1000   // Messenger nhận tối đa 25 MB một tệp
	tranNhan = 2000 * 1000 * 1000 // tệp người khác gửi tới thì có thể to hơn nhiều, app tự nói mỗi lần tải tối đa bao nhiêu
	tranChu  = 20000
)

type tepGui struct {
	Path string `json:"path"`
	Ten  string `json:"ten"`
	Mime string `json:"mime"`
	W    int    `json:"w"`
	H    int    `json:"h"`
	Dai  int    `json:"dai"`
}

type nhacAi struct {
	Uid string `json:"uid"`
	Vt  int    `json:"vt"` // vị trí trong chuỗi, đếm như JavaScript
	Dai int    `json:"dai"`
	// Loai rỗng là nhắc một người. "t": gọi cả nhóm, "s": gửi không báo, "ai": hỏi Meta AI. Ba loại này không có uid.
	Loai string `json:"loai"`
}

// khongChac: không biết Facebook đã nhận hay chưa. App phải nói đúng như vậy, không được tự gửi lại.
type khongChac struct{ e error }

func (k khongChac) Error() string { return k.e.Error() }
func (k khongChac) Unwrap() error { return k.e }

func (c *Cau) phongCua(ctx context.Context, q *Lenh) (*bridgev2.UserLogin, *bridgev2.Portal, error) {
	l, err := c.dangNhapCua(ctx, q.Acc)
	if err != nil {
		return nil, nil, err
	}
	p, err := c.br.GetExistingPortalByKey(ctx, networkid.PortalKey{ID: networkid.PortalID(q.Conv), Receiver: l.ID})
	if err != nil {
		return nil, nil, err
	} else if p == nil || p.MXID == "" {
		return nil, nil, loi("Cuộc trò chuyện này không còn trên Messenger.")
	}
	return l, p, nil
}

// day đưa một việc vào cầu rồi chờ Facebook trả lời.
func (c *Cau) day(ctx context.Context, e *event.Event) (id.EventID, error) {
	cho, thoi := c.m.lapCho(e.ID)
	defer thoi()
	kq := c.br.QueueMatrixEvent(c.log.WithContext(context.WithoutCancel(ctx)), e)
	if kq.Error != nil && !kq.Queued {
		select {
		case k := <-cho:
			return ketLuan(k)
		default:
			return "", kq.Error
		}
	}
	select {
	case k := <-cho:
		return ketLuan(k)
	case <-ctx.Done():
		return "", khongChac{loi("Facebook không trả lời, không rõ tin đã đi chưa. Kiểm tra trong Messenger trước khi gửi lại.")}
	}
}

func ketLuan(k ketQua) (id.EventID, error) {
	if k.loi == "" {
		return k.mid, nil
	}
	if k.chac {
		return "", loi(k.loi)
	}
	return "", khongChac{loi(k.loi)}
}

func maViec(txn int64) id.EventID {
	return id.EventID(database.NetworkTxnMXIDPrefix + strconv.FormatInt(txn, 10))
}

func (c *Cau) suKien(q *Lenh, r id.RoomID, loai event.Type, txn int64, nd any) *event.Event {
	return &event.Event{
		ID: maViec(txn), Type: loai, Sender: mxCho(q.Acc), RoomID: r, Timestamp: time.Now().UnixMilli(),
		Content: event.Content{Parsed: nd, Raw: map[string]any{}},
	}
}

// gui: gửi chữ, hoặc một tệp kèm chữ. Gửi lại cùng số txn thì Facebook coi là cùng một tin.
func (c *Cau) gui(ctx context.Context, q *Lenh) (any, error) {
	txn, err := strconv.ParseInt(q.Txn, 10, 64)
	if err != nil || txn <= 0 {
		return nil, errors.New("thiếu số thứ tự gửi")
	}
	if len([]rune(q.Chu)) > tranChu {
		return nil, loi("Messenger chỉ nhận tối đa 20.000 chữ một tin.")
	}
	l, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	rel := func() *event.RelatesTo {
		if q.Tl == "" {
			return nil
		}
		return (&event.RelatesTo{}).SetReplyTo(maTin(string(l.ID), q.Tl))
	}
	chuND := func() *event.MessageEventContent {
		nd := &event.MessageEventContent{MsgType: event.MsgText, Body: q.Chu, RelatesTo: rel(), Mentions: &event.Mentions{}}
		ganNhac(nd, q.Chu, q.Nhac)
		return nd
	}
	kq := map[string]any{}
	ghi := func(x map[string]any, ma id.EventID) {
		x["mid"], x["ts"] = midCua(ma), time.Now().UnixMilli()
		if t, err := c.br.DB.Message.GetPartByMXID(ctx, ma); err == nil && t != nil {
			x["ts"] = t.Timestamp.UnixMilli()
		}
	}
	if q.Tep == nil {
		if strings.TrimSpace(q.Chu) == "" {
			return nil, loi("Tin không có nội dung.")
		}
		ma, err := c.day(ctx, c.suKien(q, p.MXID, event.EventMessage, txn, chuND()))
		if err != nil {
			return nil, err
		}
		ghi(kq, ma)
		return kq, nil
	}

	nd, bo, err := c.ndTep(q.Tep)
	if err != nil {
		return nil, err
	}
	defer bo()
	nd.RelatesTo = rel()
	kem := false
	if q.Chu != "" && len(q.Nhac) == 0 { // chữ kèm ảnh, tệp không mang được chỗ nhắc tên, nên có nhắc ai thì gửi chữ thành tin riêng
		loai := nd.MsgType
		if nd.Info.MimeType == "image/gif" {
			loai = event.CapMsgGIF
		}
		if f := l.Client.GetCapabilities(ctx, p).File[loai]; f != nil && f.Caption.Partial() {
			kem = true
			nd.FileName, nd.Body = nd.Body, q.Chu
		}
	}
	ma, err := c.day(ctx, c.suKien(q, p.MXID, event.EventMessage, txn, nd))
	if err != nil {
		return nil, err
	}
	ghi(kq, ma)
	if q.Chu != "" && !kem { // có nhắc ai, hoặc cuộc mã hoá (Messenger bỏ chữ kèm ảnh), thì chữ là tin riêng
		x := map[string]any{}
		n := chuND()
		n.RelatesTo = nil
		if ma, err = c.day(ctx, c.suKien(q, p.MXID, event.EventMessage, txn+1, n)); err != nil {
			x["loi"] = dichLoi(err).Error()
		} else {
			ghi(x, ma)
		}
		kq["chu"] = x
	}
	return kq, nil
}

var xuongDong = strings.NewReplacer("\r\n", "<br>", "\n", "<br>", "\r", "<br>")

func ganNhac(nd *event.MessageEventContent, chu string, ds []nhacAi) {
	if len(ds) == 0 {
		return
	}
	u := utf16.Encode([]rune(chu))
	ds = slices.Clone(ds)
	slices.SortFunc(ds, func(a, b nhacAi) int { return a.Vt - b.Vt })
	var b strings.Builder
	viet := func(x []uint16) {
		b.WriteString(xuongDong.Replace(html.EscapeString(string(utf16.Decode(x)))))
	}
	het := 0
	for _, n := range ds {
		if n.Vt < het || n.Dai <= 0 || n.Vt+n.Dai > len(u) {
			continue
		}
		var mx id.UserID
		switch {
		case n.Loai == "t" || n.Loai == "s" || n.Loai == "ai":
			mx = id.UserID(textfmt.CommandMentionPrefix + n.Loai + ":" + mien)
		case n.Loai != "" || n.Uid == "" || strings.Trim(n.Uid, "0123456789") != "":
			continue
		default:
			mx = mxNguoi(networkid.UserID(n.Uid))
			nd.Mentions.UserIDs = append(nd.Mentions.UserIDs, mx)
		}
		viet(u[het:n.Vt])
		fmt.Fprintf(&b, `<a href="%s">`, mx.URI().MatrixToURL())
		viet(u[n.Vt : n.Vt+n.Dai])
		b.WriteString("</a>")
		het = n.Vt + n.Dai
	}
	if het == 0 {
		return
	}
	viet(u[het:])
	nd.Format, nd.FormattedBody = event.FormatHTML, b.String()
}

// ndTep dựng nội dung tin từ một tệp trên máy. bo() quên đường dẫn sau khi gửi xong.
func (c *Cau) ndTep(t *tepGui) (*event.MessageEventContent, func(), error) {
	st, err := os.Stat(t.Path)
	if err != nil || st.IsDir() {
		return nil, nil, loi("Không đọc được tệp cần gửi.")
	}
	if st.Size() > tranGui {
		return nil, nil, loi("Messenger chỉ nhận tệp tối đa 25 MB.")
	}
	nd := &event.MessageEventContent{Body: t.Ten, Mentions: &event.Mentions{}, Info: &event.FileInfo{MimeType: t.Mime, Size: int(st.Size())}}
	if nd.Body == "" {
		nd.Body = "tep"
	}
	switch t.Mime {
	case "image/jpeg", "image/png", "image/gif", "image/webp":
		nd.MsgType = event.MsgImage
		if t.W <= 0 || t.H <= 0 {
			if f, err := os.Open(t.Path); err == nil {
				if k, _, err := image.DecodeConfig(f); err == nil {
					t.W, t.H = k.Width, k.Height
				}
				_ = f.Close()
			}
		}
	case "video/mp4", "video/quicktime":
		nd.MsgType = event.MsgVideo
	case "audio/mpeg", "audio/mp4", "audio/wav":
		nd.MsgType = event.MsgAudio
	default:
		nd.MsgType = event.MsgFile
	}
	nd.Info.Width, nd.Info.Height, nd.Info.Duration = t.W, t.H, t.Dai
	ma := "f-" + random.String(20)
	nd.URL = id.ContentURIString("mxc://" + mien + "/" + ma)
	c.m.mu.Lock()
	c.m.tepGui[ma] = t.Path
	c.m.mu.Unlock()
	return nd, func() {
		// Hết giờ chờ mà cầu còn đang gửi thì vẫn cần đường dẫn thêm một lúc.
		time.AfterFunc(10*time.Minute, func() {
			c.m.mu.Lock()
			delete(c.m.tepGui, ma)
			c.m.mu.Unlock()
		})
	}, nil
}

func (c *Cau) thuHoi(ctx context.Context, q *Lenh) (any, error) {
	_, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	dich := maTin(string(p.Receiver), q.Mid)
	e := c.suKien(q, p.MXID, event.EventRedaction, viecMoi(), &event.RedactionEventContent{Redacts: dich})
	e.Redacts = dich
	if _, err = c.day(ctx, e); err != nil {
		return nil, err
	}
	return nil, c.m.ra.them(ctx, "xoa", map[string]any{"acc": q.Acc, "conv": q.Conv, "mid": q.Mid, "uid": string(p.Receiver), "toi": true, "ts": time.Now().UnixMilli()})
}

// viecMoi: số cho việc không cần gửi lại (thu hồi, thả cảm xúc).
func viecMoi() int64 { return time.Now().UnixNano() }

func (c *Cau) camXuc(ctx context.Context, q *Lenh) (any, error) {
	_, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	dich := maTin(string(p.Receiver), q.Mid)
	var e *event.Event
	if q.Icon != "" {
		e = c.suKien(q, p.MXID, event.EventReaction, viecMoi(), &event.ReactionEventContent{RelatesTo: event.RelatesTo{Type: event.RelAnnotation, EventID: dich, Key: q.Icon}})
	} else {
		tin, err := c.br.DB.Message.GetPartByMXID(ctx, dich)
		if err != nil {
			return nil, err
		} else if tin == nil {
			return nil, loi("Tin này không còn trên Messenger.")
		}
		ds, err := c.br.DB.Reaction.GetAllToMessageBySender(ctx, p.Receiver, tin.ID, networkid.UserID(p.Receiver))
		if err != nil {
			return nil, err
		}
		if len(ds) > 0 {
			e = c.suKien(q, p.MXID, event.EventRedaction, viecMoi(), &event.RedactionEventContent{Redacts: ds[0].MXID})
			e.Redacts = ds[0].MXID
		}
	}
	if e != nil {
		if _, err = c.day(ctx, e); err != nil {
			return nil, err
		}
	}
	return nil, c.m.ra.them(ctx, "cx", map[string]any{"acc": q.Acc, "conv": q.Conv, "mid": q.Mid, "uid": string(p.Receiver), "toi": true, "icon": q.Icon, "ts": time.Now().UnixMilli()})
}

func (c *Cau) nhe(ctx context.Context, r id.RoomID, loai event.Type, nd any) {
	c.br.QueueMatrixEvent(c.log.WithContext(context.WithoutCancel(ctx)), &event.Event{
		Type: loai, RoomID: r, Timestamp: time.Now().UnixMilli(), Content: event.Content{Parsed: nd},
		Mautrix: event.MautrixInfo{EventSource: event.SourceEphemeral},
	})
}

func (c *Cau) daXem(ctx context.Context, q *Lenh) (any, error) {
	_, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	rc := event.ReceiptEventContent{}
	rc.Set(maTin(string(p.Receiver), q.Mid), event.ReceiptTypeRead, mxCho(q.Acc), event.ReadReceipt{Timestamp: time.Now()})
	c.nhe(ctx, p.MXID, event.EphemeralEventReceipt, &rc)
	return nil, nil
}

func (c *Cau) dangGo(ctx context.Context, q *Lenh) (any, error) {
	_, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	ds := []id.UserID{}
	if q.Co {
		ds = append(ds, mxCho(q.Acc))
	}
	c.nhe(ctx, p.MXID, event.EphemeralEventTyping, &event.TypingEventContent{UserIDs: ds})
	return nil, nil
}

// cuHon lấy thêm một đợt tin cũ. Tin đi ra theo hàng chờ như mọi tin khác.
func (c *Cau) cuHon(ctx context.Context, q *Lenh) (any, error) {
	l, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	con := func() (bool, error) {
		t, err := c.br.DB.BackfillTask.GetNextForPortal(ctx, p.PortalKey, false)
		return t != nil && !t.IsDone, err
	}
	if co, err := con(); err != nil {
		return nil, err
	} else if !co {
		return map[string]any{"het": true}, nil
	}
	xong := make(chan error, 1)
	c.br.WakeupBackfillQueue(&bridgev2.ManualBackfill{Source: l, Portal: p, RequestCtx: ctx, DoneCallback: func(err error) {
		select {
		case xong <- err:
		default:
		}
	}})
	select {
	case err = <-xong:
	case <-ctx.Done():
		err = ctx.Err()
	}
	if err != nil {
		return nil, err
	}
	co, err := con()
	if err != nil {
		return nil, err
	}
	// so: việc cuối cùng đã vào hàng chờ. App nhận tới số này là đủ tin của đợt vừa lấy.
	so, err := c.m.ra.cuoi(ctx)
	return map[string]any{"het": !co, "so": so}, err
}

// ---- tệp ----

func (c *Cau) lenhTai(ctx context.Context, q *Lenh) (any, error) {
	if q.Dich == "" {
		return nil, errors.New("thiếu chỗ ghi tệp")
	}
	luc := time.Now()
	return c.m.taiVe(ctx, q.Media, q.Dich, q.Max, func(co, tong int64) {
		if q.Id != 0 && time.Since(luc) > 400*time.Millisecond {
			luc = time.Now()
			c.ong.nhanh("tien", map[string]any{"cho": q.Id, "co": co, "tong": tong})
		}
	})
}

type demTai struct {
	w        io.Writer
	co, tong int64
	max      int64
	tien     func(co, tong int64)
}

var quaLon = errors.New("tệp lớn hơn mức cho phép")

func (d *demTai) Write(b []byte) (int, error) {
	if d.max > 0 && d.co+int64(len(b)) > d.max {
		return 0, quaLon
	}
	n, err := d.w.Write(b)
	d.co += int64(n)
	if d.tien != nil {
		d.tien(d.co, d.tong)
	}
	return n, err
}

// taiVe ghi tệp ra dich, trả lại loại và cỡ. max > 0 mà tệp lớn hơn thì trả {lon: cỡ}, không để lại tệp dở.
func (m *May) taiVe(ctx context.Context, ma, dich string, max int64, tien func(co, tong int64)) (kq map[string]any, err error) {
	if d, ok := m.duongAnh(ma); ok {
		b, err := os.ReadFile(d)
		if err != nil {
			return nil, loi("Ảnh không còn trong máy.")
		}
		return map[string]any{"mime": kieuAnh(b), "size": len(b)}, os.WriteFile(dich, b, 0o600)
	}
	mediaID, err := m.ParseContentURI(ctx, id.ContentURIString("mxc://"+mien+"/"+ma))
	if err != nil {
		return nil, loi("Mã tệp không đúng.")
	}
	tra, err := m.br.Network.(Mang).Download(ctx, mediaID, nil)
	if err != nil {
		return nil, err
	}
	f, err := os.OpenFile(dich, os.O_CREATE|os.O_TRUNC|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	defer func() {
		if e := f.Close(); err == nil {
			err = e
		}
		if err != nil || kq["lon"] != nil {
			_ = os.Remove(dich)
		}
	}()
	switch r := tra.(type) {
	case *mediaproxy.GetMediaResponseData:
		defer r.Reader.Close()
		if max > 0 && r.ContentLength > max {
			return map[string]any{"lon": true, "size": r.ContentLength}, nil
		}
		d := &demTai{w: f, tong: r.ContentLength, max: max, tien: tien}
		if _, err = io.Copy(d, r.Reader); errors.Is(err, quaLon) {
			return map[string]any{"lon": true, "size": r.ContentLength}, nil
		} else if err != nil {
			return nil, err
		}
		return map[string]any{"mime": r.ContentType, "size": d.co}, nil
	case *mediaproxy.GetMediaResponseFile:
		meta, err := r.Callback(f)
		if err != nil {
			return nil, err
		}
		st, err := f.Stat()
		if err != nil {
			return nil, err
		}
		if max > 0 && st.Size() > max {
			return map[string]any{"lon": true, "size": st.Size()}, nil
		}
		x := map[string]any{"size": st.Size()}
		if meta != nil {
			x["mime"] = meta.ContentType
		}
		return x, nil
	}
	return nil, fmt.Errorf("kiểu trả lời lạ khi tải tệp: %T", tra)
}

func kieuAnh(b []byte) string {
	switch {
	case len(b) > 3 && b[0] == 0xff && b[1] == 0xd8:
		return "image/jpeg"
	case len(b) > 8 && string(b[1:4]) == "PNG":
		return "image/png"
	case len(b) > 12 && string(b[8:12]) == "WEBP":
		return "image/webp"
	case len(b) > 6 && string(b[:3]) == "GIF":
		return "image/gif"
	}
	return "application/octet-stream"
}

// ---- người ----

func (c *Cau) thanhVien(ctx context.Context, q *Lenh) (any, error) {
	_, p, err := c.phongCua(ctx, q)
	if err != nil {
		return nil, err
	}
	ds, err := c.m.GetMembers(ctx, p.MXID)
	if err != nil {
		return nil, err
	}
	quyen, err := c.m.GetPowerLevels(ctx, p.MXID)
	if err != nil {
		return nil, err
	}
	chu := string(p.Receiver)
	kq := []map[string]any{}
	coToi := false
	for mx, x := range ds {
		if x.Membership != event.MembershipJoin || mx == mxBot {
			continue
		}
		uid, toi := c.m.aiGui(mx, chu)
		if uid == "" || toi && coToi {
			continue
		}
		coToi = coToi || toi
		ten, anh := c.m.tenNguoi(ctx, uid)
		kq = append(kq, map[string]any{"uid": uid, "ten": ten, "anh": anh, "toi": toi, "truong": quyen.GetUserLevel(mx) >= 50})
	}
	slices.SortFunc(kq, func(a, b map[string]any) int { return strings.Compare(a["ten"].(string), b["ten"].(string)) })
	// kin: cuộc mã hoá đầu cuối, ở đó chưa gọi được Meta AI. Chưa biết loại cuộc thì để null, đừng nói đại là không.
	var kin any
	if pm, _ := p.Metadata.(*metaid.PortalMetadata); pm != nil && pm.ThreadType != table.UNKNOWN_THREAD_TYPE {
		kin = pm.ThreadType.IsWhatsApp()
	}
	return map[string]any{"ds": kq, "kin": kin}, nil
}

// nguoi: tên và ảnh của vài người. Ai chưa có tên thì hỏi Facebook, mỗi lần tối đa 20 người.
func (c *Cau) nguoi(ctx context.Context, q *Lenh) (any, error) {
	l, err := c.dangNhapCua(ctx, q.Acc)
	if err != nil {
		return nil, err
	}
	kq := map[string]any{}
	hoi := 0
	for _, u := range q.Uids {
		if u == "" || strings.Trim(u, "0123456789") != "" {
			continue
		}
		g, err := c.br.GetGhostByID(ctx, networkid.UserID(u))
		if err != nil {
			return nil, err
		}
		if g.Name == "" && hoi < 20 && l.Client.IsLoggedIn() {
			hoi++
			g.UpdateInfoIfNecessary(ctx, l, bridgev2.RemoteEventUnknown)
		}
		if g.Name != "" {
			kq[u] = map[string]any{"ten": g.Name, "anh": maTep(g.AvatarMXC)}
		}
	}
	return map[string]any{"ds": kq}, nil
}

// moRieng: mở cuộc trò chuyện riêng với một người (bấm từ danh sách thành viên).
func (c *Cau) moRieng(ctx context.Context, q *Lenh) (any, error) {
	l, err := c.dangNhapCua(ctx, q.Acc)
	if err != nil {
		return nil, err
	}
	if q.Uid == "" || strings.Trim(q.Uid, "0123456789") != "" {
		return nil, loi("Không rõ người cần nhắn.")
	}
	x, err := provisionutil.ResolveIdentifier(ctx, l, q.Uid, true)
	if err != nil {
		return nil, err
	} else if x == nil || x.Portal == nil || x.Portal.MXID == "" {
		return nil, loi("Facebook không cho mở cuộc trò chuyện với người này.")
	}
	return map[string]any{"conv": string(x.Portal.ID)}, nil
}
