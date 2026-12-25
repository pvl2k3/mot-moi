# Gỡ đường cho Messenger đi ra mạng từ máy này. App vẫn nhớ là phải đi qua máy này nên Messenger sẽ dừng, không tự quay về đi từ máy chủ. Muốn quay về đi thẳng từ máy chủ thì thêm -DiThang (Facebook dễ đăng xuất hơn).
param([switch]$DiThang)
$G = Split-Path -Parent $MyInvocation.MyCommand.Path; $TV = 'Mot moi - noi Messenger'
# Chạy từ thư mục nguồn thì cấu hình nằm ở thư mục đã cài
if (-not (Test-Path -LiteralPath "$G\cau-hinh.json")) { $G = "$env:USERPROFILE\mot-moi-messenger" }; if (-not (Test-Path -LiteralPath "$G\cau-hinh.json")) { throw 'Không thấy cau-hinh.json nên chưa gỡ gì. Máy này chưa cài phần này, hoặc đã gỡ rồi.' }
$C = Get-Content -LiteralPath "$G\cau-hinh.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if (Get-ScheduledTask -TaskName $TV -ErrorAction SilentlyContinue) { Disable-ScheduledTask -TaskName $TV | Out-Null; Set-Content "$G\dung" ''; for ($n = 0; $n -lt 40 -and (Get-ScheduledTask -TaskName $TV).State -eq 'Running'; $n++) { Start-Sleep 1 }; Unregister-ScheduledTask -TaskName $TV -Confirm:$false }
Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('PermitRemoteOpen') -and $_.CommandLine.Contains("127.0.0.1:$($C.cong)") } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$lenh = "rm -f '$($C.pid)'"; if ($DiThang) { $lenh += "; echo '{\`"cong\`":0}' > '$($C.duLieu)/mess-pc.moi' && mv -f '$($C.duLieu)/mess-pc.moi' '$($C.duLieu)/mess-pc.json'" }
& ssh.exe -n -T -o BatchMode=yes -o ConnectTimeout=15 -o "HostKeyAlias=$($C.ten)" -i $C.khoa $C.may $lenh
if ($LASTEXITCODE) { throw 'Đã dừng trên máy này nhưng chưa báo được cho máy chủ. Xem lại mạng rồi chạy lại đúng lệnh vừa rồi.' }
Remove-Item "$G\dung", "$G\chay.ps1" -Force -ErrorAction SilentlyContinue; if ($DiThang) { Remove-Item "$G\cau-hinh.json" -Force } # còn cấu hình thì sau này mới chạy lại với -DiThang được
if ($DiThang) { 'Đã gỡ. Messenger quay về đi thẳng từ máy chủ.' } else { 'Đã gỡ. Messenger dừng cho tới khi cài lại phần này trên một máy, hoặc chạy lại với -DiThang.' }
