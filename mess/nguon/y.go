package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"time"

	"go.mau.fi/util/random"
	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/event"
	"maunium.net/go/mautrix/id"
)

// Y làm việc thay một người: người bên Facebook, chủ tài khoản, hoặc bot của cầu.
type Y struct {
	m   *May
	mx  id.UserID
	uid string
	toi bool
	bot bool
}

var (
	_ bridgev2.MatrixAPI           = (*Y)(nil)
	_ bridgev2.MarkAsDoneMatrixAPI = (*Y)(nil)
)

func (y *Y) GetMXID() id.UserID   { return y.mx }
func (y *Y) IsDoublePuppet() bool { return y.toi }

func (y *Y) SendMessage(ctx context.Context, r id.RoomID, loai event.Type, c *event.Content, x *bridgev2.MatrixSendExtra) (*mautrix.RespSendEvent, error) {
	ts := time.Now()
	if x != nil && !x.Timestamp.IsZero() {
		ts = x.Timestamp
	}
	ma := id.EventID("$n|" + random.String(20))
	if x != nil && x.MessageMeta != nil && x.MessageMeta.ID != "" {
		_, chu := tachPhong(r)
		ma = maTinPhan(chu, x.MessageMeta.ID, x.MessageMeta.PartID)
	}
	if loai == event.EventReaction {
		if rc, ok := c.Parsed.(*event.ReactionEventContent); ok {
			_, chu := tachPhong(r)
			u, _ := y.m.aiGui(y.mx, chu)
			ma = maCx(rc.RelatesTo.EventID, networkid.UserID(u))
		}
	}
	tl := &mautrix.RespSendEvent{EventID: ma}
	p, err := y.m.docPhong(ctx, r)
	if err != nil {
		return nil, err
	}
	cuoc, chu := tachPhong(r)
	acc := y.m.choCua(ctx, chu)
	if p == nil || p.An || acc == "" {
		return tl, nil
	}
	uid, laToi := y.m.aiGui(y.mx, chu)
	su := y.m.suTu(ctx, r, p, acc, cuoc, uid, laToi, ma, loai, c, ts.UnixMilli(), x)
	if su == nil {
		return tl, nil
	}
	if su["viec"] == "tin" && !laToi && su["loai"] != "note" && ts.UnixMilli() >= y.m.tuLuc(ctx, chu) {
		su["moi"] = true
	}
	return tl, y.m.ra.nhieu(ctx, []map[string]any{su})
}

func (y *Y) SendState(ctx context.Context, r id.RoomID, loai event.Type, khoa string, c *event.Content, ts time.Time) (*mautrix.RespSendEvent, error) {
	m := y.m
	tl := &mautrix.RespSendEvent{EventID: id.EventID("$s|" + random.String(20))}
	var err error
	bao := false
	switch loai {
	case event.StateRoomName:
		if x, ok := c.Parsed.(*event.RoomNameEventContent); ok {
			_, err = m.kho.Exec(ctx, "UPDATE mm_phong SET ten=$1 WHERE id=$2", x.Name, r)
			bao = true
		}
	case event.StateRoomAvatar:
		if x, ok := c.Parsed.(*event.RoomAvatarEventContent); ok {
			_, err = m.kho.Exec(ctx, "UPDATE mm_phong SET anh=$1 WHERE id=$2", maTep(x.URL), r)
			bao = true
		}
	case event.StatePowerLevels:
		if x, ok := c.Parsed.(*event.PowerLevelsEventContent); ok {
			var s []byte
			if s, err = json.Marshal(x); err == nil {
				_, err = m.kho.Exec(ctx, "UPDATE mm_phong SET quyen=$1 WHERE id=$2", string(s), r)
			}
		}
	case event.StateMember:
		if x, ok := c.Parsed.(*event.MemberEventContent); ok {
			truoc, _ := m.GetMemberInfo(ctx, r, id.UserID(khoa))
			err = m.ghiNguoi(ctx, r, id.UserID(khoa), x.Membership, x.Displayname)
			co := x.Membership == event.MembershipJoin || x.Membership == event.MembershipInvite
			bao = co != (truoc != nil && truoc.Membership == event.MembershipJoin)
		}
	}
	if err != nil {
		return nil, err
	}
	if bao {
		err = m.baoPhong(ctx, r)
	}
	return tl, err
}

