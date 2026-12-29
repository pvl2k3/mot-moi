package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math/rand/v2"
	"strings"
	"time"

	"go.mau.fi/mautrix-meta/pkg/metaid"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/simplevent"
)

// Lấy bù tin bị sót.
//
// Nối lại sau khi mất nối, thư viện chỉ kéo về một số tin gần nhất của mỗi cuộc (MaxCatchupMessages) và chỉ thử một lần.
// Máy tính tắt cả ngày thì nhóm đông tin bị hở một đoạn ở giữa, và không gì trong thư viện quay lại lấy đoạn đó.
//
// Ở đây: mỗi lần mất nối (và mỗi lần mở chương trình) ghi lại tin cuối cùng của từng cuộc, gọi là một mốc. Cuộc nào có tin mới hơn mốc
// thì đi ngược từ tin mới hơn đầu tiên về tới mốc, mỗi lần một ít như người kéo màn hình lên xem. Không sót gì thì chỉ tốn một lần hỏi.
// Mốc và chỗ đang lấy dở nằm trong kho, nên tắt giữa chừng thì lần sau làm tiếp.
//
// Còn một kiểu sót nữa: thư viện hỏi mà Facebook không trả lời, rồi cuộc đó im luôn nên không có tin nào mới hơn mốc. Thư viện báo thì
// đọc ngược từ hiện tại về mốc, và báo như tin mới, vì người dùng chưa thấy các tin đó lần nào.
//
// Chỉ áp dụng cho cuộc thường. Cuộc mã hoá đầu cuối được máy chủ giữ sẵn tin chờ máy này nhận, không đi đường này.
var (
	buChoNoi = 45 * time.Second                                   // nối xong chừng này mới soát, để thư viện tự lấy phần của nó trước
	buChoNgo = time.Minute                                        // thư viện báo có thể sót chừng này lâu mà tin vẫn chưa tới thì mới đi hỏi
	buNhip   = 20 * time.Second                                   // không có gì để lấy thì bao lâu xem lại
	buNghi   = [2]time.Duration{2 * time.Second, 4 * time.Second} // nghỉ giữa hai lần hỏi Facebook
	buLui    = []time.Duration{time.Minute, 5 * time.Minute, 20 * time.Minute, time.Hour, 3 * time.Hour}
)

const (
	buMoi   = 20                 // số tin mỗi lần hỏi
	buSoat  = 8 * 24 * time.Hour // lần đầu có phần này thì soát lại chừng này ngày đã qua
	buItTin = 100                // cuộc ít tin hơn số này thì soát cả đoạn, nhiều hơn thì chỉ soát các quãng im
)

// bangHo tạo bảng mốc, và ghi mốc của lần mở này. Gọi trước khi cầu nối vào Facebook.
func (c *Cau) bangHo(ctx context.Context) error {
	return c.m.kho.DoTxn(ctx, nil, func(ctx context.Context) error {
		var coTin, coHo bool
		if err := c.m.kho.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='message'), EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='mm_ho')").Scan(&coTin, &coHo); err != nil {
			return err
		}
		// tu: giờ của tin làm mốc. den, mid: tin mà từ đó đi ngược lên, den=0 là chưa có tin nào mới hơn mốc, có den mà không có mid là đi từ hiện tại.
		// moi: tin trong đoạn này chưa từng báo cho người dùng.
		if !coHo {
			if _, err := c.m.kho.Exec(ctx, `CREATE TABLE mm_ho(chu TEXT NOT NULL, cuoc TEXT NOT NULL, tu INTEGER NOT NULL, den INTEGER NOT NULL DEFAULT 0, mid TEXT NOT NULL DEFAULT '',
				them INTEGER NOT NULL DEFAULT 0, lan INTEGER NOT NULL DEFAULT 0, sau INTEGER NOT NULL DEFAULT 0, moi INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(chu, cuoc, tu)) WITHOUT ROWID`); err != nil {
				return err
			}
			// luc: Facebook từng báo cuộc này có hoạt động lúc đó và đã hỏi xem có tin không, khỏi hỏi lại
			if _, err := c.m.kho.Exec(ctx, "CREATE TABLE IF NOT EXISTS mm_soat(chu TEXT NOT NULL, cuoc TEXT NOT NULL, luc INTEGER NOT NULL, PRIMARY KEY(chu, cuoc)) WITHOUT ROWID"); err != nil {
				return err
			}
		}
		if !coTin {
			return nil
		}
		if !coHo {
			if err := c.soatCu(ctx); err != nil {
				return err
			}
		}
		return c.ghiMoc(ctx, "")
	})
}

