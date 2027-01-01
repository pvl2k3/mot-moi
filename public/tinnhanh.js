/* Tin nhắn nhanh: gõ dấu / để chèn, bảng quản lý, ảnh kèm theo, chép qua lại với tin nhanh của Zalo. */
import { $, D, DD, H, S, ST, acc, anToast, api, dlg, esc, flat, ic, lam, nut, toast } from './chung.js';
import { N, chuCua, chen, duocGui, layTin, themMau } from './chat.js';
import { anMenu, chuotPhai, menu } from './chuot.js';
import { datGoi } from './neche.js';
import { dayLen } from './tailen.js';

const loi = '<p class="warn" role="alert" hidden></p>'; /** CHO: đoạn "/tắt" đang gõ dở trong ô soạn lúc mở bảng quản lý, chọn một tin thì thay đúng đoạn đó */
let CHO = null, MAU = null, ZL = [], G = null, q0 = '', F = null;
const nhan = r => { MAU = r.ds; ZL = r.zalo || []; return MAU; }, napMau = async () => MAU ?? nhan(await api('mau')), cua = x => MAU?.find(q => q.id === Number(x));
export const xoaMau = () => { MAU = null; q0 = ''; };
/** Điền chỗ trống trong mẫu: {ten} là người đang nhắn, {ngay} {gio} là lúc này */
const dien = s => { const n = new Date(), p = x => String(x).padStart(2, '0'); return s.replace(/\{(ten|tên|ngay|ngày|gio|giờ)\}/gi, (a, k) => ({ ten: S.c?.name || '', ngay: `${p(n.getDate())}/${p(n.getMonth() + 1)}/${n.getFullYear()}`, gio: `${p(n.getHours())}:${p(n.getMinutes())}` }[flat(k)])); };
const anhDau = q => (q.tep?.[0]?.anh ? `<img class="mauh" src="/u/m${q.id}/0" loading="lazy" decoding="async" alt="">` : q.tep ? ic('kep') : ''), tomTat = q => esc(q.chu.replace(/\s+/g, ' ').slice(0, 200)) || `${q.tep?.length || 0} ảnh`;
/** Khớp đúng từ gõ tắt đứng trước, rồi tới chữ nằm trong nội dung */
const loc = (l, k) => (k ? [...l.filter(q => q.tat.startsWith(k)), ...l.filter(q => !q.tat.startsWith(k) && flat(`${q.tat} ${q.chu}`).includes(k))] : l);

/* ---------- gõ dấu / ---------- */
/** Đang gõ "/tắt" ở đầu tin hoặc sau khoảng trắng thì gợi ý. Trả true khi bảng gợi ý đang mở. */
export const goiMau = async x => { const t = x.value.slice(0, x.selectionStart), m = /(?:^|\s)\/([^\s/]{0,20})$/.exec(t); if (!m) return anMau(); const l = await napMau(); if ($('#draft') !== x || x.value.slice(0, x.selectionStart) !== t) return; const k = flat(m[1]), bot = t.trim() === `/${m[1]}` && S.c?.bot?.lenh || [], L = [...bot.filter(([a]) => a.startsWith(k)).slice(0, 30).map(([tat, chu]) => ({ tat, chu, lenh: 1 })), ...loc(l, k).slice(0, 100)]; G = { L, i: 0, tu: t.length - m[1].length - 1, den: t.length, x }; veMau(); };
const veMau = () => { const e = $('#goiten'); if (!e) return; const cb = G.L.some(q => q.lenh); e.innerHTML = G.L.map((q, i) => `<button type="button" data-a="mauchon" data-v="${i}"${i === G.i ? ' aria-current="true"' : ''}><b>/${esc(q.tat)}</b><span class="mot dim">${q.lenh ? esc(q.chu) : tomTat(q)}</span>${anhDau(q)}</button>`).join('') + (cb ? '' : `<button type="button" data-a="qlmau" class="dim">${ic('but')}<span>${G.L.length ? 'Tìm, sửa tin nhắn nhanh' : 'Chưa có tin nhanh nào khớp, bấm để thêm'}</span></button>`); e.hidden = false; datGoi(); $('[aria-current]', e)?.scrollIntoView({ block: 'nearest' }); };
export const anMau = () => { if (G) { G = null; const e = $('#goiten'); if (e) e.hidden = true; } };
/** Đưa một tin nhanh vào ô soạn: chữ thay cho đoạn từ a tới b, ảnh thì đính kèm */
const chenMau = async (q, x, a, b) => { const id = S.conv; if (q.chu) { x.setRangeText(dien(q.chu), a, b, 'end'); } else x.setRangeText('', a, b, 'end'); x.dispatchEvent(new Event('input', { bubbles: true })); x.focus(); q.dung = (q.dung || 0) + 1; const p = api('mau/dung', { id: q.id }); p.catch(() => {}); if (!q.tep) return; if (N(id).sua) return toast('Đang sửa tin nên chỉ thêm được chữ, không kèm ảnh.');
  /* lần đầu hỏi chung một lượt cho mọi ảnh, bấm tải lại thì hỏi riêng ảnh đó */ const hoi = new Set(); themMau(q.id, q.tep, async i => { const r = await (hoi.has(i) ? api('mau/dung', { id: q.id, i }) : (hoi.add(i), p)), t = r.tep.find(t => t.i === i); if (!t) throw new Error(r.dut ? 'ảnh nằm trong kho Telegram, lúc này chưa lấy về được. Thử lại sau ít phút' : 'ảnh này không còn trên máy chủ'); const { i: _, ...tep } = t; return tep; }, id);
};
const chonMau = i => { const q = G?.L[i]; if (!q) return; const { x, tu, den } = G; anMau(); if (q.lenh) { x.value = ''; x.dispatchEvent(new Event('input', { bubbles: true })); return H.lenh('botlenh', `/${q.tat}`); } return lam(chenMau)(q, x, tu, den); };
/** Phím trong lúc bảng gợi ý mở, trả true nếu đã dùng phím này */
export const phimMau = e => { if (!G) return false; if (['ArrowDown', 'ArrowUp'].includes(e.key) && G.L.length) { G.i = (G.i + (e.key === 'ArrowDown' ? 1 : G.L.length - 1)) % G.L.length; veMau(); return true; } if (['Enter', 'Tab'].includes(e.key) && G.L.length) { chonMau(G.i); return true; } if (e.key === 'Escape') { anMau(); return true; } return false; };

