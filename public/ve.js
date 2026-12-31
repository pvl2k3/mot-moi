/* Vẽ lên ảnh trước khi gửi: cắt, bút, mũi tên, khung, chữ, làm mờ. Kèm chụp màn hình của máy tính. Ảnh gốc không bị đụng tới, xong thì trả về một ảnh mới. */
import { $, D, DD, H, dlg, esc, ic, toast } from './chung.js';
import { chuotPhai, menu } from './chuot.js';

/** Trình duyệt trên điện thoại không cho chụp màn hình từ trang web */
export const coChup = !!navigator.mediaDevices?.getDisplayMedia && !matchMedia('(pointer:coarse)').matches;
const MAU = { '#e02d1f': 'Đỏ', '#f27806': 'Cam', '#f7c600': 'Vàng', '#15a85f': 'Xanh lá', '#1f6fe0': 'Xanh dương', '#111111': 'Đen', '#ffffff': 'Trắng' }, DAY = [3, 6, 11], CHU = [20, 30, 46];
const CU = [['cat', 'cat', 'Cắt lấy một vùng'], ['but', 'but', 'Bút vẽ'], ['ten', 'muiten', 'Mũi tên'], ['vuong', 'khung', 'Khung chữ nhật'], ['tron', 'tron', 'Khoanh tròn'], ['chu', 'aa', 'Viết chữ'], ['mo', 'lammo', 'Làm mờ để che']];
const NHAC = { cat: 'Kéo để chọn vùng giữ lại.', but: 'Kéo để vẽ.', ten: 'Kéo từ đuôi tới đầu mũi tên.', vuong: 'Kéo để vẽ khung.', tron: 'Kéo để khoanh tròn.', chu: 'Bấm vào chỗ muốn viết chữ.', mo: 'Kéo qua phần muốn che.' };
/** Trình duyệt điện thoại không mở nổi ảnh quá lớn trong bảng vẽ nên ảnh trên 16 triệu điểm thì thu bớt */
const NHIEU = 16e6;
const nho = (k, d) => { try { return JSON.parse(localStorage['mm.ve'])[k] ?? d; } catch { return d; } };
let V = null;

