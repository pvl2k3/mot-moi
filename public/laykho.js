/* Lấy tệp, ảnh đã có trong app để đính kèm vào thư hay tin đang soạn, dù món đó tới từ nguồn nào. */
import { $, D, DD, acc, api, dauTk, dlg, dmy, esc, hm, ic, lam, mb, so, tm, toast } from './chung.js';
import { anMenu } from './chat.js';
import { hinhTep } from './loaitep.js';
import { coNguon } from './suu.js';
import { chuaCo } from './xem.js';

let K = null, seq = 0; const khoa = m => (m.kind === 'mail' ? `${m.r}/${m.i || 0}` : `${m.r}`), TAB = [['tep', 'Tệp'], ['anh', 'Ảnh, video']];
/** acc: tài khoản sẽ gửi, để báo tệp quá nặng. con: còn đính kèm thêm được mấy món (0 là đủ rồi). xong(tep): nhận các tệp đã nằm sẵn trên máy chủ */
export const layKho = ({ acc: a, con = 20, xong }) => {
  anMenu(); if (con < 1) return toast('Đã đủ số tệp cho một lần gửi. Gửi rồi lấy tiếp.'); const N = coNguon(); K = { a, con, xong, loai: 'tep', ng: '', q: '', chon: new Map(), ds: [], off: 0 };
  dlg('Lấy tệp từ Kho', `<div class="find">${ic('tim')}<input id="lkq" type="search" autocomplete="off" placeholder="Tìm tên tệp, nội dung, người gửi" aria-label="Tìm trong Kho"></div><div class="lk0"><div class="tabs">${TAB.map(([k, t]) => `<button data-a="lkloai" data-v="${k}" aria-pressed="${k === 'tep'}">${t}</button>`).join('')}</div>${N.length > 1 ? `<div class="scroll">${[['', 'Tất cả'], ...N].map(([k, t, i]) => `<button class="b" data-a="lknguon" data-v="${k}" aria-pressed="${!k}">${i ? ic(i) : ''}${t}</button>`).join('')}</div>` : ''}</div><div id="lkds" tabindex="-1"></div><div class="row"><span class="grow sm dim" id="lkn" role="status"></span><button class="b p" data-a="lkxong" disabled>Đính kèm</button></div>`, 'ctd');
  DD.hoi = () => K?.chon.size > 0 && 'Tệp đã chọn chưa đính kèm.'; DD.dong = () => { K = null; }; $('#lkds').addEventListener('scroll', e => { const x = e.target; if (x.scrollTop + x.clientHeight > x.scrollHeight - 400) nap(true); }, { passive: true }); if (matchMedia('(pointer:fine)').matches) $('#lkq').focus(); nap();
};
const dc = m => { const t = [m.size ? mb(m.size) : '', m.self ? 'Bạn' : m.who, m.ct !== 0 || m.self ? m.cn : '', tm(m.ts) === hm(m.ts) ? hm(m.ts) : dmy(m.ts)].filter(Boolean); return t.join(', '); };
const o1 = m => {
  const k = khoa(m), thieu = chuaCo(m.st, m.size, m.ct === 2), het = m.st === 'het', a = acc(m.conv.split(':')[0]), in1 = `<input type="checkbox" data-c="lkchon" data-v="${k}"${K.chon.has(k) ? ' checked' : ''}${het ? ' disabled' : ''}>`;
  if (K.loai === 'anh') return `<label class="lka1${het ? ' mo' : ''}" title="${esc(dc(m))}">${in1}<img src="/t/${m.r}" loading="lazy" decoding="async" alt="${m.kind === 'video' ? 'Video' : 'Ảnh'} của ${esc(m.self ? 'bạn' : m.who || m.cn)}">${m.kind === 'video' ? `<i>${ic('phat')}</i>` : ''}</label>`;
  return `<label class="chon${het ? ' mo' : ''}">${in1}${hinhTep(m.ten)}<span class="grow">${esc(m.ten)}<small class="dim">${esc(dc(m))}</small>${thieu ? `<small class="${het ? 'han' : 'dim'}">${thieu}</small>` : ''}</span>${K.ng ? '' : `<span class="tkr" title="${esc(a.name)}">${dauTk(a)}</span>`}</label>`;
};
const nap = lam(async them => {
  const k = K; if (!k || (them && (k.ban || k.het))) return; const s = them ? k.s : k.s = ++seq; k.ban = true; const e = $('#lkds'); if (!them) { k.off = 0; k.het = false; if (!k.ds.length) e.innerHTML = '<p class="dim">Đang mở</p>'; }
  try {
    const d = await api(`suu?loai=${k.loai}&acc=${k.ng}&q=${encodeURIComponent(k.q)}&off=${k.off || ''}`); if (K !== k || k.s !== s || !e.isConnected) return; if (!them) { k.ds = []; e.innerHTML = ''; e.className = k.loai === 'anh' ? 'lka' : ''; e.scrollTop = 0; }
    const co = new Set(k.ds.map(khoa)), moi = d.ds.filter(m => !co.has(khoa(m))); k.ds.push(...moi); k.off += d.ds.length; k.het = d.het; e.insertAdjacentHTML('beforeend', moi.map(o1).join('')); if (!k.ds.length) { e.className = ''; e.innerHTML = `<p class="dim">${k.q ? 'Không có món nào khớp.' : k.loai === 'anh' ? 'Chưa có ảnh, video nào.' : 'Chưa có tệp nào.'}</p>`; }
  } finally { if (k.s === s) k.ban = false; }
});
const cap = () => { const l = [...K.chon.values()], b = l.reduce((a, m) => a + (m.size || 0), 0), e = $('[data-a=lkxong]'); e.disabled = !l.length; e.textContent = l.length ? `Đính kèm ${so(l.length)} món` : 'Đính kèm'; $('#lkn').textContent = b ? mb(b) : ''; };
/** Thư chỉ có tệp đính kèm, không có mục ảnh riêng */
const doi = o => { Object.assign(K, o, { ds: [] }); if (K.ng === 'm') K.loai = 'tep'; for (const b of document.querySelectorAll('[data-a=lkloai],[data-a=lknguon]')) { const l = b.dataset.a === 'lkloai'; b.setAttribute('aria-pressed', b.dataset.v === (l ? K.loai : K.ng)); if (l) b.hidden = K.ng === 'm' && b.dataset.v === 'anh'; } return nap(); };
document.addEventListener('input', e => { if (e.target.id !== 'lkq' || !K) return; clearTimeout(K.t); K.t = setTimeout(() => { if (K) { K.q = e.target.value.trim(); nap(); } }, 260); });
export const ALK = {
  lkloai: x => doi({ loai: x }), lknguon: x => doi({ ng: x }),
  lkxong: async () => { const k = K, b = $('[data-a=lkxong]'), n = $('#lkn'), h = setTimeout(() => { if (K === k) n.textContent = 'Đang lấy tệp, đợi chút'; }, 900); b.disabled = true; try { const tep = [], r = [...k.chon.keys()]; for (let i = 0; i < r.length; i += 20) { tep.push(...(await api('keptu', { acc: k.a, r: r.slice(i, i + 20) })).tep); if (K !== k) return; } D.close(); k.xong(tep); } finally { clearTimeout(h); if (K === k) cap(); } },
};
export const CLK = { lkchon: e => { const k = e.dataset.v, m = K.ds.find(m => khoa(m) === k); if (e.checked && m) { if (K.chon.size >= K.con) { e.checked = false; return toast(`Chọn thêm được tối đa ${K.con} món.`); } K.chon.set(k, m); } else K.chon.delete(k); cap(); } };
