/* Tài khoản ngân hàng: danh sách nằm trên máy chủ nên máy nào cũng thấy như nhau. Bấm chọn một hay nhiều cái rồi gửi, thêm, sửa, tìm, xem mã QR.
   Trò chuyện Zalo nhận thẻ ngân hàng của Zalo. Telegram, Messenger, WeChat và thư không có thẻ đó nên app chèn chữ kèm ảnh mã QR vào ô soạn, xem lại rồi mới bấm Gửi. */
import { $, D, DD, S, ST, acc, api, chep, dlg, esc, flat, ic, lam, nut, toast } from './chung.js';
import { anMenu, canh, menu } from './chuot.js';

const loi = '<p class="warn" role="alert" hidden></p>', KD = 'ctd bkd';
/** NB: những gì máy chủ trả lần cuối. CH: các dòng đang chọn, 12 là mã trong danh sách, g970436|0071… là số từng gửi. F: biểu mẫu đang điền. CUOC: cuộc trò chuyện sẽ nhận */
let NB = null, CH = new Set(), F = null, CUOC = null, seq = 0, het = false, chen = null;
/** chat.js đưa sang cách chèn chữ và ảnh vào ô soạn của cuộc đang mở */
export const nhChen = f => { chen = f; };
const theZalo = c => !!c && c.type !== 2 && !c.tg && !c.ms && !c.wx;
const gom = r => (NB = { ...NB, ...r }), khoaG = g => `g${g.bin}|${g.so}`, dong = v => (v[0] === 'g' ? NB.goiY.find(g => khoaG(g) === v) : NB.tk.find(t => String(t.id) === v));
const nick = a => { const x = acc(a); return x.who || x.name; };

/* ---------- hình ngân hàng ---------- */
/** Chưa có hình của ngân hàng thì viết tắt tên trên nền màu, mỗi ngân hàng một màu cố định */
const hinh = (bin, ten, anh) => { const t = ten.replace(/bank$/i, '').replace(/[^\p{L}\p{N} ]/gu, '').trim(), m = /^[a-z]{3,4}(?= |$)/.exec(NB.ds.find(b => b.bin === bin)?.kt || '')?.[0], k = /^[A-Z0-9]{2,4}$/.test(t) ? t : m ? m.toUpperCase() : t.split(/\s+/).length > 1 ? t.split(/\s+/).map(x => x[0]).join('').slice(0, 3).toUpperCase() : (t.match(/[A-Z]/g) || []).length > 1 ? t.match(/[A-Z]/g).join('').slice(0, 3) : t.slice(0, 2).toUpperCase(); return `<span class="bkh mau${bin % 8}" aria-hidden="true">${esc(k)}${anh ? `<img src="/a/${esc(anh)}" alt="" loading="lazy" decoding="async">` : ''}</span>`; };
document.addEventListener('error', e => { if (e.target.matches?.('.bkh img')) e.target.remove(); }, true);

