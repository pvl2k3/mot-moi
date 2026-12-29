/* Khoá app khi để yên. Máy chủ mới là chỗ khoá thật (lib/khoa-man.mjs): đang khoá thì mọi lời hỏi tin, ảnh, tệp đều bị từ chối. Trang lo che màn hình, đếm giờ và ô nhập mã.
   Cuộc gọi tới vẫn nghe được: bảng cuộc gọi nằm luôn trong màn khoá (xem datCho ở goi.js). */
import { $, D, H, ST, anToast, api, dlg, esc, ic, lam, toast } from './chung.js';

const PHUT = 6e4, NHO = 'mm.dung', LUU = 'mm.khoaman', NO = 'mm.nokhoa', K = document.createElement('dialog'); K.id = 'khoam'; K.setAttribute('aria-labelledby', 'khoamh'); document.body.append(K);
let khoa = false, T = null, dung = Date.now(), ghiLuc = 0, songLuc = 0, coDung = false, bangMk = false, moLuc = -1e9, luot = 0, henNo = 0, chacRa = false, daRa = false; const BAN = [], MO = [], DO = [];
/** Đang gọi, đang gửi tệp, đang ghi âm thì để yên cũng chưa khoá: khoá lúc đó là đứt việc đang chạy */
export const chuaKhoa = f => BAN.push(f);
export const khiMo = f => MO.push(f);
/** f trả về số tin, thư, tệp chỉ có trong trang này. Đăng xuất ở màn khoá là mất nên phải hỏi trước, như nút Đăng xuất ở Cài đặt. */
export const matNeuRa = f => DO.push(f);
/* Đã hỏi ở màn khoá rồi thì trình duyệt đừng hỏi thêm lúc rời trang, riêng app máy tính không hiện câu hỏi mà lặng lẽ không tải lại. Chỗ nghe này phải đăng ký trước các chỗ khác nên nằm ở đầu tệp, đừng dời xuống. */
addEventListener('beforeunload', e => { if (daRa) e.stopImmediatePropagation(); });
export const dangKhoa = () => khoa;
const ban = () => BAN.some(f => f()) || [...document.querySelectorAll('audio,video')].some(m => !m.paused), daLuu = () => { try { return JSON.parse(localStorage[LUU] || 'null'); } catch { return null; } };
/** Đổi mức giờ ở cửa sổ kia thì cửa sổ này cũng theo, nên hỏi bản cất chung trước */
const phut = () => (ST ? (daLuu()?.phut ?? ST.man?.phut) || 0 : 0);
/** Mở app ở hai cửa sổ thì bấm bên này, bên kia cũng tính là đang dùng */
const lan = () => Math.max(dung, Number(localStorage[NHO]) || 0);
/** Đồng hồ máy bị chỉnh lùi thì các mốc cũ nằm ở tương lai, để nguyên là đang dùng cũng không được tính */
const chinhGio = () => { const n = Date.now(); if (dung > n) dung = n; if (ghiLuc > n) ghiLuc = 0; if (songLuc > n) songLuc = 0; if (Number(localStorage[NHO]) > n) localStorage[NHO] = n; };
const hetGio = () => !!phut() && Date.now() - lan() >= phut() * PHUT;
const conDung = () => { chinhGio(); const n = Date.now(); if (n - ghiLuc < 1000) return; if (hetGio() && !ban()) return khoaNgay(); dung = ghiLuc = n; coDung = true; if (phut()) localStorage[NHO] = n; };
const cham = () => { if (!khoa) conDung(); };
/** Không nghe 'scroll': tin mới tới là khung chat tự cuộn, tính cả lúc đó thì nhóm đang rôm rả app không bao giờ khoá */
const PHIM = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'], nghe = w => { for (const k of PHIM) w.addEventListener(k, cham, { passive: true, capture: true }); };
nghe(window); const DA = new WeakSet();
/** Thư và trình xem PDF nằm trong khung riêng, bấm hay cuộn trong đó thì trang không thấy, nên phải nghe thêm ở từng khung */
const ngheKhung = () => { for (const f of document.querySelectorAll('iframe')) try { const w = f.contentWindow, d = f.contentDocument; if (d && !DA.has(d)) { DA.add(d); nghe(w); } } catch { /* khung khác nguồn thì thôi */ } };
const xet = () => {
  if (khoa || !ST || !phut()) return; chinhGio(); ngheKhung(); if (ban()) { localStorage[NHO] = dung = Date.now(); coDung = true; } if (hetGio()) return khoaNgay();
  if (coDung && Date.now() - songLuc > 50_000) { coDung = false; songLuc = Date.now(); api('khoaman/song', {}).then(r => { if (r.khoa) hien(); }).catch(() => {}); }
};
setInterval(xet, 5000);
/* Máy vừa mở lại sau khi ngủ, hay vừa quay lại trang: xét ngay, đừng đợi nhịp sau. Đang khoá mà cửa sổ kia đã mở rồi thì mở theo. */
const quayLai = () => { if (document.hidden) return; if (!khoa) return xet(); if (localStorage[NO]) return baoKhoa(); const l = luot; api('khoaman').then(t => { if (!khoa || l !== luot) return; if (!t.khoa) return mo(); if (T?.ma !== t.ma) { T = t; ve(); } }).catch(() => {}); };
document.addEventListener('visibilitychange', quayLai); addEventListener('focus', quayLai); addEventListener('pageshow', quayLai);

