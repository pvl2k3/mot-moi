/* Dịch trong một cuộc trò chuyện: bản dịch nằm dưới từng tin, cuộc nào đã bấm Dịch thì từ đó tự dịch, và nút đổi tin đang soạn sang tiếng của bên kia.
   Mỗi cuộc nhớ tiếng của nó trên máy chủ (S.c.dich, xem lib/dich.mjs) nên sang máy khác vẫn vậy. */
import { $, D, S, ST, api, dlg, esc, ic, link, toast } from './chung.js';
import { TUDICH, TIENG, chuDich, tenTieng as ten, tiengGi, tiengO } from './tieng.js';
import { soat } from './soso.js';
import { dich1, dichMay } from './dich.js';
import { N, cuocGui, giuCho, luuNhap, neo, tinCo, veDS, veSoan } from './chat.js';
import { anMenu } from './chuot.js';
import { veCot } from './cot.js';

const NGAN = { vi: 'Việt', en: 'Anh', zh: 'Trung', ja: 'Nhật', ko: 'Hàn' };
/** Tiếng để đổi tin đang soạn sang, rỗng là cuộc này không tự dịch */
export const vietSang = c => { const n = c?.dich; return n && !n.tat && n.viet && n.viet !== n.toi ? n.viet : ''; };
/** Được nhờ máy chủ dịch cuộc này không: trợ lý được đọc, hoặc đã đồng ý riêng cho việc dịch */
const quaMayChu = c => !!ST.ai?.co && !!((c.ai && c.aai) || c.dich?.cho);
const KHONGCO = 'Máy chủ chưa có trợ lý và trình duyệt này không tự dịch được. Mở app bằng Chrome trên máy tính để dịch.';
/** Cuộc mà trợ lý không được đọc: hỏi một lần cho rõ là chữ được gửi đi đâu, đồng ý rồi mới làm tiếp */
let sauCho = null; const hoiCho = f => { sauCho = { id: S.conv, f }; dlg('Gửi chữ cho Claude để dịch?', `<p>Trợ lý đang không được đọc cuộc trò chuyện này. Muốn dịch thì app phải gửi cho Claude chữ của tin cần dịch${S.c.kin ? '' : ', kèm vài tin ngay trước để hiểu đúng ý'}.</p><p class="sm dim">Tin nước ngoài tới sau ở cuộc này cũng được dịch như vậy, cho tới khi tắt tự dịch. Ngoài việc dịch, trợ lý vẫn không đọc cuộc này.</p><div class="row"><button class="b p" data-a="dichcho">Đồng ý và dịch</button><button class="b" data-a="dong">Thôi</button></div>`); };

/* ---------- cuộc này nhớ tiếng gì ---------- */
export const nhanNho = (id, nho) => { if (S.conv !== id || S.c?.id !== id) return; const cu = S.c.dich, doi = !cu !== !nho || !!cu?.tat !== !!nho?.tat || cu?.toi !== nho?.toi || String(cu?.ho) !== String(nho?.ho); S.c.dich = nho || undefined; if (doi) { for (const m of S.tin) if (!nho || nho.tat || !m.dich || cu?.toi !== nho.toi) delete m.dich; nghi = 0; veDS(); } veNutDich(); veCot(); };
export const datNho = async (id, x) => { const { nho } = await api('dich/nho', { id, ...x }); nhanNho(id, nho); return nho; };
const baoNho = (id, nho, t) => toast(`Từ giờ tin ${ten(t)} ở đây tự dịch sang ${ten(nho.toi)}.`, null, 10_000, ['Đừng tự dịch', () => datNho(id, { bat: false }).then(() => toast('Đã tắt tự dịch ở cuộc này. Bật lại trong cột thông tin, mục Tuỳ chọn.'))]);
/** Công tắc và ô chọn tiếng ở cột thông tin */
export const batDich = (bat, ep) => { const id = S.conv; if (bat && !ep && ST.ai?.co && !quaMayChu(S.c)) { veCot(); return hoiCho(() => batDich(true, true)); } return datNho(id, { bat }); };
export const chonHo = ho => datNho(S.conv, { ho });
/** Bản trước nhớ danh sách cuộc tự dịch riêng trên từng máy, giờ chuyển lên máy chủ */
export const chuyenCu = async () => { const l = (localStorage['mm.tudich'] || '').split(' ').filter(Boolean); if (!l.length) return; for (const id of l) await api('dich/nho', { id, bat: true }).catch(() => {}); delete localStorage['mm.tudich']; };