/* ---------- danh sách ---------- */
const chuDong = t => `Ngân hàng: ${t.nh}\nSố tài khoản: ${t.so}${t.ten ? `\nChủ tài khoản: ${t.ten}` : ''}`;
const khop = (t, q) => !q || flat(`${t.nh} ${NB.ds.find(b => b.bin === t.bin)?.du || ''} ${NB.ds.find(b => b.bin === t.bin)?.kt || ''} ${t.so} ${t.ten} ${t.ghi || ''}`).includes(q);
const hang = (t, v) => `<div class="bkr" data-v="${esc(v)}"><label class="chon"><input type="checkbox" data-c="nkchon" data-v="${esc(v)}"${CH.has(v) ? ' checked' : ''}>${hinh(t.bin, t.nh, t.anh)}<span class="grow"><span class="bk1"><b>${esc(t.nh)}</b>${t.md ? '<i>Mặc định</i>' : ''}${t.ghi ? `<small class="dim">${esc(t.ghi)}</small>` : ''}</span><span class="bk2">${esc(t.so)}</span>${t.ten ? `<small class="dim">${esc(t.ten)}</small>` : ''}</span></label>${v[0] === 'g' ? nut('nkluug', 'cong', `Lưu ${t.nh} ${t.so} vào danh sách`, v) : ''}${nut('nkmenu', 'cham', `Thao tác với ${t.nh} ${t.so}`, v)}</div>`;
const veRows = () => {
  const e = $('#ctds', D); if (!e || !D.classList.contains('bkd')) return; const q = flat($('#nkq', D)?.value || '').replace(/\s+/g, ' ').trim(), qs = /^[\d\s.-]{3,}$/.test(q) ? q.replace(/\D/g, '') : q, L = NB.tk.filter(t => khop(t, qs)), G = NB.goiY.filter(t => khop(t, qs)), con = !q && !het && G.length > 4;
  if (q) e.style.minHeight ||= `${e.offsetHeight}px`; else e.style.minHeight = ''; // đang lọc thì bảng không co lại theo số dòng
  e.innerHTML = `${L.map(t => hang(t, String(t.id))).join('')}${!L.length && !G.length ? `<p class="dim bktr">${q ? 'Không có tài khoản nào khớp.' : 'Chưa có tài khoản nào.'}</p>` : ''}${G.length ? `<h3 class="bkg">Từng gửi trong app, chưa lưu</h3>${(con ? G.slice(0, 3) : G).map(t => hang(t, khoaG(t))).join('')}${con ? `<button type="button" class="lk bkxt" data-a="nkhet">Xem thêm ${G.length - 3} số nữa</button>` : ''}` : ''}`; veChan();
};
const veChan = () => { const n = CH.size, b = $('#nkgui', D), e = $('#cnn', D), z = theZalo(S.c); if (b) { b.disabled = !n; b.textContent = z ? (n > 1 ? `Gửi ${n} tài khoản` : 'Gửi') : n > 1 ? `Chèn ${n} tài khoản` : 'Chèn vào ô soạn'; } if (e) { const t = n === 1 ? dong([...CH][0]) : null; e.textContent = t ? `${t.nh} ${t.so}` : n ? `Đã chọn ${n}` : ''; } };
/** Dòng dưới danh sách: đang hỏi Zalo, hỏi không được, hay nick này app chưa đọc được danh sách bên Zalo */
const veZalo = () => { const e = $('#nkz', D); if (!e) return; const c = NB.chua || []; e.innerHTML = NB.hoi ? 'Đang xem danh sách đã lưu trong Zalo' : NB.loiZ ? `Chưa lấy được danh sách trong Zalo: ${esc(NB.loiZ)} <button type="button" class="lk" data-a="nklai">Thử lại</button>` : c.length ? `App chưa đọc được các tài khoản đã lưu sẵn trong Zalo ${esc(c.map(nick).join(', '))}. Thêm ở đây vẫn gửi bình thường.` : ''; e.hidden = !e.innerHTML; };
const veDs = () => {
  const z = theZalo(S.c), ten = esc(S.c?.name || ''); F = null; const q = $('#nkq', D)?.value || '';
  dlg(z ? 'Gửi tài khoản ngân hàng' : 'Chèn tài khoản ngân hàng', `<p class="sm dim">${z ? `${ten} nhận mỗi tài khoản một thẻ có mã QR để chuyển khoản.` : `${ten ? `${ten} không dùng Zalo` : 'Nơi này không có thẻ ngân hàng của Zalo'} nên app chèn số tài khoản${NB.kemQR ? ' và ảnh mã QR' : ''} vào ô soạn để xem lại trước khi gửi.`}</p>${NB.tk.length + NB.goiY.length > 6 ? `<div class="find">${ic('tim')}<input id="nkq" type="search" autocomplete="off" aria-label="Tìm tài khoản" placeholder="Tìm ngân hàng, số, tên chủ" value="${esc(q)}"></div>` : ''}<div id="ctds"></div><p class="sm dim" id="nkz" role="status" hidden></p>${z ? '' : `<label class="chon ck"><input type="checkbox" data-c="nkqr"${NB.kemQR ? ' checked' : ''}><span>Kèm ảnh mã QR để quét</span></label>`}${loi}<div class="row bkc"><button type="button" class="b" data-a="nkthem">${ic('cong')}Thêm tài khoản</button><span class="grow sm dim mot" id="cnn"></span><button type="button" class="b p" id="nkgui" data-a="nkgui" disabled>Gửi</button></div>`, KD);
  veRows(); veZalo();
};
/** Mở bảng: hiện ngay danh sách đang có, rồi mới hỏi Zalo xem trên điện thoại vừa thêm bớt gì */
export const guiNH = async () => {
  anMenu(); const s = ++seq; CUOC = S.conv; het = false; NB = { ...NB, ...(await api('nganhang')), loiZ: '', kemQR: localStorage['mm.nhqr'] !== '0' }; if (s !== seq || S.conv !== CUOC) return; await cuMay(); if (s !== seq || S.conv !== CUOC) return;
  CH = new Set(); const md = NB.tk.find(t => t.md) || (NB.tk.length === 1 && NB.tk[0]); if (md) CH.add(String(md.id)); if (!NB.tk.length && !NB.goiY.length && !NB.zalo.length) return moThem(); veDs(); if (NB.zalo.length) hoiZalo(s);
};
const hoiZalo = async (s = seq, moi = false) => {
  NB.hoi = true; NB.loiZ = ''; veZalo(); const cu = JSON.stringify([NB.tk, NB.goiY, NB.ds]); let r; try { r = await api('nganhang/zalo', { moi }); } catch (e) { r = { loi: e.message }; }
  if (s !== seq) return; NB.hoi = false; NB.loiZ = r.loi || ''; delete r.loi; gom(r); if (!D.open || !D.classList.contains('bkd')) return; if (!$('#ctds', D)) return void (F?.o === 'nh' && veNH()); if (cu !== JSON.stringify([NB.tk, NB.goiY, NB.ds])) { for (const v of [...CH]) if (!dong(v)) CH.delete(v); const md = NB.tk.find(t => t.md); if (!CH.size && md) CH.add(String(md.id)); const y = $('#ctds', D).scrollTop, f = document.activeElement?.id; veDs(); $('#ctds', D).scrollTop = y; if (f === 'nkq') $('#nkq', D)?.focus(); }
  veZalo();
};
/** Bản cũ chỉ nhớ một số ngay trong trình duyệt: đưa số đó vào danh sách một lần rồi thôi */
const cuMay = async () => { let c; try { c = JSON.parse(localStorage['mm.nh'] || 'null'); } catch { c = null; } if (!c?.so || !c.bin) return; try { const r = await api('nganhang/luu', { bin: c.bin, so: c.so, ten: c.ten || '' }); gom(r); } catch (e) { if (!(e.st >= 400 && e.st < 500)) return; } delete localStorage['mm.nh']; };

