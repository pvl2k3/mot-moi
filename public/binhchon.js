/* Bình chọn của nhóm Zalo: khung kết quả ngay trong khung chat, bảng xem và chọn, danh sách ai chọn gì, ai chưa chọn, tạo bình chọn mới. */
import { $, D, DD, S, ST, acc, api, av, conBang, dlg, esc, ic, lam, nut, so, tmf, toast } from './chung.js';
import { chenTag, giuCho, veDS } from './chat.js';
import { anMenu } from './chuot.js';
import { bangLai, thanhVien } from './cot.js';
import { hen, layGio } from './nhac.js';

const enc = encodeURIComponent, loi = '<p class="warn" role="alert" hidden></p>', TEN = 'Chưa rõ tên', LUA_NHIEU = 30;
/** KHO: bình chọn đã lấy về, nick và mã → { p, r: số của tin mới nhất nói về nó lúc lấy, luc, hong }. PO: bình chọn đang mở trong bảng. */
const KHO = new Map(), DANG = new Set(), HIEN = new Set(); let PO = null; /** Hai nick cùng ở một nhóm thì cùng mã bình chọn mà mỗi nick chọn một kiểu, nên phải giữ riêng */ const cuaNick = (id, conv = S.conv) => `${String(conv).split(':')[0]}:${Number(id)}`;
const nho = (id, p, conv) => { if (KHO.size > 80) KHO.delete(KHO.keys().next().value); KHO.set(cuaNick(id, conv), { p, conv, r: tinCuoi(id), luc: Date.now() }); };
const tinCuoi = id => { let r = 0; for (const m of S.tin || []) if (m.x?.pid === Number(id) && m.r > r) r = m.r; return r; };
/** Đang giấu kết quả vì nhóm đặt "chọn xong mới thấy" mà mình chưa chọn */
const giau = p => p.kin && !p.dong && !p.cua && !p.lua.some(l => l.toi), het = p => p.dong || (p.het && p.het < Date.now());
/** Số người đã chọn. Bình chọn ẩn danh thì chỉ biết số lượt. */
const nguoiChon = p => new Set(p.lua.flatMap(l => l.ai.map(v => v.u))).size, demChon = p => { const n = nguoiChon(p), l = p.lua.reduce((a, b) => a + b.n, 0); return !l ? 'Chưa có ai chọn' : p.an || !n ? `${so(l)} lượt chọn` : `${so(n)} người đã chọn${l > n ? `, ${so(l)} lượt` : ''}`; };
const chongAv = L => (L.length ? `<span class="avs">${L.slice(0, 3).map(v => av({ name: v.t || '?', anh: v.a }, ' s')).join('')}</span>` : ''), thanh = (n, max) => `<meter min="0" max="${max}" value="${n}"></meter>`;