func (y *Y) CreateRoom(ctx context.Context, q *mautrix.ReqCreateRoom) (id.RoomID, error) {
	r := q.BeeperLocalRoomID
	if r == "" {
		return "", errors.New("phòng không có mã cố định")
	}
	nhom := 1
	if q.IsDirect {
		nhom = 0
	}
	if t, _ := q.CreationContent["type"].(event.RoomType); t == event.RoomTypeSpace {
		nhom = 2
	}
	ten, anh := q.Name, ""
	for _, e := range q.InitialState {
		switch x := e.Content.Parsed.(type) {
		case *event.RoomNameEventContent:
			ten = x.Name
		case *event.RoomAvatarEventContent:
			anh = maTep(x.URL)
		}
	}
	quyen := q.PowerLevelOverride
	if quyen == nil {
		quyen = &event.PowerLevelsEventContent{Users: map[id.UserID]int{mxBot: 9001}}
	}
	jq, err := json.Marshal(quyen)
	if err != nil {
		return "", err
	}
	_, chu := tachPhong(r)
	err = y.m.kho.DoTxn(ctx, nil, func(ctx context.Context) error {
		_, err := y.m.kho.Exec(ctx, `INSERT INTO mm_phong(id, chu, ten, anh, nhom, quyen) VALUES($1, $2, $3, $4, $5, $6)
			ON CONFLICT(id) DO UPDATE SET ten=excluded.ten, anh=excluded.anh, nhom=excluded.nhom, quyen=excluded.quyen`, r, chu, ten, anh, nhom, string(jq))
		if err != nil {
			return err
		}
		if err = y.m.ghiNguoi(ctx, r, mxBot, event.MembershipJoin, ""); err != nil {
			return err
		}
		for _, u := range append(q.BeeperInitialMembers, q.Invite...) {
			if err = y.m.ghiNguoi(ctx, r, u, event.MembershipJoin, ""); err != nil {
				return err
			}
		}
		return y.m.baoPhong(ctx, r)
	})
	return r, err
}

func (y *Y) DeleteRoom(ctx context.Context, r id.RoomID, _ bool) error {
	p, err := y.m.docPhong(ctx, r)
	if err != nil || p == nil {
		return err
	}
	cuoc, chu := tachPhong(r)
	acc := y.m.choCua(ctx, chu)
	y.m.mu.Lock()
	im := y.m.im[chu]
	y.m.mu.Unlock()
	return y.m.kho.DoTxn(ctx, nil, func(ctx context.Context) error {
		if _, err := y.m.kho.Exec(ctx, "DELETE FROM mm_nguoi WHERE phong=$1", r); err != nil {
			return err
		}
		if _, err := y.m.kho.Exec(ctx, "DELETE FROM mm_phong WHERE id=$1", r); err != nil {
			return err
		}
		if im || acc == "" || p.An {
			return nil
		}
		return y.m.ra.them(ctx, "mat", map[string]any{"acc": acc, "conv": cuoc})
	})
}

func (y *Y) EnsureJoined(ctx context.Context, r id.RoomID, _ ...bridgev2.EnsureJoinedParams) error {
	return y.m.ghiNguoi(ctx, r, y.mx, event.MembershipJoin, "")
}

func (y *Y) EnsureInvited(ctx context.Context, r id.RoomID, u id.UserID) error {
	return y.m.ghiNguoi(ctx, r, u, event.MembershipJoin, "")
}

