/* Ảnh, tệp gửi kèm câu hỏi cho trợ lý: nút chọn, dán, kéo thả, chụp màn hình, và cách hiện trong khung hỏi đáp. */
import { $, D, H, S, esc, ic, lam, mb, nut, toast } from './chung.js';
import { banKhi } from './banmoi.js';
import { dayLen, thoi } from './tailen.js';
import { chupManHinh, coChup, veAnh } from './ve.js';
import { hinhTep } from './loaitep.js';
import { nutTep } from './taive.js';
import { moTep } from './xem.js';

const NHIEU = 10, TO = 100 * 1048576, ANH = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|heic|heif)$/i;
const DOC = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|heic|heif|pdf|xlsx|xlsm|docx|pptx|txt|csv|tsv|md|json|xml|html?|log|ini|srt|ya?ml|mp3|m4a|aac|ogg|oga|opus|wav|amr|flac|mp4|mov|m4v|webm|3gp|mkv)$/i;
/** Tệp đang chờ trong ô hỏi, giữ nguyên khi qua trang khác rồi quay lại */
export const KEM = []; let kn = 0; banKhi(() => KEM.length > 0);
const oHoi = () => $('#ask2') || $('#ask1'), o1 = () => $('#hkem');
const tt = t => (t.hong ? esc(t.hong) : t.dang ? `${t.dut ? 'Mất mạng, đang thử lại' : 'Đang tải lên'} ${t.pt || 0}%` : mb(t.size) || '1 KB');
export const veKem = () => { const e = o1(); if (e) e.innerHTML = KEM.map(t => `<div class="kt" data-k="${t.k}">${t.xem ? `<img src="${esc(t.xem)}" alt="">` : hinhTep(t.name, ' nho')}<span class="grow"><span>${esc(t.name)}</span><small${t.hong ? ' class="warn"' : ''}>${tt(t)}</small></span>${t.hong ? nut('hklai', 'xoay', `Tải lại ${t.name}`, t.k) : ''}${nut('hkbo', 'x', `Bỏ ${t.name}`, t.k)}</div>`).join(''); const k = $('#talk'); if (k?.day) k.scrollTop = k.scrollHeight; };
/** Ảnh iPhone dạng HEIC: máy Apple tự mở được thì đổi sang JPG ngay tại đây, vì máy chủ không đọc được dạng này */
const doiHeic = async f => { let b; try { b = await createImageBitmap(f); } catch { throw new Error(`Máy này không mở được ${f.name}. Lưu ảnh đó thành .jpg, hoặc chụp màn hình ảnh rồi gửi.`); } const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); const j = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); return new File([j], f.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }); };
const len = t => { Object.assign(t, { dang: true, hong: '', bo: false, pt: 0 }); t.viec = (async () => { try { if (/\.hei[cf]$/i.test(t.f.name)) { t.f = await doiHeic(t.f); Object.assign(t, { name: t.f.name, size: t.f.size, xem: URL.createObjectURL(t.f) }); veKem(); } const r = await dayLen(t.f, t, (n, dut) => { t.pt = Math.floor(n / t.size * 100); t.dut = dut; const e = $(`#hkem [data-k="${t.k}"] small`); if (e) e.textContent = tt(t); }); t.id = r.id; } catch (e) { if (!e.bo) t.hong = e.message || 'Không tải lên được'; } finally { t.dang = false; } veKem(); })(); };
export const themKem = files => {
  for (const f of files) {
    if (KEM.length >= NHIEU) { toast(`Mỗi câu hỏi kèm tối đa ${NHIEU} tệp.`); break; } const d = /\.[^.]{1,8}$/.exec(f.name)?.[0].toLowerCase() || '';
    const loi = !f.size ? `${f.name} là thư mục hoặc tệp trống nên không gửi được.` : f.size > TO ? `${f.name} nặng ${mb(f.size)}, trợ lý chỉ đọc được tới ${mb(TO)}.` : /^\.(xls|doc|ppt)$/.test(d) ? `Trợ lý chưa đọc được tệp ${d} đời cũ. Mở ra, lưu thành ${d}x rồi gửi lại.` : !DOC.test(f.name) ? `Trợ lý chưa đọc được loại tệp ${d || 'này'}. Gửi được ảnh, PDF, Word, Excel, PowerPoint, tệp chữ và ghi âm.` : '';
    if (loi) { toast(loi, null, 8000); continue; } const t = { k: ++kn, f, name: f.name, size: f.size, anh: ANH.test(f.name), xem: /^image\/(jpeg|png|webp|gif|bmp|avif)$/.test(f.type) ? URL.createObjectURL(f) : '' }; KEM.push(t); len(t);
  } veKem(); if (!KEM.length) return; if (H.here() !== 'troly') location.hash = 'troly'; else if (!matchMedia('(pointer:coarse)').matches) oHoi()?.focus({ preventScroll: true });
};
/** Đợi các tệp lên hết rồi lấy ra để gửi. Có tệp hỏng thì giữ nguyên trong ô cho người dùng bấm tải lại. */
export const layKem = async () => { while (KEM.some(t => t.dang)) await Promise.all(KEM.map(t => t.viec)); const h = KEM.find(t => t.hong); if (h) throw new Error(`${h.name}: ${h.hong}`); return KEM.splice(0).map(t => ({ k: t.id, name: t.name, size: t.size, loai: t.anh ? 'anh' : '', xem: t.xem })); };
/** Nút đính kèm đứng đầu ô hỏi. gon: chỉ một nút, cho trang Hôm nay */
export const nutKem = gon => `${gon ? '' : nut('hkanh', 'anh', 'Gửi ảnh cho trợ lý')}${nut('hktep', 'kep', gon ? 'Gửi ảnh, tệp cho trợ lý' : 'Gửi tệp cho trợ lý')}${!gon && coChup ? nut('hkchup', 'chup', 'Chụp màn hình rồi hỏi') : ''}`;
/** Những tệp nằm trong bong bóng câu hỏi */
export const kemHoi = l => { const A = l.filter(t => t.loai === 'anh'), T = l.filter(t => t.loai !== 'anh'); return `${A.length ? `<div class="uanh n${Math.min(3, A.length)}">${A.map(t => `<button data-a="hkxem" data-v="${esc(t.k)}" aria-label="Xem ${esc(t.name)}"><img src="${esc(t.xem || `/${A.length > 1 ? 't' : 'v'}/k${t.k}`)}" alt="${esc(t.name)}"></button>`).join('')}</div>` : ''}${T.map(t => `<div class="file fm"><button class="fm1" data-a="hkxem" data-v="${esc(t.k)}">${hinhTep(t.name)}<span>${esc(t.name)}<small>${mb(t.size) || '1 KB'}</small></span></button>${nutTep(`k${t.k}/0`, t.name, 'mot')}</div>`).join('')}`; };
/** Ảnh, tệp nằm trong các tin mà câu trả lời dẫn tới: hiện luôn dưới câu trả lời để bấm xem, khỏi phải mở từng tin */
export const kemDap = src => {
  const A = src.filter(s => s.t === 'photo' || s.t === 'video').slice(0, 9), T = src.filter(s => s.f).flatMap(s => s.f.map(f => [s, ...f])).slice(0, 8); if (!A.length && !T.length) return '';
  return `<div class="akem">${A.length ? `<div class="aanh">${A.map(s => `<button data-a="hkanhtin" data-v="${s.r}" title="${esc(`${s.who}, ${s.ten}`)}" aria-label="Xem ${s.t === 'video' ? 'video' : 'ảnh'} của ${esc(s.who)}"><img src="/t/${s.r}" loading="lazy" alt="">${s.t === 'video' ? `<span class="vdt">${ic('phat')}</span>` : ''}<span class="cite">${s.i}</span></button>`).join('')}</div>` : ''}${T.map(([s, i, ten, size]) => `<div class="file fm"><button class="fm1" data-a="hktin" data-v="${s.r}/${i}">${hinhTep(ten)}<span>${esc(ten)}<small>${[mb(size), esc(s.who)].filter(Boolean).join(', ')}</small></span></button>${nutTep(`${s.r}/${i}`, ten, 'mot')}</div>`).join('')}</div>`;
};
const chon = nhan => { const f = document.createElement('input'); f.type = 'file'; f.multiple = true; if (nhan) f.accept = nhan; f.hidden = true; f.id = 'hkf'; $('#hkf')?.remove(); f.addEventListener('change', () => { themKem([...f.files]); f.remove(); }); document.body.append(f); f.click(); };
const tenAnh = (d, duoi) => { const n = new Date(), h = x => String(x).padStart(2, '0'); return `${d}-${h(n.getHours())}${h(n.getMinutes())}${h(n.getSeconds())}.${duoi}`; };
const timTin = r => { for (const m of S.chat || []) if (m.role === 'a') { const s = (m.src || []).find(s => s.r === Number(r)); if (s) return s; } return null; };
export const AKH = {
  hkanh: () => chon('image/*'), hktep: () => chon(''),
  hkbo: x => { const i = KEM.findIndex(t => t.k === Number(x)); if (i < 0) return; const [t] = KEM.splice(i, 1); thoi(t); if (t.xem) URL.revokeObjectURL(t.xem); veKem(); oHoi()?.focus({ preventScroll: true }); }, hklai: x => { const t = KEM.find(t => t.k === Number(x)); if (t) { len(t); veKem(); } },
  hkchup: async () => { const h = await chupManHinh(); if (!h) return; const b = await veAnh(h, { ten: 'Ảnh chụp màn hình' }); if (b) themKem([new File([b], tenAnh('chup-man-hinh', b.type === 'image/png' ? 'png' : 'jpg'), { type: b.type })]); },
  hkxem: x => moTep(`k${x}`, 0, { self: true, ts: (S.chat || []).find(m => m.role === 'u' && (m.src || []).some(t => t.k === x))?.ts || Date.now() }),
  hkanhtin: x => { const s = timTin(x); return moTep(x, 0, { who: s?.who === 'Bạn' ? '' : s?.who, self: s?.who === 'Bạn', cn: s?.ten, ts: s?.ts, conv: s?.conv }); }, hktin: x => { const [r, i] = x.split('/'), s = timTin(r); return moTep(r, i, { who: s?.who === 'Bạn' ? '' : s?.who, self: s?.who === 'Bạn', cn: s?.ten, ts: s?.ts, conv: s?.conv, thu: s?.t === 'mail' }); },
};
const nhanDuoc = () => !!oHoi() && !D.open;
document.addEventListener('paste', e => { if (!nhanDuoc() || (e.target.matches?.('input,textarea') && e.target !== oHoi())) return; const F = [...(e.clipboardData?.files || [])]; if (!F.length || e.clipboardData.types.includes('text/plain')) return; e.preventDefault(); themKem(F.map(f => (/^image\.\w+$/.test(f.name) ? new File([f], tenAnh('anh-dan', f.name.slice(6)), { type: f.type }) : f))); });
let thaT = 0; const laTep = e => nhanDuoc() && e.dataTransfer?.types.includes('Files') && !!e.target.closest?.('#main');
document.addEventListener('dragover', e => { if (!laTep(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; const t = $('#hktha'); if (!t) return; t.hidden = false; clearTimeout(thaT); thaT = setTimeout(() => { t.hidden = true; }, 400); });
document.addEventListener('drop', e => { if (!laTep(e)) return; e.preventDefault(); const t = $('#hktha'); if (t) t.hidden = true; lam(themKem)([...e.dataTransfer.files]); });
