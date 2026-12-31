/* Dán bảng chép từ Excel, Google Sheets, Word, trang web vào ô soạn tin: hỏi dán thành hình hay chữ, hoặc theo mặc định trong Cài đặt.
   Excel để sẵn trong bộ nhớ tạm cả chữ, bảng HTML lẫn hình chụp vùng đang chọn nên dùng luôn hình đó. Google Sheets chỉ để bảng HTML, và chép cả trang tính thì Excel để tấm hình rỗng: lúc đó app tự vẽ bảng ra hình. */
import { $, D, DD, H, S, ST, dlg, esc, ic, so, toast } from './chung.js';
import { doi } from './app.js';

const co = o => !!o.textContent.trim(), so1 = (n, tran) => Math.min(Math.max(Math.trunc(n) || 1, 1), tran);
/** Ô không chữ, không màu, không khung. Excel chỉ gắn lớp kiểu cho ô có định dạng riêng. */
const trong = o => !co(o) && !o.querySelector('img') && !o.className && !o.hasAttribute('bgcolor') && !/solid|dashed|dotted|double|background/i.test(o.getAttribute('style') || '');
/** Cột, dòng đang ẩn trong Excel vẫn được chép theo, chỉ mang dấu này. Người gửi thường ẩn giá vốn nên hình tự vẽ không được để lộ ra. */
const an = (e, k) => /display:\s*none/i.test(e.getAttribute('style') || '') || Number(e.getAttribute(k) || 1) === 0;
/** Xếp ô vào đúng dòng, cột: ô gộp làm các ô sau nó lệch chỗ. R, C: bảng tới đâu, đã bỏ những dòng, cột trống thừa ở cuối. anR, anC: dòng, cột nào đang ẩn */
const xep = t => {
  const L = [], giu = [], cot = [...t.querySelectorAll(':scope>col,:scope>colgroup>col')].flatMap(c => Array(so1(c.getAttribute('span'), 1000)).fill(c)), anC = cot.map(c => an(c, 'width')), anR = [...t.rows].map(r => an(r, 'height')); let R = 0, C = 0;
  [...t.rows].forEach((h, r) => { let c = 0; for (const o of h.cells) { while (giu[c] > 0) c++; const n = so1(o.colSpan, 1000), m = so1(o.rowSpan, 5000); L.push({ o, r, c }); for (let k = 0; k < n; k++) giu[c + k] = m; if (!trong(o)) { R = Math.max(R, r + m); C = Math.max(C, c + n); } c += n; } for (let k = 0; k < giu.length; k++) if (giu[k] > 0) giu[k]--; });
  return { L, R: Math.min(R, t.rows.length), C, cot, anC, anR };
};
/** Từ chỗ a, trong n dòng hoặc cột thì có mấy cái đang hiện */
const hien = (A, a, n) => { let k = 0; for (let i = a; i < a + n; i++) if (!A[i]) k++; return k; };
/** Nội dung vừa dán có phải đúng một cái bảng không. Word, trang web cũng để HTML trong bộ nhớ tạm nên phải xét kỹ, và chỉ có một ô có chữ thì cứ là chữ. */
export const docBang = html => {
  if (!html || html.length > 2e7 || !/<table[\s>]/i.test(html)) return null; const dau = html.slice(0, 6000), excel = /schemas-microsoft-com:office:excel/i.test(dau) && !/content=["']?(Word|PowerPoint|OneNote)/i.test(dau), d = new DOMParser().parseFromString(html, 'text/html');
  const T = d.querySelectorAll(excel ? 'table:not(table table)' : 'table'), t = T[0]; if (T.length !== 1) return null; // ô có hình chèn đè lên thì Excel bọc thêm một bảng con
  for (const o of t.querySelectorAll('[rowspan]')) { const h = o.parentElement; o.rowSpan = Math.min(o.rowSpan || 5000, h.parentElement.rows.length - h.sectionRowIndex); }
  const x = xep(t), lo = p => hien(x.anR, p.r, so1(p.o.rowSpan, 5000)) && hien(x.anC, p.c, so1(p.o.colSpan, 1000)), chu = x.L.filter(p => co(p.o) && lo(p)); if (chu.length < 2) return null;
  if (!excel && !/google-sheets|data-sheets-/i.test(dau)) {
    const ngoai = d.body.cloneNode(true); for (const e of ngoai.querySelectorAll('table,style,script,title')) e.remove(); if (ngoai.textContent.trim() || ngoai.querySelector('img') || t.querySelector('img,input,textarea,select,button,video')) return null;
    const dem = new Map(); for (const p of chu) dem.set(p.r, (dem.get(p.r) || 0) + 1); if (!/LibreOffice|OpenOffice/i.test(dau) && [...dem.values()].filter(n => n > 1).length < 2) return null; // bảng dùng để dàn trang trong thư, trong web thường chỉ có một ô mỗi dòng
  }
  return { ...x, t, d, excel, hR: hien(x.anR, 0, x.R), hC: hien(x.anC, 0, x.C), kin: x.L.filter(p => co(p.o) && !lo(p)).map(p => p.o.textContent.trim()), coHinh: !!t.querySelector('img,svg,canvas') };
};

/* ---------- hình Excel để sẵn ---------- */
const pt = (e, k) => { if (an(e, k)) return 0; const s = new RegExp(`(?:^|[;\\s])${k}:\\s*([\\d.]+)pt`, 'i').exec(e.getAttribute('style') || ''), a = Number(e.getAttribute(k)); return s ? Number(s[1]) : a > 0 ? a * .75 : NaN; }, cong = L => L.reduce((a, b) => a + b, 0);
/** Đọc một mảng của hình thành từng điểm màu */
const diem = (a, x, y, w, h) => { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.drawImage(a, x, y, w, h, 0, 0, w, h); return new Uint32Array(g.getImageData(0, 0, w, h).data.buffer); };
/** Từ mép tính được m trở đi còn chữ hay khung không. Phần trống ở cuối hình chỉ có nền và kẻ ô, gặp màu khác là còn nội dung nên mép phải lùi ra tới đó. doc: xét theo cột, không thì theo dòng. trong: bề dày phần chắc chắn trống ở cuối */
const noi = (a, m, doc, trong, khac) => {
  const T = doc ? a.width : a.height, z = Math.min(T - trong, Math.ceil(m * 1.05) + 2000); if (trong < 2 || z <= m) return m;
  const nen = new Set(doc ? diem(a, T - trong, 0, trong, khac) : diem(a, 0, T - trong, khac, trong)), n = z - m; if (nen.size > 4 && T < 32760) return T; const d = doc ? diem(a, m, 0, n, khac) : diem(a, 0, m, khac, n); let xa = -1;
  if (doc) { for (let i = 0; i < d.length; i++) if (i % n > xa && !nen.has(d[i])) xa = i % n; } else for (let i = d.length - 1; i >= 0; i--) if (!nen.has(d[i])) { xa = Math.floor(i / khac); break; }
  return xa < 0 ? m : Math.min(T, m + xa + 4);
};
/** Chọn cả cột, cả dòng thì hình của Excel dài 32766 điểm ảnh mà gần hết là trống. Kích thước thật nằm trong bảng HTML nên cắt theo đó, rồi dò lại xem có cắt vào chữ không. Trả null khi hình rỗng hoặc bị Excel cắt cụt. */
const hinhSan = async (f, b) => {
  if (!f?.size) return null; const a = await createImageBitmap(f).catch(() => null); if (!a) return null;
  const cot = b.cot.map(c => pt(c, 'width')), dong = [...b.t.rows].map(r => pt(r, 'height')), W = cong(cot), h = cong(dong), cao = a.height >= 32760, ngang = a.width >= 32760, thoi = cao || ngang ? null : f; if (cao && ngang) return null; if (!(W > 0) || !(h > 0)) return thoi;
  const toi = (A, tu, can) => { let i = tu; while (i < A.length && can > 0) can -= A[i++]; return i; }; let R = b.R, C = b.C; for (const { o, r, c } of b.L) for (const i of o.querySelectorAll('img')) { const s = i.closest('[style*="vglayout;"]')?.getAttribute('style') || '', q = k => .75 * (new RegExp(`(?:^|[;\\s])${k}:\\s*([\\d.]+)px`, 'i').exec(s)?.[1] || 0), co = q('width') && q('height'); R = Math.max(R, co ? toi(dong, r, q('margin-top') + q('height') + 2) : dong.length); C = Math.max(C, co ? toi(cot, c, q('margin-left') + q('width') + 2) : cot.length); }
  // Mỗi pt là bội của 1/3 điểm ảnh (màn hình phóng 100%, 125%, 150%…), còn dòng cột nào cũng tròn điểm ảnh. Bề rộng cột trong HTML làm tròn tới pt nên tỉ lệ đo được hơi lệch, vài trăm dòng cộng lại là mất dòng cuối.
  const kx = (a.width - 1) / W, ky = (a.height - 1) / h, k0 = cao ? kx : ngang ? ky : Math.abs(kx / ky - 1) < .02 ? ky : 0; if (k0 < .9 || k0 > 9) return thoi; // hai chiều không cùng một tỉ lệ thì không đoán được chỗ nào trống, để nguyên kẻo cắt mất chữ
  const k1 = Math.round(k0 * 3) / 3, tron = Math.abs(k1 / k0 - 1) < Math.min(.04, .005 + .6 * cot.filter(Boolean).length / W), k = tron ? k1 : k0, px = L => L.reduce((s, v) => s + Math.round(k * v), 0) + 1, du = tron ? 1 : 1.01; if ((cao && px(dong) * du > a.height) || (ngang && px(cot) * du > a.width)) return null;
  const w0 = C < cot.length || ngang ? Math.min(a.width, px(cot.slice(0, C))) : a.width, h0 = R < dong.length || cao ? Math.min(a.height, px(dong.slice(0, R))) : a.height, day = (T, het, co) => (co ? Math.min(64, T - het) : 0);
  const h1 = noi(a, h0, false, cao ? day(a.height, px(dong), true) : Math.min(64, Math.floor(k * cong(dong.slice(R)) * .8)), w0), w1 = noi(a, w0, true, ngang ? day(a.width, px(cot), true) : Math.min(64, Math.floor(k * cong(cot.slice(C)) * .8)), h1); if (w1 > a.width * .99 && h1 > a.height * .99) return f; // đã vừa khít thì giữ nguyên tệp của Excel
  const c = document.createElement('canvas'); c.width = w1; c.height = h1; c.getContext('2d').drawImage(a, 0, 0); a.close(); return new Promise(r => { c.toBlob(r, 'image/png'); });
};

/* ---------- tự vẽ bảng ra hình ---------- */
const GIU = ['color', 'background-color', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-decoration-line', 'text-align', 'vertical-align', 'white-space', 'width', 'height', 'text-indent', 'overflow-wrap', ...['top', 'right', 'bottom', 'left'].flatMap(k => [`padding-${k}`, `border-${k}-width`, `border-${k}-style`, `border-${k}-color`])];
const THE = new Set('B STRONG I EM U S STRIKE SUB SUP SMALL BR P DIV SPAN UL OL LI DL DT DD H1 H2 H3 H4 H5 H6 PRE CENTER BLOCKQUOTE SECTION ARTICLE'.split(' '));
const chep = (tu, sang) => { if (tu.display === 'none') sang.display = 'none'; for (const k of GIU) { const v = tu.getPropertyValue(k); if (v && !/url\(|expression/i.test(v) && !(k === 'width' && v.endsWith('%'))) sang.setProperty(k, v); } };
/** Trang cấm kiểu viết thẳng trong HTML nên đọc thuộc tính style qua thẻ tạm này */
const TAM = document.createElement('i');
/** Dựng lại bảng chỉ với những thẻ và kiểu đã biết, để không gì lạ trong nội dung dán chạy theo. Kẻ mờ nằm ở dòng và cột nên khung thật của ô luôn thắng. */
const dungLai = b => {
  const luat = []; for (const s of b.d.querySelectorAll('style')) try { const c = new CSSStyleSheet(); c.replaceSync(s.textContent.replace(/<!--|-->/g, '')); for (const r of c.cssRules) if (r.selectorText) luat.push(r); } catch { /* kiểu viết sai thì bỏ, bảng vẫn vẽ được */ }
  const theoTen = new Map(), kieu = o => { const n = `${o.tagName}|${o.className}`; if (!theoTen.has(n)) theoTen.set(n, luat.filter(r => { try { return o.matches(r.selectorText); } catch { return false; } })); return theoTen.get(n); };
  const lam1 = (o, m) => { for (const r of kieu(o)) chep(r.style, m.style); const s = m.style, bg = o.getAttribute('bgcolor'), al = o.getAttribute('align'), va = o.getAttribute('valign'); if (bg) s.backgroundColor = bg; if (/^(left|right|center|justify)$/i.test(al || '')) s.textAlign = al; if (/^(top|middle|bottom|baseline)$/i.test(va || '')) s.verticalAlign = va; for (const k of ['width', 'height']) if (/^\d+$/.test(o.getAttribute(k) || '')) s[k] = `${o.getAttribute(k)}px`; if (o.tagName === 'FONT') { if (o.color) s.color = o.color; if (o.face) s.fontFamily = o.face; } TAM.style.cssText = o.getAttribute('style') || ''; chep(TAM.style, s); return m; };
  const con = (o, m) => { for (const n of o.childNodes) if (n.nodeType === 3) m.append(n.data); else if (n.nodeType === 1 && !/^(SCRIPT|STYLE|IMG|SVG|IFRAME|OBJECT|TEMPLATE)$/i.test(n.tagName)) { const x = lam1(n, document.createElement(THE.has(n.tagName) ? n.tagName : 'span')); if (/^(block|flex|grid|list-item)$/.test(TAM.style.display)) x.style.display = 'block'; if (n.tagName === 'P') x.style.margin = '0'; con(n, x); m.append(x); } return m; };
  const t = lam1(b.t, document.createElement('table')), cot = b.cot, nhom = document.createElement('colgroup'); t.style.width = t.style.height = 'auto'; t.style.borderCollapse = 'collapse'; t.append(nhom); if (b.t.caption) { const m = lam1(b.t.caption, document.createElement('caption')); if (TAM.style.position !== 'absolute') { m.style.captionSide = TAM.style.captionSide; t.append(con(b.t.caption, m)); } }
  for (let i = 0; i < b.C; i++) { if (b.anC[i]) continue; const c = document.createElement('col'); if (cot[i]) lam1(cot[i], c); c.style.borderInline = '1px solid #dcdcdc'; nhom.append(c); }
  const than = document.createElement('tbody'), dong = []; t.append(than); for (const [i, h] of [...b.t.rows].slice(0, b.R).entries()) { if (b.anR[i]) { dong.push(null); continue; } const r = document.createElement('tr'); if (h.parentElement !== b.t) lam1(h.parentElement, r); lam1(h, r); r.style.borderBlock = '1px solid #dcdcdc'; than.append(r); dong.push({ r, L: [] }); }
  for (const { o, r, c } of b.L) { if (r >= b.R || c >= b.C) continue; const n = hien(b.anC, c, so1(o.colSpan, b.C - c)), k = hien(b.anR, r, so1(o.rowSpan, b.R - r)); if (!n || !k) continue; const m = con(o, lam1(o, document.createElement('td'))); if (n > 1) m.colSpan = n; if (k > 1) m.rowSpan = k; if (o.tagName === 'TH' && !m.style.fontWeight) m.style.fontWeight = '700'; if (!m.style.paddingLeft) m.style.padding = '2px 6px'; if (n > 1) m.style.width = '';
    if (/nowrap|pre$/.test(m.style.whiteSpace)) { if (o.textContent.length > 120) { m.style.whiteSpace = 'normal'; if (n === 1) m.style.minWidth = '420px'; } /* ghi chú dài trên một dòng thì cho xuống dòng, kẻo hình rộng mãi */ } else if (!cot[c] && !m.style.width) { m.style.maxWidth = '420px'; m.style.overflowWrap = 'anywhere'; } dong.slice(r).find(Boolean).L.push([c, m]); }
  for (const d of dong) d?.r.append(...d.L.sort((a, b) => a[0] - b[0]).map(x => x[1]));
  const goc = document.createElement('div'); goc.style.cssText = 'all:initial;display:block;width:max-content;color-scheme:light;background:#fff;color:#000;font:14.667px Calibri,Carlito,Arial,sans-serif'; goc.append(t); return goc;
};
/** Bảng chép từ trang nền tối: chữ gần trắng mà màu nền trang không theo sang. Phần lớn ô như vậy thì vẽ trên nền tối cho đọc được. */
const chuSang = g => { let n = 0, m = 0; for (const o of g.querySelectorAll('td')) { if (!co(o)) continue; let t = o; while (t.children.length === 1 && t.firstElementChild.textContent.trim() === o.textContent.trim()) t = t.firstElementChild; n++; if (Math.min(...getComputedStyle(t).color.match(/[\d.]+/g).slice(0, 3)) < 170) continue; let x = t; while (x !== g && /, 0\)$/.test(getComputedStyle(x).backgroundColor)) x = x.parentElement; if (x === g) m++; } return m * 2 > n; };
/** Chỗ thật sự có nét: bỏ phần trắng thừa bên phải (doc) hoặc bên dưới */
const mep = (g, w, h, doc) => { const T = doc ? w : h; for (let z = T; z > 0; z -= 64) { const a = Math.max(0, z - 64), n = z - a, p = (doc ? g.getImageData(a, 0, n, h) : g.getImageData(0, a, w, n)).data, rong = doc ? n : w; for (let i = n - 1; i >= 0; i--) for (let j = 0; j < (doc ? h : w); j++) { const q = (doc ? j * rong + i : i * rong + j) * 4; if (p[q] < 250 || p[q + 1] < 250 || p[q + 2] < 250) return a + i + 1; } } return T; };
const O_VE = 12000, CAM = matchMedia('(pointer:coarse)').matches; // Safari trên iPhone chỉ vẽ được khoảng 16 triệu điểm ảnh, quá thì ra hình trắng mà không báo
/** Bảng HTML thành hình PNG. Trình duyệt vẽ hộ qua SVG nên chữ, dấu tiếng Việt, xuống dòng đều như trên trang; hình SVG kiểu này không tải gì từ ngoài về. */
const veHinh = async b => {
  if (b.L.filter(p => p.r < b.R && p.c < b.C).length > O_VE) return null; const goc = dungLai(b), hop = document.createElement('div'); hop.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;contain:strict;width:99999px;height:10px'; hop.attachShadow({ mode: 'open' }).append(goc); document.body.append(hop); let r, z;
  try { const o = document.createElement('span'); o.style.font = '100px Arial'; o.textContent = 'mmmm'; goc.append(o); const v = document.createElement('canvas').getContext('2d'); v.font = '100px Arial'; z = o.getBoundingClientRect().width / v.measureText('mmmm').width || 1; o.remove(); r = goc.getBoundingClientRect(); if (!b.excel && chuSang(goc)) goc.style.background = '#1c1c1e'; } finally { hop.remove(); }
  if (!(r.width > 0 && r.height > 0)) return null; const xml = new XMLSerializer().serializeToString(goc).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
  // Màn hình phóng 125%, 150% hay chỉnh cỡ chữ hệ thống thì trang đo ra nhỏ hơn lúc vẽ. Nên vẽ trên khung rộng hơn rồi cắt phần trắng; nét còn chạm mép khung là chưa đủ chỗ, vẽ lại rộng hơn nữa.
  for (let no = Math.max(1, 1 / z), lan = 0; lan < 3; lan++, no *= 1.4) {
    const W = Math.ceil(r.width * no + b.C + 12), h = Math.ceil(r.height * no + b.R + 12), k = Math.min(2, 32000 / Math.max(W, h), Math.sqrt((CAM ? 16e6 : 4e7) / W / h)); if (k < 1) return null;
    const w1 = Math.floor(W * k), h1 = Math.floor(h * k), i = new Image(), len = new Promise((k, l) => { i.onload = k; i.onerror = l; }); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w1}" height="${h1}" viewBox="0 0 ${W} ${h}"><foreignObject width="${W}" height="${h}">${xml}</foreignObject></svg>`)}`; await len;
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w1; c.height = h1; g.fillStyle = '#fff'; g.fillRect(0, 0, w1, h1); g.drawImage(i, 0, 0);
    const w2 = mep(g, w1, h1, true), h2 = mep(g, w2, h1, false); if (w2 > w1 - 3 || h2 > h1 - 3) continue; const ra = document.createElement('canvas'); ra.width = w2; ra.height = h2; ra.getContext('2d').drawImage(c, 0, 0); return new Promise(x => { ra.toBlob(x, 'image/png'); });
  } return null;
};
/** Hình của bảng: dùng hình Excel để sẵn, không có thì tự vẽ. null là không làm được, còn đường dán chữ. Quá 20 giây cũng coi là không làm được, kẻo nút Gửi bị giữ mãi. */
export const hinhBang = (b, f) => Promise.race([lamHinh(b, f), new Promise(r => { setTimeout(r, 20_000, null); })]);
const lamHinh = async (b, f) => (b.excel && await hinhSan(f, b).catch(() => null)) || veHinh(b).then(h => { if (h && b.coHinh) h.thieu = true; return h; }).catch(() => null);

/* ---------- dán ---------- */
const NHO = { hinh: 'Từ giờ dán bảng là ra hình.', chu: 'Từ giờ dán bảng là ra chữ.' };
/** Chọn bằng phím Enter mà còn giữ phím thì cú lặp rơi vào ô soạn và gửi tin đi. Chặn tới lúc nhả phím. */
const chanLap = () => { const f = e => { if (e.type === 'keydown' && e.repeat && e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); return; } for (const k of ['keydown', 'keyup']) removeEventListener(k, f, true); }; for (const k of ['keydown', 'keyup']) addEventListener(k, f, true); };
/** Người quen bấm đúp: cú thứ hai rơi xuống trang nằm dưới bảng hỏi, có thể mở nhầm cuộc trò chuyện khác. Bỏ qua cú bấm nữa vào đúng chỗ đó. */
const chanDup = (x, y) => { const f = e => { if (e.isTrusted && !D.open && Math.hypot(e.clientX - x, e.clientY - y) < 24) { e.preventDefault(); e.stopImmediatePropagation(); } }, L = ['click', 'dblclick']; for (const k of L) addEventListener(k, f, true); setTimeout(() => { for (const k of L) removeEventListener(k, f, true); }, 500); };
/** Hình đang vẽ dở mà bấm Gửi thì chữ đi trước, hình rớt lại trong ô soạn. Giữ nút Gửi và phím Enter tới khi hình vào ô soạn. */
const dangVe = new Set(), giuGui = e => { if (![...dangVe].some(o => o.con()) || (e.type === 'click' ? !e.target.closest?.('#nutgui,#menu [data-a=hengio]') : e.key !== 'Enter' || e.shiftKey || e.isComposing || e.target.id !== 'draft' || (!e.ctrlKey && !e.metaKey && (CAM || S.c.type === 2)))) return; e.preventDefault(); e.stopImmediatePropagation(); toast('Đang vẽ bảng thành hình. Đợi hình hiện trong ô soạn rồi gửi.'); }; for (const k of ['click', 'keydown']) addEventListener(k, giuGui, true);
/** Chữ sắp dán có lộ phần đang ẩn trong Excel không */
const loAn = (b, chu) => b.kin.some(t => chu.includes(t));
/** Bảng hỏi. Trả { v: 'hinh' | 'chu', nho } hoặc null nếu tắt bảng */
const hoi = (b, chu, hinh) => new Promise(xong => {
  let ra = null, u = '', mo = true; const dong = chu.replace(/\n+$/, '').split('\n');
  dlg('Dán bảng này dạng nào?', `<p class="sm dim">Bảng ${so(b.hR)} dòng, ${so(b.hC)} cột. Dán xong vẫn sửa hoặc bỏ được trước khi gửi.</p><div class="dgbc"><button type="button" data-db="hinh"><span class="dgbx h"><span class="sm dim">Đang vẽ bảng</span></span><b>${ic('anh')}Hình</b><small>Giữ nguyên cột, màu và khung</small></button><button type="button" data-db="chu"><span class="dgbx" aria-hidden="true"><span class="dgbt">${esc(dong.slice(0, 9).map(x => x.slice(0, 120)).join('\n'))}</span></span><b>${ic('aa')}Chữ</b><small>${loAn(b, chu) ? 'Có cả cột hoặc dòng đang ẩn trong Excel' : 'Người nhận chép, sửa được, nhưng cột dễ lệch'}</small></button></div><label class="dgbn"><input type="checkbox" data-c="nhodan"><span>Lần sau khỏi hỏi, luôn dán dạng vừa chọn<small>Đổi lại trong Cài đặt, mục Gửi tin từ app</small></span></label>`, 'dgb');
  const K = $('.dgbc', D), [nh, nc] = K.children; nh.focus();
  DD.dong = () => { mo = false; if (u) URL.revokeObjectURL(u); xong(ra); };
  K.addEventListener('click', e => { const n = e.target.closest('[data-db]'); if (!n || ra) return; ra = { v: n.dataset.db, nho: $('.dgbn input', D).checked }; if (e.detail === 0) chanLap(); else chanDup(e.clientX, e.clientY); D.close(); });
  K.addEventListener('keydown', e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); (document.activeElement === nh ? nc : nh).focus(); });
  hinh.then(h => {
    if (!mo) return; const o = $('.dgbx', nh); if (!h) { nh.disabled = true; o.innerHTML = '<span class="sm dim">Không vẽ được</span>'; $('small', nh).textContent = 'Bảng quá lớn hoặc máy này không vẽ được. Nên gửi kèm tệp Excel.'; if (!D.contains(document.activeElement) || document.activeElement === nh || document.activeElement === D) nc.focus(); return; }
    u = URL.createObjectURL(h); const i = new Image(); i.alt = 'Hình của bảng'; i.onload = () => { o.classList.toggle('cao', i.naturalHeight > i.naturalWidth * .9); if (Math.max(i.naturalWidth, i.naturalHeight) > 6000) $('small', nh).textContent = 'Hình rất dài, người nhận phải phóng to mới đọc được. Nên gửi kèm tệp Excel.'; else if (h.thieu) $('small', nh).textContent = 'App tự vẽ nên hình chèn trong bảng không theo được'; }; i.src = u; o.replaceChildren(i);
  });
});
/** Dán chữ y như trình duyệt vẫn dán, nên Ctrl+Z vẫn bỏ được. insertText thì mỗi dòng của bảng là một lần báo đổi chữ, bảng vài trăm dòng là đứng trang nhiều giây; insertHTML đưa vào một lượt. */
const danChu = (t, a, z) => { const x = $('#draft'); x.focus({ preventScroll: true }); if (a !== undefined) x.setSelectionRange(a, z); else [a, z] = [x.selectionStart, x.selectionEnd]; const v = x.value.slice(0, a) + t + x.value.slice(z); if (document.activeElement === x) document.execCommand(t ? 'insertHTML' : 'delete', false, esc(t)); if (x.value === v) return; x.value = v; x.setSelectionRange(a + t.length, a + t.length); x.dispatchEvent(new Event('input', { bubbles: true })); };
/** o: { con() cuộc trò chuyện còn đang mở không, gan(tệp) kèm hình rồi trả số của tệp, bo(số) gỡ hình ra, trả false nếu hình đã gửi }. Trả true nếu đã lo việc dán, false thì để trình duyệt dán chữ như thường. */
export const danBang = (e, o) => {
  const g = e.clipboardData, b = docBang(g?.getData('text/html')); if (!b) return false; const x = $('#draft'), chu = (g.getData('text/plain') || [...b.t.rows].map(r => [...r.cells].map(c => c.textContent.trim()).join('\t')).join('\n')).replace(/\r\n?/g, '\n'), f = [...g.files].find(f => f.type.startsWith('image/')), md = ST.set.danbang, a = x.selectionStart, z = x.selectionEnd, v0 = x.value;
  const lac = (t = 'Cuộc trò chuyện vừa đổi nên bảng chưa được dán. Dán lại nhé.') => { if (o.con()) return false; toast(t); return true; }, DE = 'Không còn ở ô soạn vừa dán nên app để nguyên bảng ở đó.';
  const giuCho = f => { const d = document.activeElement, r = f(); if (d !== $('#draft') && d?.matches?.('input,textarea,[contenteditable]')) d.focus({ preventScroll: true }); return r; };
  const doiHinh = async h => { dangVe.add(o); try { return await h; } finally { dangVe.delete(o); } };
  const daHinh = async (hinh, bao) => { const h = await doiHinh(hinh); if (lac()) return false; if (!h) { const d = document.activeElement; if (D.open || $('#draft').value !== v0 || (d !== $('#draft') && d?.matches?.('input,textarea,[contenteditable]'))) { toast('Bảng này không vẽ thành hình được. Nên gửi kèm tệp Excel.', null, 8000, ['Dán chữ', () => { if (!lac()) danChu(chu); }]); return false; } danChu(chu, a, z); toast('Bảng này không vẽ thành hình được nên app dán chữ. Nên gửi kèm tệp Excel.', null, 8000); return false; } const k = giuCho(() => o.gan(h)); if (k && bao) toast(h.thieu ? 'Đã dán bảng thành hình, thiếu hình chèn trong bảng.' : 'Đã dán bảng thành hình.', null, 8000, ['Đổi sang chữ', () => { if (lac(DE)) return; if (o.bo(k) === false) return toast('Hình không còn trong ô soạn nên không đổi được nữa.'); danChu(chu); }]); return !!k; };
  if (md === 'chu') {
    if (e.target !== x) return false; const con = () => $('#draft')?.value.slice(a, a + chu.length) === chu; setTimeout(() => { if (con()) toast(loAn(b, chu) ? 'Đã dán bảng thành chữ, có cả phần đang ẩn trong Excel.' : 'Đã dán bảng thành chữ.', null, 8000, ['Đổi sang hình', async () => { if (lac(DE)) return; if (!o.cu() && !con()) return toast('Chữ không còn trong ô soạn nên không đổi được nữa.'); const h = await doiHinh(hinhBang(b, f)); if (lac(DE)) return; if (!h) return toast('Bảng này không vẽ thành hình được. Nên gửi kèm tệp Excel.', null, 8000); if (!giuCho(() => o.gan(h))) return; if (con()) giuCho(() => { const d = $('#draft'), p = d.selectionStart, q = p > a ? Math.max(a, p - chu.length) : p; danChu('', a, a + chu.length); d.setSelectionRange(q, q); }); else toast($('#draft').value.trim() ? 'Đã thêm hình. Chữ của bảng đã sửa nên app để nguyên trong ô soạn.' : 'Đã thêm hình.', null, 7000); }]); }); return false;
  }
  e.preventDefault(); const hinh = hinhBang(b, f); if (md === 'hinh') { daHinh(hinh, true); return true; }
  hoi(b, chu, hinh).then(async r => { if (!r || lac()) return; let ok = true; if (r.v === 'hinh') ok = await daHinh(hinh); else danChu(chu, a, z); if (r.nho) { await doi({ danbang: r.v }); if (ok) toast(NHO[r.v], null, 7000, ['Cài đặt', () => H.go('caidat-nhantin~danbang')]); } }).catch(e => toast(e.message)); return true;
};
/** Dòng chọn mặc định trong Cài đặt */
export const mucDan = () => `<div class="opt"><label for="danbang">Dán bảng từ Excel<small>Chép bảng trong Excel hay Google Sheets rồi dán vào ô soạn tin. Chỉ có một ô thì luôn là chữ. Nhấn Ctrl+Shift+V thì dán chữ, khỏi hỏi.</small></label><select id="danbang" data-c="danbang">${[['hoi', 'Hỏi mỗi lần'], ['hinh', 'Luôn là hình'], ['chu', 'Luôn là chữ']].map(([v, t]) => `<option value="${v}"${v === (ST.set.danbang || 'hoi') ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