/* ---------- khung trong khung chat ---------- */
/** Nội dung của một tin bình chọn. Chưa lấy được số liệu thì hiện câu hỏi và nút như cũ. */
export const bongPoll = m => {
  const id = Number(m.x.pid), p = S.c.qr && id ? KHO.get(cuaNick(id))?.p : null, dong = m.x.viec === 'close'; if (!p) return `<div class="plb"${S.c.qr && id ? ` data-poll="${id}"` : ''}><span class="sm dim">${dong ? 'Bình chọn đã đóng' : 'Bình chọn'}</span><b>${esc(m.text)}</b>${S.c.qr && id ? `<button class="b w" data-a="xempoll" data-v="${id}">Xem và chọn</button>` : ''}</div>`;
  const an = giau(p), max = Math.max(1, ...p.lua.map(l => l.n)), L = [...p.lua].sort((a, b) => (an ? 0 : b.n - a.n)), con = L.length - 5, xong = het(p), toi = p.lua.some(l => l.toi);
  return `<div class="plb" data-poll="${id}"><span class="sm dim">${[xong ? 'Bình chọn đã đóng' : 'Bình chọn', p.nhieu && !xong ? 'được chọn nhiều' : '', p.an ? 'ẩn danh' : ''].filter(Boolean).join(', ')}</span><b>${esc(p.hoi)}</b><ul>${L.slice(0, con > 1 ? 5 : 6).map(l => `<li${l.toi ? ' class="toi"' : ''}><span class="grow">${l.toi ? `<span class="plt" title="Mình đã chọn">${ic('an')}</span>` : ''}${esc(l.chu)}</span>${an ? '' : `${chongAv(l.ai)}<b>${so(l.n)}</b>${thanh(l.n, max)}`}</li>`).join('')}</ul><span class="sm dim">${con > 1 ? `Còn ${so(con)} lựa chọn nữa. ` : ''}${an ? 'Chọn xong mới thấy kết quả' : demChon(p)}${p.het && !xong ? `. Hết hạn ${hen(p.het)}` : ''}</span><button class="b w" data-a="xempoll" data-v="${id}">${xong ? 'Xem kết quả' : toi ? 'Đổi lựa chọn' : 'Chọn'}</button></div>`;
};
/** Có tin mới nói về bình chọn này sau lần lấy gần nhất, hoặc lần trước lấy hỏng đã lâu */
const cu = id => { const k = KHO.get(cuaNick(id)); return !k || (k.hong ? Date.now() - k.luc > 3e5 : tinCuoi(id) > k.r); };
const lay = async id => {
  const conv = S.conv, k = cuaNick(id); if (DANG.has(k) || !cu(id) || !S.c?.qr || S.c.roi || acc(S.c.acc)?.tt?.st !== 'ok') return; DANG.add(k);
  try { nho(id, await api(`poll?id=${enc(conv)}&p=${id}`), conv); } catch { KHO.set(k, { ...KHO.get(k), hong: true, r: tinCuoi(id), luc: Date.now() }); } finally { DANG.delete(k); } if (S.conv === conv) veKhung();
};
/** Có kết quả mới mà bảng đã đóng: chỉ cập nhật khung trong khung chat */
const lay1 = (p, conv) => { nho(p.id, p, conv); if (conv === S.conv) veKhung(); };
const veKhung = () => { if (!$('.ms')) return; const e = $('.ms').parentElement, day = e.scrollTop + e.clientHeight > e.scrollHeight - 60; giuCho(veDS); if (day) e.scrollTop = e.scrollHeight; };
let mat = null, hLay = 0; const nhin = new WeakSet();
/** Gọi sau mỗi lần vẽ khung chat: chỉ hỏi Zalo về những bình chọn đang nằm trên màn hình, và khi có người vừa chọn */
export const soatPoll = () => {
  const L = document.querySelectorAll('.ms [data-poll]'); if (!L.length) return HIEN.clear(); mat ??= new IntersectionObserver(E => { for (const e of E) { const id = Number(e.target.dataset.poll); if (!e.isIntersecting) { HIEN.delete(id); continue; } HIEN.add(id); lay(id); } }, { rootMargin: '200px' });
  for (const e of L) if (!nhin.has(e)) { nhin.add(e); mat.observe(e); } if ([...HIEN].some(cu)) { clearTimeout(hLay); hLay = setTimeout(() => { for (const id of HIEN) lay(id); }, 700); }
};

