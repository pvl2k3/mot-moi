package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"sync"
	"time"

	"github.com/ncruces/go-sqlite3"
	"github.com/rs/zerolog"
	"go.mau.fi/util/dbutil"
)

// Ong ghi từng dòng JSON ra stdout cho app. Mỗi dòng một việc, không dòng nào chen vào giữa dòng khác.
type Ong struct {
	mu sync.Mutex
	ra io.Writer
}

func (o *Ong) viet(x any) error {
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false)
	if err := e.Encode(x); err != nil {
		return err
	}
	o.mu.Lock()
	defer o.mu.Unlock()
	_, err := o.ra.Write(b.Bytes())
	return err
}

// nhanh: việc không cần giữ lại nếu app đang tắt (đang gõ, đang nối).
func (o *Ong) nhanh(viec string, su map[string]any) {
	su["viec"] = viec
	_ = o.viet(map[string]any{"nhanh": su})
}

// Hàng chờ báo cho app. Tin vào kho trước rồi mới đưa ra stdout, app ghi xong thì trả lời
// "nhan" kèm số thứ tự, lúc đó mới xoá. App chết giữa chừng thì lần mở sau được đưa lại,
// nên bên app phải chịu được một việc tới hai lần.
type HangRa struct {
	kho  *dbutil.Database
	ong  *Ong
	log  zerolog.Logger
	co   chan struct{}
	mu   sync.Mutex
	gui  int64     // số lớn nhất đã đưa ra
	nhan int64     // số lớn nhất app đã nhận
	luc  time.Time // lần ghi gần nhất
}

const cuaSo = 500 // số việc tối đa đưa ra mà app chưa trả lời

func moHangRa(kho *dbutil.Database, ong *Ong, log zerolog.Logger) *HangRa {
	return &HangRa{kho: kho, ong: ong, log: log, co: make(chan struct{}, 1)}
}

func (r *HangRa) goi() {
	select {
	case r.co <- struct{}{}:
	default:
	}
}

func (r *HangRa) them(ctx context.Context, viec string, su map[string]any) error {
	su["viec"] = viec
	return r.nhieu(ctx, []map[string]any{su})
}

func (r *HangRa) nhieu(ctx context.Context, sus []map[string]any) error {
	if len(sus) == 0 {
		return nil
	}
	ds := make([]string, len(sus))
	for i, su := range sus {
		var b bytes.Buffer
		e := json.NewEncoder(&b)
		e.SetEscapeHTML(false)
		if err := e.Encode(su); err != nil {
			return err
		}
		ds[i] = string(bytes.TrimSpace(b.Bytes()))
	}
	var err error
	for lan := 0; ; lan++ {
		if err = r.ghi(ctx, ds); err == nil {
			break
		}
		// Kho đang bận thì thử lại, vì bỏ qua là app mất hẳn việc này. Đang nằm trong giao dịch khác thì để giao dịch đó tự lo.
		if lan > 2 || ctx.Err() != nil || !errors.Is(err, sqlite3.BUSY) {
			r.log.Err(err).Msg("Không ghi được hàng chờ báo cho app")
			return err
		}
	}
	r.mu.Lock()
	r.luc = time.Now()
	r.mu.Unlock()
	r.goi()
	return nil
}

func (r *HangRa) ghi(ctx context.Context, ds []string) error {
	return r.kho.DoTxn(ctx, nil, func(ctx context.Context) error {
		for _, s := range ds {
			if _, err := r.kho.Exec(ctx, "INSERT INTO mm_ra(su) VALUES($1)", s); err != nil {
				return err
			}
		}
		return nil
	})
}

// lang đợi tới khi yen lâu không có việc mới, tối đa han.
func (r *HangRa) lang(yen, han time.Duration) {
	for het := time.Now().Add(han); time.Now().Before(het); time.Sleep(20 * time.Millisecond) {
		r.mu.Lock()
		luc := r.luc
		r.mu.Unlock()
		if time.Since(luc) > yen {
			return
		}
	}
}

func (r *HangRa) daNhan(ctx context.Context, so int64) error {
	r.mu.Lock()
	if so > r.gui { // app không thể nhận cái chưa đưa
		so = r.gui
	}
	if so > r.nhan {
		r.nhan = so
	}
	r.mu.Unlock()
	_, err := r.kho.Exec(ctx, "DELETE FROM mm_ra WHERE so<=$1", so)
	r.goi()
	return err
}

// cuoi: số của việc mới nhất đã ghi, kể cả việc app nhận rồi.
func (r *HangRa) cuoi(ctx context.Context) (so int64, err error) {
	err = r.kho.QueryRow(ctx, "SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name='mm_ra'), 0)").Scan(&so)
	return
}

type motRa struct {
	so int64
	su string
}

var docRa = dbutil.ConvertRowFn[motRa](func(d dbutil.Scannable) (x motRa, err error) {
	err = d.Scan(&x.so, &x.su)
	return
})

func (r *HangRa) dua(ctx context.Context) (bool, error) {
	r.mu.Lock()
	tu, con := r.gui, cuaSo-(r.gui-r.nhan)
	r.mu.Unlock()
	if con <= 0 {
		return false, nil
	}
	ds, err := docRa.NewRowIter(r.kho.Query(ctx,
		"SELECT so, su FROM mm_ra WHERE so>$1 ORDER BY so LIMIT $2", tu, min(con, 200))).AsList()
	if err != nil {
		return false, err
	}
	for _, x := range ds {
		if err = r.ong.viet(map[string]any{"so": x.so, "su": json.RawMessage(x.su)}); err != nil {
			return false, err
		}
		r.mu.Lock()
		if r.gui == 0 { // số đầu tiên sau khi mở có thể lớn, đừng tính khoảng trống vào cửa sổ
			r.nhan = x.so - 1
		}
		r.gui = x.so
		r.mu.Unlock()
	}
	return len(ds) > 0, nil
}

// chay đưa hàng chờ ra cho tới khi ctx đóng. Có nhịp 2 giây để không sót việc nào được ghi
// bên trong một giao dịch dài hơn (lúc gọi thì giao dịch chưa xong).
func (r *HangRa) chay(ctx context.Context) {
	nhip := time.NewTicker(2 * time.Second)
	defer nhip.Stop()
	for {
		con, err := r.dua(ctx)
		if err != nil && ctx.Err() == nil {
			r.log.Err(err).Msg("Không đưa được hàng chờ ra")
		}
		if con {
			continue
		}
		select {
		case <-ctx.Done():
			return
		case <-r.co:
		case <-nhip.C:
		}
	}
}
