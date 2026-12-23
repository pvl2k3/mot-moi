#!/bin/bash
# Cai hoac cap nhat app tren may chu Linux (co systemd), chay bang tai khoan thuong, KHONG dung sudo.
#   bash cai-dat/cai.sh            cai tu chinh thu muc ma nguon nay (vua git clone hoac git pull)
#   bash cai-dat/cai.sh goi.tgz    cai tu goi .tgz
# Ma nam o ~/mot-moi (ban truoc giu o ~/mot-moi.cu), du lieu nam rieng o ~/mot-moi-data nen cai lai khong mat gi.
# Dung bot zalo-tg o cho khac ~/zalo-tg thi dat MM_BOT=/duong/dan truoc lenh. Khong dung toi thu muc cua bot.
set -euo pipefail
GOI=${1:-}; D=$HOME/mot-moi; NGUON=$(cd "$(dirname "$0")/.." && pwd); BOT=${MM_BOT-$HOME/zalo-tg}
[ "$(id -u)" != 0 ] || { echo "Dung chay bang root. Tao mot tai khoan thuong roi chay lai bang tai khoan do."; exit 1; }
NODE=$(command -v node) || { echo "May chua co Node.js. Can ban 22.16 tro len: https://nodejs.org/en/download"; exit 1; }
"$NODE" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>23||(a===23&&b>=8)||(a===22&&b>=16)?0:1)' || { echo "Node.js dang la $("$NODE" -v), can ban 22.16 tro len (ban 23 thi tu 23.8)."; exit 1; }
if [ -z "$GOI" ] && [ "$NGUON" = "$D" ]; then echo "Ma nguon dang nam dung cho cai ($D). Chuyen no sang thu muc khac, vi du ~/nguon-mot-moi, roi chay lai."; exit 1; fi
T=$(mktemp -d "$HOME/.mot-moi-XXXX"); trap 'rm -rf "$T"' EXIT
if [ -n "$GOI" ]; then tar -xzf "$GOI" -C "$T"; else tar -C "$NGUON" --exclude=./node_modules --exclude=./.git --exclude=./data -cf - . | tar -xf - -C "$T"; fi
cd "$T" && npm ci --omit=dev --ignore-scripts --no-fund --no-audit
mkdir -p -m 700 "$HOME/mot-moi-data"; mkdir -p "$HOME/.config/systemd/user"
[ -d "$D" ] && { rm -rf "$D.cu"; mv "$D" "$D.cu"; }
mv "$T" "$D"; trap - EXIT; chmod 700 "$D"; cd "$D"
[ -d "$BOT" ] || BOT=
sed -e "s#^ExecStart=/usr/local/bin/node#ExecStart=$NODE#" -e "s#MM_BOT=%h/zalo-tg#MM_BOT=$BOT#" "$D/cai-dat/mot-moi.service" > "$HOME/.config/systemd/user/mot-moi.service"
export XDG_RUNTIME_DIR=/run/user/$(id -u)
# Khong co dong nay thi app tat khi ban thoat khoi may chu
[ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null)" = yes ] || loginctl enable-linger "$USER" 2>/dev/null || echo "CHU Y: chua giu duoc app chay khi thoat may chu. Chay mot lan: sudo loginctl enable-linger $USER"
systemctl --user daemon-reload; systemctl --user enable mot-moi; systemctl --user restart mot-moi; sleep 3
systemctl --user --no-pager status mot-moi | head -12
echo; echo "Xong. App chi nghe o http://127.0.0.1:8787 tren may chu nay. Cach mo tu may tinh cua ban: xem README.md"
