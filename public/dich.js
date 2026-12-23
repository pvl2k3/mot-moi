/* Dịch: ưu tiên máy dịch có sẵn trong Chrome (miễn phí, chạy ngay trên máy, không gửi chữ đi đâu), không có thì nhờ trợ lý trên máy chủ. */
import { ST, api, toast } from './chung.js';

export const TIENG = { vi: 'Tiếng Việt', en: 'Tiếng Anh', zh: 'Tiếng Trung', ja: 'Tiếng Nhật', ko: 'Tiếng Hàn' };
/** Đoán tiếng của một đoạn. Rỗng là không có gì để dịch. */
export const tiengGi = s => {
  s = String(s).replace(/https?:\/\/\S+/g, ''); if (!/\p{L}/u.test(s)) return ''; if (/[\u3040-\u30ff]/.test(s)) return 'ja'; if (/[\uac00-\ud7af]/.test(s)) return 'ko'; if (/[\u4e00-\u9fff]/.test(s)) return 'zh';
  if (/[àáâãèéêìíòóôõùúýăđơưắằẳẵặấầẩẫậếềểễệốồổỗộớờởỡợứừửữựạảẹẻẽịỉĩọỏụủũỳỵỷỹ]/i.test(s.normalize('NFC'))) return 'vi'; const w = s.toLowerCase().match(/[a-zà-ÿ]+/g) || [], v = w.filter(x => /^(anh|em|chi|khong|ko|duoc|dc|cho|nha|nhe|roi|gui|bao|gia|cong|trinh|hang|ngay|mai|nay|la|va|voi|cai|nay|do|co|toi|minh|ben|lam|xem|giup|vay|thi|may|bang|sao|a|ạ|ok|oki|da|vang)$/.test(x)).length; return w.length && v / w.length >= .4 ? 'vi' : 'en';
};
/** Dịch sang tiếng nào: tiếng đang chọn trong Cài đặt, nếu chữ đã là tiếng đó thì sang tiếng Anh */
export const dich1 = () => ST.soi?.sang || 'vi';
export const sangGi = L => { const d = dich1(), c = L.map(tiengGi).filter(Boolean), n = c.filter(x => x === d).length; return c.length && n / c.length > .7 ? d === 'en' ? 'vi' : 'en' : d; };

const may = new Map(), nho = new Map();
/** Máy dịch trên trình duyệt cho một cặp tiếng, null nếu không có. Phải gọi ngay trong lúc bấm nút thì trình duyệt mới cho tải. */
const layMay = (tu, sang) => {
  if (!('Translator' in self)) return null; const k = `${tu} ${sang}`; if (may.has(k)) return may.get(k);
  const p = (async () => { const o = { sourceLanguage: tu, targetLanguage: sang }, st = await self.Translator.availability(o); if (st === 'unavailable') return null; if (st !== 'available') toast('Lần đầu dịch, trình duyệt đang tải bộ dịch về máy.', null, 60_000); return self.Translator.create({ ...o, monitor: m => m.addEventListener('downloadprogress', e => { if (e.loaded < 1) toast(`Đang tải bộ dịch về máy: ${Math.round(e.loaded * 100)}%`, null, 60_000); else toast('Đã có bộ dịch trên máy.'); }) }); })().catch(() => null);
  may.set(k, p); p.then(m => { if (!m) may.delete(k); }); return p;
};
/** Dịch cả mảng, giữ thứ tự. conv để máy chủ biết cuộc trò chuyện này có cho trợ lý đọc không. chiMay: chỉ dùng bộ dịch của trình duyệt, không nhờ trợ lý. */
export const dich = async (L, { sang = sangGi(L), conv, chiMay } = {}) => {
  const ra = L.map(s => nho.get(`${sang}\n${s}`)), can = new Map(); L.forEach((s, i) => { if (ra[i] !== undefined) return; const t = tiengGi(s); if (!t || t === sang) { ra[i] = s; return; } (can.get(t) || can.set(t, []).get(t)).push(i); });
  const con = []; for (const [t, I] of can) { const m = await layMay(t, sang); if (!m) { con.push(...I); continue; } try { for (const i of I) { const d = []; for (const doan of L[i].split('\n')) d.push(doan.trim() ? await m.translate(doan) : doan); ra[i] = d.join('\n'); } } catch { con.push(...I.filter(i => ra[i] === undefined)); } }
  if (con.length && chiMay) throw new Error('Trình duyệt chưa có bộ dịch cho tiếng này.');
  if (con.length) { con.sort((a, b) => a - b); const { ds } = await api('dich', { ds: con.map(i => L[i]), sang, conv }); con.forEach((i, k) => { ra[i] = ds[k]; }); }
  L.forEach((s, i) => nho.set(`${sang}\n${s}`, ra[i])); return ra;
};
