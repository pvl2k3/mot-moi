/* Câu báo nổi tự tìm chỗ trống. Trang nào cũng có thứ dính ở đầu và cuối (đầu cuộc trò chuyện, ô soạn, thanh chọn nhiều, nút nổi, khung soạn thư), một chỗ đặt cố định thì kiểu gì cũng có lúc đè lên nút.
   app.css vẫn cho chỗ quen của từng trang; ở đây chỉ dời sang chỗ gần nhất không che nút, khi chỗ quen đang vướng. */
const NUT = 'button,a[href],input,textarea,select,summary,label,[contenteditable],[data-a]', O = 12;
/** Che lên phần tử này thì tệ đến đâu: nút đứng yên một chỗ là nặng nhất, nội dung cuộn được thì nhẹ hơn vì cuộn chút là thấy, nền trống thì 0 */
const nang = (e, cuonNho) => {
  const n = e.closest(NUT), chu = !n && [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()); if (!n && !chu && !/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(e.tagName)) return 0;
  const cuon = x => { if (!x || x === document.body) return false; if (!cuonNho.has(x)) { const k = getComputedStyle(x); cuonNho.set(x, !/sticky|fixed/.test(k.position) /* dính mép khung cuộn thì cũng như đứng yên */ && ((x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(k.overflowY)) || cuon(x.parentElement))); } return cuonNho.get(x); }, c = !/sticky|fixed/.test(getComputedStyle(e).position) && cuon(e.parentElement); return n && (n.matches('[contenteditable]') || n.offsetHeight > 80) ? .35 /* khung viết thư, ô ảnh trong Kho: to, che một góc vẫn bấm được, còn hơn che kín một cái nút nhỏ */ : n ? (c && n.dataset.a !== 'dong' /* nút X của hộp thoại */ ? .35 : 3) : c ? .08 : .5;
};
/** Thước đo của một lần đặt: chia cửa sổ thành từng hàng cao O, mỗi hàng chỉ dò một lần. che(y, h): độ tệ khi câu báo nằm từ y tới y + h */
const thuoc = (x, w) => {
  const H = new Map(), N = new Map(), C = new Map(), m = Math.ceil(w / 19) + 1 /* ô đánh dấu nhỏ nhất rộng 20 */; let lau = 0, dem = 0;
  const hang = i => {
    if (H.has(i)) return H.get(i); const buoc = H.size > 5 && lau / dem > .2 ? 2 : 1 /* cuộc đã cuộn lên rất dài thì mỗi điểm dò tốn hơn chục lần, dò thưa lại kẻo máy khựng */; let t = 0, dinh = 0, n = 0; const t0 = performance.now();
    for (let j = 0; j < m; j += buoc) { n++; const e = document.elementFromPoint(x + 3 + (w - 6) * j / (m - 1) /* dò cả sát hai mép */, (i + .5) * O); if (!e) continue; if (!N.has(e)) N.set(e, nang(e, C)); const v = N.get(e); if (v === 3) dinh++; else t += v; }
    lau += performance.now() - t0; dem += n; const r = [t / n, dinh && dinh / n + .2 /* chạm một ô đánh dấu nhỏ cũng là vướng */]; H.set(i, r); return r;
  };
  const quet = (y, h) => { const L = []; for (let i = Math.floor(y / O); i * O < y + h; i++) L.push(hang(i)); return L; };
  return { che: (y, h) => { const L = quet(y, h); return L.reduce((a, [v]) => a + v, 0) / L.length + L.reduce((a, [, d]) => a + d, 0); /* nút đứng yên thì tính tổng, kẻo đè nửa cái nút mà chia ra cả câu báo cao lại thành không đáng kể */ }, dinh: (y, h) => quet(y, h).some(([, d]) => d > 0) };
};
/** Phần cửa sổ còn thấy được, trừ bàn phím ảo */
const thay = () => { const v = window.visualViewport, t = v ? Math.max(0, v.offsetTop) : 0; return [t + 8, Math.min(innerHeight, v && v.scale < 1.05 ? t + v.height : innerHeight) - 8]; };
/** Đặt câu báo e. Máy tính thì canh giữa khung đọc hay phần trang đang xem, không canh giữa cả cửa sổ, kẻo đè sang danh sách và cột mục bên trái. */
export const datBao = e => {
  e.style.cssText = ''; e.classList.add('dangdo');
  try {
    const $ = s => document.querySelector(s), k = innerWidth > 899 && !$('dialog[open]') && (($('#inbox:not([hidden]) #detail .dh') && $('#detail')) || $('#main'))?.getBoundingClientRect(); if (k?.width > 280) e.style.cssText = `left:${k.left + k.width / 2}px;max-width:${Math.min(620, k.width - 24)}px`;
    const r = e.getBoundingClientRect(), [tren, duoi] = thay(), kep = y => Math.max(tren, Math.min(duoi - r.height, y)), y0 = kep(r.top), T = thuoc(r.left, r.width); let tot = y0, it = T.che(y0, r.height), xa = 0;
    if (it > .04) for (let c = O; c < innerHeight && c * 8e-4 < it && !(it - xa * 8e-4 < .12 && c > xa + 60) /* chỉ che chút chữ cuộn được là đủ tốt, đi thêm một đoạn không thấy chỗ nào hơn thì thôi */; c += O) for (const y of [y0 - c, y0 + c]) { if (kep(y) !== y) continue; const p = T.che(y, r.height) + c * 8e-4; if (p < it) { it = p; tot = y; xa = c; } }
    e.style.cssText += `;inset:${Math.round(tot)}px auto auto ${Math.round(r.left + r.width / 2)}px;margin:0`;
  } finally { e.classList.remove('dangdo'); }
};
/** Câu báo còn đang hiện mà trang vừa đổi, ví dụ thanh chọn nhiều hiện lên đúng chỗ đó, thì dời đi. Con trỏ đang ở nút của câu báo thì để yên.
   Dò điểm ở cuộc dài rất tốn, nên chỉ dò lại khi trang có đổi thật (DOI), không đổi thì không làm gì. */
