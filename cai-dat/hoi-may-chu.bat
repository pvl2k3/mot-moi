@echo off
rem Hai file "Mo app..." goi file nay de biet may chu cua ban. Lan dau thi hoi, sau do nho trong may-chu.cmd.
rem Doi may chu: xoa file may-chu.cmd roi mo lai. Can them tuy chon cho ssh thi sua dong MM_SSH trong file do.
set "CF=%~dp0may-chu.cmd"
if exist "%CF%" goto doc
echo Lan dau dung tren may nay. Can biet may chu cua ban.
set "MM_IP=" & set "MM_USER=" & set "KEY="
set /p "MM_IP=Dia chi IP hoac ten may chu: "
if not defined MM_IP goto thieu
set /p "MM_USER=Tai khoan da cai app tren may chu: "
if not defined MM_USER goto thieu
set /p "KEY=File khoa SSH, bo trong thi dung khoa mac dinh hoac mat khau: "
if not defined KEY goto khongkhoa
set "KEY=%KEY:"=%"
if not exist "%KEY%" goto saikhoa
> "%CF%" echo set "MM_IP=%MM_IP%"
>> "%CF%" echo set "MM_USER=%MM_USER%"
>> "%CF%" echo set MM_SSH=-i "%KEY%"
goto doc
:khongkhoa
> "%CF%" echo set "MM_IP=%MM_IP%"
>> "%CF%" echo set "MM_USER=%MM_USER%"
>> "%CF%" echo set MM_SSH=
:doc
call "%CF%"
if not defined MM_IP goto thieu
if not defined MM_USER goto thieu
exit /b 0
:saikhoa
echo Khong thay file khoa: "%KEY%"
exit /b 1
:thieu
echo Thieu dia chi hoac tai khoan may chu. Xoa file may-chu.cmd roi thu lai.
exit /b 1
