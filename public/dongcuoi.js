/* Dòng xem trước của một cuộc trong danh sách: ảnh, tệp, tin thoại, cuộc gọi có hình nhỏ đứng trước như Zalo, cuộc gọi nhỡ thì chữ đỏ. */
import { bieuH, esc, ic } from './chung.js';

const LOAI = { Ảnh: ['anh', 'Hình ảnh'], Tệp: ['file', 'Tệp'], Video: ['phat', 'Video'], 'Tin thoại': ['mic', 'Tin thoại'], 'Nhãn dán': ['dan', 'Nhãn dán'], 'Vị trí': ['vitri', 'Vị trí'], 'Bình chọn': ['danhso', 'Bình chọn'], 'Nhắc hẹn': ['gio', 'Nhắc hẹn'], 'Danh thiếp': ['nguoi', 'Danh thiếp'] };
const RE = new RegExp(`^\\[(${Object.keys(LOAI).join('|')})\\](?: ([\\s\\S]+))?$`), GOI = /^Cuộc gọi(?: video)? (nhỡ|đi, không ai nghe|(?:đi|đến), \d+ (?:giây|phút(?: \d+ giây)?))$/;
/** s: chữ tóm tắt máy chủ cất sẵn (mot trong norm.mjs). Chữ của người ta gõ thì để nguyên. */
export const dongCuoi = (s, conv) => {
  const c = String(s || '').normalize('NFC'), m = RE.exec(c); if (m) { const [i, t] = LOAI[m[1]]; return `<span class="lci" role="img" aria-label="${t}">${ic(i)}</span>${m[2] ? bieuH(m[2], conv) : t}`; }
  const g = GOI.exec(c); return g ? `<span class="${g[1] === 'nhỡ' ? 'cglo' : ''}"><span class="lci" aria-hidden="true">${ic('goi')}</span>${esc(c)}</span>` : bieuH(s, conv);
};
