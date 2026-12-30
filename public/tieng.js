/* Các tiếng app dịch được và cách đoán một đoạn chữ là tiếng gì. Máy chủ và trang dùng chung một bản. */
import { doiMa } from './bieu.js';

export const TIENG = { vi: 'Tiếng Việt', en: 'Tiếng Anh', zh: 'Tiếng Trung', ja: 'Tiếng Nhật', ko: 'Tiếng Hàn' };
const DAU = /[àáâãèéêìíòóôõùúýăđơưắằẳẵặấầẩẫậếềểễệốồổỗộớờởỡợứừửữựạảẹẻẽịỉĩọỏụủũỳỵỷỹ]/i, HOA = /^\p{Lu}/u, tapChu = s => new Set(s.split(' '));
/** Tiếng Việt viết không dấu, và những chữ tiếng Anh không thể là tiếng Việt không dấu */
const QUEN = tapChu('anh em chi khong ko duoc dc cho nha nhe roi gui bao gia cong trinh hang ngay mai nay la va voi cai do co toi minh ben lam xem giup vay thi may bang sao a ạ ok oki da vang');
const ANH = tapChu('the is are was were been be it i you your yours we our they their this that these those what when where who how why which of for from with and but not yes if please pls plz kindly thanks thank thx hello hi dear regards could will would shall should can must have has had need want send sent receive received check checked confirm confirmed order price quotation quote drawing drawings delivery deliver meeting meet tomorrow today yesterday morning afternoon week month already before after about my me us he she her his mr mrs ms sir madam noted sorry good great ok okay let at on by as so up out get got see');
/** Tên tiếng viết giữa câu: tiếng Trung, tiếng Việt */
export const tenTieng = k => `t${TIENG[k].slice(1)}`;
/** Đoán tiếng của một đoạn. Rỗng là không có gì để dịch: toàn số, hình, liên kết, hay chỉ là mã hàng (DN200, FCU-3). */
export const tiengGi = s => {
  s = String(s).replace(/https?:\/\/\S+/g, '').normalize('NFC'); if (!/\p{L}/u.test(s)) return ''; const chu = s.match(/\p{L}+/gu) || [], dau = chu.filter(x => DAU.test(x)), viet = dau.filter(x => !HOA.test(x)).length; // chữ có dấu mà viết hoa thì có khi là tên người: Ms. Hương, André
  // Tin tiếng Việt có chen vài chữ Hán, chữ Nhật (tên hàng, tên người) thì vẫn là tiếng Việt
  const la = [['ja', /[\u3040-\u30ff]/g], ['ko', /[\uac00-\ud7af]/g], ['zh', /[\u4e00-\u9fff]/g]].map(([k, r]) => [k, (s.match(r) || []).length]).find(x => x[1]); if (la) return viet >= 2 && viet * 2 > la[1] ? 'vi' : la[0];
  const w = chu.map(x => x.toLowerCase()), anh = w.filter(x => ANH.has(x)).length, quen = w.filter(x => QUEN.has(x) && !DAU.test(x)).length; if (dau.length) return anh > viet + quen ? 'en' : 'vi';
  if (!/[a-z]/i.test(s)) return 'en'; if (!s.split(/\s+/).some(x => /^[^\p{L}\d]*\p{L}{2,}[^\p{L}\d]*$/u.test(x) && !/^[^\p{L}]*\p{Lu}{2,4}[^\p{L}]*$/u.test(x))) return ''; return quen / w.length >= .4 && (quen > anh || anh === quen && w.length === quen) ? 'vi' : 'en';
};
/** Như tiengGi, có tính các tiếng đã nhớ của cuộc: người Nhật hay nhắn toàn chữ Hán (了解, 確認中), đừng tưởng là tiếng Trung */
export const tiengO = (s, ho) => { const t = tiengGi(s); return t === 'zh' && ho?.includes('ja') && !ho.includes('zh') ? 'ja' : t; };
/** Chữ của một tin, đúng như đang hiện trên màn hình, để đem đi dịch */
export const chuDich = (m, conv = '') => (m.del ? '' : doiMa(m.kind === 'call' && m.chu ? `${m.text}\n${m.chu}` : m.text || m.chu || '', conv).trim());
/** Loại tin có chữ do người kia viết hoặc nói ra. Tên tệp, danh thiếp, dòng báo của hệ thống thì không tự dịch. */
export const TUDICH = new Set(['text', 'link', 'photo', 'video', 'voice']);
