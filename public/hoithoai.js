/* Thao tác trên một cuộc trò chuyện như Zalo trên máy tính: menu chuột phải và nút ba chấm, mục Khác, ẩn, xoá hội thoại, báo xấu, rời và giải tán nhóm, cài đặt nhóm, tin ghim. Mọi việc đều do người dùng bấm. */
import { $, D, H, S, ST, acc, anToast, api, av, bieuH, dlg, esc, ic, lam, moTin, nut, so, sw, tmf, toast } from './chung.js';
import { rows } from './app.js';
import { anMenu, canXong, canh, chuXong, detail, menu, nhoCuoc, veDau } from './chat.js';
import { cot, napCot, veCot } from './cot.js';
import { boNhan } from './nhan.js';
import { chonNguoi } from './chonnguoi.js';
import { moPoll } from './binhchon.js';
import { coKho } from './tele.js';
import { boCuoc, boTim } from './timmuc.js';
import { BONG, roiCuoc } from './lui.js';
import { GHIM } from './cuocnho.js';
import { dongXem } from './cuaxem.js';
import { ghimDu } from './khungthem.js';
import { chonDuocHT, khoaHT } from './chonht.js';

const enc = encodeURIComponent, loi = '<p class="warn" role="alert" hidden></p>', tach = x => { const i = x.indexOf(' '); return [x.slice(0, i), x.slice(i + 1)]; };
/** Zalo của cuộc trò chuyện này có cho app thao tác không */
export const dieuKhien = c => !!c && c.type < 2 && acc(c.acc).kind === 'zalo' && !!acc(c.acc).gui;
/** Cuộc trò chuyện vừa mở menu, giữ lại vì có thể không nằm trong danh sách đang hiện */
let MN = null;
export const timC = id => (!id || (id === S.conv && S.c?.id === id) ? S.c : S.ds.find(c => c.id === id) || S.db?.find(c => c.id === id) || (MN?.id === id ? MN : null));
const layC = async id => timC(id) || (MN = (await api(`conv?id=${enc(id)}`)).conv);
const NUTDO = (a, v, t) => `<div class="row wrap"><button class="b p do" data-a="${a}" data-v="${esc(v)}">${t}</button><button class="b" data-a="dong">Thôi</button></div>`;
/** Vẽ lại sau khi đổi. Cuộc trò chuyện đang mở mà không còn xem được thì về danh sách. */
const veHT = async (id, con = true) => { await rows(true); if (id !== S.conv) return; if (!con) { S.tuMo = null; return roiCuoc('hopthu'); } await detail(); napCot(); };