// ghiMoc: từ giây phút này có thể sót tin, nhớ lại tin cuối cùng đang có của từng cuộc. Cột id lấy theo dòng có giờ lớn nhất (cách làm của SQLite với MAX).
func (c *Cau) ghiMoc(ctx context.Context, chu string) error {
	_, err := c.m.kho.Exec(ctx, `INSERT INTO mm_ho(chu, cuoc, tu)
		SELECT chu, cuoc, ts/1000000 FROM (SELECT room_receiver chu, room_id cuoc, MAX(timestamp) ts, id FROM message WHERE bridge_id=$1 AND ($2='' OR room_receiver=$2) GROUP BY room_id, room_receiver)
		WHERE id LIKE 'fb:%' AND ts>0 ON CONFLICT DO NOTHING`, c.br.ID, chu)
	return err
}

// soatCu: các bản trước không có mốc, nên soát lại mấy ngày vừa qua một lần. Cuộc ít tin thì đi hết cả đoạn,
// cuộc đông tin thì chỉ hỏi ở những quãng im từ một tiếng trở lên, vì chỗ sót nào cũng để lại một quãng im.
func (c *Cau) soatCu(ctx context.Context) error {
	tu := time.Now().Add(-buSoat).UnixNano()
	_, err := c.m.kho.Exec(ctx, `WITH t AS (SELECT room_receiver chu, room_id cuoc, id, timestamp ts, LAG(timestamp) OVER w truoc, COUNT(*) OVER (PARTITION BY room_id, room_receiver) n,
			MIN(timestamp) OVER (PARTITION BY room_id, room_receiver) dau, MAX(timestamp) OVER (PARTITION BY room_id, room_receiver) cuoi
			FROM message WHERE bridge_id=$1 AND timestamp>=$2 WINDOW w AS (PARTITION BY room_id, room_receiver ORDER BY timestamp))
		INSERT INTO mm_ho(chu, cuoc, tu, den, mid)
		SELECT chu, cuoc, CASE WHEN n<=$3 THEN dau ELSE truoc END/1000000, ts/1000000, id FROM t
		WHERE id LIKE 'fb:%' AND (n<=$3 AND ts=cuoi AND ts>dau OR n>$3 AND ts-truoc>=3600000000000) ON CONFLICT DO NOTHING`, c.br.ID, tu, buItTin)
	return err
}

type moc struct {
	chu, cuoc, mid string
	tu, den        int64
	them, lan      int
	moi            bool
}

type ngo struct {
	hd   int64 // giờ hoạt động cuối của cuộc theo Facebook
	hong bool  // thư viện đã hỏi mà không được
	luc  time.Time
}

