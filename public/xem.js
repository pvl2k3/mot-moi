/* Mở và tải tệp: nhờ máy chủ lấy tệp (thường là từ kho Telegram), xem PDF ngay trong app.
   Không được mở tệp bằng thẻ mới hay chuyển trang: có tiện ích chặn quảng cáo chặn mọi trang mở ra từ một địa chỉ duckdns.org. */
import { $, D, H, anToast, dmy, esc, hm, ic, mb, nut, so, toast } from './chung.js';
import { xemAnh } from './anh.js';

const NGU = ms => new Promise(s => setTimeout(s, ms)), TO = 1900 * 1048576; let lan = 0;
const phan = j => (j.tong > 0 ? ` ${Math.min(99, Math.floor(j.n / j.tong * 100))}% của ${mb(j.tong)}` : j.n > 0 ? ` ${mb(j.n)}` : '');
/** Tệp chưa nằm sẵn trên máy chủ thì nói rõ vì sao, để trống là có rồi */
export const chuaCo = (st, size, thu) => (st === 'het' ? 'Link gốc đã hết hạn, chưa kịp lưu' : st !== 'lon' ? '' : size > TO ? 'Nặng hơn 1,9 GB nên app không lưu' : thu ? 'Thư quá lớn, mở trong hộp thư để tải' : 'Tệp lớn, đang đợi lưu về');
/** Hỏi máy chủ cho tới khi tệp sẵn sàng, vừa đợi vừa báo phần trăm. x: "r/i". bao: chỗ ghi tiến độ, không có thì dùng thông báo dưới màn hình. con: còn cần nữa không */
export const layTep = async (x, { bao, con = () => true } = {}) => {
  let hien = false, hong = 0; const noi = t => { hien = true; if (bao) bao(t); else toast(t, null, 60_000); };
  try {
    for (let n = 0; con(); n++) {
      let r; try { r = await fetch(`/f/${x}?co${n ? '=1' : ''}`); hong = 0; } catch { if (++hong > 5) throw new Error('Mất kết nối với máy chủ, thử lại sau.'); await NGU(1500); continue; }
      const j = await r.json().catch(() => ({})); if (r.status === 401) { H.hetPhien(); throw new Error('Phiên đã hết, đăng nhập lại'); }
      if (!r.ok) throw Object.assign(new Error(j.loi || 'Máy chủ gặp lỗi, thử lại.'), { st: r.status }); if (r.status !== 202) return j;
      if (con()) noi(`Đang lấy tệp${phan(j)}`); await NGU(n < 5 ? 400 : 900);
    }
    return null;
  } finally { if (hien) { if (bao) bao(''); else anToast(); } }
};
export const taiXuong = (href, ten = '') => { const a = document.createElement('a'); a.href = href; a.download = ten; (D.open ? D : document.body).append(a); a.click(); a.remove(); };
const banKhac = j => (j.ban ? `Link gốc của tệp này đã hết hạn. Đây là bản cùng tên, cùng dung lượng, gửi ngày ${dmy(j.ban)} lúc ${hm(j.ban)}.` : '');
export const taiTep = async (r, i = 0, ten = '') => { const j = await layTep(`${r}/${i}`), t = ten || j.ten; taiXuong(`/f/${r}/${i}?dl`, t); toast(banKhac(j) || `Đang tải về ${t}.`); };
/** Bấm vào một tệp: PDF, ảnh, phim, âm thanh thì xem ngay trong app, loại khác thì tải về. m: tin chứa tệp */
export const moTep = async (r, i = 0, m = {}) => {
  const l = ++lan, luc = Date.now(), o = [D.open, D.className, location.hash].join(); toast('Đang mở tệp', null, 60_000); const j = await layTep(`${r}/${i}`, { con: () => l === lan }); if (!j || l !== lan) return; // bấm tệp khác rồi thì thôi
  anToast(); if (Date.now() - luc > 6000 && ([D.open, D.className, location.hash].join() !== o || document.activeElement?.matches('input,textarea'))) return toast(`Đã lấy xong ${j.ten}, bấm lại để mở.`, null, 9000); // đợi lâu, người dùng đã sang việc khác: đừng nhảy ra che mất
  const kind = { image: 'photo', video: 'video', audio: 'voice' }[j.xem];
  if (j.xem === 'pdf') await xemPdf(r, i, j); else if (kind) xemAnh(r, [{ ...m, r: Number(r), i: Number(i), kind, ten: j.ten, text: '' }], '', {}); else { taiXuong(`/f/${r}/${i}?dl`, j.ten); if (!j.ban) toast(`Đang tải về ${j.ten}. Loại tệp này mở bằng phần mềm trên máy.`, null, 7000); }
  if (j.ban) toast(banKhac(j), null, 9000);
};

