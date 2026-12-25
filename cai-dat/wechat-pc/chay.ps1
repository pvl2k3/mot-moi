# Giữ phần nối WeChat (wx.exe) và đường hầm SSH về máy chủ luôn chạy. Tác vụ "Mot moi - noi WeChat" gọi tệp này lúc đăng nhập Windows và cứ 5 phút một lần; đang chạy rồi thì lần gọi sau tự thoát.
# wx.exe chỉ nghe ở 127.0.0.1. Máy chủ tới được nó qua một ổ cắm trong thư mục dữ liệu của app, chỉ tài khoản của app mở được.
$ErrorActionPreference = 'Continue'
$G = Split-Path -Parent $MyInvocation.MyCommand.Path
$C = Get-Content -LiteralPath "$G\cau-hinh.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$khoa = New-Object Threading.Mutex($false, 'Local\mot-moi-wechat')
try { if (-not $khoa.WaitOne(0)) { exit 0 } } catch [Threading.AbandonedMutexException] { }
$nk = "$G\nhat-ky"; New-Item -ItemType Directory -Force $nk | Out-Null
function Ghi([string]$s) {
  $f = "$nk\chay.log"; if ((Test-Path $f) -and (Get-Item $f).Length -gt 1MB) { Move-Item -Force $f "$f.cu" }
  Add-Content -LiteralPath $f -Encoding UTF8 -Value ("{0:dd/MM HH:mm:ss} {1}" -f (Get-Date), $s)
}
function DonLog([string]$f) { if ((Test-Path $f) -and (Get-Item $f).Length -gt 0) { Move-Item -Force $f "$f.cu" -ErrorAction SilentlyContinue } }
function Khoe { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://127.0.0.1:$($C.cong)/health"; return $r.StatusCode -eq 200 } catch { return $false } }
if ($C.ffmpeg) { $env:PATH = "$($C.ffmpeg);$env:PATH" }
$wxExe = "$G\wx.exe"
$SSH = @('-n', '-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3', '-o', "HostKeyAlias=$($C.ten)", '-i', "`"$($C.khoa)`"")
# ssh không tự thoát khi tệp này bị dừng ngang, nên dọn đường hầm cũ của chính nó trước khi mở cái mới
function DonOng { Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains("$($C.ocam):127.0.0.1:") } | ForEach-Object { Ghi "dung duong ham cu $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }
$wx = $null; $ong = $null; $wxLai = [datetime]::MinValue; $ongLai = [datetime]::MinValue; $wxNghi = 5; $ongNghi = 5; $hong = 0; $wxLuc = Get-Date; $ongLuc = Get-Date; $soat = [datetime]::MinValue
Ghi 'bat dau'
try {
  while ($true) {
    $gio = Get-Date
    # Bản cài vừa ghi tệp này để xin dừng êm trước khi thay wx.exe
    if (Test-Path "$G\dung") { Ghi 'duoc bao dung'; break }
    if ($wx -and $wx.HasExited) { Ghi "wx.exe da thoat, ma $($wx.ExitCode)"; $wxNghi = if (($gio - $wxLuc).TotalMinutes -gt 5) { 5 } else { [math]::Min($wxNghi * 2, 300) }; $wxLai = $gio.AddSeconds($wxNghi); $wx = $null }
    if (-not $wx -and $gio -ge $wxLai) {
      Get-CimInstance Win32_Process -Filter "Name='wx.exe'" | Where-Object { $_.ExecutablePath -eq $wxExe } | ForEach-Object { Ghi "dung wx.exe cu $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      DonLog "$nk\wx.log"; DonLog "$nk\wx-loi.log"
      try { $wx = Start-Process $wxExe -ArgumentList @('serve', '--exit-with-parent', '--server-config', "`"$G\config.toml`"") -NoNewWindow -PassThru -RedirectStandardOutput "$nk\wx.log" -RedirectStandardError "$nk\wx-loi.log"; $null = $wx.Handle; $wxLuc = $gio; $hong = 0; Ghi "mo wx.exe $($wx.Id)" } catch { Ghi "khong mo duoc wx.exe: $($_.Exception.Message)"; $wxLai = $gio.AddSeconds(60) }
    }
    if ($ong -and $ong.HasExited) {
      $loi = (Get-Content "$nk\ong.log" -Tail 1 -ErrorAction SilentlyContinue); Ghi "duong ham dut, ma $($ong.ExitCode) $loi"; $ongNghi = if (($gio - $ongLuc).TotalMinutes -gt 2) { 3 } else { [math]::Min($ongNghi * 2, 60) }; $ongLai = $gio.AddSeconds($ongNghi); $ong = $null
    }
    if (-not $ong -and $gio -ge $ongLai) {
      # Lần nối trước mất đột ngột thì ổ cắm cũ còn nằm lại, phải dọn trước mới mở lại được
      DonOng
      try {
        $don = Start-Process ssh.exe -ArgumentList ($SSH + @($C.may, "`"rm -f '$($C.ocam)'`"")) -NoNewWindow -PassThru -RedirectStandardError "$nk\ong.log"; $null = $don.Handle
        if (-not $don.WaitForExit(25000)) { Stop-Process -Id $don.Id -Force -ErrorAction SilentlyContinue }
        $ong = Start-Process ssh.exe -ArgumentList ($SSH + @('-N', '-o', 'ExitOnForwardFailure=yes', '-R', "$($C.ocam):127.0.0.1:$($C.cong)", $C.may)) -NoNewWindow -PassThru -RedirectStandardError "$nk\ong.log"; $null = $ong.Handle; $ongLuc = Get-Date; Ghi "mo duong ham $($ong.Id)"
      } catch { Ghi "khong mo duoc ssh: $($_.Exception.Message)"; $ongLai = (Get-Date).AddSeconds(60) }
    }
    if ($wx -and $gio -ge $soat -and ($gio - $wxLuc).TotalSeconds -gt 30) {
      $soat = $gio.AddSeconds(30); if (Khoe) { $hong = 0 } else { $hong++; if ($hong -ge 4) { Ghi 'wx.exe khong tra loi 2 phut, mo lai'; Stop-Process -Id $wx.Id -Force -ErrorAction SilentlyContinue; $hong = 0 } }
    }
    Start-Sleep -Seconds 2
  }
} finally {
  foreach ($p in @($ong, $wx)) { if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
  Ghi 'da dung'; $khoa.ReleaseMutex()
}
