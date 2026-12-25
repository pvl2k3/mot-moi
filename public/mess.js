/* Messenger: báo trước rủi ro, dán phiên đăng nhập Facebook, mở tin mã hoá cũ bằng PIN. App không hỏi mật khẩu Facebook. */
import { $, D, DD, ST, acc, api, dlg, esc, napST, toast } from './chung.js';

/** Đang nối: acc là ô đang nối (trống là thêm mới), dan là đã đọc phần báo trước, lay là đang mở tin mã hoá cũ của một tài khoản đã nối */
let V = null, khoaVe = '', hen = 0;
const loi = '<p class="warn" role="alert" hidden></p>', HET = '<button type="button" class="b" data-a="dong">Thôi</button>';
const MAY = matchMedia('(pointer:coarse)');
const TRUOC = `<p class="tip"><strong>Đọc trước khi nối.</strong> Meta không cho phần mềm ngoài truy cập tài khoản Facebook cá nhân. Nối vào đây thì Facebook có thể bắt xác minh, khoá tạm hoặc khoá hẳn tài khoản. Nên thử bằng một tài khoản phụ trước. <a href="https://www.facebook.com/legal/terms" target="_blank" rel="noopener noreferrer">Điều khoản Facebook</a></p><ul class="ds"><li>Chỉ nối tài khoản của chính mình. Người quản trị máy chủ này đọc được tin đã về app.</li><li>Tin Messenger chỉ nằm trên máy chủ, không chép lên kho Telegram.</li><li>Trợ lý không đọc Messenger, trừ khi bật trong Cài đặt.</li><li>Nên bật xác thực hai yếu tố cho Facebook trước khi nối, để đỡ bị nghi là đăng nhập lạ.</li></ul><div class="row wrap"><button type="button" class="b p" data-a="messhieu">Tôi hiểu, nối tiếp</button>${HET}</div>`;
const LAY = may => `<ol><li>Trên ${may ? `máy ${esc(may)}` : 'máy tính'}, mở một cửa sổ ẩn danh của Chrome hoặc Edge (Ctrl+Shift+N) rồi vào <b>facebook.com/messages</b>.</li><li>Nhấn F12, chọn thẻ <b>Network</b> (Mạng), gõ <b>graphql</b> vào ô lọc.</li><li>Đăng nhập Facebook như bình thường trong cửa sổ đó.</li><li>Bấm chuột phải vào một dòng <b>graphql</b>, chọn <b>Copy</b>, rồi <b>Copy as cURL</b>.</li><li>Dán vào ô dưới. Nối xong thì đóng cửa sổ ẩn danh, đừng bấm Đăng xuất, vì đăng xuất là app cũng mất nối.</li></ol>`;

/** Máy chủ đặt cho Messenger đi ra mạng từ máy tính của chủ tài khoản: phải đăng nhập trên đúng máy đó, và lúc nối thì máy phải đang mở */
const QUA = () => { const { may, tat } = ST.mess || {}; return !may ? '' : tat ? `<p class="warn" role="alert">Máy ${esc(may)} đang tắt, ngủ, mất mạng hoặc chưa đăng nhập Windows. Mở máy đó lên trước rồi hãy nối.</p>` : `<p class="tip">Messenger đi ra mạng từ máy <strong>${esc(may)}</strong>. Làm các bước này trên đúng máy đó, để Facebook thấy đăng nhập và sử dụng cùng một chỗ.</p>`; };
/** Màn hình của bước hiện tại: [tên, nội dung, giữ bảng khi bấm ra ngoài] */
const man = a => {
  const t = a?.tt || {}, ten = a?.src || a?.n ? `Nối lại ${esc(a.name)}` : 'Nối Messenger';
  if (t.hoi) return hoi(t.hoi);
  if (t.viec === 'vao') return [ten, '<p data-giu>Đang đăng nhập Messenger<span class="dots"></span></p><p class="sm dim">Thường mất dưới một phút, lâu nhất khoảng hai phút.</p><div><button type="button" class="b" data-a="messhuy">Dừng lại</button></div>'];
  if (!V.dan) return [ten, TRUOC];
  const vi = t.loiVao || (a?.mat && t.loi) || '', xm = a?.mat && t.mo ? `<p><a href="${esc(t.mo)}" target="_blank" rel="noopener noreferrer">Mở Facebook để xác minh</a>, làm xong rồi chép lại phiên đăng nhập như dưới đây.</p>` : '';
  return [ten, `${vi ? `<p class="warn">${esc(vi)}</p>` : ''}${xm}${MAY.matches ? '<p class="tip">Bước này phải làm trên máy tính, vì trình duyệt điện thoại không cho chép phiên đăng nhập. Mở app này trên máy tính rồi làm tiếp, nối xong thì điện thoại cũng có Messenger.</p>' : ''}${QUA()}${LAY(ST.mess?.may)}<form class="gap8" data-f="messvao"><label class="f">Phần vừa chép<textarea name="chu" rows="4" required autocomplete="off" spellcheck="false" placeholder="curl 'https://www.facebook.com/api/graphql/' ..."></textarea></label><p class="sm dim">Phần này như chìa khoá vào tài khoản Facebook: chỉ dán vào đây, đừng gửi cho ai. App chỉ lấy đúng 4 mục cần để giữ phiên và tên trình duyệt, mã hoá rồi cất trên máy chủ, và không biết mật khẩu Facebook.</p>${loi}<div class="row wrap"><button class="b p">Nối</button>${HET}</div></form>`];
};
/** Messenger khoá tin mã hoá cũ bằng PIN 6 số hoặc mã khôi phục 40 ký tự. Bỏ qua cũng dùng được, chỉ thiếu tin mã hoá cũ. */
const hoi = h => {
  const nhac = h.nhac ? `<p class="warn">${esc(h.nhac)}</p>` : '', bo = '<button type="button" class="b" data-a="messhuy">Bỏ qua</button>', trong = /^Chưa .*Để trống/.test(h.nhac || ''), T = 'Mở tin mã hoá cũ';
  if (h.dang) return [T, '<p data-giu>Đang hỏi Messenger<span class="dots"></span></p>'];
  if (h.o.includes('pin')) return [T, `${nhac}<form class="gap8" data-f="messbuoc"><p>Messenger khoá tin nhắn mã hoá cũ bằng mã PIN 6 số mà bạn đã đặt trong app Messenger. Nhập PIN để app lấy được các tin đó. Nhập sai nhiều lần thì Messenger khoá PIN.</p><label class="f">Mã PIN của Messenger<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off"${trong ? '' : ' required'}></label>${loi}<div class="row wrap"><button class="b p">Tiếp</button>${bo}</div></form><p class="sm dim">Quên PIN thì bấm Bỏ qua. Tin mới vẫn về đủ, chỉ thiếu tin mã hoá trước hôm nay.</p>`];
  if (h.o.includes('recovery_code')) return [T, `${nhac}<form class="gap8" data-f="messbuoc"><label class="f">Mã khôi phục 40 ký tự của Messenger<input name="recovery_code" autocomplete="off" spellcheck="false" maxlength="80"${trong ? '' : ' required'}></label>${loi}<div class="row wrap"><button class="b p">Tiếp</button>${bo}</div></form>`];
  return [T, `${nhac}<p>Tài khoản đã nối. Messenger còn giữ tin nhắn mã hoá cũ, muốn app lấy luôn thì mở bằng mã PIN 6 số hoặc mã khôi phục đã đặt trong Messenger.</p><div class="row wrap"><button type="button" class="b p" data-a="messbuoc" data-v="restore">Nhập mã PIN</button><button type="button" class="b" data-a="messbuoc" data-v="recovery_code">Dùng mã khôi phục</button>${bo}</div>`];
};