/* ---------- bảng xem và chọn ---------- */
const chonO = () => new Set([...D.querySelectorAll('[name=lua]:checked')].map(e => Number(e.value)));
/** chon: các ô đang đánh dấu mà chưa gửi, giữ lại khi bảng vẽ lại */
const vePoll = (p, chon, go = '') => {
  PO = { ...p, conv: PO?.conv || S.conv }; nho(p.id, p, PO.conv); if (PO.conv === S.conv) veKhung(); const an = giau(p), max = Math.max(1, ...p.lua.map(l => l.n)), xong = het(p), co = chon || new Set(p.lua.filter(l => l.toi).map(l => l.id)), viec = [!xong && ['pollchia', 'chuyen', 'Nhắc lại trong nhóm'], !p.an && !an && ['pollai', 'nguoi', 'Ai đã chọn, ai chưa'], p.cua && !xong && ['polldong', 'khoa', 'Đóng bình chọn']].filter(Boolean);
  dlg('Bình chọn', `<form class="gap8 plf" data-f="pollbo"><h3>${esc(p.hoi)}</h3><p class="sm dim">${esc(p.ai)} tạo ${tmf(p.ts)}${[p.nhieu && 'được chọn nhiều', p.an && 'ẩn danh'].filter(Boolean).map(x => `, ${x}`).join('')}${p.dong ? '. Đã đóng' : p.het ? `, ${xong ? 'đã hết hạn' : 'hết hạn'} ${hen(p.het)}` : ''}.<br>${an ? 'Chọn xong mới thấy kết quả.' : `${demChon(p)}.`}</p><div class="pls">${p.lua.map(l => `<div class="pl"><label><input type="${p.nhieu ? 'checkbox' : 'radio'}" name="lua" data-c="pollchon" value="${l.id}"${co.has(l.id) ? ' checked' : ''}${xong ? ' disabled' : ''}><span class="grow"><span>${esc(l.chu)}</span>${an ? '' : thanh(l.n, max)}</span></label>${an ? '' : l.ai.length ? `<button type="button" class="plx" data-a="pollai" data-v="${l.id}" aria-label="Xem ${so(l.n)} người chọn ${esc(l.chu)}" title="${esc(l.ai.slice(0, 12).map(v => v.t || TEN).join(', '))}${l.n > 12 ? ` và ${so(l.n - 12)} người nữa` : ''}">${chongAv(l.ai)}<b>${so(l.n)}</b></button>` : `<b class="plx">${so(l.n)}</b>`}</div>`).join('')}</div>${p.them && !xong && p.lua.length < LUA_NHIEU ? `<div class="row plm"><input id="plmoi" class="grow" maxlength="200" autocomplete="off" aria-label="Thêm lựa chọn" placeholder="Thêm lựa chọn khác"><button type="button" class="b" data-a="pollthem">Thêm</button></div>` : ''}${loi}${xong ? '' : `<button class="b p" id="plgui"></button>`}<div class="row wrap">${viec.map(([a, i, t]) => `<button type="button" class="b" data-a="${a}">${ic(i)}${t}</button>`).join('')}</div></form>`, 'pld'); nutGui(); if (go) $('#plmoi').value = go; DD.hoi = () => (($('#plgui') && !$('#plgui').disabled) || $('#plmoi')?.value.trim()) && 'Lựa chọn chưa gửi.';
};
const nutGui = () => { const b = $('#plgui'); if (!b) return; const cu = PO.lua.filter(l => l.toi).map(l => l.id), moi = chonO(), y = cu.length === moi.size && cu.every(i => moi.has(i)); b.textContent = cu.length ? moi.size ? 'Đổi lựa chọn' : 'Bỏ lựa chọn' : 'Gửi lựa chọn'; b.disabled = y; };
let lan = 0;
/** Mở bảng: có sẵn thì hiện ngay rồi lấy bản mới, ô nào vừa đánh dấu mà chưa gửi thì giữ */
export const moPoll = async (id, conv = S.conv) => {
  id = Number(id); const s = ++lan, k = KHO.get(cuaNick(id, conv))?.p; PO = { conv, id }; if (k) vePoll(k); else dlg('Bình chọn', '<p class="dim">Đang lấy từ Zalo</p>', 'pld'); const p = await api(`poll?id=${enc(conv)}&p=${id}`);
  if (s !== lan || !D.open || D.className !== 'pld' || (k && !$('.plf', D))) return; const g = $('#plgui'); vePoll(p, g && !g.disabled ? chonO() : undefined, $('#plmoi')?.value);
};
/** Ai chọn gì, và ai trong nhóm chưa chọn. lua: mở từ một lựa chọn thì lựa chọn đó đứng đầu. */
const veAi = async lua => {
  const p = PO, conv = p.conv, o = v => `<button type="button" class="ng" data-a="xemng" data-v="${esc(v.u)}" data-n="${esc(v.t)}">${av({ name: v.t || '?', anh: v.a }, ' m')}<span class="grow">${esc(v.t || TEN)}</span></button>`, L = [...p.lua].sort((a, b) => (b.id === lua) - (a.id === lua) || b.n - a.n), khoi = L.filter(l => l.n).map(l => `<section><h3>${esc(l.chu)} <span class="dim">${so(l.n)}</span></h3>${l.ai.map(o).join('')}${l.n > l.ai.length ? `<p class="sm dim">Còn ${so(l.n - l.ai.length)} người nữa Zalo không cho biết tên.</p>` : ''}</section>`).join('') || '<p class="dim">Chưa có ai chọn.</p>';
  const ve = chua => dlg('Ai đã chọn', `<div class="scroll2 plai">${khoi}${chua}</div><div class="row wrap"><button type="button" class="b" data-a="pollve">Quay lại</button></div>`, 'pld'); ve('<p class="sm dim">Đang xem ai chưa chọn</p>'); const tv = await thanhVien(conv).catch(() => []); if (PO !== p || !$('.plai', D)) return;
  const da = new Set(p.lua.flatMap(l => l.ai.map(v => v.u))), C = tv.filter(v => v.uid && !da.has(v.uid)); p.chua = C.filter(v => !v.me && v.name); const y = $('.plai', D).scrollTop; ve(!tv.length ? '' : C.length ? `<section><h3>Chưa chọn <span class="dim">${so(C.length)}</span></h3>${p.chua.length && p.chua.length <= 30 && !het(p) && conv === S.conv && S.c.gui && ST.set.gui ? `<button type="button" class="b w" data-a="pollgoi">Nhắc tên ${p.chua.length > 1 ? `${p.chua.length} người này` : 'người này'} trong ô soạn tin</button>` : ''}${C.map(v => o({ u: v.uid, t: v.me ? 'Bạn' : v.name, a: v.anh })).join('')}</section>` : '<p class="sm dim">Cả nhóm đã chọn.</p>'); $('.plai', D).scrollTop = y;
};

