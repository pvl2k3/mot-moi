/* So con số, ngày, giờ, thứ, mã hàng, số điện thoại, link giữa một câu và bản dịch của nó (Việt, Trung, Anh, Nhật, Hàn), để người gửi thấy ngay chỗ lệch trước khi bấm gửi.
   Máy chủ và trang dùng chung. Con số viết bằng chữ (hai cái, 三个, two sets) chỉ dùng để đối chiếu, không báo ra, vì chữ "một", "一" hay đứng trong câu mà không phải số lượng. */
const chia = (o, f) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => k.split(' ').map(x => [x.replace(/_/g, ' '), f ? f(v) : v])));
const gop = l => [...l].sort((a, b) => b.length - a.length).map(x => x.replace(/[.]/g, '\\.')).join('|'), tron = v => Number(v.toPrecision(12));

/* ---------- số viết bằng chữ ---------- */
const HAN = chia({ '零 〇': 0, 一: 1, '二 两 兩': 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }), BAC = { 十: 10, 百: 100, 千: 1000 }, SOHAN = '[零〇一二两兩三四五六七八九十百千]+';
/** 二十五 là 25, 三百五 là 350, 二〇二六 là 2026, 两三 (hai ba cái) thì nhận cả 2 lẫn 3 */
const han = s => { if (/^[一二两兩三四五六七八][二三四五六七八九][十百千]$/.test(s) && HAN[s[1]] === HAN[s[0]] + 1) return [HAN[s[1]] * BAC[s[2]], HAN[s[0]] * BAC[s[2]]]; if (!/[十百千]/.test(s)) { const d = [...s].map(c => HAN[c]); return d.length === 2 && d[1] === d[0] + 1 ? [Number(d.join('')), ...d] : [Number(d.join(''))]; } let t = 0, n = null, b = 1; for (const c of s) if (c in BAC) { t += (n ?? 1) * BAC[c]; b = BAC[c]; n = null; } else n = HAN[c]; return [t + (n || 0) * (/[百千][一二三四五六七八九]$/.test(s) ? b / 10 : 1)]; };
const CHU = chia({ 'một mốt one once first': 1, 'hai two twice second both pair couple double đôi': 2, 'ba three third triple': 3, 'bốn tư four fourth': 4, 'năm lăm nhăm five fifth': 5, 'sáu six sixth': 6, 'bảy bẩy seven seventh': 7, 'tám eight eighth': 8, 'chín nine ninth': 9, 'mười ten tenth': 10, eleven: 11, 'twelve dozen': 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 });
const NHANC = chia({ 'mươi chục': 10, 'trăm hundred': 100, 'nghìn ngàn thousand': 1e3, vạn: 1e4, 'triệu million': 1e6, 'tỷ tỉ billion': 1e9 }), TU = new RegExp(`(?<!\\p{L})(?:(?:${gop([...Object.keys(CHU), ...Object.keys(NHANC), 'rưỡi', 'and'])})(?!\\p{L})[\\s-]*)+`, 'giu');
const docChu = s => { const L = s.toLowerCase().split(/[\s-]+/).filter(x => x && x !== 'and'); let t = 0, c = 0, d = 0, b = 1; const V = []; for (const x of L) if (x in CHU) { V.push(CHU[x]); d = CHU[x]; c += d; } else if (x === 'rưỡi') { t += c + b / 2; c = d = 0; } else { b = NHANC[x]; if (b === 10) c += d ? d * 9 : 10; else if (b === 100) c = (c || 1) * 100; else { t += (c || 1) * b; c = 0; } d = 0; } return [...V, t + c]; };
const HANQ = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 }, SOHANQ = gop(Object.keys(HANQ));

