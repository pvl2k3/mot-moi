#!/bin/bash
# Tự cập nhật app Một mối từ kho công khai trên GitHub. Mỗi giờ hỏi một lần, có bản mới thì cài lúc 2 đến 5 giờ sáng (giờ Việt Nam).
#   cap-nhat.sh bat            bật tự cập nhật. Bộ cài gọi, cho biết app nằm đâu bằng biến KIEU APP DL NODE DV CONG TK, ghi vào cap-nhat.conf
#   cap-nhat.sh ngay           có bản mới thì cài liền, không đợi tới đêm
#   cap-nhat.sh goi <tệp tgz>  cài từ gói có sẵn trong máy (bộ cài gọi), cũng phải đúng chữ ký
#   cap-nhat.sh go             bỏ tự cập nhật, app vẫn chạy bản đang có
#   cap-nhat.sh chay, cuu, canh   máy tự gọi: chạy mỗi giờ, xử nốt lần cập nhật bị ngắt giữa chừng, và canh tập lệnh mới
# KIEU=goc: chạy bằng root, app là dịch vụ hệ thống chạy bằng tài khoản riêng TK. KIEU=nguoi: tất cả chạy bằng một tài khoản thường (systemctl --user).
# Chỉ cài bản có chữ ký đúng khoá ghi dưới đây và mọi tệp khớp mã. Bản mới không chạy được thì tự quay về bản cũ.
# Trong thư mục dữ liệu của app: cap-nhat.json là kết quả lần gần nhất, app đọc để hiện. App tạo cap-nhat.ngay để cài liền, cap-nhat.tat để không tự cài,
# cap-nhat.doi (chạm lại mỗi phút) khi đang gọi hay đang gửi, lúc đó máy đợi.
set -Eeuo pipefail
KHOA=MCowBQYDK2VwAyEAiNA/8oBeF/L4o7yAmXvaiynrqTBSJoJzZhwIuh/+1Sc=
if [ "$(id -u)" = 0 ]; then TT=/opt/mot-moi; else TT=${HOME:?}/.config/mot-moi; export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}; fi
CONF=$TT/cap-nhat.conf; DOI=$TT/dang-doi; T=; MOI=; export KHOA

JS='
const fs=require("fs"),c=require("crypto"),P=require("path"),[lenh,...a]=process.argv.slice(1),hong=m=>{console.error(m);process.exit(3)};
/* Đọc ban.json đã kiểm chữ ký trong thư mục d */
function doc(d){
  const b=fs.readFileSync(d+"/ban.json"),k=c.createPublicKey({key:Buffer.from(process.env.KHOA,"base64"),format:"der",type:"spki"});
  if(!c.verify(null,b,k,Buffer.from(fs.readFileSync(d+"/ban.json.sig","utf8").trim(),"base64")))hong("chu ky khong dung");
  const j=JSON.parse(b);
  if(!Number.isSafeInteger(j.so)||j.so<2026010100||j.so>2099999999||!/^[0-9a-z.]{1,16}$/i.test(j.ban)||!/^\d+\.\d+\.\d+$/.test(j.node)||!j.tep||typeof j.tep!=="object")hong("ban.json thieu hoac sai");
  return j}
const so=v=>v.replace(/^v/,"").split(".").map(Number),nho=(x,y)=>{x=so(x);y=so(y);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]<y[i];return false};
if(lenh==="tin"){const j=doc(a[0]),can=a[1]==="goc"&&/^\d+\.\d+\.\d+$/.test(j.nodeGoc)?j.nodeGoc:j.node,h=(j.nodeSha||{})[process.arch];console.log(j.so,j.ban,can,nho(process.version,can)?"cu":"du",/^[0-9a-f]{64}$/.test(h)?h:"-")}
else if(lenh==="tep"){
  const d=a[0],tep=new Map(Object.entries(doc(d).tep));for(const t of ["server.mjs","package.json","package-lock.json"])if(!tep.has(t))hong("thieu "+t);
  const di=r=>{for(const e of fs.readdirSync(P.join(d,r),{withFileTypes:true})){const t=r?r+"/"+e.name:e.name,f=P.join(d,t);
    if(e.isDirectory()){di(t);if(!fs.readdirSync(f).length)fs.rmdirSync(f)}
    else if(!e.isFile())hong("tep la: "+t);
    else if(t==="ban.json"||t==="ban.json.sig")continue;
    else if(!tep.has(t))fs.unlinkSync(f);
    else{if(c.createHash("sha256").update(fs.readFileSync(f)).digest("hex")!==tep.get(t))hong("tep khong khop: "+t);tep.delete(t)}}};
  di("");if(tep.size)hong("thieu tep: "+[...tep.keys()].slice(0,3).join(", "))}
