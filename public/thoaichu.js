/* Tin thoại tự thành chữ. Tin mới thì máy chủ nghe ngay lúc tin tới (lib/soi.mjs). Ở đây lo phần còn lại: tin nào đang nằm trên màn hình mà chưa có chữ,
   như tin đã lâu, hay tin lúc tới chưa lấy được tệp, thì trang tự nhờ máy chủ nghe, không ai phải bấm. Tắt trong Cài đặt thì về lại nút Chuyển thành chữ. */
import { $, S, ST, api, esc } from './chung.js';
import { dangKhoa } from './khoaman.js';

/** Dài quá nửa tiếng thì máy chủ không nhận. HOI: máy chủ đang bận hay đang mất mạng thì bấy lâu nữa hỏi lại; hết ba lượt thì nói cho người dùng biết, rồi cứ mười phút lại tự hỏi (THUA). */
const DAI = 18e5, HOI = [15e3, 6e4, 18e4], THUA = 6e5, LAU = 2e4, HONG = new Map() /* r → { den, lan, tam, loi } */, HANG = new Map() /* chỗ đang xem → các tin đợi tới lượt */;
let dang = 0;
export const tuChu = () => !!ST.soi?.coTieng && !!ST.soi.ngheNhanh && ST.soi.docthoai !== false;
/** Đã nghe rồi mà không có lời nói: máy chủ ghi sẵn trong tin, hoặc trang vừa biết */
const imLang = m => !!m.cam || !!S.cam?.has(m.r);
/** Trang đang giấu, đang khoá hay đang ở màn đăng nhập thì đừng hỏi gì */
const nghi = () => document.hidden || dangKhoa() || !!$('#app')?.hidden;
/** Tin này app sẽ tự chép, chưa xong. m là tin trong khung chat, hoặc món trong Kho (dl là độ dài). lai: tính cả tin đã báo hỏng nhưng chỉ là trục trặc nhất thời. */
const cho = (m, lai) => m?.kind === 'voice' && !m.chu && !imLang(m) && (!HONG.get(m.r)?.loi || (lai && HONG.get(m.r).tam)) && ((m.x ? m.x.dur : m.dl) || 0) <= DAI, xinDuoc = m => cho(m, true) && !m.x?.cho /* bên kia đang tải lên */ && !S.nghe?.has(m.r) && !(HONG.get(m.r)?.den > Date.now());
export const conCho = L => tuChu() && L.some(xinDuoc);
/** Chữ dưới thanh phát */
export const chuThoai = m => {
  if (m.chu) return `<p>${esc(m.chu)}</p>`; if (imLang(m)) return '<p class="sm dim">Không nghe ra lời nói.</p>'; if (!ST.soi?.coTieng) return ''; const nut = (chu, tat = '') => `<button class="lk" data-a="thoaichu" data-v="${m.r}"${tat}>${chu}</button>`;
  if (S.nghe?.has(m.r) || (tuChu() && cho(m))) return ST.soi.ngheNhanh ? '<p class="sm dim">Đang chuyển thành chữ<span class="dots"></span></p>' : nut('Đang nghe, thường mất chừng một phút', ' disabled'); const h = tuChu() && HONG.get(m.r)?.loi; return h ? `<p class="sm dim">${esc(h.replace(/[.\s]*$/, '.'))} ${nut('Thử lại')}</p>` : nut('Chuyển thành chữ');
};
/** Tin r vừa có chữ, hay vừa biết là không có: khung chat và Kho nghe tiếng báo này để vẽ lại */
export const baoChu = (r, chu = '') => document.dispatchEvent(new CustomEvent('thoaico', { detail: { r, chu } }));
/** noi: chỗ đang xem, chat hoặc kho. L: các tin đang nằm trên màn hình, tin cần trước đứng trước. Gọi lại là thay danh sách cũ: đã cuộn đi chỗ khác thì thôi, khỏi nghe. */
export const xinChu = (noi, L) => { L = tuChu() && !nghi() ? L.filter(xinDuoc) : []; if (!L.length) return void HANG.delete(noi); HANG.set(noi, L); chay(); chay(); };
/** Hai tin một lúc. Tin nào quá 20 giây chưa xong (dài cả chục phút, tệp lấy mãi chưa về) thì thôi đợi, nhường chỗ cho tin sau, lát nữa hỏi lại. Máy chủ vẫn nghe tiếp, xong lúc nào thì tự báo về lúc đó. */
const chay = async () => {
  if (dang >= 2 || nghi()) return; let m; for (const [k, L] of HANG) { while (L.length && !m) { const x = L.shift(); if (xinDuoc(x)) m = x; } if (m) break; HANG.delete(k); } if (!m) return;
  const { r } = m, cat = new AbortController(), hen = setTimeout(() => cat.abort(), LAU); let chu = ''; dang++; (S.nghe ??= new Set()).add(r);
  try { ({ chu } = await api('thoai/chu', { r, tu: true }, cat.signal)); if (chu) m.chu = chu; else (S.cam ??= new Set()).add(r); HONG.delete(r); }
  catch (e) {
    const lan = HONG.get(r)?.lan || 0; if (nghi() && !document.hidden) { /* vừa bị khoá hay bị đăng xuất: không phải lỗi của tin, mở lại thì hỏi lại */ }
    else if (!e.st || e.st === 423 || e.st > 501) { const doi = HOI[lan] ?? THUA; HONG.set(r, { den: Date.now() + doi, lan: lan + 1, tam: true, loi: lan < HOI.length ? '' : e.message }); setTimeout(hoiLai, doi + 50); } else HONG.set(r, { loi: e.message });
  }
  finally { clearTimeout(hen); dang--; S.nghe.delete(r); baoChu(r, chu); chay(); }
};
const hoiLai = () => document.dispatchEvent(new Event('thoailai'));
/** Bỏ dấu của những tin mới chỉ trục trặc nhất thời để hỏi lại ngay: có mạng lại, mở khoá, quay lại trang, mở cuộc khác */
export const boTam = () => { for (const [r, h] of HONG) if (h.tam) HONG.delete(r); };
const quayLai = () => { if (nghi()) return; boTam(); hoiLai(); };
document.addEventListener('visibilitychange', quayLai); addEventListener('online', quayLai); addEventListener('khoaman', quayLai);
/** Người dùng bấm Thử lại, hoặc bấm trong menu: bỏ dấu hỏng cũ */
export const quenHong = r => HONG.delete(r);
