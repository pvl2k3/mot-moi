// Việc do bot ghi chỉ có tên cuộc trò chuyện và câu gốc, không có mã. Tên thì dễ nhầm người: "Dang Tien" và "Đặng Tiền" là hai người,
// nhiều người trùng tên, có người app gọi theo danh bạ còn bot gọi theo tên Zalo. Nên dò câu gốc trước, trúng luôn tin gốc; dò không ra mới theo tên, đúng từng dấu.
import { flat, words } from './norm.mjs';

const NGAY = 864e5, GIO = 36e5, NHUONG = () => new Promise(r => setImmediate(r));
const nfc = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
export const tenGoc = s => String(s || '').replace(/^\[[^\]]*\]\s*/, '').trim();
/** Đổi tên, đổi câu gốc thì dò lại */
export const khoaViec = v => { let h = 5381; for (const c of `${tenGoc(v.conv)}|${v.from || ''}|${v.quote || ''}`) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
/** Câu gốc hay gộp mấy tin, có khi kèm tên người nói: tách ra từng khúc đủ dài để dò */
const khuc = q => String(q || '').split(/\s*(?:\/\/|\||…|\.{3,}|\n|\s\/\s|→|\[[^\]]*\]|["“”])\s*/).flatMap(s => { s = s.replace(/^(?:\d{1,2}[:h]\d{2}\s*)?/, '').trim(); const m = /^[^:]{2,40}:\s*(.+)$/.exec(s); return m ? [m[1], s] : [s]; }).map(s => words(s)).filter(w => w.length >= 3 && w.join('').length >= 8).sort((a, b) => b.length - a.length).slice(0, 5);

export class GocViec {
  constructor(kho, acc) { Object.assign(this, { kho, acc }); }
  /** Tên cuộc trò chuyện, tên người trong danh bạ: nạp một lần cho cả lượt dò */
  nap() {
    const { kho, acc } = this, dung = new Map(), gan = new Map(), dua = (M, k, id) => { if (k) (M.get(k) || M.set(k, new Set()).get(k)).add(id); }, co = new Set();
    for (const c of kho.q('SELECT id,name,norm FROM conv WHERE acc=?').all(acc)) { co.add(c.id); dua(dung, nfc(c.name), c.id); dua(gan, flat(c.name).trim(), c.id); }
    for (const t of kho.q('SELECT uid,name FROM ten WHERE acc=?').all(acc)) { const id = `${acc}:0:${t.uid}`; if (co.has(id)) for (const n of kho.ng.moiTen(acc, t.uid)) { dua(dung, nfc(n), id); dua(gan, flat(n).trim(), id); } } // bot gọi theo tên Zalo gốc, app gọi theo tên chủ đặt
    this.dung = dung; this.gan = gan; return this;
  }
  /** Chỉ một cuộc mang đúng tên này thì lấy luôn, khỏi dò */
  motTen(ten) { const s = this.dung.get(nfc(ten)); return s?.size === 1 ? [...s][0] : null; }
  theoCau(v) {
    const { kho, acc } = this, cn = tenGoc(v.conv), t0 = v.createdAt || Date.now(), D = this.dung.get(nfc(cn)), G = this.gan.get(flat(cn).trim()), ai = nfc(v.from), aiF = flat(v.from).trim(); let hay = null;
    for (const w of khuc(v.quote)) for (const n of new Set([Math.min(w.length, 12), Math.min(w.length, 5)])) {
      const m = `norm:"${w.slice(0, n).join(' ')}"`; if (kho.q('SELECT count(*) n FROM tim WHERE tim MATCH ?').get(m).n > 4000) continue;
      const L = kho.q('SELECT m.r,m.conv,m.ts,m.who,m.uid,c.name FROM tim CROSS JOIN msg m ON m.r=tim.rowid CROSS JOIN conv c ON c.id=m.conv WHERE tim MATCH ? AND c.acc=? AND m.del=0 AND m.ts<=? AND m.ts>=? ORDER BY +m.ts DESC LIMIT 60').all(m, acc, t0 + 2 * GIO, t0 - 45 * NGAY);
      for (const x of L) { const T = [x.who, ...(x.uid && x.who ? kho.ng.moiTen(acc, x.uid) : [])], la = (n, f) => (n && T.some(t => nfc(t) === n) ? 2 : f && T.some(t => flat(t).trim() === f) ? 1 : 0), d = (D?.has(x.conv) ? 5 : G?.has(x.conv) ? 2 : 0) + la(nfc(cn), flat(cn).trim()) * 2 + [0, 1, 3][la(ai, aiF)] + (n >= 5 ? 1 : 0) + (x.ts > t0 - 3 * NGAY ? 1 : 0); if (d >= 3 && (!hay || d > hay.d)) hay = { d, conv: x.conv, r: x.r }; }
      if (hay) return hay;
    } return null;
  }
  /** Không thấy câu gốc: theo tên, và cuộc đó phải có tin quanh lúc ghi việc */
  theoTen(v) {
    const cn = tenGoc(v.conv), t0 = v.createdAt || Date.now(), co = id => this.kho.q('SELECT max(ts) t FROM msg WHERE conv=? AND ts BETWEEN ? AND ?').get(id, t0 - 5 * NGAY, t0 + GIO).t || 0, chon = (S, chac) => { const L = [...(S || [])]; if (chac && L.length === 1) return L[0]; const l = L.map(id => ({ id, t: co(id) })).filter(x => x.t).sort((a, b) => b.t - a.t); return chac || l.length === 1 ? l[0]?.id : null; };
    return chon(this.dung.get(nfc(cn)), true) || chon(this.gan.get(flat(cn).trim()), false) || null;
  }
  mot(v) { const g = v.quote && this.theoCau(v); return g ? { conv: g.conv, r: g.r } : { conv: this.theoTen(v) || '', r: 0 }; }
  /** Bot gọi "Văn An", app gọi "Nguyễn Văn An". Việc nào dò không ra mà từ hai việc khác cùng tên gọi đó đều trúng tin gốc ở đúng một cuộc thì là cuộc đó. */
  bietDanh(its, N) { const M = new Map(); for (const v of its) { const g = N[v.id]; if (g?.conv && g.r) { const k = nfc(v.conv); (M.get(k) || M.set(k, []).get(k)).push(g.conv); } } return v => { const l = M.get(nfc(v.conv)); return l?.length > 1 && l.every(c => c === l[0]) ? l[0] : ''; }; }
  /** Dò cho mọi việc chưa có, việc đang mở trước. Trả số việc đổi. Không thấy thì hôm sau dò lại. Việc đã đóng thì dò thong thả, không giành máy với người đang dùng. */
  async chay(its, dung = () => false, nghi = 120) {
    const { kho } = this, N = kho.get('viec.noi', {}), t = Date.now(), can = its.filter(v => { const g = N[v.id]; return tenGoc(v.conv) && (!g || g.k !== khoaViec(v) || (!g.conv && v.status === 'open' && t - g.t > 20 * GIO)); }).sort((a, b) => (b.status === 'open') - (a.status === 'open') || b.id - a.id); if (!can.length) return 0; this.nap(); let n = 0, i = 0;
    const ghi = () => kho.tx(() => { const cu = kho.get('viec.noi', {}), co = new Set(its.map(v => String(v.id))); for (const id in cu) if (!co.has(id)) delete cu[id]; for (const [id, g] of doi) { cu[id] = g; kho.q('UPDATE viec SET conv=?,r=? WHERE id=?').run(g.conv || null, g.r || null, `bot:${id}`); } kho.set('viec.noi', cu); doi.clear(); }), doi = new Map();
    for (const v of can) { await (v.status === 'open' ? NHUONG() : new Promise(r => setTimeout(r, nghi))); if (dung()) break; const g = this.mot(v); doi.set(v.id, { k: khoaViec(v), conv: g.conv, r: g.r, t }); n++; if (++i % 60 === 0 || (v.status === 'open' && can[i]?.status !== 'open')) { ghi(); kho.emit('viec'); } }
    if (!dung()) { const M = { ...kho.get('viec.noi', {}), ...Object.fromEntries(doi) }, ten = this.bietDanh(its, M); for (const v of can) { const g = M[v.id], conv = g && !g.conv && ten(v); if (conv) doi.set(v.id, { ...g, conv }); } }
    if (doi.size) { ghi(); kho.emit('viec'); } return n;
  }
}
