/* Trang cho phép Claude nối vào kho tin, mở từ claude.ai hoặc Claude Code (OAuth 2.1). Đứng riêng, không dùng phiên đăng nhập của app: lần nào cũng phải nhập mật khẩu.
   Máy chủ xét lại hết mọi thứ trong địa chỉ, trang này chỉ chuyển nguyên các ô đó đi. */
const G = document.getElementById('gate'), y = Object.fromEntries(new URLSearchParams(location.search)), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const goi = async (k, b) => { const r = await fetch(`/api/noi/${k}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).catch(() => { throw new Error('Không nối được máy chủ. Kiểm tra mạng rồi thử lại.'); }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.loi || 'Máy chủ gặp lỗi, thử lại.'); return j; };
const bao = m => { G.innerHTML = `<div class="cua"><h1>Chưa nối được</h1><p>${esc(m)}</p></div>`; }, di = u => { if (/^(https:\/\/claude\.(ai|com)\/|http:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/])/.test(u)) location.replace(u); else bao('Nơi nhận không hợp lệ.'); };
try {
  const x = await goi('xem', { y }); if (x.ve) di(x.ve); else {
    G.innerHTML = `<div class="cua"><h1>Cho ${esc(x.ten)} đọc kho tin?</h1><p>Lời xin này gửi mã về <b>${esc(x.noi)}</b>. Chỉ bấm Cho phép khi chính bạn vừa bấm Connect bên đó.</p><ul class="ds"><li>Được tìm và đọc tin nhắn, thư, tệp trong những nguồn bạn đã chọn ở Cài đặt.</li><li>Không gửi, không sửa, không xoá được gì.</li><li>Muốn cắt thì vào Cài đặt, mục Cho Claude đọc kho tin, bấm Gỡ.</li></ul><form class="gap8"><label class="f">Mật khẩu của app<input type="password" name="mk" required autocomplete="current-password"></label><p class="warn" role="alert" hidden></p><div class="row wrap"><button class="b p">Cho phép</button><button type="button" class="b" id="khong">Không cho</button></div></form></div>`;
    const f = G.querySelector('form'), w = f.querySelector('.warn'), nut = f.querySelector('button.p'); f.mk.focus(); document.getElementById('khong').addEventListener('click', () => di(x.khong));
    f.addEventListener('submit', async e => {
      e.preventDefault(); w.hidden = true; nut.disabled = true; try {
        const r = await goi('cho', { y, mk: f.mk.value, ma: f.ma?.value || undefined }); if (r.ve) return di(r.ve);
        if (r.ma && !f.ma) { const l = document.createElement('label'); l.className = 'f'; l.innerHTML = 'Mã đăng nhập 2 lớp<input name="ma" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required><small class="dim">Mã 6 số trong app xác thực trên điện thoại, hoặc một mã dự phòng 10 số.</small>'; w.before(l); l.querySelector('input').focus(); }
      } catch (x2) { w.textContent = x2.message; w.hidden = false; } finally { nut.disabled = false; }
    });
  }
} catch (e) { bao(e.message); }
