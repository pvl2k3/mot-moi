/* Một người trên Zalo hoặc Telegram: bảng thông tin mở khi bấm ảnh đại diện hay tên, và tìm người bằng số điện thoại ngay trong các ô tìm. */
import { $, D, H, S, ST, VELAI, acc, api, av, dlg, dmy, esc, ic, moTin, nut, so, srcl, toast } from './chung.js';
import { anMenu, day, so0, tinCo } from './chat.js';
import { napCot } from './cot.js';
import { DONG_TEN, hoiTen } from './tengoc.js';
import { suaGhi, veGhi } from './ghinguoi.js';
import { chiaThe } from './nhom.js';
import { coDD, menuDD, xemDD } from './anhto.js';
import { quenLai } from './khungthem.js';
import { chuotPhai } from './chuot.js';
import { datKhoa, datNgoai, khoi } from './suu.js';
import { H1 as HT } from './timmuc.js';
import { chuTruy } from './truycap.js';

const loi = '<p class="warn" role="alert" hidden></p>', enc = encodeURIComponent, GIOI = ['Nam', 'Nữ'];

/* ---------- tìm bằng số điện thoại ---------- */
/** Gõ đủ một số điện thoại thì trả về dạng 09… hoặc +…, chưa đủ thì rỗng */
export const laSdt = s => { const t = String(s).replace(/[\s.()-]/g, ''), m = /^(?:0|\+?84)([35789]\d{8})$/.exec(t); return m ? `0${m[1]}` : /^\+(?!84)[1-9]\d{8,13}$/.test(t) ? t : ''; };
/** Kết quả đã hỏi: "tài khoản số" → { st: dang | co | khong | loi, u, chu, luc } */
const TS = new Map(); let hTim = 0;
export const xoaTim = () => { TS.clear(); P = null; };
const zaloTim = id => ST.accs.filter(a => a.kind === 'zalo' && a.gui && a.src && (!id || a.id === id));
const hoiSo = async (a, sdt, xong) => {
  const k = `${a} ${sdt}`, o = { st: 'dang', luc: Date.now() }; TS.set(k, o);
  try { o.u = await api('ban/tim', { acc: a, sdt }); o.st = 'co'; } catch (e) { o.st = /^Không có ai dùng Zalo/.test(e.message) ? 'khong' : 'loi'; o.chu = e.message; }
  o.luc = Date.now(); xong();
};
/** Hỏi một số rồi đợi trả lời, dùng cho bảng chọn người. Số vừa hỏi thì lấy lại câu trả lời cũ. */
export const timSo1 = async (a, sdt) => { const o = TS.get(`${a} ${sdt}`); if (o && ['co', 'khong'].includes(o.st) && Date.now() - o.luc < 6e5) return o; await hoiSo(a, sdt, () => {}); return TS.get(`${a} ${sdt}`) || { st: 'loi', chu: 'Chưa tìm được, thử lại.' }; };
const QH = u => (u.me ? 'Chính mình' : u.ban ? 'Bạn bè' : u.moi ? 'Đang mời mình kết bạn' : u.daGui ? 'Đã gửi lời mời, đang đợi đồng ý' : u.chuaRo ? 'Zalo chưa cho biết đã kết bạn chưa' : 'Chưa kết bạn');
const oSo = (a, sdt, u) => `<div class="dbw"><button class="dbn" data-a="${u.me ? 'xemng' : 'banmo'}" data-v="${a.id} ${u.uid}" data-n="${esc(u.ten)}">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow"><b>${esc(u.ten)}</b><small class="dim">${esc(sdt)}, ${QH(u)}</small><small class="dim row">${srcl(a.id)}</small></span></button>${u.me || u.ban || u.chuaRo ? '' : u.daGui ? `<button class="b" data-a="banrut" data-v="${a.id} ${u.uid}">Huỷ lời mời</button>` : u.moi ? `<button class="b" data-a="bannhan" data-v="${a.id} ${u.uid}">Đồng ý</button>` : `<button class="b" data-a="bangui" data-v="${a.id} ${u.uid}" data-n="${esc(u.ten)}">Kết bạn</button>`}${nut('xemng', 'nguoi', `Xem thông tin của ${u.ten}`, `${a.id} ${u.uid}`)}</div>`;
/** Mục "Tìm bạn qua số điện thoại" đặt đầu danh sách kết quả. id: chỉ tìm bằng một Zalo. bo: tài khoản đã thấy người này trong danh sách bên dưới. co: cuộc trò chuyện đang hiện bên dưới nhờ số app đã lưu, vẫn hỏi Zalo vì số có thể đã đổi chủ. Ra đúng người đó và đã là bạn bè thì khỏi hiện hai lần, chưa là bạn thì vẫn hiện để có nút Kết bạn. ve: vẽ lại khi có trả lời. */
export const mucSo = (q, { id = '', bo = new Set(), co = new Set(), ve }) => {
  const sdt = laSdt(q); clearTimeout(hTim); if (!sdt) return ''; const dau = '<h2 class="sm dim top0">Tìm bạn qua số điện thoại</h2>', L = zaloTim(id).filter(a => !bo.has(a.id)); if (!L.length) return bo.size || (id && acc(id).kind !== 'zalo') ? '' : `<section class="tso">${dau}<p class="sm dim">Cần một Zalo đang nối để tìm bằng số điện thoại.</p></section>`;
  const T = L.map(a => ({ a, o: TS.get(`${a.id} ${sdt}`), noi: a.tt?.st === 'ok' })), can = T.filter(x => x.noi && (!x.o || (x.o.st !== 'dang' && Date.now() - x.o.luc > (x.o.st === 'loi' ? 2e4 : 6e5))));
  // Số nước ngoài không biết gõ hết chưa nên đợi ngừng gõ một lúc rồi mới hỏi
  if (can.length) { const f = () => { for (const x of can) hoiSo(x.a.id, sdt, ve); }; if (sdt[0] === '+') hTim = setTimeout(f, 900); else f(); }
  const xem = T.map(x => ({ ...x, o: x.noi ? TS.get(`${x.a.id} ${sdt}`) || { st: 'dang' } : { st: 'loi', mat: 1, chu: 'Đang nối lại nên chưa tìm được.' } })), khong = xem.filter(x => x.o.st === 'khong'), thay = xem.filter(x => x.o.st === 'co' && !(x.o.u.ban && co.has(`${x.a.id}:0:${x.o.u.uid}`))); if (!thay.length && xem.every(x => x.o.st === 'co')) return '';
  return `<section class="tso" aria-live="polite">${dau}${thay.map(x => oSo(x.a, sdt, x.o.u)).join('')}${xem.some(x => x.o.st === 'dang') ? `<p class="sm dim">Đang tìm số ${esc(sdt)} trên Zalo<span class="dots"></span></p>` : ''}${khong.length ? `<p class="sm dim">${khong.length < xem.length ? `${khong.map(x => esc(x.a.name)).join(', ')}: ` : ''}Không có ai dùng Zalo với số ${esc(sdt)}, hoặc người đó không cho tìm bằng số điện thoại.</p>` : ''}${xem.filter(x => x.o.st === 'loi').map(x => `<p class="sm ${x.o.mat ? 'dim' : 'warn'}">${esc(x.a.name)}: ${esc(x.o.chu)}</p>`).join('')}</section>`;
};

