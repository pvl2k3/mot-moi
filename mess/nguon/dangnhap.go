package main

import (
	"context"

	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/status"
	"maunium.net/go/mautrix/id"
)

// Mỗi chỗ nối chỉ có một lần đăng nhập đang làm dở. Dữ liệu đăng nhập đi thẳng vào thư viện,
// không ghi nhật ký, không trả lại cho app.

type dangLam struct {
	p   bridgev2.LoginProcess
	luc time.Time
}

const hanDangNhap = 15 * time.Minute

func (c *Cau) datDang(acc string, p bridgev2.LoginProcess) {
	c.mu.Lock()
	cu := c.dang[acc]
	if p == nil {
		delete(c.dang, acc)
	} else {
		c.dang[acc] = &dangLam{p: p, luc: time.Now()}
	}
	c.mu.Unlock()
	if cu != nil && cu.p != p {
		cu.p.Cancel()
	}
}

func (c *Cau) layDang(acc string) bridgev2.LoginProcess {
	c.mu.Lock()
	defer c.mu.Unlock()
	d := c.dang[acc]
	if d == nil || time.Since(d.luc) > hanDangNhap {
		return nil
	}
	d.luc = time.Now()
	return d.p
}

func (c *Cau) nguoiDung(ctx context.Context, acc string) (*bridgev2.User, error) {
	if !choHopLe.MatchString(acc) {
		return nil, loi("Chỗ nối không đúng.")
	}
	u, err := c.br.GetUserByMXID(ctx, mxCho(acc))
	if err != nil {
		return nil, err
	} else if u == nil {
		return nil, loi("Chỗ nối không đúng.")
	}
	return u, nil
}

func (c *Cau) dangNhapCua(ctx context.Context, acc string) (*bridgev2.UserLogin, error) {
	u, err := c.nguoiDung(ctx, acc)
	if err != nil {
		return nil, err
	}
	ds := u.GetUserLogins()
	if len(ds) == 0 {
		return nil, bridgev2.ErrNotLoggedIn
	}
	return ds[0], nil
}

// vao: đăng nhập bằng phiên facebook.com mà chủ tài khoản vừa tự mở.
func (c *Cau) vao(ctx context.Context, q *Lenh) (any, error) {
	u, err := c.nguoiDung(ctx, q.Acc)
	if err != nil {
		return nil, err
	}
	fb := q.Cookies["c_user"]
	if fb == "" || strings.Trim(fb, "0123456789") != "" {
		return nil, loi(loiDN["FI.MAU.META_MISSING_COOKIES"])
	}
	// Đi qua máy tính mà khai trình duyệt khác với lúc đăng nhập thì Facebook lại thấy lạ, nên thà không đăng nhập.
	if duongPC != "" && docMay(q.May) == nil {
		return nil, loi("Không nhận ra trình duyệt trong phần vừa dán. Làm lại bằng Chrome hoặc Edge trên máy tính.")
	}
	for _, l := range u.GetUserLogins() {
		if string(l.ID) != fb {
			return nil, loi(fmt.Sprintf("Chỗ này đang nối tài khoản %s. Ngắt tài khoản đó trước rồi mới nối tài khoản khác.", l.RemoteName))
		}
	}
	if l, err := c.br.GetExistingUserLoginByID(ctx, networkid.UserLoginID(fb)); err != nil {
		return nil, err
	} else if l != nil && l.UserMXID != u.MXID {
		return nil, loi("Tài khoản Facebook này đã nối ở một chỗ khác trong app.")
	}
	p, err := c.moDangNhap(ctx, u)
	if err != nil {
		return nil, dichLoiDN(err)
	}
	c.datDang(q.Acc, p)
	if _, err = p.Start(ctx); err != nil {
		c.datDang(q.Acc, nil)
		return nil, dichLoiDN(err)
	}
	pc, ok := p.(bridgev2.LoginProcessCookies)
	if !ok {
		return nil, loi("Cách đăng nhập này không dùng được.")
	}
	b, err := pc.SubmitCookies(voiMay(ctx, q.May), q.Cookies)
	return c.traBuoc(ctx, q.Acc, b, err)
}

// buoc: trả lời một bước hỏi thêm (mở lịch sử mã hoá bằng PIN hoặc mã khôi phục).
func (c *Cau) buoc(ctx context.Context, q *Lenh) (any, error) {
	p, ok := c.layDang(q.Acc).(bridgev2.LoginProcessUserInput)
	if !ok {
		return nil, loi("Lần đăng nhập này đã quá hạn. Làm lại từ đầu.")
	}
	b, err := p.SubmitUserInput(ctx, q.Truong)
	return c.traBuoc(ctx, q.Acc, b, err)
}

func (c *Cau) huy(_ context.Context, q *Lenh) (any, error) {
	c.datDang(q.Acc, nil)
	return map[string]any{}, nil
}

