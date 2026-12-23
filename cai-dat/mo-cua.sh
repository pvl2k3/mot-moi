#!/bin/bash
# Mo hoac dong cua ra internet cho app Mot moi. May chu Ubuntu hoac Debian, chay bang root:
#   sudo bash cai-dat/mo-cua.sh ten-da-dat      (hoac bam dup "Mo app ra internet.bat" tren Windows)
#   mo-cua.sh ten-da-dat      mo cua o dia chi https://ten-da-dat.duckdns.org
#   mo-cua.sh ten-da-dat tai-khoan    khi app cai duoi tai khoan khac tai khoan dang go lenh
#   mo-cua.sh dong            dong cua, app lai chi mo duoc qua duong ham SSH
# Chi them Caddy (nhan https roi chuyen vao app), cong 80 va 443, va mot lenh chinh gio. Khong dung toi bot zalo-tg.
set -euo pipefail
CF=/etc/caddy/Caddyfile; G=/etc/cron.hourly/mot-moi-chinh-gio
FPR=65760C51EDEA2017CEA2CA15155B6D79CA56EA34; KR=/usr/share/keyrings/caddy-stable-archive-keyring.gpg
loi() { echo; echo "CHUA XONG: $*"; exit 1; }
trap 'loi "dung o dong $LINENO, chua chay tiep."' ERR
[ "$(id -u)" = 0 ] || loi "phai chay bang root (them sudo o dau lenh)"
# Tai khoan da cai app: go kem lenh, hoac nguoi goi sudo, hoac tai khoan duy nhat co thu muc mot-moi-data
U=${2:-}; [ -n "$U" ] || { [ -n "${SUDO_USER:-}" ] && [ -d "$(getent passwd "$SUDO_USER" | cut -d: -f6)/mot-moi-data" ] && U=$SUDO_USER; } || true
if [ -z "$U" ]; then L=$(ls -d /home/*/mot-moi-data 2>/dev/null || true); [ "$(printf '%s' "$L" | grep -c .)" = 1 ] && U=$(stat -c %U "$L") || loi "khong biet app cai duoi tai khoan nao. Go them ten tai khoan o cuoi lenh."; fi
D=$(getent passwd "$U" | cut -d: -f6)/mot-moi-data
[ -d "$D" ] || loi "khong thay du lieu app o $D"

T=$(printf %s "${1:-}" | tr 'A-Z' 'a-z' | tr -d ' ' | sed -E 's#^https?://##; s#/.*$##; s#\.duckdns\.org$##')
if [ "$T" = dong ]; then
  rm -f "$D/mien.txt" "$G"; systemctl disable --now caddy 2>/dev/null || true
  if command -v ufw >/dev/null; then ufw delete allow 80/tcp || true; ufw delete allow 443/tcp || true; fi
  echo "DA DONG CUA. App chi con mo duoc qua duong ham SSH."; exit 0
fi
[[ $T =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || loi "ten '$T' khong hop le, chi dung chu khong dau, so va dau gach ngang"
T=$T.duckdns.org

echo "1/5 Kiem tra $T da tro ve VPS nay chua"
IP=$(ip -4 -o addr show scope global | awk '{split($4,a,"/"); print a[1]; exit}')
# May chu nam sau NAT (AWS, Oracle...) chi thay dia chi noi bo, phai hoi dia chi that tu ngoai
[[ $IP =~ ^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.) ]] && IP=$(curl -4 -s -m 15 https://one.one.one.one/cdn-cgi/trace | sed -n 's/^ip=//p')
[ -n "$IP" ] || loi "khong biet dia chi IP cong khai cua may chu nay"
A=$(curl -s -m 15 "https://dns.google/resolve?name=$T&type=A" | grep -oE '"data": ?"[0-9.]+"' | grep -oE '[0-9]+(\.[0-9]+){3}' | tail -1 || true)
[ "$A" = "$IP" ] || loi "$T dang tro ve '${A:-khong dau ca}', phai la $IP. Vao duckdns.org sua o current ip thanh $IP, bam update ip, doi 1 phut roi chay lai."
if ss -ltnpH '( sport = :80 or sport = :443 )' | grep -v '"caddy"' | grep -q .; then loi "cong 80 hoac 443 dang co chuong trinh khac dung"; fi
if [ -f "$CF" ] && ! grep -q 'mot-moi' "$CF" && systemctl is-active -q caddy && ! grep -q 'usr/share/caddy' "$CF"; then loi "Caddy tren may nay dang phuc vu viec khac"; fi

echo "2/5 Cai Caddy tu kho chinh thuc"
export DEBIAN_FRONTEND=noninteractive
if ! command -v caddy >/dev/null; then
  K=$(mktemp); curl -1sLf -m 30 https://dl.cloudsmith.io/public/caddy/stable/gpg.key -o "$K"
  gpg --show-keys --with-colons "$K" 2>/dev/null | grep -q "^fpr:*$FPR:" || loi "chu ky cua kho Caddy khong khop, khong cai"
  gpg --dearmor --yes -o "$KR" "$K"; chmod 644 "$KR"; rm -f "$K"
  echo "deb [signed-by=$KR] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" > /etc/apt/sources.list.d/caddy-stable.list
  chmod 644 /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq; apt-get install -y -qq caddy >/dev/null
fi
# De may tu cap nhat ban va cho Caddy nhu cac goi khac
echo 'Unattended-Upgrade::Origins-Pattern { "site=dl.cloudsmith.io"; };' > /etc/apt/apt.conf.d/52-mot-moi-caddy
caddy version

echo "3/5 Chinh dong ho VPS (co noi chan cong chinh gio, dong ho lech thi ma 2 lop va https bi loi)"
cat > "$G" <<'E'
#!/bin/sh
# Moi gio lay gio that qua https, lech tu 3 giay tro len thi chinh lai
d=$(curl -sI -m 10 https://www.google.com/generate_204 | tr -d '\r' | sed -n 's/^[Dd]ate: //p'); [ -n "$d" ] || exit 0
x=$(( $(date -d "$d" +%s) - $(date +%s) )); a=${x#-}
if [ "$a" -ge 3 ] && [ "$a" -le 7200 ]; then date -s "$d" >/dev/null && logger -t mot-moi "chinh dong ho $x giay"; fi
E
chmod 755 "$G"; "$G"; date '+    gio VPS: %H:%M:%S %d/%m/%Y'

echo "4/5 Mo cong 80, 443 va bat https"
# Co san cau hinh khong phai cua app thi giu lai mot ban
if [ -f "$CF" ] && ! grep -q "mot-moi" "$CF"; then cp -p "$CF" "$CF.truoc-mot-moi"; echo "    Cau hinh Caddy cu giu o $CF.truoc-mot-moi"; fi
cat > "$CF" <<E
# mot-moi: file nay do mo-cua.sh ghi, chay lai se ghi de
{
	admin off
	servers {
		protocols h1 h2
		timeouts {
			read_header 10s
			idle 5m
		}
	}
}
$T {
	@nen not path /api/nghe /api/hoi
	encode @nen zstd gzip
	header -Server
	reverse_proxy 127.0.0.1:8787
}
E
caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1 || loi "cau hinh Caddy sai"
if command -v ufw >/dev/null; then ufw allow 80/tcp comment mot-moi >/dev/null; ufw allow 443/tcp comment mot-moi >/dev/null; else echo "    May nay khong co ufw. Neu dung tuong lua khac thi tu mo cong 80 va 443."; fi
printf '%s\n' "$T" > "$D/mien.txt"; chown "$U": "$D/mien.txt"; chmod 600 "$D/mien.txt"
systemctl enable -q caddy; systemctl restart caddy

echo "5/5 Doi chung chi https, thuong duoi 1 phut"
for _ in $(seq 1 45); do
  if curl -s -m 5 --resolve "$T:443:127.0.0.1" "https://$T/api/vao" 2>/dev/null | grep -q '"co"'; then
    echo; echo "DA MO CUA: https://$T"; echo "Chua bat ma dang nhap 2 lop trong Cai dat cua app thi tu ngoai chua ai vao duoc."; exit 0
  fi; sleep 2
done
journalctl -u caddy --since '-3 min' --no-pager -o cat | grep -i '"error"' | tail -3 | cut -c1-400 || true
loi "chua lay duoc chung chi https. Caddy van tu thu lai. Hay kiem tra cong 80 va 443 da mo o trang quan ly cua nha cung cap may chu chua."
