/* Bên trong một nhãn, như chỗ quản lý thẻ của Zalo PC: xem nhãn đang có những cuộc nào, bỏ bớt, thêm cả loạt; và đổi thứ tự các nhãn. */
import { $, D, H, ST, acc, api, av, dauTk, dlg, esc, flat, ic, lam, napST, nut, so, toast } from './chung.js';
import { chonNguoi } from './chonnguoi.js';
import { chamThe, theCua } from './nhan.js';

/** X: nhãn đang mở { t: nhãn, ds: các cuộc, q: chữ tìm, hien: đang vẽ mấy dòng } */
let X = null, seq = 0; const LAN = 100;
const nhieu = () => ST.accs.filter(a => a.src).length > 1, laZ = c => acc(c.acc)?.kind === 'zalo';
const khop = () => { const q = flat(X.q).trim(); return q ? X.ds.filter(c => flat(c.ten).split(/\s+/).some((w, i, a) => a.slice(i).join(' ').startsWith(q))) : X.ds; };
const veDong = () => {
  const e = $('#nhds', D), l = khop(); if (!e) return; e.innerHTML = l.length ? `${l.slice(0, X.hien).map(c => `<li class="moi snd"><button type="button" class="ng" data-a="nhtoi" data-v="${esc(c.id)}">${av({ name: c.ten, anh: c.anh, type: c.type }, ' m')}<span class="grow">${esc(c.ten)}</span>${nhieu() ? dauTk(acc(c.acc)) : ''}</button>${nut('nhbora', 'x', `Bỏ ${c.ten} khỏi nhãn`, c.id)}</li>`).join('')}${l.length > X.hien ? `<li><button type="button" class="b w" data-a="nhthemd">Còn ${so(l.length - X.hien)} cuộc, bấm để hiện thêm</button></li>` : ''}` : `<li class="dim nhr">${X.q.trim() ? 'Không có cuộc nào khớp.' : 'Nhãn này chưa gắn cho cuộc trò chuyện nào.'}</li>`;
};
export const moNhan = async id => {
  const s = ++seq, t = theCua(Number(id)); if (!t) return H.lenh('qlthe'); const { ds } = await api(`the/cuoc?the=${t.id}`); if (s !== seq) return; X = { t, ds, q: '', hien: LAN };
  dlg(`<span class="nhtd">${chamThe(t)}${esc(t.ten)}</span>`, `${ds.length > 10 ? `<div class="find">${ic('tim')}<input id="nhq" type="search" autocomplete="off" aria-label="Tìm trong nhãn này" placeholder="Tìm trong ${so(ds.length)} cuộc"></div>` : ''}<ul class="lines scroll2" id="nhds"></ul><div class="row wrap"><button type="button" class="b p" data-a="nhthemc">${ic('cong')}Thêm cuộc trò chuyện</button><button type="button" class="b" data-a="qlthe">Quay lại</button></div>`, 'nhd1'); veDong();
};
document.addEventListener('input', e => { if (e.target.id === 'nhq' && X) { X.q = e.target.value; X.hien = LAN; veDong(); } });
const nhanBiet = r => (r.cho ? (ST.set.gui ? ' Zalo đang mất kết nối, nối lại là app đổi bên đó.' : ' App đang tắt gửi tin nên bên Zalo chưa đổi.') : ''), moiVe = async () => { await napST(); H.veLai(); };
const themVao = async () => {
  const { t, ds } = X, bo = new Set(ds.map(c => c.id)), L = (await api('the/cuoc')).ds.filter(c => !bo.has(c.id) && (!laZ(c) || !t.acc.length || t.acc.includes(c.acc))); if (!L.length) return toast('Mọi cuộc trò chuyện gắn được nhãn này đều đã có trong nhãn.');
  return chonNguoi({ t: `Thêm vào nhãn ${esc(t.ten)}`, tim: 'Tìm cuộc trò chuyện', loai: 'cuộc', nhieu: 500, ds: L.map(c => ({ uid: c.id, ten: c.ten, anh: c.anh, g: c.type === 1, the: c.the, phu: nhieu() ? acc(c.acc).name : '' })), duoi: L.some(c => laZ(c) && c.the?.length) ? '<p class="sm dim">Mỗi cuộc Zalo chỉ mang một nhãn. Cuộc nào đang mang nhãn khác thì chuyển sang nhãn này.</p>' : '',
    nut: n => (n > 1 ? `Thêm ${so(n)} cuộc` : 'Thêm'), xong: async M => { const r = await api('the/nhieu', { ids: [...M.keys()], the: t.id, on: true }); await moiVe(); await moNhan(t.id); toast(`Đã gắn nhãn ${t.ten} cho ${so(r.n)} cuộc.${nhanBiet(r)}`); } });
};
const boRa = async id => {
  const x = X, c = x.ds.find(c => c.id === id); if (!c) return; const r = await api('the/gan', { id, the: x.t.id, on: false }); x.ds = x.ds.filter(y => y !== c); if (X === x) veDong(); await moiVe();
  toast(`Đã bỏ ${c.ten} khỏi nhãn ${x.t.ten}.${nhanBiet(r)}`, lam(async () => { await api('the/gan', { id, the: x.t.id, on: true }); await moiVe(); if (X === x && $('#nhds', D)) await moNhan(x.t.id); }));
};

/* ---------- thứ tự ---------- */
/** sap: đang ở chế độ đổi thứ tự. cho: thứ tự vừa bấm mà máy chủ chưa ghi xong, bấm liền mấy cái thì gửi một lần. */
let sap = false, cho = null, hen = 0;
export const dangSap = () => sap, thoiSap = () => { sap = false; }, xepThe = () => (cho ? [...ST.the].sort((a, b) => cho.indexOf(a.id) - cho.indexOf(b.id)) : ST.the);
const ghi = async () => { clearTimeout(hen); hen = 0; const ids = cho; if (!ids) return; try { const r = await api('the/thutu', { ids }); if (cho === ids) { ST.the = r.ds; cho = null; H.veLai(); } } catch (e) { cho = null; veQL?.(); throw e; } };
let veQL = null; D.addEventListener('close', () => { sap = false; if (hen) lam(ghi)(); });
export const ANHDS = ve => { veQL = ve; return {
  nhmo: x => moNhan(x), nhtoi: x => { D.close(); H.lenh('mo', x); }, nhbora: x => boRa(x), nhthemc: () => themVao(), nhthemd: () => { X.hien += LAN * 3; veDong(); },
  nhxep: () => { sap = !sap; ve(); }, nhdoi: x => { const [id, d] = x.split(' ').map(Number), L = xepThe().map(t => t.id), i = L.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; cho = L; ve(); (D.querySelector(`[data-a=nhdoi][data-v="${id} ${d}"]:not(:disabled)`) || D.querySelector(`[data-a=nhdoi][data-v="${id} ${-d}"]`))?.focus(); clearTimeout(hen); hen = setTimeout(lam(ghi), 700); },
}; };