/* ---------- màn khoá ---------- */
const ve = () => {
  chacRa = false; const ma = T?.ma && !bangMk, g = $('#goiv', K); if (g) document.body.append(g); // vẽ lại ruột màn khoá thì đừng xoá mất bảng cuộc gọi
  K.innerHTML = `<form class="gap8"><span class="khoahinh" aria-hidden="true">${ic('khoa')}</span><h1 id="khoamh">Một mối đang khoá</h1><label class="f">${ma ? 'Mã 4 số' : 'Mật khẩu của app'}${ma ? '<input name="ma" class="ma4" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off">' : '<input name="mk" type="password" required autocomplete="current-password">'}</label><p class="warn" role="alert" hidden></p><button class="b p">Mở khoá</button><div class="row wrap khoaphu">${T?.ma ? `<button type="button" class="b q" data-k="doi">${ma ? 'Dùng mật khẩu' : 'Dùng mã 4 số'}</button>` : ''}<button type="button" class="b q" data-k="ra">Đăng xuất</button></div></form>`;
  dispatchEvent(new Event('khoaman')); $('input', K).focus();
};
const hien = () => {
  if (khoa) return; khoa = true; luot++; bangMk = false; T = ST?.man || T; anToast(); $('#menu:popover-open')?.hidePopover(); for (const m of document.querySelectorAll('audio,video')) m.pause(); if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  document.documentElement.classList.add('khoa'); document.title = 'Một mối'; ve(); if (!K.open) K.showModal(); $('input', K).focus(); dispatchEvent(new Event('khoaman')); const l = luot; api('khoaman').then(t => { if (khoa && !t.khoa && l === luot && !localStorage[NO]) return mo(); /* câu từ chối về trễ, lúc đó đã mở khoá rồi: đừng bắt gõ mã lần nữa */ if (khoa && t.ma !== T?.ma) { T = t; ve(); } else T = t; }).catch(() => {});
};
const dong = () => { delete localStorage[NO]; if (!khoa) return false; khoa = false; luot++; moLuc = performance.now(); dung = songLuc = Date.now(); ghiLuc = 0; localStorage[NHO] = dung; if ($('#goiv', K)) document.body.append($('#goiv', K)); document.documentElement.classList.remove('khoa'); K.close(); K.innerHTML = ''; dispatchEvent(new Event('khoaman')); return true; }, mo = () => { if (dong()) for (const f of MO) f(); };
/** Máy này vừa bị đăng xuất trong lúc khoá: cất màn khoá để hiện ô đăng nhập */
export const boKhoa = () => { dong(); };
/** Báo máy chủ khoá. Mất mạng hay app đang khởi động lại thì giữ màn khoá và báo lại tới khi được, không thì có mạng lại máy chủ bảo chưa khoá và màn khoá tự mở. */
const baoKhoa = async () => { clearTimeout(henNo); try { await api('khoaman/khoa', {}); luot++; delete localStorage[NO]; } catch { if (khoa && localStorage[NO]) henNo = setTimeout(baoKhoa, 3000); } };
export const khoaNgay = () => { if (khoa) return; localStorage[NO] = 1; hien(); baoKhoa(); };
/** Mở trang lên mà lần khoá trước chưa báo được máy chủ: báo xong mới cho vào */
export const noKhoa = () => !!localStorage[NO];
export const traNo = async () => { await api('khoaman/khoa', {}); delete localStorage[NO]; };
addEventListener('storage', e => { if (e.key === NO && e.newValue && ST) { hien(); baoKhoa(); } });
/** Máy chủ báo máy này vừa khoá hay vừa mở ở cửa sổ khác */
export const nhanKhoa = d => (d.khoa ? hien() : mo());
/** Mở trang lên mà máy này đang khoá sẵn */
export const khoaSan = t => { T = t; hien(); baoKhoa(); };
H.biKhoa = hien;
const gui = async f => {
  const w = $('.warn', f), b = $('.b.p', f), o = $('input', f); if (b.disabled) return; b.disabled = true; w.hidden = true; chacRa = false;
  try { const t = await api('khoaman/mo', { [o.name]: o.value }); if (ST) ST.man = { ...ST.man, ...t }; T = t; mo(); } catch (e) { if (!khoa) return; const t = await api('khoaman').catch(() => T); if (t.ma !== T?.ma) { T = t; ve(); } const w1 = $('.warn', K); w1.textContent = e.message; w1.hidden = false; const o1 = $('input', K); o1.value = ''; o1.focus(); } finally { b.disabled = false; }
};
K.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); gui(e.target); });
K.addEventListener('input', e => { if (e.target.name === 'ma' && /^\d{4}$/.test(e.target.value)) gui(e.target.form); });
K.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k === 'doi') { bangMk = !bangMk; ve(); } if (k === 'ra') lam(async () => {
  const n = DO.reduce((s, f) => s + f(), 0), w = $('.warn', K); if (n && !chacRa) { chacRa = true; w.textContent = `Còn ${n} tin, thư hay tệp đang dở chỉ có ở trang này, đăng xuất là mất. Vẫn muốn thì bấm Đăng xuất lần nữa.`; w.hidden = false; return; }
  await api('ra', {}); daRa = true; location.reload();
})(); });
K.addEventListener('cancel', e => e.preventDefault()); K.addEventListener('close', () => { if (!khoa) return; K.showModal(); $('input', K)?.focus(); const g = $('#goiv', K); if (g?.matches(':popover-open')) { g.hidePopover(); g.showPopover(); } /* đang có cuộc gọi thì bảng gọi phải nằm trên màn khoá */ });
/* Đang khoá thì phím tắt của app, kéo thả, dán không được lọt xuống trang bên dưới */
addEventListener('keydown', e => { if (!khoa) { if (e.key === 'Enter' && performance.now() - moLuc < 800) { e.preventDefault(); e.stopImmediatePropagation(); } /* gõ đủ 4 số là mở, bấm thêm Enter theo thói quen thì đừng gửi tin đang soạn */ return; } e.stopImmediatePropagation(); if (!K.contains(e.target)) e.preventDefault(); }, true);
for (const k of ['paste', 'dragover', 'drop', 'contextmenu']) K.addEventListener(k, e => { e.stopPropagation(); if (k !== 'paste') e.preventDefault(); });

