/* WeChat: báo trước rủi ro, hiện mã QR để chủ tự quét bằng điện thoại. App không hỏi mật khẩu và không bao giờ tự đăng nhập, vì máy tính nào vào sau thì WeChat trên máy vào trước bị thoát. */
import { $, D, DD, ST, acc, api, dlg, esc, napST, toast } from './chung.js';
import { coKho } from './tele.js';

/** Đang nối: acc là ô đang nối (trống là thêm mới), dan là đã đọc phần báo trước, da là lần này đã bấm đăng nhập, cho là đang đợi máy chủ nhận lệnh, ban là đang làm dở một lần bấm */
let V = null, khoaVe = '', hen = 0, qr = { gen: 0, src: '' };
const HET = '<button type="button" class="b" data-a="dong">Thôi</button>', HUY = '<div><button type="button" class="b" data-a="wxhuy">Dừng lại</button></div>', CHAM = '<span class="dots"></span>', MAY = matchMedia('(pointer:coarse)');
const may = () => esc(ST.wx?.may || 'PC');
const TRUOC = () => `<p class="tip"><strong>Đọc trước khi nối.</strong> WeChat không cho phần mềm ngoài dùng tài khoản cá nhân. Nối vào đây thì nick có thể bị đăng xuất, bị hạn chế hoặc bị khoá. Ai quan trọng thì nên có thêm cách liên lạc khác. <a href="https://weixin.qq.com/agreement/personal_account" target="_blank" rel="noopener noreferrer">Quy định của WeChat, tiếng Trung</a></p><ul class="ds"><li>Mỗi nick chỉ mở được trên một máy tính. Nối xong thì WeChat trên máy tính bị thoát, điện thoại vẫn dùng bình thường. Mở lại WeChat trên máy tính thì app này mất nối.</li><li>Điện thoại đang giữ nhiều nick mà bấm chuyển nick hay đăng xuất thì nick vừa rời đi cũng bị đăng xuất khỏi app này, muốn dùng tiếp phải quét lại.</li><li>Trước khi quét, vào Cài đặt của WeChat trên máy tính, xem mục giữ lại lịch sử trò chuyện (保留聊天记录) đã bật chưa. Chưa bật thì tin cũ trên máy tính bị xoá khi thoát.</li><li>App chỉ có tin từ lúc nối trở đi, tin trước đó xem trên điện thoại.</li><li>${ST.wx?.taiCho ? 'Phần nối chạy thẳng trên máy chủ nên khỏi cần bật PC. Nối kiểu này dễ bị WeChat đẩy ra hơn nối từ mạng ở nhà.' : `Phần nối chạy trên ${may()}. Máy đó tắt hay mất mạng thì tạm thời không nhận, không gửi WeChat được.`}</li><li>${coKho() ? 'Tin và tệp WeChat được lưu lên kho Telegram như Zalo. ' : ''}Trợ lý không đọc WeChat, trừ khi bật trong Cài đặt.</li></ul><div class="row wrap"><button type="button" class="b p" data-a="wxhieu">Tôi hiểu, đăng nhập</button>${HET}</div>`;
const CUNG = () => ST.wx?.taiCho ? '<p class="warn" role="alert">WeChat đang đòi điện thoại ở cùng mạng với máy chủ nên lần này không vào thẳng được. Phải đăng nhập nhờ PC một lần rồi dời sang máy chủ.</p>' : `<p class="tip">Điện thoại phải đang dùng cùng mạng Wi-Fi với ${may()} thì WeChat mới cho đăng nhập.</p>`;