// MarkRead: người kia đã xem, hoặc mình đã xem trên điện thoại.
func (y *Y) MarkRead(ctx context.Context, r id.RoomID, e id.EventID, ts time.Time) error {
	if y.bot {
		return nil
	}
	cuoc, chu := tachPhong(r)
	acc := y.m.choCua(ctx, chu)
	if acc == "" {
		return nil
	}
	tin, err := y.m.br.DB.Message.GetPartByMXID(ctx, e)
	if err != nil {
		return err
	}
	den := ts
	if tin != nil {
		den = tin.Timestamp
	}
	if den.IsZero() {
		den = time.Now()
	}
	uid, toi := y.m.aiGui(y.mx, chu)
	if toi {
		return y.m.ra.them(ctx, "docroi", map[string]any{"acc": acc, "conv": cuoc, "den": den.UnixMilli()})
	}
	return y.m.ra.them(ctx, "xem", map[string]any{"acc": acc, "conv": cuoc, "uid": uid, "den": den.UnixMilli()})
}

func (y *Y) MarkUnread(ctx context.Context, r id.RoomID, co bool) error {
	cuoc, chu := tachPhong(r)
	acc := y.m.choCua(ctx, chu)
	if acc == "" || !y.toi {
		return nil
	}
	return y.m.ra.them(ctx, "chuadoc", map[string]any{"acc": acc, "conv": cuoc, "co": co})
}

func (y *Y) MarkTyping(ctx context.Context, r id.RoomID, _ bridgev2.TypingType, lau time.Duration) error {
	cuoc, chu := tachPhong(r)
	uid, toi := y.m.aiGui(y.mx, chu)
	acc := y.m.choCua(ctx, chu)
	if toi || uid == "" || acc == "" {
		return nil
	}
	ten, _ := y.m.tenNguoi(ctx, uid)
	y.m.ong.nhanh("go", map[string]any{"acc": acc, "conv": cuoc, "uid": uid, "ai": ten, "ms": lau.Milliseconds()})
	return nil
}

func (y *Y) MuteRoom(ctx context.Context, r id.RoomID, den time.Time) error {
	cuoc, chu := tachPhong(r)
	acc := y.m.choCua(ctx, chu)
	if acc == "" || !y.toi {
		return nil
	}
	var ms int64
	if den.Equal(event.MutedForever) {
		ms = -1
	} else if den.After(time.Now()) {
		ms = den.UnixMilli()
	}
	return y.m.ra.them(ctx, "tat", map[string]any{"acc": acc, "conv": cuoc, "den": ms})
}

func (y *Y) TagRoom(context.Context, id.RoomID, event.RoomTag, bool) error { return nil }
func (y *Y) MarkAsDone(context.Context, id.RoomID) error                   { return nil }

// ---- hồ sơ ----

func (y *Y) baoTen(ctx context.Context, ten, anh *string) error {
	if y.uid == "" {
		return nil
	}
	su := map[string]any{"uid": y.uid}
	if ten != nil {
		su["ten"] = *ten
	}
	if anh != nil {
		su["anh"] = *anh
	}
	return y.m.ra.them(ctx, "nguoi", su)
}

func (y *Y) SetDisplayName(ctx context.Context, ten string) error { return y.baoTen(ctx, &ten, nil) }

func (y *Y) SetAvatarURL(ctx context.Context, u id.ContentURIString) error {
	a := maTep(u)
	return y.baoTen(ctx, nil, &a)
}

func (y *Y) SetExtraProfileMeta(context.Context, any) error { return nil }
func (y *Y) SetProfile(context.Context, any) error          { return nil }

func (y *Y) GetEvent(context.Context, id.RoomID, id.EventID) (*event.Event, error) {
	return nil, mautrix.MNotFound.WithMessage("cầu không giữ nội dung tin")
}

// ---- tệp ----

