/* Trang Cài đặt. Cột trái là các mục chia nhóm và ô tìm, phần phải là nội dung một mục. Điện thoại không đủ chỗ cho hai phần nên danh sách mục là một trang, bấm vào mới sang trang của mục đó.
   Địa chỉ: #caidat là danh sách (màn rộng thì mở sẵn mục đầu), #caidat-<mục> là một mục, #caidat-<mục>~<id> thì cuộn tới dòng mang id đó rồi nháy lên cho dễ thấy.
   Thêm một cài đặt: viết một dòng .opt vào hàm của mục hợp với nó, ô tìm tự thấy, muốn tìm được bằng chữ khác thì ghi vào TU. Thêm hẳn một mục: thêm một dòng vào NHOM.
   Lời giải thích dài hơn hai dòng thì để ý chính ở ngoài, phần còn lại đưa vào xemThem(). Điều gì có thể làm mất dữ liệu, mất tài khoản hay lộ tin thì luôn để ngoài, không gập. */
import { $, H, MAIN, ST, canVao, dauTk, dmy, esc, flat, hash, ic, mb, napST, nutNoi, so, sw, tmf, xemThem } from './chung.js';
import { choBao, coDay, iPhone, tbDay, tbTieng, tbXem } from './app.js';
import { mucDaBo, nutBo } from './boacc.js';
import { mucBan, ttBan } from './capnhat.js';
import { canClvps, mucClvps } from './clvps.js';
import { mucDan } from './danbang.js';
import { mucGhi } from './ghiam.js';
import { mucKhoa } from './khoaman.js';
import { di, roiMuc } from './lui.js';
import { DT, mucDt } from './maydt.js';
import { mucMay } from './maynay.js';
import { mucMcp } from './noimcp.js';
import { coKho, mucKho } from './tele.js';
import { dongThieu } from './thieu.js';
import { TIENG, tenTieng } from './tieng.js';
import { ttWx } from './wechat.js';

