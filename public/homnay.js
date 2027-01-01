/* Hôm nay: trang mở ra là biết phải làm gì. Trái là việc, giữa là người thật sự đang đợi trả lời, phải là lịch.
   Mỗi phần chỉ hiện vài dòng gấp nhất, còn lại gập vào một nút. Bấm vào một việc thì chi tiết mở ngay dưới dòng đó. */
import { $, H, MAIN, NHAN, ST, THU, acc, canVao, nutNoi, api, av, avThu, bieu, bieuH, cho, day0, dlg, dm, dmy, esc, goi, hash, dauTk, hm, ic, lam, nam, nut, p2, so, soThuHong, tm, tmf, toast } from './chung.js';
import { anMenu, menu } from './chat.js';
import { ngayThat } from './gio.js';
import { hen, moNhac } from './nhac.js';
import { baoKho } from './tele.js';
import { nutKem } from './kemhoi.js';
import { homSN } from './sinhnhat.js';
import { chiTiet, chuCho, chuHan, chuNgay as chuDoi, dongNgo, nhomV, noiV, nutViec, tre } from './viec.js';

/** Mỗi phần hiện sẵn bấy nhiêu dòng */
const VUA = { lam: 5, nay: 6, tre: 3, toi: 3, cho: 8, biet: 3 };
let HOME = null, TIN = new Map(), dangLay = false, NHE = null;
const X = { id: '', the: 'viec', mo: new Set() }, iso = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const xoaHome = () => { HOME = null; TIN = new Map(); NHE = null; Object.assign(X, { id: '', the: 'viec', mo: new Set() }); };

/* ---------- dòng báo ---------- */
const tdHtml = () => {
  const n = ST.nhap, t = ST.tele, o = []; if (n.st === 'dang') o.push(`Đang nhập tin từ kho của bot: ${so(n.n)} dòng.`); if (n.st === 'loi') o.push(`<span class="warn">Không nhập được kho của bot: ${esc(n.loi)}</span>`); if (n.loi && n.st !== 'loi') o.push('<span class="warn">Đang không đọc được kho của bot, tin mới của Zalo đi qua bot có thể chưa về.</span>');
  if (t && !t.xong) o.push(t.loi ? `<span class="warn">Chưa đọc hết nhóm Telegram: ${esc(t.loi)}</span>` : `Đang đọc lại nhóm Telegram để lấy tin cũ: ${so(Object.values(t.dem).reduce((a, b) => a + b, 0))} trên ${t.tong ? so(t.tong) : '...'} tin.`);
  const bk = baoKho(); if (bk) o.push(`<span class="warn">${esc(bk.t)}</span> <button class="b" data-a="${bk.a}" data-v="${bk.v}">${bk.n}</button>`);
  for (const a of ST.accs) if (['dut', 'loi'].includes(a.tt?.st) && a.tt.loi && !(bk && bk.v === a.id)) o.push(`<span class="warn">${esc(a.name)}: ${esc(a.tt.loi)}</span>${(canVao(a) || a.tt.tay || a.tt.st === 'loi' ? nutNoi(a) : []).map(([k, t]) => ` <button class="b" data-a="${k}" data-v="${a.id}">${t}</button>`).join('')}`); return o.map(x => `<p>${x}</p>`).join('');
};
export const tienDo = () => { const e = $('#td'); if (e) thay(e, tdHtml()); };
/** Chỉ vẽ lại phần có đổi, để không mất chỗ đang cuộn, ô đang gõ và nút đang chọn */
const thay = (e, h) => {
  if (e.cu === h) return; e.cu = h; const f = e.contains(document.activeElement) ? document.activeElement : null, k = f?.dataset.a && `[data-a="${f.dataset.a}"][data-v="${CSS.escape(f.dataset.v || '')}"]`, mo = new Set([...e.querySelectorAll('details[open][id]')].map(d => d.id)), y = e.scrollTop;
  e.innerHTML = h; for (const i of mo) { const d = document.getElementById(i); if (d) d.open = true; } e.scrollTop = y; if (k) $(k, e)?.focus({ preventScroll: true });
};