/* ---------- bản dịch dưới tin ---------- */
const cua = m => S.dich.get(m.r) || (m.dich && !S.boDich?.has(m.r) ? { d: m.dich, tu: true } : null);
export const coDich = r => { const m = tinCo(r); return !!m && !!cua(m)?.d; };
export const duoi = m => {
  const d = cua(m); if (!d) return ''; if (d.dang) return '<div class="bub dc tu dim">Đang dịch<span class="dots"></span></div>'; if (d.loi) return `<div class="bub dc tu dim">${esc(d.loi)} <button class="lk" data-a="dichtin" data-v="${m.r}">Dịch lại</button></div>`;
  const chu = link(d.d, 0, S.conv); if (d.tu) return `<div class="bub dc tu" title="Bản dịch. Bấm chuột phải hoặc nhấn giữ để ẩn.">${chu}</div>`;
  return `<div class="bub dc"><span class="sm dim">Dịch sang ${ten(d.sang)}</span>${chu}<span class="row"><button class="lk" data-a="andich" data-v="${m.r}">Ẩn bản dịch</button>${S.c.dich?.tat && d.sang === S.c.dich.toi ? '<button class="lk" data-a="dichluon">Tự dịch cuộc này</button>' : ''}</span></div>`;
};
/** Dưới một tập ảnh chung một câu thì bản dịch chỉ hiện một lần */
export const duoiNhom = g => { const M = new Map(); for (const m of g) { const k = m.text || m.r; if (!M.get(k)) M.set(k, duoi(m)); } return [...M.values()].join(''); };
/** Tin vừa lấy lại từ máy chủ thay cho bản đang hiện: chữ còn nguyên thì giữ bản dịch đã có, chữ đã đổi thì bỏ bản dịch của câu cũ */
export const giuDich = (cu, moi) => { if (!cu || !moi || cu === moi) return moi; if (moi.dich !== undefined && S.dich.get(moi.r)?.loi) S.dich.delete(moi.r); if (chuDich(cu, S.conv) === chuDich(moi, S.conv)) { if (moi.dich === undefined && cu.dich !== undefined) moi.dich = cu.dich; } else if (!S.dich.get(moi.r)?.dang) S.dich.delete(moi.r); return moi; };
/** Vẽ lại mà chỗ đang đọc đứng yên, đang ở cuối thì vẫn ở cuối */
export const veGiu = () => { const e = $('#cuon'); if (!e) return; if (S.day || S.neo) { veDS(); if (S.neo) neo(); else e.scrollTop = e.scrollHeight; } else giuCho(veDS); };
/** hoi: chữ của từng tin lúc đem đi dịch. Trong lúc đợi mà tin bị sửa thì bản dịch này của câu cũ, bỏ. */
const chuHoi = (L, id) => new Map(L.map(m => [m.r, chuDich(m, id)]));
const ghiKq = (ds, hoi) => { const co = new Map(ds.map(x => [x.r, x])); for (const m of S.tin) { const x = co.get(m.r); if (!x || hoi.get(m.r) !== chuDich(m, S.conv)) continue; if (x.loi) S.dich.set(m.r, { loi: x.loi }); else m.dich = x.d; } };

