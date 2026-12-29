// Soạn thư mới, trả lời tất cả, chuyển tiếp: lọc phần chữ người dùng gõ, gợi ý địa chỉ, giữ thư nháp, rồi giao cho hàng gửi.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loaiHinh } from './goc-thu.mjs';
import { MAT_THU, NANG, noiTep } from './gui.mjs';
import { khungTrang } from './loc-thu.mjs';
import { flat } from './norm.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), NHIEU_DC = 100;
const MAU_DC = /^[^\s@<>"(),;:\\[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p2 = n => String(n).padStart(2, '0'), luc = ts => { const d = new Date(ts + 7 * 36e5); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };

/* ---------- chữ trong thư ---------- */
const CHO = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'br', 'p', 'div', 'span', 'ul', 'ol', 'li', 'a', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre', 'hr']), RONG = new Set(['br', 'hr']), BO_CA = new Set(['script', 'style', 'head', 'title', 'template', 'noscript', 'iframe', 'object', 'svg', 'math']);
const giai = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (u, k) => { if (k[0] !== '#') return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[k.toLowerCase()] ?? u; const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1)); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; });
const TACH = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</gi;
/** Chỉ giữ chữ, bảng, danh sách, đậm nghiêng và liên kết. Mọi thứ khác bỏ, kể cả màu sắc và mã chạy lúc mở, vì chữ có thể dán từ trang lạ. ky: thư nháp thì giữ dấu của khối chữ ký, để mở lại còn biết đâu là chữ ký. */
export function locHtml(s, ky = false) {
  const mo = []; let ra = '', bo = '';
  for (const [u, dong, ten0, tt] of String(s || '').slice(0, 1_000_000).matchAll(TACH)) {
    const ten = ten0?.toLowerCase(); if (bo) { if (ten === bo && dong) bo = ''; continue; }
    if (!ten) { if (!u.startsWith('<!--')) ra += u.replace(/&(?!(?:#x[0-9a-f]+|#\d+|[a-z]+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); continue; }
    if (BO_CA.has(ten)) { if (!dong && !/\/\s*$/.test(tt)) bo = ten; continue; } if (!CHO.has(ten)) continue;
    if (dong) { if (!mo.includes(ten)) continue; for (let x; (x = mo.pop());) { ra += `</${x}>`; if (x === ten) break; } continue; }
    let g = ''; const lay = k => { const m = new RegExp(`(?:^|\\s)${k}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s"'>]+)`, 'i').exec(tt); return m ? giai(m[1].replace(/^["']|["']$/g, '')).trim() : ''; };
    if (ten === 'a') { const h = lay('href'); if (/^(https?:\/\/|mailto:|tel:)/i.test(h)) g = ` href="${esc(h.slice(0, 2000))}"`; } if (ten === 'td' || ten === 'th') for (const k of ['colspan', 'rowspan']) { const n = Number(lay(k)); if (n > 1 && n < 100) g += ` ${k}="${n}"`; }
    if (ky && ten === 'div' && /(?:^|\s)data-ky(?=[\s=/]|$)/i.test(tt)) g = ' data-ky'; ra += `<${ten}${g}>`; if (!RONG.has(ten)) mo.push(ten);
  }
  while (mo.length) ra += `</${mo.pop()}>`; return ra;
}
const KHOI = new Set(['p', 'div', 'ul', 'ol', 'li', 'table', 'tr', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre']);
/** Bản chữ thường của thư, cho máy đọc thư đời cũ và cho app hiện lại */
export function raChu(html) {
  let s = ''; const xuong = () => { if (s && !s.endsWith('\n')) s += '\n'; }, dem = [];
  for (const [u, dong, ten0] of locHtml(html).matchAll(TACH)) {
    const t = ten0?.toLowerCase(); if (!t) { s += giai(u).replace(/[\r\n]+/g, ' '); continue; }
    if (t === 'br') s += '\n'; else if (t === 'hr') { xuong(); s += '--------\n'; } else if (t === 'ul' || t === 'ol') { xuong(); if (dong) dem.pop(); else dem.push(t === 'ol' ? 1 : 0); } else if ((t === 'td' || t === 'th') && dong) s += '\t'; else if (KHOI.has(t)) { xuong(); if (t === 'li' && !dong) s += dem.at(-1) ? `${dem[dem.length - 1]++}. ` : '- '; }
  }
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
}
export const raHtml = chu => esc(chu).replace(/\n/g, '<br>');
/** Khung chữ gửi đi: hộp thư bên kia không có kiểu của app nên phải ghi thẳng vào từng ô */
export const goiHtml = html => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1f1f1f">${html.replace(/<table>/g, '<table style="border-collapse:collapse">').replace(/<(td|th)(?=[ >])/g, '<$1 style="border:1px solid #bbb;padding:4px 8px;vertical-align:top"').replace(/<blockquote>/g, '<blockquote style="margin:0 0 0 8px;padding-left:12px;border-left:2px solid #ccc">').replace(/<p>/g, '<p style="margin:0 0 10px">')}</div>`;

/* ---------- địa chỉ ---------- */
/** Một chuỗi dán vào ô người nhận có thể là nhiều địa chỉ, có hoặc không kèm tên */
export function tachDc(s) {
  const ra = []; for (const u of String(s || '').split(/[;,\n](?=(?:[^"]*"[^"]*")*[^"]*$)/)) { const t = u.trim(); if (!t) continue; const m = /^(.*?)<([^<>]+)>$/.exec(t); ra.push(m ? { ten: m[1].replace(/^\s*"|"\s*$/g, '').trim(), dc: m[2].trim() } : { ten: '', dc: t }); } return ra;
}
/** Bỏ địa chỉ trùng và đổi về một dạng. Địa chỉ sai thì báo rõ sai cái nào. */
export function sachDc(l, chat = true) {
  const co = new Set(), ra = []; for (const x of (Array.isArray(l) ? l : []).slice(0, NHIEU_DC + 1)) { const dc = String(x?.dc || '').trim(), k = dc.toLowerCase(); if (!dc || co.has(k)) continue; if (chat && !MAU_DC.test(dc)) throw LOI(400, `Địa chỉ "${dc.slice(0, 80)}" chưa đúng`); co.add(k); ra.push({ ten: String(x.ten || '').replace(/[\s"<>]+/g, ' ').trim().slice(0, 100), dc: dc.slice(0, 254) }); }
  if (ra.length > NHIEU_DC) throw LOI(400, `Mỗi ô nhiều nhất ${NHIEU_DC} người nhận`); return ra;
}
/** Thay dấu mm-<khoa>-<số>- trong bản gốc bằng địa chỉ hình */
const thayHinh = (g, s, f) => s.replace(new RegExp(`mm-${g.khoa}-(\\d+)-`, 'g'), (u, n) => f(Number(n)));
/** Địa chỉ hình trên mạng đặt được vào mọi chỗ trong thư mà không làm vỡ mã xung quanh */
const sachU = u => u.replace(/["'\\<>()`\s]/g, c => (/['()]/.test(c) ? `%${c.charCodeAt(0).toString(16)}` : encodeURIComponent(c)));
const MAT_BG = 'Bản gốc của thư được chuyển tiếp không còn trên máy chủ nên thư chưa gửi. Mở lại thư này trong Thư nháp để lấy lại.';
const MAY = /^(no-?_?reply|do-?not-?reply|mailer-daemon|postmaster|bounce|notifications?|newsletter|unsubscribe)\b|\+|=|^[0-9a-f-]{20,}@/i;

export class Thu {
  constructor({ kho, hang, hop, tep, gocThu, log = console.log, bao = () => {} }) {
    Object.assign(this, { kho, hang, hop, tep, gocThu, log, bao }); this.so = new Map(); this.moc = 0; this.toi = -1;
    kho.db.exec('CREATE TABLE IF NOT EXISTS thunhap(id TEXT PRIMARY KEY, acc TEXT NOT NULL, luc INTEGER NOT NULL, gui INTEGER NOT NULL DEFAULT 0, x TEXT NOT NULL)');
    hang.giuThem = () => this.kho.q('SELECT x FROM thunhap').all().flatMap(d => { const x = JSON.parse(d.x); return [...(x.tep || []).map(t => t.id), ...(x.bg ? [x.bg.id] : [])]; });
    // App tắt giữa lúc gửi: thư nào đã đi thì bỏ nháp, thư nào chưa thì nháp vẫn còn đó
    for (const d of kho.q("SELECT d.id FROM thunhap d JOIN gui g ON g.id=d.gui WHERE g.st='xong'").all()) kho.q('DELETE FROM thunhap WHERE id=?').run(d.id);
    // Bản cũ để lại: thư hỏng đã sửa trong Thư nháp rồi gửi được, hay nháp đã bỏ, mà lần gửi hỏng vẫn ghi là hỏng. Không dọn thì nó đỏ ngoài danh sách và bấm Gửi lại thành hai thư.
    for (const g of kho.q("SELECT id FROM gui WHERE st='loi' AND json_extract(x,'$.thu.nhap') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM thunhap d WHERE d.id=json_extract(gui.x,'$.thu.nhap') AND d.gui IN (0,gui.id))").all()) { kho.q("UPDATE gui SET st='huy' WHERE id=?").run(g.id); this.boCuoc(g.id); }
  }
  dc(acc) { return this.kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who || ''; }
  hopDuoc(acc) { const c = acc?.[0] === 'm' && this.hop[acc]?.cfg; if (!c) throw LOI(400, 'Hộp thư này chưa nối'); return c; }

  /* ---- gợi ý người nhận ---- */
  /** Đọc dần thư đã về để biết ai hay thư từ với mình. Chỉ đọc phần mới từ lần trước, mỗi nhịp một ít để app không đứng. */
  napSo() {
    const dinh = this.kho.q('SELECT max(r) r FROM msg').get().r || 0; if (dinh === this.toi && !this.dangNap) return Promise.resolve(); // không có tin nào mới
    return this.dangNap ??= (async () => {
      const R = this.kho.q("SELECT r FROM msg INDEXED BY msg_kind WHERE kind='mail' AND r>?").all(this.moc).map(m => m.r).sort((a, b) => a - b), S = this.kho.q("SELECT r,conv,uid,who,self,ts,json_extract(x,'$.to') t,json_extract(x,'$.cc') c FROM msg WHERE r IN (SELECT value FROM json_each(?)) ORDER BY r");
      for (let i = 0; i < R.length; i += 400) {
        const l = S.all(JSON.stringify(R.slice(i, i + 400))); for (const m of l) { const a = m.conv.slice(0, 2); if (!m.self && m.uid) this.gop(a, m.uid, m.who, m.ts, 1); for (const d of [...JSON.parse(m.t || '[]'), ...JSON.parse(m.c || '[]')]) this.gop(a, d, '', m.ts, m.self ? 6 : .3); this.moc = m.r; }
        await new Promise(r => setImmediate(r));
      }
      this.toi = dinh;
    })().finally(() => { this.dangNap = null; });
  }
  gop(acc, dc, ten, ts, diem) { dc = String(dc || '').trim(); if (!MAU_DC.test(dc)) return; const k = dc.toLowerCase(), v = this.so.get(k) || { dc: k, ten: '', ts: 0, diem: 0, acc: new Set() }; v.diem += MAY.test(k) ? diem * .02 : diem; v.acc.add(acc); (v.goc ??= new Set()).add(dc); if (ts >= v.ts) { v.ts = ts; if (ten && ten.toLowerCase() !== k) v.ten = ten; } else if (!v.ten && ten && ten.toLowerCase() !== k) v.ten = ten; v.tim = ` ${flat(v.ten)} ${k}`; this.so.set(k, v); }
  /** Tài khoản này đã xoá hẳn: ai chỉ thư từ với nó thì thôi nhớ */
  quen(acc) { for (const [k, v] of this.so) if (v.acc.delete(acc) && !v.acc.size) this.so.delete(k); }
  /** Người có thư từ với một hộp thư còn trong danh sách */
  nguoiCon() { const cat = this.kho.accCat(), l = [...this.so.values()]; return cat.size ? l.filter(v => [...v.acc].some(a => !cat.has(a))) : l; }
  tenCua(dc) { return this.so.get(String(dc).toLowerCase())?.ten || ''; }
  /** Người hay nhận thư của mình đứng trước, rồi tới người mới thư từ gần đây. n: lấy tối đa n người, lúc đó chưa gõ gì cũng có gợi ý */
  async goiY(q, acc = '', n = 0) {
    await this.napSo(); const w = flat(String(q || '')).split(/\s+/).filter(Boolean), nay = Date.now(), minh = new Set(this.kho.accs().filter(a => a.kind === 'mail').map(a => a.who.toLowerCase())); if (!w.length && !n) return [];
    const diem = v => Math.log2(1 + v.diem) + Math.max(0, 3 - (nay - v.ts) / (60 * 864e5)) + (v.acc.has(acc) ? 1 : 0) + (w.length && v.tim.includes(` ${w[0]}`) ? 2 : 0) - (minh.has(v.dc) ? 3 : 0);
    return this.nguoiCon().filter(v => w.every(x => v.tim.includes(x))).map(v => [diem(v), v]).sort((a, b) => b[0] - a[0]).slice(0, n || 8).map(([, v]) => ({ ten: v.ten, dc: v.dc }));
  }

  /* ---- tên người gửi, chữ ký ---- */
  cai(acc) { const k = this.kho.get(`thu.cai.${acc}`) || {}; return { ten: k.ten ?? this.kho.get(`thu.ten.${acc}`) ?? '', ky: k.ky || '' }; }
  datCai(acc, b) { this.hopDuoc(acc); this.kho.set(`thu.cai.${acc}`, { ten: String(b.ten ?? '').replace(/[\s"<>]+/g, ' ').trim().slice(0, 100), ky: raChu(b.ky) ? locHtml(b.ky).slice(0, 50_000) : '' }); return this.cai(acc); }

  /* ---- mở khung soạn ---- */
  thuCua(r) { const m = this.kho.q("SELECT m.r,m.conv,m.ts,m.who,m.uid,m.self,m.text,m.x FROM msg m WHERE m.r=? AND m.kind='mail'").get(Number(r)); if (!m) throw LOI(404, 'Không thấy thư này'); return { ...m, x: JSON.parse(m.x), acc: m.conv.split(':')[0] }; }
  cuoi(conv) { return this.kho.q("SELECT r FROM msg WHERE conv=? AND kind='mail' ORDER BY ts DESC,r DESC LIMIT 1").get(conv)?.r; }
  /** Thư này trả lời thì gửi cho ai. tca: cả những người cùng nhận */
  nguoiNhan(m, tca) {
    const { x } = m, minh = this.dc(m.acc).toLowerCase(), D = (l, bo = []) => { const co = new Set([minh, ...bo.map(v => v.dc.toLowerCase())]); return (l || []).filter(d => d && !co.has(d.toLowerCase()) && co.add(d.toLowerCase())).map(d => ({ ten: this.tenCua(d), dc: d })); };
    const chinh = m.self ? D(x.to) : [{ ten: m.who && m.who !== m.uid && (!x.rt || x.rt === x.from) ? m.who : this.tenCua(x.rt || x.from), dc: x.rt || x.from }].filter(v => v.dc), toi = chinh.length ? chinh : [{ ten: '', dc: this.dc(m.acc) }]; return { toi, cc: tca ? D([...(m.self ? [] : x.to || []), ...(x.cc || [])], toi) : [] };
  }
  /** Trả lời nhanh thì đi tới ai: thư số tl, không ghi số thì thư cuối. cc: người cùng nhận, để màn hình hiện nút Trả lời tất cả. mat: thư đó không còn trong app. */
  dongNhan(conv, tl = 0) { const r = tl || this.cuoi(conv); if (!r) return null; let m; try { m = this.thuTl(conv, r); } catch { return { r, mat: true, toi: [], cc: [] }; } const a = this.nguoiNhan(m), b = this.nguoiNhan(m, true); return { r, toi: a.toi, cc: b.cc, ...(m.self ? { self: 1 } : { ai: m.who || m.x.from || '' }) }; }
  thuTl(conv, r) { let m; try { m = this.thuCua(r); } catch { /* đã xoá */ } if (m?.conv !== conv) throw LOI(409, MAT_THU); return m; }
  async moi({ acc, r, kieu, toi }) {
    await this.napSo(); if (!r) { this.hopDuoc(acc); return { acc, toi: sachDc(toi, false), cc: [], bcc: [], sub: '', html: '', tep: [], ky: this.cai(acc).ky }; }
    const m = this.thuCua(r), { x } = m, ct = kieu === 'ct', o = { acc: m.acc, toi: [], cc: [], bcc: [], ...(ct ? {} : this.nguoiNhan(m, kieu === 'tca')), sub: ct ? (/^(fwd?|fw):/i.test(x.sub) ? x.sub : `Fwd: ${x.sub}`) : /^re:/i.test(x.sub) ? x.sub : `Re: ${x.sub}`, html: '', tep: [], tl: { r: m.r, kieu: ct ? 'ct' : 'tl' }, trich: this.trich(m, ct).chu.trim(), ky: this.cai(m.acc).ky }; this.hopDuoc(m.acc);
    if (!ct) { const L = this.dau().tl.filter(d => d.r === m.r); o.cu = L.find(d => !d.st || d.st === 'loi') || L[0]; } /* thư này đã có bản trả lời viết dở hay đang hẹn giờ */
    if (ct) o.bg = await this.ghim(m.r); if (ct) for (let i = 0; i < (x.files || []).length; i++) { const f = await this.tep.lay(m.r, i); if (!f) { (o.thieu ??= []).push(x.files[i].name); continue; } o.tep.push(this.hang.ra(this.hang.chep(f.path, f.name || x.files[i].name))); }
    return o;
  }
  /** Phần thư cũ đi kèm ở dưới, là chữ. Chuyển tiếp thì thường đi kèm cả bản gốc (ghim), chữ này là bản cho máy đọc thư chỉ hiện chữ. dau: phần đầu đứng trên bản gốc. */
  trich(m, ct) {
    const { x } = m, ai = m.self ? { ten: this.cai(m.acc).ten, dc: this.dc(m.acc) } : { ten: m.who === m.uid ? '' : m.who, dc: x.from }, nguoi = v => (v.ten ? `${v.ten} <${v.dc}>` : v.dc), ds = l => (l || []).map(d => nguoi({ ten: this.tenCua(d), dc: d })).join(', ');
    if (!ct) { const d = `Vào ${luc(m.ts)}, ${nguoi(ai)} đã viết:`; return { chu: `\n\n${d}\n${m.text.split('\n').map(l => `> ${l}`).join('\n')}`, html: `<br><div>${esc(d)}</div><blockquote>${raHtml(m.text)}</blockquote>` }; }
    const d = ['---------- Thư được chuyển tiếp ----------', `Từ: ${nguoi(ai)}`, `Ngày: ${luc(m.ts)}`, `Tiêu đề: ${x.sub}`, `Tới: ${ds(x.to)}`, ...(x.cc?.length ? [`Cc: ${ds(x.cc)}`] : [])]; return { chu: `\n\n${d.join('\n')}\n\n${m.text}`, dau: `<br><div>${d.map(esc).join('<br>')}</div><br>`, html: `<br><div>${d.map(esc).join('<br>')}</div><br><div>${raHtml(m.text)}</div>` };
  }

  /* ---- bản gốc của thư được chuyển tiếp ---- */
  /** Ghim nguyên bản gốc cùng các hình nằm trong thư vào một thư mục của hàng gửi, để cái hiện trong khung soạn đúng là cái gửi đi, kể cả khi hẹn giờ hay gửi lại.
      Trả { id, n: số hình đi kèm, nang, thieu, dai }, { loi } khi không có bản gốc, null khi thư vốn chỉ có chữ. */
  async ghim(r) {
    const id = crypto.randomBytes(12).toString('hex'), d = path.join(this.hang.dir, id); try {
      const g = await this.gocThu.chuyen(r); if (!g) return null; const { kieu, tb: { bgcolor: b = '', style = '', ...tb }, ruot, khoa, tron, dai } = g, nen = /^#?[0-9a-z]{3,20}$/i.test(b) ? `background-color:${/^[0-9a-f]{6}$/i.test(b) ? '#' : ''}${b};` : '';
      // Thẻ body của thư gốc thành một khung, vì thư mới đã có body riêng
      if (nen || style) tb.style = (nen || /background/i.test(style) ? 'padding:1px 0;' /* nền phủ hết khung */ : '') + nen + style; const than = `<div${Object.entries(tb).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${ruot}</div>`, anh = []; let { thieu } = g, nang = Buffer.byteLength(kieu + than); fs.mkdirSync(d, { mode: 0o700 });
      for (const [n, a] of g.anh.entries()) { if (a.u) { anh.push({ u: a.u }); continue; } const h = a.b || await fs.promises.readFile(a.p), mime = loaiHinh(h), p = path.join(d, String(n)); if (!mime) { anh.push({}); thieu++; continue; } if (a.b) fs.writeFileSync(p, h, { mode: 0o600 }); else noiTep(a.p, p); anh.push({ mime }); nang += h.length; }
      fs.writeFileSync(path.join(d, 'goc.json'), JSON.stringify({ r, khoa, tron, kieu, than, anh, nang, thieu, dai: dai || undefined }), { mode: 0o600 }); return this.tomBg(id);
    } catch (e) { this.hang.xoa(id); if (!e.st) this.log(`[thư] bản gốc để chuyển tiếp: ${e.message}`); return { loi: e.st ? e.message : 'Chưa đọc được bản gốc của thư.', lai: e.st !== 410 || undefined }; }
  }
  docBg(id) { if (!/^[0-9a-f]{24}$/.test(id || '')) return null; const f = path.join(this.hang.dir, id, 'goc.json'); if (!fs.existsSync(f)) return null; if (this.bgGan?.id !== id) try { this.bgGan = { id, g: JSON.parse(fs.readFileSync(f, 'utf8')) }; } catch { return null; } return this.bgGan.g; }
  tomBg(id) { const g = this.docBg(id); return g && { id, n: g.anh.filter(a => a.mime).length, nang: g.nang, thieu: g.thieu || undefined, dai: g.dai }; }
  /** Trang hiện trong khung soạn */
  trangBg(id) { const g = this.docBg(id), f = n => `/m/ct/${id}/${n}`; if (!g) throw LOI(404, 'Bản gốc này không còn trên máy chủ'); return khungTrang({ tron: g.tron, kieu: thayHinh(g, g.kieu, f), ruot: thayHinh(g, g.than, f) }); }
  async hinhBg(id, n) { const a = this.docBg(id)?.anh[n]; if (a?.u) return this.gocThu.mang(a.u); if (!a?.mime) throw LOI(404, 'Không có hình này'); return { b: await fs.promises.readFile(path.join(this.hang.dir, id, String(n))), mime: a.mime }; }
  /** Thư chuyển tiếp lúc gửi: chữ của mình và phần đầu thư cũ (dau), rồi tới bản gốc. Hình nằm trong thư đi kèm thành từng phần riêng, hình trên mạng giữ địa chỉ thật. */
  rap({ bg, dau }) {
    const g = this.docBg(bg); if (!g) throw new Error(MAT_BG); const cid = n => `anh${n + 1}.${g.khoa}@thu`, f = n => { const a = g.anh[n]; return a?.u ? sachU(a.u) : a?.mime ? `cid:${cid(n)}` : ''; }, kieu = thayHinh(g, g.kieu, f);
    return { html: `<!DOCTYPE html><html><head><meta charset="utf-8">${kieu ? `<style>${kieu}</style>` : ''}</head><body>${/\b(body|html)\b[^{}]*\{/i.test(kieu) ? `<div style="background-color:#ffffff">${dau}</div>` : dau}${thayHinh(g, g.than, n => esc(f(n)))}</body></html>`,
      anh: g.anh.flatMap((a, n) => (a.mime ? [{ filename: `anh-${n + 1}.${a.mime.split('/')[1].replace('jpeg', 'jpg').replace('x-icon', 'ico')}`, path: path.join(this.hang.dir, bg, String(n)), cid: cid(n), contentType: a.mime, contentDisposition: 'inline' }] : [])) };
  }

  /* ---- thư nháp ---- */
  dong(id) { const d = this.kho.q('SELECT * FROM thunhap WHERE id=?').get(String(id || '')); return d && { ...d, x: JSON.parse(d.x) }; }
  gon(b) { const acc = String(b.acc || ''); this.hopDuoc(acc); const tl = b.tl?.r ? { r: Number(b.tl.r), kieu: b.tl.kieu === 'ct' ? 'ct' : 'tl' } : null; if (tl && this.thuCua(tl.r).acc !== acc) tl.khac = 1; return { toi: sachDc(b.toi, false), cc: sachDc(b.cc, false), bcc: sachDc(b.bcc, false), sub: String(b.sub || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 500), html: locHtml(b.html, true), tep: [].concat(b.tep || []).slice(0, 20).map(t => this.hang.ra(this.hang.tep(String(t?.id || t)))).filter(Boolean), tl, trich: b.trich !== false, ...(tl?.kieu === 'ct' ? { bg: /^[0-9a-f]{24}$/.test(b.bg?.id || '') ? { id: b.bg.id } : undefined, chiChu: b.chiChu === true || undefined } : {}) }; }
  luu(b) {
    const x = this.gon(b), cu = b.id && this.dong(b.id); if (b.id && !cu) throw LOI(410, 'Thư nháp này đã gửi hoặc đã xoá'); if (cu && this.dangGui(cu)) throw LOI(409, 'Thư này đang gửi'); if (cu?.x.bg && x.tl?.kieu === 'ct' && b.bg === undefined) Object.assign(x, { bg: cu.x.bg, chiChu: cu.x.chiChu }); /* trang cũ mở nháp này ra thì không biết tới bản gốc */ const id = cu?.id || crypto.randomBytes(9).toString('hex'), luc = Date.now();
    this.kho.q('INSERT INTO thunhap(id,acc,luc,x) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET acc=excluded.acc,luc=excluded.luc,x=excluded.x,gui=0').run(id, b.acc, luc, JSON.stringify(x)); this.bao('thunhap', {}); return { id, luc };
  }
  tinhTrang(d) { const g = d.gui && this.kho.q('SELECT st,err,at FROM gui WHERE id=?').get(d.gui); return g && ['cho', 'dang', 'hen', 'loi'].includes(g.st) ? { st: g.st, loi: g.err || undefined, at: g.at, gui: d.gui } : {}; }
  dangGui(d) { return ['cho', 'dang', 'hen'].includes(this.tinhTrang(d).st); }
  ds(acc = '') { const cat = this.kho.accCat(); return this.kho.q("SELECT * FROM thunhap WHERE ?1='' OR acc=?1 ORDER BY luc DESC").all(acc).filter(d => !cat.has(d.acc)).map(d => { const x = JSON.parse(d.x); return { id: d.id, acc: d.acc, luc: d.luc, toi: x.toi, sub: x.sub, chu: raChu(x.html).replace(/\s+/g, ' ').slice(0, 160), tep: x.tep.length, ...this.tinhTrang(d) }; }); }
  dem() { const cat = this.kho.accCat(); return Object.fromEntries(this.kho.q('SELECT acc,count(*) n FROM thunhap GROUP BY acc').all().filter(d => !cat.has(d.acc)).map(d => [d.acc, d.n])); }
  /** Chữ của nháp, bỏ chữ ký, để hiện sau "Nháp:" */
  chuNhap(h) { return raChu(String(h || '').split('<div data-ky')[0].replace(/<[^>]*$/, '')).replace(/\s+/g, ' ').trim().slice(0, 120); }
  /** Cho trang vẽ dấu ngoài danh sách. hong: mỗi hộp có mấy thư gửi hỏng còn nằm trong Thư nháp. tl: thư trả lời viết dở, mới lưu đứng trước, thuộc thư nào của cuộc nào. Cuộc đang ẩn thì không chép chữ. */
  dau() {
    const cat = this.kho.accCat(), hong = {}, tl = []; for (const d of this.kho.q("SELECT d.id,d.acc,g.st,g.at,json_extract(d.x,'$.tl.r') r,json_extract(d.x,'$.tl.kieu') kieu,substr(json_extract(d.x,'$.html'),1,3000) h,json_extract(d.x,'$.tep[0].name') tep FROM thunhap d LEFT JOIN gui g ON g.id=d.gui AND g.st IN ('cho','dang','hen','loi') ORDER BY d.luc DESC,d.rowid DESC").all()) {
      if (cat.has(d.acc)) continue; if (d.st === 'loi') hong[d.acc] = (hong[d.acc] || 0) + 1; if (!d.r || d.kieu === 'ct') continue;
      const c = this.kho.q('SELECT m.conv,c.kin FROM msg m JOIN conv c ON c.id=m.conv WHERE m.r=?').get(d.r); if (c) tl.push({ id: d.id, r: d.r, conv: c.conv, st: d.st || undefined, at: d.st === 'hen' ? d.at : undefined, chu: c.kin > 0 ? '' : this.chuNhap(d.h) || d.tep || '' });
    } return { hong, tl };
  }
  /** Mở lại một thư nháp. Tệp nào không còn trên máy chủ thì nói tên ra. */
  async mo(id) { const d = this.dong(id); if (!d) throw LOI(404, 'Thư nháp này đã gửi hoặc đã xoá'); const con = d.x.tep.filter(t => this.hang.tep(t.id)), m = d.x.tl && this.kho.q("SELECT 1 FROM msg WHERE r=? AND kind='mail'").get(d.x.tl.r) ? this.thuCua(d.x.tl.r) : null, ct = m && d.x.tl.kieu === 'ct', bg = ct ? this.tomBg(d.x.bg?.id) || (this.dangGui(d) ? undefined : await this.ghim(m.r)) : undefined; return { id: d.id, acc: d.acc, ...d.x, bg, tl: m && d.x.tl, tep: con, thieu: d.x.tep.filter(t => !con.includes(t)).map(t => t.name), chuTrich: m ? this.trich(m, ct).chu.trim() : '', ...this.tinhTrang(d) }; }
  bo(id) { const d = this.dong(id); if (!d) return { ok: true }; if (this.dangGui(d)) throw LOI(409, 'Thư này đang gửi, huỷ gửi trước đã'); if (d.gui) { this.kho.q("UPDATE gui SET st='huy' WHERE id=? AND st='loi'").run(d.gui); this.boCuoc(d.gui); } for (const t of d.x.tep) this.hang.xoa(t.id); this.hang.xoa(d.x.bg?.id); this.kho.q('DELETE FROM thunhap WHERE id=?').run(d.id); this.bao('thunhap', {}); return { ok: true }; }

  /* ---- gửi ---- */
  /** Trả lời nhanh ở ô dưới thư: cho người gửi, hoặc cho tất cả, kèm phần thư cũ như mọi hộp thư khác. tl: số của thư đang trả lời */
  nhanh(conv, text, tca, tl = 0) {
    const r = tl || this.cuoi(conv); if (!r) throw new Error('Không có thư để trả lời'); const m = this.thuTl(conv, r), tr = this.trich(m), ky = this.cai(m.acc).ky, k = ky ? { chu: `\n\n${raChu(ky)}`, html: `<br><br>${ky}` } : { chu: '', html: '' };
    return { ...this.nguoiNhan(m, tca), bcc: [], sub: /^re:/i.test(m.x.sub) ? m.x.sub : `Re: ${m.x.sub}`, chu: text + k.chu + tr.chu, html: goiHtml(raHtml(text) + k.html + tr.html), mid: this.ma(m.acc), tl: m.x.mid, refs: m.x.refs || [] };
  }
  ma(acc) { return `<${crypto.randomUUID()}@${this.dc(acc).split('@')[1] || 'mot-moi.local'}>`; }
  gui(b) { const { id } = this.luu(b); try { return this.gui1(id, b); } catch (e) { if (!b.id) this.kho.q('DELETE FROM thunhap WHERE id=?').run(id); throw e; } }
  gui1(id, b) {
    const d = this.dong(id), { x } = d, c = this.hopDuoc(d.acc); if (!c.smtp) throw LOI(400, 'Hộp thư này chưa khai máy chủ gửi, ngắt rồi nối lại để khai thêm.');
    const toi = sachDc(x.toi), cc = sachDc(x.cc), bcc = sachDc(x.bcc); if (!toi.length && !cc.length && !bcc.length) throw LOI(400, 'Chưa có người nhận');
    const m = x.tl && this.thuCua(x.tl.r), tr = m && x.trich ? this.trich(m, x.tl.kieu === 'ct') : { chu: '', html: '' }, chu = raChu(x.html); if (!chu && !tr.chu && !x.tep.length && !x.sub) throw LOI(400, 'Thư trống');
    const co = [...(b.tep || [])].length; if (co > x.tep.length) throw LOI(400, 'Có tệp không còn trên máy chủ, đính kèm lại giúp.');
    const goc = m && x.trich && x.bg && !x.chiChu ? this.docBg(x.bg.id) : null; if (m && x.trich && x.bg && !x.chiChu && !goc) throw LOI(409, MAT_BG);
    if (goc) { const tong = x.tep.reduce((a, t) => a + t.size, 0) + goc.nang, muc = this.hang.muc(d.acc).mb * 1048576; if (tong > muc) throw LOI(400, `Tệp và ảnh trong thư cộng lại ${(Math.ceil(tong / 104857.6) / 10).toLocaleString('vi-VN')} MB, mỗi thư chỉ gửi được tới ${NANG(muc)}. Bớt tệp hoặc bấm Chỉ gửi chữ.`); }
    const mid = this.ma(d.acc), noi = m && !x.tl.khac ? m : null, zid = crypto.createHash('sha1').update(mid).digest('hex').slice(0, 20), conv = noi ? noi.conv : `${d.acc}:2:${zid}`;
    if (!noi) this.kho.setConv({ acc: d.acc, zid, type: 2, name: x.sub || '(không có tiêu đề)' });
    try {
      const g = this.hang.xepThu(conv, (chu + tr.chu).trim(), { nhap: id, toi, cc, bcc, sub: x.sub, html: goiHtml(x.html.replaceAll('<div data-ky>', '<div>') + tr.html), ...(goc ? { bg: x.bg.id, dau: goiHtml(x.html + tr.dau) } : {}), mid, moi: noi ? undefined : 1, ...(noi ? { tl: noi.x.mid, refs: noi.x.refs || [] } : {}) }, x.tep.map(t => t.id), b.at);
      this.kho.q('UPDATE thunhap SET gui=? WHERE id=?').run(g.id, id); this.bao('thunhap', {});
      // Bản hỏng lần trước của chính thư này: đã gửi bản mới thì thôi báo đỏ, không để bấm Gửi lại thành hai thư
      for (const l of this.kho.q("SELECT id,conv FROM gui WHERE st='loi' AND id<>? AND json_extract(x,'$.thu.nhap')=?").all(g.id, id)) { this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(l.id); this.boCuoc(l.id); this.bao('gui', { id: l.id, st: 'huy', conv: l.conv }); }
      return { ...g, nhap: id, conv };
    } catch (e) { if (!noi) this.xoaCuocTrong(conv); throw e; }
  }
  /** Nháp đã sửa sau lần gửi hỏng thì dòng đỏ cũ không được gửi nữa, kẻo đi đúng bản chưa sửa */
  chanCu(guiId) { const n = this.hang.dong(guiId)?.x.thu?.nhap, d = n && this.dong(n); if (d && d.gui !== Number(guiId)) throw LOI(409, 'Thư này đã sửa trong Thư nháp. Mở Thư nháp để gửi bản đã sửa, bản cũ không gửi nữa.'); }
  xoaCuocTrong(conv) { if (!this.kho.q('SELECT 1 FROM msg WHERE conv=? LIMIT 1').get(conv)) this.kho.q('DELETE FROM conv WHERE id=? AND last_ts=0').run(conv); }
  boCuoc(guiId) { const g = this.hang.dong(guiId); if (g?.x.thu?.moi) this.xoaCuocTrong(g.conv); }
  /** Hàng gửi báo về: đi rồi thì bỏ nháp, huỷ thì nháp còn nguyên để sửa tiếp */
  theo({ id, st }) {
    if (!['cho', 'xong', 'huy', 'bo', 'loi', 'hen'].includes(st)) return; const d = this.kho.q('SELECT id,x FROM thunhap WHERE gui=?').get(id); if (!d) return;
    if (st === 'xong') { this.hang.xoa(JSON.parse(d.x).bg?.id); this.kho.q('DELETE FROM thunhap WHERE id=?').run(d.id); } else if (st === 'huy' || st === 'bo') { this.boCuoc(id); this.kho.q('UPDATE thunhap SET gui=0 WHERE id=?').run(d.id); } this.bao('thunhap', {});
  }
}