/* ---------- bảng thông tin ---------- */
/** P: người đang xem. d: phần app đã biết, z: phần Zalo hoặc Telegram trả lời, zloi: lý do không hỏi được */
let P = null, seq = 0;
const ma = () => `${P.acc} ${P.uid}`, tenP = () => P.z?.ten || P.d?.ten || P.ten || 'Chưa rõ tên', anhP = () => P.z?.anh || P.d?.anh || P.anh || '', biaP = () => P.z?.bia || P.d?.bia || '';
const nut4 = (a, i, t, v, them = '') => `<button class="to4" data-a="${a}" data-v="${esc(v)}"${them}><span>${ic(i)}</span>${t}</button>`, nutD = (a, i, t, v, d = 0, them = '') => `<button class="b w tr${d ? ' do' : ''}" data-a="${a}" data-v="${esc(v)}"${them}>${ic(i)}${t}</button>`;
const muc = (t, n, h) => `<section class="hsm"><h3>${t}${n ? ` <span class="dim">${so(n)}</span>` : ''}</h3>${h}</section>`;
/* Số điện thoại app giữ riêng: Zalo cho người ta ẩn số bất cứ lúc nào, nên số nào đã có trong tay thì app cất một bản (lib/so-dt.mjs) */
const TU = { tim: 'lúc tìm bằng số này', ban: 'lúc số này hiện trên Zalo', the: 'từ danh thiếp' }, tron = s => String(s || '').replace(/\D/g, '').replace(/^84(?=[1-9]\d{8,9}$)/, '0');
/** Số này ở đâu ra, lưu ngày nào. g: { so, nguon, ts, het } */
export const tuDau = g => `${TU[g.nguon] ? `App lưu ngày ${dmy(g.ts)}, ${TU[g.nguon]}` : `Mình tự ghi ngày ${dmy(g.ts)}`}.${g.het ? ' Số này nay thuộc một tài khoản Zalo khác.' : ''}`;
const telH = s => `<a href="tel:${esc(s)}">${esc(s)}</a>`, zaloSo = () => P.z?.sdt || P.d?.sdt || '', giuSo = () => (P.d?.giu || []).filter(g => tron(g.so) !== tron(zaloSo()));
/** Dòng Điện thoại trong bảng thông tin của một người trên Zalo: số Zalo đang cho xem đứng đầu, không có thì tới số app đã lưu */
const dongSo = () => {
  const { d, z } = P, zs = zaloSo(), G = giuSo(), dau = zs ? null : G[0], khac = zs ? G : G.slice(1), an = z && !z.thieu, chu = zs ? telH(zs) : dau ? `${telH(dau.so)}<small>${tuDau(dau)}${an ? ' Người này đang không hiện số trên Zalo.' : ''}</small>` : P.sdt ? telH(P.sdt) : an ? '<span class="dim">Người này không cho xem</span>' : '';
  return [(chu || d?.giu) && ['Điện thoại', `${chu}${d?.giu ? `${chu ? ' ' : ''}<button class="lk" data-a="hsso">${G.length ? 'Sửa số đã lưu' : 'Thêm số'}</button>` : ''}`], khac.length && ['Số khác', khac.map(g => `${telH(g.so)}<small>${tuDau(g)}</small>`).join('')]];
};
const bangSo = () => { const L = giuSo(); dlg(`Số điện thoại của ${esc(tenP())}`, `${L.length ? `<ul class="lines">${L.map(g => `<li class="moi"><span class="grow"><b>${esc(g.so)}</b><span class="sm dim">${tuDau(g)}</span></span><span class="mnut">${nut('hssobo', 'x', `Xoá số ${g.so}`, g.so)}</span></li>`).join('')}</ul>` : ''}<form class="gap8" data-f="hsso"><label class="f">Thêm số<input name="so" type="tel" inputmode="tel" maxlength="30" required autocomplete="off" placeholder="0903 456 789"></label><p class="sm dim">Chỉ lưu trong app, không gửi cho ai. Sau này người này có ẩn số trên Zalo thì ở đây vẫn còn.</p>${loi}<div class="row wrap"><button class="b p">Lưu</button><button type="button" class="b" data-a="hslai">${L.length ? 'Xong' : 'Thôi'}</button></div></form>`); if (!L.length) $('input', D).focus(); };
/** Ghi, xoá hay đưa lại một số rồi vẽ lại chỗ đang hiện nó. p: người đang xem lúc bấm, trong lúc đợi có thể đã đóng bảng, mở lại, hoặc sang người khác. Trả true nếu bảng sửa số của đúng người đó còn đang mở. */
const ghiSo = async (p, o) => {
  const { giu } = await api('nguoi/so', { acc: p.acc, uid: p.uid, ...o }), dung = P?.acc === p.acc && String(P.uid) === String(p.uid); TS.clear(); /* lần tìm bằng số trước đó có thể đã trả lời khác */ if (p.d) p.d.giu = giu; if (dung && P.d) P.d.giu = giu; if (S.conv === `${p.acc}:0:${p.uid}`) napCot(); if (!dung || !D.open) return false;
  const i = $('[data-f=hsso] input', D); if (!i) { veHS(); return false; } if (o.bo || o.nguon) { const v = i.value, dang = document.activeElement === i; bangSo(); const j = $('[data-f=hsso] input', D); j.value = v; /* số mới đang gõ dở thì giữ nguyên */ if (dang) j.focus(); } return true;
};
/** Tài khoản kinh doanh trên Zalo có thêm mấy dòng này. Trang web do người kia tự ghi nên chỉ mở khi là địa chỉ web thường. */
const kinhDoanh = k => { if (!k) return []; const w = k.web && (/^https?:\/\//i.test(k.web) ? k.web : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(k.web) ? `https://${k.web}` : ''); return [['Loại tài khoản', 'Kinh doanh'], k.nganh && ['Ngành nghề', esc(k.nganh)], k.mota && ['Mô tả', `<span class="pre">${esc(k.mota)}</span>`], k.dc && ['Địa chỉ', esc(k.dc)], k.web && ['Trang web', w ? `<a href="${esc(w)}" target="_blank" rel="noopener noreferrer">${esc(k.web)}</a>` : esc(k.web)], k.mail && ['Mail', /^[^\s@<>"]+@[^\s@<>"]+$/.test(k.mail) ? `<a href="mailto:${esc(k.mail)}" data-a="mailtoi">${esc(k.mail)}</a>` : esc(k.mail)]].filter(Boolean); };
const ve = () => {
  if (!P || !D.open || D.className !== 'hs') return; const { d, z } = P, a = acc(P.acc), ten = tenP(), zalo = a.kind === 'zalo', me = d?.me || z?.me, lam1 = ST.set.gui && a.gui && !me, anh = anhP(), bia = biaP(), sdt = z?.sdt || d?.sdt || (zalo && giuSo()[0]?.so) || P.sdt, n = d?.nhom, ban = z?.ban, n1 = ` data-n="${esc(ten)}"`, noi = a.tt?.st === 'ok', thieu = !!z?.thieu, y = $('.hsc', D)?.scrollTop || 0;
  const vai = n?.vai && (a.kind === 'mess' || (a.kind === 'wx' && n.vai === 1)) ? 'Quản trị viên' : n?.vai === 2 ? 'Trưởng nhóm' : n?.vai === 1 ? 'Phó nhóm' : '', truy = chuTruy(z?.truy);
  const tin = [zalo && z?.zalo && z.zalo !== ten && ['Tên Zalo', esc(z.zalo)], ...(zalo && !me ? dongSo() : [sdt ? ['Điện thoại', `<a href="tel:${esc(sdt)}">${esc(sdt)}</a>`] : z && !me && !thieu && !z.mess && !z.wx && !z.bot && ['Điện thoại', '<span class="dim">Người này không cho xem</span>']]), z?.ma && ['WeChat ID', esc(z.ma)], z?.vung && ['Vùng', esc(z.vung)], z?.tenDung && [z.wx ? 'Tên trên WeChat' : 'Tên người dùng', z.tele ? `@${esc(z.tenDung)}` : esc(z.tenDung)], z && zalo && !thieu && ['Giới tính', GIOI[z.gioi] || '<span class="dim">Không có</span>'], z && zalo && !thieu && ['Ngày sinh', esc(z.sinh) || '<span class="dim">Người này không cho xem</span>'], z?.chu && ['Giới thiệu', `<span class="pre">${esc(z.chu)}</span>`], ...kinhDoanh(z?.kd), n?.n && ['Trong nhóm này', `${so(n.n)} tin`]].filter(Boolean);
  const quyen = n && zalo && lam1 && n.con ? [n.toi === 2 && !n.vai && ['tvpho', 'sao', 'Đặt làm phó nhóm', P.uid], n.toi === 2 && n.vai === 1 && ['tvpho', 'sao', 'Bỏ quyền phó nhóm', `${P.uid} 0`], n.toi === 2 && ['tvtruong', 'khoa', 'Chuyển quyền trưởng nhóm', P.uid], n.toi > n.vai && ['tvxoa', 'x', 'Xoá khỏi nhóm', P.uid, 1], n.toi > n.vai && ['tvchan', 'chan', 'Chặn khỏi nhóm', P.uid, 1]].filter(Boolean) : [];
  const khac = lam1 && zalo ? [['hsthe', 'chuyen', 'Chia sẻ danh thiếp', ma()], ['hsnhom', 'cong', 'Thêm vào nhóm', ma()], ban && ['hshoi', 'x', 'Huỷ kết bạn', 'huy', 1], z && (z.chan ? ['hslam', 'chan', 'Bỏ chặn', 'bochan'] : ['hshoi', 'chan', 'Chặn người này', 'chan', 1]), ['hsbao', 'co', 'Báo xấu', ma(), 1]].filter(Boolean) : [];
  dlg('Thông tin', `<div class="hsc"><div class="hsd${bia ? '' : ' khong'}">${bia ? `<button class="hsbia" data-a="hsanh" data-v="bia" aria-label="Xem ảnh bìa lớn"><img src="/a/${esc(bia)}" alt=""></button>` : ''}<button class="hsav" data-a="hsanh" aria-label="Xem ảnh đại diện lớn"${coDD(anh) ? ' title="Xem ảnh đại diện lớn"' : ' disabled'}>${av({ name: ten, anh }, ' l')}</button></div>
  <div class="hst"><div class="row"><h2>${esc(ten)}</h2>${lam1 && (zalo || (z?.wx && z.ban)) && noi ? nut('hsten', 'but', 'Đổi tên gợi nhớ', ma()) : ''}</div><span class="sm dim row">${srcl(P.acc)}</span>${vai || truy ? `<span class="sm dim">${[vai, truy].filter(Boolean).join(', ')}</span>` : ''}${z?.chan ? '<span class="sm warn">Đang chặn người này</span>' : z && zalo && !me ? `<span class="sm dim">${QH(z)}</span>` : me ? '<span class="sm dim">Đây là chính mình</span>' : z?.bot ? '<span class="sm dim">Bot</span>' : ''}</div>
  ${me ? '' : `<div class="n4">${a.goi && lam1 ? nut4('hsgoi', 'goi', 'Gọi', ma(), n1) : ''}${z?.ngoai || (a.kind === 'wx' && !(z ? z.nhan : d?.conv)) ? '' : nut4('hsnhan', 'zalo', z?.bot ? 'Mở bot' : 'Nhắn tin', ma())}${z?.tele && z.tenDung ? `<a class="to4" href="https://t.me/${esc(z.tenDung)}" target="_blank" rel="noopener noreferrer"><span>${ic('tele')}</span>Mở Telegram</a>` : ''}${lam1 && zalo && z && !ban ? z.moi ? nut4('bannhan', 'an', 'Đồng ý kết bạn', ma()) + nut4('bantuchoi', 'x', 'Từ chối', ma()) : z.daGui ? nut4('banrut', 'thuhoi', 'Huỷ lời mời', ma()) : z.chuaRo ? nut4('hstai', 'xoay', 'Hỏi lại Zalo', '') : nut4('bangui', 'nguoi', 'Kết bạn', ma(), n1) : ''}${n?.con && ST.set.gui && a.gui && !z?.bot ? nut4('hstag', 'but', 'Nhắc tên', P.uid) : ''}${n?.n ? nut4('hstim', 'tim', 'Tin trong nhóm', P.uid) : ''}</div>`}
  ${tin.length ? muc(z?.bot ? 'Thông tin bot' : 'Thông tin cá nhân', 0, `<dl class="hsi">${tin.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`) : ''}${thieu ? `<p class="sm dim">${z.thieu === 'nhieu' ? 'Zalo tạm không trả lời vì tài khoản này đã hỏi quá nhiều lượt' : 'Zalo chưa trả lời'}, nên chưa biết ${sdt ? '' : 'số điện thoại, '}giới tính, ngày sinh. <button class="lk" data-a="hstai">Hỏi lại</button></p>` : ''}${P.zloi ? `<p class="sm ${noi ? 'warn' : 'dim'}">${esc(P.zloi)}</p>` : !z ? `<p class="sm dim">Đang hỏi ${zalo ? 'Zalo' : a.kind === 'mess' ? 'Messenger' : a.kind === 'wx' ? 'WeChat' : 'Telegram'}<span class="dots"></span></p>` : ''}
  ${d?.gc ? muc('Ghi chú riêng', 0, veGhi({ ...d.gc, ten }).replace('data-a="gcsua"', 'data-a="hsgchu"')) : ''}
  ${d?.suu.length ? muc('Ảnh, video đã gửi cho nhau', d.dem, `${khoi('anh', d.suu)}${d.dem > d.suu.length ? `<button class="b w" data-a="hskho" data-v="${esc(d.conv)}">Xem tất cả</button>` : ''}`) : ''}
  ${d?.chung.length ? muc('Nhóm chung', d.chung.length, `<div class="hsg">${(P.het ? d.chung : d.chung.slice(0, 4)).map(g => `<button class="ng" data-a="mo" data-v="${esc(g.id)}">${av({ ...g, type: 1 }, ' m')}<span class="grow">${esc(g.name)}</span></button>`).join('')}${!P.het && d.chung.length > 4 ? `<button class="b w" data-a="hshet">Xem cả ${so(d.chung.length)} nhóm</button>` : ''}</div>`) : ''}
  ${quyen.length ? muc('Quản lý trong nhóm', 0, `<div class="hnut">${quyen.map(x => nutD(...x)).join('')}</div>`) : ''}${khac.length ? muc('Thao tác', 0, `<div class="hnut">${khac.map(x => nutD(...x)).join('')}</div>`) : ''}</div>${P.sau ? '<div class="row"><button type="button" class="b" data-a="hssau">Quay lại</button></div>' : ''}`, 'hs'); const c = $('.hsc', D); if (c) c.scrollTop = y;
};
/** Mở bảng thông tin. Phần app đã biết hiện ngay, phần còn lại hỏi Zalo rồi điền vào. nhom: đang xem từ nhóm nào. */
export const xemNguoi = async (a, uid, { ten = '', anh = '', nhom = '', sdt = '', sau = null } = {}) => {
  anMenu(); const s = ++seq, con = () => s === seq && P && D.open && ['hs', 'pic'].includes(D.className) /* đang xem ảnh của người này thì trả lời của Zalo vẫn dùng được */; P = { acc: a, uid, ten, anh, nhom, sdt, sau }; dlg('Thông tin', '', 'hs'); ve();
  const d = await api(`nguoi?acc=${a}&uid=${enc(uid)}&nhom=${enc(nhom)}`); if (!con()) return; P.d = d; datNgoai(d.suu, 'ng'); if (!d.hoi) P.zloi = `${acc(a).name} đang mất kết nối nên chỉ hiện được phần app đã biết.`; ve(); if (!d.hoi) return;
  if (acc(a).kind === 'zalo' && !d.me) api(`nguoi/chung?acc=${a}&uid=${enc(uid)}`).then(({ chung }) => { if (chung && con() && P.d === d && chung.length !== d.chung.length) { d.chung = chung; ve(); } }, () => { /* giữ phần app đã biết */ });
  try { const z = await api(`nguoi/them?acc=${a}&uid=${enc(uid)}`); if (!con()) return; P.z = z; } catch (e) { if (!con()) return; P.zloi = e.message; } ve();
};
/** Mở lại bảng sau khi đóng ảnh hay bấm Thôi. Đã có đủ trả lời thì vẽ lại chứ không hỏi Zalo thêm lần nữa, vì Zalo chỉ cho mỗi tài khoản hỏi có hạn. */
const moLai = () => { if (!P) return D.close(); if (!P.d || (P.d.hoi && !P.z)) return tai(); dlg('Thông tin', '', 'hs'); ve(); };
/** Vừa kết bạn, huỷ lời mời, chặn… với một người: bảng đang xem người đó thì đổi theo ngay */
const DOI = { gui: { daGui: true, moi: false }, rut: { daGui: false }, nhan: { ban: true, moi: false, daGui: false }, tuchoi: { moi: false }, huy: { ban: false, moi: false, daGui: false }, chan: { chan: true }, bochan: { chan: false } };
export const daDoi = (a, uid, viec) => { H.lamLaiDB?.(); if (P?.z && P.acc === a && String(P.uid) === String(uid) && DOI[viec]) P.z = { ...P.z, ...DOI[viec], chuaRo: undefined }; };
/** Bảng thông tin đang mở thì vẽ lại, trả false nếu đang ở chỗ khác */
export const veHS = () => { if (!P || !D.open || D.className !== 'hs') return false; ve(); return true; };
const conv1 = async () => P.d?.conv || (await api('ban/mo', { acc: P.acc, uid: P.uid })).conv;
const tai = () => xemNguoi(P.acc, P.uid, P), hoi = (t, chu, a, v, n) => dlg(t, `<p>${chu}</p><div class="row wrap"><button class="b p do" data-a="${a}" data-v="${v}">${n}</button><button class="b" data-a="hslai">Thôi</button></div>`);
chuotPhai('.hsav,.hsbia', (e, { x, y }) => P && menuDD(e, e.matches('.hsbia') ? biaP() : anhP(), x, y));
export const AHS = {
  hssau: () => P?.sau?.(),
  xemng: async (x, e) => {
    const n = e?.dataset?.n || '', i = x.indexOf(' '), nhom = S.c?.type === 1 && S.conv === S.c.id && $('#detail') ? S.conv : '';
    if (i > 0) return xemNguoi(x.slice(0, i), x.slice(i + 1), { ten: n, sau: D.open && D.contains(e) ? VELAI[D.className]?.()?.ve : null }); if (!S.c || S.c.type === 2) return;
    if (x) return xemNguoi(S.c.acc, x, { ten: n, nhom }); const v = n && nhom ? await api(`nguoi/do?id=${enc(nhom)}&ten=${enc(n)}`) : {}; if (v.uid) return xemNguoi(S.c.acc, v.uid, { ten: n, nhom });
    const tag = e?.dataset && 'tag' in e.dataset, ds = v.ds || []; if (ds.length) return dlg(esc(n), `<p>Trong nhóm có ${ds.length} người từng mang tên này. Bấm vào người cần xem.</p><div>${ds.map(u => `<button class="ng" data-a="xemng" data-v="${esc(u.uid)}" data-n="${esc(u.ten)}">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow"><span>${esc(u.ten)}</span>${u.gz ? `<small>Tên khác: ${esc(u.gz)}</small>` : ''}</span></button>`).join('')}</div>`);
    if (n && !tag) datKhoa(`=${n}`, n); dlg(esc(n || 'Chưa rõ tên'), `<p>${!n ? 'Tin này không kèm tên hay tài khoản người gửi nên app không biết ai đã gửi.' : `${tag ? `${S.c.wx ? 'WeChat' : 'Zalo'} chỉ gửi tên này dưới dạng chữ` : 'Tin này chỉ có tên người gửi'}, không kèm tài khoản. Trong nhóm hiện không có ai mang đúng tên đó: có thể người này đã đổi tên hoặc đã rời nhóm.`}</p>${n && !tag ? `<div class="row wrap"><button class="b p" data-a="hstim" data-v="=${esc(n)}">Xem các tin của ${esc(n)}</button></div>` : ''}`);
  },
  /** Danh thiếp trong khung chat: "số tin" rồi việc cần làm (xem, nhan, ban) */
  thiep: async x => {
    const [r, viec] = x.split(' '), m = tinCo(r), a = S.c.acc; if (!m) return; /* danh thiếp cũ chép từ Telegram chỉ còn cái tên: tìm người mang tên đó thay vì báo không được */ if (m.text && !m.x.uid && !(m.x.phone && acc(a).kind === 'zalo')) { toast('Danh thiếp cũ này chỉ còn cái tên, app tìm người tên đó trong hộp thư.'); return HT.tim(m.text, true); } if (viec === 'nhan') { const { conv } = await api('ban/the', { r: m.r, mo: true }); return moTin(conv); }
    const u = await api('ban/the', { r: m.r }), ten = m.text || u.ten || ''; if (viec === 'ban' && !u.ban && !u.daGui && !u.moi) return H.lenh('bangui', `${a} ${u.uid}`, { dataset: { n: ten } }); return xemNguoi(a, u.uid, { ten, anh: m.dth?.anh || u.anh || '', sdt: so0(m.x.phone) });
  },
  hsgchu: () => suaGhi({ ...P.d.gc, ten: tenP() }, tai),
  hslai: () => moLai(), hstai: () => (P ? tai() : D.close()), hshet: () => { P.het = true; ve(); },
  hsanh: (x, e) => { const p = P; return xemDD(x === 'bia' ? biaP() : anhP(), { ten: tenP(), nhan: x === 'bia' ? 'Ảnh bìa' : 'Ảnh đại diện', e: e?.closest?.('button'), con: () => P === p, dong: moLai }); },
  hsnhan: async () => { const c = await conv1(); D.close(); moTin(c); }, hsgoi: async () => { const ten = tenP(), anh = P.z?.anh || P.d?.anh, c = await conv1(); D.close(); return H.lenh('goidien', c, { dataset: { n: ten, anh: anh || '' } }); },
  hstag: x => { D.close(); H.lenh('tvtag', x); }, hstim: x => { if (x === P?.uid) datKhoa(x, tenP()); D.close(); H.lenh('timcua', x); }, hskho: x => { D.close(); if (x === S.conv) return H.lenh('xemkho', 'anh'); moTin(x); },
  hsten: () => { const t = tenP(); dlg('Đổi tên gợi nhớ', `<form class="gap8" data-f="hsten"><label class="f">Tên<input name="ten" maxlength="60" required autocomplete="off" value="${esc(t)}"></label><p class="sm dim">Chỉ mình thấy tên này. Trên điện thoại cũng đổi theo.</p>${DONG_TEN}${loi}<div class="row wrap"><button class="b p">Lưu</button><button type="button" class="b" data-a="hslai">Thôi</button></div></form>`); $('input', D).select(); hoiTen(P.acc, P.uid, async () => { napCot(); await tai(); }); },
  hsso: () => bangSo(),
  hssobo: async x => { const p = P, g = p?.d?.giu?.find(g => g.so === x); if (!g) return; await ghiSo(p, { so: x, bo: true }); toast(`Đã xoá số ${x}.`, async () => { await ghiSo(p, { so: x, nguon: g.nguon, ts: g.ts, het: g.het }); toast(`Đã đưa số ${x} trở lại.`); }); },
  hsnhom: async () => H.lenh('htvaonhom', await conv1()), hsbao: async () => H.lenh('htbao', await conv1()),
  hsthe: () => { const { acc: a, uid } = P, t = tenP(); return chiaThe({ a, uid, ten: t, so: zaloSo(), gui: async (id, ten, kem, chu) => { const r = await day({ the: uid, theSo: kem, ten, hien: { the: uid, theTen: t } }, id); if (r && chu) await day({ text: chu, ten }, id); return r; } }); },
  hshoi: x => { const t = esc(tenP()); return x === 'chan' ? hoi(`Chặn ${t}?`, 'Người này không nhắn tin và gọi cho mình trên Zalo được nữa. Bỏ chặn ở ngay bảng này, hoặc trong Danh bạ, mục Danh sách chặn.', 'hslam', 'chan', 'Chặn') : hoi(`Huỷ kết bạn với ${t}?`, 'Tin cũ vẫn còn. Muốn kết bạn lại thì phải gửi lời mời.', 'hslam', 'huy', 'Huỷ kết bạn'); },
  hslam: async x => { await api('ban', { acc: P.acc, uid: P.uid, viec: x }); daDoi(P.acc, P.uid, x); quenLai(P.acc, P.uid); toast({ chan: 'Đã chặn.', bochan: 'Đã bỏ chặn.', huy: 'Đã huỷ kết bạn.' }[x]); TS.clear(); napCot(); return moLai(); },
};
export const formHS = async (k, d) => { if (k === 'hsso') { if (await ghiSo(P, { so: d.so })) moLai(); toast('Đã lưu số.'); return true; } if (k !== 'hsten') return false; await api('nguoi/ten', { acc: P.acc, uid: P.uid, ten: d.ten }); toast('Đã đổi tên gợi nhớ.'); napCot(); await tai(); return true; };
/** Kết bạn xong thì quan hệ đã đổi, lần tìm sau phải hỏi lại */
export const quenTim = () => TS.clear();
