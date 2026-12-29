// cau-mess nối Messenger cá nhân vào app Một mối. Chạy riêng một tiến trình, app nói chuyện
// với nó qua stdin và stdout, mỗi dòng một JSON.
//
// Dùng mautrix-meta và mautrix-go của Tulir Asokan. Giấy phép: AGPL-3.0, xem LICENSE.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/signal"
	"regexp"
	"runtime/debug"
	"sync"
	"syscall"
	"time"

	"github.com/rs/zerolog"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/bridgeconfig"
	"maunium.net/go/mautrix/bridgev2/commands"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/mediaproxy"
)

const phienBan = "2"

var choHopLe = regexp.MustCompile(`^f[1-9]$`)

type Lenh struct {
	Id      int64             `json:"id"`
	Lenh    string            `json:"lenh"`
	Acc     string            `json:"acc"`
	Conv    string            `json:"conv"`
	Dir     string            `json:"dir"`
	Khoa    string            `json:"khoa"`
	PC      string            `json:"pc"`  // đường ra qua máy tính của chủ tài khoản, trống là đi thẳng
	May     map[string]string `json:"may"` // trình duyệt đã đăng nhập, lấy từ phần chủ tài khoản dán
	Cookies map[string]string `json:"cookies"`
	Truong  map[string]string `json:"truong"`
	Mid     string            `json:"mid"`
	Uid     string            `json:"uid"`
	Uids    []string          `json:"uids"`
	Chu     string            `json:"chu"`
	Tl      string            `json:"tl"`
	Txn     string            `json:"txn"`
	Icon    string            `json:"icon"`
	Nhac    []nhacAi          `json:"nhac"`
	Tep     *tepGui           `json:"tep"`
	Media   string            `json:"media"`
	Dich    string            `json:"dich"`
	Max     int64             `json:"max"`
	So      int64             `json:"so"`
	Co      bool              `json:"co"`
	Ts      int64             `json:"ts"`
}

// Mang là phần cầu cần ở thư viện mạng. Bản thật là mautrix-meta, bài thử dùng bản giả.
type Mang interface {
	bridgev2.NetworkConnector
	Download(ctx context.Context, mediaID networkid.MediaID, params map[string]string) (mediaproxy.GetMediaResponse, error)
}

type Cau struct {
	ong   *Ong
	log   zerolog.Logger
	m     *May
	br    *bridgev2.Bridge
	mang  Mang
	luong string // tên cách đăng nhập
	dong  func()

	mu   sync.Mutex
	dang map[string]*dangLam
	ngo  map[networkid.PortalKey]ngo // cuộc có thể đang thiếu tin ở cuối, đợi soát
}

func cauHinhCau() *bridgeconfig.BridgeConfig {
	xoa := bridgeconfig.CleanupActionDelete
	cu := bridgeconfig.CleanupOnLogout{Private: xoa, Relayed: xoa, SharedNoUsers: xoa, SharedHasUsers: bridgeconfig.CleanupActionNothing}
	return &bridgeconfig.BridgeConfig{
		CommandPrefix:                 "\x00", // không có lệnh gõ trong cuộc trò chuyện
		PersonalFilteringSpaces:       false,
		PrivateChatPortalMeta:         true,
		BridgeMute:                    true, // tắt báo trên Messenger thì app cũng im
		SplitPortals:                  true,
		PortalEventBuffer:             64,
		SendReconnectWait:             20 * time.Second,
		BridgeStatusNotices:           "none",
		TransientStateDebounce:        5 * time.Second,
		UnknownErrorAutoReconnect:     5 * time.Minute,
		UnknownErrorMaxAutoReconnects: 12,
		DeduplicateMatrixMessages:     true,
		OutgoingMessageReID:           true,
		CleanupOnLogout:               bridgeconfig.CleanupOnLogouts{Enabled: true, Manual: cu},
		Backfill: bridgeconfig.BackfillConfig{
			Enabled: true, MaxInitialMessages: 20, MaxCatchupMessages: 500, UnreadHoursThreshold: 720,
			Queue: bridgeconfig.BackfillQueueConfig{Enabled: false, Manual: true, BatchSize: 50, BatchDelay: 20, MaxBatches: -1},
		},
		Permissions: bridgeconfig.PermissionConfig{mien: &bridgeconfig.PermissionLevelUser},
	}
}

