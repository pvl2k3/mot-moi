/* Bỏ tên gợi nhớ, quay về tên người đó tự đặt trên Zalo. Dòng này nằm trong cả ba bảng Đổi tên gợi nhớ: cột thông tin, danh bạ, bảng thông tin một người. */
import { $, D, acc, api, esc, toast } from './chung.js';

let SAU = null, seq = 0;
export const DONG_TEN = '<p class="sm tenz" id="tenz" hidden></p>';
/** Bảng vừa mở thì hỏi máy chủ người này có tên gợi nhớ không, có mới hiện dòng bỏ. sau(tên thật): việc cần làm khi đã bỏ xong. */
export const hoiTen = async (a, uid, sau) => {
  const s = ++seq, e = $('#tenz', D); SAU = sau; if (!e || acc(a)?.kind !== 'zalo') return; const r = await api(`nguoi/tenthat?acc=${encodeURIComponent(a)}&uid=${encodeURIComponent(uid)}`).catch(() => null); if (s !== seq || !r?.co || !e.isConnected) return;
  e.innerHTML = `<span>${r.that ? `Tên người này tự đặt trên Zalo là <b>${esc(r.that)}</b>.` : 'Người này đang có tên gợi nhớ.'}</span> <button type="button" class="lk" data-a="botengn" data-v="${esc(`${a} ${uid}`)}">Bỏ tên gợi nhớ</button>`; e.hidden = false;
};
export const ATEN = { botengn: async (x, e) => { const [a, uid] = x.split(' '), f = SAU; e.disabled = true; try { const r = await api('nguoi/boten', { acc: a, uid }); await f?.(r.ten); toast(`Đã bỏ tên gợi nhớ, hiện lại tên ${r.ten}.${r.tam ? ' Người này đổi tên sau này thì app chưa tự đổi theo.' : ''}`); } finally { e.disabled = false; } } };
