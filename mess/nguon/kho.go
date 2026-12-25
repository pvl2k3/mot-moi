package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"

	"github.com/ncruces/go-sqlite3"
	"github.com/ncruces/go-sqlite3/driver"
	_ "github.com/ncruces/go-sqlite3/vfs/adiantum"
	"github.com/rs/zerolog"
	"go.mau.fi/util/dbutil"
)

// moKho mở kho mã hoá. Khoá do app đưa vào qua stdin, không nằm trong đường dẫn
// và không ghi ra đĩa. Cả tệp chính lẫn tệp WAL đều mã hoá.
func moKho(ctx context.Context, thuMuc, khoaHex string, log zerolog.Logger) (*dbutil.Database, error) {
	if k, err := hex.DecodeString(khoaHex); err != nil || len(k) != 32 {
		return nil, errors.New("khoá kho phải là 32 byte viết dạng hex")
	}
	if err := os.MkdirAll(thuMuc, 0o700); err != nil {
		return nil, err
	}
	if err := kiemKhoa(thuMuc, khoaHex); err != nil {
		return nil, err
	}
	if err := giuKho(filepath.Join(thuMuc, "dang-mo")); err != nil {
		return nil, err
	}
	tep := filepath.Join(thuMuc, "mess.db")
	f, err := os.OpenFile(tep, os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	_ = f.Close()
	dsn := (&url.URL{Scheme: "file", Opaque: url.PathEscape(tep), RawQuery: "vfs=adiantum&_txlock=immediate"}).String()
	db, err := driver.Open(dsn, func(c *sqlite3.Conn) error {
		for _, p := range []string{
			"PRAGMA hexkey='" + khoaHex + "'",
			"PRAGMA busy_timeout=45000", // máy chủ nghẽn đĩa thì đợi, đừng bỏ việc
			"PRAGMA temp_store=memory",
			"PRAGMA foreign_keys=ON",
			"PRAGMA journal_mode=WAL",
			"PRAGMA synchronous=FULL",
			"PRAGMA cache_size=-2000",
		} {
			if err := c.Exec(p); err != nil {
				return fmt.Errorf("mở kho: %w", err)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(4)
	db.SetMaxIdleConns(2)
	if err = db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("không mở được kho Messenger (sai khoá hoặc tệp hỏng): %w", err)
	}
	b, err := dbutil.NewWithDB(db, "sqlite3")
	if err != nil {
		_ = db.Close()
		return nil, err
	}
	b.Log = dbutil.ZeroLogger(log.With().Str("phan", "kho").Logger())
	b.Owner = "cau-mess"
	if err = bangRieng(ctx, b); err != nil {
		_ = db.Close()
		return nil, err
	}
	return b, nil
}

// kiemKhoa so khoá với dấu đã ghi, trước khi đụng tới kho. Mở nhầm khoá thì SQLite coi phần
// chưa gộp (WAL) là rác rồi xoá mất, nên phải chặn từ ngoài. Dấu là băm một chiều của khoá ngẫu nhiên 32 byte.
func kiemKhoa(thuMuc, khoaHex string) error {
	b, _ := hex.DecodeString(khoaHex)
	h := sha256.Sum256(append([]byte("cau-mess kho "), b...))
	dau := hex.EncodeToString(h[:])
	tep := filepath.Join(thuMuc, "dau-khoa")
	cu, err := os.ReadFile(tep)
	if errors.Is(err, os.ErrNotExist) {
		if st, e := os.Stat(filepath.Join(thuMuc, "mess.db")); e == nil && st.Size() > 0 {
			return errors.New("kho Messenger thiếu dấu khoá, không mở để khỏi hỏng")
		}
		tam := tep + ".tam"
		if err = os.WriteFile(tam, []byte(dau), 0o600); err != nil {
			return err
		}
		return os.Rename(tam, tep)
	} else if err != nil {
		return err
	}
	if string(cu) != dau {
		return errors.New("khoá không đúng với kho Messenger này")
	}
	return nil
}

// bangRieng: phòng (tên, ảnh, người), lúc nối từng tài khoản, và hàng chờ báo cho app.
func bangRieng(ctx context.Context, db *dbutil.Database) error {
	for _, q := range []string{
		`CREATE TABLE IF NOT EXISTS mm_phong(id TEXT PRIMARY KEY, chu TEXT NOT NULL, ten TEXT NOT NULL DEFAULT '', anh TEXT NOT NULL DEFAULT '', nhom INTEGER NOT NULL DEFAULT 0, quyen TEXT)`,
		`CREATE TABLE IF NOT EXISTS mm_nguoi(phong TEXT NOT NULL, mxid TEXT NOT NULL, tt TEXT NOT NULL, ten TEXT NOT NULL DEFAULT '', PRIMARY KEY(phong, mxid)) WITHOUT ROWID`,
		`CREATE TABLE IF NOT EXISTS mm_tk(chu TEXT PRIMARY KEY, tu INTEGER NOT NULL)`,
		`CREATE TABLE IF NOT EXISTS mm_ra(so INTEGER PRIMARY KEY AUTOINCREMENT, su TEXT NOT NULL)`,
	} {
		if _, err := db.Exec(ctx, q); err != nil {
			return err
		}
	}
	return nil
}