/* ---------- danh sách việc ---------- */
const UT = { tien: 0, mua: 1, uu: 2 }, xep = (a, b) => (UT[a.nhom] ?? 3) - (UT[b.nhom] ?? 3) || (a.due || '9999').localeCompare(b.due || '9999') || b.created - a.created;
const NHOM = [['lam', 'Làm trước'], ['may', 'App tự bỏ vì thấy đã xong'], ['nay', 'Hạn hôm nay'], ['tre', 'Quá hạn'], ['toi', 'Việc tự thêm'], ['doi', 'Đang chờ người khác'], ['xong', 'Đã xong hôm nay']];
/** Bước của bản nhắc mà app thấy đã làm xong, trong khi cả việc thì còn dài. Việc đã đóng hẳn thì khỏi kể bước. */
const buocX = () => (HOME.nhac?.buoc || []).filter(b => !HOME.xong.some(v => v.id === b.id)).map((b, i) => ({ id: `b${i}:${b.id}`, goc: b.id, st: 'xong', title: b.viec, dong: b.ts, dongboi: 'may', ly: b.ly, bc: b.bc, src: b.src, buoc: 1 }));
/** may: việc app tự đóng hôm nay và hôm qua, có tin làm căn cứ để xem lại, kể cả từng bước của bản nhắc. doi: phần của mình đã xong, đang tới lượt người khác. Việc nào không nằm trong các nhóm này thì chưa gấp, xem ở trang Việc */
const chia = () => {
  const G = Object.fromEntries(NHOM.map(([k]) => [k, []])), Q = new Map((HOME.nhac?.quyet || []).filter(q => q.v?.st === 'mo').map(q => [q.id, q])); let sau = 0;
  for (const q of Q.values()) G[q.v.cho ? 'doi' : 'lam'].push(q.v); for (const v of HOME.viec) { if (Q.has(v.id)) continue; if (v.cho) { G.doi.push(v); continue; } const t = tre(v); if (t === 0) G.nay.push(v); else if (t > 0) G.tre.push(v); else sau++; }
  G.nay.sort(xep); G.tre.sort((a, b) => (UT[a.nhom] ?? 3) - (UT[b.nhom] ?? 3) || b.due.localeCompare(a.due)); // trễ lâu quá thì thường đã nguội, để xuống dưới
  G.toi = HOME.nv.filter(v => !v.at); G.doi.sort((a, b) => a.cho.tu - b.cho.tu); // chờ lâu nhất lên đầu, đó là việc nên nhắc lại
   G.may = [...HOME.xong.filter(v => v.dongboi === 'may'), ...buocX()].sort((a, b) => (b.dong || 0) - (a.dong || 0)); G.xong = HOME.xong.filter(v => v.dongboi !== 'may' && v.dong >= day0(Date.now())); return { G, Q, sau };
};
const hanQ = q => esc(ngayThat(q.han, HOME.nhac?.ts)), tenV = (v, q) => q?.viec || v.title, hanV = (v, q) => (q?.han && !v.doi ? `<span class="${tre(v) === null || tre(v) >= 0 ? 'han' : ''}">${hanQ(q)}${tre(v) > 0 ? `, trễ ${tre(v)} ngày` : ''}</span>` : chuHan(v));
/** Hạn thật ngắn để liếc là hiểu */
const hanGon = (v, q) => { const t = tre(v); return t > 0 ? `<span class="han">Trễ ${t} ngày</span>` : t === 0 ? '<span class="nayh">Hôm nay</span>' : t === null ? (q?.han ? `<span class="dim">${hanQ(q)}</span>` : '') : `<span class="dim">${t === -1 ? 'Ngày mai' : `${THU[new Date(`${v.due}T00:00:00`).getDay()]} ${dm(`${v.due}T00:00:00`)}`}</span>`; };
const hang = (v, q) => {
  const mo = v.st === 'mo', on = X.id === v.id, ai = v.who || v.convname; return `<li class="hnv${mo ? '' : ' xg'}${on ? ' on' : ''}"${v.conv ? ` data-mo="${esc(v.conv)}${v.r ? `~${v.r}` : ''}"` : ''}><button class="tron" data-a="${mo ? 'vxong' : v.buoc ? 'vchua' : 'vmo'}" data-v="${esc(v.goc || v.id)}" aria-label="${mo ? 'Đánh dấu xong' : 'Mở lại'}: ${esc(tenV(v, q))}" title="${mo ? 'Xong' : 'Mở lại việc này'}">${ic(v.st === 'bo' ? 'x' : 'an')}</button>
  <button class="hnn" data-a="hnchon" data-v="${esc(v.id)}" aria-expanded="${on}"><b>${esc(tenV(v, q))}</b><span class="vm">${v.cho ? chuCho(v) : mo ? hanGon(v, q) : `<span class="dim">${v.dongboi === 'may' ? `App bỏ lúc ${hen(v.dong)}` : `${v.st === 'bo' ? 'Bỏ' : 'Xong'} lúc ${hm(v.dong)}`}</span>`}${v.dongboi === 'may' && v.ly ? `<span class="dim hnly">${esc(v.ly)}</span>` : ai && !v.cho ? `<span class="dim mot">${esc(ai)}</span>` : ''}${v.cho ? '' : chuDoi(v)}</span></button>
  ${mo ? `<span class="hnx">${v.cho ? nut('vchua', 'thuhoi', 'Không phải chờ, tới lượt mình làm', v.id) : ''}${nut('hndoi', 'lich', 'Dời hạn', v.id)}${nut('vnhac', 'gio', 'Hẹn giờ nhắc', v.id)}${nut('vbo', 'x', 'Bỏ, không làm nữa', v.id)}</span>` : ''}${v.ngo ? `<div class="hnct hnngo">${dongNgo(v)}</div>` : ''}${on ? `<div class="hnct">${ct(v, q)}</div>` : ''}</li>`;
};
const hangToi = v => `<li class="hnv"><button class="tron" data-a="nvxong" data-v="${v.id}" aria-label="Đánh dấu xong: ${esc(v.chu)}" title="Xong">${ic('an')}</button><button class="hnn" data-a="hnsua" data-v="${v.id}"><b>${esc(v.chu)}</b><span class="vm"><span class="dim">Chưa đặt giờ nhắc</span></span></button></li>`;
const lauQ = l => l.filter(v => Date.now() - v.cho.tu > 3 * 864e5).length;
/** Nút hiện thêm hoặc gập lại một phần */
const them = (k, n, chu) => (n > 0 || X.mo.has(k) ? `<button class="b q hnthem" data-a="hnmo" data-v="${k}" aria-expanded="${X.mo.has(k)}">${X.mo.has(k) ? 'Thu gọn' : chu}</button>` : '');
const dsHtml = ({ G, Q, sau }) => {
  const o = [], dong = (k, l) => l.map(v => (k === 'toi' ? hangToi(v) : hang(v, Q.get(v.id)))).join('');
  for (const [k, t] of NHOM) {
    const l = G[k]; if (!l.length) continue; if (k === 'xong' || k === 'may' || k === 'doi') { o.push(`<section class="hng xong" id="hng-${k}">${X.mo.has(k) ? `<div class="hngh"><h2>${t}</h2><span class="dim">${so(l.length)}</span></div><ul>${dong(k, l)}</ul>` : ''}${them(k, l.length, k === 'doi' ? `${so(l.length)} việc xong phần mình, đang chờ người khác${lauQ(l) ? `, ${so(lauQ(l))} việc chờ hơn 3 ngày` : ''}` : k === 'may' ? `App tự bỏ ${so(l.length)} việc vì thấy đã xong, bấm để xem lại` : `Đã xong ${so(l.length)} việc hôm nay`)}</section>`); continue; }
    const mo = X.mo.has(k), h = mo ? l : l.slice(0, VUA[k]); o.push(`<section class="hng ${k}" id="hng-${k}"><div class="hngh"><h2>${t}</h2><span class="dim">${so(l.length)}</span>${k === 'tre' && l.length > 1 && mo ? '<button class="b q" data-a="hndoihet" data-v="">Dời hết</button>' : ''}</div><ul>${dong(k, h)}</ul>${l.length > VUA[k] ? them(k, l.length - VUA[k], `Xem thêm ${so(l.length - VUA[k])} việc`) : ''}</section>`);
  }
  const co = G.lam.length + G.nay.length + G.tre.length + G.toi.length; return `${co ? '' : `<div class="trong2">${ic('viec')}<p>Hôm nay không còn việc nào gấp.</p></div>`}${o.join('')}${sau ? `<button class="b q hnsau" data-a="xemviec">Còn ${so(sau)} việc chưa gấp, mở trang Việc ${ic('xuong')}</button>` : ''}`;
};