/* ---------- số viết bằng chữ số, kèm nghìn, vạn, triệu, tỷ ---------- */
const DOI = (() => { const n = chia({ 'nghìn ngàn': 1e3, triệu: 1e6, 'tỷ tỉ': 1e9 }), o = { ...n, ...chia({ vạn: 1e4, trăm: 100, chục: 10, tr: 1e6, k: 1e3, 'thousand': 1e3, 'million mil mn mio': 1e6, 'billion bn': 1e9, hundred: 100, hundred_thousand: 1e5, hundred_million: 1e8, '百': 100, '千 천': 1e3, '万 萬 만': 1e4, '十万 십만': 1e5, '百万 백만': 1e6, '千万 천만': 1e7, '亿 億 억': 1e8, '十亿 십억': 1e9, '百亿 백억': 1e10, 兆: 1e12, 백: 100 }) }; for (const k in n) { o[`trăm ${k}`] = 100 * n[k]; o[`chục ${k}`] = 10 * n[k]; } return o; })();
const latin = k => /^[a-zà-ỹ ]/i.test(k), CHUSO = '\\d+(?:[.,]\\d+)*', DV = `(?:(?:${gop(Object.keys(DOI).filter(k => latin(k) && k !== 'tr'))})(?![\\p{L}\\d])|tr(?!\\p{L})|(?:${gop(Object.keys(DOI).filter(k => !latin(k)))})(?![瓦克米伏安卡]))`;
/** 1.250.000 là 1250000; 4.715 thì có thể là 4715 mà cũng có thể là 4,715: nhận cả hai */
const docSo = x => { const d = x.match(/[.,]/g); if (!d) return [Number(x)]; const c = d.at(-1), V = []; if (/^\d{1,3}(?:([.,])\d{3})(?:\1\d{3})*$/.test(x)) V.push(Number(x.replace(/[.,]/g, ''))); if (d.filter(y => y === c).length === 1) { const i = x.lastIndexOf(c); V.push(Number(`${x.slice(0, i).replace(/[.,]/g, '')}.${x.slice(i + 1)}`)); } return V.length ? V : [Number(x.replace(/[.,]/g, ''))]; };
const lay1 = x => (/^\d/.test(x) ? docSo(x) : han(x)), so1 = x => (x === undefined ? undefined : /^\d/.test(x) ? Number(x) : HANQ[x] ?? han(x)[0]);
const RSO = new RegExp(`(${CHUSO}|${SOHAN})`, 'gu'), RDV = new RegExp(`^\\s?(${DV})`, 'iu'), RKE = new RegExp(`^\\s?(${CHUSO}|${SOHAN})\\s?(${DV})`, 'iu'), RKHOANG = new RegExp(`^\\s?(?:[-–—~]|至|到|đến|tới|to)\\s?(${CHUSO}|${SOHAN})\\s?(${DV})`, 'iu');
const cacSo = (s, them) => {
  RSO.lastIndex = 0; for (let m; (m = RSO.exec(s));) {
    const i = m.index, tu = !/^\d/.test(m[1]); let V = lay1(m[1]), j = i + m[1].length, con = s.slice(j, j + 40), u = RDV.exec(con);
    if (u) {
      let b = DOI[u[1].toLowerCase()]; V = V.map(v => v * b); j += u[0].length;
      for (let k; (k = RKE.exec(s.slice(j, j + 40))) && DOI[k[2].toLowerCase()] < b; j += k[0].length) { b = DOI[k[2].toLowerCase()]; const W = lay1(k[1]).map(v => v * b); V = V.flatMap(v => W.map(w => v + w)); }
      const le = /^(\d{1,3})(?![\d.,]*\d|\p{L})/u.exec(s.slice(j, j + 40)), ruoi = /^\s?(?:rưỡi|半)/iu.exec(s.slice(j, j + 40)); if (le) { V = V.map(v => v + Number(`0.${le[1]}`) * b); j += le[0].length; } else if (ruoi) { V = V.map(v => v + b / 2); j += ruoi[0].length; }
    } else {
      const k = RKHOANG.exec(con), le = /^(?:m|米)(\d{1,2})(?![\d\p{L}])/iu.exec(con), n = V[0]; if (k) V = [...V, ...V.map(v => v * DOI[k[2].toLowerCase()])]; else if (le) { V = [Number(`${m[1]}.${le[1]}`), ...(/^m[23]$/i.test(le[0]) ? V : [])]; j += le[0].length; } else if (/^\s?củ(?!\p{L})/iu.test(con)) V = [n, n * 1e6];
      else if (/^M(?![\p{L}\d])/u.test(con)) V = [...V, ...V.map(v => v * 1e6)]; else if (/^B(?![\p{L}\d])/u.test(con)) V = [...V, ...V.map(v => v * 1e9)]; else if (/^\s?折/.test(con)) V = [100 - (n < 10 ? n * 10 : n)]; else if (/^\s?成(?![功为了品立交])/.test(con)) V = [n, n * 10]; else if (/^\s?rưỡi/iu.test(con)) V = [n + .5];
    }
    them({ l: 'so', i, h: s.slice(i, j).trim(), v: V.map(tron), tu }); RSO.lastIndex = Math.max(j, i + 1);
  }
};