/** Người dùng bấm dịch các tin rs */
export const dichTin = async rs => {
  const id = S.conv, c = S.c, L = rs.map(tinCo).filter(m => m && chuDich(m, id)); if (!L.length) return toast('Tin này không có chữ để dịch.'); const quen = () => { for (const m of L) if (S.dich.get(m.r)?.dang) S.dich.delete(m.r); };
  const hoi = chuHoi(L, id); for (const m of L) { S.dich.set(m.r, { dang: true }); S.boDich?.delete(m.r); } veGiu();
  try {
    let o = null, loi = null; if (quaMayChu(c)) try { o = await het(api('dich/tin', { id, r: L.map(m => m.r) }), 6e4 + [...hoi.values()].join('').length * 25); } catch (e) { loi = e; }
    if (!o) { const { toi = dich1() } = c.dich || {}, T = [...hoi.values()], sang = L.length === 1 && tiengGi(T[0]) === toi ? vietSang(c) || (toi === 'en' ? 'vi' : 'en') : toi, d = await dichMay(T, sang);
      if (!d) { if (loi) throw loi; if (S.conv === id) quen(); if (ST.ai?.co) { if (S.conv === id) { veGiu(); hoiCho(() => dichTin(rs)); } return; } throw new Error(KHONGCO); }
      o = { ds: L.map((m, i) => ({ r: m.r, sang, d: d[i] === T[i] ? '' : d[i] })) }; const t = L.length === 1 && !L[0].self && o.ds[0].d && sang === toi && tiengO(T[0], c.dich?.ho); if (t && c.type < 2 && !c.dich?.tat && !c.dich?.ho?.includes(t)) Object.assign(o, await api('dich/nho', { id, them: t }).catch(() => ({}))); }
    if (S.conv !== id) return; const { nho } = o; if (nho) nhanNho(id, nho); const tuDong = nho && !nho.tat; quen();
    for (const x of o.ds) { const m = tinCo(x.r); if (!m || hoi.get(x.r) !== chuDich(m, id)) continue; if (x.loi) S.dich.set(x.r, { loi: x.loi }); else if (tuDong && x.sang === nho.toi) { S.dich.delete(x.r); m.dich = x.d; } else if (x.d) S.dich.set(x.r, { d: x.d, sang: x.sang }); else S.dich.delete(x.r); }
    if (o.ds.length && o.ds.every(x => !x.d && !x.loi)) toast('Tin này đã đúng tiếng cần dịch.'); else if (o.moi) baoNho(id, nho, o.moi); nghi = 0;
  } finally { if (S.conv === id) { quen(); veGiu(); } }
};

/* ---------- tự dịch những tin đang nằm trên màn hình ---------- */
let dang = '', nghi = 0, hTu = 0, daBao = 0;
const canDich = m => m && !m.self && !m.del && m.dich === undefined && TUDICH.has(m.kind) && !S.dich.has(m.r) && !S.boDich?.has(m.r) && S.c.dich.ho?.includes(tiengO(chuDich(m, S.conv), S.c.dich.ho));
/** Tin nằm trong khung nhìn, hơn ra mỗi phía một màn, từ dưới lên */
export const trongMan = () => { const e = $('#cuon'), u = $('.ms'); if (!e || !u) return []; const k = e.getBoundingClientRect(), L = []; if (!k.height) return L; /* khung chat đang giấu thì chỗ nào đo cũng ra 0, tưởng cả trăm tin đều nằm trên màn hình */ for (let x = u.lastElementChild; x; x = x.previousElementSibling) { const b = x.getBoundingClientRect(); if (b.top > k.bottom + k.height) continue; if (b.bottom < k.top - k.height) break; if (x.dataset.r) L.push(...x.dataset.r.split(' ').reverse().map(Number)); } return L; };
const chay = async () => {
  const id = S.conv, n = S.c?.dich; if (dang === id || !n || n.tat || S.tai || S.c.id !== id || document.hidden || Date.now() < nghi) return; const may = quaMayChu(S.c), M = new Map(S.tin.map(m => [m.r, m])), L = trongMan().map(r => M.get(r)).filter(canDich).slice(0, 8); if (!L.length) return;
  dang = id; const hoi = chuHoi(L, id); for (const m of L) S.dich.set(m.r, { dang: true }); veGiu(); let loi = ''; const quen = () => { for (const m of L) if (S.dich.get(m.r)?.dang) S.dich.delete(m.r); };
  try {
    if (may) { const o = await het(api('dich/tin', { id, r: L.map(m => m.r), tu: true }), 12e4); if (S.conv !== id) return; quen(); if (o.nghi) { nghi = Date.now() + 6e5; if (Date.now() - daBao > 36e5) { daBao = Date.now(); toast(o.nghi.han ? 'Gói Claude sắp hết hạn mức nên tạm ngưng tự dịch. Bấm Dịch vào từng tin thì vẫn được.' : 'Hôm nay app đã tự dịch rất nhiều nên tạm ngưng cho đỡ tốn hạn mức. Bấm Dịch vào từng tin thì vẫn được.', null, 9000); } } else ghiKq([...L.map(m => ({ r: m.r, d: '' })), ...o.ds], hoi); }
    else { const T = [...hoi.values()], d = await dichMay(T, n.toi); if (S.conv !== id) return; quen(); if (d) ghiKq(L.map((m, i) => ({ r: m.r, d: d[i] === T[i] ? '' : d[i] })), hoi); else nghi = Date.now() + 6e5; }
  } catch (e) { nghi = Date.now() + 6e4; loi = e.message; } finally { if (dang === id) dang = ''; if (S.conv === id) { quen(); if (loi) S.dich.set(L[0].r, { loi }); veGiu(); } } if (S.conv === id && !loi) tuDich(60);
};
/** Gọi mỗi khi khung tin đổi hay người dùng cuộn */
export const tuDich = (ms = 80) => { if (!S.c?.dich || S.c.dich.tat) return; clearTimeout(hTu); hTu = setTimeout(chay, ms); };
document.addEventListener('visibilitychange', () => tuDich());