/* ---------- chi tiết một việc ---------- */
const rsV = (v, q) => (q?.src?.length ? q.src : v.src || []).map(s => s.r).filter(Boolean).slice(0, 6).concat(!q?.src?.length && !v.src?.length && v.r ? [v.r] : []);
/** Tin mà app dựa vào để nói việc này xong rồi */
const canCu = v => [...new Set((v.st === 'mo' ? [v.ngo, v.cho, v.ngay].flatMap(o => o?.bc || []) : v.bc || []).map(s => s.r))].slice(0, 6);
const chuTin = m => bieu([m.kind !== 'text' && NHAN[m.kind] ? `[${NHAN[m.kind]}${m.tep ? `: ${m.tep}` : ''}]` : '', (m.text === m.tep ? '' : m.text) || m.chu || ''].filter(Boolean).join(' '), m.conv).trim() || 'Tin không có chữ';
const trich = r => { const m = TIN.get(r); if (!m) return m === null ? '' : '<li class="dim sm">Đang lấy tin gốc</li>'; const ai = m.self ? 'Bạn' : m.who || m.ten; return `<li><button data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}" title="Mở tin này trong cuộc trò chuyện"><span class="hnai">${dauTk(acc(m.acc))}<b>${esc(ai)}</b>${ai === m.ten ? '' : `<span class="dim mot">${esc(m.ten)}</span>`}<span class="dim">${tmf(m.ts)}</span></span><span class="hntr">${esc(chuTin(m))}</span></button></li>`; };
const ct = (v, q) => {
  const mo = v.st === 'mo', nen = v.cho ? '' : q?.nen || v.nen, cc = canCu(v), rs = rsV(v, q), tg = rs.filter(r => !cc.includes(r)).map(trich).join(''), co = tg !== '', du = !co && rs.some(r => cc.includes(r)); // tin gốc không còn trong kho thì dùng câu đã chép ở việc
  return `<article class="hnk1"><div class="row wrap vnut">${mo ? `<button class="b p" data-a="vxong" data-v="${esc(v.id)}">${ic('an')}Xong</button><button class="b" data-a="hndoi" data-v="${esc(v.id)}">${ic('lich')}Dời hạn</button><button class="b" data-a="vnhac" data-v="${esc(v.id)}">${ic('gio')}Hẹn nhắc</button><button class="b" data-a="vbo" data-v="${esc(v.id)}">Bỏ</button>${v.cho ? `<button class="b" data-a="vchua" data-v="${esc(v.id)}">${ic('thuhoi')}Tới lượt mình làm</button>` : ''}` : v.buoc ? `<button class="b" data-a="vchua" data-v="${esc(v.goc)}">${ic('thuhoi')}Mở lại</button>` : nutViec(v)}</div>
  ${v.cho?.ly ? `<div><h3>Vì sao đang chờ</h3><p>${esc(v.cho.ly)}</p></div>` : ''}${v.ngay ? `<div><h3>Hạn đã đổi</h3><p>${chuDoi(v)}</p></div>` : ''}${!mo && v.ly ? `<div><h3>${v.dongboi === 'may' ? v.buoc ? 'Vì sao app coi bước này là xong' : 'Vì sao app bỏ việc này' : 'Lý do đóng'}</h3><p>${esc(v.ly)}</p></div>` : ''}${cc.length ? `<div><h3>Tin làm căn cứ</h3><ul class="hntg">${cc.map(trich).join('')}</ul></div>` : ''}${mo && !v.cho && q?.vi ? `<div><h3>Vì sao</h3><p>${esc(q.vi)}</p></div>` : ''}${mo && nen ? `<div class="tip"><h3>Nên làm</h3><p>${esc(nen)}</p></div>` : ''}
  ${du ? '' : co || v.quote ? `<div><h3>Tin gốc</h3><ul class="hntg">${co ? tg : `<li><${v.conv ? `button data-a="mo" data-v="${esc(v.conv)}" title="Mở cuộc trò chuyện"` : 'div'}><span class="hnai">${ic(/^m\d/.test(v.conv || '') ? 'mail' : 'zalo')}<b>${esc(v.who || v.convname || 'Không rõ người gửi')}</b>${v.convname && v.convname !== v.who ? `<span class="dim mot">${esc(v.convname)}</span>` : ''}</span><span class="hntr">${bieuH(v.quote, v.conv)}</span></${v.conv ? 'button' : 'div'}></li>`}</ul></div>` : v.conv ? `<p>${noiV(v)}</p>` : ''}
  ${v.buoc ? '' : `<div class="vm">${nhomV(v)}${mo ? hanV(v, q) : ''}${v.doi && !v.ngay ? '<span class="dim">đã dời trong app</span>' : ''}</div>${chiTiet(v, tenV(v, q))}`}</article>`;
};
/** Lấy chữ của tin gốc cho việc đang mở, mỗi tin chỉ hỏi máy chủ một lần */
const napTin = async rs => { const t = rs.filter(r => !TIN.has(r)); if (!t.length || dangLay) return; dangLay = true; try { const { ds } = await api(`trich?r=${t.join(',')}`); for (const r of t) TIN.set(r, null); for (const m of ds) TIN.set(m.r, m); } catch { for (const r of t) TIN.set(r, null); } finally { dangLay = false; } if (HOME && $('.hn')) ve(); };