/* ---------- các mục ---------- */
const TT = { ok: ['Đang nhận tin', 'ok'], noi: ['Đang nối', ''], qr: ['Đang chờ quét mã', ''], quet: ['Đang chờ đồng ý trên điện thoại', ''], ma: ['Đang chờ nhập mã', ''], mk: ['Đang chờ mật khẩu hai lớp', ''], dut: ['Mất kết nối', 'loi'], loi: ['Chưa nối được', 'loi'], chua: ['Chưa nối', ''] };
/** Đang ở giữa một lần đăng nhập Telegram */
const dangVao = n => ['noi', 'qr', 'ma', 'mk'].includes(n), hong = a => !!a.src && (a.mat || ['dut', 'loi'].includes(a.tt?.st));
const chon = (id, ds, dang) => `<select id="${id}" data-c="${id}">${ds.map(([v, t]) => `<option value="${esc(String(v))}"${String(v) === String(dang) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const LOAI = () => [['zalo', 'Zalo'], ['mail', 'Mail'], ['tele', 'Telegram'], ...(ST.mess ? [['mess', 'Messenger']] : []), ...(ST.wx ? [['wx', 'WeChat']] : [])];
const oAcc = a => { const n = a.tt?.st || 'chua', on = !!a.src, [t, k] = a.tt?.vao ? ttWx(a) : a.mat && !dangVao(n) ? ['Đã bị đăng xuất', 'loi'] : n === 'loi' && (a.tt.can || a.tt.khac) ? ['Cần đăng nhập lại', 'loi'] : a.tt?.hoi ? ['Đang chờ mã PIN', ''] : a.tt?.viec === 'vao' ? ['Đang đăng nhập', ''] : ttWx(a) || TT[n]; return `<div class="opt tk"><span class="row">${dauTk(a, ' l')}<span>${esc(a.name)}<small><span class="stt ${k}">${a.kind === 'mail' && n === 'ok' ? 'Đang nhận thư' : t}</span>${a.src === 'bot' ? ` qua bot zalo-tg${a.gui ? '' : ', chỉ xem'}` : ''}${a.giu ? ', đang giữ kho dữ liệu' : ''}${a.n ? `. ${so(a.n)} tin` : ''}</small>${a.tt?.loi || a.tt?.loiVao || a.mat ? `<small class="warn">${esc(a.tt?.loiVao || a.tt?.loi || 'Đăng nhập lại để nhận tin mới. Tin và tệp cũ vẫn còn đủ.')}</small>` : ''}${a.tt?.db ? `<small${a.tt.hong ? ' class="warn"' : ''}>${esc(a.tt.db)}</small>` : a.dabo ? `<small>Đã lấy ${so(a.dabo.n)} tin cũ từ điện thoại lúc ${tmf(a.dabo.ts)}.</small>` : ''}${a.tt?.cu ? `<small>${esc(a.tt.cu)}</small>` : ''}${a.tt?.nhac ? `<small>${esc(a.tt.nhac)}</small>` : ''}${a.kind === 'mess' && on && ST.mess?.may && !a.tt?.loi ? `<small>Đi ra mạng từ máy ${esc(ST.mess.may)}.</small>` : ''}${dongThieu(a)}</span></span><span class="row">${a.kind === 'zalo' && a.gui && n === 'ok' ? `<button class="b" data-a="dbtoi" data-v="${a.id}">Hồ sơ</button>` : ''}${a.kind === 'mail' && on ? `<button class="b" data-a="thucai" data-v="${a.id}">Ảnh, chữ ký</button>` : ''}${a.kind === 'zalo' && a.cu && (n === 'ok' || a.tt.chay) ? `<button class="b" data-a="laycu" data-v="${a.id}">${a.tt.chay ? 'Xem tiến độ' : 'Lấy tin cũ'}</button>` : ''}${a.kind === 'mess' && on && a.tt?.hoi ? `<button class="b p" data-a="noi" data-v="${a.id}">Nhập mã PIN</button>` : a.kind === 'mess' && on && n === 'ok' ? `<button class="b" data-a="messcu" data-v="${a.id}">Mở tin mã hoá cũ</button>` : ''}${a.src === 'bot' ? '' : a.tt?.vao ? `<button class="b p" data-a="noi" data-v="${a.id}">Xem tiếp</button><button class="b" data-a="wxhuy" data-v="${a.id}">Dừng</button>` : on ? `${a.mat ? `<button class="b p" data-a="noi" data-v="${a.id}">${dangVao(n) ? 'Đăng nhập tiếp' : 'Đăng nhập lại'}</button>` : canVao(a) ? nutNoi(a).map(([k, t], i) => `<button class="b${i ? '' : ' p'}" data-a="${k}" data-v="${a.id}">${t}</button>`).join('') : ['dut', 'loi', 'chua'].includes(n) && a.kind !== 'mail' && !a.tt?.hoi ? `<button class="b" data-a="noilai" data-v="${a.id}">Nối lại</button>` : ''}<button class="b" data-a="ngat" data-v="${a.id}">Ngắt</button>` : `<button class="b" data-a="noi" data-v="${a.id}">Nối</button>`}${nutBo(a)}</span></div>`; };
const taiKhoan = () => { const nut = LOAI().filter(([k]) => ST.accs.filter(a => a.kind === k).length < ST.toida); return `<section>${ST.accs.map(oAcc).join('')}</section>
  <section><h2>Nối thêm tài khoản</h2>${nut.length ? `<div class="row wrap themtk">${nut.map(([k, t]) => `<button class="b" data-a="themtk" data-v="${k}">${ic('cong')}Nối thêm ${t}</button>`).join('')}</div>` : ''}<p class="sm dim">Mỗi loại nối tối đa ${ST.toida} tài khoản.</p></section>${ST.cat?.length ? `<section>${mucDaBo()}</section>` : ''}`; };

const thongBao = () => {
  const n = ST.nhan, s = ST.set; return `<section><div class="opt"${DT ? ' hidden' : ''}><span>Hiện thông báo trên máy này<small>${!('Notification' in window) ? iPhone ? 'Bấm nút Chia sẻ của Safari, chọn Thêm vào MH chính, rồi mở app từ biểu tượng đó để bật.' : 'Trình duyệt này không hỗ trợ.' : `Có tin mới hoặc tới giờ nhắc việc thì máy báo, khi app đang mở mà bạn làm việc khác. ${coDay ? 'Đóng app rồi thì vẫn báo việc tới giờ.' : ''} Cuộc trò chuyện đã tắt thông báo thì không báo, trừ khi nhắc tên.`}</small>${choBao() && coDay && !localStorage['mm.day'] ? '<small class="warn">Máy này mới báo được khi app đang mở. Tắt rồi bật lại để thử lần nữa.</small>' : ''}</span>${sw('baomay', choBao(), 'Hiện thông báo trên máy này')}</div>
  ${!DT && choBao() ? `${tbDay() ? `<div class="opt"><span>Báo tin nhắn mới khi đã đóng app<small>Tin đi qua dịch vụ thông báo của trình duyệt, có mã hoá nên nơi chuyển không đọc được.</small></span>${sw('tbday', localStorage['mm.dayTin'] === '1', 'Báo tin nhắn mới khi đã đóng app')}</div>` : ''}<div class="opt"><span>Hiện nội dung tin trong thông báo<small>Tắt thì chỉ hiện tên người gửi và câu Có tin nhắn mới.</small></span>${sw('tbxem', tbXem(), 'Hiện nội dung tin trong thông báo')}</div>
  <div class="opt"><span>Thông báo tin nhắn có tiếng<small>Tắt thì thông báo vẫn hiện nhưng không kêu. Lời nhắc việc và cuộc gọi thì vẫn kêu.</small></span>${sw('tbtieng', tbTieng(), 'Thông báo tin nhắn có tiếng')}</div>` : ''}
  ${DT ? '<div class="opt" data-phu><span>Tiếng báo tin và bong bóng chat trên điện thoại này<small>Chỉnh ở phần thông báo của máy.</small></span><button class="b" data-a="dtbong">Mở</button></div>' : ''}
  <div class="opt"><span>Nhắn việc tới giờ qua Telegram<small>${n.co ? 'Không mở app thì bot nhắn riêng cho bạn ngay. Đang mở app thì đợi 3 phút, chưa ai bấm Xong hay Nhắc lại sau mới nhắn. Tin gửi đi bị lỗi cũng báo.' : 'Máy chủ chưa có bot Telegram nào nối với bạn.'}</small>${n.loi ? `<small class="warn">Lần nhắn gần nhất chưa được, app vẫn thử lại. ${esc(n.loi)}</small>` : ''}</span>${n.co ? sw('nhanviec', n.viec, 'Nhắn việc tới giờ qua Telegram') : ''}</div>
  ${n.co ? `<div class="opt"><span>Gửi bản nhắc hằng ngày qua Telegram<small>${s.nhacGio ? `Gửi ngay khi trợ lý soạn xong, bắt đầu soạn lúc ${esc(s.nhacGio)}.` : 'Chưa đặt giờ soạn bản nhắc nên chưa có gì để gửi.'} <button class="lk" data-a="cdmuc" data-v="troly~nhacGio">${s.nhacGio ? 'Đổi giờ' : 'Đặt giờ'}</button></small></span>${sw('nhansang', n.sang, 'Gửi bản nhắc hằng ngày qua Telegram')}</div>` : ''}
  ${ST.accs.some(a => a.kind === 'zalo') ? `<div class="opt"><span>Nhắc sinh nhật bạn bè trên Zalo<small>Hiện ở đầu Hộp thư và trang Hôm nay. Máy nào bật thông báo thì 8 giờ sáng báo thêm một lần. App không tự gửi lời chúc. <button class="lk" data-a="snhet">Xem danh sách</button></small></span>${sw('sinhnhat', s.sinhnhat !== false, 'Nhắc sinh nhật bạn bè trên Zalo')}</div>` : ''}</section>`;
};

const MAU = [['', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']], CO = [['0.92', 'Nhỏ'], ['1', 'Vừa'], ['1.15', 'Lớn'], ['1.3', 'Rất lớn']], mauDang = () => localStorage['mm.mau'] || '', coDang = () => localStorage['mm.co'] || '1';
const giaoDien = () => `<section><div class="opt"><label for="mau">Màu nền<small>Nhớ riêng cho máy này</small></label>${chon('mau', MAU, mauDang())}</div>
  <div class="opt"><label for="cochu">Cỡ chữ<small>Chữ trong tin nhắn, thư, danh sách và ô gõ. Nhớ riêng cho máy này</small></label>${chon('cochu', CO, coDang())}</div>
  ${matchMedia('(pointer:fine)').matches ? '<div class="opt"><span>Phím tắt<small>Các phím dùng được trên máy tính</small></span><button class="b" data-a="phimtat">Xem</button></div>' : ''}</section>`;

const nhanTin = () => {
  const s = ST.set, bot = ST.accs.filter(a => a.src === 'bot'), kin = bot.filter(a => !a.gui); return `<section><h2>Gửi tin từ app</h2><div class="opt"><span>Cho phép gửi<small>Tắt thì app chỉ đọc: không gửi, không gọi đi, không đổi gì trên tài khoản thật. Có người gọi tới thì vẫn nghe được.</small>${kin.length ? `<small>${kin.map(a => `Bot giữ ${esc(a.name)} chưa mở cổng cho app nên nick này chỉ xem.`).join(' ')}</small>` : ''}${bot.length > kin.length ? xemThem('gui', bot.filter(a => a.gui).map(a => `<p>${esc(a.name)} gửi qua bot zalo-tg, tin gửi từ đây cũng hiện bên Telegram.</p>`).join('')) : ''}</span>${sw('gui', s.gui, 'Cho phép gửi tin')}</div>
  <div class="opt"><label for="guiCho">Chờ trước khi gửi Zalo<small>Trong lúc chờ còn bấm Huỷ được. Mail luôn chờ 10 giây.</small></label>${chon('guiCho', [[0, 'Gửi ngay'], [5, '5 giây'], [10, '10 giây']], s.guiCho)}</div></section>
  <section><h2>Khi soạn tin</h2><div class="opt"><span>Tin nhắn nhanh<small>Gõ dấu / trong ô soạn tin để chèn</small></span><button class="b" data-a="qlmau">Sửa</button></div>
  <div class="opt"><span>Gợi ý nhãn dán khi gõ<small>Gõ đúng từ khoá như chúc mừng, cảm ơn, ok thì hiện nhãn dán hợp với chữ đó ở trên ô soạn, bấm là gửi. Không bấm thì Enter vẫn gửi chữ như thường.</small></span>${sw('goidan', s.goidan, 'Gợi ý nhãn dán khi gõ')}</div>
  ${mucDan()}</section>
  <section><h2>Đã xem</h2><div class="opt"><span>Báo Đã xem cho người gửi<small>Tắt thì đọc trong app mà người kia không thấy chữ Đã xem.</small>${xemThem('baoxem', `<p>Áp dụng cho Zalo nối bằng mã QR${ST.mess ? ' và Messenger' : ''}. Telegram thì mở ra là luôn báo, theo điều khoản của Telegram, trừ khi đang tắt gửi.${ST.accs.some(a => a.kind === 'wx') ? ' WeChat không có chữ Đã xem, mở ra đọc thì chỉ có số chưa đọc trên điện thoại của mình mất đi.' : ''}</p>`, 'Áp dụng cho tài khoản nào')}</span>${sw('baoxem', s.baoxem, 'Báo Đã xem cho người gửi')}</div>
  ${ST.accs.some(a => a.kind === 'zalo') ? `<div class="opt"><span>Báo Đang soạn tin trên Zalo<small>Mình đang gõ thì người kia thấy dòng Đang soạn tin, giống app Zalo. Chưa chỉnh lần nào thì theo mục Báo Đã xem ở trên.</small></span>${sw('baogo', s.baogo, 'Báo Đang soạn tin trên Zalo')}</div>` : ''}
  <div class="opt"><label for="daxem">Người đã xem tin trong nhóm<small>Dòng nhỏ dưới tin cuối của mình. Bấm vào dòng đó thì ra đủ danh sách.</small></label>${chon('daxem', [['ten', 'Hiện tên'], ['anh', 'Hiện ảnh đại diện']], s.daxem)}</div></section>
  <section><h2>Nhãn</h2><div class="opt"><span>Nhãn phân loại<small>${ST.the.length ? `${ST.the.length} nhãn, đi chung với nhãn trên Zalo` : 'Chưa có nhãn nào'}</small></span><button class="b" data-a="qlthe">Sửa</button></div></section>`;
};

const dichDoc = () => `<section><h2>Dịch tin nhắn</h2><div class="opt"><label for="sang">Dịch sang<small>${ST.ai.co ? 'Trợ lý dịch, chừng một giây mỗi tin, tốn rất ít hạn mức. Bấm Dịch vào tin ở cuộc nào thì từ đó cuộc ấy tự dịch, tắt trong cột thông tin của cuộc đó.' : 'Máy chủ chưa có trợ lý nên chỉ dịch được ở nơi trình duyệt có sẵn bộ dịch, như Chrome trên máy tính.'}</small></label>${chon('sang', Object.entries(TIENG), ST.soi.sang)}</div></section>
  <section><h2>Chuyển thành chữ</h2><div class="opt"><span>Đọc sẵn chữ trong ảnh<small>${ST.soi.coAnh ? `Để tìm được cả chữ nằm trong ảnh. Máy chủ tự đọc, không tốn hạn mức. ${ST.soi.tong >= 0 ? `Đã đọc ${so(ST.soi.doc)} trên ${so(ST.soi.tong)} ảnh.` : ''}` : '<span class="warn">Máy chủ chưa có bộ đọc chữ.</span>'}</small></span>${sw('docanh', ST.soi.docanh, 'Đọc sẵn chữ trong ảnh')}</div>
  <div class="opt"><span>Chuyển sẵn tin thoại thành chữ<small>${ST.soi.coTieng ? 'Máy chủ tự nghe, không tốn hạn mức.' : '<span class="warn">Máy chủ chưa có bộ nghe tin thoại.</span>'}</small></span>${sw('docthoai', ST.soi.docthoai, 'Chuyển sẵn tin thoại thành chữ')}</div></section>`;

/** Mấy nguồn trợ lý không đọc sẵn: [đang tắt, đang bật], nói ngay ở dòng của nguồn đó */
const VI_SAO = { tele: ['Tắt sẵn, vì điều khoản API của Telegram hạn chế việc đưa dữ liệu từ Telegram vào AI. Bật hay không là do bạn quyết.', 'Điều khoản API của Telegram hạn chế việc đưa dữ liệu từ Telegram vào AI. Bật hay không là do bạn quyết.'], mess: ['Tắt sẵn, vì thường là chuyện riêng. Bật lên thì câu trả lời của trợ lý có thể nhắc tới tin Messenger, mà câu trả lời thì có chép vào kho trên Telegram.', 'Câu trả lời của trợ lý có thể nhắc tới tin Messenger, mà câu trả lời thì có chép vào kho trên Telegram.'], wx: ['Tắt sẵn, muốn trợ lý đọc thì bật lên.', ''] };
const troLy = () => {
  const s = ST.set; return `<section><h2>Trả lời</h2><p class="dim">${ST.ai.co ? '' : '<span class="warn">Chưa tìm thấy Claude trên máy chủ.</span> '}Trợ lý chạy bằng gói Claude đã đăng nhập trên máy chủ, mỗi lần dùng đều tính vào hạn mức của gói đó. Ảnh, tệp gửi cho trợ lý giữ trên máy chủ 60 ngày, xoá cuộc hỏi đáp thì xoá theo.</p>
  <div class="opt"><label for="goi">Gọi tôi là</label>${chon('goi', ['bạn', 'anh', 'chị', 'sếp', 'mày'].map(x => [x, x]), s.goi)}</div>
  <div class="opt"><label for="ky">Khi trả lời<small>Kỹ hơn thì chậm hơn và tốn hạn mức hơn</small></label>${chon('ky', [['claude-sonnet-5-6', 'Nhanh'], ['claude-opus-5-6', 'Kỹ']], ST.ai.ky.includes('opus') ? 'claude-opus-5-6' : 'claude-sonnet-5-6')}</div></section>
  <section><h2>Tự làm mỗi ngày</h2><div class="opt"><label for="nhacGio">Tự soạn bản nhắc lúc<small>Mỗi ngày một bản. Để trống thì chỉ soạn khi bấm nút</small></label><input type="time" id="nhacGio" data-c="nhacGio" value="${esc(s.nhacGio)}"></div>
  <div class="opt"><span>Tự bỏ việc đã xong<small>Trợ lý đọc tin mới, thấy việc nào xong rồi thì tự bỏ khỏi trang Hôm nay, kèm tin làm căn cứ để xem lại. Chưa chắc thì hỏi lại.</small></span>${sw('tuXong', s.tuXong, 'Tự bỏ việc đã xong')}</div>
  <div class="opt"><span>Tự xếp cuộc đang chờ trả lời<small>Cứ 10 tới 60 phút trợ lý đọc mấy tin cuối của các cuộc chưa trả lời để biết cuộc nào cần trả lời thật. Tắt thì app chỉ đoán bằng luật có sẵn trên máy chủ.</small></span>${sw('loccho', ST.ai.cho, 'Tự xếp cuộc đang chờ trả lời')}</div></section>
  <section id="aidoc"><h2>Trợ lý được đọc</h2><p class="dim">Tắt nguồn nào thì trợ lý không đọc nguồn đó. Muốn tắt riêng một cuộc trò chuyện thì mở nó ra, xem mục Tuỳ chọn ở cột bên phải.</p>${ST.accs.map(a => `<div class="opt"><span class="stk1">${dauTk(a)}<span>${esc(a.name)}${VI_SAO[a.kind]?.[a.ai ? 1 : 0] ? `<small>${VI_SAO[a.kind][a.ai ? 1 : 0]}</small>` : ''}</span></span>${sw('ai-' + a.id, a.ai, 'Cho trợ lý đọc ' + a.name, a.id)}</div>`).join('')}</section>`;
};

/** Mức dừng của phần app tự tải, chỉ có khi chưa cất được lên Telegram */
const mucTep = m => (m ? `<div class="opt tk"><label for="tranTep">Mức app tự tải ảnh và tệp<small>Đang chiếm ${mb(m.b) || '0 MB'}${m.tran ? ` trên mức ${mb(m.tran)}` : ', không đặt mức'}. Tới mức thì app thôi tự tải, bấm mở tệp nào vẫn tải tệp đó. App không tự xoá tệp nào.</small>${m.qua ? `<small><span class="warn">Đã tới mức nên app đang thôi tự tải. Link Zalo chỉ sống chừng hai tuần, tệp chưa mở mà quá hạn là mất. Tăng mức, hoặc ${coKho() ? 'chọn lại cách cất ở mục Kho trên Telegram' : 'nối Telegram để app cất tệp vào đó'}.</span></small>` : ''}</label>${chon('tranTep', [['', `Mặc định, ${mb(m.san)}`], ...[5, 10, 20, 50, 100, 200, 500].map(v => [v, `${v} GB`]), [0, 'Không giới hạn']], m.dat ?? '')}</div>` : '');
const kho = () => {
  const t = ST.tele, d = ST.tep, l = ST.luu, dd = t ? Object.values(t.dem).reduce((a, b) => a + b, 0) : 0; return `${mucKho()}
  <section><h2>Dữ liệu trong app</h2><div class="opt"><span>${so(ST.accs.reduce((a, b) => a + b.n, 0))} tin nhắn${ST.cu ? `, cũ nhất ${dmy(ST.cu)}` : ''}<small>Chữ của tin nhắn nằm trên máy chủ (VPS) để mở và tìm cho nhanh${coKho() && !l.ma ? ', có thêm bản lưu trên Telegram' : ''}.</small></span></div>
  <div class="opt"><span>${so(d.n)} ảnh và tệp, tổng cộng ${mb(d.b) || '0 MB'}<small>${coKho() ? `${so(l.xa || 0)} tệp, ${mb(Math.max(0, d.b - (l.vpsB || 0))) || '0 MB'} chỉ nằm trên Telegram, mở tới tệp nào thì app lấy tệp đó về. Máy chủ (VPS) chỉ đang giữ ${so(l.vps || 0)} tệp, ${mb(l.vpsB) || '0 MB'}.` : 'Tất cả nằm trên máy chủ (VPS), chưa có bản nào trên Telegram.'} Ổ đĩa của VPS còn trống ${mb(d.trong)}.${d.day ? ' <span class="warn">Ổ đĩa sắp đầy nên ngưng tải ảnh mới.</span>' : ''}${d.mess ? ' Ảnh, video Messenger đã chiếm 5 GB nên từ giờ mở tới đâu mới tải tới đó.' : ''}</small></span></div>${mucTep(d.muc)}
  ${t ? `<div class="opt"><span>Đọc lại nhóm Telegram<small>${t.loi ? `<span class="warn">${esc(t.loi)}</span>` : t.xong ? `Xong. Đã đi qua ${so(dd)} tin: ${so(t.dem['da co'])} đã có sẵn, thêm mới ${so(t.dem.them)}, bỏ qua ${so(dd - (t.dem['da co'] || 0) - (t.dem.them || 0))} dòng là cảm xúc, thông báo của bot và tin bot đăng lại lần hai.` : `Đang chạy: ${so(dd)} trên ${so(t.tong)} tin.`}</small></span></div>${t.xong ? '' : `<progress class="tkho" max="${t.tong || 1}" value="${Math.min(dd, t.tong || 0)}" aria-label="Đã đọc ${so(dd)} trên ${so(t.tong)} tin"></progress>`}` : ''}</section>`;
};

const SO_MAY = 4, oMay = p => `<div class="opt"><span>${esc(p.may)}<small>${p.day ? 'Máy này' : 'Dùng lần cuối ' + tmf(p.last)}${p.ngoai ? ', vào từ ngoài' : ''}</small></span>${p.day ? '<button class="b" data-a="ra">Đăng xuất</button>' : `<button class="b" data-a="bophien" data-v="${p.id}">Đăng xuất máy đó</button>`}</div>`;
const baoMat = () => {
  const c = ST.cua, ds = [...ST.phien].sort((a, b) => !!b.day - !!a.day), con = ds.length > SO_MAY + 1 ? ds.splice(SO_MAY) : []; return `${mucKhoa()}
  <section><h2>Đăng nhập</h2><div class="opt tk" id="lop2"><span>Mã đăng nhập 2 lớp<small>${c.lop2 ? `Đang bật. Vào từ ngoài phải có mật khẩu và mã 6 số trên điện thoại. Còn ${c.du} mã dự phòng.` : 'Chưa bật thì chỉ mở được trên máy tính này, từ ngoài không ai vào được.'}</small></span><span class="row"><button class="b${c.lop2 ? '' : ' p'}" data-a="lop2tao">${c.lop2 ? 'Đổi điện thoại' : 'Bật'}</button>${c.lop2 ? '<button class="b" data-a="lop2tat">Tắt</button>' : ''}</span></div>
  <div class="opt"><span>Mật khẩu của app<small>Đổi xong thì các máy khác bị đăng xuất.</small></span><button class="b" data-a="doimk">Đổi mật khẩu</button></div></section>
  <section id="maydn"><h2>Máy đang đăng nhập</h2>${ds.map(oMay).join('')}${con.length ? xemThem('maydn', con.map(oMay).join(''), `Xem thêm ${con.length} máy`) : ''}</section>`;
};

const may = () => {
  const c = ST.cua; return `<section><h2>Mở app trên điện thoại</h2><div class="opt"><span>Địa chỉ của app<small>${c.mien ? `https://${esc(c.mien)}` : 'Máy chủ chưa mở cửa ra internet.'}</small></span>${c.mien ? '<button class="b" data-a="diachi">Xem cách mở</button>' : ''}</div>
  ${c.lop2 ? '' : '<div class="opt" data-phu><span>Chưa bật Mã đăng nhập 2 lớp<small>Phải bật thì điện thoại mới vào app được.</small></span><button class="b" data-a="cdmuc" data-v="baomat~lop2">Mở để bật</button></div>'}</section>${mucDt()}${mucMay()}`;
};

const nhieu = (n, t) => `${so(n)} ${t}`;
/** k: tên trong địa chỉ. tt: một dòng cho biết đang đặt thế nào, hiện trong danh sách trên điện thoại. can: có chuyện cần xem. co: mục có lúc không có gì để hiện. */
const NHOM = [
  ['', [{ k: 'taikhoan', t: 'Tài khoản', i: 'nguoi', ve: taiKhoan, tt: () => { const c = ST.accs.filter(a => a.src), h = c.filter(hong).length; return h ? `${h} trên ${c.length} tài khoản đang mất kết nối` : c.length ? `${c.length} tài khoản đang nối` : 'Chưa nối tài khoản nào'; }, can: () => ST.accs.some(hong) }]],
  ['Dùng hằng ngày', [
    { k: 'thongbao', t: 'Thông báo', i: 'chuong', ve: thongBao, tt: () => [DT ? '' : choBao() ? 'Máy này đang bật' : 'Máy này đang tắt', ST.nhan.co ? `Telegram ${ST.nhan.viec || ST.nhan.sang ? 'đang bật' : 'đang tắt'}` : ''].filter(Boolean).join(', ') || 'Tiếng báo tin, bong bóng chat', can: () => !!ST.nhan.loi },
    { k: 'giaodien', t: 'Giao diện', i: 'aa', ve: giaoDien, tt: () => `Màu ${MAU.find(x => x[0] === mauDang())?.[1].toLowerCase() || 'theo máy'}, chữ ${CO.find(x => x[0] === coDang())?.[1].toLowerCase() || 'vừa'}` },
    { k: 'nhantin', t: 'Nhắn tin', i: 'gui', ve: nhanTin, tt: () => (ST.set.gui ? `Được gửi, ${ST.set.guiCho ? `chờ ${ST.set.guiCho} giây` : 'gửi ngay'}` : 'Đang tắt gửi, app chỉ đọc') },
    { k: 'goi', t: 'Gọi và ghi âm', i: 'goi', ve: mucGhi, tt: () => `${ST.ghi.chuong ? 'Có' : 'Không'} đổ chuông, ${ST.ghi.app ? 'tự ghi âm' : 'ghi âm khi bấm'}`, can: () => ST.ghi.may.some(m => m.loi) },
    { k: 'dich', t: 'Dịch và đọc chữ', i: 'dich', ve: dichDoc, tt: () => `Dịch sang ${tenTieng(ST.soi.sang)}` },
  ]],
  ['Trợ lý AI', [
    { k: 'troly', t: 'Trợ lý', i: 'hoi', ve: troLy, tt: () => (ST.set.nhacGio ? `Soạn bản nhắc lúc ${ST.set.nhacGio}` : 'Không tự soạn bản nhắc'), can: () => !ST.ai.co },
    { k: 'claude', t: 'Claude', i: 'tia', ve: () => mucMcp() + mucClvps(), tt: () => (canClvps() ? 'Đăng nhập trên máy chủ cần làm lại' : !ST.mcp ? 'Sửa lỗi trên máy chủ' : ST.mcp.bat ? `Đọc kho tin: ${ST.mcp.noi.length ? nhieu(ST.mcp.noi.length, 'nơi đang nối') : 'chưa nơi nào nối'}` : 'Đọc kho tin: đang tắt'), can: () => canClvps(), co: () => !!(ST.mcp || ST.clvps) },
  ]],
  ['App và dữ liệu', [
    { k: 'kho', t: 'Kho và dung lượng', i: 'kho', ve: kho, tt: () => (ST.luu.ma ? 'Đang tạm dừng cất lên Telegram' : !coKho() ? 'Chưa có kho trên Telegram' : ST.luu.st === 'dut' ? 'Mất nối với Telegram giữ kho' : `${nhieu(ST.luu.n || 0, 'tệp')} trên Telegram`), can: () => !!(ST.luu.ma || !coKho() || ST.luu.st === 'dut' || ST.luu.loi || ST.tep.day || ST.tep.muc?.qua) },
    { k: 'baomat', t: 'Khoá và bảo mật', i: 'khoa', ve: baoMat, tt: () => `Mã 2 lớp ${ST.cua.lop2 ? 'đang bật' : 'đang tắt'}, ${nhieu(ST.phien.length, 'máy đăng nhập')}` },
    { k: 'may', t: 'Điện thoại và máy tính', i: 'mayt', ve: may, tt: () => (window.MotMoi?.ban ? `App Android bản ${window.MotMoi.ban}` : ST.cua.mien || 'Mở app trên điện thoại') },
    { k: 'phienban', t: 'Phiên bản', i: 'tai', ve: mucBan, tt: ttBan, can: () => !!(ST.capnhat?.moi || ST.capnhat?.loi), co: () => !!ST.capnhat?.co },
  ]],
];
const cac = () => NHOM.flatMap(([, l]) => l).filter(m => !m.co || m.co());

/* ---------- ô tìm ---------- */
/** Chữ khác người ta hay gõ khi tìm một dòng, theo tên nút hay ô chọn (data-c, data-a) của dòng đó */
const TU = {
  noi: 'đăng nhập', ngat: 'đăng nhập đăng xuất', themtk: 'thêm tài khoản đăng nhập gmail outlook facebook qr nick', duatk: 'khôi phục', mau: 'dark mode nền tối ban đêm theme giao diện', cochu: 'font phóng to thu nhỏ zoom size', phimtat: 'shortcut hotkey bàn phím', baomay: 'notification chuông âm thanh tiếng đẩy push', tbday: 'notification push đẩy tắt app', tbxem: 'notification xem trước preview riêng tư ẩn', tbtieng: 'notification chuông âm thanh im lặng sound', sinhnhat: 'birthday chúc mừng', nhanviec: 'notification nhắc hẹn bot', nhansang: 'bản tin buổi sáng bot', dtbong: 'notification chuông âm thanh',
  gui: 'chặn gửi chỉ đọc khoá gửi', guiCho: 'huỷ thu hồi undo hoãn gửi nhầm', qlmau: 'mẫu câu trả lời sẵn template', goidan: 'sticker emoji', danbang: 'excel sheet copy hình', baoxem: 'seen đã đọc ẩn', baogo: 'typing đang gõ đang nhập', daxem: 'seen đã đọc avatar', qlthe: 'tag màu thẻ label', ghichuong: 'cuộc gọi đến điện thoại', ghiapp: 'record thu âm', ghithemmay: 'record thu âm zalo pc', ghids: 'record thu âm', ghichu: 'record thu âm', ghigiu: 'record thu âm dung lượng', ghitele: 'record thu âm backup sao lưu',
  sang: 'translate ngôn ngữ tiếng', docanh: 'ocr quét chữ', docthoai: 'voice ghi âm nghe', goi: 'xưng hô tên', ky: 'model thông minh', nhacGio: 'bản tin buổi sáng tóm tắt hẹn giờ', tuXong: 'công việc', loccho: 'công việc chưa trả lời', ai: 'quyền riêng tư', mcpbat: 'mcp connector', mcpnoi: 'mcp connector', mcpng: 'mcp quyền riêng tư', mcpviec: 'mcp', mcpbo: 'mcp', mcpnk: 'mcp lịch sử', clvps: 'vps máy chủ sửa lỗi hết hạn',
  telemo: 'backup sao lưu', telengay: 'backup sao lưu', telechuyen: 'backup sao lưu', khoma: 'backup sao lưu', doc: 'backup sao lưu', xoakho: 'thu hồi', tranTep: 'dung lượng ổ đĩa đầy', khoaphut: 'pin màn hình tự động', khoama: 'pin mật khẩu', khoahien: 'pin riêng tư ẩn', khoangay: 'pin màn hình', lop2tao: 'otp 2fa authenticator hai bước xác minh dự phòng', doimk: 'password pass', bophien: 'logout thoát thiết bị phiên', ra: 'logout thoát thiết bị phiên', diachi: 'iphone android qr link tên miền cài app', maycn: 'update phiên bản', dtcn: 'update phiên bản', maytulen: 'update', mayphim: 'shortcut hotkey bàn phím', maychup: 'shortcut hotkey bàn phím screenshot cắt màn hình', capnhat: 'update nâng cấp bản mới', tucapnhat: 'update nâng cấp bản mới ban đêm', dtquyen: 'micro chạy nền',
};
/** Như trên, cho dòng nói về một tài khoản */
const TU_LOAI = { zalo: 'nick', mail: 'gmail outlook email thư', mess: 'facebook fb', wx: 'weixin', tele: 'tele' };
let q = '';
const chuCua = (e, bo) => { const x = e.cloneNode(true); for (const y of x.querySelectorAll(bo)) y.remove(); return x.textContent; };
/** Chữ gõ không dấu thì khớp mọi dấu, gõ có dấu thì phải đúng dấu. Chỉ khớp từ đầu một từ: gõ "an" không ra "bản". */
const khopTu = t => { const f = flat(t), r = new RegExp(`(?:^|[^\\p{L}\\p{N}])${t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`, 'u'); return f === t ? s => r.test(flat(s)) : s => r.test(s.normalize('NFC').toLowerCase()); };
const veTim = () => {
  const L = q.normalize('NFC').toLowerCase().split(/[\s,.]+/).filter(Boolean).map(khopTu), kq = []; let n = 0;
  for (const m of cac()) {
    const t = document.createElement('template'); t.innerHTML = m.ve(); const ds = [];
    for (const e of t.content.querySelectorAll('.opt,.themtk')) {
      if (e.hidden || e.closest('[hidden]') || 'phu' in e.dataset) continue; const g = e.querySelector('[data-c],[data-a]:not(.lk)'), k = g?.dataset.c || g?.dataset.a, a = g?.dataset.v && ST.accs.find(a => a.id === g.dataset.v), dau = e.matches('.themtk') ? null : e.firstElementChild;
      const chinh = dau ? chuCua(dau, 'small,details,button,.av') : '', ten = `${m.t} | ${e.closest('section')?.querySelector('h2,h3')?.textContent}`, phu = [TU[k], a ? TU_LOAI[a.kind] : '', ...[...e.querySelectorAll('button:not(.lk),option')].map(b => `${b.textContent} ${b.title}`)].join(' | '), het = e.textContent;
      const d = Math.min(...L.map(f => (f(chinh) ? 4 : f(ten) ? 3 : f(phu) ? 2 : f(het) ? 1 : 0))); if (d) ds.push({ d, h: e.outerHTML });
    }
    if (ds.length) kq.push({ m, ds });
  }
  const khoi = manh => kq.map(({ m, ds }) => ({ m, ds: ds.filter(x => x.d > 1 === manh).sort((a, b) => b.d - a.d) })).filter(x => x.ds.length).sort((a, b) => b.ds[0].d - a.ds[0].d), ve = l => l.map(({ m, ds }) => { n += ds.length; return `<section><h2><button class="cdd" data-a="cdmuc" data-v="${m.k}">${ic(m.i)}<span>${m.t}</span></button></h2>${ds.map(x => x.h).join('')}</section>`; }).join('');
  const A = ve(khoi(true)), nA = n, B = ve(khoi(false)), h = nA ? `${A}${n > nA ? xemThem(`tim ${esc(q)}`, `<div class="cdk">${B}</div>`, `${n - nA} dòng khác có nhắc tới chữ này`) : ''}` : B;
  return [h || `<p>Không có cài đặt nào khớp “${esc(q)}”. Thử chữ khác, như <b>thông báo</b>, <b>dung lượng</b>, <b>mật khẩu</b>.</p>`, n ? `${nA || n} dòng khớp` : 'Không có dòng nào khớp'];
};

/* ---------- vẽ trang ---------- */
const rong = () => innerWidth >= 900, doc = () => { const [, k, id] = /^caidat-([a-z0-9]+)(?:~(.+))?$/.exec(hash()) || []; return { m: cac().find(m => m.k === k), id }; };
/** Nội dung đang hiện, để có số mới về mà chữ vẫn y nguyên thì khỏi vẽ lại */
let cu = '', cuDs = '', an = false, no = false, dangDoi = 0;
const chonE = e => (!e ? '' : e.id ? `#${CSS.escape(e.id)}` : e.dataset.a ? `[data-a="${CSS.escape(e.dataset.a)}"]${e.dataset.v ? `[data-v="${CSS.escape(e.dataset.v)}"]` : ''}` : e.tagName === 'SUMMARY' && e.parentElement.dataset.d ? `[data-d="${CSS.escape(e.parentElement.dataset.d)}"]>summary` : '');
const thay = (o, h) => { const e = document.activeElement, s = o.contains(e) && e !== o ? chonE(e) : ''; o.innerHTML = h; if (s) $(s, o)?.focus({ preventScroll: true }); };
/** nen: có số mới về nên vẽ lại, đang mở ô chọn hay đang gõ thì thôi. xong: vừa đổi một cài đặt. ep: đổi không được, đưa nút về đúng như máy chủ đang giữ. */
const ve = kieu => {
  const G = $('#cdat'); if (!G || !ST) return; if (kieu === 'nen' && an) { no = true; return; }
  const { m } = doc(), dang = m || cac()[0], T = !!q; G.className = T ? 'tim' : m ? 'muc' : 'ds';
  const ds = NHOM.map(([t, l]) => { const L = l.filter(x => !x.co || x.co()); return L.length ? `${t ? `<h2>${t}</h2>` : ''}${L.map(x => `<button data-a="cdmuc" data-v="${x.k}"${x === dang && !T ? ' aria-current="page"' : ''}>${ic(x.i)}<span><b>${x.t}</b><small>${esc(x.tt())}</small></span>${x.can?.() ? '<i class="cdcan" title="Có chỗ cần xem">!</i>' : ''}</button>`).join('')}` : ''; }).join('');
  if (ds !== cuDs) { cuDs = ds; thay($('#cdl'), ds); }
  const o = document.activeElement; if (kieu !== 'ep' && kieu && $('#cdv').contains(o) && o.matches(kieu === 'nen' ? 'input:not(.sw),select' : 'input:not(.sw)')) return;
  let h; if (T) { const [t, n] = veTim(); $('#cds').textContent = n; h = `<div class="cdq1"><h1>Tìm “${esc(q)}”</h1><p class="sm dim" aria-hidden="true">${n}</p></div>${t}`; } else { $('#cds').textContent = ''; h = `<div class="cdh"><button class="ib" data-a="cdlui" aria-label="Về danh sách cài đặt" title="Về danh sách cài đặt">${ic('lui')}</button><h1>${dang.t}</h1></div>${dang.ve()}`; }
  if (h !== cu || kieu === 'ep') { cu = h; const p = $('#cdp'), y = p.scrollTop; thay($('#cdv'), h); p.scrollTop = kieu ? y : 0; }
};
/** Cuộn tới dòng được chỉ đích danh trong địa chỉ */
const toiDong = id => { const e = id && document.getElementById(id), d = e?.closest('.opt') || e; if (!d) return; d.closest('details')?.setAttribute('open', ''); d.scrollIntoView({ block: d.matches('section') ? 'start' : 'center' }); d.classList.remove('cdsang'); void d.offsetWidth; d.classList.add('cdsang'); };
/** giu: chỉ vẽ lại cho đúng số mới. Không giu là vừa mở trang hay vừa sang mục khác: vẽ liền bằng số đang có, rồi hỏi máy chủ sau. */
export const caidat = H.caidat = async giu => {
  if (giu) { if (H.here() === 'caidat') ve('nen'); return; } const san = !!$('#cdat'); if (!san) await napST(); if (H.here() !== 'caidat') return;
  if (!$('#cdat')) { q = cu = cuDs = ''; MAIN.innerHTML = `<div id="cdat"><nav id="cdn" aria-label="Các mục trong Cài đặt"><div class="cdt"><h1>Cài đặt</h1><div class="find">${ic('tim')}<input id="cdq" type="search" placeholder="Tìm trong Cài đặt" aria-label="Tìm trong Cài đặt" autocomplete="off" enterkeyhint="search"><button class="ib qx" data-a="cdxoa" aria-label="Xoá chữ đang tìm" hidden>${ic('x')}</button></div><p id="cds" class="sm dim" role="status"></p></div><div id="cdl"></div></nav><section id="cdp" tabindex="-1"><div class="set" id="cdv"></div></section></div>`; }
  else if (q) boTim(); cu = ''; ve(); const { m, id } = doc(); toiDong(id); if (san) napST().then(() => H.here() === 'caidat' && ve('nen')).catch(() => {}); if (!m) $('#cdl [aria-current]')?.scrollIntoView({ block: 'nearest' });
};
/** Một ô trong trang vừa đổi. lam: việc đổi đó. Xong thì vẽ lại vì chỗ khác có khi nói theo ô này, hỏng thì đưa ô về như cũ. */
export const doiO = async (e, viec) => { if (!e.closest('#cdat')) return viec(); dangDoi++; let ok = false; try { await viec(); ok = true; } finally { dangDoi--; if (!ok) ve('ep'); else if (!dangDoi) ve('xong'); } };
const boTim = () => { q = ''; const e = $('#cdq'); if (e) e.value = ''; const x = $('#cdn .qx'); if (x) x.hidden = true; };
/** Trên điện thoại kết quả tìm che danh sách mục, nên nút lùi của máy đóng nó trước. Xem lui.js */
export const lopCai = [() => (q && H.here() === 'caidat' && $('#cdat') && !rong() ? 1 : 0), () => { boTim(); ve(); }];
document.addEventListener('input', e => { if (e.target.id !== 'cdq') return; const c = q; q = e.target.value.trim(); $('#cdn .qx').hidden = !e.target.value; if (c === q) return; ve(); H.khop(); });
document.addEventListener('keydown', e => { if (e.target.id !== 'cdq') return; if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); ACD.cdxoa(); } else if (e.key === 'Enter' && !e.isComposing && !rong()) e.target.blur(); }, true);
/* Đang bấm dở mà trang vẽ lại thì cú bấm rơi mất: đợi nhấc tay */
document.addEventListener('pointerdown', e => { an = !!e.target.closest?.('#cdat'); }, true); for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { if (an) setTimeout(() => { an = false; if (no) { no = false; ve('nen'); } }); }, true);
export const ACD = {
  /** Màn rộng thì các mục là một trang nên đổi tại chỗ, nút lùi ra khỏi Cài đặt luôn. Điện thoại thì mỗi mục là một trang. */
  cdmuc: x => { const h = `caidat-${x}`; if (q) { boTim(); H.khop(); } if (hash() === h || H.here() !== 'caidat' || !rong()) return H.go(h); di(h, true); },
  cdlui: () => roiMuc(), cdxoa: () => { boTim(); ve(); H.khop(); $('#cdq').focus(); },
};
