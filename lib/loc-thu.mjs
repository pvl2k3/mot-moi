// Biến bản HTML của một thư thành trang an toàn để hiện trong khung đọc thư: giữ nguyên bố cục, màu, bảng, bỏ mọi thứ chạy được mã,
// hình bên ngoài đi qua máy chủ của app. Đồng thời rút phần chữ của thư cho danh sách, tìm kiếm và trợ lý.
import { DomHandler, DomUtils, Parser } from 'htmlparser2';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Bỏ cả thẻ lẫn ruột */
const BO = new Set(['script', 'noscript', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'link', 'meta', 'base', 'title', 'template', 'svg', 'math', 'select', 'textarea', 'xml', 'source', 'track', 'param', 'portal', 'dialog', 'noembed', 'noframes']);
/** Bỏ thẻ, giữ ruột */
const GO = new Set(['html', 'head', 'form', 'fieldset', 'button', 'label', 'video', 'audio', 'picture', 'canvas', 'marquee', 'main', 'slot', 'details', 'summary', 'plaintext', 'xmp', 'listing']);
const GIU = new Set(['style', 'class', 'id', 'width', 'height', 'align', 'valign', 'bgcolor', 'border', 'bordercolor', 'cellpadding', 'cellspacing', 'colspan', 'rowspan', 'color', 'face', 'size', 'dir', 'lang', 'alt', 'title', 'hspace', 'vspace', 'nowrap', 'type', 'start', 'value', 'summary', 'role', 'media', 'clear', 'noshade', 'char', 'span', 'shape', 'coords', 'usemap', 'name', 'reversed']);
const KHOI = new Set(['p', 'div', 'ul', 'ol', 'li', 'table', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'section', 'article', 'header', 'footer', 'center', 'address', 'dl', 'dt', 'dd', 'figure', 'hr', 'tbody', 'thead', 'caption']);

/* ---------- đọc HTML ---------- */
/** Số lớp thẻ lồng nhau nhiều nhất, bằng mức các trình duyệt đang dùng. Sâu hơn thì bỏ thẻ, giữ chữ: thư cố ý lồng cả trăm nghìn lớp từng làm app đứng hoặc tràn ngăn xếp. */
const LOP = 512, THO = new Set(['script', 'style', 'title', 'textarea', 'iframe', 'xmp', 'noembed', 'noframes']) /* ruột của mấy thẻ này không phải chữ của thư */, NOI = new Set(['p', 'li', 'a', 'td', 'th', 'tr', 'dt', 'dd']) /* mở thẻ mới thì thẻ cùng tên tự đóng, không sâu thêm */;
class BoDoc extends Parser {
  thua = new Map();
  readTagName(a, b) { return super.readTagName?.(a, b) ?? this.getSlice(a, b).toLowerCase(); } // htmlparser2 bản 10 chưa có hàm này: máy cập nhật mã mà chưa cập nhật thư viện thì thư vẫn đọc được
  onopentagname(a, b) {
    const t = this.readTagName(a, b), n = this.stack.length; if ((n < LOP || (n === LOP && (THO.has(t) || (NOI.has(t) && this.stack[0] === t))) || this.isVoidElement(t)) && !(t === 'form' && this.stack.includes(t))) return super.onopentagname(a, b);
    this.thua.set(t, (this.thua.get(t) || 0) + 1); this.endIndex = b; this.tagname = ''; // thư viện tự bỏ form lồng trong form cũng theo cách này, nhưng thẻ đóng của form trong lại đóng luôn form ngoài và cả bảng đang mở
  }
  onclosetag(a, b) { const t = this.readTagName(a, b), n = this.thua.get(t); if (!n) return super.onclosetag(a, b); this.thua.set(t, n - 1); this.endIndex = b; this.startIndex = b + 1; }
}
const docHtml = s => { const h = new DomHandler(); new BoDoc(h).end(s); return h.root; };