func (c *Cau) traBuoc(ctx context.Context, acc string, b *bridgev2.LoginStep, err error) (any, error) {
	if err != nil {
		c.m.log.Warn().Err(err).Str("acc", acc).Msg("Đăng nhập không xong")
		c.datDang(acc, nil)
		return nil, dichLoiDN(err)
	}
	switch b.Type {
	case bridgev2.LoginStepTypeComplete:
		c.datDang(acc, nil)
		x := map[string]any{"buoc": "xong"}
		if n := dichNhac(b.Instructions); n != "" && n != b.Instructions.Text {
			x["nhac"] = n
		}
		if p := b.CompleteParams; p != nil {
			c.m.tuLuc(ctx, string(p.UserLoginID))
			x["uid"] = string(p.UserLoginID)
			if p.UserLogin != nil {
				x["ten"] = p.UserLogin.RemoteName
			}
		}
		return x, nil
	case bridgev2.LoginStepTypeUserInput:
		x := map[string]any{"buoc": "hoi", "nhac": dichNhac(b.Instructions)}
		var o []string
		if b.UserInputParams != nil {
			for _, f := range b.UserInputParams.Fields {
				o = append(o, f.ID)
			}
		}
		x["o"] = o // history | pin | recovery_code
		return x, nil
	case bridgev2.LoginStepTypeCookies: // Facebook đòi xác minh giữa chừng
		c.datDang(acc, nil)
		return nil, loi(loiXacMinh)
	}
	c.datDang(acc, nil)
	return nil, loi("Facebook đòi một bước app chưa làm được. Đăng nhập trên facebook.com trước rồi thử lại.")
}

// moLichSu: mở lịch sử mã hoá sau khi đã nối (lúc đăng nhập bỏ qua).
func (c *Cau) moLichSu(ctx context.Context, q *Lenh) (any, error) {
	l, err := c.dangNhapCua(ctx, q.Acc)
	if err != nil {
		return nil, err
	}
	p, err := c.br.Network.CreateLogin(ctx, l.User, "messenger-history-restore")
	if err != nil {
		return nil, dichLoiDN(err)
	}
	po, ok := p.(bridgev2.LoginProcessWithOverride)
	if !ok {
		return nil, loi("Phiên này không mở được lịch sử.")
	}
	c.datDang(q.Acc, p)
	b, err := po.StartWithOverride(ctx, l)
	return c.traBuoc(ctx, q.Acc, b, err)
}

// ra: ngắt hẳn. Xoá phiên, khoá mã hoá, danh sách cuộc của tài khoản này. Tin đã nằm trong app thì app tự lo.
func (c *Cau) thoat(ctx context.Context, q *Lenh) (any, error) {
	u, err := c.nguoiDung(ctx, q.Acc)
	if err != nil {
		return nil, err
	}
	c.datDang(q.Acc, nil)
	for _, l := range u.GetUserLogins() {
		chu := string(l.ID)
		c.m.mu.Lock()
		c.m.im[chu] = true
		c.m.mu.Unlock()
		cx, xong := context.WithTimeout(ctx, 25*time.Second)
		l.Delete(cx, status.BridgeState{StateEvent: status.StateLoggedOut}, bridgev2.DeleteOpts{LogoutRemote: true, BlockingCleanup: true})
		xong()
		if err = c.donSot(ctx, chu); err != nil {
			c.m.log.Err(err).Msg("Dọn phòng của tài khoản đã ngắt")
		}
		c.m.quenTK(ctx, chu)
	}
	c.m.mu.Lock()
	delete(c.m.tt, q.Acc)
	c.m.mu.Unlock()
	con := 0
	for range c.br.GetAllCachedUserLogins() {
		con++
	}
	if con == 0 {
		_ = os.RemoveAll(filepath.Join(c.m.thuMuc, "anh"))
	}
	return map[string]any{"con": con}, nil
}

// donSot xoá phòng còn sót (cầu chỉ dọn phòng nó còn nhớ) và việc chưa đưa của tài khoản vừa ngắt.
func (c *Cau) donSot(ctx context.Context, chu string) error {
	hang, err := c.m.kho.Query(ctx, "SELECT id FROM mm_phong WHERE chu=$1", chu)
	if err != nil {
		return err
	}
	var ds []id.RoomID
	for hang.Next() {
		var r id.RoomID
		if err = hang.Scan(&r); err != nil {
			break
		}
		ds = append(ds, r)
	}
	_ = hang.Close()
	for _, r := range ds {
		if err := c.br.Bot.DeleteRoom(ctx, r, false); err != nil {
			return err
		}
	}
	return err
}

func (c *Cau) dsTaiKhoan(ctx context.Context) []map[string]any {
	kq := []map[string]any{}
	for _, l := range c.br.GetAllCachedUserLogins() {
		acc := l.UserMXID.Localpart()
		_, anh := c.m.tenNguoi(ctx, string(l.ID))
		x := map[string]any{"acc": acc, "uid": string(l.ID), "ten": l.RemoteName, "anh": anh}
		c.m.mu.Lock()
		if tt := c.m.tt[acc]; tt != nil {
			x["tt"] = saoMap(tt)
		}
		c.m.mu.Unlock()
		kq = append(kq, x)
	}
	return kq
}