/* ---------- bảng quản lý ---------- */
const coO = () => !!$('#draft') && duocGui() && !N().sua;
const dong = q => `<li class="tnr" data-v="${q.id}"><button type="button" class="grow" data-a="${coO() ? 'mauchen' : 'mausua'}" data-v="${q.id}" title="${coO() ? 'Chèn vào ô soạn' : 'Sửa'}"><b>/${esc(q.tat)}</b><span class="sm dim">${tomTat(q)}</span>${q.z?.length ? `<small class="dim">Có trên ${esc(q.z.map(a => acc(a)?.name).filter(Boolean).join(', '))}</small>` : ''}</button>${anhDau(q)}${nut('mausua', 'but', `Sửa /${q.tat}`, q.id)}${nut('mauxoa', 'x', `Xoá /${q.tat}`, q.id)}</li>`;
const veDs = () => { const e = $('#mauds'); if (!e) return; const l = loc(MAU, flat(q0.trim())); e.innerHTML = l.length ? l.map(dong).join('') : `<li class="dim">${MAU.length ? 'Không có tin nhanh nào khớp.' : 'Chưa có tin nhắn nhanh nào.'}</li>`; };
const qlMau = async () => {
  if (G) CHO = { conv: S.conv, tu: G.tu, den: G.den, chu: G.x.value.slice(G.tu, G.den) }; else if (!D.open) CHO = null; anMenu(); anMau(); await napMau(); const Z = ST.accs.filter(a => a.kind === 'zalo' && a.gui && a.tt?.st === 'ok');
  dlg('Tin nhắn nhanh', `<p class="sm dim">${coO() ? 'Bấm vào một dòng để chèn vào ô soạn. ' : ''}Trong ô soạn tin, gõ dấu / rồi gõ từ tắt là ra. Dùng {ten}, {ngay}, {gio} để app tự điền.</p>${MAU.length > 5 ? `<div class="find">${ic('tim')}<input id="mauq" type="search" autocomplete="off" aria-label="Tìm tin nhắn nhanh" placeholder="Tìm từ tắt, nội dung" value="${esc(q0)}"></div>` : ''}<ul id="mauds"></ul><div class="row wrap"><button class="b p" data-a="mausua">Thêm mới</button>${Z.map(a => `<button class="b" data-a="mauzalo" data-v="${a.id}">Chép từ ${esc(a.name)}</button>`).join('')}</div>`, 'maud'); if (MAU.length <= 5) q0 = ''; veDs();
};
document.addEventListener('input', e => { if (e.target.id === 'mauq') { q0 = e.target.value; veDs(); } });
chuotPhai('.tnr', (e, { x, y }) => { const v = e.dataset.v, q = cua(v); menu([coO() && ['mauchen', 'tia', 'Chèn vào ô soạn', v], q?.chu && ['cheplink', 'chep', 'Sao chép nội dung', q.chu], ['mausua', 'but', 'Sửa', v], ['mauxoa', 'xoa', 'Xoá', v]], x, y); });