// moCau mở kho, dựng cầu và nối mọi tài khoản đã đăng nhập từ trước.
func moCau(ctx context.Context, ong *Ong, dir, khoa string, mang Mang, log zerolog.Logger) (*Cau, error) {
	kho, err := moKho(ctx, dir, khoa, log)
	if err != nil {
		return nil, err
	}
	m := moMay(kho, ong, dir, log)
	_ = os.RemoveAll(m.thuMucTam())
	_ = os.Setenv("TMPDIR", m.thuMucTam())
	c := &Cau{ong: ong, log: log, m: m, mang: mang, luong: "facebook", dang: map[string]*dangLam{}, ngo: map[networkid.PortalKey]ngo{}}
	c.br = bridgev2.NewBridge("mess", kho, log, cauHinhCau(), m, mang, commands.NewProcessor)
	if d, ok := mang.(interface{ SetUseDirectMedia() }); ok {
		d.SetUseDirectMedia()
	}
	if d, ok := mang.(bridgev2.MaxFileSizeingNetwork); ok {
		d.SetMaxFileSize(tranNhan)
	}
	if err = c.bangHo(ctx); err != nil {
		return nil, fmt.Errorf("không ghi được mốc lấy bù: %w", err)
	}
	m.matNoi = func(chu string) {
		if err := c.ghiMoc(ctx, chu); err != nil && ctx.Err() == nil {
			log.Err(err).Msg("Không ghi được mốc lấy bù")
		}
	}
	if d, ok := mang.(interface {
		SetHistoryGapHandler(func(networkid.PortalKey, int64))
	}); ok {
		d.SetHistoryGapHandler(func(k networkid.PortalKey, hd int64) { c.ngoSot(ctx, k, hd) })
	}
	if err = c.br.Start(log.WithContext(ctx)); err != nil {
		c.br.StopWithTimeout(3 * time.Second)
		return nil, fmt.Errorf("không mở được cầu Messenger: %w", err)
	}
	cx, dung := context.WithCancel(ctx)
	go m.ra.chay(cx)
	go c.chayBu(cx)
	c.dong = func() {
		dung()
		c.br.StopWithTimeout(5 * time.Second)
	}
	return c, nil
}

func (c *Cau) moDangNhap(ctx context.Context, u *bridgev2.User) (bridgev2.LoginProcess, error) {
	return c.mang.CreateLogin(ctx, u, c.luong)
}

type xuLy func(*Cau, context.Context, *Lenh) (any, error)

// Lệnh có hạn riêng; hết hạn thì trả lỗi, không để app chờ mãi.
type lenhBang struct {
	f   xuLy
	han time.Duration
}

var bangLenh = map[string]lenhBang{
	"vao":    {(*Cau).vao, 2 * time.Minute},
	"buoc":   {(*Cau).buoc, 2 * time.Minute},
	"huy":    {(*Cau).huy, 10 * time.Second},
	"lichsu": {(*Cau).moLichSu, 2 * time.Minute},
	"thoat":  {(*Cau).thoat, time.Minute},
	"khoe": {func(c *Cau, ctx context.Context, _ *Lenh) (any, error) { // còn ghi được kho không: có chỗ kẹt giữ giao dịch thì lệnh này lỗi, app sẽ mở lại
		return nil, c.m.kho.DoTxn(ctx, nil, func(context.Context) error { return nil })
	}, 50 * time.Second},
	"ds": {func(c *Cau, ctx context.Context, _ *Lenh) (any, error) {
		return map[string]any{"ds": c.dsTaiKhoan(ctx)}, nil
	}, 10 * time.Second},
	"nhan":    {func(c *Cau, ctx context.Context, q *Lenh) (any, error) { return nil, c.m.ra.daNhan(ctx, q.So) }, 30 * time.Second},
	"gui":     {(*Cau).gui, 3 * time.Minute},
	"thuhoi":  {(*Cau).thuHoi, time.Minute},
	"camxuc":  {(*Cau).camXuc, time.Minute},
	"daxem":   {(*Cau).daXem, 20 * time.Second},
	"go":      {(*Cau).dangGo, 10 * time.Second},
	"cuhon":   {(*Cau).cuHon, 90 * time.Second},
	"taive":   {(*Cau).lenhTai, 10 * time.Minute},
	"tv":      {(*Cau).thanhVien, 20 * time.Second},
	"nguoi":   {(*Cau).nguoi, 40 * time.Second},
	"morieng": {(*Cau).moRieng, time.Minute},
}

