# Cho Messenger trong Một mối đi ra mạng từ máy tính này thay vì từ máy chủ, không cần quyền quản trị. Chạy lại để sửa hoặc đổi máy chủ.
# Máy này phải đang mở và có mạng thì Messenger mới chạy; tắt thì app báo và tự nối lại khi máy mở.
#   powershell -ExecutionPolicy Bypass -File cai.ps1 -May ten@1.2.3.4 -Khoa C:\Users\toi\.ssh\khoa [-Ten tên máy chủ trong known_hosts] [-DuLieu /home/ten/mot-moi-data] [-ChuaBat]
# -ChuaBat: cài và thử đường, chưa bảo app dùng. -DoiMay: chuyển từ một máy khác sang máy này, sau khi đã gỡ ở máy kia.
param([Parameter(Mandatory)][string]$May, [Parameter(Mandatory)][string]$Khoa, [string]$Ten, [string]$DuLieu = '', [int]$Cong = 18443, [string]$Goi = "$env:USERPROFILE\mot-moi-messenger", [switch]$ChuaBat, [switch]$DoiMay)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'; try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
# Không đặt trong AppData: chạy từ app Claude (gói MSIX) thì Windows lặng lẽ ghi AppData sang chỗ khác, tác vụ lịch sẽ không thấy tệp.
$TV = 'Mot moi - noi Messenger'; $O = Split-Path -Parent $MyInvocation.MyCommand.Path; if (-not $Ten) { $Ten = $May.Split('@')[-1] }; if (-not $DuLieu) { $DuLieu = "/home/$($May.Split('@')[0])/mot-moi-data" }
if ($DuLieu -notmatch '^/[A-Za-z0-9._/-]+$' -or $May -notmatch '^[A-Za-z0-9._-]+@[A-Za-z0-9.:-]+$' -or $Ten -notmatch '^[A-Za-z0-9.:-]+$' -or $Cong -lt 1024 -or $Cong -gt 65535) { throw 'Địa chỉ máy chủ, cổng hoặc thư mục dữ liệu không hợp lệ' }
if (-not (Test-Path -LiteralPath $Khoa)) { throw "Không thấy khoá $Khoa" }
$SSH = @('-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', "HostKeyAlias=$Ten", '-i', $Khoa, $May)
function MayChu([string]$lenh, [string]$vao = '') {
  $i = New-Object Diagnostics.ProcessStartInfo; $i.FileName = 'ssh.exe'; $i.Arguments = (($SSH | ForEach-Object { if ($_ -match '\s') { "`"$_`"" } else { $_ } }) -join ' ') + ' "' + $lenh.Replace('"', '\"') + '"'; $i.UseShellExecute = $false; $i.CreateNoWindow = $true; $i.RedirectStandardInput = $i.RedirectStandardOutput = $i.RedirectStandardError = $true
  $p = [Diagnostics.Process]::Start($i); $ra = $p.StandardOutput.ReadToEndAsync(); $loi = $p.StandardError.ReadToEndAsync(); if ($vao) { $b = [Text.Encoding]::UTF8.GetBytes($vao); $p.StandardInput.BaseStream.Write($b, 0, $b.Length); $p.StandardInput.BaseStream.Flush() }; $p.StandardInput.Close()
  if (-not $p.WaitForExit(60000)) { $p.Kill(); throw 'Máy chủ không trả lời' }; if ($p.ExitCode) { throw "Máy chủ báo lỗi: $($loi.Result.Trim())" }; return $ra.Result.Trim()
}
$phien = & { $ErrorActionPreference = 'Continue'; & ssh.exe -V 2>&1 | Out-String }; if ($phien -match 'OpenSSH[^\d]*(\d+)\.(\d+)' -and ([int]$Matches[1] * 100 + [int]$Matches[2]) -lt 805) { throw "ssh trên máy này quá cũ ($($phien.Trim())), cần bản 8.5 trở lên. Cập nhật Windows rồi chạy lại." }
"1. Hỏi máy chủ"; if ((MayChu "test -d '$DuLieu' && command -v curl > /dev/null && echo co") -ne 'co') { throw 'Không thấy thư mục dữ liệu của app hoặc lệnh curl trên máy chủ' }
# Hai máy cùng giữ cổng thì cứ một lúc lại giành của nhau, Facebook thấy phiên nhảy qua nhảy lại giữa hai nhà.
if (-not $DoiMay -and (MayChu "cat '$DuLieu/mess-pc.json' 2>/dev/null; true") -match '"may":"([^"]+)"' -and $Matches[1] -ne $env:COMPUTERNAME) { throw "Máy $($Matches[1]) đang làm việc này. Sang máy đó chạy tệp go.ps1 trong thư mục mot-moi-messenger trước, rồi chạy lại lệnh này và thêm -DoiMay." }
"2. Dừng bản đang chạy (nếu có)"; New-Item -ItemType Directory -Force $Goi | Out-Null
if (Get-ScheduledTask -TaskName $TV -ErrorAction SilentlyContinue) { Disable-ScheduledTask -TaskName $TV | Out-Null; Set-Content "$Goi\dung" ''; for ($n = 0; $n -lt 40 -and (Get-ScheduledTask -TaskName $TV).State -eq 'Running'; $n++) { Start-Sleep 1 }; Stop-ScheduledTask -TaskName $TV -ErrorAction SilentlyContinue }; Remove-Item "$Goi\dung" -ErrorAction SilentlyContinue
"3. Ghi cấu hình"; $U8 = New-Object Text.UTF8Encoding($false); [IO.File]::WriteAllText("$Goi\cau-hinh.json", (@{ may = $May; khoa = $Khoa; ten = $Ten; cong = $Cong; duLieu = $DuLieu; pid = "$DuLieu/mess-pc.pid" } | ConvertTo-Json), $U8); Copy-Item -Force "$O\chay.ps1", "$O\go.ps1" $Goi
"4. Cho tự chạy lúc đăng nhập Windows"; $toi = "$env:USERDOMAIN\$env:USERNAME"; $lam = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$Goi\chay.ps1`""
$l1 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(-1) -RepetitionInterval (New-TimeSpan -Minutes 5); $dat = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances Parallel -ExecutionTimeLimit ([TimeSpan]::Zero) -Priority 6; $ai = New-ScheduledTaskPrincipal -UserId $toi -LogonType Interactive -RunLevel Limited; $ke = 'Cho Messenger cua app Mot moi di ra mang tu may nay'
try { Register-ScheduledTask -Force -TaskName $TV -Action $lam -Trigger @($l1, (New-ScheduledTaskTrigger -AtLogOn -User $toi)) -Settings $dat -Principal $ai -Description $ke | Out-Null } catch { Register-ScheduledTask -Force -TaskName $TV -Action $lam -Trigger $l1 -Settings $dat -Principal $ai -Description $ke | Out-Null; 'Windows không cho đặt mốc đăng nhập, nên mở máy xong tối đa 5 phút là chạy.' }
Start-ScheduledTask -TaskName $TV
"5. Thử từ máy chủ đi vòng qua máy này tới Facebook (không đăng nhập)"; $CURL = "curl -s -m 15 -o /dev/null -w '%{http_code}' --socks5-hostname 127.0.0.1:$Cong"; $kq = ''
for ($n = 0; $n -lt 25; $n++) { Start-Sleep 2; try { $kq = MayChu "$CURL https://www.facebook.com/robots.txt; true" } catch { $kq = '' }; if ($kq -match '^[2-4]\d\d$') { break } }
if ($kq -notmatch '^[2-4]\d\d$') { throw "Đường qua máy này chưa thông, xem $Goi\nhat-ky\chay.log và ong.log. App vẫn đi như cũ." }
$la = MayChu "$CURL https://example.com/; true"; if ($la -ne '000') { throw 'Đường này đi được cả tới chỗ không phải Facebook, dừng lại để xem' }
if ($ChuaBat) { "Đã cài và thử được, app chưa dùng đường này."; return }
"6. Bảo app dùng đường này"; MayChu "umask 077; sed '1s/^\xEF\xBB\xBF//' > '$DuLieu/mess-pc.moi' && mv -f '$DuLieu/mess-pc.moi' '$DuLieu/mess-pc.json'" (@{ cong = $Cong; may = $env:COMPUTERNAME } | ConvertTo-Json -Compress) | Out-Null
"Xong. Từ giờ Messenger đi ra mạng từ máy $env:COMPUTERNAME. Máy này phải mở, không ngủ và đã đăng nhập Windows thì Messenger mới chạy."