const dong = bao => { V = null; khoaVe = ''; clearTimeout(hen); DD.dong = null; D.close(); if (bao) toast(bao, null, 7000); };
/** Vẽ lại khi có gì đổi. Không đổi thì để yên, để không mất chữ đang gõ. */
export const veMess = () => {
  clearTimeout(hen); if (!V) return; if (!D.open && khoaVe) { V = null; return; } hen = setTimeout(() => { if (V) napST().then(veMess, () => veMess()); }, 2500);
  const a = V.acc && ST.accs.find(x => x.id === V.acc), t = a?.tt || {}, cho = t.viec === 'vao' || t.hoi; if (cho) V.da = true;
  if (V.lay && !V.da) return;
  if (V.da && !cho && a?.src && !a.mat) return dong(t.loiVao || t.nhac || (V.lay ? 'Đã mở xong. Tin mã hoá cũ đang về dần.' : `Đã nối ${a.name}. Các cuộc trò chuyện đang hiện dần trong Hộp thư.`));
  const k = JSON.stringify([V.dan, cho ? [t.viec, t.hoi] : [t.loiVao, a?.mat, t.loi, ST.mess?.tat]]); if (k === khoaVe && D.open) return; const cu = $('textarea', D)?.value || ''; khoaVe = k;
  const [ten, h] = man(a); dlg(ten, `<div class="cua mess">${h}</div>`); const o = $('textarea', D); if (o && cu && !t.loiVao) o.value = cu; D.scrollTop = 0; if (!MAY.matches) $('form input,form textarea', D)?.focus({ preventScroll: true });
  // Đóng bảng giữa chừng: đang đăng nhập thì cứ để chạy tiếp, xong thì ô tài khoản tự đổi. Đang hỏi PIN thì mở lại được từ Cài đặt.
  DD.dong = () => { V = null; khoaVe = ''; clearTimeout(hen); };
};
export const noiMess = id => { const a = id && acc(id); V = { acc: id || '', dan: !!a?.src || !!a?.tt?.loiVao }; khoaVe = ''; veMess(); };

export const AMESS = {
  messhieu: () => { V.dan = true; veMess(); },
  messhuy: async () => { const x = V?.acc; if (!x) return; const dang = acc(x).tt?.viec === 'vao'; await api('mess/huy', { acc: x }); await napST(); if (!V) return; if (V.lay) return dong(); V.da = !dang; if (dang) V.dan = true; veMess(); },
  messbuoc: async x => { await api('mess/buoc', { acc: V.acc, history: x }); await napST(); veMess(); },
  messcu: async x => { V = { acc: x, dan: true, lay: true }; khoaVe = ''; dlg('Mở tin mã hoá cũ', '<p data-giu>Đang hỏi Messenger<span class="dots"></span></p>'); DD.dong = () => { V = null; khoaVe = ''; }; try { await api('mess/lichsu', { acc: x }); } catch (e) { dong(); throw e; } if (!V) return; V.da = true; await napST(); veMess(); },
};
export const formMess = async (k, d, f) => {
  if (k === 'messvao') { const r = await api('mess/vao', { hieu: true, chu: d.chu, acc: V.acc || undefined }); f.reset(); V.acc = r.acc; V.da = true; await napST(); veMess(); return true; }
  if (k === 'messbuoc') { await api('mess/buoc', { acc: V.acc, ...d }); f.reset(); await napST(); veMess(); return true; } return false;
};