func (c *Cau) chayLenh(ctx context.Context, q *Lenh) {
	b, ok := bangLenh[q.Lenh]
	if !ok {
		_ = c.ong.viet(map[string]any{"tra": q.Id, "loi": "Lệnh không có: " + q.Lenh})
		return
	}
	cx, xong := context.WithTimeout(c.log.WithContext(ctx), b.han)
	defer xong()
	defer func() {
		if e := recover(); e != nil {
			c.log.Error().Any("panic", e).Bytes("ngan", debug.Stack()).Str("lenh", q.Lenh).Msg("Lệnh hỏng")
			_ = c.ong.viet(map[string]any{"tra": q.Id, "loi": "Messenger gặp lỗi bên trong."})
		}
	}()
	kq, err := b.f(c, cx, q)
	if err != nil {
		var n loiNguoi
		if !errors.As(err, &n) {
			c.log.Warn().Err(err).Str("lenh", q.Lenh).Msg("Lệnh không xong")
		}
		x := map[string]any{"tra": q.Id, "loi": dichLoi(err).Error()}
		var kc khongChac
		if errors.As(err, &kc) {
			x["khongchac"] = true
		}
		_ = c.ong.viet(x)
		return
	}
	if kq == nil {
		kq = map[string]any{}
	}
	_ = c.ong.viet(map[string]any{"tra": q.Id, "ok": kq})
}

func chay() int {
	muc := zerolog.WarnLevel
	if l, err := zerolog.ParseLevel(os.Getenv("MM_MESS_LOG")); err == nil && os.Getenv("MM_MESS_LOG") != "" {
		muc = l
	}
	log := zerolog.New(os.Stderr).Level(muc).With().Timestamp().Logger()
	zerolog.DefaultContextLogger = &log
	ong := &Ong{ra: os.Stdout}
	ctx, dung := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer dung()

	dong := make(chan []byte)
	go func() {
		defer close(dong)
		r := bufio.NewReaderSize(os.Stdin, 64<<10)
		for {
			b, err := r.ReadBytes('\n')
			if len(b) > 1 {
				dong <- b
			}
			if err != nil {
				return
			}
		}
	}()

	var c *Cau
	for {
		select {
		case <-ctx.Done():
		case b, con := <-dong:
			if con {
				var q Lenh
				if err := json.Unmarshal(b, &q); err != nil {
					log.Error().Msg("Dòng lệnh không đọc được")
					continue
				}
				switch {
				case q.Lenh == "mo" && c == nil:
					err := datDuong(q.PC)
					var mang Mang
					if err == nil {
						mang, err = moMang()
					}
					if err == nil {
						c, err = moCau(context.WithoutCancel(ctx), ong, q.Dir, q.Khoa, mang, log)
					}
					if err != nil {
						log.Err(err).Msg("Không mở được")
						_ = ong.viet(map[string]any{"tra": q.Id, "loi": err.Error()})
						return 2
					}
					_ = ong.viet(map[string]any{"tra": q.Id, "ok": map[string]any{"ban": phienBan, "ds": c.dsTaiKhoan(ctx)}})
				case c == nil:
					_ = ong.viet(map[string]any{"tra": q.Id, "loi": "Chưa mở kho."})
				default:
					go c.chayLenh(context.WithoutCancel(ctx), &q)
				}
				continue
			}
		}
		if c != nil {
			c.dong()
		}
		return 0
	}
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "-phienban" {
		fmt.Println(phienBan)
		return
	}
	// Máy chủ chỉ có 3,9 GB cho mọi thứ, nên dọn bộ nhớ thường xuyên hơn mặc định.
	debug.SetGCPercent(50)
	debug.SetMemoryLimit(220 << 20)
	os.Exit(chay())
}
