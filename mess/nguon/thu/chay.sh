#!/bin/sh
# Chạy các bài thử song song, in gọn. thu/chay.sh [mẫu tên...]
cd "$(dirname "$0")/.." || exit 1
L=${NHATKY:-$(mktemp -d)}; mkdir -p "$L"
i=0
grep -h "^test('" thu/*.test.mjs | sed "s/^test('\([^']*\)'.*/\1/" | while read -r t; do echo "$t"; done > "$L"/ten
while read -r t; do i=$((i+1)); f=$(grep -lF "test('$t'" thu/*.test.mjs)
  ( CAU=./cau-gia THAT=./cau-that timeout 50 node --test --test-reporter=spec --test-name-pattern="^$(printf %s "$t" | sed 's/[][().*+?^$]/\\&/g')\$" "$f" > "$L"/$i.log 2>&1; echo $? > "$L"/$i.ma ) &
done < "$L"/ten
wait
for f in $(ls "$L"/*.log | sort -V); do if [ "$(cat "${f%.log}.ma")" = 0 ]; then grep "✔" "$f" | head -1; else echo "HỎNG:"; sed -n '1,/^ℹ tests/p' "$f" | cut -c1-900; sed -n '/failing tests/,$p' "$f" | grep -v 'at async\|node:internal' | cut -c1-600 | head -30; fi; done
# Dò kẹt: nhiều cuộc mới tới cùng lúc trong khi máy nghẽn (lỗi gặp ngày 24/12/2026)
for i in 1 2 3 4 5 6 7 8; do (timeout 25 node thu/ket.mjs > "$L"/ket$i 2>&1) & done; wait
echo "dò kẹt 8 bản một lúc: $(grep -hc '^ĐƯỢC' "$L"/ket[1-8] | paste -sd+ | bc)/8 qua"
