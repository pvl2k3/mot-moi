/* Dịch một loạt đoạn chữ. Máy chủ dịch trước vì vừa nhanh vừa hiểu ngữ cảnh; bộ dịch có sẵn của trình duyệt chỉ để thay khi máy chủ không làm được. */
import { ST, api, toast } from './chung.js';
import { tiengGi } from './tieng.js';
export { TIENG, tiengGi } from './tieng.js';

/** Dịch sang tiếng nào: tiếng đang chọn trong Cài đặt, nếu chữ đã là tiếng đó thì sang tiếng Anh */
export const dich1 = () => ST.soi?.sang || 'vi';
export const sangGi = L => { const d = dich1(), c = L.map(tiengGi).filter(Boolean), n = c.filter(x => x === d).length; return c.length && n / c.length > .7 ? d === 'en' ? 'vi' : 'en' : d; };

const may = new Map(), nho = new Map(), het = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(ko, ms, new Error('quá lâu')))]);
/** Có chỗ khai là có bộ dịch mà hỏi tới thì không bao giờ trả lời (khung Electron của app PC). Đã treo một lần thì thôi hẳn. */
let treo = !('Translator' in self);
/** Bộ dịch của trình duyệt cho một cặp tiếng, null nếu không có */
const layMay = (tu, sang) => {
  if (treo) return null; const k = `${tu} ${sang}`; if (may.has(k)) return may.get(k);
  const p = (async () => {
    const o = { sourceLanguage: tu, targetLanguage: sang }, st = await het(self.Translator.availability(o), 1500).catch(e => { if (e.message === 'quá lâu') treo = true; return 'unavailable'; }); if (st === 'unavailable') return null;
    if (st !== 'available') toast('Lần đầu dịch, trình duyệt đang tải bộ dịch về máy.', null, 60_000);
    return het(self.Translator.create({ ...o, monitor: m => m.addEventListener('downloadprogress', e => { if (e.loaded < 1) toast(`Đang tải bộ dịch về máy: ${Math.round(e.loaded * 100)}%`, null, 60_000); else toast('Đã có bộ dịch trên máy.'); }) }), st === 'available' ? 6000 : 60_000);
  })().catch(() => null);
  may.set(k, p); p.then(m => { if (!m) may.delete(k); }); return p;
};
/** Dịch ngay trên trình duyệt. Đoạn nào không làm được là cả loạt trả null. */
export const dichMay = async (L, sang) => {
  const ra = []; try { for (const s of L) { const t = tiengGi(s); if (!t || t === sang) { ra.push(s); continue; } const m = await layMay(t, sang); if (!m) return null; const d = []; for (const x of s.split('\n')) d.push(x.trim() ? await het(m.translate(x), 8000) : x); ra.push(d.join('\n')); } } catch { return null; } return ra;
};
/** Dịch cả mảng, giữ thứ tự. conv để máy chủ biết cuộc trò chuyện này có cho gửi chữ đi dịch không. */
export const dich = async (L, { sang = sangGi(L), conv } = {}) => {
  const K = s => `${sang}\n${s}`, can = [...new Set(L)].filter(s => { if (nho.has(K(s))) return false; const t = tiengGi(s); if (t && t !== sang) return true; nho.set(K(s), s); return false; });
  if (can.length) { let d, loi = new Error('Máy chủ chưa có trợ lý và trình duyệt này không tự dịch được. Mở app bằng Chrome trên máy tính để dịch.'); if (ST.ai?.co) try { d = (await api('dich', { ds: can, sang, conv })).ds; } catch (e) { loi = e; } d ??= await dichMay(can, sang); if (!d) throw loi; can.forEach((s, i) => nho.set(K(s), d[i])); if (nho.size > 2000) for (const k of [...nho.keys()].slice(0, 500)) nho.delete(k); }
  return L.map(s => nho.get(K(s)) ?? s);
};
