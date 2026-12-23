/* Telegram: màn hình bắt đăng nhập khi mới vào app, nối thêm tài khoản, và kho dữ liệu mã hoá nằm trong Telegram của người dùng. */
import { $, D, DD, ST, acc, api, chep, dlg, esc, ic, mb, napST, so, tmf, toast, veQR } from './chung.js';

/** Đang nối: o là 'cua' (chiếm cả màn hình) hay 'dlg' (hộp thoại trong Cài đặt); acc là ô đang nối; kieu là 'qr' hoặc 'sdt'; ma là mã khôi phục vừa tạo */
let V = null, khoaVe = '';
const lon = matchMedia('(pointer:coarse)');
const coKho = () => ['ok', 'dut'].includes(ST.luu.st);
/** Phải nối Telegram rồi mới vào app. Telegram không gọi được thì cho vào tạm, lần mở sau hỏi lại. */
export const canCua = () => ST.bat && !coKho() && !sessionStorage['mm.tam'];
export const dangCua = () => V?.o === 'cua';
export const boCua = () => { V = null; };
export const moCua = xong => { $('#app').hidden = true; $('#gate').hidden = false; const l = ST.accs.filter(a => a.kind === 'tele'), a = l.find(a => a.tt?.st === 'ok') || l.find(a => !['chua', undefined].includes(a.tt?.st)); V = { o: 'cua', acc: a?.id, kieu: lon.matches ? 'sdt' : 'qr', xong }; khoaVe = ''; return veTele(); };
export const noiTele = id => { V = { o: 'dlg', acc: id || '', kieu: lon.matches ? 'sdt' : 'qr' }; khoaVe = ''; return veTele(); };

const canh = '<p class="warn" role="alert" hidden></p>', mkApp = ten => `<label class="f">${ten}<input type="password" name="mk" required autocomplete="current-password"></label>`;
const tam = '<button type="button" class="b" data-a="teletam">Vào app trước, nối sau</button>';
const MO = () => `<p>App cần Telegram của bạn để làm hai việc:</p><ul class="ds"><li>Đọc và trả lời tin Telegram ngay trong app, như Zalo và mail.</li><li>Cất tin nhắn, ảnh, tệp của mọi tài khoản vào một kênh riêng trong Telegram đó. Mọi thứ được mã hoá trước khi gửi lên, mở bằng Telegram thì chỉ thấy tệp không đọc được. Đổi máy chủ thì đăng nhập lại là có đủ.</li></ul>`;
const LUUY = '<p class="sm dim">App này dùng API của Telegram, không phải app chính thức của Telegram. Phiên đăng nhập được mã hoá và chỉ nằm trên máy chủ. Muốn cắt thì mở Telegram, vào Cài đặt, Thiết bị, xoá thiết bị tên Một mối.</p>';
const oUng = () => (ST.ung ? '' : '<p>Máy chủ chưa có mã ứng dụng Telegram. Mở <a href="https://my.telegram.org/apps" target="_blank" rel="noopener noreferrer">my.telegram.org</a>, tạo một ứng dụng rồi chép hai ô này sang.</p><label class="f">api_id<input name="id" inputmode="numeric" required autocomplete="off"></label><label class="f">api_hash<input name="hash" required autocomplete="off"></label>');