const docAnh = async src => { if (typeof src !== 'string') return src; const i = new Image(); i.src = src; try { await i.decode(); } catch { throw new Error('Trình duyệt không mở được dạng ảnh này để vẽ.'); } return i; };
const bangMoi = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/* ---------- vẽ từng nét ---------- */
/** Chữ dài thì xuống dòng ở mép ảnh, giống trong ô đang gõ */
const dongChu = (c, chu, rong) => chu.split('\n').flatMap(d => { const ra = []; let s = ''; for (let t of d.split(/(?<= )/)) { if (s && c.measureText((s + t).trimEnd()).width > rong) { ra.push(s.trimEnd()); s = ''; } while (t.length > 1 && c.measureText(t.trimEnd()).width > rong) { let n = t.length - 1; while (n > 1 && c.measureText(t.slice(0, n)).width > rong) n--; ra.push(t.slice(0, n)); t = t.slice(n); } s += t; } return [...ra, s.trimEnd()]; });
const net = (c, o) => {
  const [[x, y]] = o.P, [u, v] = o.P.at(-1), l = Math.min(x, u), t = Math.min(y, v), w = Math.abs(u - x), h = Math.abs(v - y); Object.assign(c, { strokeStyle: o.mau, fillStyle: o.mau, lineWidth: o.w, lineCap: 'round', lineJoin: 'round' }); c.beginPath();
  if (o.k === 'but') { if (o.P.length === 1) { c.arc(x, y, o.w / 2, 0, 7); c.fill(); return; } c.moveTo(x, y); for (let i = 1; i < o.P.length - 1; i++) { const [a, b] = o.P[i], [d, e] = o.P[i + 1]; c.quadraticCurveTo(a, b, (a + d) / 2, (b + e) / 2); } c.lineTo(u, v); c.stroke(); }
  else if (o.k === 'ten') { const g = Math.atan2(v - y, u - x), d = Math.hypot(u - x, v - y), m = Math.min(d, o.w * 4.2), r = .46; c.moveTo(x, y); c.lineTo(u - Math.cos(g) * m * .8, v - Math.sin(g) * m * .8); c.stroke(); c.beginPath(); c.moveTo(u, v); for (const s of [1, -1]) c.lineTo(u - Math.cos(g + s * r) * m, v - Math.sin(g + s * r) * m); c.closePath(); c.fill(); }
  else if (o.k === 'vuong') { c.strokeRect(l, t, w, h); } else if (o.k === 'tron') { c.ellipse(l + w / 2, t + h / 2, w / 2, h / 2, 0, 0, 7); c.stroke(); }
  else if (o.k === 'chu') { c.font = `600 ${o.w}px "Be Vietnam Pro",system-ui,sans-serif`; c.textBaseline = 'top'; c.lineWidth = o.w * .18; c.strokeStyle = o.mau === '#ffffff' ? '#111111' : '#ffffff'; dongChu(c, o.chu, o.rong).forEach((s, i) => { c.strokeText(s, x, y + i * o.w * 1.3); c.fillText(s, x, y + i * o.w * 1.3); }); }
  else if (o.k === 'mo') { // lấy đúng hình đang có ở vùng đó, thu nhỏ rồi phóng lại thành ô vuông nên không đọc ngược ra được
    const k = c.canvas, m = c.getTransform(), X = Math.max(0, Math.floor(l + m.e)), Y = Math.max(0, Math.floor(t + m.f)), W = Math.min(k.width, Math.ceil(l + w + m.e)) - X, H = Math.min(k.height, Math.ceil(t + h + m.f)) - Y; if (W < 2 || H < 2) return; const o2 = Math.max(o.w * 2.4, Math.min(W, H) / 4), s = bangMoi(Math.ceil(W / o2), Math.ceil(H / o2)), g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; /* trung bình cả ô, không thì ra vài ô lạc màu */ g.drawImage(k, X, Y, W, H, 0, 0, s.width, s.height); c.save(); c.resetTransform(); c.imageSmoothingEnabled = false; c.drawImage(s, 0, 0, s.width, s.height, X, Y, W, H); c.restore();
  }
};
/** Vùng đang giữ: lần cắt sau cùng, không thì cả ảnh */
const vung = () => V.L.findLast(o => o.k === 'cat')?.R || [0, 0, V.anh.width, V.anh.height];
/** Dựng lại từ ảnh gốc và mọi nét đã có. Chỉ chạy khi thêm nét, lùi, tiến. */
const dungLai = () => { const [x, y, w, h] = vung(), n = V.nen = bangMoi(w, h), c = n.getContext('2d'); c.translate(-x, -y); c.drawImage(V.anh, 0, 0); for (const o of V.L) if (o.k !== 'cat') net(c, o); V.c.width = n.width; V.c.height = n.height; ve(); nutVe(); };
const ve = () => {
  const c = V.c.getContext('2d'), [x, y] = vung(); c.resetTransform(); c.drawImage(V.nen, 0, 0); if (!V.net) return; c.translate(-x, -y); if (V.net.k !== 'cat') return net(c, V.net);
  const [[a, b], [u, v]] = [V.net.P[0], V.net.P.at(-1)], l = Math.min(a, u), t = Math.min(b, v), w = Math.abs(u - a), h = Math.abs(v - b); c.resetTransform(); c.fillStyle = '#0009'; c.fillRect(0, 0, V.c.width, V.c.height); if (w >= 1 && h >= 1) c.drawImage(V.nen, l - x, t - y, w, h, l - x, t - y, w, h); c.strokeStyle = '#fff'; c.lineWidth = 2 * V.ti; c.strokeRect(l - x, t - y, w, h);
};
const them = o => { V.L.push(o); V.R = []; dungLai(); };

