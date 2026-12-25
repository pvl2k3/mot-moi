# Gỡ phần nối WeChat khỏi PC. Mặc định giữ lại thư mục data (đăng nhập và lịch sử WeChat của phần nối); thêm -XoaHet để xoá luôn.
param([switch]$XoaHet)
$G = Split-Path -Parent $MyInvocation.MyCommand.Path; $TV = 'Mot moi - noi WeChat'; $C = Get-Content -LiteralPath "$G\cau-hinh.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if (Get-ScheduledTask -TaskName $TV -ErrorAction SilentlyContinue) { Disable-ScheduledTask -TaskName $TV | Out-Null; Set-Content "$G\dung" ''; for ($n = 0; $n -lt 20 -and (Get-ScheduledTask -TaskName $TV).State -eq 'Running'; $n++) { Start-Sleep 1 }; Unregister-ScheduledTask -TaskName $TV -Confirm:$false }
Get-CimInstance Win32_Process -Filter "Name='wx.exe'" | Where-Object { $_.ExecutablePath -eq "$G\wx.exe" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$d = Split-Path $C.ocam.Replace('/', '\'); $d = $d.Replace('\', '/'); & ssh.exe -n -T -o BatchMode=yes -o ConnectTimeout=15 -o "HostKeyAlias=$($C.ten)" -i $C.khoa $C.may "rm -f '$d/noi.json' '$d/wx.sock'"
Remove-Item "$G\wx.exe", "$G\dung", "$G\config.toml", "$G\cau-hinh.json", "$G\chay.ps1", "$G\mo-cong-dang-nhap.bat" -Force -ErrorAction SilentlyContinue
if ($XoaHet) { Remove-Item "$G\data", "$G\nhat-ky" -Recurse -Force -ErrorAction SilentlyContinue }
'Đã gỡ phần nối WeChat. Trong WeChat trên điện thoại, mục Thiết bị đã đăng nhập vẫn còn tên máy này thì đăng xuất nó ở đó.'