/** Quên mật khẩu hai lớp: đường khôi phục nằm trong app Telegram đang còn đăng nhập (core.telegram.org/api/srp), app này không làm thay được */
const QUEN = `<details class="quen"><summary>Quên mật khẩu hai lớp?</summary><ol><li>Mở app Telegram trên điện thoại đang còn đăng nhập.</li><li>Vào Cài đặt, Quyền riêng tư và Bảo mật, Xác minh hai bước (Two-Step Verification), bấm Quên mật khẩu (Forgot password).</li><li>Có email khôi phục thì Telegram gửi mã về email, đặt mật khẩu mới được ngay. Không có email thì phải chờ 7 ngày.</li><li>Có mật khẩu mới thì quay lại đây đăng nhập. Lúc nào cũng có nút Đăng nhập lại ở Hộp thư và Cài đặt.</li></ol><p class="warn">Đừng chọn xoá hay đặt lại tài khoản (Reset account): mất hết tin nhắn Telegram và mất luôn kho dữ liệu của app này.</p></details>`;
/** Bước đăng nhập Telegram, theo trạng thái máy chủ báo về */
const htmlVao = async t => {
  const huy = '<button type="button" class="b" data-a="telehuy">Làm lại</button>';
  if (t.st === 'noi') return `<p>Đang nối tới Telegram<span class="dots"></span></p><div>${huy}</div>`;
  if (t.st === 'qr') { const q = await api(`tele/qr?acc=${V.acc}`); return `${q.qr ? veQR(q.qr, 'Mã QR đăng nhập Telegram') : '<p>Đang lấy mã QR</p>'}<ol><li>Mở Telegram trên điện thoại.</li><li>Vào Cài đặt, Thiết bị, bấm Liên kết thiết bị.</li><li>Quét mã này. Mã tự đổi khoảng 30 giây một lần.</li></ol><div>${huy}</div>`; }
  if (t.st === 'ma') return `${t.loi ? `<p class="warn">${esc(t.loi)}</p>` : ''}<form class="gap8" data-f="telema"><p>${t.app ? `Telegram vừa nhắn mã đăng nhập vào app Telegram của số ${esc(t.sdt)}, trong cuộc trò chuyện tên Telegram.` : `Telegram vừa gửi mã đăng nhập tới số ${esc(t.sdt)}.`}</p><label class="f">Mã đăng nhập<input name="v" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required></label>${canh}<div class="row wrap"><button class="b p">Tiếp</button>${huy}</div></form>`;
  if (t.st === 'mk') return `${t.loi ? `<p class="warn">${esc(t.loi)}</p>` : ''}<form class="gap8" data-f="telema"><p>Tài khoản này có mật khẩu hai lớp. Nhập mật khẩu đó của Telegram, không phải mật khẩu của app này. Chữ nhập vào đi thẳng tới Telegram, app không giữ lại.</p><label class="f">Mật khẩu hai lớp của Telegram<input name="v" type="password" autocomplete="off" required></label>${t.goi ? `<p class="sm dim">Gợi ý bạn đã đặt: ${esc(t.goi)}</p>` : ''}${canh}<div class="row wrap"><button class="b p">Tiếp</button>${huy}${dangCua() ? tam : ''}</div></form>${QUEN}`;
  const q = V.kieu === 'qr'; return `${t.loi ? `<p class="warn">${esc(t.loi)}</p>` : ''}<div class="row wrap" role="group" aria-label="Cách đăng nhập">${[['qr', 'Quét mã QR'], ['sdt', 'Số điện thoại']].map(([k, n]) => `<button type="button" class="b" data-a="telekieu" data-v="${k}" aria-pressed="${V.kieu === k}">${n}</button>`).join('')}</div><form class="gap8" data-f="televao">${oUng()}${q ? '<p>Dùng cách này khi đang mở app trên máy tính, còn Telegram ở trên điện thoại.</p>' : '<label class="f">Số điện thoại đăng ký Telegram<input name="sdt" type="tel" autocomplete="tel" required placeholder="0901234567"></label>'}${canh}<div class="row wrap"><button class="b p">${q ? 'Hiện mã QR' : 'Lấy mã đăng nhập'}</button>${dangCua() && (t.ngoai || t.st === 'dut') ? tam : ''}</div></form>`;
};
const DUNG = { tai: 'Đang tải kho về', mo: 'Đang mở khoá', chep: 'Đang chép dữ liệu vào máy chủ này', tim: 'Đang dựng lại bộ tìm kiếm' };
/** Bước kho dữ liệu: dựng lại kho cũ, hoặc tạo kho mới */
const htmlKho = () => {
  const l = ST.luu, c = l.cu, n = ST.accs.reduce((a, b) => a + (b.kind === 'tele' ? 0 : b.n), 0), d = l.dung;
  if (V.ma) return `<p>Chép mã khôi phục này ra giấy hoặc chỗ an toàn. Quên mật khẩu app thì chỉ mã này mở được kho. Đóng màn hình này là không xem lại được.</p><p class="code khoa2">${esc(V.ma)}</p><div><button type="button" class="b" data-a="telechep">${ic('chep')}Sao chép</button></div><label class="chon"><input type="checkbox" data-c="teleghi"><span>Tôi đã cất mã này</span></label><div><button type="button" class="b p" data-a="telexong" disabled>${dangCua() ? 'Vào app' : 'Xong'}</button></div>`;
  if (d) return `<p role="status">${DUNG[d.b]}${d.tong > 1 ? `: ${so(d.n)} trên ${so(d.tong)}` : ''}<span class="dots"></span></p><p class="sm dim">Kho lớn thì mất vài phút. Đừng tắt máy chủ trong lúc này.</p>`;
  if (c && !V.moi) return c.co ? `<p>Telegram này đang giữ một kho dữ liệu của app, lưu lần cuối ${tmf(c.luc)}. Dựng lại thì có đủ tin nhắn, việc, thẻ và danh sách tệp. Ảnh, tệp nào mở tới thì app lấy về tới đó.</p>${n ? `<p class="warn">Máy chủ này đang có ${so(n)} tin. Dựng lại sẽ thay bằng dữ liệu trong kho, bản đang có được cất thành một tệp riêng trên máy chủ.</p>` : ''}<form class="gap8" data-f="teledung"><label class="f">Mật khẩu app lúc dùng kho đó, hoặc mã khôi phục<input name="chu" type="password" required autocomplete="off"></label>${mkApp('Mật khẩu app hiện tại')}${canh}<div class="row wrap"><button class="b p">Dựng lại dữ liệu</button><button type="button" class="b" data-a="telemoi">Không dùng kho cũ</button></div></form>` : '<p>Telegram này có một kho cũ của app nhưng bên trong chưa có dữ liệu.</p><div><button type="button" class="b p" data-a="telemoi">Tạo kho mới</button></div>';
  if (l.st === 'tim' || (!l.timXong && !l.loi)) return '<p role="status">Đang xem Telegram này có kho dữ liệu cũ không<span class="dots"></span></p>';
  if (!l.timXong && !V.moi) return `<p class="warn">Chưa tìm được kho cũ: ${esc(l.loi)}</p><div class="row wrap"><button type="button" class="b p" data-a="teletim">Thử lại</button>${dangCua() ? tam : ''}</div>`;
  return `<p>App tạo trong Telegram này một kênh riêng tên <b>Một mối, kho dữ liệu</b>, chỉ mình bạn thấy. Đừng xoá kênh đó và đừng xoá tệp bên trong.</p>${c ? '<p>Kho cũ vẫn nằm yên trong Telegram, app không đụng tới nữa.</p>' : ''}<form class="gap8" data-f="teletao">${mkApp('Nhập mật khẩu của app để khoá kho')}${canh}<div class="row wrap"><button class="b p">Tạo kho</button>${dangCua() && V.hong ? tam : ''}</div></form>`;
};