/* ---------- tạo mới ---------- */
const oLua = (i, v = '') => `<div class="row lcd"><input name="lua" class="grow" maxlength="200" autocomplete="off" aria-label="Lựa chọn ${i}" placeholder="Lựa chọn ${i}" value="${esc(v)}">${nut('polllx', 'x', 'Bỏ lựa chọn này')}</div>`;
export const taoPoll = () => {
  dlg('Tạo bình chọn', `<form class="gap8" data-f="poll"><label class="f">Câu hỏi<input name="hoi" maxlength="500" required autocomplete="off"></label><fieldset class="lc"><legend class="sm">Các lựa chọn, dán được cả danh sách</legend>${[1, 2, 3].map(i => oLua(i)).join('')}</fieldset><button type="button" class="b" data-a="pollo">${ic('cong')}Thêm lựa chọn</button><div>${[['nhieu', 'Được chọn nhiều'], ['them', 'Ai cũng thêm được lựa chọn'], ['ghim', 'Ghim lên đầu nhóm'], ['an', 'Ẩn tên người chọn'], ['kin', 'Chọn xong mới thấy kết quả']].map(([k, t]) => `<label class="chon ck"><input type="checkbox" name="${k}" value="1"><span>${t}</span></label>`).join('')}</div><label class="f">Hết hạn, để trống nếu không cần<input type="datetime-local" name="het"></label>${loi}<button class="b p">Gửi vào nhóm</button></form>`); $('input', D).focus();
};
const cacO = () => [...D.querySelectorAll('.lc input')], danhSo = () => cacO().forEach((e, i) => { e.placeholder = `Lựa chọn ${i + 1}`; e.setAttribute('aria-label', e.placeholder); });
const themO = (v = '') => { const L = cacO(); if (L.length >= LUA_NHIEU) { toast(`Một bình chọn có nhiều nhất ${LUA_NHIEU} lựa chọn.`); return null; } $('.lc', D).insertAdjacentHTML('beforeend', oLua(L.length + 1)); const e = cacO().at(-1); e.value = v; return e; };
/** Enter trong ô lựa chọn thì sang ô kế, hết ô thì thêm ô mới, không gửi luôn */
D.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; if (e.target.closest('.lc')) { e.preventDefault(); const L = cacO(), i = L.indexOf(e.target); (L[i + 1] || (e.target.value.trim() && themO()) || e.target).focus(); } else if (e.target.id === 'plmoi') { e.preventDefault(); lam(ABC.pollthem)(); } });
/** Dán nhiều dòng thì mỗi dòng một lựa chọn */
D.addEventListener('paste', e => {
  const o = e.target.closest?.('.lc') && e.target, m = e.target.id === 'plmoi'; if (!o && !m) return; const L = (e.clipboardData?.getData('text/plain') || '').split(/[\n\r\t]+/).map(x => x.replace(/^\s*(?:[-•*]|\d{1,2}[.)])\s+/, '').trim().slice(0, 200)).filter(Boolean); if (L.length < 2) return; e.preventDefault();
  if (m) return lam(ABC.pollthem)(L); const T = cacO().slice(cacO().indexOf(o)).filter(x => x === o || !x.value.trim()); for (const x of L) { const c = T.shift() || themO(); if (!c) break; c.value = x; } cacO().at(-1).focus();
});