let canhGac = 0, DOI = false; const mat = new MutationObserver(L => { DOI ||= L.some(m => m.target.id !== 'toast' && !m.target.parentElement?.closest('#toast')); }); export const thoiCanh = () => { clearInterval(canhGac); canhGac = 0; mat.disconnect(); };
export const canhBao = e => {
  datBao(e); thoiCanh(); let nghi = 0, uong = 0; /* tìm mãi vẫn chỗ cũ thì thưa dần */ DOI = true; mat.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'style', 'disabled'] });
  canhGac = setInterval(() => {
    if (!e.matches(':popover-open')) return thoiCanh(); if (nghi-- > 0 || !DOI || e.matches(':hover,:focus-within')) return; DOI = false; const r = e.getBoundingClientRect(); e.classList.add('dangdo'); const vuong = r.right > innerWidth || r.bottom > innerHeight || thuoc(r.left, r.width).dinh(r.top, r.height); e.classList.remove('dangdo');
    if (vuong) { const cu = e.style.inset; datBao(e); uong = e.style.inset === cu ? uong + 1 : 0; nghi = uong * 4; DOI = true; }
  }, 500);
};
addEventListener('resize', () => { const e = document.querySelector('#toast'); if (canhGac && e?.matches(':popover-open')) datBao(e); });

/** Bảng gợi ý khi gõ @ và /: khung tin còn chỗ thì mọc từ mép trên cả ô soạn, kẻo che hàng nút, trích dẫn và tệp đang kèm. Khung tin thấp quá thì mới mọc từ ô gõ như cũ. */
export const datGoi = () => { const e = document.querySelector('#goiten'), g = document.querySelector('.giua'); if (!e || e.hidden || !g) return; const d = g.clientHeight - 12, t = d >= 140; e.classList.toggle('tren', t); e.style.maxHeight = t ? `${Math.round(Math.min(340, innerHeight * .45, d))}px` : ''; };