/* ---------- thêm, sửa ---------- */
const veAnhF = () => { const e = $('#mauanh'); if (e) e.innerHTML = F.tep.map((t, i) => `<span class="maua">${t.dang ? '<i class="dim sm">Đang lên</i>' : `<img src="${t.id ? `/u/${t.id}` : `/u/m${F.id}/${t.i}`}" alt="${esc(t.name)}">`}${nut('mauboanh', 'x', `Bỏ ${t.name}`, i)}</span>`).join('') + (F.tep.length < 20 ? `<button type="button" class="b" data-a="mauthemanh">${ic('anh')}Thêm ảnh</button>` : ''); };
/** goc: tin nhanh đang sửa, hoặc { chu, tep } lấy từ một tin để lưu thành tin nhanh mới */
const suaMau = goc => {
  F = { id: goc.id || 0, tep: (goc.tep || []).map(t => ({ ...t })) }; const dau = F.tep.map(t => t.id || t.i).join(), Z = ZL.map(acc).filter(a => a?.id), nho = localStorage['mm.mauz'] === '1';
  dlg(goc.id ? 'Sửa tin nhanh' : 'Thêm tin nhanh', `<form class="gap8" data-f="mau" data-v="${goc.id || ''}"><label class="f">Từ gõ tắt, không dấu và không cách<input name="tat" maxlength="20" required autocomplete="off" value="${esc(goc.tat || '')}" placeholder="vidu: stk"></label><label class="f">Nội dung<textarea name="chu" rows="5" maxlength="4000">${esc(goc.chu || '')}</textarea></label><div id="mauanh" class="row wrap"></div>${Z.length ? `<div class="mauz">${Z.map(a => `<label class="chon"><input type="checkbox" name="z_${a.id}"${goc.z?.includes(a.id) || (!goc.id && nho) ? ' checked' : ''}><span class="grow">Lưu cả trên ${esc(a.name)}</span></label>`).join('')}<p class="sm dim">Lưu trên Zalo thì điện thoại cũng có tin nhanh này. Ở điện thoại, {ten}, {ngay}, {gio} không tự điền${goc.tep?.length > 1 ? ', và mỗi tin nhanh chỉ kèm một ảnh' : ''}.</p></div>` : ''}${loi}<div class="row"><button class="b p">Lưu</button><button type="button" class="b" data-a="qlmau">Quay lại</button></div></form>`);
  DD.hoi = () => F && F.tep.map(t => t.id || t.i).join() !== (goc.id ? dau : '') && 'Ảnh của tin nhanh chưa lưu.'; veAnhF(); $('input', D).focus();
};
const themAnh = () => { const f = document.createElement('input'), o = F; f.type = 'file'; f.accept = 'image/*'; f.multiple = true; f.addEventListener('change', lam(async () => { for (const t of [...f.files].slice(0, 20 - o.tep.length)) { const m = { name: t.name, dang: true }; o.tep.push(m); veAnhF(); try { const r = await dayLen(t, { name: t.name }); if (!r.anh) throw new Error(`${t.name} không phải ảnh.`); Object.assign(m, r, { dang: false }); } catch (e) { o.tep = o.tep.filter(y => y !== m); if (F === o) veAnhF(); throw e; } if (F === o) veAnhF(); } })); f.click(); };
/** Sau khi chép từ Zalo: những tin trùng từ gõ tắt mà khác chữ thì để chủ chọn lấy bản nào */
const chuaAnh = r => (r.thieu?.length ? ` Ảnh của ${r.thieu.map(t => `/${t}`).join(', ')} chưa lấy về được, chép lại sau ít phút.` : '');
const hoiKhac = (a, r) => dlg('Trùng từ gõ tắt', `<form class="gap8" data-f="maukhac" data-v="${esc(a)}"><p>${r.n || r.doi ? `Đã chép ${r.n + r.doi} tin. ` : ''}${esc(chuaAnh(r)).trim()} ${r.khac.length} tin dưới đây có ở cả hai nơi mà nội dung khác nhau. Tích tin nào thì lấy bản trên Zalo thay cho bản trong app.</p><ul class="mauk">${r.khac.map(k => `<li><label class="chon"><input type="checkbox" name="${esc(k.tat)}"><span class="grow"><b>/${esc(k.tat)}</b><span class="sm">Trong app: ${esc(k.app) || 'chỉ có ảnh'}</span><span class="sm">Trên Zalo: ${esc(k.zalo) || 'chỉ có ảnh'}</span></span></label></li>`).join('')}</ul>${loi}<div class="row"><button class="b p">Lấy những tin đã tích</button><button type="button" class="b" data-a="qlmau">Giữ bản trong app</button></div></form>`);
const xoa1 = async (x, zalo) => { const q = cua(x), r = await api('mau/xoa', { id: Number(x), zalo: zalo || undefined }); nhan(r); await qlMau(); if (r.loi) return toast(r.loi, null, 9000); toast(`Đã xoá /${q.tat}.`, zalo || q.tep ? null : () => lam(async () => { nhan(await api('mau', { tat: q.tat, chu: q.chu })); if ($('#mauds')) veDs(); })()); };