/* ---------- chữ ---------- */
const THUC = { zwnj: '', zwj: '', shy: '', lrm: '', rlm: '', nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** Bỏ chữ tàng hình, chỗ ghi địa chỉ hình và khoảng trắng thừa mà thư quảng cáo hay chèn, giữ nguyên chữ thật */
export const sachChu = s => String(s || '').replace(/\r/g, '').replace(/&(zwnj|zwj|shy|lrm|rlm|nbsp|ensp|emsp|thinsp|#(?:8203|8204|8205|847|173|65279|160));/gi, (u, k) => (k[0] === '#' ? (k === '#160' ? ' ' : '') : THUC[k.toLowerCase()]))
  .replace(/[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/(?<![\p{Extended_Pictographic}\ufe0f\u{1f3fb}-\u{1f3ff}])\u200d/gu, '').replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
  .replace(/(?<![^\]\s])[^\]\s]+\]/g, k => { const i = k.search(/\[(?:https?:\/\/|cid:)[^\]]/i); return i < 0 ? k : k.slice(0, i); }).replace(/(?<![ \t])[ \t]+\n/g, '\n').replace(/\n[ \t]+(?=\n)/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/** Bản chữ kèm theo thư có phải chỉ là đống liên kết theo dõi không */
const rac = s => { const L = s.match(/https?:\/\/\S+/g) || [], dai = L.filter(u => u.length > 80).length; return dai > 2 || (dai > 0 && L.join('').length > s.length * .35); };
const chuDom = (goc, coAlt = false) => {
  const S = []; let cuoi = ''; /* ghép chữ một lần ở cuối, nối dần vào một chuỗi dài thì thư to chậm đi theo bình phương */ const ghi = t => { if (t) { S.push(t); cuoi = t.at(-1); } }, xuong = () => { if (cuoi && cuoi !== '\n') ghi('\n'); };
  const di = (l, lk = 0) => { for (const n of l) {
    if (n.type === 'text') { const t = n.data.replace(/\s+/g, ' '); ghi(/\s/.test(cuoi) ? t.replace(/^ /, '') : t); continue; } if (!n.children && n.name !== 'br') continue; const t = n.name;
    if (BO.has(t) || t === 'style') continue; if (t === 'br') { ghi('\n'); continue; } if (t === 'img') { if (coAlt && n.attribs.alt?.trim()) { xuong(); ghi(n.attribs.alt.trim()); xuong(); } continue; }
    const k = KHOI.has(t); if (k) xuong(); if (t === 'li') ghi('- '); di(n.children, t === 'a' ? lk + 1 : lk);
    if (t === 'a' && lk < 8) { /* link lồng trong link quá nhiều lớp thì thôi soi địa chỉ, vì mỗi lớp phải đọc lại hết chữ bên trong */ const h = (n.attribs.href || '').trim(); if (/^https?:/i.test(h) && h.length <= 90 && !/[?&](utm_|e=|s=)/i.test(h) && !DomUtils.textContent(n).includes(h.replace(/^https?:\/\/(www\.)?|\/$/gi, '')) && !DomUtils.getElementsByTagName('img', n, true, 1).length) ghi(` (${h})`); }
    if (t === 'td' || t === 'th') { if (cuoi && !/\s/.test(cuoi)) ghi('\t'); } else if (k) xuong();
  } };
  di(goc); return sachChu(S.join('').replace(/(?<!\t)\t+(?=\n|$)/g, ''));
};
/** Phần chữ của thư: ưu tiên bản chữ người gửi kèm theo; không có, chỉ toàn liên kết dài, hoặc cụt hẳn so với bản HTML thì rút từ bản HTML */
export function chuThu(chu, html) {
  const a = sachChu(chu), xau = !a || rac(a); if (!html || (!xau && String(html).length < a.length * 3 + 600)) return a.slice(0, 100_000);
  const d = docHtml(String(html).slice(0, 3e6)).children, b = chuDom(d); return (xau ? b || chuDom(d, true) || a : b.length > a.length * 4 + 200 ? b : a).slice(0, 100_000);
}

/* ---------- phần thư cũ được chép lại ---------- */
const CHUYEN = /-{4,}\s*(Forwarded message|Thư được chuyển tiếp|Thư đã chuyển tiếp|Tin nhắn được chuyển tiếp)/i, DAU_CU = /^\s*(Vào|Lúc|Ngày|On|Le|Am)\b.{4,300}(đã viết|viết|wrote|schrieb|a écrit)\s*:\s*$/is, DAU_OL = /^\s*\*?(From|Từ|Người gửi)\s*:.{2,}?(Sent|Date|Đã gửi|Ngày|Ngày gửi|To|Tới|Đến)\s*:/is;
const them = (n, l) => { n.attribs.class = `${n.attribs.class || ''} ${l}`.trim(); };
/** Đi một lượt, ghi chữ và hình của từng thẻ nằm từ đâu tới đâu. Trả hàm chu(thẻ, k): k chữ đầu của thẻ, đã gộp khoảng trắng. Hỏi thẻ nào cũng khỏi đọc lại ruột, thư lồng nhiều lớp mới không chậm. */
const doChu = goc => {
  const L = []; let n = 0, h = 0, trang = true;
  const di = l => { for (const x of l) if (x.type === 'text') { let t = x.data.replace(/[\s\u00a0\u200b-\u200f\ufeff]+/g, ' '); if (trang && t[0] === ' ') t = t.slice(1); if (t) { L.push(t); n += t.length; trang = t.at(-1) === ' '; } } else if (x.children) { x.tu = n; x.hinhTu = h; if (x.name === 'img') h++; di(x.children); x.den = n; x.hinhDen = h; } };
  di(goc); const N = L.join(''); return (x, k = 0) => N.slice(x.tu, Math.min(x.den, x.tu + k + 2)).trim().slice(0, k);
};
/** Từ thẻ này trở xuống hết là thư cũ. Thẻ nằm đầu trong một khung thì tính cả khung. */
const tuDay = (n, chu) => { let e = n; const coGi = x => x.type === 'text' ? /\S/.test(x.data.replace(/\u00a0/g, ' ')) : x.type === 'tag' && (chu(x, 1) || x.hinhDen > x.hinhTu); while (e.parent && e.parent.type === 'tag' && !['body', 'td', 'table', 'tr', 'tbody'].includes(e.parent.name) && !e.parent.children.slice(0, e.parent.children.indexOf(e)).some(coGi)) e = e.parent; const L = []; for (let x = e; x; x = x.next) L.push(x); return L; };
const rong = x => x.name === 'br' || (x.type === 'text' && !/[^\s\u00a0]/.test(x.data));
/** Dòng "Lúc ... đã viết:" ngay trên phần trích: đứng riêng, hoặc nằm ở đuôi đoạn cuối của thư mới */
const dongDau = (n, dau, chu) => {
  let x = n.prev; while (x && rong(x)) x = x.prev; if (!x || dau.has(x)) return !!x; if (DAU_CU.test(x.type === 'text' ? x.data : x.type === 'tag' ? chu(x, 400) : '')) { dau.add(x); return true; }
  const c = x.children || []; let i = c.length - 1; while (i >= 0 && rong(c[i])) i--; if (i < 1 || c[i].type !== 'text' || !rong(c[i - 1]) || !DAU_CU.test(c[i].data)) return false; for (const y of c.slice(i)) if (y.name === 'br' || y === c[i]) dau.add(y); return true;
};
const danhCu = (goc, sub) => {
  if (/^\s*(re:\s*)?(fwd?|fw|chuyển tiếp)\s*:/i.test(sub || '')) return false; const T = DomUtils.findAll(n => n.type === 'tag', goc), dau = new Set(), chu = doChu(goc);
  for (const n of T) {
    const { class: c = '', id = '', style = '', type = '' } = n.attribs;
    if (/(^|\s)gmail_quote(_container)?(\s|$)/.test(c) || /(^|\s)(yahoo_quoted|protonmail_quote|zmail_extra|moz-cite-prefix)(\s|$)/.test(c) || (n.name === 'blockquote' && type === 'cite')) { if (!CHUYEN.test(chu(n, 200))) { dau.add(n); if (/moz-cite-prefix/.test(c)) { let x = n.next; while (x && x.type !== 'tag') x = x.next; if (x?.name === 'blockquote') dau.add(x); } } }
    else if (/^(appendonsend|divRplyFwdMsg)$/.test(id) || (/border-top\s*:\s*solid/i.test(style) && DAU_OL.test(chu(n, 600)))) { for (const x of tuDay(n, chu)) dau.add(x); break; }
    else if (n.name === 'blockquote' && dongDau(n, dau, chu)) dau.add(n);
  }
  if (!dau.size) return false; const con = l => l.some(n => !dau.has(n) && ((n.type === 'text' ? /[^\s\u00a0\u200b-\u200f\ufeff]/.test(n.data) && !['style', 'script'].includes(n.parent?.name) : n.type === 'tag' && n.name === 'img') || (n.children && con(n.children)))); if (!con(goc)) return false;
  const KHUNG = T[0].constructor; for (const n of [...dau]) if (n.name === 'blockquote') dongDau(n, dau, chu);
  for (const n of [...dau]) for (let x = n.prev; x && (x.name === 'br' ? !dau.has(x) /* từ đây trở lên đã có lượt khác xét */ : x.type === 'text' && !x.data.trim()); x = x.prev) if (x.name === 'br') dau.add(x);
  const cha = new Set(); for (const n of dau) if (n.type === 'tag') them(n, 'mm-cu'); else if (n.type === 'text' && n.data.trim()) cha.add(n.parent); for (const c of cha) { const L = c.children; for (let i = 0; i < L.length; i++) if (L[i].type === 'text' && dau.has(L[i]) && L[i].data.trim()) L[i] = Object.assign(new KHUNG('span', { class: 'mm-cu' }, [L[i]]), { parent: c }); } return true;
};

/* ---------- lọc ---------- */
/** Mấy cách tìm và thay dưới đây viết tay vì mẫu chữ thường (regex) phải dò lại tới cuối ở mỗi chỗ mở mà không đóng: 100 KB mã kiểu viết hỏng cố ý là đứng 6 giây */
const boKhuc = (s, mo, dong) => { let ra = '', p = 0, m; mo.lastIndex = 0; while ((m = mo.exec(s))) { const k = s.indexOf(dong, mo.lastIndex); if (k < 0) break; ra += s.slice(p, m.index); p = mo.lastIndex = k + dong.length; } return ra + s.slice(p); };
/** Thay từng url(...) trong mã kiểu bằng f(địa chỉ). Địa chỉ trong ngoặc kép có thể chứa dấu đóng ngoặc. */
const thayUrl = (s, f) => {
  const mo = /url\(\s*/gi, het = /\s*\)/y; let ra = '', p = 0, m; while ((m = mo.exec(s))) {
    const a = mo.lastIndex; let z = s.indexOf(')', a), u = s.slice(a, z); if (z < 0) break; z++; if (/["']/.test(s[a])) { const j = s.indexOf(s[a], a + 1); het.lastIndex = j + 1; if (j > 0 && het.test(s)) { u = s.slice(a, j + 1); z = het.lastIndex; } }
    ra += s.slice(p, m.index) + f(u); p = mo.lastIndex = z;
  } return ra + s.slice(p);
};
const NEN = `html{color-scheme:light;background:#fff;color:#1f1f1f;-webkit-text-size-adjust:100%;text-size-adjust:100%}body{margin:0;padding:14px 16px;font:15px/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;overflow-wrap:break-word}img:not([height]):not([style*="height"]){max-width:100%}pre{white-space:pre-wrap}`;
const SAU = `html,body{height:auto!important;min-height:0!important;max-height:none!important}html{overflow:hidden!important}body{box-sizing:border-box!important;min-width:0!important}.mm-cu{display:none!important}.mm-hien .mm-cu{display:revert!important}html.mm-toi{color-scheme:dark;background:#14161c!important;color:#eceef5}html.mm-toi a{color:#a8bcff}`;
/** Trang đầy đủ quanh phần ruột đã lọc. tb: các thuộc tính của thẻ body */
export const khungTrang = ({ sub, tron, kieu, tb = {}, ruot }) => `<!DOCTYPE html><html lang="vi"${tron ? ' data-tron="1"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(sub || 'Thư')}</title><style>${NEN}</style>${kieu ? `<style>${kieu}</style>` : ''}<style>${SAU}</style></head><body${Object.entries(tb).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${ruot}</body></html>`;
/**
 * html: bản gốc trong thư. r: số dòng của thư, để đặt địa chỉ hình.
 * Trả trang đã lọc, danh sách hình theo đúng số thứ tự trong trang ({u} là hình trên mạng, {c} là hình nằm trong thư), có phần thư cũ không, có phải thư trơn (không màu nền, đổi theo nền tối được) không.
 * ct: lọc để chuyển tiếp cho người khác, là mã lạ dùng đặt dấu. Lọc y như lúc hiện, chỉ khác là mỗi hình thành một dấu mm-<ct>-<số> để lúc gửi thay bằng hình đính kèm hay địa chỉ thật, không gập thư cũ,
 * không để lại địa chỉ nào của app. co: mã những hình trong thư còn lấy được, hình không có trong đó thì bỏ và ghi vào thieu. Khi đó trả từng phần rời: anh (thêm {d} là hình viết thẳng trong mã), kieu, tb, ruot, tron, thieu.
 */
export function locThu(html, { r = 0, sub = '', ct = '', co = [] } = {}) {
  const goc = docHtml(String(html || '').slice(0, 3e6)), anh = [], so = new Map(), con = new Set(co), thieu = new Set(); let kieu = '';
  const hinh = u => {
    u = String(u || '').replace(/[\t\n\r]/g, '').trim(); if (/^data:image\/(png|jpe?g|gif|webp|bmp|avif)[;,]/i.test(u) && !ct) return u; if (u.startsWith('//')) u = `https:${u}`;
    const c = /^cid:(.+)$/i.exec(u); let o; if (ct && /^data:image\/(png|jpe?g|gif|webp|bmp|avif)(;[\w=.-]+)*;base64,/i.test(u)) o = { d: u }; else if (c) { try { o = { c: decodeURIComponent(c[1]) }; } catch { o = { c: c[1] }; } } else if (/^https?:\/\/[^/\s]+/i.test(u) && u.length < 8000) o = { u }; else return ''; if (ct && o.c !== undefined && !con.has(o.c)) { thieu.add(o.c); return ''; }
    const k = o.c ? `c${o.c}` : u; if (!so.has(k)) { if (anh.length >= 600) return ''; so.set(k, anh.length); anh.push(o); } return ct ? `mm-${ct}-${so.get(k)}-` : `/m/${r}/${so.get(k)}`;
  };
  const css = s => thayUrl(boKhuc(boKhuc(String(s), /\/\*/g, '*/').replace(/<!--|-->/g, '').replace(/@(?:import|[\w-]*\\)[^;]*;?/gi, ' ' /* bỏ hẳn thì hai mảnh hai bên có thể ghép thành một @import mới */), /@font-face\s*\{/gi, '}').replace(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, '(max-width:0px)'), u => { const h = hinh(u.replace(/^["']|["']$/g, '')); return h ? `url("${h.replace(/["\\]/g, '')}")` : 'none'; }).replace(/<\/?style/gi, '').replace(/<(?=[/!])/g, '\\3c ') /* mã viết khéo thì bỏ chú thích xong lại ghép ra thẻ đóng style, mã chạy phía sau thành thật */;
  let than = null; const danh = !ct && danhCu(goc.children, sub);
  const di = (l, ra = []) => { for (const n of l) {
    if (n.type === 'text') { n.parent = null; /* chữ lấy ra từ xmp, plaintext mà còn nhớ thẻ cũ thì thư viện in nguyên văn, mã trong đó thành thẻ thật */ ra.push(n); continue; } if (n.type === 'style') { const m = n.attribs.media; if (m && !/^[\w\s():,.-]+$/.test(m)) continue; const t = css(DomUtils.textContent(n)); if (t.trim()) kieu += m && !/^(all|screen)$/i.test(m.trim()) ? `@media ${m}{${t}}\n` : `${t}\n`; continue; } if (n.type !== 'tag') continue;
    let t = n.name; if (t.includes(':')) { di(n.children, ra); continue; } if (BO.has(t)) continue; const a = n.attribs; if (GO.has(t) || !/^[a-z][a-z0-9:-]*$/.test(t)) { di(n.children, ra); continue; }
    if (t === 'body') { than ??= a; di(n.children, ra); continue; } if (t === 'input') { if (!/^image$/i.test(a.type || '')) continue; n.name = t = 'img'; }
    const b = {}; for (const [k, v] of Object.entries(a)) if (GIU.has(k)) b[k] = v; if (b.style) { b.style = css(b.style); if (!b.style.trim()) delete b.style; } if (a.background) { const h = hinh(a.background); if (h) b.style = `background-image:url("${h}");${b.style || ''}`; }
    if (t === 'img') { const W = Number(a.width), H = Number(a.height); if ((a.width && W <= 1) && (a.height && H <= 1)) continue; const h = hinh(a.src || a['data-src']); if (h) b.src = h; else if (!b.alt) continue; if (!ct) { b.loading = anh.length > 12 ? 'lazy' : 'eager'; b.decoding = 'async'; } }
    if (t === 'a' || t === 'area') { const h = String(a.href || '').replace(/[\t\n\r]/g, '').trim(); if (/^(https?:\/\/|mailto:|tel:)/i.test(h)) { b.href = h; if (!ct) { b.target = '_blank'; b.rel = 'noopener noreferrer'; } } }
    n.attribs = b; n.children = di(n.children); ra.push(n);
  } return ra; };
  goc.children = di(goc.children); const thuoc = than || {}, tb = {}; for (const k of ['style', 'class', 'id', 'bgcolor', 'dir', 'lang']) if (thuoc[k]) tb[k] = k === 'style' ? css(thuoc[k]) : thuoc[k]; if (thuoc.background) { const h = hinh(thuoc.background); if (h) tb.style = `background-image:url("${h}");${tb.style || ''}`; }
  const ruot = DomUtils.getOuterHTML(goc.children, { encodeEntities: 'utf8', decodeEntities: true }), coMau = /(?:^|[;{"\s])(?:background(?:-color|-image)?|color)\s*:/i, tron = !coMau.test(kieu) && !tb.bgcolor && !coMau.test(tb.style || '') && !DomUtils.find(n => n.type === 'tag' && (n.name === 'img' || n.attribs.bgcolor || n.attribs.color || coMau.test(n.attribs.style || '')), goc.children, true, 1).length;
  return ct ? { anh, kieu, tb, ruot, tron, thieu: [...thieu] } : { anh, cu: danh, tron, html: khungTrang({ sub, tron, kieu, tb, ruot }) };
}