else if(lenh==="ghi"){const [so,ban,kq,loi,moi]=a,o={ban,so:Number(so)||0,luc:Date.now(),kq,loi};if(moi)try{const m=JSON.parse(moi);if(m.so>o.so)o.moi=m}catch{};console.log(JSON.stringify(o))}
else if(lenh==="moi"){const j=doc(a[0]);console.log(JSON.stringify({ban:j.ban,so:j.so,ghi:String(j.ghi||"").slice(0,1000)}))}
'
js() { "$NODE" --no-warnings -e "$JS" -- "$@"; }
# Lệnh đụng vào thư mục của app luôn chạy bằng tài khoản của app, kể cả khi tập lệnh này chạy bằng root.
# setsid: để lệnh đó không gõ lén được vào cửa sổ đang chạy tập lệnh này bằng root.
nguoi() {
  local p; p=$(dirname "${NM:-$NODE}")
  if [ $KIEU = goc ]; then setsid -w runuser -u "$TK" -- env -C "$NHA" HOME="$NHA" USER="$TK" LOGNAME="$TK" APP="$APP" DL="$DL" PATH="$p:/usr/local/bin:/usr/bin:/bin" "$@" 9>&-; else env -C "$HOME" APP="$APP" DL="$DL" PATH="$p:$PATH" "$@" 9>&-; fi
}
sc() { if [ $KIEU = goc ]; then systemctl "$@"; else systemctl --user "$@"; fi; }
khoa() { (umask 077; : >> "$TT/khoa"); chmod 600 "$TT/khoa"; exec 9>>"$TT/khoa"; flock -w 1800 9 || { echo "Có lần cài khác đang chạy"; exit 1; }; }
# Bản đang chạy, "số tên". Kiểu gốc thì root tự nhớ, không tin tệp mà app sửa được.
dang() {
  local b s n; if [ $KIEU = goc ] && [ -s "$TT/ban-dang" ]; then head -1 "$TT/ban-dang"; return 0; fi
  b=$(nguoi timeout 5 head -c 3000000 "$APP/ban.json" 2>/dev/null | tr -d '\0' || true); s=$(sed -nE 's/.*"so": *([0-9]{10})[,} ].*/\1/p' <<<"$b" | head -1); n=$(sed -nE 's/.*"ban": *"([0-9a-zA-Z.]{1,16})".*/\1/p' <<<"$b" | head -1); echo "${s:-0} ${n:-}"
}
ghi_dang() { printf '%s\n' "$1" > "$TT/.ban-dang"; mv -f "$TT/.ban-dang" "$TT/ban-dang"; }
bao() { local d; d=$(dang); js ghi "${d%% *}" "${d#* }" "$1" "${2:-}" "$MOI" | nguoi timeout 20 sh -c 'umask 077; t=$(mktemp "$DL/.cap-nhat-XXXXXX") && cat > "$t" && mv -fT "$t" "$DL/cap-nhat.json"' || true; }
don() { [ -z "$T" ] || rm -rf "${T:?}"; [ -e "$DOI" ] || rm -rf "${TT:?}/node.moi"; nguoi sh -c 'rm -rf "${APP%/*}"/.mot-moi-cn-*' || true; }
loi() { trap - ERR; echo "Chưa cập nhật được: $*"; bao loi "$*"; exit 1; }