/* ---------- menu ---------- */
/** Cuộc này có nút Mở bong bóng chat không: chỉ trong app Android từ bản 1.0.4, trừ trò chuyện ẩn, thư, kênh và cuộc chưa có tin nào (cùng luật với lib/bong.mjs) */
export const coBong = c => !!window.MotMoi?.bongMo && !!c.last_ts && !c.kin && c.type !== 2 && !c.kenh;
/** dau: vài mục riêng của nơi mở menu, đứng đầu */
export const menuHT = async (id, x, y, dau = []) => {
  const la = await layC(id), c = MN = la.type === 2 || (la.last_ts && la.xong === undefined) ? (await api(`conv?id=${enc(id)}`)).conv : la, z = dieuKhien(c), g = c.type === 1, con = z && !c.roi, co = !!c.last_ts, v = on => `${on ? 0 : 1} ${id}`, cx = c.kin ? null : canXong(c), nutX = cx !== null && ['xong', cx ? 'an' : 'gio', chuXong(cx), `${cx} ${id}`], cho = S.tab === 'cho' && H.here() === 'hopthu'; // đang dọn mục Chờ trả lời thì đứng đầu cho nhanh
  menu([...dau, cho && nutX, cho && '-',
    !c.kin && ['ghim', 'ghim', c.ghim ? 'Bỏ ghim' : 'Ghim lên đầu', id], coBong(c) && ['bongmo', 'bong', 'Mở bong bóng chat', id], con && !c.kin && ['htkhac', 'thu', c.khac ? 'Chuyển về Tất cả' : 'Chuyển sang mục Khác', v(c.khac)],
    ['gankthe', 'the', 'Gắn nhãn', id], co && (c.unread ? ['dadoc', 'an', 'Đánh dấu đã đọc', id] : ['chuadoc', 'thu', 'Đánh dấu chưa đọc', id]), !cho && nutX, '-',
    con && !g && !c.may && ['htvaonhom', 'nguoi', 'Thêm vào nhóm', id], con && g && z && ['nhomchep', 'chep', 'Lập nhóm mới từ nhóm này', id], (con || (c.wx && c.gui && c.ban)) && !g && !c.may && ['doiten', 'but', 'Đổi tên gợi nhớ', id], c.type === 0 && co && !c.may && ['timng', 'tim', 'Mọi tin người này gửi', `${id.split(':').slice(2).join(':')} ${c.name}`],
    c.type !== 2 && !c.roi && (c.tat ? ['tatbao', 'chuong', 'Bật thông báo', id] : ['tatbao', 'tat', 'Tắt thông báo', id]), co && id === S.conv && c.type !== 2 && ['denngay', 'lich', 'Đi tới ngày', ''], '-',
    con && ST.set.gui && ['tuxoa', 'gio', 'Tin tự xoá', ` ${id}`], con && ['htan', 'khoa', c.kin ? 'Bỏ ẩn trò chuyện' : 'Ẩn trò chuyện', v(c.kin)], co && !c.kin && ['luutru', 'kho', c.an ? 'Bỏ khỏi Lưu trữ' : 'Lưu trữ', v(c.an)], con && !c.may && ['htbao', 'co', 'Báo xấu', id], '-',
    c.moi && !c.rac && ['mailspam', 'co', 'Báo thư rác', id], c.moi && !c.rac && ['mailrac', 'xoa', 'Xoá thư', id, 'do'], c.rac && ['mailve', 'hoantac', 'Đưa lại vào hộp thư', id],
    (con || (c.wx && c.gui && !c.roi && ST.set.gui)) && g && ['htroi', 'thoat', 'Rời nhóm', id, 'do'], con && g && c.vai === 2 && ['htgiaitan', 'chan', 'Giải tán nhóm', id, 'do'], c.kenh && !c.roi && ST.set.gui && ['kenhbo', 'thoat', 'Bỏ theo dõi kênh', id, 'do'], z && co && ['htxoa', 'xoa', 'Xoá hội thoại', id, 'do'], '-', chonDuocHT(id) && ['htnhieu', 'chonn', 'Chọn nhiều', id],
  ], x, y);
};
/** Mục riêng tư và xoá ở cuối cột thông tin, cùng chỗ với Zalo */
export const mucBM = muc => {
  const c = S.c, g = c.type === 1, id = S.conv; if (!dieuKhien(c) || !ST.set.gui) return '';
  return muc('bm', 'Riêng tư và xoá', 0, `<div class="hnut">${[!c.roi && ['tuxoa', 'gio', 'Tin tự xoá', ''], !c.roi && ['htan', 'khoa', c.kin ? 'Bỏ ẩn trò chuyện' : 'Ẩn trò chuyện', `${c.kin ? 0 : 1} ${id}`], !c.roi && !c.may && ['htbao', 'co', 'Báo xấu', id], c.last_ts && ['htxoa', 'xoa', 'Xoá hội thoại', id, 1], g && !c.roi && ['htroi', 'thoat', 'Rời nhóm', id, 1], g && !c.roi && c.vai === 2 && ['htgiaitan', 'chan', 'Giải tán nhóm', id, 1]].filter(Boolean).map(([a, i, t, v, d]) => `<button class="b w tr${d ? ' do' : ''}" data-a="${a}" data-v="${esc(v)}">${ic(i)}${t}</button>`).join('')}</div>`);
};