/** Màn hình của bước hiện tại: [tên, nội dung] */
const man = a => {
  const t = a?.tt || {}, v = t.vao, ten = a?.src || a?.n ? `Đăng nhập lại ${esc(a.name)}` : 'Nối WeChat', loi = t.loiVao || ''; if (V.cho && !v) return [ten, `<p data-giu>Đang bắt đầu${CHAM}</p>`];
  if (v?.buoc === 'qr') return [ten, `<div class="qr" data-giu><img id="wxqr" alt="Mã QR đăng nhập WeChat"${qr.src ? ` src="${esc(qr.src)}"` : ''}></div>${MAY.matches ? '<p class="tip">Mã này phải quét bằng điện thoại có WeChat, nên hãy mở app này trên máy tính rồi làm tiếp ở đó. Chụp màn hình rồi quét từ ảnh thì WeChat không nhận.</p>' : ''}${v.wifi ? CUNG() : ''}<ol><li>Mở WeChat trên điện thoại${ST.wx?.taiCho ? '' : `, dùng cùng mạng Wi-Fi với ${may()}`}.</li><li>Bấm dấu cộng ở góc trên, chọn Quét (扫一扫), rồi chĩa camera thẳng vào mã này. WeChat không nhận ảnh chụp màn hình, ảnh trong máy hay camera của app khác.</li><li>Đánh dấu ô tự động đăng nhập trên thiết bị này, rồi bấm Đăng nhập.</li></ol><p class="sm dim">Mã hết hạn thì app tự đổi mã mới. Đừng quét đi quét lại nhiều lần.</p>${HUY}`];
  if (v?.buoc === 'duyet') return [ten, `<p data-giu>Mở WeChat trên điện thoại, đánh dấu ô tự động đăng nhập trên thiết bị này, rồi bấm Đăng nhập${CHAM}</p>${v.wifi ? CUNG() : ''}<div class="row wrap">${V.quet || qr.gen ? '' : '<button type="button" class="b" data-a="wxquet">Điện thoại không hỏi gì, quét mã</button>'}<button type="button" class="b" data-a="wxhuy">Dừng lại</button></div>`];
  if (v) return [ten, `<p data-giu>${v.buoc === 'lay' ? 'Điện thoại đã đồng ý, đang vào WeChat' : 'Đang hỏi WeChat'}${CHAM}</p>${HUY}`];
  if (loi) return [ten, `<p class="warn">${esc(loi)}</p><div class="row wrap"><button type="button" class="b p" data-a="wxlai">Thử lại</button>${a?.src ? '<button type="button" class="b" data-a="wxquet">Quét mã mới</button>' : ''}${HET}</div>`];
  if (!V.dan) return [ten, TRUOC()];
  if (a?.mat) return [ten, `<p class="warn">${esc(t.loi || 'WeChat đã đăng xuất khỏi app.')}</p><p>Điện thoại phải đang mở đúng nick này thì mới đăng nhập lại được. Đăng nhập ở đây thì WeChat đang mở trên máy tính khác sẽ bị thoát.</p><div class="row wrap"><button type="button" class="b p" data-a="wxlai">Đăng nhập lại</button>${HET}</div>`];
  return [ten, `<p>Lần đăng nhập đã dừng.</p><div class="row wrap"><button type="button" class="b p" data-a="wxlai">Đăng nhập</button>${HET}</div>`];
};
const layQR = async (id, gen) => { try { const r = await api(`wx/qr?acc=${id}`); if (!V || V.acc !== id) return; if (r.qr) { qr = { gen: r.gen, src: r.qr }; const e = $('#wxqr', D); if (e) e.src = r.qr; } } catch { if (V && qr.gen !== gen) setTimeout(() => { const v = V && acc(V.acc).tt?.vao; if (v?.buoc === 'qr' && qr.gen !== v.gen) layQR(id, v.gen); }, 2000); } };
const xoa = () => { V = null; khoaVe = ''; qr = { gen: 0, src: '' }; clearTimeout(hen); };
const dong = bao => { xoa(); DD.dong = null; D.close(); if (bao) toast(bao, null, 9000); };

