/* Mục App máy tính trong Cài đặt: phiên bản, tự cập nhật, phím gọi nhanh. Chỉ có trong app cài trên máy tính từ bản 1.0.8 (window.MotMoiPC.may); trình duyệt, điện thoại và app cũ thì không hiện.
   may: xem() → { ban, co, tuLen, st, moi: { ban, ghi }, pt, tuCai, phim, phimHong, chup, chupHong }, nghe(f), tuLen(co), capNhat(), phim(loai). chup: phím chụp màn hình, app từ bản 1.0.10 mới có. Trang chỉ bấm hộ, app tự hỏi lại và tự cài. */
import { $, esc, sw } from './chung.js';

const MAY = window.MotMoiPC?.may; let M = null;
const chu = m => {
  if (!m.co) return ['Bản chạy thử, không tự cập nhật.', '']; if (m.tuCai) return [`Có bản ${esc(m.moi.ban)} nhưng máy này tự cài chưa được. Bấm để tải về, rồi mở tệp đó lên cài đè.`, 'Tải bản mới'];
  if (m.st === 'hoi') return ['Đang xem có bản mới không.', '']; if (m.st === 'tai') return [`Đang tải bản ${esc(m.moi.ban)}, ${m.pt}%.`, '']; if (m.moi) return [`Có bản ${esc(m.moi.ban)}.${m.moi.ghi ? ` ${esc(m.moi.ghi)}` : ''}${m.st === 'san' && m.tuLen ? ' Đã tải xong, app tự cài lúc không ai dùng máy.' : ''}`, 'Cập nhật ngay']; return [m.st === 'loi' ? 'Chưa xem được có bản mới không, app sẽ tự thử lại.' : 'Có bản mới thì app tự biết.', 'Kiểm bản mới'];
};
const trong = () => { const [t, n] = chu(M); return `<h2>App máy tính</h2><div class="opt"><span>Phiên bản ${esc(M.ban)}<small>${t}</small></span>${n ? `<button class="b" data-a="maycn">${n}</button>` : ''}</div>
  ${M.co ? `<div class="opt"><span>Tự cập nhật khi máy để yên<small>Tải sẵn bản mới, đợi 10 phút không ai động vào máy mới cài rồi tự mở lại. Đang gọi thì không cài. Không phải đăng nhập lại.</small></span>${sw('maytulen', M.tuLen, 'Tự cập nhật khi máy để yên')}</div>` : ''}
  <div class="opt"><span>Phím gọi nhanh<small>${M.phim ? `Bấm <b>${esc(M.phim)}</b> ở bất cứ phần mềm nào thì Một mối hiện lên, bấm lần nữa thì thu xuống.${M.phimHong ? ' <span class="warn">Phần mềm khác đang giữ phím này nên chưa dùng được, đổi phím khác.</span>' : ''}` : 'Đang tắt.'}</small></span><button class="b" data-a="mayphim">${M.phim ? 'Đổi phím' : 'Đặt phím'}</button></div>${'chup' in M ? `
  <div class="opt"><span>Phím chụp màn hình<small>${M.chup ? `Bấm <b>${esc(M.chup)}</b> ở bất cứ phần mềm nào để kéo chọn vùng, vẽ lên rồi chép hay đưa vào ô soạn.${M.chupHong ? ' <span class="warn">Phần mềm khác đang giữ phím này nên chưa dùng được, đổi phím khác.</span>' : ''}` : 'Đang tắt.'}</small></span><button class="b" data-a="maychup">${M.chup ? 'Đổi phím' : 'Đặt phím'}</button></div>` : ''}`; };
const ve = () => { const e = $('#maynay'); if (!e || !M) return; const f = document.activeElement?.closest?.('#maynay') && (document.activeElement.id ? `#${document.activeElement.id}` : `[data-a=${document.activeElement.dataset.a}]`); e.innerHTML = trong(); if (f) $(f, e)?.focus(); };
export const mucMay = () => (MAY ? `<section id="maynay"${M ? '' : ' hidden'}>${M ? trong() : ''}</section>` : '');
if (MAY) { const nhan = m => { if (!m) return; M = m; const e = $('#maynay'); if (e) e.hidden = false; ve(); }; MAY.nghe(nhan); MAY.xem().then(nhan, () => {}); }
export const AMAY = { maycn: () => MAY.capNhat(), mayphim: () => MAY.phim(), maychup: () => MAY.phim('chup') }, CMAY = { maytulen: e => MAY.tuLen(e.checked) };