/* ---------- bảng vẽ ---------- */
const nutVe = () => { for (const b of D.querySelectorAll('[data-cu]')) b.setAttribute('aria-pressed', b.dataset.cu === V.cu); for (const b of D.querySelectorAll('[data-mau]')) b.setAttribute('aria-pressed', b.dataset.mau === V.mau); for (const b of D.querySelectorAll('[data-day]')) b.setAttribute('aria-pressed', Number(b.dataset.day) === V.day); $('[data-ve=lui]', D).disabled = !V.L.length; $('[data-ve=tien]', D).disabled = !V.R.length; $('#venhac').textContent = NHAC[V.cu]; localStorage['mm.ve'] = JSON.stringify({ cu: V.cu === 'cat' ? 'but' : V.cu, mau: V.mau, day: V.day }); };
const nut = (k, v, i, t, h = ic(i)) => `<button type="button" class="ib" data-${k}="${v}" aria-label="${t}" title="${t}">${h}</button>`;
/** Mở bảng vẽ. nguon: địa chỉ ảnh hoặc canvas. Trả về Blob, bấm Thôi thì trả null. */
export const veAnh = async (nguon, { ten = '' } = {}) => {
  const g = await docAnh(nguon), W = g.naturalWidth || g.width, H = g.naturalHeight || g.height, t = Math.min(1, Math.sqrt(NHIEU / (W * H))), anh = bangMoi(W * t, H * t); anh.getContext('2d').drawImage(g, 0, 0, anh.width, anh.height); await document.fonts?.load('600 20px "Be Vietnam Pro"').catch(() => {});
  const chup = typeof nguon !== 'string', png = chup || /\.png$/i.test(ten);
  return new Promise(ok => {
    dlg('Vẽ lên ảnh', `<div class="vt" role="toolbar" aria-label="Dụng cụ vẽ" data-giu>${CU.map(([k, i, t]) => nut('cu', k, i, t)).join('')}<hr>${Object.entries(MAU).map(([k, t]) => nut('mau', k, '', t, '<span class="mau"></span>')).join('')}<hr>${DAY.map((d, i) => nut('day', i, '', ['Nét mảnh, chữ nhỏ', 'Nét vừa', 'Nét đậm, chữ lớn'][i], '<span class="cham"></span>')).join('')}<hr>${nut('ve', 'lui', 'hoantac', 'Hoàn tác, Ctrl+Z')}${nut('ve', 'tien', 'lamlai', 'Làm lại, Ctrl+Y')}</div><div class="vk"><canvas aria-label="${esc(ten)}"></canvas></div><div class="row"><span class="grow sm dim" id="venhac" role="status"></span><button type="button" class="b" data-ve="thoi">Thôi</button><button type="button" class="b p" data-ve="xong">Đính kèm</button></div>`, 've');
    for (const b of D.querySelectorAll('[data-mau]')) b.firstElementChild.style.background = b.dataset.mau; // trang này không cho viết kiểu thẳng trong HTML
    V = { anh, c: $('canvas', D), L: [], R: [], net: null, cu: chup ? 'cat' : nho('cu', 'but'), mau: nho('mau', '#e02d1f'), day: nho('day', 1), ti: 1, png, tra: b => { V = null; DD.dong = DD.hoi = null; if (D.open) D.close(); ok(b); } }; if (!MAU[V.mau]) V.mau = '#e02d1f';
    DD.hoi = () => V?.L.length > 0 && 'Hình đã vẽ chưa đính kèm.'; DD.dong = () => { V = null; DD.hoi = null; ok(null); }; $('[data-a=dong]', D).dataset.ve = 'thoi'; $('[data-a=dong]', D).removeAttribute('data-a'); $('.ve>div', document)?.addEventListener('click', bam); const c = V.c; c.addEventListener('pointerdown', nhan); c.addEventListener('click', bamChu); /* đang vẽ thì trình duyệt đừng đoán là vuốt hay chạm hai lần, không thì lần bấm nút ngay sau đó bị nuốt mất */ c.addEventListener('touchstart', x => { if (V?.cu !== 'chu') x.preventDefault(); }, { passive: false }); c.addEventListener('pointermove', keo); for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, tha); dungLai();
  });
};
/** Điểm trên ảnh gốc ứng với chỗ con trỏ */
const diem = e => { const r = V.c.getBoundingClientRect(), [x, y] = vung(); V.ti = V.c.width / r.width; return [(e.clientX - r.left) * V.ti + x, (e.clientY - r.top) * V.ti + y]; };
const nhan = e => {
  if (e.button || V.net || (e.pointerType === 'touch' && !e.isPrimary)) return; V.boBam = xongChu(); if (V.boBam || V.cu === 'chu') return; const p = diem(e); V.c.setPointerCapture(e.pointerId); V.net = { k: V.cu, mau: V.mau, w: (V.cu === 'mo' ? Math.max(7, DAY[V.day]) : DAY[V.day]) * V.ti, /* ô mờ luôn phải to, kẻo số lớn vẫn đọc ra */ P: [p] }; veSau();
};
/** Ô viết chữ mở lúc nhấc tay chứ không phải lúc chạm, vì điện thoại chỉ cho bật bàn phím vào lúc đó */
const bamChu = e => { if (V?.cu === 'chu' && !V.boBam) moChu(e); };
let hV = 0; const veSau = () => { if (!hV) hV = requestAnimationFrame(() => { hV = 0; if (V) ve(); }); };
const keo = e => { if (!V?.net) return; const l = V.net.k === 'but' ? (e.getCoalescedEvents?.() || []) : []; for (const x of l.length ? l : [e]) { const p = diem(x); if (V.net.k === 'but') V.net.P.push(p); else V.net.P[1] = p; } veSau(); };
const tha = e => {
  const o = V?.net; if (!o) return; if (e.type === 'pointerup') keo(e); V.net = null; if (e.type !== 'pointerup') return ve(); const [[a, b], [u, v]] = [o.P[0], o.P.at(-1)], w = Math.abs(u - a), h = Math.abs(v - b);
  if (o.k !== 'but' && Math.max(w, h) < 6 * V.ti) return ve(); if (o.k !== 'cat') return them(o); const [X, Y, W, H] = vung(), l = Math.max(X, Math.round(Math.min(a, u))), t = Math.max(Y, Math.round(Math.min(b, v))), R = [l, t, Math.min(X + W, Math.round(Math.max(a, u))) - l, Math.min(Y + H, Math.round(Math.max(b, v))) - t]; if (R[2] < 12 || R[3] < 12) { toast('Vùng chọn nhỏ quá, kéo rộng hơn.'); return ve(); } them({ k: 'cat', R }); if (V.cu === 'cat') { V.cu = 'ten'; nutVe(); }
};
/** Viết chữ: một ô gõ nằm đúng chỗ vừa bấm */
const moChu = e => {
  const k = $('.vk', D), r = k.getBoundingClientRect(), a = V.c.getBoundingClientRect(), co = CHU[V.day], x = Math.max(a.left, Math.min(e.clientX, a.right - 120)), y = Math.max(a.top, Math.min(e.clientY - co * .6, a.bottom - co * 1.4)), rong = Math.max(80, a.right - x - 4), t = document.createElement('textarea'); t.rows = 1; t.className = 'vchu'; t.setAttribute('aria-label', 'Chữ viết lên ảnh');
  Object.assign(t.style, { left: `${x - r.left}px`, top: `${y - r.top}px`, fontSize: `${co}px`, color: V.mau, maxWidth: `${rong}px` }); t.p = diem({ clientX: x, clientY: y }); t.co = co * V.ti; t.rong = rong * V.ti; k.append(t);
  t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }); t.addEventListener('keydown', x => { if (x.isComposing) return; if (x.key === 'Enter' && !x.shiftKey) { x.preventDefault(); xongChu(); } else if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); t.remove(); } }); t.focus();
};
const xongChu = () => { const t = $('.vchu', D); if (!t) return false; const s = t.value.trimEnd(); t.remove(); if (s.trim()) them({ k: 'chu', chu: s, mau: V.mau, w: t.co, rong: t.rong, P: [t.p] }); return true; };
const lui = () => { if (V.L.length) { V.R.push(V.L.pop()); dungLai(); } }, tien = () => { if (V.R.length) { V.L.push(V.R.pop()); dungLai(); } };
let boLuc = 0; const xuat = (kieu, q) => new Promise(ok => V.nen.toBlob(ok, kieu, q));
const bam = async e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b || !V) return; const chu = $('.vchu', D);
  if (d.mau) { V.mau = d.mau; if (chu) { chu.style.color = V.mau; chu.focus(); } return nutVe(); } if (d.day) { V.day = Number(d.day); if (chu) { chu.co = chu.co / CHU.find(c => `${c}px` === chu.style.fontSize) * CHU[V.day]; chu.style.fontSize = `${CHU[V.day]}px`; chu.focus(); } return nutVe(); }
  if (d.cu) { xongChu(); V.cu = d.cu; return nutVe(); } if (d.ve === 'lui') { if (chu) chu.remove(); else lui(); return; } if (d.ve === 'tien') return tien();
  if (d.ve === 'thoi') { if (V.L.length && Date.now() - boLuc > 4000) { boLuc = Date.now(); return toast('Hình đã vẽ chưa đính kèm. Bấm lần nữa để bỏ.'); } boLuc = 0; return V.tra(null); }
  if (d.ve === 'xong') { xongChu(); b.disabled = true; let k = V.png ? await xuat('image/png') : null; if (!V) return; if (!k || k.size > 4e6) k = await xuat('image/jpeg', .92); if (!V) return; if (!k) { b.disabled = false; return toast('Trình duyệt không xuất được ảnh, thử cắt nhỏ lại.'); } V.tra(k); }
};
document.addEventListener('keydown', e => { if (!V || !D.open || D.className !== 've' || e.target.closest?.('.vchu') || !(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); lui(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); tien(); } });