/** Vẽ lại khi có gì đổi */
export const veWx = () => {
  clearTimeout(hen); if (!V) return; if (!D.open && khoaVe) return xoa(); hen = setTimeout(() => { if (V) napST().then(veWx, () => veWx()); }, 2500);
  const tim = () => V.acc && ST.accs.find(x => x.id === V.acc); let a = tim(); if (V.da && !V.cho && a?.tt?.chuyen) { const tam = V.acc; V.acc = a.tt.chuyen; a = tim(); if (!ST.accs.find(x => x.id === tam)?.src) api('acc/bo', { acc: tam }).then(napST).catch(() => {}); } // nick vừa quét đã có sẵn một ô với tin cũ thì app nối tiếp vào ô đó, ô tạm trống thì bỏ (ô còn tin thì máy chủ không cho bỏ)
  const t = a?.tt || {}, v = t.vao; if (!V.cho && !v && !t.loiVao && a?.src && !a.mat) return dong(`Đã nối ${a.who && !a.name.includes(a.who) ? `${a.name}, nick ${a.who}` : a.name}. Danh bạ và các cuộc trò chuyện đang hiện dần trong Hộp thư.`);
  if (v?.buoc === 'qr' && v.gen && v.gen !== qr.gen && V.xin !== v.gen) { V.xin = v.gen; layQR(V.acc, v.gen); }
  const k = JSON.stringify([V.acc, V.dan, V.da, V.cho, V.quet, v && [v.buoc, v.wifi], t.loiVao, a?.mat, t.loi]); if (k === khoaVe && D.open) return; khoaVe = k;
  const [ten, h] = man(a); dlg(ten, `<div class="cua wx">${h}</div>`); D.scrollTop = 0;
  // Đóng bảng lúc chưa quét thì thôi lần này, để mã khỏi tự đổi mãi. Đã bấm trên điện thoại rồi thì cứ để chạy cho xong.
  DD.dong = () => { const id = V?.acc, b = id && acc(id).tt?.vao?.buoc; xoa(); if (b === 'mo' || b === 'qr') api('wx/huy', { acc: id }).catch(() => {}); };
};
const vao = async quet => { V.dan = V.da = V.cho = true; V.quet = quet; V.xin = 0; qr = { gen: 0, src: '' }; const nay = V; veWx(); try { const r = await api('wx/vao', { hieu: true, acc: V.acc || undefined, quet }); if (V !== nay) return void api('wx/huy', { acc: r.acc }).catch(() => {}); /* bảng đã đóng trong lúc đợi */ V.acc = r.acc; } catch (e) { if (V) { V.cho = false; dong(); } throw e; } await napST(); if (V) V.cho = false; veWx(); };
/** Mỗi lần chỉ chạy một việc: bấm dồn hai cái thì cái sau không được mở thêm ô hay huỷ mất lần đang chạy */
const mot = f => async () => { const v = V; if (!v || v.ban) return; v.ban = true; try { await f(); } finally { v.ban = false; } };
export const noiWx = id => { const a = id && acc(id), v = a?.tt?.vao; xoa(); V = { acc: id || '', dan: !!a?.src || !!v || !!a?.tt?.loiVao, da: !!v }; veWx(); };

const BUOC = { mo: 'Đang bắt đầu đăng nhập', qr: 'Đang chờ quét mã', duyet: 'Đang chờ đồng ý trên điện thoại', lay: 'Đang vào WeChat' };
/** Chữ trạng thái riêng của WeChat trong Cài đặt */
export const ttWx = a => (a.kind !== 'wx' ? null : a.tt?.vao ? [BUOC[a.tt.vao.buoc] || BUOC.mo, ''] : a.tt?.viec === 'dongbo' ? ['Đang lấy danh bạ và tin gần đây', ''] : null);

export const AWX = {
  wxhieu: mot(() => vao(false)), wxlai: mot(() => vao(false)),
  wxquet: mot(async () => { const id = V.acc; if (!id) return; if (acc(id).tt?.vao) await api('wx/huy', { acc: id }); if (V) await vao(true); }),
  wxhuy: async x => { const id = x || V?.acc; if (V) { DD.dong = null; dong(); } if (!id) return; await api('wx/huy', { acc: id }); await napST(); },
};