/* ---------- Cài đặt ---------- */
const MUC = [[0, 'Không khoá'], [5, '5 phút'], [15, '15 phút'], [30, '30 phút'], [60, '1 giờ']];
export const mucKhoa = () => { const m = ST.man; return `<section><h2>Khoá app trên máy này</h2><div class="opt"><label for="khoaphut">Tự khoá khi để yên<small>Không ai bấm gì thì app tự khoá, mở lại bằng mã 4 số hoặc mật khẩu. Đang gọi, đang nghe, đang gửi tệp thì chưa khoá.</small></label><select id="khoaphut" data-c="khoaphut">${MUC.map(([v, t]) => `<option value="${v}"${v === m.phut ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
  <div class="opt tk"><span>Mã 4 số để mở nhanh<small>${m.co ? 'Đã đặt, dùng chung cho mọi máy. Sai 5 lần thì phải nhập mật khẩu.' : 'Chưa đặt thì mỗi lần mở phải gõ mật khẩu của app.'}</small></span><span class="row"><button class="b" data-a="khoama">${m.co ? 'Đổi mã' : 'Đặt mã'}</button>${m.co ? '<button class="b" data-a="khoamabo">Bỏ mã</button>' : ''}</span></div>
  ${m.phut ? `<div class="opt"><span>Đang khoá vẫn hiện nội dung thông báo<small>Tắt thì thông báo chỉ ghi Có tin mới. Cuộc gọi vẫn báo tên người gọi.</small></span><input type="checkbox" role="switch" class="sw" id="khoahien" data-c="khoahien"${m.hien ? ' checked' : ''} aria-label="Đang khoá vẫn hiện nội dung thông báo"></div>` : ''}
  <div class="opt"><span>Khoá ngay<small>Đi khỏi bàn thì bấm, không cần đợi tới giờ.</small></span><button class="b" data-a="khoangay">${ic('khoa')}Khoá</button></div></section>`; };
let veCD = () => {}; export const khoaVe = f => { veCD = f; };
const dat = async b => { ST.man = await api('khoaman', b); localStorage[LUU] = JSON.stringify({ phut: ST.man.phut, hien: ST.man.hien }); conDung(); await veCD(); };
/** Đăng xuất rồi vào lại thì máy chủ coi là máy mới. Trình duyệt này đã đặt tự khoá từ trước thì đặt lại y như cũ. */
export const datLai = () => { const c = daLuu(); if (c?.phut && ST.man && !ST.man.phut) dat(c).catch(() => {}); };
export const CKM = { khoaphut: async e => { const p = Number(e.value); await dat({ phut: p }); toast(p ? `Để yên ${MUC.find(x => x[0] === p)[1]} thì máy này tự khoá.${ST.man.co ? '' : ' Đặt thêm mã 4 số thì mở cho nhanh.'}` : 'Máy này không tự khoá nữa.'); }, khoahien: e => dat({ hien: e.checked }) };
export const AKM = {
  khoangay: () => { if (BAN.some(f => f())) throw new Error('Đang gọi, đang ghi âm hoặc đang gửi tệp. Xong rồi hãy khoá.'); if (D.open) D.close(); khoaNgay(); },
  khoama: () => { dlg(ST.man.co ? 'Đổi mã mở khoá' : 'Đặt mã mở khoá', '<form class="gap8" data-f="khoama"><p>Mã này chỉ dùng để mở khi app đang khoá, dùng chung cho mọi máy. Đăng nhập vẫn cần mật khẩu.</p><label class="f">Mã 4 số<input name="ma" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" class="ma4"></label><label class="f">Gõ lại mã<input name="ma2" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" class="ma4"></label><label class="f">Mật khẩu của app<input name="mk" type="password" required autocomplete="current-password"></label><p class="warn" role="alert" hidden></p><button class="b p">Lưu mã</button></form>'); $('input', D).focus(); },
  khoamabo: async () => { ST.man = await api('khoaman/ma', { ma: '' }); await veCD(); toast('Đã bỏ mã. Từ giờ mở khoá bằng mật khẩu của app.'); },
};
export const formKhoa = async (k, d) => { if (k !== 'khoama') return false; if (d.ma !== d.ma2) throw new Error('Hai lần gõ mã chưa giống nhau'); ST.man = await api('khoaman/ma', { ma: d.ma, mk: d.mk }); D.close(); await veCD(); toast('Đã đặt mã mở khoá.'); return true; };