/* ---------- chụp màn hình ---------- */
/** Trình duyệt hỏi muốn chụp cửa sổ nào. Lấy đúng một khung hình rồi ngắt ngay. Bấm Huỷ thì trả null. */
const chupManHinh = async () => {
  let s; const dk = 'CaptureController' in self ? new self.CaptureController() : null; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 7680 }, height: { ideal: 4320 }, cursor: 'never' }, audio: false, selfBrowserSurface: 'include', monitorTypeSurfaces: 'include', ...(dk ? { controller: dk } : {}) }); } catch (e) { if (e.name === 'NotAllowedError' || e.name === 'AbortError') return null; throw new Error('Trình duyệt không cho chụp màn hình. Bấm Windows + Shift + S để chụp rồi dán vào ô soạn.'); }
  try { dk?.setFocusBehavior('no-focus-change'); } catch { /* chụp cả màn hình thì không có việc này */ }
  try { const v = document.createElement('video'); v.muted = true; v.srcObject = s; await v.play(); await new Promise(r => setTimeout(r, 350)); /* bảng hỏi của trình duyệt mờ đi hết */ const c = bangMoi(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0); return c; } finally { for (const t of s.getTracks()) t.stop(); }
};
/* App máy tính từ bản 1.0.10 tự lo phần chụp, như Zalo: Một mối tạm ẩn, màn hình tối đi, kéo chọn vùng, vẽ khung, mũi tên, chữ, làm mờ ngay tại chỗ rồi bấm xong.
   vung({ kem }) → { lam: 'soan', tep, kieu } là đưa ảnh vào ô soạn, { lam: 'chep' | 'luu' } là chủ máy chép hay lưu ra máy (app tự báo chỗ lưu), { loi }, hoặc null khi thôi. kem: để nguyên cửa sổ Một mối trong ảnh. */