/* ---------- đổi tin đang soạn sang tiếng của bên kia ---------- */
/* n.dich: { goc: câu gốc, cu, st: nguyên chữ và kiểu chữ trong ô lúc bấm, sang, ra: bản dịch lúc vừa đổi, nguoc: { s: chữ đã dịch ngược, d } }. n.dangDich: { cu, luc } trong lúc đợi. */
/** Nháp lấy từ máy chủ về: câu gốc đi kèm nếu có */
export const tuNhap = d => (d?.dich ? { ...d.dich, goc: d.dich.cu.trim(), st: d.dich.st || [] } : undefined);
/** Ô soạn giờ đã là một câu khác hẳn (xoá trắng, hay viết lại bằng tiếng mình) thì câu gốc của bản dịch trước không còn dính gì tới nó */
const khacCau = (n, x) => { const t = n.chu.trim(); return !t || (n.chu !== x.ra && tiengGi(t) === (S.c.dich?.toi || dich1()) && x.sang !== tiengGi(t)); };
/** Nút cạnh nút gửi, và dải nằm trên ô soạn sau khi đã đổi: câu gốc, chỗ số bị lệch so với chữ đang có trong ô, dịch ngược để kiểm */
export const veNutDich = () => {
  const b = $('#nutdich'), e = $('#dichs'); if (!b || !e) return; const n = N(), k = vietSang(S.c); if (n.dich && khacCau(n, n.dich)) delete n.dich; if (n.dangDich && n.chu !== n.dangDich.cu) n.dangDich = null; const x = n.dich, chu = n.chu.trim();
  b.hidden = !k; b.classList.toggle('dang', !!n.dangDich); if (n.dangDich) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
  if (k && b.dataset.v !== k) { b.dataset.v = k; b.innerHTML = `${ic('dich')}<span>${NGAN[k]}</span>`; const t = `Đổi tin đang soạn sang ${ten(k)} (Alt+T)`; b.title = t; b.setAttribute('aria-label', t); }
  let h = ''; if (x) { const { mat, them } = soat(x.goc, chu, n.tag.map(y => y.ten)), lech = [...mat.map(s => `“${esc(s)}” ở câu gốc không thấy trong bản dịch`), ...them.map(s => `bản dịch có thêm số “${esc(s)}”`)], ng = x.nguoc?.s === chu ? x.nguoc.d : ''; h = `<div class="tl dcs">${ic('dich')}<span class="grow"><b>Đã đổi sang ${ten(x.sang)}</b><span class="goc" title="${esc(x.goc)}">Câu gốc: ${esc(x.goc)}</span>${lech.length ? `<span class="warn">Kiểm lại số: ${lech.slice(0, 6).join('; ')}.</span>` : ''}${ng ? `<span class="nguoc">Dịch ngược lại: ${esc(ng)}</span>` : ''}</span><span class="nutd">${ng ? '' : `<button type="button" class="lk" data-a="dichnguoc"${x.dangNguoc ? ' disabled' : ''}>${x.dangNguoc ? 'Đang dịch ngược' : 'Dịch ngược để kiểm'}</button>`}<button type="button" class="lk" data-a="dichgoc">Lấy lại câu gốc</button></span></div>`; } if (e.h !== h) { e.innerHTML = h; e.h = h; }
};
const het = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(ko, ms, new Error('Chờ lâu quá mà chưa dịch xong, thử lại giúp.')))]);
export const dichSoan = async sang => {
  const id = cuocGui(), n = N(id), cu = n.chu, kc = n.st, c = S.c, { sua } = n; if (n.doan) throw new Error('Đang tải phần còn lại của tin nháp, đợi một chút rồi bấm lại.');
  if (n.dangDich) { if (Date.now() - n.dangDich.luc < 700 /* bấm đúp */) return; n.dangDich = null; veNutDich(); return toast('Đã thôi dịch.'); } if (!cu.trim()) { $('#draft')?.focus(); return toast('Soạn tin trước rồi mới dịch.'); } if (tiengGi(cu) === sang && sang !== 'en') return toast(`Tin này đã là ${ten(sang)} rồi.`);
  const lan = (n.dangDich = { cu, luc: Date.now() }), con = () => N(id) === n && n.dangDich === lan && n.chu === cu && n.sua === sua; veNutDich(); let o = null, loi = null, bo = false;
  try { if (quaMayChu(c)) try { o = await het(api('dich/soan', { id, chu: cu, sang }), 45_000 + cu.length * 25); } catch (e) { loi = e; } if (!o && con()) { const d = await dichMay([cu.trim()], sang); if (d) o = { d: d[0] }; } } finally { bo = !con(); if (n.dangDich === lan) n.dangDich = null; if (S.conv === id) veNutDich(); }
  if (o?.nho) nhanNho(id, o.nho); if (bo) return S.conv === id && N(id) === n && n.chu !== cu && n.chu.trim() ? toast('Chữ trong ô soạn vừa đổi nên chưa thay. Bấm dịch lại giúp.') : undefined; if (!o) { if (loi) throw loi; if (!ST.ai?.co) throw new Error(KHONGCO); return S.conv === id && hoiCho(() => dichSoan(sang)); }
  if (o.d.trim() === cu.trim()) return toast(`Tin này đã là ${ten(sang)} rồi.`);
  Object.assign(n, { chu: o.d, st: [], dich: { ...(n.dich?.ra === cu ? { goc: n.dich.goc, cu: n.dich.cu, st: n.dich.st } : { goc: cu.trim(), cu, st: kc }), sang, ra: o.d } }); luuNhap(id); if (S.conv === id) { veSoan(); $('#draft')?.focus(); } if (o.moi) baoNho(id, o.nho, o.moi);
};
export const ADC = {
  dichcho: async () => { const x = sauCho; sauCho = null; D.close(); if (!x || S.conv !== x.id) return; await datNho(x.id, { cho: true }); return x.f(); }, dichluon: () => datNho(S.conv, { bat: true }),
  dichgui: x => dichSoan(x), dichsoan: () => { anMenu(); if (!$('#draft').value.trim()) return toast('Soạn tin trước rồi mới dịch.'); dlg('Dịch tin đang soạn', `<div class="row wrap">${Object.entries(TIENG).map(([k, t]) => `<button class="b${k === vietSang(S.c) ? ' p' : ''}" data-a="dichsoan2" data-v="${k}">${t}</button>`).join('')}</div>`); }, dichsoan2: x => { D.close(); return dichSoan(x); },
  dichgoc: () => { const id = S.conv, n = N(), x = n.dich; if (!x) return; const { chu, st } = n; Object.assign(n, { chu: x.cu, st: x.st, dich: undefined }); veSoan(); luuNhap(); $('#draft')?.focus(); if (chu !== x.ra) toast('Đã lấy lại câu gốc.', () => { if (S.conv !== id || N() !== n || n.chu !== x.cu) return toast('Ô soạn đã đổi nên không hoàn tác được nữa.'); Object.assign(n, { chu, st, dich: x }); veSoan(); luuNhap(); }); },
  dichnguoc: async () => { const id = S.conv, n = N(), x = n.dich, chu = n.chu.trim(); if (!x || x.dangNguoc) return; x.dangNguoc = true; veNutDich(); try { const toi = S.c.dich?.toi || dich1(), d = quaMayChu(S.c) ? (await het(api('dich', { ds: [chu], sang: toi, conv: id, moi: true }), 45_000 + chu.length * 25)).ds : await dichMay([chu], toi); if (!d) throw new Error(KHONGCO); x.nguoc = { s: chu, d: d[0] }; } finally { x.dangNguoc = false; if (S.conv === id) veNutDich(); } },
  andich: x => { anMenu(); S.dich.delete(Number(x)); (S.boDich ??= new Set()).add(Number(x)); veDS(); },
};