/** Đang đăng nhập thì cứ 2,5 giây hỏi lại một lần: trên điện thoại, sang Telegram xem mã rồi quay lại thì đường báo tức thời hay bị đứt */
let henV = 0; const canh2 = () => { clearTimeout(henV); henV = setTimeout(() => { if (V) veLai().catch(canh2); }, 2500); };
/** Vẽ lại khi có gì đổi. Không đổi thì để yên, để không mất chữ đang gõ. */
export const veTele = async () => {
  if (!V) return; if (V.o === 'dlg' && !D.open && khoaVe) { V = null; return; } canh2(); const a = V.acc && ST.accs.find(a => a.id === V.acc), t = a?.tt || { st: 'chua' }, vao = !V.ma && t.st !== 'ok';
  const k = JSON.stringify([V.o, V.kieu, V.ma, V.moi, V.hong, vao ? [t.st, t.chu, t.loi, t.luc] : [ST.luu.st, ST.luu.loi, ST.luu.timXong, ST.luu.dung, ST.luu.cu]]); if (k === khoaVe) return; const v = V;
  if (!vao && !V.ma && coKho()) { khoaVe = ''; V = null; if (v.o === 'cua') return v.xong(); D.close(); if (!v.chuyen) toast(`Đã nối ${a.name}. Các cuộc trò chuyện đang hiện dần trong Hộp thư.`, null, 7000); return; }
  khoaVe = k; const h = vao ? await htmlVao(t) : htmlKho(); if (V !== v || khoaVe !== k) return; const ten = vao ? 'Đăng nhập Telegram' : V.ma ? 'Mã khôi phục' : ST.luu.cu && !V.moi ? 'Dựng lại dữ liệu' : 'Tạo kho dữ liệu';
  if (V.o === 'cua') { const dau = vao && ['chua', 'loi'].includes(t.st); $('#gate').innerHTML = `<div class="cua"><span class="sm dim">Bước ${vao ? 1 : 2} trên 2</span><h1>${ten}</h1>${dau ? MO() : ''}${h}${dau ? LUUY : ''}<div><button type="button" class="lk" data-a="ra">Đăng xuất khỏi app</button></div></div>`; $('#gate form input')?.focus({ preventScroll: true }); $('#gate').scrollTop = 0; }
  else { dlg(ten, `<div class="cua">${h}${vao && ['chua', 'loi'].includes(t.st) ? `<p class="sm dim">Mở một cuộc trò chuyện Telegram trong app thì người gửi thấy là đã xem. Kênh, bot và cuộc trò chuyện bí mật không hiện trong app.</p>${LUUY}` : ''}</div>`); DD.dong = () => { const x = V; V = null; khoaVe = ''; if (x?.acc && ['noi', 'qr', 'ma', 'mk'].includes(acc(x.acc).tt?.st)) api('tele/huy', { acc: x.acc }).catch(() => {}); }; $('form input', D)?.focus({ preventScroll: true }); }
};
const veLai = async () => { await napST(); await veTele(); };