// mo mở tệp theo mã: tệp app nhờ gửi, ảnh đã nằm trong máy, hoặc tệp phải tải từ Facebook.
func (y *Y) mo(ctx context.Context, u id.ContentURIString) (f *os.File, xoa bool, err error) {
	ma := maTep(u)
	y.m.mu.Lock()
	d := y.m.tepGui[ma]
	y.m.mu.Unlock()
	if d != "" {
		f, err = os.Open(d)
		return f, false, err
	}
	if d, ok := y.m.duongAnh(ma); ok {
		f, err = os.Open(d)
		return f, false, err
	}
	d = filepath.Join(y.m.thuMucTam(), "tai-"+random.String(12))
	if _, err = y.m.taiVe(ctx, ma, d, 0, nil); err != nil {
		return nil, false, err
	}
	f, err = os.Open(d)
	return f, true, err
}

func (y *Y) DownloadMedia(ctx context.Context, u id.ContentURIString, _ *event.EncryptedFileInfo) ([]byte, error) {
	f, xoa, err := y.mo(ctx, u)
	if err != nil {
		return nil, err
	}
	defer dongTep(f, xoa)
	return io.ReadAll(f)
}

func dongTep(f *os.File, xoa bool) {
	_ = f.Close()
	if xoa {
		_ = os.Remove(f.Name())
	}
}

func (y *Y) DownloadMediaToFile(ctx context.Context, u id.ContentURIString, _ *event.EncryptedFileInfo, ghi bool, cb func(*os.File) error) error {
	f, xoa, err := y.mo(ctx, u)
	if err != nil {
		return err
	}
	defer dongTep(f, xoa)
	if !ghi {
		return cb(f)
	}
	t, err := os.CreateTemp(y.m.thuMucTam(), "ghi-*")
	if err != nil {
		return err
	}
	defer dongTep(t, true)
	if _, err = io.Copy(t, f); err != nil {
		return err
	}
	if _, err = t.Seek(0, io.SeekStart); err != nil {
		return err
	}
	return cb(t)
}

// UploadMedia: chỉ ảnh đại diện (tệp trong tin thì tải khi cần). Đặt tên theo nội dung nên không trùng lặp.
func (y *Y) UploadMedia(_ context.Context, _ id.RoomID, data []byte, _, _ string) (id.ContentURIString, *event.EncryptedFileInfo, error) {
	h := sha256.Sum256(data)
	ma := "l-" + hex.EncodeToString(h[:])
	d, _ := y.m.duongAnh(ma)
	if err := os.MkdirAll(filepath.Dir(d), 0o700); err != nil {
		return "", nil, err
	}
	if _, err := os.Stat(d); err != nil {
		tam := d + "." + random.String(6)
		if err = os.WriteFile(tam, data, 0o600); err != nil {
			return "", nil, err
		}
		if err = os.Rename(tam, d); err != nil {
			return "", nil, err
		}
	}
	return id.ContentURIString("mxc://" + mien + "/" + ma), nil, nil
}

func (y *Y) UploadMediaStream(ctx context.Context, r id.RoomID, co int64, _ bool, cb bridgev2.FileStreamCallback) (id.ContentURIString, *event.EncryptedFileInfo, error) {
	t, err := os.CreateTemp(y.m.thuMucTam(), "len-*")
	if err != nil {
		return "", nil, err
	}
	defer dongTep(t, true)
	kq, err := cb(t)
	if err != nil {
		return "", nil, bridgev2.CallbackError{Type: "read", Wrapped: err}
	} else if kq == nil {
		return "", nil, bridgev2.CallbackError{Type: "read", Wrapped: errors.New("không có kết quả")}
	}
	ten := t.Name()
	if kq.ReplacementFile != "" {
		ten = kq.ReplacementFile
		defer os.Remove(ten)
	}
	data, err := os.ReadFile(ten)
	if err != nil {
		return "", nil, fmt.Errorf("đọc tệp tạm: %w", err)
	}
	return y.UploadMedia(ctx, r, bytes.Clone(data), kq.FileName, kq.MimeType)
}