export const ABC = {
  xempoll: x => moPoll(x), taopoll: () => { anMenu(); taoPoll(); }, pollo: () => themO()?.focus(), polllx: (x, e) => { const o = e.closest('.lcd'), k = o.nextElementSibling || o.previousElementSibling; if (cacO().length <= 2) { $('input', o).value = ''; return $('input', o).focus(); } o.remove(); danhSo(); $('input', k)?.focus(); },
  pollchia: async () => { await api('poll/chia', { id: PO.conv, p: PO.id }); D.close(); toast('Đã gửi lại bình chọn vào nhóm.'); }, pollai: x => veAi(Number(x) || 0), pollve: () => vePoll(PO),
  polldong: () => { dlg('Đóng bình chọn?', `<p>Không ai chọn hay đổi lựa chọn được nữa. Kết quả vẫn xem được.</p><div class="row wrap"><button class="b p" data-a="polldong2">Đóng bình chọn</button><button class="b" data-a="pollve">Thôi</button></div>`, 'pld'); }, polldong2: async (x, e) => { const con = conBang(e), { conv } = PO, r = await api('poll/dong', { id: PO.conv, p: PO.id }); if (con()) vePoll(r); else lay1(r, conv); toast('Đã đóng bình chọn.'); },
  /** Thêm một hay nhiều lựa chọn. Lựa chọn vừa thêm được đánh dấu sẵn, bấm nút gửi thì mới tính là chọn. */
  pollthem: async x => { const e = $('#plmoi'), L = Array.isArray(x) ? x : [e.value.trim()], cu = PO, chon = chonO(); if (!L[0]) return e.focus(); const p = await api('poll/them', { id: cu.conv, p: cu.id, chu: L }); if (PO !== cu || !D.open || !e.isConnected) return lay1(p, cu.conv); const co = new Set(cu.lua.map(l => l.id)), moi = p.lua.filter(l => !co.has(l.id)); if (!p.nhieu && moi.length) chon.clear(); for (const l of p.nhieu ? moi : moi.slice(0, 1)) chon.add(l.id); vePoll(p, chon); $('#plmoi')?.focus({ preventScroll: true }); toast(moi.length > 1 ? `Đã thêm ${moi.length} lựa chọn.` : 'Đã thêm lựa chọn.'); },
  pollgoi: () => { const L = PO.chua, id = PO.conv; D.close(); if (id !== S.conv) return; for (const v of L) chenTag(v.uid, v.name); },
};
export const CBC = { pollchon: () => nutGui() };
export const formBC = async (k, d, f) => {
  if (k === 'pollbo') { const p = PO, l = [...chonO()], co = p.lua.some(x => x.toi); if (!l.length && !co) throw new Error('Chưa chọn gì'); const r = await api('poll/bo', { id: p.conv, p: p.id, lua: l }); if (PO === p && D.open && f.isConnected) vePoll(r); else lay1(r, p.conv); toast(l.length ? 'Đã gửi lựa chọn.' : 'Đã bỏ lựa chọn.'); return true; }
  if (k === 'poll') { const lua = [...new Set(new FormData(f).getAll('lua').map(x => x.trim()).filter(Boolean))]; if (lua.length < 2) throw new Error('Cần ít nhất 2 lựa chọn khác nhau.'); const r = await api('poll', { id: S.conv, hoi: d.hoi, lua, nhieu: !!d.nhieu, them: !!d.them, an: !!d.an, kin: !!d.kin, ghim: !!d.ghim, het: layGio(d.het) }); D.close(); toast(r.hongGhim ? 'Đã gửi bình chọn vào nhóm, nhưng Zalo chưa cho ghim.' : r.ghim ? 'Đã gửi bình chọn vào nhóm và ghim lên đầu.' : 'Đã gửi bình chọn vào nhóm.', null, r.hongGhim ? 8000 : undefined); bangLai(); return true; } return false;
};
