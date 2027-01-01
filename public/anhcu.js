/* Đổi ảnh đại diện của mình: chọn ảnh mới, hoặc dùng lại ảnh từng đặt trên Zalo. Bấm vào ảnh mới chỉ là chọn, phải bấm Dùng ảnh này thì mới đổi, vì đổi là mọi người thấy ngay. */
import { $, D, acc, api, dlg, esc, ic, toast } from './chung.js';
import { catAnh } from './catanh.js';

let C = null, seq = 0;
const ve = () => {
  const e = $('#anhcu', D); if (!e || !C) return; const n = C.ds.length;
  e.innerHTML = C.loi ? `<p class="sm dim">Chưa lấy được các ảnh đã dùng: ${esc(C.loi)}</p>` : C.chua ? '' : !C.xong && !n ? '<p class="sm dim">Đang lấy các ảnh đã dùng<span class="dots"></span></p>' : `<h3>Ảnh đã dùng trên Zalo</h3>${n ? `<div class="acl" role="group" aria-label="Ảnh đã dùng">${C.ds.map((x, i) => `<button type="button" data-a="acchon" data-v="${esc(x.id)}" aria-pressed="${C.chon === x.id}" aria-label="Ảnh ${i + 1}"><img src="${esc(x.hinh)}" alt=""></button>`).join('')}</div>${C.con ? '<button type="button" class="b w" data-a="acthem">Xem ảnh cũ hơn</button>' : ''}` : '<p class="sm dim">Chưa có ảnh nào.</p>'}`;
  const k = $('#anhcun', D); k.hidden = !C.chon;
};
const lay = async t => { const s = ++seq, c = C; try { const r = await api(`hoso/anhcu?acc=${c.acc}&trang=${t}`); if (s !== seq || C !== c) return; const co = new Set(c.ds.map(x => x.id)); Object.assign(c, { trang: t, ds: [...c.ds, ...r.ds.filter(x => !co.has(x.id))], con: r.con, chua: r.chua, xong: true, loi: '' }); } catch (x) { if (C === c) Object.assign(c, { loi: x.message, xong: true }); } if (C === c) ve(); };
/** sau: đổi xong thì làm gì tiếp, như tải lại hồ sơ */
export const moAnhCu = async (a, sau) => {
  C = { acc: a, sau, ds: [], con: false, trang: 1, chon: '', xong: false, loi: '' };
  dlg('Ảnh đại diện', `<div class="row wrap"><button class="b p" data-a="acmoi">${ic('anh')}Chọn ảnh mới từ máy</button></div><section id="anhcu" class="gap8"></section><div class="row wrap" id="anhcun" hidden><button class="b p" data-a="acdung">Dùng ảnh này</button><button class="b" data-a="acxoa">Xoá khỏi Zalo</button></div><p class="sm dim">Đổi xong thì bạn bè trên Zalo của ${esc(acc(a).name)} thấy ảnh mới ngay.</p>`, 'acd'); ve(); await lay(1);
};
const doi = async f => { const L = [...D.querySelectorAll('#anhcun .b')]; for (const b of L) b.disabled = true; try { await f(); } finally { for (const b of L) b.disabled = false; } };
export const AAC = {
  acmoi: () => { const { acc: a, sau } = C; return catAnh('Ảnh đại diện', async t => { await api('hoso/anh', { acc: a, tep: t.id }); if (D.open) D.close(); toast('Đã đổi ảnh đại diện.'); await sau?.(); }); },
  acchon: x => { C.chon = C.chon === x ? '' : x; for (const b of D.querySelectorAll('[data-a=acchon]')) b.setAttribute('aria-pressed', String(b.dataset.v === C.chon)); $('#anhcun', D).hidden = !C.chon; }, acthem: (x, e) => { e.disabled = true; return lay(C.trang + 1); },
  acdung: () => doi(async () => { const c = C; await api('hoso/anhcu', { acc: c.acc, id: c.chon }); D.close(); toast('Đã đổi lại ảnh đại diện cũ.'); await c.sau?.(); }),
  acxoa: () => doi(async () => { const c = C, id = c.chon; if (c.hoi !== id) { c.hoi = id; return toast('Ảnh này sẽ mất khỏi danh sách ảnh đã dùng trên Zalo, không lấy lại được. Bấm Xoá khỏi Zalo lần nữa để xoá.', null, 7000); } await api('hoso/anhcu', { acc: c.acc, id, xoa: true }); c.ds = c.ds.filter(x => x.id !== id); c.chon = ''; if (C === c) ve(); toast('Đã xoá ảnh cũ.'); }),
};