/* ---------- người đang đợi trả lời ---------- */
const hangCho = (c, k) => `<li><button class="hnl" data-a="mo" data-v="${esc(c.id)}"${c.yr ? ` data-r="${c.yr}"` : ''}>${c.khach ? avThu(c.khach, ' m') : av(c, ' m')}<span class="grow"><span class="hnl1">${dauTk(acc(c.acc))}<b class="mot">${esc(c.khach || c.name)}</b><span class="dim">${cho(c.moc)}</span></span><span class="hny">${c.khach && (c.y || c.last) !== c.name ? `<span class="dim">${esc(c.name)}: </span>` : ''}${c.yai && c.yai !== c.khach && c.type ? `<span class="dim">${esc(c.yai)}: </span>` : ''}${bieuH(c.y || c.last, c.id)}</span></span></button>${k ? nut('hncan', 'traloi', 'Cuộc này cần trả lời, đưa lên trên', c.id) : nut('hncho', 'an', 'Xong rồi, bỏ khỏi danh sách', c.id)}</li>`;
const choHtml = () => {
  const l = HOME.cho, mo = X.mo.has('cho'), h = mo ? l : l.slice(0, VUA.cho), n2 = ST.dem.cho2, n3 = ST.dem.cho3, phan = (k, n, chu, ds) => (n ? `<section class="hnphu"><button class="hngap" data-a="hnmo" data-v="${k}" aria-expanded="${X.mo.has(k)}">${ic('xuong')}<span>${chu}</span></button>${X.mo.has(k) ? (ds ? `<ul class="hncl">${ds.map(c => hangCho(c, 1)).join('')}</ul>` : '<p class="sm dim">Đang mở</p>') : ''}</section>` : '');
  return `<div class="hngh"><h2>Chờ ${esc(goi())} trả lời</h2><span class="dim">${so(ST.dem.cho)}</span>${HOME.xetCho ? '<span class="sm dim hnxet" role="status">Trợ lý đang lọc lại</span>' : ''}</div>${l.length ? `<ul class="hncl">${h.map(c => hangCho(c)).join('')}</ul>${l.length > VUA.cho ? them('cho', l.length - VUA.cho, `Xem thêm ${so(l.length - VUA.cho)} người`) : ''}` : `<div class="trong2">${ic('an')}<p>Không ai đang đợi trả lời.</p></div>`}${phan('cho2', n2, `${so(n2)} cuộc nên xem, không cần trả lời`, HOME.cho2)}${phan('cho3', n3, `${so(n3)} cuộc khỏi để ý`, NHE)}`;
};

