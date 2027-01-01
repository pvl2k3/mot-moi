/* Nhận ra link, địa chỉ mail và số điện thoại nằm trong chữ của một tin, để bấm vào được như trên Zalo. Chỉ là phép dò chữ, không đụng tới trang. */
const DAU = '(?<![\\p{L}\\p{N}_@.\\-/])', NHAN1 = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
/** Đuôi tên miền hay gặp. Không có phần sau dấu / thì chỉ nhận vài đuôi chắc chắn là địa chỉ web, kẻo "bản v2.in" hay "xong.la" cũng thành link. */
const CHAC = 'com|vn|net|org|info|edu|gov', RONG = `${CHAC}|io|app|dev|ai|me|co|asia|biz|shop|store|online|site|xyz|top|page|link|cloud|tv|cc|ly|gl|gg|be|us|uk|jp|kr|cn|tw|sg|hk|de|fr|eu|au|ca|pro|vip|live|blog|news|tech|design|studio`;
const WEB = `${DAU}(?:www\\.(?:${NHAN1}\\.)*${NHAN1}\\.[a-z]{2,12}(?::\\d{2,5})?(?:[/?#][^\\s<>"]*)?|(?:${NHAN1}\\.)+(?:${CHAC})(?::\\d{2,5})?(?:[/?#][^\\s<>"]*)?(?![\\p{L}\\p{N}_@-]|\\.[\\p{L}\\p{N}])|(?:${NHAN1}\\.)+(?:${RONG})(?::\\d{2,5})?/[^\\s<>"]*)`;
const MAIL = `(?<![\\p{L}\\p{N}._%+@/-])[a-z0-9][a-z0-9._%+-]{0,63}@(?:${NHAN1}\\.)+[a-z]{2,12}(?![\\p{L}\\p{N}@_-])`;
/** Cứ lấy cả dãy số dài, kể cả dấu cách, chấm, gạch, ngoặc xen giữa, rồi doSo xét từng khúc */
const SO = '[+(]{0,2}\\d(?:[ .()+-]{0,3}\\d){7,40}', DO = new RegExp(`(https?://\\S+)|(${MAIL})|(${WEB})|(${SO})`, 'giu');
/** Ngay trước là số tài khoản, mã số thuế, giấy tờ, mã đơn… thì dãy số đó không phải số điện thoại, dù trông giống */
const KHONG = /(?:\bstk|\btk|t[àa]i\s*kho[ảa]n|\bmst|m[ãa]\s*s[ốo](?:\s*thu[ếe])?|\bcccd|\bcmnd|c[ăa]n\s*c[ưu][ơo]c|m[ãa]\s*(?:đ[ơo]n|v[ậa]n|kh|gd|giao\s*d[ịi]ch|h[àa]ng)|v[ậa]n\s*đ[ơo]n)(?:[\s:.()\-–]*(?:\p{L}+[\s:.()\-–]+){0,2})$/iu;
const GOI = /(?:hotline|t[ổo]ng\s*đ[àa]i|li[êe]n\s*h[ệe]|\bg[ọo]i|\blh|cskh|\bđt|\bsđt|\btel|\bcall|đi[ệe]n\s*tho[ạa]i)[^\d]{0,16}$/iu;
/** Một dãy như "0903.123.456", "+84 90 312 3456", "(028) 3822 1234", "19001234" thành số để gọi. Không phải số điện thoại Việt Nam, hoặc chữ đứng trước nói đó là thứ khác, thì trả rỗng. */
export const soDt = (s, truoc = '') => {
  const d = s.replace(/\D/g, ''); if (/^1[89]00/.test(d)) return /^1[89]00 ?\d+$/.test(s) && (d.length === 8 || d.length === 10) && (!s.includes(' ') || GOI.test(truoc)) ? d : '';
  const q = /^\(?\+?84\)?[ .-]?(?:\(0\))?[ .-]?/.exec(s)?.[0] || '', n = q ? `0${s.slice(q.length).replace(/\D/g, '').replace(/^0/, '')}` : d, ban = /^02\d{9}$/.test(n); if (!ban && !/^0(?:3[2-9]|5[25689]|7[06-9]|8[1-9]|9\d)\d{7}$/.test(n)) return '';
  // Ngày giờ "09 12 2026 10" cũng đủ mười chữ số: chỉ nhận những kiểu tách nhóm người ta vẫn dùng khi viết số điện thoại
  const N = s.slice(q.length).split(/\D+/).filter(Boolean).map(x => x.length), hai = L => L.every(x => x === 2), ok = N.length === 1 || N.every(x => x >= 3) || (N[0] >= 3 && hai(N.slice(1))) || (N[0] >= 3 && N[1] === 3 && hai(N.slice(2))) || (q && N[0] === 2 && N.slice(1).every(x => x >= 3)) || (hai(N) && /^\d\d([ .-])\d\d(?:\1\d\d)+$/.test(s));
  return !ok || KHONG.test(truoc.normalize('NFC')) ? '' : n;
};
/** Trong một dãy số dài có những số điện thoại nào: [vị trí, độ dài, số để gọi]. "0903123456-0904123456" là hai số, "0903123456-001" thì không phải số nào. */
const doSo = (s, dau, t) => {
  const T = [...t.matchAll(/[+(]{0,2}\d+/g)].map(m => [m.index, m.index + m[0].length]), o = []; let xong = 0;
  for (let a = 0; a < T.length;) {
    const x = dau + T[a][0], tr = s.slice(Math.max(0, x - 2), x); let b = -1; if (x === xong || !/[\p{L}\p{N}_@#+]$|\d[.,-]$/u.test(tr) || (x - xong === 1 && xong)) for (let j = Math.min(T.length - 1, a + 6); j >= a && b < 0; j--) {
      const z = dau + T[j][1], c = s[z] === ')' && s.slice(x, z).includes('(') && !s.slice(x, z).includes(')') ? 1 : 0, v = soDt(s.slice(x, z), s.slice(Math.max(0, x - 40), x)); if (!v || c || /^(?:[\p{L}\p{N}_@%]|[.,]\d|-\d{1,7}(?!\d))/u.test(s.slice(z, z + 10))) continue; o.push([x, z - x, v]); xong = z; b = j;
    }
    a = b < 0 ? a + 1 : b + 1;
  }
  return o;
};
/** Cắt chữ thành từng đoạn: { k: 'chu' | 'web' | 'mail' | 'so', t: chữ người gửi viết, v: địa chỉ hoặc số để dùng }. Ghép các t lại thì được nguyên chữ ban đầu. */
export const tachDoan = s => {
  s = String(s ?? ''); if (!/[@.]|\d{4}|\d\d\)?[ -]\d|:\/\//.test(s)) return s ? [{ k: 'chu', t: s }] : []; const o = []; let i = 0; const chu = z => { if (z > i) o.push({ k: 'chu', t: s.slice(i, z) }); };
  for (const m of s.matchAll(DO)) {
    const [t, web, mail, tran] = m; let k = '', v = '';
    if (web) { k = 'web'; v = t; } else if (mail) { k = 'mail'; v = t; } else if (tran) { const goc = t.replace(/^www\./i, '').split(/[/:?#]/)[0].split('.'), n = goc.at(-2) || ''; if (!/[a-z]/i.test(n) && n.length < 3) continue; if (/^(?:net|org|info)$/i.test(goc.at(-1)) && goc.length === 2 && n.length < 3) continue; k = 'web'; v = `http://${t}`; }
    else { for (const [x, n, v] of doSo(s, m.index, t)) { chu(x); o.push({ k: 'so', t: s.slice(x, x + n), v }); i = x + n; } continue; }
    chu(m.index); o.push({ k, t, v }); i = m.index + t.length;
  }
  chu(s.length); return o;
};
/** Link của Zalo: nhóm thì { nhom: link }, trang của một số điện thoại thì { so } */
export const linkZalo = u => { const m = /^https?:\/\/(?:www\.|chat\.)?zalo\.me\/(g\/[\w-]{4,}|\+?\d{9,12})(?:[/?#].*)?$/i.exec(u || ''); if (!m) return null; if (/^g\//i.test(m[1])) return { nhom: `https://zalo.me/${m[1]}` }; const so = soDt(m[1]); return so ? { so } : null; };
