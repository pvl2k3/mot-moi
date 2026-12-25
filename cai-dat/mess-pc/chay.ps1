# Giữ đường cho Messenger đi ra mạng từ máy tính này luôn mở. Tác vụ "Mot moi - noi Messenger" gọi tệp này lúc đăng nhập Windows và cứ 5 phút một lần; đang chạy rồi thì lần gọi sau tự thoát.
# ssh mở một cổng SOCKS ở 127.0.0.1 của máy chủ, chỉ cho đi tới các máy của Facebook ghi trong $DEN. Máy chủ không vào được chỗ nào khác trong mạng nhà.
$ErrorActionPreference = 'Continue'
$G = Split-Path -Parent $MyInvocation.MyCommand.Path
$C = Get-Content -LiteralPath "$G\cau-hinh.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$khoa = New-Object Threading.Mutex($false, 'Local\mot-moi-messenger')
try { if (-not $khoa.WaitOne(0)) { exit 0 } } catch [Threading.AbandonedMutexException] { }
$nk = "$G\nhat-ky"; New-Item -ItemType Directory -Force $nk | Out-Null
function Ghi([string]$s) {
  $f = "$nk\chay.log"; if ((Test-Path $f) -and (Get-Item $f).Length -gt 1MB) { Move-Item -Force $f "$f.cu" }
  Add-Content -LiteralPath $f -Encoding UTF8 -Value ("{0:dd/MM HH:mm:ss} {1}" -f (Get-Date), $s)
}
# Thiếu tên nào thì nhật ký của app có dòng "Không đi được qua máy tính tới ...", thêm vào đây rồi chạy lại cai.ps1
$FB = 'www', 'web', 'm', 'l', 'lm', 'gateway', 'edge-chat', 'web-chat-e2ee', 'reg-e2ee', 'rupload', 'upload', 'graph', 'b-graph', 'api', 'b-api', 'lookaside', 'static'
$DEN = (@($FB | ForEach-Object { "$_.facebook.com:443" }) + 'facebook.com:443', 'messenger.com:443', 'www.messenger.com:443', 'gateway.messenger.com:443', 'edge-chat.messenger.com:443', 'web-chat-e2ee.messenger.com:443', 'meta-ohttp-relay-prod.fastly-edge.com:443') -join ' '
$SSH = @('-n', '-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3', '-o', "HostKeyAlias=$($C.ten)", '-i', "`"$($C.khoa)`"")
$NGHE = "127.0.0.1:$($C.cong)"
# PowerShell không phân biệt chữ hoa chữ thường trong tên biến, nên các lệnh dưới đây không được trùng tên với biến trong vòng lặp.
# Phiên cũ mất đột ngột thì trên máy chủ nó còn giữ cổng thêm một lúc. Số tiến trình và lúc mở của nó (tính từ khi máy chủ khởi động, nên chỉnh đồng hồ cũng không đổi) ghi trong tệp pid, đúng cả hai thì mới dừng, để không dừng nhầm phiên khác.
$hoiGio = "cut -d' ' -f22 /proc"; $lenhDon = "read p t < '$($C.pid)' && [ x`$t != x ] && [ x`$($hoiGio/`$p/stat) = x`$t ] && { kill `$p; sleep 1; kill -9 `$p; }; rm -f '$($C.pid)'"
$lenhGiu = "echo `$PPID `$($hoiGio/`$PPID/stat) > '$($C.pid)'; while kill -0 `$PPID; do sleep 20; done"
# ssh không tự thoát khi tệp này bị dừng ngang, nên dọn đường hầm cũ của chính nó trước khi mở cái mới
function DonOng { Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('PermitRemoteOpen') -and $_.CommandLine.Contains($NGHE) } | ForEach-Object { Ghi "dung duong ham cu $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }
$ong = $null; $lai = [datetime]::MinValue; $nghi = 3; $luc = Get-Date
Ghi 'bat dau'
try {
  while ($true) {
    $gio = Get-Date
    if (Test-Path "$G\dung") { Ghi 'duoc bao dung'; break }
    if ($ong -and $ong.HasExited) {
      $loi = (Get-Content "$nk\ong.log" -Tail 1 -ErrorAction SilentlyContinue); Ghi "duong ham dut, ma $($ong.ExitCode) $loi"; $nghi = if (($gio - $luc).TotalMinutes -gt 2) { 3 } else { [math]::Min($nghi * 2, 60) }; $lai = $gio.AddSeconds($nghi); $ong = $null
    }
    if (-not $ong -and $gio -ge $lai) {
      DonOng
      try {
        $don = Start-Process ssh.exe -ArgumentList ($SSH + @($C.may, "`"$lenhDon`"")) -NoNewWindow -PassThru -RedirectStandardError "$nk\ong.log"; $null = $don.Handle
        if (-not $don.WaitForExit(25000)) { Stop-Process -Id $don.Id -Force -ErrorAction SilentlyContinue }
        $ong = Start-Process ssh.exe -ArgumentList ($SSH + @('-o', 'ExitOnForwardFailure=yes', '-o', "`"PermitRemoteOpen=$DEN`"", '-R', $NGHE, $C.may, "`"$lenhGiu`"")) -NoNewWindow -PassThru -RedirectStandardError "$nk\ong.log"; $null = $ong.Handle; $luc = Get-Date; Ghi "mo duong ham $($ong.Id)"
      } catch { Ghi "khong mo duoc ssh: $($_.Exception.Message)"; $lai = (Get-Date).AddSeconds(60) }
    }
    Start-Sleep -Seconds 2
  }
} finally {
  if ($ong -and -not $ong.HasExited) { Stop-Process -Id $ong.Id -Force -ErrorAction SilentlyContinue }
  Ghi 'da dung'; $khoa.ReleaseMutex()
}