/* ---------- lịch và chuyện nên biết ---------- */
const lichHtml = () => {
  const n = Date.now(), L = [...HOME.nv.filter(v => v.at && v.at < day0(n) + 864e5).map(v => ({ ...v, k: 'nv' })), ...HOME.hen.map(h => ({ ...h, k: 'hen' }))].sort((a, b) => a.at - b.at), B = HOME.nhac?.biet || [], b = X.mo.has('biet') ? B : B.slice(0, VUA.biet);
  const luc = v => (v.at < day0(n) ? hen(v.at).replace(/^(\S+) /, '$1<br>') : hm(v.at)), dong = v => `<li class="${v.k === 'nv' && v.at < n ? 'qua' : ''}"><span class="hngio">${luc(v)}</span>${v.k === 'nv' ? `<button class="tron" data-a="nvxong" data-v="${v.id}" aria-label="Đánh dấu xong: ${esc(v.chu)}" title="Xong">${ic('an')}</button><button class="grow" data-a="hnsua" data-v="${v.id}"><b>${esc(v.chu)}</b>${v.at < n ? '<span class="sm han">Quá giờ</span>' : ''}</button>` : `<span class="tron tinh">${ic('gui')}</span><button class="grow" data-a="mo" data-v="${esc(v.conv)}"><b>${esc(v.text || 'Tệp đính kèm')}</b><span class="sm dim">Tự gửi cho ${esc(v.ten)}</span></button>`}</li>`;
  const bay = `<li class="hnbay" aria-hidden="true"><span class="hngio">${hm(n)}</span><i></i></li>`, i = L.findIndex(v => v.at > n);
  return `<section><div class="hngh"><h2>Lịch hôm nay</h2><button class="b q" data-a="nhachen">Nhắc hẹn</button></div>${L.length ? `<ul class="hnlich">${(i < 0 ? [...L.map(dong), bay] : [...L.slice(0, i).map(dong), bay, ...L.slice(i).map(dong)]).join('')}</ul>` : '<p class="sm dim">Hôm nay chưa hẹn giờ việc nào.</p>'}</section>${homSN(HOME.sinh)}
  ${B.length ? `<section><div class="hngh"><h2>Nên biết</h2></div><ul class="hnbiet">${b.map(b => `<li><p>${esc(b.y)}</p>${[...new Map((b.src || []).map(s => [s.conv, s])).values()].slice(0, 1).map(s => `<button class="src nho" data-a="mo" data-v="${esc(s.conv)}" data-r="${s.r}">${dauTk(acc(s.acc))}<span>${esc(s.ten)}, ${tm(s.ts)}</span></button>`).join('')}</li>`).join('')}</ul>${B.length > VUA.biet ? them('biet', B.length - VUA.biet, `Xem thêm ${so(B.length - VUA.biet)} tin`) : ''}</section>` : ''}`;
};