/* ---------- thêm, sửa ---------- */
const moForm = o => { F = { bin: 0, so: '', ten: '', ghi: '', md: false, zalo: NB.zalo.slice(), ...o, o: 'form' }; veForm(); };
const moThem = () => moForm({ md: !NB.tk.length });
/** Bàn phím số không gõ được chữ, mà vài ngân hàng cho đặt số tài khoản có chữ */
const veForm = (vao = '') => {
  const b = NB.ds.find(x => x.bin === F.bin), z = NB.zalo.length ? NB.zalo : [], cam = !!(NB.tk.length || NB.goiY.length); F.o = 'form';
  dlg(F.id ? 'Sửa tài khoản' : 'Thêm tài khoản', `<form class="gap8" data-f="nkluu"><div class="f bkf"><span id="nknhl">Ngân hàng</span><button type="button" class="bkn" data-a="nknh" aria-labelledby="nknhl nknhv">${b ? hinh(b.bin, b.ten, b.anh) : `<span class="bkh rong">${ic('nganhang')}</span>`}<span class="grow" id="nknhv">${b ? `<b>${esc(b.ten)}</b><small class="dim">${esc(b.du)}</small>` : '<span class="dim">Chọn ngân hàng</span>'}</span>${ic('vao')}</button></div><label class="f">Số tài khoản<input name="so" inputmode="${/[a-z]/i.test(F.so) ? 'text' : 'numeric'}" autocapitalize="characters" maxlength="200" required autocomplete="off" spellcheck="false" value="${esc(F.so)}" placeholder="Gõ số, hoặc dán cả dòng"></label><button type="button" class="lk bkchu" data-a="nkchu">Số tài khoản có chữ cái</button><label class="f">Tên chủ tài khoản<input name="ten" class="hoa" maxlength="60" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(F.ten)}" placeholder="PHAM VAN A"></label><label class="f">Ghi chú, chỉ mình bạn thấy<input name="ghi" maxlength="80" autocomplete="off" value="${esc(F.ghi)}" placeholder="Ví dụ: nhận lương, mua vật tư"></label><label class="chon ck"><input type="checkbox" name="md" value="1"${F.md ? ' checked' : ''}><span>Đặt làm mặc định, mở bảng là chọn sẵn</span></label>${z.map(a => `<label class="chon ck"><input type="checkbox" name="z_${a}" value="1"${F.zalo.includes(a) ? ' checked' : ''}><span>${F.id && F.co?.includes(a) ? 'Sửa luôn' : 'Lưu cả vào danh sách'} trong Zalo ${esc(nick(a))}<small class="dim">Zalo trên điện thoại cũng thấy</small></span></label>`).join('')}${loi}<div class="row"><button class="b p">Lưu</button><button type="button" class="b" data-a="${cam ? 'nkve' : 'dong'}">${cam ? 'Quay lại' : 'Thôi'}</button></div></form>`, 'bkf1');
  const g = JSON.stringify([F.goc?.bin ?? 0, F.goc?.so ?? '', F.goc?.ten ?? '', F.goc?.ghi ?? '']); DD.hoi = () => { doc(); return JSON.stringify([F.bin, F.so, F.ten, F.ghi]) !== g && (F.bin || F.so || F.ten || F.ghi) && 'Tài khoản đang nhập chưa lưu.'; }; if (vao) $(`[name=${vao}]`, D)?.focus();
};
/** Cất những gì đang gõ trước khi sang màn chọn ngân hàng */
const doc = () => { const f = $('form[data-f=nkluu]', D); if (!f || !F) return; const d = new FormData(f); Object.assign(F, { so: String(d.get('so')).trim(), ten: hoa(String(d.get('ten'))), ghi: String(d.get('ghi')).trim(), md: !!d.get('md'), zalo: NB.zalo.filter(a => d.get(`z_${a}`)) }); };
const hoa = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toUpperCase().replace(/\s+/g, ' ').trim();
const veNH = () => {
  F.o = 'nh'; const q0 = $('#nknq', D)?.value || '', xep = q => { const k = flat(q).trim(), gon = k.replace(/\s/g, ''); return NB.ds.filter(b => !k || flat(`${b.ten} ${b.du} ${b.kt}`).includes(k) || flat(b.ten).replace(/\s/g, '').includes(gon) || flat(b.kt).split(' ').includes(k)).map(b => [b, flat(b.ten).startsWith(k) || flat(b.kt).split(' ').includes(k) ? 0 : 1]).sort((a, b) => (k ? a[1] - b[1] : 0)).map(x => x[0]); };
  const ve = q => { const l = xep(q); $('#nknds', D).innerHTML = l.length ? l.map(b => `<button type="button" class="chon bkb" data-a="nknhc" data-v="${b.bin}"${b.bin === F.bin ? ' aria-pressed="true"' : ''}>${hinh(b.bin, b.ten, b.anh)}<span class="grow"><b>${esc(b.ten)}</b>${b.du ? `<small class="dim">${esc(b.du)}</small>` : ''}</span>${b.bin === F.bin ? ic('an') : ''}</button>`).join('') : '<p class="dim bktr">Không có ngân hàng nào khớp.</p>'; };
  dlg('Chọn ngân hàng', `<div class="find">${ic('tim')}<input id="nknq" type="search" autocomplete="off" aria-label="Tìm ngân hàng" placeholder="Tìm tên, ví dụ vcb, quân đội" value="${esc(q0)}"></div><div id="nknds"></div><div class="row"><button type="button" class="b" data-a="nkform">Quay lại</button></div>`, KD); ve(q0); const o = $('#nknq', D); o.addEventListener('input', () => ve(o.value)); o.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#nknds button', D)?.click(); } }); if (!matchMedia('(pointer:coarse)').matches) o.focus(); DD.hoi = () => (F.bin || F.so || F.ten) && !F.id && 'Tài khoản đang nhập chưa lưu.';
};
/** Người ta hay gửi cả dòng "VCB 0071001234567 PHAM VAN A". Tách ra ngân hàng, số, tên chủ. Không chắc phần nào thì bỏ trống phần đó để người dùng tự điền. */
export const tachDong = (chu, ds) => {
  const t = String(chu).normalize('NFC').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/\s*\n\s*/g, '\n').trim(), S1 = [...t.matchAll(/(?<![\p{L}\d])\d(?:[ .-]?\d){5,23}(?![\p{L}\d])/gu)].map(m => m[0]); if (!S1.length) return null; const co = S1.sort((a, b) => b.replace(/\D/g, '').length - a.replace(/\D/g, '').length)[0], so = co.replace(/\D/g, '');
  let con = t.replace(co, '\n'), bin = 0; const ph = ` ${flat(con).replace(/[^\p{L}\p{N}]+/gu, ' ')} `, TU = ds.flatMap(b => [b.ten, b.ten.replace(/bank$/i, '').trim(), b.ten.replace(/\s/g, ''), ...b.kt.split(' ').filter(x => x.length > 2 && b.kt.split(' ').length < 4), b.kt].filter(x => x && x.length > 1).map(x => [flat(x).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), b.bin])).sort((a, b) => b[0].length - a[0].length), v = TU.find(([k]) => k && ph.includes(` ${k} `)); if (v) bin = v[1];
  const nhan = /^(?:.*?(?:chu\s*tai\s*khoan|chu\s*tk|ctk|ten\s*(?:tai\s*khoan|tk|chu(?:\s*(?:tai\s*khoan|tk))?)?|account\s*name|name))\s*[:\-–]?\s*/i, BO = /\b(?:ngan hang|nh|so tai khoan|so tk|stk|tai khoan|tk|account number|account|bank|chi nhanh|cn)\b|^ *so\b/g, dongs = con.split(/\n|,|;|\||\s[-–]\s/).map(s => s.trim()).filter(Boolean);
  let ten = ''; for (const d of dongs) { const f = flat(d), m = nhan.exec(f); if (m && f.length > m[0].length) { ten = d.slice(m[0].length); break; } }
  if (!ten) { const L = dongs.map(d => { let f = ` ${flat(d).replace(/[^\p{L}\s&.]+/gu, ' ')} `; if (v) f = f.replace(` ${v[0]} `, ' '); return f.replace(BO, ' ').replace(/\bbank\b/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(f => f.split(' ').length > 1 && f.length > 4 && !/\d/.test(f)); if (L.length === 1) ten = L[0]; }
  return { bin, so, ten: hoa(ten.replace(/[^\p{L}\p{N}\s&.]+/gu, ' ')).slice(0, 60) };
};
D.addEventListener('paste', e => {
  const x = e.target; if (x.name !== 'so' || !x.closest('form[data-f=nkluu]')) return; const t = e.clipboardData?.getData('text/plain') || ''; if (!/\p{L}/u.test(t) || !/\s/.test(t.trim())) return; const r = tachDong(t, NB.ds); if (!r) return; e.preventDefault(); doc();
  Object.assign(F, { so: r.so, ...(r.bin ? { bin: r.bin } : {}), ...(r.ten ? { ten: r.ten } : {}) }); veForm('so'); toast(`Đã tách dòng vừa dán${r.bin && r.ten ? '' : `, còn thiếu ${[!r.bin && 'ngân hàng', !r.ten && 'tên chủ'].filter(Boolean).join(' và ')}`}. So lại từng số trước khi lưu.`, null, 8000);
});
D.addEventListener('focusout', e => { if (e.target.matches?.('form[data-f=nkluu] [name=ten]')) e.target.value = hoa(e.target.value); });
D.addEventListener('input', e => { if (e.target.id === 'nkq') veRows(); });
export const formNH = async (k, d) => {
  if (k !== 'nkluu') return false; doc(); if (!F.bin) throw new Error('Chọn ngân hàng trước đã.'); const f = F, r = await api('nganhang/luu', { id: f.id || undefined, bin: f.bin, so: f.so, ten: f.ten, ghi: f.ghi, md: f.md || (f.id ? false : undefined), zalo: f.zalo }); gom(r); if (F !== f) return true;
  if (f.xong) { D.close(); toast(r.loi || (r.co ? 'Số này có trong danh sách rồi.' : 'Đã lưu vào danh sách tài khoản.'), null, r.loi ? 9000 : 0); return true; } if (!f.id) { CH.clear(); CH.add(String(r.id)); } for (const v of [...CH]) if (!dong(v)) CH.delete(v); veDs(); $(`.bkr[data-v="${r.id}"]`, D)?.scrollIntoView({ block: 'nearest' }); if (r.loi) toast(r.loi, null, 9000); else if (r.co) toast('Số này có trong danh sách rồi.'); return true;
};

/* ---------- mã QR ---------- */
/** Ảnh mã QR kèm tên ngân hàng, số và tên chủ, để gửi qua nơi không có thẻ ngân hàng */
const anhQR = async t => {
  const m = new Image(); m.src = `/q/b${t.bin}-${encodeURIComponent(t.so)}`; await m.decode(); await document.fonts?.ready; const v = document.createElement('canvas'), W = v.width = 720, x = v.getContext('2d'); v.height = 940; x.fillStyle = '#fff'; x.fillRect(0, 0, W, v.height); x.imageSmoothingEnabled = false; x.drawImage(m, 60, 40, 600, 600); x.fillStyle = '#12172a'; x.textAlign = 'center';
  const viet = (s, y, c, d) => { let k = c; do { x.font = `${d} ${k}px "Be Vietnam Pro",system-ui,sans-serif`; k -= 2; } while (x.measureText(s).width > W - 60 && k > 16); x.fillText(s, W / 2, y); }; viet(t.nh, 712, 40, 500); viet(t.so, 786, 58, 700); if (t.ten) viet(t.ten, 850, 36, 500); x.fillStyle = '#525a70'; viet('Quét bằng app ngân hàng để chuyển khoản', 906, 26, 400);
  const b = await new Promise((ok, ko) => v.toBlob(y => (y ? ok(y) : ko(new Error('Máy này không vẽ được ảnh mã QR'))), 'image/png')); return new File([b], `QR ${t.nh} ${t.so}.png`, { type: 'image/png' });
};
const xemQR = v => { const t = dong(v); dlg('Mã QR chuyển khoản', `<img class="qr2" src="/q/b${t.bin}-${esc(t.so)}" alt="Mã QR chuyển khoản tới ${esc(t.nh)} ${esc(t.so)}"><p class="nhg"><b class="stk">${esc(t.so)}</b><br>${esc([t.nh, t.ten].filter(Boolean).join(', '))}</p><p class="sm dim">Đưa màn hình cho người trả tiền quét bằng app ngân hàng.</p><div class="row wrap"><button type="button" class="b" data-a="chepstk" data-v="${esc(t.so)}">${ic('chep')}Chép số</button><button type="button" class="b" data-a="nkve">Quay lại</button></div>`); };

/* ---------- xử lý bấm ---------- */
const boDong = async (t, zalo) => {
  const r = await api('nganhang/xoa', { tk: t.id, zalo }); gom(r); CH.delete(String(t.id)); const { cu } = r, s = seq; veDs(); toast(`Đã bỏ ${t.nh} ${t.so}.`, () => lam(async () => { gom(await api('nganhang/luu', cu)); if (s === seq && D.open && $('#ctds', D) && D.classList.contains('bkd')) veDs(); toast('Đã đưa lại vào danh sách.'); })());
};
const menuDong = (v, x, y) => {
  const t = dong(v); if (!t) return; const g = v[0] === 'g';
  menu([g ? ['nkluug', 'cong', 'Lưu vào danh sách', v] : ['nksua', 'but', 'Sửa', v], !g && ['nkmd', 'sao', t.md ? 'Thôi làm mặc định' : 'Đặt làm mặc định', v], '-', ['chepstk', 'chep', 'Chép số tài khoản', t.so], ['nkchep', 'chep', 'Chép cả ngân hàng, số, tên', v], chen && ['nkchen', 'but', 'Chèn dạng chữ vào ô soạn', v], ['nkxqr', 'bang', 'Xem mã QR', v], '-', g ? ['nkbog', 'x', 'Bỏ khỏi gợi ý', v] : ['nkxoa', 'xoa', 'Xoá khỏi danh sách', v, 'do']], x, y);
};
export const nhMenu = menuDong;
/** Lưu số trên một thẻ ngân hàng trong khung chat. n: { ten, stk, chu, bin } */
export const luuTheNH = async n => {
  anMenu(); const s = ++seq; gom(await api('nganhang')); if (s !== seq) return; const k = x => flat(x).replace(/[^a-z0-9]/g, '').replace(/bank$/, ''), bin = Number(n.bin) || NB.ds.find(b => k(b.ten) === k(n.ten) || b.kt.split(' ').some(x => x === k(n.ten)))?.bin || 0, co = NB.tk.find(t => t.so === String(n.stk).toUpperCase() && (!bin || t.bin === bin));
  if (co) return toast(`${co.nh} ${co.so} có trong danh sách rồi.`); moForm({ bin, so: String(n.stk), ten: hoa(n.chu || ''), zalo: [], xong: true });
};
export const CNGH = {
  nkchon: e => { if (e.checked) CH.add(e.dataset.v); else CH.delete(e.dataset.v); veChan(); },
  nkqr: e => { NB.kemQR = e.checked; localStorage['mm.nhqr'] = e.checked ? '1' : '0'; const y = $('#ctds', D).scrollTop; veDs(); $('#ctds', D).scrollTop = y; $('[data-c=nkqr]', D)?.focus({ preventScroll: true }); },
};
export const ANGH = {
  guinh: () => guiNH(), nkthem: () => moThem(), nkve: () => veDs(), nkhet: () => { het = true; veRows(); }, nklai: () => hoiZalo(seq, true),
  nknh: () => { doc(); veNH(); }, nkform: () => veForm(), nknhc: x => { F.bin = Number(x); veForm(F.so ? (F.ten ? '' : 'ten') : 'so'); },
  nkchu: (x, e) => { const o = $('[name=so]', D), chu = o.inputMode === 'numeric'; o.inputMode = chu ? 'text' : 'numeric'; e.textContent = chu ? 'Số tài khoản chỉ có số' : 'Số tài khoản có chữ cái'; o.blur(); o.focus(); },
  nkmenu: (x, e) => menuDong(x, ...canh(e)),
  nksua: x => { anMenu(); const t = dong(x); if (t) moForm({ id: t.id, bin: t.bin, so: t.so, ten: t.ten, ghi: t.ghi, md: !!t.md, co: t.zalo, zalo: NB.zalo.filter(a => t.zalo.includes(a)), goc: t }); },
  nkluug: x => { anMenu(); const t = dong(x); if (t) moForm({ bin: t.bin, so: t.so, ten: t.ten, zalo: [], goc: t }); },
  nkmd: async x => { anMenu(); const t = dong(x); if (!t) return; gom(await api('nganhang/md', { tk: t.id, on: !t.md })); veRows(); toast(t.md ? 'Đã bỏ mặc định.' : `Từ giờ mở bảng là chọn sẵn ${t.nh} ${t.so}.`); },
  nkchep: async x => { anMenu(); await chep(chuDong(dong(x))); toast('Đã chép ngân hàng, số và tên chủ.'); },
  nkxqr: x => { anMenu(); xemQR(x); },
  nkbog: async x => { anMenu(); const t = dong(x); gom(await api('nganhang/xoa', { goi: { bin: t.bin, so: t.so } })); CH.delete(x); veRows(); toast('Đã bỏ khỏi gợi ý.', () => lam(async () => { gom(await api('nganhang/xoa', { goi: { bin: t.bin, so: t.so }, on: false })); veRows(); })()); },
  nkxoa: async x => { anMenu(); const t = dong(x); if (!t) return; const z = t.zalo.filter(a => NB.zalo.includes(a)); if (!z.length) return boDong(t, false); dlg('Xoá tài khoản này?', `<p><b>${esc(t.nh)} ${esc(t.so)}</b> cũng đang nằm trong danh sách của Zalo ${esc(z.map(nick).join(', '))}.</p><div class="row wrap"><button type="button" class="b p do" data-a="nkxoa2" data-v="1 ${t.id}">Xoá cả trong Zalo</button><button type="button" class="b" data-a="nkxoa2" data-v="0 ${t.id}">Chỉ bỏ khỏi app</button><button type="button" class="b" data-a="nkve">Thôi</button></div>`); },
  nkxoa2: async (x, e) => { const [z, id] = x.split(' '), t = dong(id); e.disabled = true; try { await boDong(t, z === '1'); } finally { e.disabled = false; } },
  nkchen: async x => { anMenu(); const t = dong(x); D.close(); await chen(chuDong(t), []); if (t.id) api('nganhang/dung', { tk: [t.id] }).catch(() => {}); },
  /** Gửi thẻ qua Zalo, hoặc chèn chữ và ảnh mã QR vào ô soạn của nơi khác */
  nkgui: async (x, e) => {
    const L = [...CH].map(dong).filter(Boolean).sort((a, b) => (NB.tk.indexOf(a) + 1 || 999) - (NB.tk.indexOf(b) + 1 || 999)), tk = L.filter(t => t.id).map(t => t.id), w = $('.warn', D); if (!L.length || e.disabled) return; if (S.conv !== CUOC) throw new Error('Bảng này mở từ một cuộc trò chuyện khác nên chưa gửi. Mở lại đúng cuộc đó rồi làm lại.'); e.disabled = true; w.hidden = true; const cu = e.textContent;
    try {
      if (!theZalo(S.c)) { const A = NB.kemQR ? await Promise.all(L.map(anhQR)) : []; if (S.conv !== CUOC) return; D.close(); await chen(L.map(chuDong).join('\n\n'), A); if (tk.length) api('nganhang/dung', { tk }).catch(() => {}); return; }
      // Gửi từng cái: đứt giữa chừng thì cái đã đi được bỏ chọn, bấm Gửi lần nữa không gửi trùng
      const n = L.length; for (const [i, t] of L.entries()) { e.textContent = n > 1 ? `Đang gửi ${i + 1} trên ${n}` : 'Đang gửi'; try { await api('nganhang', { id: CUOC, ...(t.id ? { tk: [t.id] } : { goi: [{ bin: t.bin, so: t.so, ten: t.ten }] }) }); } catch (y) { veRows(); throw i ? new Error(`Đã gửi ${i} trên ${n} tài khoản, còn lại chưa đi. ${y.message}`) : y; } CH.delete(t.id ? String(t.id) : khoaG(t)); } DD.hoi = null; if (D.open && D.classList.contains('bkd')) D.close(); toast(n > 1 ? `Đã gửi ${n} thẻ tài khoản.` : 'Đã gửi thẻ tài khoản.');
    } catch (y) { w.textContent = y.message; w.hidden = false; } finally { e.textContent = cu; e.disabled = false; if (D.open && $('#ctds', D)) veChan(); }
  },
};