song() { local r; r=$(curl -s -m 5 "http://127.0.0.1:$CONG/api/vao" 2>/dev/null | head -c 4096 | tr -d '\0' || true); [[ $r == *'"co"'* ]]; }
# Máy đang tắt thì dừng ngay, để nguyên dấu dở dang, mở máy lên sẽ xử nốt
may_tat() { [ "$(sc is-system-running 2>/dev/null || true)" != stopping ] || { echo "Máy đang tắt, lần sau làm tiếp"; exit 0; }; }
giay() { local u; read -r u _ < /proc/uptime; echo "${u%.*}"; } # số giây từ lúc mở máy: đồng hồ có bị chỉnh giữa chừng cũng không sao
# Bật app rồi đợi. 0: trả lời, và 30 giây sau vẫn là tiến trình đó. 1: app cứ tự tắt. 2: 5 phút chưa trả lời, có khi chỉ vì máy yếu.
bat_app() {
  local het=$(($(giay) + 300)) p; sc reset-failed "$DV" 2>/dev/null || true; sc start "$DV" || true
  while :; do
    if song; then p=$(sc show -p MainPID --value "$DV"); sleep 30; if [ "$(sc show -p MainPID --value "$DV")" = "$p" ] && song; then return 0; fi; fi
    may_tat; case $(sc show -p ActiveState --value "$DV") in failed|inactive) return 1;; esac
    [ "$(sc show -p NRestarts --value "$DV")" -lt 4 ] || return 1; [ "$(giay)" -lt $het ] || return 2; sleep 2
  done
}
co_cu() { nguoi test -d "$APP.cu"; }
ghi_doi() { echo "$1" >> "$DOI"; sync; }
# Trả dữ liệu về lúc trước khi cập nhật. Chỉ đổi tên tệp, thư mục hong đã tạo sẵn, nên ổ đĩa đầy vẫn làm được. Bị ngắt ở đâu thì gọi lại cũng đúng.
# Còn sót một tệp của kho mới thì dừng (trả về 3), vì đặt kho cũ vào cạnh nó là hỏng cả hai.
tra_dl() {
  echo "Trả dữ liệu về lúc trước khi cập nhật"; sc stop "$DV" || true; grep -q '^tra$' "$DOI" || ghi_doi tra
  nguoi sh -c 'set -e; cd "$DL"; [ -s truoc-cap-nhat/motmoi.db ] || exit 0; mkdir -p hong
    for f in motmoi.db motmoi.db-wal motmoi.db-shm; do if [ -e $f ]; then if [ -e hong/$f ]; then mv -f $f hong/$f.sau; else mv $f hong/$f; fi; fi; done
    mv truoc-cap-nhat/motmoi.db motmoi.db' || { echo "Chưa trả được dữ liệu, giờ sau thử lại"; return 3; }; sync
}
node_cu() { [ -d "$TT/node.cu" ] || return 0; rm -rf "${TT:?}/node.bo"; [ ! -d "$TT/node" ] || mv "$TT/node" "$TT/node.bo"; mv "$TT/node.cu" "$TT/node"; rm -rf "${TT:?}/node.bo"; }
# App đã là bản cũ thì ghi lại cho đúng là bản cũ
dang_cu() { local c; c=$(sed -nE 's/^cu ([0-9]+ [0-9a-zA-Z.]*)$/\1/p' "$DOI" | head -1); [ $KIEU != goc ] || [ -z "$c" ] || ghi_dang "$c"; }
# Quay về bản cũ. Chỉ trả dữ liệu khi bản cũ thật sự không chạy nổi với dữ liệu mà bản mới đã đụng vào. 3: chưa trả được dữ liệu, app đang tắt.
ve_cu() {
  local r=0; sc stop "$DV" || true; rm -f "${TT:?}/cap-nhat.moi"
  nguoi sh -c 'if [ -d "$APP.cu" ]; then rm -rf "${APP:?}.hong"; [ ! -d "$APP" ] || mv "$APP" "$APP.hong"; mv "$APP.cu" "$APP"; fi'
  node_cu; dang_cu; sync
  bat_app || r=$?; if [ $r = 1 ] && grep -q '^chep$' "$DOI"; then tra_dl || return 3; r=0; bat_app || r=$?; fi; return $r
}
# Bản mới đã chạy vững. Tập lệnh đang chạy đây đã tự cài trọn một bản nên không cần giữ tập lệnh trước nó nữa.
chot() {
  ghi_dang "$1"; rm -f "${TT:?}/cap-nhat.cu" "${TT:?}/dem-loi"; rm -rf "${TT:?}/ban-hong" "${TT:?}/cho-tu" "${TT:?}/node.cu"; nguoi rm -rf "${APP:?}.hong"; thay_tap_lenh; rm -f "${DOI:?}"; sync
}
# Tập lệnh cập nhật cũng lên bản mới, lấy từ gói đã kiểm chữ ký. Chưa thay được thì giờ sau thử lại.
thay_tap_lenh() { [ -f "$TT/cap-nhat.moi" ] || return 0; if bash -n "$TT/cap-nhat.moi" && bash "$TT/cap-nhat.moi" bat 9>&-; then rm -f "${TT:?}/cap-nhat.moi"; else echo "Chưa thay được tập lệnh cập nhật, giờ sau thử lại"; fi; }
# Tập lệnh mới thay vào mà hỏng thì chính nó không tự cứu được, nên tập lệnh cũ (cap-nhat.cu) đứng ngoài đếm, systemd gọi sau mỗi lượt.
# luot là lời khai của lượt vừa chạy: "tot" thì đếm lại từ đầu, số thì cộng vào, không khai gì (chết, treo, lỗi) thì cộng 1. Đủ 72, tức 3 ngày hoặc 3 lần cài không xong, thì tập lệnh cũ trở lại.
canh() {
  local n d; n=$(head -c 9 "$TT/luot" 2>/dev/null || true); d=$(head -c 9 "$TT/dem-loi" 2>/dev/null || true); rm -f "${TT:?}/luot"; [[ $d =~ ^[0-9]{1,3}$ ]] || d=0
  case $n in tot) d=0;; 0|24) d=$((d + n));; *) d=$((d + 1));; esac; echo $d > "$TT/dem-loi"; [ $d -ge 72 ] || return 0
  echo "Tập lệnh cập nhật mới không làm được việc, trả lại tập lệnh cũ"; mv -f "$TT/cap-nhat.cu" "$TT/cap-nhat.sh"; rm -f "${TT:?}/dem-loi"
}
luot() { echo "$1" > "$TT/luot"; }
O_DAY="ổ đĩa đầy hoặc hỏng nên chưa trả được dữ liệu, app đang tắt. Dọn bớt ổ đĩa, giờ sau máy tự làm tiếp"
# Lần trước bị ngắt giữa chừng: mất điện, tắt máy, hết bộ nhớ, hay lỗi sau khi đã tắt app
do_dang() {
  local r=0 d; [ -e "$DOI" ] || return 0; echo "Lần cập nhật trước bị ngắt giữa chừng, đang xử nốt"; d=$(head -1 "$DOI" | tr -d '\0'); [[ $d =~ ^20[0-9]{8}\ [0-9a-zA-Z.]+$ ]] || d=
  if ! co_cu; then node_cu; dang_cu; fi # app đang là bản cũ: chưa kịp đổi, hoặc đã trả về mà chưa kịp trả Node.js
  if grep -q '^tra$' "$DOI"; then tra_dl && bat_app || r=$?
  elif co_cu && { ! nguoi test -d "$APP" || [ -d "$TT/node.moi" ]; }; then ve_cu || r=$? # đứt đúng lúc đang đổi thư mục: bản mới chưa chạy lần nào nên không coi là hỏng
  else
    bat_app || r=$?
    if [ $r = 0 ] && co_cu; then chot "${d:-$(rm -f "${TT:?}/ban-dang"; dang)}"; bao xong; return 0; fi
    if [ $r != 0 ] && { co_cu || grep -q '^chep$' "$DOI"; }; then if [ -n "$d" ] && co_cu; then printf '%s\n' "${d%% *}" > "$TT/ban-hong"; fi; r=0; ve_cu || r=$?; fi
  fi
  [ $r != 3 ] || loi "Bản mới không chạy được, mà $O_DAY"
  rm -rf "${DOI:?}" "${TT:?}/cap-nhat.moi" "${TT:?}/node.moi" "${TT:?}/node.bo"
  if [ $r = 0 ]; then echo "App đang chạy bản cũ"; else echo "App chưa trả lời"; fi
  bao_ngat $r
}
# Đang ghi "dang-cai" mà không còn ai cài nữa thì sửa lại cho đúng
bao_ngat() { if nguoi timeout 5 head -c 4000 "$DL/cap-nhat.json" 2>/dev/null | grep -q '"kq":"dang-cai"'; then bao loi "Lần cập nhật trước bị ngắt giữa chừng, app $([ $1 = 0 ] && echo "đang chạy bản cũ" || echo "chưa lên lại")"; fi; }