/* ---------- đầu trang và bản nhắc ---------- */
const tomHtml = G => {
  const n = [['cho', ST.dem.cho, `người đợi ${esc(goi())} trả lời`], ['nay', HOME.viec.filter(v => !v.cho && tre(v) === 0).length, 'việc hạn hôm nay'], ['tre', HOME.viec.filter(v => !v.cho && tre(v) > 0).length, 'việc quá hạn']].filter(x => x[1]);
  if (soThuHong()) n.push(['', soThuHong(), 'thư chưa gửi được']);
  return n.length ? n.map(([k, c, t]) => `<button data-a="${k ? 'hntoi' : 'thunhap'}" data-v="${k}"><b${k === 'tre' || !k ? ' class="han"' : ''}>${so(c)}</b> ${t}</button>`).join('<span class="dim">, </span>') : `<span class="dim">${G.xong.length ? `Đã xong ${so(G.xong.length)} việc, không` : 'Không'} còn gì gấp.</span>`;
};
const nhacHtml = () => {
  const k = HOME.nhac, d = HOME.dangNhac, nutS = (t, p) => `<button class="b${p ? ' p' : ' q'}" data-a="nhac" data-v=""${d ? ' disabled' : ''}>${d ? 'Đang soạn, mất vài phút' : t}</button>`;
  if (!k) return `<div class="row wrap"><p class="grow">${ST.ai.co ? 'Trợ lý đọc tin 24 giờ qua rồi chỉ ra việc cần làm trước.' : 'Máy chủ chưa có Claude nên trợ lý chưa soạn bản nhắc được.'}</p>${ST.ai.co ? nutS('Soạn bản nhắc', true) : ''}</div>`;
  const b = k.buoc?.length || 0, n = k.quyet.length + b, x = k.quyet.filter(q => q.v && (q.v.st !== 'mo' || q.v.cho)).length + b, mo = X.mo.has('tom'); return `<button class="hntom${mo ? ' mo' : ''}" data-a="hnmo" data-v="tom" aria-expanded="${mo}" title="${mo ? 'Thu gọn' : 'Xem hết'}">${esc(k.tom)}</button><div class="row"><span class="sm dim grow">Trợ lý soạn ${tmf(k.ts)}${x ? `, đã xong ${so(x)} trên ${so(n)} việc` : ''}${HOME.docTin?.lan > k.ts ? `. Đọc tin mới lúc ${hen(HOME.docTin.lan)}` : ''}</span>${nutS('Soạn lại', false)}</div>`;
};

