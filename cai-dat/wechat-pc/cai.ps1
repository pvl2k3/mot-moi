# Cài phần nối WeChat lên PC Windows, không cần quyền quản trị. Chạy lại để đổi bản hoặc sửa: đăng nhập WeChat và dữ liệu vẫn còn.
#   powershell -ExecutionPolicy Bypass -File cai.ps1 -May ten@1.2.3.4 -Khoa C:\Users\toi\.ssh\khoa [-Ten tên máy chủ trong known_hosts] [-DuLieu /home/ten/mot-moi-data]
param([Parameter(Mandatory)][string]$May, [Parameter(Mandatory)][string]$Khoa, [string]$Ten, [string]$DuLieu = '', [int]$Cong = 6174, [string]$Goi = "$env:USERPROFILE\mot-moi-wechat", [switch]$ChiTai)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
# Không đặt trong AppData: chạy từ app Claude (gói MSIX) thì Windows lặng lẽ ghi AppData sang chỗ khác, tác vụ lịch sẽ không thấy tệp.
# Bản đã xem mã và chạy thử với app. Mã SHA-256 lấy từ wx-v4.15.0-checksums.json của chính bản phát hành.
$BAN = '4.15.0'; $MA = '8ebfdc56a0ace0a8811c6edd85a275a8e0ee74f2f0396fe00f85431fa2f465eb'; $URL = "https://github.com/thisnick/agent-wechat/releases/download/v$BAN/wx-v$BAN-win32-x64.exe"
$TV = 'Mot moi - noi WeChat'; $O = Split-Path -Parent $MyInvocation.MyCommand.Path; if (-not $Ten) { $Ten = $May.Split('@')[-1] }; if (-not $DuLieu) { $DuLieu = "/home/$($May.Split('@')[0])/mot-moi-data" }
if ($DuLieu -notmatch '^/[A-Za-z0-9._/-]+$' -or $May -notmatch '^[A-Za-z0-9._-]+@[A-Za-z0-9.:-]+$') { throw 'Địa chỉ máy chủ hoặc thư mục dữ liệu không hợp lệ' }
$SSH = @('-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', "HostKeyAlias=$Ten", '-i', $Khoa, $May)
# Chạy lệnh trên máy chủ, chữ đưa vào đi qua đường nhập chứ không nằm trên dòng lệnh, để mã nối không lọt ra danh sách tiến trình
function MayChu([string]$lenh, [string]$vao = '') {
  $i = New-Object Diagnostics.ProcessStartInfo; $i.FileName = 'ssh.exe'; $i.Arguments = (($SSH | ForEach-Object { if ($_ -match '\s') { "`"$_`"" } else { $_ } }) -join ' ') + ' "' + $lenh.Replace('"', '\"') + '"'; $i.UseShellExecute = $false; $i.CreateNoWindow = $true; $i.RedirectStandardInput = $i.RedirectStandardOutput = $i.RedirectStandardError = $true
  $p = [Diagnostics.Process]::Start($i); $ra = $p.StandardOutput.ReadToEndAsync(); $loi = $p.StandardError.ReadToEndAsync(); if ($vao) { $b = [Text.Encoding]::UTF8.GetBytes($vao); $p.StandardInput.BaseStream.Write($b, 0, $b.Length); $p.StandardInput.BaseStream.Flush() }; $p.StandardInput.Close()
  if (-not $p.WaitForExit(40000)) { $p.Kill(); throw 'Máy chủ không trả lời' }; if ($p.ExitCode) { throw "Máy chủ báo lỗi: $($loi.Result.Trim())" }; return $ra.Result.Trim()
}
function Khoe { try { return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "http://127.0.0.1:$Cong/health").StatusCode -eq 200 } catch { return $false } }
if (-not [Environment]::Is64BitOperatingSystem) { throw 'Cần Windows 64 bit' }
"1. Hỏi máy chủ"; if ((MayChu "test -d '$DuLieu' && mkdir -p -m 700 '$DuLieu/wechat' && echo co") -ne 'co') { throw 'Không thấy thư mục dữ liệu của app trên máy chủ' }
"2. Dừng bản đang chạy (nếu có)"; New-Item -ItemType Directory -Force $Goi | Out-Null
if (Get-ScheduledTask -TaskName $TV -ErrorAction SilentlyContinue) { Disable-ScheduledTask -TaskName $TV | Out-Null; Set-Content "$Goi\dung" ''; for ($n = 0; $n -lt 20 -and (Get-ScheduledTask -TaskName $TV).State -eq 'Running'; $n++) { Start-Sleep 1 }; Stop-ScheduledTask -TaskName $TV -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='wx.exe'" | Where-Object { $_.ExecutablePath -eq "$Goi\wx.exe" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; Remove-Item "$Goi\dung" -ErrorAction SilentlyContinue
for ($n = 0; $n -lt 10 -and (Get-NetTCPConnection -LocalPort $Cong -State Listen -ErrorAction SilentlyContinue); $n++) { Start-Sleep 1 }
if (Get-NetTCPConnection -LocalPort $Cong -State Listen -ErrorAction SilentlyContinue) { throw "Cổng $Cong đang có chương trình khác dùng" }
"3. Lấy wx.exe $BAN và so mã"; if (-not (Test-Path "$Goi\wx.exe") -or (Get-FileHash "$Goi\wx.exe" -Algorithm SHA256).Hash -ne $MA) {
  $t = "$Goi\wx.tai"; & curl.exe -fsSL --retry 4 -o $t $URL; if ($LASTEXITCODE) { throw 'Không tải được wx.exe từ GitHub' }; if ((Get-FileHash $t -Algorithm SHA256).Hash -ne $MA) { Remove-Item $t; throw 'Tệp wx.exe tải về không khớp mã SHA-256, đã bỏ' }; Move-Item -Force $t "$Goi\wx.exe" }
if ($ChiTai) { "Đã tải xong, chưa cài gì thêm."; return }
"4. Ghi cấu hình"; $ff = Get-Command ffmpeg.exe -ErrorAction SilentlyContinue; if (-not $ff) { Write-Warning 'Không thấy FFmpeg: tin thoại và video sẽ gửi dưới dạng tệp. Cài bằng: winget install Gyan.FFmpeg' }
$U8 = New-Object Text.UTF8Encoding($false); [IO.File]::WriteAllText("$Goi\config.toml", "schemaVersion = 1`nlisten = `"127.0.0.1:$Cong`"`ndataDir = '$Goi\data'`ncomputerName = `"$env:COMPUTERNAME`"`n", $U8)
[IO.File]::WriteAllText("$Goi\cau-hinh.json", (@{ may = $May; khoa = $Khoa; ten = $Ten; ocam = "$DuLieu/wechat/wx.sock"; cong = $Cong; ffmpeg = $(if ($ff) { Split-Path $ff.Source } else { '' }) } | ConvertTo-Json), $U8); Copy-Item -Force "$O\chay.ps1", "$O\go.ps1", "$O\tuong-lua.ps1", "$O\mo-cong-dang-nhap.bat" $Goi
"5. Cho tự chạy lúc đăng nhập Windows"; $toi = "$env:USERDOMAIN\$env:USERNAME"; $lam = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$Goi\chay.ps1`""
$l1 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(-1) -RepetitionInterval (New-TimeSpan -Minutes 5); $dat = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances Parallel -ExecutionTimeLimit ([TimeSpan]::Zero) -Priority 6; $ai = New-ScheduledTaskPrincipal -UserId $toi -LogonType Interactive -RunLevel Limited
try { Register-ScheduledTask -Force -TaskName $TV -Action $lam -Trigger @($l1, (New-ScheduledTaskTrigger -AtLogOn -User $toi)) -Settings $dat -Principal $ai -Description 'Giu phan noi WeChat cua app Mot moi' | Out-Null } catch { Register-ScheduledTask -Force -TaskName $TV -Action $lam -Trigger $l1 -Settings $dat -Principal $ai -Description 'Giu phan noi WeChat cua app Mot moi' | Out-Null; 'Windows không cho đặt mốc đăng nhập, nên mở máy xong tối đa 5 phút là chạy.' }
Start-ScheduledTask -TaskName $TV; for ($n = 0; $n -lt 40 -and -not (Khoe); $n++) { Start-Sleep 1 }; if (-not (Khoe)) { throw "wx.exe chưa chạy, xem $Goi\nhat-ky" }
"6. Cấp mã nối cho app"; $chu = (Get-Content "$Goi\data\api-token" -Raw).Trim(); $dau = @{ authorization = "Bearer $chu" }; $cu = (Invoke-RestMethod -Headers $dau "http://127.0.0.1:$Cong/v1/tokens").items | Where-Object { $_.name -eq 'mot-moi' -and -not $_.revoked }
$k = Invoke-RestMethod -Method Post -Headers $dau -ContentType 'application/json' "http://127.0.0.1:$Cong/v1/tokens" -Body '{"name":"mot-moi","accounts":["*"],"scopes":["read","media","send","read-state","login","admin"]}'
$noi = @{ url = "unix:$DuLieu/wechat/wx.sock"; token = $k.token; may = 'PC' } | ConvertTo-Json -Compress; MayChu "umask 077; sed '1s/^\xEF\xBB\xBF//' > '$DuLieu/wechat/noi.moi' && mv -f '$DuLieu/wechat/noi.moi' '$DuLieu/wechat/noi.json'" $noi | Out-Null
foreach ($x in $cu) { Invoke-RestMethod -Method Delete -Headers $dau "http://127.0.0.1:$Cong/v1/tokens/$($x.id)" | Out-Null }
"7. Thử từ máy chủ về PC"; $kq = ''; for ($n = 0; $n -lt 15; $n++) { try { $kq = MayChu "curl -s -m 8 --unix-socket '$DuLieu/wechat/wx.sock' http://x/health" } catch { $kq = '' }; if ($kq -match '"ok"') { break }; Start-Sleep 2 }; if ($kq -notmatch '"ok"') { throw "Đường hầm chưa thông, xem $Goi\nhat-ky\chay.log" }
"Xong. Phần nối WeChat đang chạy, chưa đăng nhập WeChat nào."