/* ---------- giờ, ngày, thứ ---------- */
const SANG = 'sáng|am|a\\.m\\.?|凌晨|清晨|早上|早晨|上午|午前|朝|오전|아침|새벽', TOI = 'tối|晚上|今晚|夜|夜晚|밤', CHIEU = `${TOI}|chiều|pm|p\\.m\\.?|下午|傍晚|午後|夕方|오후|저녁`, TRUA = 'trưa|noon|中午|正午|낮', BUOI = `${SANG}|${CHIEU}|${TRUA}|đêm|khuya|半夜|夜里|夜裡`, la = r => x => new RegExp(`^(?:${r})$`, 'iu').test(x || ''), laS = la(SANG), laC = la(CHIEU), laO = la(TOI), laT = la(TRUA);
/** Các giá trị có thể của một giờ, tính bằng phút. Không nói buổi nào thì 3 giờ là 3:00 hoặc 15:00. */
const phut = (h, p, b) => { if (h > 24 || p > 59) return null; h %= 24; const L = laS(b) ? [h % 12] : laC(b) ? [h === 0 || (h === 12 && laO(b)) ? 0 : h < 12 ? h + 12 : h] : laT(b) ? [h < 10 ? h + 12 : h] : h < 13 ? [h, (h + 12) % 24] : [h]; return L.map(x => x * 60 + p); };
const THANG = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }, TH = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)', thang = x => THANG[x.slice(0, 3).toLowerCase()];
const THU = { hai: 1, ba: 2, tư: 3, năm: 4, sáu: 5, bảy: 6, bẩy: 6, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7, 月: 1, 火: 2, 水: 3, 木: 4, 金: 5, 土: 6, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6, 일: 7, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };
const N2 = '(\\d{1,2}|[一二两兩三四五六七八九十]{1,3})', VIET = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]/i;