const khung = () => {
  const n = new Date(), hr = n.getHours();
  MAIN.innerHTML = `<div class="hn"><header class="hnt"><div class="hntt"><h1>Chào buổi ${hr < 11 ? 'sáng' : hr < 14 ? 'trưa' : hr < 18 ? 'chiều' : 'tối'}, ${esc(goi())}</h1><span class="dim">${THU[n.getDay()]}, ${dmy(n)}</span></div><p class="hns" id="hns"></p><form class="hnh" data-f="ask">${nutKem(true)}<input id="ask1" name="q" autocomplete="off" aria-label="Hỏi trợ lý" placeholder="Hỏi trợ lý về Zalo và mail"><button class="b p">Hỏi</button></form></header><div id="td" class="hntd sm"></div>
  <div class="tabs hntb" role="group" aria-label="Phần đang xem" id="hntb"></div>
  <div class="hnc"><section class="hna" aria-label="Việc cần làm"><div id="hnk" class="hnk"></div><div class="hntv"><button class="b q" data-a="hnthemv" aria-expanded="false" id="hntvn">${ic('cong')}Thêm việc</button><form data-f="nvnhanh" class="nvf" hidden><input id="nvq" name="q" maxlength="300" autocomplete="off" aria-label="Thêm việc" placeholder="Ví dụ: 9h mai gọi bên cáp chốt giá"><button class="b p">Thêm</button><span class="sm" id="nvg" role="status"></span></form></div><div id="hnds"></div></section><section class="hnd" id="hnd" aria-label="Người đang chờ trả lời"></section><section class="hne" id="hne" aria-label="Lịch"></section></div></div>`;
};
const ve = () => {
  const C = chia(), { G, Q } = C, v = X.id && (HOME.viec.find(v => v.id === X.id) || HOME.xong.find(v => v.id === X.id) || G.may.find(v => v.id === X.id)); if (!v) X.id = '';
  $('.hn').dataset.the = X.the; thay($('#hns'), tomHtml(G)); thay($('#td'), tdHtml()); thay($('#hnk'), nhacHtml()); thay($('#hnds'), dsHtml(C)); thay($('#hnd'), choHtml()); thay($('#hne'), lichHtml());
  thay($('#hntb'), [['viec', 'Việc', G.lam.length + G.nay.length + G.tre.length], ['cho', 'Trả lời', ST.dem.cho], ['lich', 'Lịch', 0]].map(([k, t, n]) => `<button data-a="hnthe" data-v="${k}" aria-pressed="${X.the === k}">${t}${n ? ` <span class="dim">${so(n)}</span>` : ''}</button>`).join(''));
  if (v) lam(napTin)([...new Set([...canCu(v), ...rsV(v, Q.get(v.id))])]);
};
const napNhe = async () => { NHE = (await api('convs?tab=cho3')).convs.sort((a, b) => b.moc - a.moc); if (HOME && $('.hn')) ve(); };
export const homnay = async giu => { if (!$('.hn') || !HOME) MAIN.innerHTML = '<p class="pad pb12 dim">Đang mở</p>'; const h = await api('home'); if (H.here() !== 'homnay') return; HOME = h; h.luc = Date.now(); if (X.mo.has('cho3')) lam(napNhe)(); if (!$('.hn')) khung(); else if (!giu) MAIN.scrollTop = 0; ve(); };

