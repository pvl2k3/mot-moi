@echo off
chcp 65001 >nul
title Mot moi - dong cua so nay la ngat ket noi app
rem Mo app dang chay tren may chu, qua duong ham SSH. Dia chi may chu nho trong file may-chu.cmd nam canh file nay.
call "%~dp0hoi-may-chu.bat"
if errorlevel 1 ( pause & exit /b 1 )
echo Dang noi toi %MM_USER%@%MM_IP%. Trinh duyet se tu mo http://localhost:8787
echo GIU cua so nay mo trong luc dung app. Dong lai la app ngat.
echo.
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 20;$i++){try{(New-Object Net.Sockets.TcpClient('127.0.0.1',8787)).Close();Start-Process 'http://localhost:8787';break}catch{Start-Sleep 1}}"
:noi
ssh -N %MM_SSH% -o ExitOnForwardFailure=yes -o ServerAliveInterval=20 -o ServerAliveCountMax=3 -L 127.0.0.1:8787:127.0.0.1:8787 %MM_USER%@%MM_IP%
echo.
echo Mat ket noi luc %TIME%. Thu lai sau 5 giay. Bam Ctrl+C de thoi.
timeout /t 5 >nul
goto noi