const gon = s => String(s ?? '').replace(/[，、]/g, ', ').normalize('NFKC').replace(/[×✕]/g, 'x'), lien = s => gon(s).toLowerCase().replace(/[\s._\-]/g, ''), trang = x => ' '.repeat(x.length);
/** Mọi thứ không được sai trong một đoạn. h: chữ như trong đoạn. tu: chỉ để đối chiếu, không báo ra. */
const doc = (goc, nhac = []) => {
  let s = gon(goc); const o = [], viet = VIET.test(s) || !/\p{L}/u.test(s), lay = (re, f) => { s = s.replace(re, (x, ...m) => { const k = f(x, ...m); if (!k) return x; for (const y of [k].flat()) o.push({ h: x.trim(), ...y }); return trang(x); }); };
  for (const t of nhac.map(gon).filter(Boolean).sort((a, b) => b.length - a.length)) while (s.includes(`@${t}`)) { o.push({ l: 'ten', h: `@${t}` }); s = s.replace(`@${t}`, trang(`@${t}`)); }
  lay(/https?:\/\/[^\s<>"，。]*[^\s<>".,;:!?)\]，。]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi, () => ({ l: 'link' })); lay(/(?<![\d.,/])\+?\d[\d .-]{7,17}\d(?![.,]?\d)/g, x => { const y = x.replace(/\D/g, ''); return !/^\d{1,3}(?:[.,]\d{3})+$/.test(x) && (/^\+\d{9,14}$/.test(x[0] + y.slice(x[0] === '+' ? 0 : 1)) || /^0\d{8,10}$/.test(y) || /^84\d{9}$/.test(y) || /^(?:86)?1[3-9]\d{9}$/.test(y)) && { l: 'dt', k: y.slice(-9) }; });
  s = s.replace(/(?<![A-Za-z\d])[kdcm]?m[23](?![A-Za-z\d])|(?<=\d)[kdcm]m[23](?![A-Za-z\d])/g, trang).replace(/百分之/g, '   '); // m2, mm2 là đơn vị, không phải mã hàng
  lay(/(?<![\p{L}\d])T([2-7])\s?[-–~]\s?(?:T([2-7])|CN)(?![\p{L}\d])/gu, (x, a, b) => [{ l: 'thu', v: a - 1 }, { l: 'thu', v: b ? b - 1 : 7 }]);
  lay(/(?<![A-Za-z\dÀ-ỹ])[A-Za-z]{1,8}[-.]?\d[A-Za-z\d]*(?:[-/.][A-Za-z\d]*\d[A-Za-z\d]*)*/g, x => (/^(?:x|no\.?|usd|vnd|rmb|cny|eur|us|jpy|krw|hkd|t(?=\d+\/))\d/i.test(x) ? null : { l: 'ma', tu: /^[A-Za-z]\d{1,2}$/.test(x), v: (x.match(/\d+/g) || []).map(Number) }));
  // 8-10h thành 8h-10h, 5-7/3 thành 5/3-7/3, 3月5-7日 thành 3月5日-7日, để mỗi đầu là một mốc riêng
  s = s.replace(/(?<![\d.,:/]|[hH点點時시]\s?|giờ\s)(\d{1,2})(\s?(?:[-–~]|đến|tới|至|到|to)\s?)(\d{1,2})(\s?(?:h(?![\p{L}])|giờ|点|點|時(?!間)|시(?!간)|am(?!\p{L})|pm(?!\p{L})))/giu, '$1$4$2$3$4').replace(/(?<![\d.,:/])(\d{1,2})(\s?[-–~]\s?)(\d{1,2})\/(\d{1,2})(?![\d/])/g, '$1/$4$2$3/$4').replace(/(\d{1,2})(\s?[-–~至到]\s?)(\d{1,2})([日号號])/g, '$1$4$2$3$4');
  const ngay = (d, m, y) => { d = so1(d); m = so1(m); return (d === undefined || (d > 0 && d < 32)) && (m === undefined || (m > 0 && m < 13)) ? { l: 'ngay', c: [[d, m]], y: y && Number(y) % 100 } : null; };
  lay(/(?<![\d/.-])(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?![\d/-])/g, (x, y, _, m, d) => ngay(d, m, y)); lay(new RegExp(`(?:(\\d{4}|\\d{2}|[〇零一二三四五六七八九]{4})\\s?[年년]\\s?)?${N2}\\s?[月월](?!曜)(?:\\s?${N2}\\s?[日号號일])?`, 'gu'), (x, y, m, d) => ngay(d, m, y && so1(y)));
  lay(/(?<![\d/.,-])(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?![\d/-])/g, (x, a, _, b, y) => { const k = ngay(a, b, y); return k || (viet ? null : ngay(b, a, y)); });
  lay(/(?:(?:ngày|mùng|mồng)\s+)*(?<![\d/.,-])(\d{1,2})\s+tháng\s+(\d{1,2})(?:\s+năm\s+(\d{4}|\d{2}))?(?![\d/])/giu, (x, a, b, y) => ngay(a, b, y)); lay(/(?:tháng|T)\s?(\d{1,2})(?:\s?[/-]\s?|\s+năm\s+)(\d{4})(?!\d)|(?<![\d/.,])(\d{1,2})\/(\d{4})(?![\d/])/giu, (x, a, y, b, z) => ngay(undefined, a || b, y || z)); lay(/(?:(?:ngày|mùng|mồng)\s+)*(?<![\d/.,x*])(\d{1,2})\/(\d{1,2})(?![\d/x*]|[.,]\d)/giu, (x, a, b) => { const k = ngay(a, b); if (!viet && k && Number(b) < 32) k.c.push([Number(b), Number(a)]); return k || (viet ? null : ngay(b, a)); });
  lay(new RegExp(`(?<![\\d.,])(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?[\\s-]+${TH}(?!\\p{L})\\.?(?:,?[\\s-]+(\\d{4}))?`, 'gu'), (x, d, m, y) => ngay(d, thang(m), y)); lay(new RegExp(`(?<!\\p{L})${TH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:,?\\s+(\\d{4}))?`, 'gu'), (x, m, d, y) => ngay(d, thang(m), y)); lay(new RegExp(`(?<!\\p{L})${TH}\\.?,?\\s+(\\d{4})(?!\\d)`, 'gu'), (x, m, y) => ngay(undefined, thang(m), y));
  lay(/(?:ngày|mùng|mồng)\s+(\d{1,2})(?![\d/]|[.,]\d)/giu, (x, d) => ngay(d)); lay(new RegExp(`${N2}\\s?[日号號](?![间間本常])`, 'gu'), (x, d) => ({ ...ngay(d), tu: !/\d/.test(d) })); lay(/(?<!\p{L})tháng\s+(\d{1,2})(?![\d/]|[.,]\d)/giu, (x, m) => ngay(undefined, m));
  // Chỉ nói ngày thì tháng là tháng vừa nhắc trước đó
  o.filter(x => x.l === 'ngay').forEach((x, i, L) => { if (x.c[0][1] === undefined && L[i - 1]) x.c = [...x.c, [x.c[0][0], L[i - 1].c[0][1]]]; });
  const gio = (h, p, b, tu) => { const H = so1(h), v = Number.isFinite(H) && phut(H, p, b); return v && { l: 'gio', v, so: p || b ? undefined : H, tu }; }, BS = `(?:(${BUOI})\\s?(?:的|の)?(?:大概|大约|约)?\\s?)?`;
  lay(new RegExp(`(?<![\\d.,:/])(\\d{1,2})\\s?(?:h|giờ|g(?=\\d{2}))\\s?(?:(\\d{2}(?!\\d)|\\d{1,2}(?=\\s?phút))|(rưỡi)|kém\\s+(\\d{1,2}))?(?:\\s?(?:phút|p))?(?![\\p{L}\\d])(?:\\s*(${BUOI})(?!\\p{L}))?`, 'giu'), (x, h, p, r, k, b) => { const g = gio(h, r ? 30 : Number(p) || 0, b); if (g && k) { g.v = g.v.map(v => (v - Number(k) + 1440) % 1440); g.so = undefined; } return g; });
  lay(new RegExp(`(?<![\\d.,:/])${BS}(\\d{1,2}):(\\d{2})(?::\\d{2})?(?![\\d:])(?:\\s*(${BUOI})(?!\\p{L}))?`, 'giu'), (x, a, h, p, b) => gio(h, Number(p), a || b)); lay(new RegExp(`(?<![\\d.,:/])(\\d{1,2})\\s?(am|pm|a\\.m\\.?|p\\.m\\.?|o'?clock|rưỡi(?=\\s+(?:${BUOI})))(?!\\p{L})(?:\\s+(${BUOI})(?!\\p{L}))?`, 'giu'), (x, h, a, b) => gio(h, /^r/i.test(a) ? 30 : 0, /^o/i.test(a) ? '' : b || a));
  lay(new RegExp(`${BS}(?<![\\d.,一-龥]{0}[\\d.,])${N2}\\s?(?:[点點](?![击數数评擊])|時(?!間))\\s?(?:(半)|([一三])刻|(\\d{1,2}|[二三四五]?十[一二三四五六七八九]?|[零〇][一二三四五六七八九])\\s?分?)?`, 'giu'), (x, b, h, r, k, p) => gio(h, r ? 30 : k ? HAN[k] * 15 : p ? so1(p) : 0, b, !/\d/.test(x) && !b && !r && !p));
  lay(new RegExp(`${BS}(?<!\\d)(\\d{1,2}|${SOHANQ})\\s?시(?!간)\\s?(?:(반)|(\\d{1,2})\\s?분)?`, 'giu'), (x, b, h, r, p) => gio(h, r ? 30 : Number(p) || 0, b)); lay(new RegExp(`(?<!\\p{L})(?:${TRUA})(?!\\p{L})|中午|正午`, 'giu'), () => ({ l: 'gio', v: [720], tu: true }));
  lay(/thứ\s+(hai|ba|tư|năm|sáu|bảy|bẩy|[2-7])(?![\p{L}\d]|[.,]\d)/giu, (x, a) => ({ l: 'thu', v: THU[a.toLowerCase()] || Number(a) - 1, so: Number(a) || CHU[a.toLowerCase()] })); lay(/chủ\s+nhật/giu, () => ({ l: 'thu', v: 7 }));
  lay(/(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])(?![次回趟个個])/gu, (x, a) => ({ l: 'thu', v: THU[a] })); lay(/([月火水木金土日])曜日?|([월화수목금토일])요일|\(([月火水木金土日월화수목금토일])\)/gu, (x, a, b, c) => ({ l: 'thu', v: THU[a || b || c] })); lay(/(?<!\p{L})(?:(mon|tues|wednes|thurs|fri|satur|sun)day|(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?=[\s,.\-–]|$))s?(?!\p{L})/giu, (x, a, b) => (b && !/^[A-Z]/.test(x) ? null : { l: 'thu', v: THU[x.slice(0, 3).toLowerCase()] }));
  cacSo(s, x => o.push(x)); for (const [x] of s.matchAll(TU)) o.push({ l: 'so', h: x.trim(), v: docChu(x).map(tron), tu: true }); for (const m of s.matchAll(new RegExp(`(?<![가-힣])(${SOHANQ})(?=\\s?(?:개|대|번|명|세트|장|건|달|주|분|곳|배))`, 'gu'))) o.push({ l: 'so', h: m[1], v: [HANQ[m[1]]], tu: true });
  if (/nửa|半|(?<!\p{L})half(?!\p{L})|반/iu.test(s)) o.push({ l: 'so', h: '', v: [.5, 50], tu: true }); if (/[双雙俩]|둘/.test(s)) o.push({ l: 'so', h: '', v: [2], tu: true }); return o;
};
const giao = (a, b) => a.some(x => b.includes(x));
/** Thứ x của bên này có ở bên kia không. B là những thứ đọc được ở bên kia, chu là cả đoạn bên kia. */
const co = (x, B, chu) => {
  if (x.l === 'ten' || x.l === 'link') return gon(chu).toLowerCase().includes(x.h.toLowerCase()); if (x.l === 'dt') return String(chu).replace(/\D/g, '').includes(x.k); if (x.l === 'ma') return lien(chu).includes(lien(x.h)); if (x.h && x.l !== 'so' && gon(chu).includes(x.h)) return true;
  const cung = B.filter(y => y.l === x.l), so = (B.so ??= new Set(B.filter(y => y.l === 'so' || y.l === 'ma').flatMap(y => y.v || []))), le = y => y.l === 'ngay' && y.c[0][1] === undefined;
  if (x.l === 'thu') return cung.some(y => y.v === x.v) || (x.so && so.has(x.so)); if (x.l === 'gio') return cung.some(y => giao(x.v, y.v)) || (x.so !== undefined && so.has(x.so));
  if (x.l === 'ngay') return cung.some(y => (x.y === undefined || y.y === undefined || x.y === y.y) && x.c.some(([d, m]) => y.c.some(([e, n]) => d === e && m === n))) || (le(x) && so.has(x.c[0][0])) || (/^\d+\/\d+$/.test(x.h) && x.h.split('/').every(n => so.has(Number(n)))) || (x.h === '1/2' && so.has(.5));
  return x.v.some(v => so.has(v)) || (B.khac ??= B.filter(y => y.l !== 'so')).some(y => (y.l === 'gio' && y.so !== undefined && x.v.includes(y.so)) || (y.l === 'ngay' && (le(y) ? x.v.includes(y.c[0][0]) : y.y !== undefined && x.v.some(v => v > 1900 && v % 100 === y.y))) || (y.l === 'thu' && y.so && x.v.includes(y.so)));
};
const ke = L => [...new Set(L.map(x => x.h))];
/** mat: có ở câu gốc mà bản dịch không thấy. them: bản dịch có mà câu gốc không có. nhac: tên những người đang được @ trong ô soạn. */
export const soat = (goc, moi, nhac = []) => { const a = doc(goc, nhac), b = doc(moi, nhac); return { mat: ke(a.filter(x => !x.tu && !(x.l === 'so' && x.v[0] === 1) && !co(x, b, moi))), them: ke(b.filter(x => !x.tu && !co(x, a, goc))) }; };
/** Con số lớn nào ở đoạn này mà đoạn kia không có, để biết máy dịch có xếp lẫn đoạn nọ sang đoạn kia không */
export const lechSo = (a, b) => { const B = doc(b); return ke(doc(a).filter(x => x.l === 'so' && !x.tu && Math.max(...x.v) >= 100 && !co(x, B, b))); };