bat() {
  [ ! -e "$TT/khong-tu-cap-nhat" ] || { echo "Máy này đặt không tự cập nhật (có tệp $TT/khong-tu-cap-nhat), bỏ qua"; exit 0; }
  if [ -n "${KIEU:-}" ]; then
    [ -d "$APP" ] && [ -d "$DL" ] && [ -x "$NODE" ] || { echo "Sai chỗ của app: $APP, $DL, $NODE"; exit 1; }
    command -v curl >/dev/null && command -v flock >/dev/null || { echo "Máy thiếu curl hoặc flock nên chưa bật được tự cập nhật"; exit 1; }
    mkdir -p "$TT"; { for v in KIEU APP DL NODE DV CONG TK TIN TAI; do [ -z "${!v:-}" ] || printf '%s=%q\n' $v "${!v}"; done; } > "$CONF"
  fi
  doc_conf; local U W=default.target me d; if [ $KIEU = goc ]; then U=/etc/systemd/system W=multi-user.target; [ -s "$TT/ban-dang" ] || { d=$(dang); ghi_dang "$d"; }; else U=$HOME/.config/systemd/user; mkdir -p "$U"; fi
  # Giữ lại tập lệnh cũ, xem "canh". Đang có cap-nhat.cu tức là tập lệnh hiện tại chưa tự cài xong bản nào, thì vẫn giữ cái cũ hơn.
  me=$(readlink -f "$0"); if ! cmp -s "$me" "$TT/cap-nhat.sh"; then
    if [ -f "$TT/cap-nhat.sh" ] && [ ! -f "$TT/cap-nhat.cu" ]; then cp "$TT/cap-nhat.sh" "$TT/.cap-nhat.cu"; mv -f "$TT/.cap-nhat.cu" "$TT/cap-nhat.cu"; fi; rm -f "${TT:?}/dem-loi"
    install -m 755 "$me" "$TT/.cap-nhat.sh"; mv -f "$TT/.cap-nhat.sh" "$TT/cap-nhat.sh"
  fi
  printf '[Unit]\nDescription=Mot moi: xem va cai ban moi\n[Service]\nType=oneshot\nNice=10\nTimeoutStartSec=2h\nTimeoutStopSec=30min\nMemoryMax=80%%\nExecStart=/bin/bash "%s/cap-nhat.sh" chay\nExecStopPost=-/bin/sh -c \x27[ ! -f "%s/cap-nhat.cu" ] || exec /bin/bash "%s/cap-nhat.cu" canh\x27\nExecStopPost=/bin/bash "%s/cap-nhat.sh" cuu\n' "$TT" "$TT" "$TT" "$TT" > "$U/$DV-capnhat.service"
  printf '[Unit]\nDescription=Mot moi: moi gio xem co ban moi khong\n[Timer]\nOnCalendar=hourly\nRandomizedDelaySec=40min\n[Install]\nWantedBy=timers.target\n' > "$U/$DV-capnhat.timer"
  printf '[Unit]\nDescription=Mot moi: nut Cap nhat ngay trong app\n[Path]\nPathExists=%s/cap-nhat.ngay\n[Install]\nWantedBy=%s\n' "$DL" $W > "$U/$DV-capnhat.path"
  printf '[Unit]\nDescription=Mot moi: may tat giua luc cap nhat thi xu not\nAfter=%s.service\n[Service]\nType=oneshot\nTimeoutStartSec=30min\nExecStart=/bin/bash "%s/cap-nhat.sh" cuu\n[Install]\nWantedBy=%s\n' "$DV" "$TT" $W > "$U/$DV-capnhat-cuu.service"
  sc daemon-reload; sc enable -q "$DV-capnhat.timer" "$DV-capnhat.path" "$DV-capnhat-cuu.service"; sc start "$DV-capnhat.timer" "$DV-capnhat.path"
}
doc_conf() {
  [ -f "$CONF" ] || { echo "Chưa bật tự cập nhật trên máy này"; exit 1; }; . "$CONF"
  DV=${DV:-mot-moi}; CONG=${CONG:-8787}; TK=${TK:-}; NM=; : "${APP:?}" "${DL:?}" "${NODE:?}"
  TIN=${TIN:-https://raw.githubusercontent.com/pvl2k3/mot-moi/main}; TAI=${TAI:-https://codeload.github.com/pvl2k3/mot-moi/tar.gz/refs/heads/main}
  # Chủ máy có thể đã đổi cổng hay chỗ chứa dữ liệu trong dịch vụ của app sau khi bật tự cập nhật
  local e c d; e=$(sc show -p Environment --value "$DV" 2>/dev/null | tr ' ' '\n' || true)
  c=$(sed -nE 's/^MM_PORT=([0-9]+)$/\1/p' <<<"$e" | tail -1); CONG=${c:-$CONG}; d=$(sed -nE 's/^MM_DATA=(\/.+)$/\1/p' <<<"$e" | tail -1); if [ -n "$d" ] && [ -d "$d" ]; then DL=$d; fi
  if [ "$KIEU" = goc ]; then NHA=$(getent passwd "$TK" | cut -d: -f6); [ -n "$NHA" ]; fi
}
lay() { curl -fsSL --retry 3 --retry-delay 5 -m "$1" --max-filesize "$2" -o "$3" "$4"; }
# Xem danh sách trước rồi mới bung: chỉ nhận tệp và thư mục thường, tên không trỏ ra ngoài, không quá 700 MB
bung() {
  gzip -dc "$1" 2>/dev/null | head -c 900000000 | LC_ALL=C tar --numeric-owner -tvf - > "$T/ds" 2>/dev/null || return 1
  awk '{k=substr($1,1,1); if(k!="-"&&k!="d")exit 1; s+=$3; n++; t=$0; sub(/^[^ ]+ +[^ ]+ +[0-9]+ +[^ ]+ +[^ ]+ /,"",t); if(t~/^\//||t~/\/\//||t~/(^|\/)\.\.(\/|$)/)exit 1} END{if(s>700000000||n>20000||n<3)exit 1}' "$T/ds" || return 1
  tar -xzf "$1" -C "$2" --strip-components=1 --no-same-owner --no-same-permissions 2>/dev/null
}
# App đang gọi hay đang gửi thì đợi. Đã phải đợi từ 3 ngày trước mà vẫn bận thì thôi nể.
dang_goi() { [ -n "$(find "$DL/cap-nhat.doi" -maxdepth 0 -mmin -2 2>/dev/null)" ]; }
dang_ban() { dang_goi && [ -z "$(find "$TT/cho-tu" -mmin +4320 2>/dev/null)" ]; }
nho_ban() { [ -e "$TT/cho-tu" ] || : > "$TT/cho-tu"; }
doi_ranh() { local i; dang_ban || return 0; echo "App đang gọi hoặc đang gửi, đợi"; bao doi; for i in $(seq 1 80); do sleep 15; dang_ban || return 0; done; return 1; }

chay() {
  local NGAY= GOI= cu so ban node du sha i gio db n m r=0
  doc_conf; khoa; doc_conf; trap don EXIT; trap 'loi "Tập lệnh cập nhật dừng ở dòng $LINENO"' ERR
  rm -f "${TT:?}/luot"; if [ -e "$DL/cap-nhat.ngay" ]; then NGAY=1; nguoi rm -rf "${DL:?}/cap-nhat.ngay" || { echo "Không xoá được cap-nhat.ngay, tạm tắt nút bấm trong app"; sc stop "$DV-capnhat.path" || true; }; fi
  do_dang; thay_tap_lenh; rm -rf "${TT:?}"/.tai-*; cu=$(dang); cu=${cu%% *}; T=$(mktemp -d "$TT/.tai-XXXXXX"); mkdir "$T/tin" "$T/goi"
  if [ -f "$TT/goi-cho.tgz" ]; then GOI=1; mv "$TT/goi-cho.tgz" "$T/goi.tgz"
  else
    # Hỏi có bản mới không. Vừa phát hành thì vài phút đầu GitHub có thể đưa hai tệp lệch bản nhau, đợi rồi hỏi lại.
    for i in 1 2; do
      if ! lay 60 3000000 "$T/tin/ban.json" "$TIN/ban.json" || ! lay 60 10000 "$T/tin/ban.json.sig" "$TIN/ban.json.sig"; then echo "Chưa hỏi được GitHub"; bao khong-hoi-duoc "Chưa hỏi được GitHub, giờ sau hỏi lại"; exit 0; fi
      if js tin "$T/tin" $KIEU > "$T/dong" 2>"$T/loi"; then break; fi
      if [ $i = 2 ]; then loi "Thông tin bản mới không đúng chữ ký nên không cài ($(head -c 200 "$T/loi"))"; fi; sleep "${DOI_LECH:-360}"
    done
    read -r so ban node du sha < "$T/dong"; MOI=$(js moi "$T/tin")
    if [ "$so" -le "$cu" ]; then echo "Đang là bản mới nhất"; rm -f "${TT:?}/cho-tu"; bao moi-nhat; luot tot; exit 0; fi
    luot 0; echo "Có bản mới: $ban"
    if [ -z "$NGAY" ]; then
      if [ -e "$DL/cap-nhat.tat" ]; then rm -f "${TT:?}/cho-tu"; bao cho; exit 0; fi
      if [ "$(cat "$TT/ban-hong" 2>/dev/null || true)" = "$so" ]; then bao hong "Bản $ban đã thử và không chạy được trên máy này, đợi bản sau"; exit 0; fi
      if [ "$(sc show -p ActiveState --value "$DV")" = inactive ]; then echo "App đang được tắt, không đụng vào"; bao cho "App đang được tắt trên máy chủ nên chưa cài"; exit 0; fi
      gio=$(TZ=Asia/Ho_Chi_Minh date +%-H); if [ "$gio" -lt 2 ] || [ "$gio" -gt 4 ]; then bao cho; exit 0; fi
      if dang_ban; then nho_ban; bao cho; exit 0; fi; dang_goi || rm -f "${TT:?}/cho-tu"
    fi
  fi
  luot 24; bao dang-cai

  # Tải, kiểm chữ ký và mã từng tệp. Chỗ này chỉ tài khoản đang chạy tập lệnh ghi được, app không chen vào được.
  db=0; [ ! -f "$DL/motmoi.db" ] || db=$(du -m "$DL/motmoi.db" | cut -f1); [ "$(df --output=avail -BM "$DL" | tail -1 | tr -dc 0-9)" -gt $((db + 2500)) ] || loi "Ổ đĩa sắp đầy, chưa đủ chỗ để cập nhật"
  [ -n "$GOI" ] || lay 1800 500000000 "$T/goi.tgz" "$TAI" || loi "Tải bản $ban chưa xong, lần sau tải lại"
  bung "$T/goi.tgz" "$T/goi" || loi "Gói bản mới bị hỏng hoặc có tệp lạ nên không cài"; rm -f "${T:?}/goi.tgz"
  js tin "$T/goi" $KIEU > "$T/dong" 2>"$T/loi" && js tep "$T/goi" 2>"$T/loi" || loi "Gói bản mới không đúng bản gốc nên không cài ($(head -c 200 "$T/loi"))"
  read -r so ban node du sha < "$T/dong"; MOI=$(js moi "$T/goi")
  if [ "$so" -lt "$cu" ] || { [ "$so" = "$cu" ] && [ -z "$GOI" ]; }; then echo "Đang là bản mới nhất"; bao moi-nhat; luot tot; exit 0; fi
  if [ "$du" = cu ]; then
    [ $KIEU = goc ] && [ "$NODE" = "$TT/node/bin/node" ] && [ "$sha" != - ] || loi "Bản $ban cần Node.js $node trở lên"
    case $(uname -m) in aarch64) m=arm64;; *) m=x64;; esac; lay 900 100000000 "$T/node.tar.xz" "https://nodejs.org/dist/v$node/node-v$node-linux-$m.tar.xz" || loi "Tải Node.js $node chưa xong, lần sau tải lại"
    echo "$sha  $T/node.tar.xz" | sha256sum -c --quiet - || loi "Tệp Node.js tải về không đúng bản gốc"
    rm -rf "${TT:?}/node.moi"; mkdir "$TT/node.moi"; tar -xJf "$T/node.tar.xz" -C "$TT/node.moi" --strip-components=1 --no-same-owner; "$TT/node.moi/bin/node" -v >/dev/null || loi "Node.js $node không chạy trên máy này"; NM=$TT/node.moi/bin/node
  fi

  # Dựng bản mới cạnh bản đang chạy, app vẫn chạy bình thường
  m=$(uname -m); m=${m/aarch64/arm64}; m=${m/x86_64/amd64}; n=$(nguoi mktemp -d "${APP%/*}/.mot-moi-cn-XXXXXX")
  tar -C "$T/goi" -cf - . | nguoi tar -xf - -C "$n" --no-same-owner; nguoi chmod -R u=rwX,go= "$n"
  nguoi sh -c 'cd "$1"/mess 2>/dev/null || exit 0; [ ! -f "cau-mess-$2" ] || mv -f "cau-mess-$2" cau-mess; rm -f ./cau-mess-*; [ ! -f cau-mess ] || chmod 700 cau-mess' _ "$n" "$m"
  nguoi timeout 2400 env -C "$n" npm ci --omit=dev --ignore-scripts --no-fund --no-audit --loglevel=error > "$T/npm" 2>&1 || { tail -15 "$T/npm"; loi "Tải thư viện của bản $ban chưa xong, lần sau tải lại"; }
  nguoi node --check "$n/server.mjs" || loi "Bản $ban bị lỗi, không cài"
  [ -n "$GOI" ] || doi_ranh || { nho_ban; luot 0; bao cho "App bận suốt 20 phút, để lần sau"; exit 0; }

  # Từ đây tới lúc chốt, bị ngắt ở đâu thì "cuu" dựa vào tệp dang-doi mà xử nốt. Tệp đó: dòng 1 là bản mới, dòng 2 là bản cũ, rồi tới các bước đã qua.
  echo "Đổi sang bản $ban"; nguoi rm -rf "${APP:?}.cu"; rm -f "${TT:?}/cap-nhat.moi"; sync; printf '%s\n' "$so $ban" "cu $(dang)" > "$DOI"; [ ! -f "$T/goi/cai-dat/cap-nhat.sh" ] || cp "$T/goi/cai-dat/cap-nhat.sh" "$TT/cap-nhat.moi"; sync
  sc stop "$DV" || true
  if [ -s "$DL/motmoi.db" ]; then
    nguoi node --no-warnings -e 'const{DatabaseSync:D}=require("node:sqlite");const d=new D(process.argv[1]);d.exec("PRAGMA wal_checkpoint(TRUNCATE)");d.close()' "$DL/motmoi.db" || true
    [ ! -s "$DL/motmoi.db-wal" ] || loi "Dữ liệu đang có chương trình khác dùng, chưa cập nhật được"
    nguoi sh -c 'cd "$DL" && mkdir -p truoc-cap-nhat && cp -p motmoi.db truoc-cap-nhat/.moi && sync && mv -f truoc-cap-nhat/.moi truoc-cap-nhat/motmoi.db && rm -rf hong && mkdir hong' || loi "Không chép được dữ liệu để phòng hờ nên chưa cập nhật"
    ghi_doi chep
  fi
  nguoi sh -c 'if [ -d "$APP" ]; then mv "$APP" "$APP.cu"; fi; mv "$1" "$APP"' _ "$n"
  if [ -n "$NM" ]; then mv "$TT/node" "$TT/node.cu"; mv "$TT/node.moi" "$TT/node"; NM=; fi; sync
  bat_app || r=$?
  if [ $r != 0 ]; then
    if [ $KIEU = goc ]; then journalctl -u "$DV" -n 15 --no-pager -o cat | cut -c1-300 || true; else journalctl --user -u "$DV" -n 15 --no-pager -o cat | cut -c1-300 || true; fi
    echo "$so" > "$TT/ban-hong"; r=0; ve_cu || r=$?; [ $r != 3 ] || loi "Bản $ban không chạy được, mà $O_DAY"
    rm -f "${DOI:?}"; if [ $r = 0 ]; then loi "Bản $ban không chạy được trên máy này, đã quay về bản cũ"; else loi "Bản $ban không chạy được, bản cũ chưa trả lời"; fi
  fi
  chot "$so $ban"; bao xong; luot tot; echo "Xong, app đang chạy bản $ban"
}
cuu() { doc_conf; may_tat; [ -e "$DOI" ] || compgen -G "$TT/.tai-*" >/dev/null || exit 0; khoa; if [ -e "$DOI" ]; then do_dang; else bao_ngat 0; fi; rm -rf "${TT:?}"/.tai-*; nguoi sh -c 'rm -rf "${APP%/*}"/.mot-moi-cn-*'; }
# Chạy qua systemd để đóng cửa sổ giữa chừng cũng không sao
qua_dich_vu() {
  local i; for i in 1 2 3; do sc start "$DV-capnhat.service" 2>/dev/null || true; [ -e "$TT/goi-cho.tgz" ] || [ -e "$DL/cap-nhat.ngay" ] || break; done
  nguoi head -c 4000 "$DL/cap-nhat.json" | sed -nE 's/^\{"ban":"([^"]*)".*"kq":"([^"]*)","loi":"([^"]*)".*/\2|\1|\3/p' | sed -E 's/^(xong|moi-nhat)\|([^|]*)\|.*/Xong. App đang chạy bản \2/; s/^[a-z-]+\|([^|]*)\|(.*)/Chưa lên được bản mới. App đang chạy bản \1. \2/'; nguoi head -c 4000 "$DL/cap-nhat.json" | grep -qE '"kq":"(xong|moi-nhat)"'
}
# Đợi lần đang chạy xong, xử nốt nếu dở dang, rồi tắt các đơn vị systemd và quên cấu hình. Các tệp còn lại nằm yên, không chạy gì nữa.
go() { doc_conf; echo "Đợi nếu máy đang cập nhật dở"; khoa; do_dang; sc disable -q --now "$DV-capnhat.timer" "$DV-capnhat.path" "$DV-capnhat-cuu.service" 2>/dev/null || true; nguoi rm -f "${DL:?}/cap-nhat.json"; rm -f "${CONF:?}"; echo "Đã bỏ tự cập nhật"; }

case ${1:-} in
bat) bat;;
chay) chay;;
cuu) cuu;;
canh) canh;;
ngay) doc_conf; nguoi touch "$DL/cap-nhat.ngay"; echo "Đang xem và cài bản mới, có khi mất vài phút"; qua_dich_vu;;
goi) doc_conf; install -m 600 "$2" "$TT/.goi-cho"; mv -f "$TT/.goi-cho" "$TT/goi-cho.tgz"; qua_dich_vu;;
go) go;;
*) sed -n '2,13p' "$0"; exit 2;;
esac
exit
