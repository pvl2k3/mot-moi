//go:build linux || darwin

package main

import (
	"errors"
	"os"
	"syscall"
	"time"
)

var tepGiu *os.File // giữ mở tới khi chương trình tắt

// giuKho: một kho chỉ một chương trình mở. Hai bên cùng nối một tài khoản thì tin gửi hai lần, khoá mã hoá lệch.
func giuKho(tep string) error {
	f, err := os.OpenFile(tep, os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return err
	}
	for i := 0; ; i++ {
		if err = syscall.Flock(int(f.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err == nil {
			tepGiu = f
			return nil
		}
		if i >= 50 {
			_ = f.Close()
			return errors.New("kho Messenger đang được một chương trình khác mở")
		}
		time.Sleep(200 * time.Millisecond)
	}
}