/* ---------- trong app ---------- */
/** Dòng báo ở Hôm nay và Hộp thư khi Telegram giữ kho có vấn đề */
export const baoKho = () => {
  const l = ST.luu, m = ST.accs.find(a => a.kind === 'tele' && a.mat); if (m) return { gap: true, t: `${m.name} đã bị Telegram đăng xuất nên không nhận được tin mới.${m.giu ? ' Tin và tệp của các tài khoản khác đang giữ tạm trên máy chủ, chưa đưa lên kho được.' : ''} Dữ liệu cũ vẫn còn đủ.`, a: 'noi', v: m.id, n: ['noi', 'qr', 'ma', 'mk'].includes(m.tt?.st) ? 'Đăng nhập tiếp' : 'Đăng nhập lại' };
  if (ST.bat && !coKho()) return { t: 'Chưa nối Telegram nên tin và tệp chỉ nằm trên máy chủ, hỏng máy chủ là mất.', a: 'telemo', v: '', n: 'Nối Telegram' };
  if (l.st === 'dut' && !ST.accs.some(a => a.giu && a.src)) return { t: 'Telegram giữ kho dữ liệu đang bị ngắt. Tin và tệp mới chưa đưa lên kho được.', a: 'noi', v: ST.accs.find(a => a.giu)?.id || '', n: 'Nối lại' }; return null;
};
/** Mục Kho trên Telegram trong Cài đặt */
export const mucKho = () => {
  const l = ST.luu, g = ST.accs.find(a => a.giu), k = ST.accs.filter(a => a.kind === 'tele' && !a.giu && a.tt?.st === 'ok'), T = Math.max(1, (l.n || 0) + (l.con || 0));
  if (!coKho()) return `<section><h2>Kho trên Telegram</h2><div class="opt"><span>Chưa có kho<small>Tin nhắn, ảnh, tệp chỉ nằm trên máy chủ. Nối Telegram để app cất vào đó, đã mã hoá, đỡ đầy máy chủ.</small></span><button class="b p" data-a="telemo">Nối Telegram</button></div></section>`;
  return `<section><h2>Kho trên Telegram</h2><p class="dim">Tin nhắn, việc, ảnh và tệp của mọi tài khoản được mã hoá rồi cất vào kênh Một mối, kho dữ liệu trong ${esc(g ? `${g.name}${g.who ? `, ${g.who}` : ''}` : 'Telegram của bạn')}. Ảnh, video và tệp lấy Telegram làm kho chính: máy chủ gửi lên, tải ngược về so khớp từng byte rồi xoá bản của mình, khi mở thì lấy về dùng tạm khoảng 2 giờ. Chữ tin nhắn và ảnh nhỏ vẫn có sẵn trên máy chủ để mở nhanh và tìm kiếm.</p><p class="tip">Đừng xoá kênh Một mối, kho dữ liệu trong Telegram, vì đó là nơi duy nhất còn giữ tệp đầy đủ.</p>
  <div class="opt tk"><span>Tin nhắn và việc<small>${l.st === 'dut' ? `<span class="warn">Đang mất nối với Telegram giữ kho.</span> ${l.hang ? `${so(l.hang)} gói đang đợi trên máy chủ.` : ''}` : l.luc ? `Lưu lần cuối ${tmf(l.luc)}.${l.hang ? ` Còn ${so(l.hang)} gói đang đợi gửi.` : ''}` : 'Đang lưu lần đầu.'}</small>${l.loi && l.st === 'ok' ? `<small class="warn">${esc(l.loi)}${l.doi ? ` Thử lại lúc ${tmf(l.doi)}.` : ''}</small>` : ''}</span><span class="row"><button class="b" data-a="telengay"${l.st === 'ok' ? '' : ' disabled'}>Lưu ngay</button></span></div>
  <div class="opt"><span>Ảnh và tệp<small>${l.con ? `Đã cất ${so(l.n)} tệp, ${mb(l.b) || '0 MB'}. Còn ${so(l.con)} tệp, ${mb(l.conB) || '0 MB'}, app gửi liên tục${l.gui ? `, đang gửi gói ${so(l.gui.n)} tệp ${l.gui.pt}%` : ''}.` : `Đã cất hết ${so(l.n)} tệp, ${mb(l.b) || '0 MB'}.`} ${l.n ? l.chac < l.n ? `Đã so khớp ${so(l.chac)} tệp.` : 'Tất cả đã so khớp.' : ''}</small><small>Máy chủ đang giữ tạm ${so(l.vps)} tệp, ${mb(l.vpsB) || '0 MB'}.${l.xa ? ` ${so(l.xa)} tệp chỉ còn trên Telegram, mở tới thì app lấy về.` : ''}</small></span></div>${l.con ? `<progress class="tkho" max="${T}" value="${l.n || 0}" aria-label="Đã cất ${so(l.n)} trên ${so(T)} tệp"></progress>` : ''}
  <div class="opt"><span>Mã khôi phục<small>Để mở kho khi quên mật khẩu app. Tạo mã mới thì mã cũ hết dùng được.</small></span><button class="b" data-a="telema"${l.st === 'ok' ? '' : ' disabled'}>Tạo mã mới</button></div>
  ${k.length ? `<div class="opt"><span>Đổi Telegram giữ kho<small>Tạo kho mới trong tài khoản Telegram khác rồi cất lại từ đầu.</small></span><button class="b" data-a="telechuyen" data-v="${k[0].id}">Đổi</button></div>` : ''}</section>`;
};