/* ---------- ẩn trò chuyện ---------- */
const oMa = (ten, chu) => `<label class="f">${chu}<input name="${ten}" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" class="ma4"></label>`;
const anDi = async (id, on, ma) => {
  const r = await api('an', { id, on, ma }); if (r.canMa) { dlg('Đặt mã cho trò chuyện ẩn', `<form class="gap8" data-f="htanma" data-v="${esc(id)}"><p>Nick này chưa có mã. Đặt mã 4 số, sau này gõ mã đó vào ô tìm kiếm${BONG ? ' của app Một mối' : ''} để xem các cuộc trò chuyện ẩn. Trên điện thoại cũng dùng mã này.</p>${oMa('ma', 'Mã 4 số')}${oMa('ma2', 'Gõ lại mã')}<p class="sm dim">Quên mã thì phải xoá mã để đặt mã mới, và Zalo xoá luôn các cuộc trò chuyện đang ẩn.</p>${loi}<button class="b p">Đặt mã và ẩn</button></form>`); return $('input', D).focus(); }
  if (on) { boCuoc(id); nhoCuoc([{ id, kin: 1 }]); } if (D.open) D.close(); toast(on ? `Đã ẩn. ${BONG ? 'Mở app Một mối, gõ' : 'Gõ'} mã 4 số vào ô tìm kiếm để xem lại.` : 'Đã bỏ ẩn.'); await veHT(id, !on);
};
/** Mở mục trò chuyện ẩn bằng mã. im: gõ thẳng vào ô tìm nên sai thì không báo gì */
export const moKin = async (ma, im) => {
  let r; try { r = await api('kin/mo', { ma }); } catch (e) { if (im) return false; throw e; } if (!r.ok) { if (im) return false; throw new Error(r.chua ? 'Chưa có Zalo nào đặt mã ẩn.' : 'Mã không đúng.'); }
  S.q = ''; S.tl = {}; S.tim = false; boTim(); boNhan(); S.acc = ''; S.tab = 'kin'; if (D.open) D.close(); if ($('#q')) { $('#q').value = ''; $('#list').scrollTop = 0; await rows(); } else H.go('hopthu'); return true;
};
export const khoaKin = async () => { if (D.open && (S.tab === 'kin' || S.c?.kin)) D.close(); khoaHT(); dongXem(true); await api('kin/khoa', {}).catch(() => {}); if (S.tab === 'kin') S.tab = 'all'; if (S.c?.kin && S.conv === S.c.id) { S.tuMo = null; S.conv = null; S.c = null; roiCuoc('hopthu'); } await rows(); };
// Để yên 10 phút thì tự khoá lại
let dongTay = Date.now(); for (const k of ['pointerdown', 'keydown', 'wheel', 'touchmove']) document.addEventListener(k, () => { dongTay = Date.now(); }, { passive: true, capture: true }); H.cham = () => { dongTay = Date.now(); };
setInterval(() => { if (ST && (S.tab === 'kin' || S.c?.kin) && Date.now() - dongTay > 6e5) lam(khoaKin)(); }, 3e4);
export const dauKin = () => `<div class="nhac"><p>Các cuộc trò chuyện đang ẩn. Để yên 10 phút thì tự khoá lại.</p><button class="b" data-a="kinkhoa">${ic('khoa')}Khoá lại</button></div>`;