const CHUP = window.MotMoiPC?.chup;
export const TEN_CHUP = CHUP ? 'Chụp vùng màn hình. Chuột phải để chụp cả cửa sổ Một mối' : 'Chụp màn hình, vẽ rồi gửi';
export const CHUP_HOI = CHUP ? 'Chụp vùng màn hình rồi hỏi. Chuột phải để chụp cả cửa sổ Một mối' : 'Chụp màn hình rồi hỏi';
/** Chụp và vẽ xong thì trả về Blob, thôi thì null. Trình duyệt và app bản cũ thì hỏi chụp màn hình nào rồi mở bảng vẽ. */
export const chupVe = async kem => {
  if (!CHUP) { const h = await chupManHinh(); return h && veAnh(h, { ten: 'Ảnh chụp màn hình' }); }
  const r = await CHUP.vung({ kem: kem === 'kem' }); if (r?.loi) throw new Error(`Chưa chụp được màn hình. ${r.loi}`); if (r?.lam === 'chep') toast('Đã chép ảnh chụp, nhấn Ctrl+V để dán.'); return r?.lam === 'soan' ? new Blob([r.tep], { type: r.kieu }) : null;
};
/** Ảnh chụp bằng phím tắt lúc đang ở phần mềm khác, chủ máy bấm đưa vào ô soạn */
export const nhanChup = f => CHUP?.nghe(r => f(new Blob([r.tep], { type: r.kieu })));
/** Bộ nhớ tạm chỉ nhận ảnh PNG */
export const chepHinh = async b => { if (b.type !== 'image/png') { const i = await createImageBitmap(b), c = bangMoi(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); b = await new Promise(ok => c.toBlob(ok, 'image/png')); } await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); };
if (CHUP) chuotPhai('[data-a=chupmh],[data-a=hkchup]', (b, { x, y }) => menu([[() => H.lenh(b.dataset.a, '', b), 'chup', 'Chụp vùng màn hình'], [() => H.lenh(b.dataset.a, 'kem', b), 'khung', 'Chụp cả cửa sổ Một mối']], x, y));