export const ATL = {
  telekieu: x => { V.kieu = x; return veTele(); }, telehuy: async () => { if (V?.acc) await api('tele/huy', { acc: V.acc }); await veLai(); }, teletam: () => { sessionStorage['mm.tam'] = '1'; const v = V; V = null; return v.xong(); }, teletim: async () => { await api('luu/tim', {}); await veLai(); }, telemoi: () => { V.moi = true; return veTele(); },
  telechep: async () => { await chep(V.ma); toast('Đã sao chép.'); }, telexong: async () => { V.ma = ''; if (V.o === 'dlg') return D.close(); await veLai(); }, telemo: () => { delete sessionStorage['mm.tam']; const a = ST.accs.find(a => a.kind === 'tele' && a.tt?.st === 'ok') || ST.accs.find(a => a.kind === 'tele'); return noiTele(a?.id); },
  telengay: async (x, e) => { e.disabled = true; e.textContent = 'Đang lưu'; try { const t = await api('luu/ngay', {}); toast(t.loi ? `Chưa lưu được: ${t.loi}` : 'Đã lưu lên Telegram.'); } finally { e.disabled = false; e.textContent = 'Lưu ngay'; await napST(); } },
  telema: () => dlg('Tạo mã khôi phục mới', `<form class="gap8" data-f="telemamoi">${mkApp('Mật khẩu của app')}${canh}<button class="b p">Tạo mã mới</button></form>`),
  telechuyen: x => dlg('Đổi Telegram giữ kho', `<p>App tạo kho mới trong ${esc(acc(x).name)}${acc(x).who ? `, ${esc(acc(x).who)}` : ''} rồi cất lại mọi thứ từ máy chủ. Kho cũ vẫn nằm trong Telegram cũ, app không đụng tới.</p>${ST.luu.xa ? `<p class="warn">${so(ST.luu.xa)} tệp chỉ còn ở kho cũ, đổi rồi thì trong app không mở được các tệp này nữa.</p>` : ''}<form class="gap8" data-f="telechuyen" data-v="${esc(x)}">${mkApp('Mật khẩu của app')}${canh}<div class="row wrap"><button class="b p">Đổi sang ${esc(acc(x).name)}</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`),
};
export const CTL = { teleghi: e => { $('[data-a=telexong]').disabled = !e.checked; } };
const hienMa = ma => { V = { ...(V || { o: 'dlg', chuyen: true }), ma }; khoaVe = ''; };
export const formTele = async (k, d, f) => {
  if (k === 'televao') { const r = await api('tele/vao', { acc: V.acc || undefined, sdt: d.sdt, id: d.id?.trim(), hash: d.hash?.trim() }); V.acc = r.acc; await veLai(); return true; }
  if (k === 'telema') { await api('tele/ma', { acc: V.acc, v: d.v }); f.reset(); return true; }
  if (k === 'teletao') { try { const r = await api('luu/tao', { mk: d.mk, moi: V.moi, acc: V.acc }); hienMa(r.ma); } catch (e) { V.hong = true; throw e; } await veLai(); return true; }
  if (k === 'teledung') { const r = await api('luu/dung', { chu: d.chu, mk: d.mk }); await veLai(); toast(`Đã dựng lại ${so(r.tin)} tin từ Telegram.`, null, 8000); return true; }
  if (k === 'telemamoi') { const r = await api('luu/ma', { mk: d.mk }); hienMa(r.ma); await veTele(); return true; }
  if (k === 'telechuyen') { const r = await api('luu/tao', { mk: d.mk, moi: true, acc: f.dataset.v }); hienMa(r.ma); await veLai(); return true; } return false;
};