/* ---------- rời, giải tán, mời ---------- */
const oIm = '<label class="chon ck"><input type="checkbox" id="roiim"><span>Rời trong im lặng, chỉ trưởng nhóm và phó nhóm biết</span></label>', CON = 'Tin, ảnh, tệp đã về vẫn còn trong app, ở mục Lưu trữ.';
const roi = async id => {
  anMenu(); const c = await layC(id), ds = (await api(`tt?id=${enc(id)}`)).tv?.ds || [], ten = `<strong>${esc(c.name)}</strong>`;
  if (c.wx) return dlg('Rời nhóm?', `<p>Mình sẽ không nhận được tin của ${ten} nữa, trên điện thoại cũng rời theo. Muốn vào lại thì phải có người mời.${c.vai === 2 ? ' Mình đang là chủ nhóm, rời đi thì WeChat tự giao nhóm cho người khác.' : ''}</p><p>${CON}</p>${NUTDO('htroi2', id, 'Rời nhóm')}`); if (c.vai !== 2) return dlg('Rời nhóm?', `<p>Mình sẽ không nhận được tin của ${ten} nữa. Muốn vào lại thì phải có người mời hoặc có link nhóm.</p><p>${CON}</p>${oIm}${NUTDO('htroi2', id, 'Rời nhóm')}`);
  const L = ds.filter(v => !v.me && v.uid).sort((a, b) => b.vai - a.vai || (a.name || '').localeCompare(b.name || '', 'vi')); if (!L.length) return giaiTan(id, 'Nhóm chỉ còn một mình nên không rời được, chỉ giải tán được.');
  return chonNguoi({ t: 'Chọn trưởng nhóm mới', mot: true, ds: L.map(v => ({ uid: v.uid, ten: v.name || 'Chưa rõ tên', anh: v.anh, phu: v.vai === 1 ? 'Phó nhóm' : '' })), dau: `<p>Mình đang là trưởng nhóm của ${ten}, phải chuyển quyền rồi mới rời được. ${CON}</p>${oIm}`, nut: 'Chuyển quyền và rời nhóm', xong: M => roiDi(id, [...M.keys()][0]) });
};
const roiDi = async (id, thay) => { const im = !!$('#roiim')?.checked; await api('nhom/roi', { id, im, thay }); D.close(); toast('Đã rời nhóm. Cuộc trò chuyện chuyển vào Lưu trữ.'); await veHT(id); };
const giaiTan = async (id, dau = '') => { anMenu(); const c = await layC(id), n = c.tv || (await api(`tt?id=${enc(id)}`)).tv?.n; dlg('Giải tán nhóm?', `${dau ? `<p>${dau}</p>` : ''}<p><strong>${esc(c.name)}</strong>${n ? ` (${so(n)} thành viên)` : ''} sẽ mất với tất cả mọi người, không ai nhắn vào được nữa. <strong>Không khôi phục được.</strong></p><p>${CON}</p>${NUTDO('htgiaitan2', id, 'Giải tán nhóm')}`); };
const vaoNhom = async id => {
  anMenu(); const c = await layC(id), uid = id.split(':')[2], { nhom } = await api(`danhba?acc=${c.acc}`); if (!nhom.length) return toast('Nick này chưa có nhóm nào.');
  return chonNguoi({ t: `Thêm ${esc(c.name)} vào nhóm`, g: 1, tim: 'Tìm nhóm', ds: nhom.sort((a, b) => b.last - a.last).map(n => ({ uid: n.conv.split(':')[2], ten: n.ten, anh: n.anh, the: n.the, phu: n.n ? `${so(n.n)} thành viên` : '' })), nut: 'Thêm vào nhóm', xong: async M => { const r = await api('nhom/moi', { acc: c.acc, uid, gids: [...M.keys()] }); D.close(); toast(r.loi.length ? `Chưa thêm được vào: ${r.loi.join(', ')}.` : `Đã thêm vào ${M.size} nhóm.`); } });
};

