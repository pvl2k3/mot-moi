/* Người bên kia đang hoạt động hay truy cập lúc nào: chấm xanh trên ảnh đại diện và dòng chữ dưới tên, như Zalo. Chỉ hỏi trong lúc trang đang hiện, và chỉ hỏi những cuộc đang nhìn thấy. */
import { $, S, api, cho } from './chung.js';

const TC = new Map(), VUA = 3e5;
export const vuaMoi = t => !!t && Date.now() - t < VUA;
export const chuTruy = t => (!t ? '' : vuaMoi(t) ? 'Vừa mới truy cập' : `Truy cập ${cho(t)} trước`);
/** Chấm xanh trên ảnh trong danh sách. Người lạ và người tắt trạng thái thì không có gì để hiện. */
export const chamHD = id => (vuaMoi(TC.get(id)) ? '<i class="hd" role="img" aria-label="Vừa mới truy cập"></i>' : '');
export const truyCua = c => { const t = c.type === 0 ? TC.get(c.id) : 0; return t ? `<span class="tcap${vuaMoi(t) ? ' on' : ''}"><span class="tct">${chuTruy(t).replace(/^Truy cập |mới (?=truy cập)| trước$/g, x => `<span class="tcg${x === ' trước' ? '2' : ''}">${x}</span>`)}</span></span>` : ''; };

/** Chỉ sửa đúng chỗ chấm và dòng chữ, không vẽ lại danh sách */
const veTC = () => {
  for (const e of document.querySelectorAll('#rows .avw')) { const h = chamHD(e.dataset.tc), co = e.querySelector('.hd'); if (!!h === !!co) continue; if (h) e.insertAdjacentHTML('beforeend', h); else co.remove(); }
  const h = $('#tcap'); if (h && S.c) { const m = truyCua(S.c); if (h.innerHTML !== m) h.innerHTML = m; } const o = $('#onl'); if (o && S.c?.type === 0) o.textContent = chuTruy(TC.get(S.conv));
};
export const nhanTC = d => { for (const id in d) if (d[id]) TC.set(id, d[id]); else TC.delete(id); veTC(); };
export const xoaTC = () => TC.clear();

const thay = () => { const L = $('#list'); if (!L?.clientHeight) return []; const { top, bottom } = L.getBoundingClientRect(), o = []; for (const e of L.querySelectorAll('#rows .avw[data-tc]')) { const r = e.getBoundingClientRect(); if (r.top > bottom) break; if (r.bottom > top) o.push(e.dataset.tc); } return o.slice(0, 14); };
let hen = 0; const hoi = async () => { if (document.hidden || !$('#inbox')) return; const mo = S.c?.type === 0 && S.c.id === S.conv ? S.conv : undefined, ds = thay(); if (mo || ds.length) nhanTC(await api('truycap', { mo, ds })); };
/** Gọi khi mở cuộc khác, đổi danh sách hay cuộn. Đợi yên tay rồi mới hỏi, để lướt nhanh thì không hỏi thừa. */
export const hoiTC = () => { clearTimeout(hen); hen = setTimeout(() => hoi().catch(() => {}), 500); };
setInterval(() => { veTC(); hoiTC(); }, 45_000);
