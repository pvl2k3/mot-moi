# Cho điện thoại cùng mạng Wi-Fi gõ cửa PC lúc đồng ý đăng nhập WeChat (WeChat có lúc đòi kiểm điện thoại và PC cùng mạng). Chỉ mở cổng 8050 tới 8100, chỉ cho wx.exe, chỉ trong mạng nội bộ. Cần quyền quản trị.
param([string]$Wx = "$env:USERPROFILE\mot-moi-wechat\wx.exe")
$ten = 'Mot moi - dang nhap WeChat'
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(544)) { Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Wx', "`"$Wx`""); if (Get-NetFirewallRule -DisplayName $ten -ErrorAction SilentlyContinue) { 'Đã mở. Giờ vào Một mối, Cài đặt, bấm Nối thêm WeChat.' } else { 'Chưa mở được, bấm lại và chọn Có (Yes).' }; return }
Get-NetFirewallRule -DisplayName $ten -ErrorAction SilentlyContinue | Remove-NetFirewallRule
# Windows tự thêm luật chặn khi có người bấm Huỷ ở hộp hỏi: bỏ luật đó đi thì luật mở mới có tác dụng
Get-NetFirewallApplicationFilter -Program $Wx -ErrorAction SilentlyContinue | Get-NetFirewallRule | Where-Object { $_.Action -eq 'Block' } | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName $ten -Direction Inbound -Action Allow -Program $Wx -Protocol TCP -LocalPort 8050-8100 -RemoteAddress LocalSubnet -Profile Any | Out-Null