export const AMN = {
  qlmau: () => qlMau(), mauchon: x => chonMau(Number(x)), mausua: async x => { anMenu(); await napMau(); suaMau(cua(x) || {}); },
  mauchen: async x => { anMenu(); const q = cua(x), e = $('#draft'); if (!q || !e || !coO()) return; const v = CHO, co = v?.conv === S.conv && e.value.slice(v.tu, v.den) === v.chu, a = co ? v.tu : e.selectionStart, b = co ? v.den : e.selectionEnd; /* đọc chỗ con trỏ trước khi đóng bảng: đóng xong trình duyệt đưa con trỏ về đầu ô */ CHO = null; D.close(); await chenMau(q, e, a, b); },
  mauxoa: x => { anMenu(); const q = cua(x); if (!q) return; const z = (q.z || []).filter(a => ZL.includes(a)); if (!z.length && !q.tep) return xoa1(x); dlg(`Xoá /${esc(q.tat)}?`, `<p>${z.length ? `Tin nhanh này cũng đang có trên ${esc(z.map(a => acc(a).name).join(', '))}.` : 'Ảnh kèm theo cũng mất, không hoàn tác được.'}</p><div class="row wrap">${z.length ? `<button class="b p" data-a="mauxoa2" data-v="${q.id} z">Xoá cả trên Zalo</button><button class="b" data-a="mauxoa2" data-v="${q.id}">Chỉ xoá trong app</button>` : `<button class="b p" data-a="mauxoa2" data-v="${q.id}">Xoá</button>`}<button class="b" data-a="qlmau">Thôi</button></div>`); },
  mauxoa2: x => { const [id, z] = x.split(' '); return xoa1(id, z === 'z'); },
  mauzalo: async x => { toast('Đang lấy tin nhanh từ Zalo', null, 60_000); const r = await api('mau/zalo', { acc: x }); anToast(); nhan(r); if (r.khac.length) return hoiKhac(x, r); await qlMau(); toast((r.n ? `Đã chép ${r.n} tin nhanh từ ${acc(x).name}.` : 'Zalo không có tin nhanh nào mới.') + chuaAnh(r), null, r.thieu?.length ? 9000 : undefined); },
  mauthemanh: () => themAnh(), mauboanh: x => { F.tep.splice(Number(x), 1); veAnhF(); },
  chenmau: () => { anMenu(); const x = $('#draft'); x.focus(); chen(/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '/' : ' /'); return goiMau(x); },
  /** Lưu một tin đang có thành tin nhanh */
  maulu: async x => { anMenu(); const { m, c } = await layTin(x); await napMau(); const tep = m.kind === 'photo' ? (await api('keptu', { acc: c.acc, r: [String(m.r)] })).tep : []; suaMau({ chu: chuCua(m), tep }); },
};
export const formMau = async (k, d, f) => {
  if (k === 'maukhac') { const lay = Object.keys(d), r = await api('mau/zalo', { acc: f.dataset.v, lay }); nhan(r); await qlMau(); toast((lay.length ? `Đã lấy ${r.doi} tin theo bản trên Zalo.` : 'Giữ nguyên các bản trong app.') + chuaAnh(r), null, r.thieu?.length ? 9000 : undefined); return true; }
  if (k !== 'mau') return false; if (F.tep.some(t => t.dang)) throw new Error('Ảnh đang tải lên, đợi một chút rồi bấm Lưu.'); if (!d.chu.trim() && !F.tep.length) throw new Error('Viết nội dung hoặc thêm một ảnh.');
  const zalo = ZL.filter(a => d[`z_${a}`]); if (!f.dataset.v && ZL.length) localStorage['mm.mauz'] = zalo.length ? '1' : '0'; const r = await api('mau', { id: Number(f.dataset.v) || undefined, tat: d.tat, chu: d.chu, tep: F.tep.filter(t => t.id).map(t => t.id), giu: F.tep.filter(t => !t.id).map(t => t.i), zalo }); F = null; nhan(r); q0 = ''; await qlMau(); toast(r.loi || 'Đã lưu tin nhanh.', null, r.loi ? 9000 : undefined); return true;
};