// ngoSot: thư viện báo cuộc này có thể thiếu tin ở cuối. hd=0 là đã hỏi mà không được.
func (c *Cau) ngoSot(ctx context.Context, k networkid.PortalKey, hd int64) {
	if hd == 0 { // tin sau mốc của lần này chưa báo cho ai cả. Mốc đã có chỗ đi ngược là chỗ hở cũ, để yên
		if _, err := c.m.kho.Exec(ctx, "UPDATE mm_ho SET moi=1 WHERE chu=$1 AND cuoc=$2 AND den=0", string(k.Receiver), string(k.ID)); err != nil && ctx.Err() == nil {
			c.log.Err(err).Msg("Không ghi được mốc lấy bù")
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	o := c.ngo[k]
	c.ngo[k] = ngo{max(o.hd, hd), o.hong || hd == 0, time.Now()}
}

// soatNgo: báo đã lâu mà tin vẫn chưa tới thì lập một đoạn cần lấy, từ hiện tại về tin cuối cùng đang có.
func (c *Cau) soatNgo(ctx context.Context, chu string) error {
	xet := map[networkid.PortalKey]ngo{}
	c.mu.Lock()
	for k, o := range c.ngo {
		if string(k.Receiver) == chu && time.Since(o.luc) >= buChoNgo {
			xet[k] = o
			delete(c.ngo, k)
		}
	}
	c.mu.Unlock()
	for k, o := range xet {
		cuoi, err := c.br.DB.Message.GetLastPartAtOrBeforeTime(ctx, k, time.Now().Add(10*time.Second))
		if err != nil {
			return err
		} else if cuoi == nil || !strings.HasPrefix(string(cuoi.ID), "fb:") {
			continue
		}
		tu := cuoi.Timestamp.UnixMilli()
		if !o.hong {
			var da int64
			if err = c.m.kho.QueryRow(ctx, "SELECT COALESCE((SELECT luc FROM mm_soat WHERE chu=$1 AND cuoc=$2), 0)", chu, string(k.ID)).Scan(&da); err != nil {
				return err
			} else if o.hd <= tu+2000 || o.hd <= da {
				continue
			}
		}
		if _, err = c.m.kho.Exec(ctx, "INSERT INTO mm_ho(chu, cuoc, tu, den, moi) VALUES($1, $2, $3, $4, 1) ON CONFLICT(chu, cuoc, tu) DO UPDATE SET den=excluded.den, moi=1 WHERE mm_ho.den=0", chu, string(k.ID), tu, time.Now().UnixMilli()); err != nil {
			return err
		}
		if _, err = c.m.kho.Exec(ctx, "INSERT INTO mm_soat(chu, cuoc, luc) VALUES($1, $2, $3) ON CONFLICT(chu, cuoc) DO UPDATE SET luc=MAX(luc, excluded.luc)", chu, string(k.ID), o.hd); err != nil {
			return err
		}
	}
	return nil
}

// chayBu là vòng làm việc, chạy suốt đời chương trình.
func (c *Cau) chayBu(ctx context.Context) {
	for {
		nghi := buNhip
		if con, err := c.buMot(ctx); err != nil && ctx.Err() == nil {
			c.log.Warn().Err(err).Msg("Lấy bù tin sót")
		} else if con {
			nghi = buNghi[0] + rand.N(buNghi[1]-buNghi[0]+1)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(nghi):
		}
	}
}

// buMot làm một lần hỏi. con: có việc để làm, nên quay lại sớm.
func (c *Cau) buMot(ctx context.Context) (con bool, err error) {
	defer func() {
		if e := recover(); e != nil {
			err = fmt.Errorf("hỏng: %v", e)
		}
	}()
	for _, l := range c.br.GetAllCachedUserLogins() {
		chu := string(l.ID)
		if !c.m.noiDuoc(chu, buChoNoi) {
			continue
		}
		if err = c.khopMoc(ctx, chu); err != nil {
			return false, err
		}
		if err = c.soatNgo(ctx, chu); err != nil {
			return false, err
		}
		h := moc{chu: chu}
		// chỗ mới nhất trước: người dùng xem tin gần đây trước
		hang, err := c.m.kho.Query(ctx, "SELECT cuoc, tu, den, mid, them, lan, moi FROM mm_ho WHERE chu=$1 AND den>0 AND sau<=$2 ORDER BY den DESC LIMIT 1", chu, time.Now().UnixMilli())
		if err != nil {
			return false, err
		}
		co := hang.Next()
		if co {
			err = hang.Scan(&h.cuoc, &h.tu, &h.den, &h.mid, &h.them, &h.lan, &h.moi)
		}
		_ = hang.Close()
		if err != nil {
			return false, err
		} else if co {
			return true, c.buDoan(ctx, l, &h)
		}
	}
	return false, nil
}

// khopMoc: mốc nào đã có tin mới hơn thì biết chỗ bắt đầu đi ngược. Tin mới hơn là tin mã hoá thì cuộc đó đã đổi sang mã hoá, bỏ mốc.
func (c *Cau) khopMoc(ctx context.Context, chu string) error {
	_, err := c.m.kho.Exec(ctx, `UPDATE mm_ho SET (den, mid)=(SELECT m.timestamp/1000000, m.id FROM message m WHERE m.bridge_id=$1 AND m.room_id=mm_ho.cuoc AND m.room_receiver=mm_ho.chu AND m.timestamp>=(mm_ho.tu+1)*1000000 ORDER BY m.timestamp LIMIT 1)
		WHERE chu=$2 AND den=0 AND EXISTS(SELECT 1 FROM message m WHERE m.bridge_id=$1 AND m.room_id=mm_ho.cuoc AND m.room_receiver=mm_ho.chu AND m.timestamp>=(mm_ho.tu+1)*1000000)`, c.br.ID, chu)
	if err == nil {
		_, err = c.m.kho.Exec(ctx, "DELETE FROM mm_ho WHERE chu=$1 AND mid<>'' AND mid NOT LIKE 'fb:%'", chu)
	}
	return err
}

func (c *Cau) boMoc(ctx context.Context, h *moc) error {
	_, err := c.m.kho.Exec(ctx, "DELETE FROM mm_ho WHERE chu=$1 AND cuoc=$2 AND tu=$3", h.chu, h.cuoc, h.tu)
	return err
}

// choDoc là chỗ đang đọc tới trong lịch sử của một cuộc, viết đúng kiểu thư viện dùng.
type choDoc struct {
	Timestamp int64  `json:"timestamp,omitempty"`
	MessageID string `json:"message_id,omitempty"`
}

var khongLui = errors.New("Facebook không trả thêm tin cũ")

// buDoan hỏi một ít tin ngay trước chỗ đang đứng, đưa vào phần còn thiếu, rồi dời chỗ đứng lên.
func (c *Cau) buDoan(ctx context.Context, l *bridgev2.UserLogin, h *moc) error {
	p, err := c.br.GetExistingPortalByKey(ctx, networkid.PortalKey{ID: networkid.PortalID(h.cuoc), Receiver: l.ID})
	if err != nil {
		return err
	}
	api, ok := l.Client.(bridgev2.BackfillingNetworkAPI)
	if p == nil || p.MXID == "" || !ok {
		return c.boMoc(ctx, h)
	}
	if pm, _ := p.Metadata.(*metaid.PortalMetadata); pm != nil && pm.ThreadType.IsWhatsApp() {
		return c.boMoc(ctx, h)
	}
	cx, xong := context.WithTimeout(ctx, 50*time.Second)
	defer xong()
	moi, them, err := c.layDoan(cx, l, p, api, h)
	if ctx.Err() != nil || !c.m.noiDuoc(h.chu, 0) {
		return nil // đang tắt hoặc vừa mất nối: không tính là hỏng, nối lại thì làm tiếp
	}
	h.them += them
	if err != nil && them == 0 {
		if h.lan >= len(buLui) {
			c.log.Warn().Err(err).Msg("Thôi lấy bù một đoạn tin sau nhiều lần không được")
			return c.boMoc(ctx, h)
		}
		_, e := c.m.kho.Exec(ctx, "UPDATE mm_ho SET lan=lan+1, sau=$1 WHERE chu=$2 AND cuoc=$3 AND tu=$4", time.Now().Add(buLui[h.lan]).UnixMilli(), h.chu, h.cuoc, h.tu)
		return errors.Join(err, e)
	}
	if moi.Timestamp <= h.tu {
		if h.them > 0 {
			c.log.Warn().Msg(fmt.Sprintf("Đã lấy bù %d tin bị sót của một cuộc trò chuyện, từ %s", h.them, time.UnixMilli(h.tu).In(time.FixedZone("", 7*3600)).Format("15:04 02/01")))
		}
		return c.boMoc(ctx, h)
	}
	_, err = c.m.kho.Exec(ctx, "UPDATE mm_ho SET den=$1, mid=$2, them=$3, lan=0, sau=0 WHERE chu=$4 AND cuoc=$5 AND tu=$6", moi.Timestamp, "fb:"+moi.MessageID, h.them, h.chu, h.cuoc, h.tu)
	return err
}

func (c *Cau) layDoan(ctx context.Context, l *bridgev2.UserLogin, p *bridgev2.Portal, api bridgev2.BackfillingNetworkAPI, h *moc) (moi choDoc, them int, err error) {
	moi = choDoc{h.den, strings.TrimPrefix(h.mid, "fb:")}
	cho, _ := json.Marshal(moi)
	r, err := api.FetchMessages(ctx, bridgev2.FetchMessagesParams{Portal: p, Cursor: networkid.PaginationCursor(cho), Count: buMoi, AllowSlowFetch: true})
	if err != nil {
		return moi, 0, err
	} else if r == nil {
		return moi, 0, khongLui
	}
	cu := moi
	if err = json.Unmarshal([]byte(r.Cursor), &moi); err != nil {
		return cu, 0, err
	}
	// Đưa vào ngay trong hàng việc của cuộc đó, không xen giữa lúc thư viện đang tự lấy bù hay đang ghi tin mới, nên không trùng tin.
	type kq struct {
		n   int
		err error
	}
	xong := make(chan kq, 1)
	l.QueueRemoteEvent(&simplevent.EventMeta{Type: bridgev2.RemoteEventUnknown, PortalKey: p.PortalKey, OnlyExisting: true, PreHandleWithResultFunc: func(cx context.Context, p *bridgev2.Portal) *bridgev2.EventHandlingResult {
		n, err := c.duaBu(cx, l, p, h, r)
		xong <- kq{n, err}
		return &bridgev2.EventHandlingResultIgnored
	}})
	select {
	case k := <-xong:
		if k.err != nil {
			return cu, 0, k.err
		}
		them = k.n
	case <-ctx.Done():
		return cu, 0, ctx.Err()
	}
	if !r.HasMore && moi.Timestamp > h.tu || moi == cu { // còn tin ở mốc mà Facebook bảo hết
		return moi, them, khongLui
	}
	return moi, them, nil
}

// duaBu bỏ tin đã có và tin ngoài đoạn, còn lại đưa vào như tin cũ.
func (c *Cau) duaBu(ctx context.Context, l *bridgev2.UserLogin, p *bridgev2.Portal, h *moc, r *bridgev2.FetchMessagesResponse) (int, error) {
	ds := r.Messages[:0]
	for _, m := range r.Messages {
		if ts := m.Timestamp.UnixMilli(); ts < h.tu || ts > h.den || len(m.Parts) == 0 { // không có phần nào là tin đã thu hồi
			continue
		}
		if co, err := c.br.DB.Message.GetFirstPartByID(ctx, p.Receiver, m.ID); err != nil {
			return 0, err
		} else if co == nil {
			ds = append(ds, m)
		}
	}
	if len(ds) == 0 {
		return 0, nil
	}
	// Tin sót ở cuối cuộc thì báo như tin mới, trừ phần đã đọc trên máy khác
	var doc int64
	if d, ok := l.Client.(interface {
		ReadWatermark(networkid.PortalID) int64
	}); ok && h.moi {
		doc = d.ReadWatermark(p.ID)
	}
	daDoc := h.moi && ds[len(ds)-1].Timestamp.UnixMilli() <= doc
	if err := p.Internal().SendBackfill(ctx, l, ds, h.moi, daDoc, false, r.CompleteCallback); err != nil {
		return 0, err
	}
	if acc := c.m.choCua(ctx, h.chu); acc != "" && !daDoc && ds[0].Timestamp.UnixMilli() <= doc {
		return len(ds), c.m.ra.them(ctx, "docroi", map[string]any{"acc": acc, "conv": h.cuoc, "den": doc})
	}
	return len(ds), nil
}
