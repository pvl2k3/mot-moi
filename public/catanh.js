/* Chọn một tấm ảnh rồi cắt vuông trước khi đặt làm ảnh đại diện, ảnh nhóm. Bấm nhầm tệp thì còn bỏ được, ảnh dọc thì tự chọn phần muốn giữ.
   Nằm trong một bảng riêng, nổi trên bảng đang mở (đang lập nhóm chẳng hạn) nên bảng dưới không mất gì. */
import { H, ic, lam, toast } from './chung.js';
import { bamTep } from './banmoi.js';

const K = document.createElement('dialog'), RA = 1080, TO = 8; K.id = 'cat'; K.setAttribute('aria-labelledby', 'cath'); document.body.append(K); const $k = s => K.querySelector(s);
/** Tấm đang cắt. b: ảnh, z: phóng (1 là vừa khít khung), x, y: tâm khung trên ảnh, tính bằng điểm ảnh thật */
let A = null;
const kep = (v, a, b) => Math.max(a, Math.min(b, v)), canhA = () => Math.min(A.b.width, A.b.height) / A.z;
const ve = () => { if (!A) return; const c = $k('canvas'), s = canhA(), t = c.width; A.x = kep(A.x, s / 2, A.b.width - s / 2); A.y = kep(A.y, s / 2, A.b.height - s / 2); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, t, t); g.drawImage(A.b, A.x - s / 2, A.y - s / 2, s, s, 0, 0, t, t); const r = $k('input[type=range]'); if (Number(r.value) !== A.z) r.value = A.z; };
const phong = (z, px = .5, py = .5) => { const s = canhA(), gx = A.x + (px - .5) * s, gy = A.y + (py - .5) * s; A.z = kep(z, 1, TO); const m = canhA(); A.x = gx - (px - .5) * m; A.y = gy - (py - .5) * m; ve(); };
const xong = () => { A?.b.close?.(); A = null; if (K.open) K.close(); };
export const lopCat = [() => (K.open ? 1 : 0), () => xong()];
const mo = (tieu, b, luu) => {
  A = { b, z: 1, x: b.width / 2, y: b.height / 2, luu }; K.innerHTML = `<div><div class="row"><h2 id="cath" class="grow"></h2><button type="button" class="b q" data-k="thoi" aria-label="Đóng">${ic('x')}</button></div><div class="catk"><canvas width="640" height="640" tabindex="0" aria-label="Kéo để chọn phần ảnh, mũi tên để dời, dấu cộng trừ để phóng"></canvas><i aria-hidden="true"></i></div><label class="row catz">${ic('tru')}<input type="range" min="1" max="${TO}" step="0.01" value="1" class="grow" aria-label="Phóng ảnh">${ic('cong')}</label><p class="sm dim">Kéo ảnh để chọn phần muốn giữ. Zalo cắt ảnh đại diện thành hình tròn, đúng như vòng sáng.</p><p class="warn" role="alert" hidden></p><div class="row"><button type="button" class="b p" data-k="luu">Dùng ảnh này</button><button type="button" class="b" data-k="xoay">${ic('xoay')}Xoay</button><button type="button" class="b" data-k="thoi">Thôi</button></div></div>`; $k('h2').textContent = tieu; K.showModal(); H.khop?.(); ve(); $k('canvas').focus({ preventScroll: true });
};
/** Chọn tệp, cắt, đưa lên máy chủ rồi gọi cb với tệp vừa lên (có id). */
export const catAnh = (tieu, cb) => {
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.addEventListener('change', lam(async () => {
    const t = f.files[0]; if (!t) return; const b = await createImageBitmap(t).catch(() => { throw new Error('Trình duyệt này không đọc được ảnh vừa chọn. Thử ảnh JPG hoặc PNG.'); }); if (Math.min(b.width, b.height) < 80) throw new Error('Ảnh nhỏ quá, chọn ảnh mỗi cạnh từ 80 điểm trở lên.');
    mo(tieu, b, async () => { const s = canhA(), n = Math.round(Math.min(RA, Math.max(320, s))), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high'; g.drawImage(A.b, A.x - s / 2, A.y - s / 2, s, s, 0, 0, n, n); const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)), r = await fetch('/api/tailen?ten=anh.jpg', { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: blob }), j = await r.json(); if (!r.ok) throw new Error(j.loi || 'Không tải ảnh lên được'); await cb(j); });
  })); bamTep(f);
};
K.addEventListener('click', async e => {
  const b = e.target.closest('[data-k]'), k = b?.dataset.k || (e.target === K ? 'thoi' : ''); if (!k || !A) return; if (k === 'thoi') return xong();
  if (k === 'xoay') { const c = document.createElement('canvas'), { b: o } = A; c.width = o.height; c.height = o.width; const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(o, 0, 0); const m = await createImageBitmap(c); if (!A) return m.close?.(); o.close?.(); Object.assign(A, { b: m, z: A.z, x: o.height - A.y, y: A.x }); return ve(); }
  if (k === 'luu') { const w = $k('.warn'); w.hidden = true; for (const x of K.querySelectorAll('button')) x.disabled = true; b.textContent = 'Đang lưu'; try { await A.luu(); xong(); } catch (x) { if (!A) return toast(x.message); w.textContent = x.message; w.hidden = false; b.textContent = 'Dùng ảnh này'; for (const x of K.querySelectorAll('button')) x.disabled = false; } }
});
K.addEventListener('close', () => { A?.b.close?.(); A = null; H.khop?.(); }); K.addEventListener('input', e => { if (A && e.target.type === 'range') phong(Number(e.target.value)); });
/* Kéo bằng chuột hay một ngón, hai ngón thì phóng */
const T = new Map(); const doc = e => { const r = $k('canvas').getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
K.addEventListener('pointerdown', e => { if (!A || e.target !== $k('canvas')) return; e.target.setPointerCapture(e.pointerId); T.set(e.pointerId, doc(e)); });
K.addEventListener('pointermove', e => { const cu = T.get(e.pointerId); if (!A || !cu) return; const m = doc(e), s = canhA(), kia = [...T].find(([k]) => k !== e.pointerId)?.[1]; T.set(e.pointerId, m); if (kia) { const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) || .01; phong(A.z * d(m, kia) / d(cu, kia), (m[0] + kia[0]) / 2, (m[1] + kia[1]) / 2); } A.x -= (m[0] - cu[0]) * s / (kia ? 2 : 1); A.y -= (m[1] - cu[1]) * s / (kia ? 2 : 1); ve(); });
for (const k of ['pointerup', 'pointercancel']) K.addEventListener(k, e => T.delete(e.pointerId));
K.addEventListener('wheel', e => { if (!A || e.target !== $k('canvas')) return; e.preventDefault(); phong(A.z * Math.exp(-e.deltaY / 500), ...doc(e)); }, { passive: false });
K.addEventListener('keydown', e => { if (!A || e.target !== $k('canvas')) return; const s = canhA() / 40, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (d) { e.preventDefault(); A.x += d[0]; A.y += d[1]; ve(); } else if (['+', '='].includes(e.key)) phong(A.z * 1.1); else if (e.key === '-') phong(A.z / 1.1); });