/* ---------- xem PDF ---------- */
/** Trình xem của Mozilla, chỉ nạp khi mở tệp PDF đầu tiên. Số bản phải khớp với package.json. */
const P = '/pdfjs/', BAN = '6.5.438'; let TV = null;
const napTV = () => TV ??= (async () => {
  if (!$('#pdfcss')) await new Promise((ok, ko) => { const l = document.createElement('link'); l.id = 'pdfcss'; l.rel = 'stylesheet'; l.href = `${P}legacy/web/pdf_viewer.css?${BAN}`; l.onload = ok; l.onerror = () => { l.remove(); ko(new Error('css')); }; document.head.append(l); });
  const L = await import(`${P}legacy/build/pdf.min.mjs?${BAN}`); globalThis.pdfjsLib = L; L.GlobalWorkerOptions.workerSrc = `${P}legacy/build/pdf.worker.min.mjs?${BAN}`; return { L, W: await import(`${P}legacy/web/pdf_viewer.mjs?${BAN}`) };
})().catch(() => { TV = null; throw new Error('Chưa tải được trình xem PDF. Thử lại, hoặc bấm Tải về.'); });
/** Tệp PDF đang xem */
let V = null; const mo = () => D.open && D.className === 'pdf' && V, bao = t => { const e = $('.pk>.xl', D); if (e) { e.hidden = !t; e.textContent = t || ''; } };
const dep = () => { const v = V; V = null; if (!v) return; v.ac.abort(); try { v.xem?.setDocument(null); } catch { /* chưa kịp mở */ } v.viec?.destroy().catch(() => {}); };
D.addEventListener('close', () => { if (!D.open) dep(); });
const khung = (r, i, j) => `<div><div class="pd"><span class="grow"><b id="dlgh" title="${esc(j.ten)}">${esc(j.ten)}</b><span class="sm dim">${mb(j.size)}</span></span>
  <span class="row pn"><label class="sm"><input id="ptrang" inputmode="numeric" autocomplete="off" value="1" aria-label="Trang" disabled> / <span id="ptong">…</span></label><span class="vachd"></span>${nut('pdfnho', 'tru', 'Thu nhỏ')}<button class="ib pz" data-a="pdfvua" title="Về cỡ vừa màn hình" aria-label="Về cỡ vừa màn hình">100%</button>${nut('pdfto', 'cong', 'Phóng to')}<span class="vachd"></span>${nut('pdfxoay', 'xoay', 'Xoay trang')}${nut('pdftim', 'tim', 'Tìm trong tệp, Ctrl+F')}<button class="b" data-a="pdftai" data-v="${r}/${i}">${ic('tai')}<span>Tải về</span></button></span>${nut('dong', 'x', 'Đóng')}</div>
  <div class="row pf" hidden><input type="search" id="pdfq" placeholder="Tìm trong tệp" aria-label="Tìm trong tệp" autocomplete="off"><span class="sm dim" id="pdfkq" role="status"></span>${nut('pdflui', 'lui', 'Chỗ trước')}${nut('pdftoi', 'vao', 'Chỗ sau')}</div>
  <div class="pk"><div class="pv" tabindex="0" aria-label="Nội dung tệp"><div class="pdfViewer"></div></div><p class="xl" role="status">Đang mở</p></div></div>`;