/* ---------- xử lý bấm ---------- */
const ngayToi = n => iso(day0(Date.now()) + n * 864e5 + 432e5), chuNgay = d => { const n = Math.round((Date.parse(`${d}T00:00:00`) - day0(Date.now())) / 864e5); return n === 0 ? 'hôm nay' : n === 1 ? 'ngày mai' : `${THU[new Date(`${d}T00:00:00`).getDay()]} ${nam(`${d}T00:00:00`)}`; };
const mucDoi = ids => { const t = new Date().getDay(), T2 = (8 - t) % 7 || 7; return [['Hôm nay', ngayToi(0)], ['Ngày mai', ngayToi(1)], ...(T2 > 1 ? [[`Thứ Hai ${dm(day0(Date.now()) + T2 * 864e5 + 432e5)}`, ngayToi(T2)]] : []), ['Một tuần nữa', ngayToi(7)]].map(([c, d]) => ['hndoi2', 'lich', c, `${d} ${ids}`]).concat([['hnchonngay', 'gio', 'Chọn ngày khác', ids], ['hndoi2', 'x', 'Bỏ hạn', `- ${ids}`]]); };
const doiHan = async (d, ids) => { const L = ids === 'het' ? chia().G.tre.map(v => v.id) : [ids], { cu } = await api('viec/han', { ds: L.map(id => ({ id, due: d })) }); toast(`${L.length > 1 ? `Đã dời ${L.length} việc` : 'Đã dời hạn'}${d ? ` sang ${chuNgay(d)}` : ', bỏ hạn'}. Sheet của bot vẫn giữ hạn cũ.`, () => lam(() => api('viec/han', { ds: cu }))(), 9000); };
const canhNut = e => { const r = e.getBoundingClientRect(); return [r.left, r.bottom + 6]; };
/** Xếp lại một cuộc rồi nạp lại trang cho đúng số */
const xepLai = async (id, o) => { const { dem } = await api('conv', { id, ...o }); ST.dem = { ...ST.dem, ...dem }; await homnay(true); };
export const AHN = {
  hnchon: x => { X.id = X.id === x ? '' : x; ve(); }, hnthe: x => { X.the = x; MAIN.scrollTop = 0; ve(); }, hnsua: x => { const v = HOME.nv.find(v => v.id === Number(x)); if (v) moNhac({ ...v }); },
  hnmo: x => { if (X.mo.has(x)) X.mo.delete(x); else X.mo.add(x); ve(); if (x === 'cho3' && X.mo.has(x)) return napNhe(); },
  hnthemv: () => { const f = $('.hntv .nvf'), n = $('#hntvn'); f.hidden = !f.hidden; n.setAttribute('aria-expanded', !f.hidden); if (!f.hidden) $('#nvq').focus(); },
  hntoi: x => { X.the = x === 'cho' ? 'cho' : 'viec'; ve(); (x === 'cho' ? $('#hnd') : $(`#hng-${x}`) || $('#hng-lam'))?.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  hncho: async x => { HOME.cho = HOME.cho.filter(c => c.id !== x); await xepLai(x, { xong: true }); toast('Đã bỏ khỏi danh sách.', () => lam(xepLai)(x, { xong: false }), 9000, ['Tin kiểu này khỏi báo', () => lam(async () => { await xepLai(x, { can: 3 }); toast('Đã nhớ. Lần sau trợ lý sẽ xếp tin kiểu này vào phần khỏi để ý.'); })()]); },
  hncan: async x => { await xepLai(x, { can: 1 }); toast('Đã đưa lên phần chờ trả lời. Trợ lý sẽ nhớ để lần sau xếp đúng.'); },
  hndoi: (x, e) => menu(mucDoi(x), ...canhNut(e)), hndoihet: (x, e) => menu(mucDoi('het'), ...canhNut(e)), hndoi2: x => { anMenu(); const [d, ids] = x.split(' '); return doiHan(d === '-' ? '' : d, ids); },
  hnchonngay: x => { anMenu(); dlg('Dời hạn', `<form class="gap8" data-f="hndoi" data-v="${esc(x)}"><label class="f">Hạn mới<input type="date" name="d" required min="${ngayToi(0)}" value="${ngayToi(1)}"></label><p class="warn" role="alert" hidden></p><div class="row"><button class="b p">Dời</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); },
  nhac: async () => { HOME.dangNhac = true; ve(); try { await api('nhac', {}); X.id = ''; } finally { if (HOME) HOME.dangNhac = false; if (H.here() === 'homnay') await homnay(true); } },
};
export const formHn = async (k, d, f, dong) => { if (k !== 'hndoi') return false; await doiHan(d.d, f.dataset.v); dong(); return true; };
// Mũi tên lên xuống để đi qua từng việc
document.addEventListener('keydown', e => { if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !e.target.matches?.('.hnn') || hash() === 'viec') return; const l = [...document.querySelectorAll('#hnds .hnn')], b = l[l.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)]; if (!b) return; e.preventDefault(); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); });
setInterval(() => { if (HOME && !document.hidden && $('.hn') && H.here() === 'homnay') ve(); }, 60_000);