/* ---------- xoá hội thoại, báo xấu ---------- */
const xoaHT = async id => {
  anMenu(); const c = await layC(id), g = c.type === 1;
  dlg('Xoá hội thoại?', `<form class="gap8" data-f="htxoa" data-v="${esc(id)}"><p>Zalo xoá toàn bộ tin trong cuộc trò chuyện với ${esc(c.name)} ở phía mình, trên mọi máy đang đăng nhập nick này. ${g ? 'Các thành viên khác' : 'Người kia'} vẫn còn tin. <strong>Không lấy lại được trên Zalo.</strong></p><fieldset class="lcr"><legend class="sm">Bản đang giữ trong app thì sao</legend><label class="chon ck"><input type="radio" name="app" value="0" checked><span>Giữ lại<small class="dim">Tin, ảnh, tệp vẫn xem được ở mục Lưu trữ.</small></span></label><label class="chon ck"><input type="radio" name="app" value="1"><span>Xoá luôn trong app<small class="dim">Tin, ảnh, tệp mất khỏi app.${coKho() ? ' Các gói đã mã hoá trên Telegram từ trước vẫn còn lẫn dữ liệu này, app không gỡ riêng ra được.' : ''}</small></span></label></fieldset>${g && !c.roi ? '<p class="sm dim">Xoá hội thoại không làm rời nhóm, có tin mới thì nhóm hiện lại.</p>' : ''}${loi}<div class="row wrap"><button class="b p do">Xoá hội thoại</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`);
};
/** Thư: dời trên hộp mail thật rồi cất trong app. Làm luôn không hỏi, bấm Hoàn tác thì thư về chỗ cũ, như Gmail. */
const doiThu = async (id, toi) => {
  anMenu(); id ||= S.conv; toast(toi === 've' ? 'Đang đưa thư về hộp thư.' : 'Đang dời thư.', null, 60_000); let r; try { r = await api('maildoi', { id, toi }); } finally { anToast(); }
  if (toi === 've') { toast(r.n ? 'Đã đưa thư về hộp thư.' : 'Hộp mail đã xoá hẳn thư này. Bản trong app vẫn còn và đã hiện lại.', null, r.n ? undefined : 8000); return veHT(id); }
  await veHT(id, false); toast(toi === 'spam' ? 'Đã chuyển vào Thư rác của hộp mail.' : 'Đã bỏ vào Thùng rác của hộp mail.', () => lam(doiThu)(id, 've'), 9000);
};
const baoXau = async id => { anMenu(); const c = await layC(id); dlg(`Báo xấu ${esc(c.name)}`, `<form class="gap8" data-f="htbao" data-v="${esc(id)}"><fieldset class="lcr"><legend class="sm">Lý do</legend>${[[1, 'Nội dung nhạy cảm'], [2, 'Làm phiền'], [3, 'Lừa đảo'], [0, 'Lý do khác']].map(([v, t]) => `<label class="chon ck"><input type="radio" name="ly" value="${v}" required><span>${t}</span></label>`).join('')}</fieldset><label class="f">Ghi thêm, bắt buộc khi chọn Lý do khác<textarea name="chu" rows="3" maxlength="500"></textarea></label><p class="sm dim">Gửi thẳng tới Zalo, gửi rồi không rút lại được. ${c.type === 1 ? 'Nhóm' : 'Người này'} không được báo.</p>${loi}<div class="row wrap"><button class="b p do">Gửi báo xấu</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); };

/* ---------- cài đặt nhóm, thành viên bị chặn ---------- */
const CHO = [['blockName', 'Đổi tên và ảnh nhóm'], ['setTopicOnly', 'Ghim tin nhắn, ghi chú, bình chọn lên đầu nhóm'], ['lockCreatePost', 'Tạo ghi chú và nhắc hẹn'], ['lockCreatePoll', 'Tạo bình chọn'], ['lockSendMsg', 'Gửi tin nhắn'], ['addMemberOnly', 'Thêm thành viên'], ['lockViewMember', 'Xem danh sách thành viên']], CHUNG = [['joinAppr', 'Duyệt thành viên mới', 'Người vào bằng link hoặc được mời phải đợi duyệt'], ['signAdminMsg', 'Đánh dấu tin của trưởng nhóm và phó nhóm', ''], ['enableMsgHistory', 'Cho người mới vào đọc tin gần nhất', '']];
let NC = null;
const veCai = r => { const o = ([k, t, p]) => (r.ds[k] === undefined ? '' : `<div class="opt"><span>${t}${p ? `<small>${p}</small>` : ''}</span>${sw(`ncai-${k}`, r.ds[k], t, k).replace('<input', r.sua ? '<input' : '<input disabled')}</div>`); dlg('Cài đặt nhóm', `${r.sua ? '' : '<p class="sm dim">Chỉ trưởng nhóm và phó nhóm đổi được.</p>'}<div><h3>Thành viên được phép</h3>${CHO.map(o).join('')}</div><div><h3>Thiết lập chung</h3>${CHUNG.map(o).join('')}</div>${r.chu ? `<div><h3>Loại nhóm</h3><div class="opt"><span>${r.cong ? 'Đang là cộng đồng' : 'Nhóm thường'}${r.cong ? '' : '<small>Cộng đồng chứa được nhiều người hơn. Nâng cấp rồi không đổi lại thành nhóm thường được.</small>'}</span>${r.cong ? '' : '<button class="b" data-a="nhomcong">Nâng cấp</button>'}</div></div>` : ''}`); };
const chanNhom = async () => { const { ds } = await api(`nhom/chan?id=${enc(S.conv)}`), quyen = S.vai > 0; dlg('Thành viên bị chặn', `${ds.length ? `<ul class="lines">${ds.map(u => `<li class="moi">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow">${esc(u.ten)}</span>${quyen ? `<button class="b" data-a="nhombochan" data-v="${u.uid}">Bỏ chặn</button>` : ''}</li>`).join('')}</ul>` : '<p class="dim">Chưa chặn ai.</p>'}${quyen ? `<div class="row"><button class="b${ds.length ? '' : ' p'}" data-a="nhomchanthem">${ic('cong')}Chặn thêm người</button></div>` : ''}`); };

/* ---------- thanh ghim ở đầu khung chat ---------- */
let GH = { id: '', ds: [], mo: false };
export const dsGhim = () => (GH.id === S.conv ? GH.ds : []);
export const ghimCua = r => dsGhim().find(x => x.r === r)?.id, ghimLa = id => dsGhim().some(x => x.id === id);
const LYROI = { roi: 'Mình đã rời nhóm này', bixoa: 'Mình không còn trong nhóm này', giaitan: 'Nhóm này đã giải tán', khong: 'Nick này không còn trong nhóm', boKenh: 'Bạn đã bỏ theo dõi kênh này' };
export const chuRoi = c => LYROI[c.roi?.ly] || LYROI.roi;
/** Ảnh nhỏ của mục ghim: tin gốc có trong app thì lấy từ tin, không thì lấy ảnh Zalo giữ sẵn trong mục ghim */
const nhoG = x => (x.r && (x.k === 'photo' || x.k === 'video') ? `/t/${x.r}` : x.hinh ? `/t/g${x.id}?id=${enc(S.conv)}` : '');
/** Một mục ghim viết như Zalo: dòng trên là loại, dòng dưới là tên người gửi, ảnh nhỏ rồi tới chữ. Mục đầu kèm nút xem các mục còn lại. */
const oGhim = (x, i, con = 0) => { const h = nhoG(x), tin = x.t === 2; return `<div class="gb"><button class="gbn grow" data-a="ghimmo" data-v="${i}" title="${tin && x.r ? 'Bấm để tới tin này' : 'Bấm để xem'}">${ic(x.t === 3 ? 'bang' : 'ghim')}<span class="grow"><small class="dim">${esc(tin ? 'Tin nhắn' : x.loai)}${!tin && x.ai ? `, ${esc(x.ai)}` : ''}</small><span class="gbc">${tin && x.ai ? `<b>${esc(x.ai)}:</b>` : ''}${h ? `<img src="${h}" width="22" height="22" loading="lazy" decoding="async" alt="">` : ''}<span class="mot">${bieuH(x.chu, S.conv)}</span></span></span></button>${con || (GH.mo && !i) ? `<button class="gbx" data-a="ghimgon" aria-expanded="${!con}">${con ? `+${con} ghim` : 'Thu gọn'}</button>` : ''}${S.c.qr && ST.set.gui ? nut('ghimbo', 'x', 'Bỏ ghim', x.id) : ''}</div>`; };
/** Mục ghim có tin gốc không nằm trong app: cho xem đúng những gì Zalo giữ trong mục ghim, nói rõ vì sao không nhảy tới tin được */
const xemGhim = m => { const h = m.hinh ? `<img class="gbh" src="${nhoG(m)}" alt="Ảnh đã ghim">` : '', chu = m.chu === m.loai || m.chu === 'Tin nhắn' ? '' : m.chu; dlg('Tin đã ghim', `<p class="dim">${m.ai ? `${esc(m.ai)} gửi` : 'Gửi'}${m.ts ? ` ${esc(tmf(m.ts))}` : ''}${h || chu ? '' : `: ${esc(m.loai.toLowerCase())}`}</p>${h}${chu ? `<p class="pre">${esc(chu)}</p>` : ''}<p class="sm dim">Tin gốc không có trong app nên chỉ xem được phần Zalo giữ trong mục ghim. Muốn xem đủ thì mở cuộc trò chuyện này trên Zalo.</p>`); };
export const veGhim = () => {
  const e = $('#ghimb'), c = S.c, l = dsGhim(); if (!e || !c) return; const P = [];
  if (c.xoa) P.push(`<p class="gbt">Đã xoá trên Zalo ${tmf(c.xoa)}. Tin trước lúc đó chỉ còn trong app.</p>`); if (l.length) P.push(oGhim(l[0], 0, GH.mo ? 0 : l.length - 1), GH.mo ? l.slice(1).map((x, i) => oGhim(x, i + 1)).join('') : '');
  e.hidden = !P.length; e.innerHTML = P.join('');
};
/** Tin ghim lần trước của cuộc này, hiện cùng lúc với tin giữ sẵn */
export const ghimSan = id => { GH = { id, ds: GHIM.get(id) || [], mo: false }; veGhim(); };
export const napGhim = async (giu = false) => {
  const id = S.conv, c = S.c; if (!giu || GH.id !== id) GH = { id, ds: [], mo: false }; veGhim(); if (!c || !c.qr || c.tg || c.type > 1 || c.roi) return;
  const r = await api(`ghimtin?id=${enc(id)}`).catch(() => null); if (S.conv !== id || !r) return; GH = { id, ds: r.ds, mo: GH.mo && r.ds.length > 1 }; if (!c.kin) GHIM.set(id, r.ds); veGhim();
};

/* ---------- xử lý bấm ---------- */
export const AHT = {
  mailrac: x => doiThu(x, 'rac'), mailspam: x => doiThu(x, 'spam'), mailve: x => doiThu(x, 've'),
  htmenu: (x, e) => menuHT(x || S.conv, ...canh(e)),
  bongmo: async x => { anMenu(); window.MotMoi.bongMo(await api('bong/mo', { id: x || S.conv })); },
  htkhac: async x => { anMenu(); const [on, id] = tach(x); await api('khac', { id, on: on === '1' }); if (id === S.conv && S.c) S.c.khac = on === '1' ? 1 : undefined; await rows(true); toast(on === '1' ? 'Đã chuyển sang mục Khác.' : 'Đã chuyển về Tất cả.', () => lam(AHT.htkhac)(`${on === '1' ? 0 : 1} ${id}`)); },
  htan: async x => { anMenu(); const [on, id] = tach(x); return anDi(id, on === '1'); }, kinkhoa: () => khoaKin(),
  kinhoi: () => { anMenu(); dlg('Mở trò chuyện ẩn', `<form class="gap8" data-f="kinmo">${oMa('ma', 'Mã 4 số')}<p class="sm dim">Gõ thẳng mã vào ô tìm kiếm cũng mở được.</p>${loi}<button class="b p">Mở</button></form>`); $('input', D).focus(); },
  kinma: x => { dlg('Đổi mã trò chuyện ẩn', `<form class="gap8" data-f="kinma" data-v="${x}">${oMa('cu', 'Mã đang dùng').replace(' required', '')}${oMa('moi', 'Mã mới')}${oMa('moi2', 'Gõ lại mã mới')}<p class="sm dim">Chưa có mã thì để trống ô đầu. Trên điện thoại cũng đổi theo.</p>${loi}<div class="row wrap"><button class="b p">Đổi mã</button><button type="button" class="b" data-a="kinquen" data-v="${x}">Quên mã</button></div></form>`); $('input', D).focus(); },
  kinquen: async x => { const { n } = await api(`kin/dem?acc=${x}`); /* chưa gõ mã thì máy chủ không nói số */ dlg('Quên mã trò chuyện ẩn', `<form class="gap8" data-f="kinquen" data-v="${esc(x)}"><p>Zalo không cho xem lại mã cũ, chỉ cho xoá mã để đặt mã mới. Xoá mã thì Zalo xoá luôn mọi cuộc trò chuyện đang ẩn của ${esc(acc(x).name)}, trên mọi máy, và app cũng xoá theo.</p><p><strong>${n ? `Đang ẩn ${so(n)} cuộc. Tin trong các cuộc đó sẽ mất, không lấy lại được.` : n === 0 ? 'App không thấy cuộc nào đang ẩn. Nếu trên điện thoại có thì cũng mất, không lấy lại được.' : 'Mọi cuộc đang ẩn, nếu có, sẽ mất cả tin, không lấy lại được.'}</strong></p><label class="f">Gõ chữ XOÁ để xác nhận<input name="chu" maxlength="5" required autocomplete="off" autocapitalize="characters"></label>${loi}<div class="row wrap"><button class="b p do">Xoá mã</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); $('input', D).focus(); },
  kenhbo: async x => { const c = await layC(x); dlg('Bỏ theo dõi kênh?', `<p>Tài khoản Telegram của bạn sẽ rời kênh <b>${esc(c.name)}</b> ở mọi máy và không nhận bài mới nữa. Bài cũ vẫn xem được trong mục Lưu trữ.</p><div class="row wrap"><button class="b do" data-a="kenhbo2" data-v="${esc(x)}">Bỏ theo dõi</button><button class="b" data-a="dong">Thôi</button></div>`); }, kenhbo2: async (x, e) => { e.disabled = true; try { await api('tele/bokenh', { id: x }); D.close(); toast('Đã bỏ theo dõi kênh.'); if (S.conv === x) roiCuoc('hopthu'); } finally { e.disabled = false; } },
  htroi: x => roi(x), htroi2: async (x, e) => { e.disabled = true; try { await roiDi(x); } finally { e.disabled = false; } }, htgiaitan: x => giaiTan(x), htgiaitan2: async (x, e) => { e.disabled = true; try { await api('nhom/giaitan', { id: x }); D.close(); toast('Đã giải tán nhóm. Cuộc trò chuyện chuyển vào Lưu trữ.'); await veHT(x); } finally { e.disabled = false; } },
  htvaonhom: x => vaoNhom(x), htxoa: x => xoaHT(x), htbao: x => baoXau(x),
  nhomcai: async () => { NC = S.conv; dlg('Cài đặt nhóm', '<p class="dim">Đang lấy từ Zalo</p>'); const r = await api(`nhom/cai?id=${enc(NC)}`); if (D.open) veCai(r); }, nhomchan: () => chanNhom(), nhombochan: async x => { await api('nhom/chan', { id: S.conv, uids: [x], on: false }); toast('Đã bỏ chặn.'); await chanNhom(); },
  nhomcong: () => dlg('Nâng cấp thành cộng đồng?', `<p><strong>${esc(S.c.name)}</strong> chuyển thành cộng đồng cho tất cả thành viên. <strong>Không đổi lại thành nhóm thường được.</strong></p><div class="row wrap"><button class="b p do" data-a="nhomcong2">Nâng cấp</button><button class="b" data-a="nhomcai">Quay lại</button></div>`), nhomcong2: async () => { await api('nhom/nangcong', { id: NC }); toast('Đã nâng cấp thành cộng đồng.'); return AHT.nhomcai(); },
  ghimmo: x => { const m = dsGhim()[Number(x)]; if (!m) return; if (m.poll) return moPoll(m.poll); if (m.r) return moTin(S.conv, m.r); if (m.t !== 2 && S.c.type === 1) return cot('bang'); return xemGhim(m); }, ghimgon: () => { GH.mo = !GH.mo; veGhim(); },
  ghimt: async x => { anMenu(); try { await api('ghimtin', { r: Number(x) }); } catch (e) { await napGhim(true); return ghimDu(x, e); } await napGhim(true); toast('Đã ghim lên đầu cuộc trò chuyện.'); }, ghimbo: async x => { anMenu(); await api('ghimtin/bo', { id: S.conv, m: x }); toast('Đã bỏ ghim.'); await napGhim(true); },
};
/** Công tắc trong Cài đặt nhóm */
export const CHT = { ncai: async e => { const on = e.checked; e.disabled = true; try { veCai(await api('nhom/cai', { id: NC, k: e.dataset.v, on })); toast('Đã lưu.'); } catch (x) { e.checked = !on; e.disabled = false; throw x; } } };
export const formHT = async (k, d, f) => {
  const id = f.dataset.v;
  if (k === 'htanma') { if (d.ma !== d.ma2) throw new Error('Hai lần gõ chưa giống nhau'); await anDi(id, true, d.ma); return true; }
  if (k === 'kinmo') { await moKin(d.ma); return true; }
  if (k === 'kinquen') { const r = await api('kin/quen', { acc: id, chu: d.chu }); D.close(); await khoaKin().catch(() => {}); H.veLai(); toast(r.n ? `Đã xoá mã và ${so(r.n)} cuộc đang ẩn.` : 'Đã xoá mã.', null, 9000, ['Đặt mã mới', () => H.lenh('kinma', id)]); return true; }
  if (k === 'kinma') { if (d.moi !== d.moi2) throw new Error('Hai lần gõ chưa giống nhau'); await api('kin/ma', { acc: id, cu: d.cu, moi: d.moi }); D.close(); toast('Đã đổi mã trò chuyện ẩn.'); return true; }
  if (k === 'htxoa') { const app = d.app === '1'; await api('xoachat', { id, app }); D.close(); toast(app ? 'Đã xoá trên Zalo và trong app.' : 'Đã xoá trên Zalo. Bản trong app nằm ở mục Lưu trữ.'); await veHT(id, !app); return true; }
  if (k === 'htbao') { await api('baoxau', { id, ly: Number(d.ly), chu: d.chu }); D.close(); toast('Đã gửi báo xấu tới Zalo.'); return true; }
  if (k === 'doiten') { await api('conv', { id: id || S.conv, ten: d.ten }); D.close(); toast('Đã đổi tên gợi nhớ.'); await rows(true); if ((id || S.conv) === S.conv && S.c) { S.c.name = d.ten.trim(); veDau(); veCot(); } return true; }
  return false;
};