export const xemPdf = async (r, i, j) => {
  dep(); const v = V = { r, i, j, ac: new AbortController() }, signal = v.ac.signal; D.className = 'pdf'; D.innerHTML = khung(r, i, j); if (!D.open) D.showModal(); const k = $('.pv', D), cham = matchMedia('(pointer:coarse)').matches; k.focus();
  try {
    const { L, W } = await napTV(); if (V !== v) return; const bus = v.bus = new W.EventBus(), noi = new W.PDFLinkService({ eventBus: bus, externalLinkTarget: W.LinkTarget.BLANK, externalLinkRel: 'noopener noreferrer' }), tim = new W.PDFFindController({ eventBus: bus, linkService: noi });
    const x = v.xem = new W.PDFViewer({ container: k, viewer: $('.pdfViewer', k), eventBus: bus, linkService: noi, findController: tim, annotationMode: L.AnnotationMode.ENABLE, annotationEditorMode: L.AnnotationEditorType.DISABLE, abortSignal: signal, ...(cham ? { maxCanvasPixels: 6 * 1048576 } : {}) }); noi.setViewer(x);
    bus.on('pagesinit', () => { x.currentScaleValue = v.vua = innerWidth < 900 ? 'page-width' : 'auto'; bao(''); }); bus.on('pagechanging', e => { const o = $('#ptrang'); if (V === v && o && document.activeElement !== o) o.value = o.defaultValue = e.pageNumber; }); bus.on('scalechanging', e => { if (V === v) $('.pz', D).textContent = `${Math.round(e.scale * 100)}%`; });
    const dem = e => { if (V !== v) return; const c = e.matchesCount || {}, o = $('#pdfkq'); o.textContent = !$('#pdfq').value.trim() ? '' : c.total ? `${so(c.current || 1)} / ${so(c.total)}` : e.state === 1 ? v.quet ? 'Tệp này là ảnh quét, không có chữ để tìm' : 'Không thấy' : 'Đang tìm'; }; bus.on('updatefindmatchescount', dem); bus.on('updatefindcontrolstate', dem);
    const t = v.viec = L.getDocument({ url: `/f/${r}/${i}?x`, disableStream: true, disableAutoFetch: true, rangeChunkSize: 262144, cMapUrl: `${P}cmaps/`, cMapPacked: true, standardFontDataUrl: `${P}standard_fonts/`, wasmUrl: `${P}wasm/`, iccUrl: `${P}iccs/`, verbosity: 0 }); t.onPassword = (nhan, ly) => hoiMk(v, nhan, ly === L.PasswordResponses.INCORRECT_PASSWORD);
    const d = await t.promise; if (V !== v) return; v.pdf = d; $('#ptong').textContent = so(d.numPages); const o = $('#ptrang'); o.disabled = false; o.max = d.numPages; noi.setDocument(d); x.setDocument(d);
    const ro = new ResizeObserver(() => { if (V === v && ['auto', 'page-width'].includes(x.currentScaleValue)) x.currentScaleValue = x.currentScaleValue; }); ro.observe(k); signal.addEventListener('abort', () => ro.disconnect()); /* đổi cỡ cửa sổ, xoay điện thoại */
    let du = 1; const phongQuanh = (f, x0, y0) => { du *= f; if (Math.abs(du - 1) < .03) return; x.updateScale({ drawingDelay: 300, scaleFactor: du, origin: [x0, y0] }); du = 1; };
    k.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); phongQuanh(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * .003), e.clientX, e.clientY); }, { passive: false, signal });
    new L.TouchManager({ container: k, signal, onPinching: (g, a, b) => phongQuanh(b / a, g[0], g[1]) });
    const c = await Promise.all([1, 2, 3].filter(n => n <= d.numPages).map(n => d.getPage(n).then(p => p.getTextContent()).then(z => z.items.some(q => q.str?.trim()), () => true))); v.quet = !c.includes(true);
  } catch (e) { if (V !== v) return; console.warn('[pdf]', e?.name, e?.message); v.hong = true; bao(''); $('.pv', D).innerHTML = `<div class="ph0"><p>${esc(e?.name === 'InvalidPDFException' ? 'Tệp này bị hỏng hoặc không phải PDF nên không xem được.' : e?.name ? 'Chưa mở được tệp này trong app.' : e?.message || 'Chưa mở được tệp này trong app.')}</p><button class="b p" data-a="pdftai" data-v="${r}/${i}">Tải về</button></div>`; }
};
const hoiMk = (v, nhan, sai) => { if (V !== v) return; bao(''); const k = $('.pk', D); $('.pmk', k)?.remove(); const f = document.createElement('form'); f.className = 'pmk'; f.innerHTML = `<label class="f">${sai ? 'Mật khẩu chưa đúng, gõ lại' : 'Tệp này có mật khẩu'}<input type="password" autocomplete="off" required></label><button class="b p">Mở</button>`; f.addEventListener('submit', e => { e.preventDefault(); const m = $('input', f).value; f.remove(); bao('Đang mở'); nhan(m); }); k.append(f); $('input', f).focus(); };
const phong = t => { if (!mo()?.xem?.pdfDocument) return; if (t) V.xem.updateScale({ drawingDelay: 300, steps: t }); else V.xem.currentScaleValue = V.vua; };
const timChu = (type, lui = false) => { const v = mo(); if (!v?.pdf) return; v.bus.dispatch('find', { source: v, type, query: $('#pdfq').value.trim(), caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: lui, matchDiacritics: false }); };
const moTim = hien => { const f = $('.pf', D); if (!f) return; f.hidden = !(hien ?? f.hidden); if (f.hidden) { $('#pdfq').value = ''; timChu(''); $('.pv', D).focus(); } else { $('#pdfq').focus(); $('#pdfq').select(); } };
export const AP = {
  pdfto: () => phong(1), pdfnho: () => phong(-1), pdfvua: () => phong(0), pdfxoay: () => { if (V?.xem?.pdfDocument) V.xem.pagesRotation = (V.xem.pagesRotation + 90) % 360; }, pdftim: () => moTim(), pdflui: () => timChu('again', true), pdftoi: () => timChu('again'),
  pdftai: x => { const [r, i] = x.split('/'); return taiTep(r, i, V?.j.ten); },
};
D.addEventListener('input', e => { if (e.target.id === 'pdfq') { clearTimeout(moTim.t); moTim.t = setTimeout(() => timChu(''), 250); } });
D.addEventListener('change', e => { if (e.target.id !== 'ptrang' || !V?.xem) return; const n = Math.max(1, Math.min(V.pdf.numPages, parseInt(e.target.value, 10) || V.xem.currentPageNumber)); V.xem.currentPageNumber = n; e.target.value = e.target.defaultValue = n; });
document.addEventListener('keydown', e => {
  if (!mo()) return; const x = e.target, k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey; if ((c && k === 'f') || k === 'f3') { e.preventDefault(); return $('.pf', D).hidden || k === 'f' ? moTim(true) : timChu('again', e.shiftKey); }
  if (x.id === 'pdfq') { if (k === 'enter' && !e.isComposing) { e.preventDefault(); timChu('again', e.shiftKey); } else if (k === 'escape') { e.preventDefault(); e.stopPropagation(); moTim(false); } return; } if (x.id === 'ptrang' && k === 'enter') { e.preventDefault(); x.blur(); return $('.pv', D).focus(); }
  if (x.matches('input,textarea')) return; if (['+', '=', '-', '0'].includes(k)) { e.preventDefault(); phong(k === '0' ? 0 : k === '-' ? -1 : 1); }
}, true);
