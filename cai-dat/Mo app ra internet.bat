@echo off
chcp 65001 >nul
title Mo app Mot moi ra internet
if not exist "%~dp0mo-cua.sh" ( echo Thieu file mo-cua.sh nam canh file nay. & pause & exit /b 1 )
call "%~dp0hoi-may-chu.bat"
if errorlevel 1 ( pause & exit /b 1 )
echo File nay dang nhap may chu bang quyen root va lam dung 4 viec:
echo   1. Cai Caddy, chuong trinh nhan https roi chuyen vao app.
echo   2. Mo cong 80 va 443 tren tuong lua.
echo   3. Xin chung chi https mien phi cua Let's Encrypt, tu gia han. Tiep tuc la dong y dieu khoan cua ho.
echo   4. Moi gio kiem tra dong ho may chu, lech thi chinh lai.
echo Noi dung lenh nam trong file mo-cua.sh, mo bang Notepad xem duoc.
echo May chu khong cho dang nhap thang bang root thi chay tren may chu: sudo bash cai-dat/mo-cua.sh ten-da-dat
echo.
echo Muon dong cua lai thi go: dong
echo.
set "TEN="
set /p "TEN=Go ten da dat tren duckdns.org roi bam Enter: "
if not defined TEN exit /b 0
echo.
type "%~dp0mo-cua.sh" | ssh %MM_SSH% -o ConnectTimeout=15 root@%MM_IP% "tr -d '\r' > /root/mo-cua.sh; bash /root/mo-cua.sh '%TEN%' '%MM_USER%'; rm -f /root/mo-cua.sh"
echo.
pause
