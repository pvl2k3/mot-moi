#!/bin/bash
# Cai hoac cap nhat app tren may chu Linux (co systemd), chay bang tai khoan thuong, KHONG dung sudo.
#   bash cai-dat/cai.sh            cai tu chinh thu muc ma nguon nay (vua git clone hoac git pull)
#   bash cai-dat/cai.sh goi.tgz    cai tu goi .tgz
# Ma nam o ~/mot-moi (ban truoc giu o ~/mot-moi.cu), du lieu nam rieng o ~/mot-moi-data nen cai lai khong mat gi.
# Ban lay tu kho cong khai (co chu ky ban.json.sig) thi dat luon lich tu cap nhat: cai-dat/cap-nhat.sh. Khong muon: MM_CAPNHAT=0 truoc lenh.
# Dung bot zalo-tg o cho khac ~/zalo-tg thi dat MM_BOT=/duong/dan truoc lenh. Khong dung toi thu muc cua bot.
set -euo pipefail
GOI=${1:-}; D=$HOME/mot-moi; NGUON=$(cd "$(dirname "$0")/.." && pwd); BOT=${MM_BOT-$HOME/zalo-tg}
[ "$(id -u)" != 0 ] || { echo "Dung chay bang root. Tao mot tai khoan thuong roi chay lai bang tai khoan do."; exit 1; }
NODE=$(command -v node) || { echo "May chua co Node.js. Can ban 22.16 tro len: https://nodejs.org/en/download"; exit 1; }
"$NODE" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>23||(a===23&&b>=8)||(a===22&&b>=16)?0:1)' || { echo "Node.js dang la $("$NODE" -v), can ban 22.16 tro len (ban 23 thi tu 23.8)."; exit 1; }
if [ -z "$GOI" ] && [ "$NGUON" = "$D" ]; then echo "Ma nguon dang nam dung cho cai ($D). Chuyen no sang thu muc khac, vi du ~/nguon-mot-moi, roi chay lai."; exit 1; fi
# Lich tu cap nhat dang chay thi doi no xong, hai ben khong cung doi thu muc
TT=$HOME/.config/mot-moi; if [ -d "$TT" ] && command -v flock >/dev/null; then exec 9>"$TT/khoa"; flock -w 1800 9 || { echo "May dang tu cap nhat. Doi it phut roi chay lai."; exit 1; }; fi
T=$(mktemp -d "$HOME/.mot-moi-XXXX"); trap 'rm -rf "$T"' EXIT
if [ -n "$GOI" ]; then tar -xzf "$GOI" -C "$T"; else tar -C "$NGUON" --exclude=./node_modules --exclude=./.git --exclude=./data -cf - . | tar -xf - -C "$T"; fi
# May da tu len ban moi hon ma nguon nay thi khong cai lui: du lieu da theo ban moi
so() { sed -nE 's/.*"so": *([0-9]{10}).*/\1/p' "$1/ban.json" 2>/dev/null | head -1; }
A=$(so "$D" || true); B=$(so "$T" || true)
if [ -n "$B" ] && [ "${A:-0}" -gt "$B" ] && [ "${MM_LUI:-}" != 1 ]; then echo "App dang chay ban moi hon ($A) ma nguon nay ($B). Vao thu muc ma nguon go: git pull, roi chay lai."; exit 1; fi
cd "$T" && npm ci --omit=dev --ignore-scripts --no-fund --no-audit
chmod 755 mess/cau-mess* 2>/dev/null || true
mkdir -p -m 700 "$HOME/mot-moi-data"; mkdir -p "$HOME/.config/systemd/user"
[ -d "$D" ] && { rm -rf "$D.cu"; mv "$D" "$D.cu"; }
mv "$T" "$D"; trap - EXIT; chmod 700 "$D"; cd "$D"
[ -d "$BOT" ] || BOT=
sed -e "s#^ExecStart=/usr/local/bin/node#ExecStart=$NODE#" -e "s#MM_BOT=%h/zalo-tg#MM_BOT=$BOT#" "$D/cai-dat/mot-moi.service" > "$HOME/.config/systemd/user/mot-moi.service"
# May it RAM thi van cho day bot bo nho ra dia: app cham vai giay con hon bi dung ngang
[ "$(awk '/^MemTotal/{print $2}' /proc/meminfo)" -ge 3500000 ] || sed -i "/^MemorySwapMax=/d;/^# Khong day bo nho cua app ra dia/d" "$HOME/.config/systemd/user/mot-moi.service"
export XDG_RUNTIME_DIR=/run/user/$(id -u)
# Khong co dong nay thi app tat khi ban thoat khoi may chu
[ "$(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null)" = yes ] || loginctl enable-linger "$(id -un)" 2>/dev/null || echo "CHU Y: chua giu duoc app chay khi thoat may chu. Chay mot lan: sudo loginctl enable-linger $(id -un)"
systemctl --user daemon-reload; systemctl --user enable mot-moi; systemctl --user restart mot-moi; sleep 3
systemctl --user --no-pager status mot-moi | head -12 || true
# Vua cai lui thi dung de dem nay may tu len lai dung ban vua bo. Co ban khac moi hon thi van len.
if [ "${MM_LUI:-}" = 1 ] && [ -d "$TT" ] && [ "${A:-0}" -gt "${B:-0}" ]; then echo "$A" > "$TT/ban-hong"; echo "Da lui ve ban cu. Ban vua bo ($A) se khong tu cai lai."; fi
# Lan truoc da bat tu cap nhat ma lan nay khong muon nua thi go han, khong thi ma ban tu sua se bi thay
if [ "${MM_CAPNHAT:-1}" = 0 ] && [ -f "$TT/cap-nhat.conf" ]; then exec 9>&-; bash "$TT/cap-nhat.sh" go || echo "CHU Y: chua tat duoc tu cap nhat, chay lai sau: bash $TT/cap-nhat.sh go"; fi
if [ -f "$D/ban.json.sig" ] && [ "${MM_CAPNHAT:-1}" != 0 ] && [ ! -e "$HOME/.config/mot-moi/khong-tu-cap-nhat" ]; then
  bien() { systemctl --user show -p Environment --value mot-moi | tr ' ' '\n' | sed -n "s/^$1=//p" | tail -1; }
  if KIEU=nguoi APP=$D DL=$(bien MM_DATA) NODE=$NODE DV=mot-moi CONG=$(bien MM_PORT) bash "$D/cai-dat/cap-nhat.sh" bat; then
    [ -z "${TT:-}" ] || exec 9>&-
    systemctl --user start --no-block mot-moi-capnhat.service; echo; echo "Da bat tu cap nhat: moi gio xem co ban moi, co thi tu cai luc 2 toi 5 gio sang. Tat trong app: Cai dat, muc Phien ban."
  else echo "CHU Y: chua bat duoc tu cap nhat. App van chay binh thuong, muon len ban moi thi tu cap nhat theo README.md."; fi
fi
echo; echo "Xong. App chi nghe o http://127.0.0.1:8787 tren may chu nay. Cach mo tu may tinh cua ban: xem README.md"
