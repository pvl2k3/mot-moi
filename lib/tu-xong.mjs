// Tự nhận ra việc đã xong từ tin mới. Hai bước cho đỡ tốn hạn mức mà vẫn chắc:
//   quét: bản nhỏ đọc tin mới một lần, chỉ ra việc nào có tin đụng tới;
//   soát: bản mạnh mở hồ sơ từng việc đó (tin trước sau, việc đã đóng liên quan) rồi mới kết luận, phải dẫn được tin làm căn cứ.
// Ngoài xong hay chưa còn hỏi thêm: bước nêu trong bản nhắc xong chưa, đang tới lượt ai, ngày hẹn có đổi không.
// Gửi bill xong thì phần của mình đã hết, còn đợi kế toán chuyển tiền: việc rời khỏi danh sách phải làm, nằm ở "Đang chờ người khác", có người hỏi lại thì tự quay về.
// Chỉ đánh dấu trong app, không ghi gì sang bot. Người dùng mở lại thì từ đó chỉ xét tin mới hơn.
import { flat, gio, gioThu, laBao, motBan, ngay, words } from './norm.mjs';
import { maViec } from './viec.mjs';

const PHUT = 6e4, GIO = 36e5, NGAY = 864e5, CHAC = 85, NGHI = 55, LUOT = 70, IM = 10 * NGAY;
/** Đổi luật xét thì tăng số này: mọi hồ sơ được hỏi lại một lần */
export const BAN = 2;
const LANM = 'Cùng một chuyện mà nhiều tin nói khác nhau (ngày giao, giá, số lượng) thì tin mới hơn thay tin cũ. Một bên báo ngày, báo giá, đề nghị một cách làm, sau đó không ai phản đối hay đổi khác thì coi như đã chốt theo tin đó. "Mai", "thứ 3 tuần sau" thì tính theo ngày GỬI của tin đó.';
const NHUONG = () => new Promise(r => setImmediate(r));
const json = s => { const m = /\{[\s\S]*\}/.exec(s); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } }, gon = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trim()}…` : s; }, M = x => [].concat(x ?? []);
/** Trợ lý thỉnh thoảng đóng thừa một dấu ngoặc ở giữa, cả cục JSON hỏng theo. Khi đó nhặt từng khối { … } đọc được, thiếu việc nào thì việc đó để lần sau. */
export const nhatK = s => {
  const k = json(s)?.k; if (Array.isArray(k)) return k; const ra = []; s = String(s);
  for (const m of s.matchAll(/\{\s*"v"\s*:/g)) { let sau = 0, chu = false; for (let i = m.index; i < s.length; i++) { const c = s[i]; if (chu) { if (c === '\\') i++; else if (c === '"') chu = false; continue; } if (c === '"') chu = true; else if (c === '{' || c === '[') sau++; else if ((c === '}' || c === ']') && --sau === 0) { try { ra.push(JSON.parse(s.slice(m.index, i + 1))); } catch { /* khối này hỏng hẳn */ } break; } } }
  return ra.length ? ra : null;
};
const NHAN = { photo: 'ảnh', file: 'tệp', video: 'video', voice: 'tin thoại', card: 'danh thiếp', loc: 'vị trí', link: 'link', poll: 'bình chọn', mail: 'thư', call: 'gọi', note: 'nhắc hẹn' };
/** Chữ viết tắt ngành nghề hay gặp, không phải tên riêng */
const CHUNG = new Set('ncc po hstt bbgh hd vat pccc cv cxv kt pkt bch hs bg dn dntt ddh bill tt bb nt ok zalo mail pdf excel usd vnd tp hcm'.split(' '));
/** Tên riêng và mã trong tên việc: "Chốt Sao Xanh và hoá đơn Mộc Trà, KHU7.12" → Sao Xanh, Mộc Trà, KHU7.12 */
export const tenRieng = t => {
  t = String(t || '').normalize('NFC'); const o = [];
  for (const m of t.matchAll(/\p{Lu}[\p{L}\p{N}.\-/]*(?:\s+\p{Lu}[\p{L}\p{N}.\-/]*)*/gu)) { let w = m[0].replace(/[.\-/]+$/, '').split(/\s+/); if (m.index === 0 && /^\p{Lu}\p{Ll}/u.test(w[0]) && !(w.length === 2 && !/\s/.test(t.slice(m[0].length, m[0].length + 1)))) w = w.slice(1); w = w.filter(x => !CHUNG.has(flat(x))); if (w.length && w.join('').length >= 3) o.push(w.join(' ')); }
  for (const m of t.matchAll(/\d[\d.,]{4,}\d/g)) o.push(m[0]); return [...new Set(o)].slice(0, 6);
};

/** Lượt quét của bot hay ghi giờ vào tên việc: "18/12 07:52 đã gửi bill". Trả các mốc giờ đó, mới nhất trước, để lấy đúng tin lúc ấy ra làm căn cứ. */
export const gioTrong = (s, nay) => [...new Set([...String(s || '').matchAll(/(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/\d{4})?,?\s+(\d{1,2})[:h](\d{2})(?!\d)/g)].flatMap(([, d, m, h, p]) => { const nam = new Date(nay + 7 * GIO).getUTCFullYear(), N = y => { const t = Date.parse(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${p}:00+07:00`); return Number.isNaN(t) ? [] : t > nay + NGAY ? null : [t]; }; return N(nam) || N(nam - 1) || []; }))].sort((a, b) => b - a);

export class TuXong {
  /** tro: TroLy, để dùng chung bản nhỏ, bản mạnh và cách xưng hô. yen: tin phải im bao lâu mới đọc, vì người ta hay nhắn liền mấy tin */
  constructor({ kho, viec, tro, claude, luat = '', log = console.log, bao = () => {}, nay = Date.now, yen = 90_000 }) { Object.assign(this, { kho, viec, tro, claude, luat, log, bao, nay, yen }); this.lan = 0; this.han = 0; this.hoan = new Map(); }
  get bat() { return !this.tat && !!this.claude?.co && this.kho.get('xong.ai', true); }
  loi(e) { this.han = this.nay() + (e.han ? 30 : 5) * PHUT; this.log(`[việc đã xong] ${e.message}`); }
  /** Việc đáng soát hằng ngày: trợ lý nêu ra, đang nằm trong Làm trước, tới hạn hoặc quá hạn. Sau đó tới các việc còn lại, việc lâu chưa soát đi trước. */
  gap() { const t = ngay(this.nay()), k = new Set((this.kho.get('nhac')?.quyet || []).map(q => q.id)), lan = new Map(this.kho.q('SELECT id,lan FROM viecx').all().map(x => [x.id, x.lan])), uu = v => (k.has(v.id) ? 0 : v.id.startsWith('tl:') || (v.due && v.due <= t) ? 1 : 2); return this.viec.mo().map(v => ({ v, u: uu(v), l: lan.get(v.id) || 0 })).sort((a, b) => a.u - b.u || a.l - b.l).map(x => x.v); }

  /* ---------- quét tin mới ---------- */
  dong1(m, n = 170) { const x = JSON.parse(m.x), chu = m.kind === 'text' ? '' : this.kho.q('SELECT text FROM chu WHERE r=?').get(m.r)?.text; return `${laBao(m) ? 'THÔNG BÁO CỦA ỨNG DỤNG' : m.self ? 'CHỦ' : m.who || 'HỌ'}: ${[NHAN[m.kind] ? `[${NHAN[m.kind]}${x.name ? ` ${gon(x.name, 80)}` : ''}]` : '', m.text === x.name ? '' : gon(m.kind === 'mail' ? `${x.sub || ''}. ${m.text}` : m.text, m.kind === 'mail' ? n * 2 : n), chu ? `{chữ bên trong: ${gon(chu, n * 1.6)}}` : ''].filter(Boolean).join(' ')}`; }
  /** Tin về từ lần đọc trước, gom theo cuộc trò chuyện. Nhóm mà chủ không nói gì và không dính việc nào thì bỏ qua. */
  tinMoi(r0, r1, V) {
    const { kho } = this, t = this.nay(), dinh = new Set(V.flatMap(v => [v.conv, ...(v.src || []).map(s => s.conv)]).filter(Boolean)), C = new Map();
    for (const m of kho.db.prepare(`SELECT m.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,c.name,c.type FROM msg m JOIN conv c ON c.id=m.conv JOIN acc a ON a.id=c.acc WHERE m.r>? AND m.r<=? AND m.ts>? AND c.ai=1 AND c.kin=0 AND a.ai=1 AND c.quiet=0 AND m.del=0 AND m.kind NOT IN ('undo','sticker') ORDER BY m.ts,m.r`).all(r0, r1, t - 3 * NGAY)) if (!laBao(m)) (C.get(m.conv) || C.set(m.conv, []).get(m.conv)).push(m);
    const noi = kho.q('SELECT 1 FROM msg WHERE conv=? AND self=1 AND ts>? LIMIT 1'), L = [];
    for (const [conv, l] of C) { const nhom = l[0].type === 1, tele = 'tfw'.includes(conv[0]); if (nhom && !dinh.has(conv) && (!noi.get(conv, t - (tele ? 3 : 14) * NGAY) || (tele && l.length > 80))) continue; L.push({ conv, l: l.slice(-60), uu: dinh.has(conv) ? 0 : nhom ? 2 : 1 }); }
    const giu = new Set(motBan(L.flatMap(c => c.l))); for (const c of L) c.l = c.l.filter(m => giu.has(m));
    return L.filter(c => c.l.length).sort((a, b) => a.uu - b.uu || b.l.at(-1).ts - a.l.at(-1).ts);
  }
  /** nghi: ít nhất bao nhiêu phút từ lần trước. Trả số việc đã đóng. */
  async quet(nghi = 10) {
    const { kho } = this, t = this.nay(); if (this.dang || !this.bat || t < this.han || t - this.lan < nghi * PHUT) return 0; const V = this.viec.mo().slice(0, 220); this.lan = t; if (!V.length) return 0;
    // dấu + để đi ngược từ tin mới nhất, vài dòng là gặp; không có nó thì SQLite xếp lại cả triệu tin theo giờ, app đứng gần chục giây
    const r1 = kho.q('SELECT r FROM msg WHERE +ts<=? ORDER BY r DESC LIMIT 1').get(t - this.yen)?.r || 0, r0 = kho.get('xong.r') ?? (kho.q('SELECT min(+r) r FROM msg WHERE ts>?').get(t - 2 * NGAY).r || r1 + 1) - 1; if (r1 <= r0 && !this.hoan.size) return 0;
    const L = r1 > r0 ? this.tinMoi(r0, r1, V) : []; if (!L.length && !this.hoan.size) { kho.set('xong.r', r1); kho.set('xong.lan', t); return 0; } this.dang = true;
    const goi = new Map(); try {
      const T = []; let lo = [], dai = 0; const Lo = [];
      for (const c of L) { const dau = kho.q("SELECT r,conv,ts,who,self,kind,text,x FROM msg WHERE conv=? AND r<=? AND ts<=? AND del=0 AND kind NOT IN ('undo','sticker') ORDER BY ts DESC,r DESC LIMIT 3").all(c.conv, r0, c.l[0].ts).reverse(), s = []; for (const m of dau) s.push(`  ${this.dong1(m, 110)}`); for (const m of c.l) { T.push(m); s.push(`[${T.length}] ${this.dong1(m)}`); } const k = `~ ${c.l[0].type === 1 ? 'Nhóm' : c.l[0].type === 2 ? 'Thư' : 'Riêng'} ${gon(c.l[0].name, 60)}, từ ${gio(c.l[0].ts)}\n${s.join('\n')}`; if (dai + k.length > 40_000 && lo.length) { Lo.push(lo); lo = []; dai = 0; } lo.push(k); dai += k.length; } if (lo.length) Lo.push(lo);
      const theo = new Map(V.map(v => [maViec(v.id).toUpperCase(), v])), ds = V.map(v => `${maViec(v.id)} | ${gon(v.title, 130)}${v.who ? ` | ${gon(v.who, 30)}` : ''}${v.convname && v.convname !== v.who ? ` | ở ${gon(v.convname, 40)}` : ''}${v.due ? ` | hạn ${v.due}` : ''}`).join('\n');
      for (const l of Lo.slice(0, 6)) {
        const r = await this.claude.hoi({ model: this.tro.nhanh, suc: 'low', han: 90_000, system: `Bạn dò xem tin mới có làm việc nào của ${this.tro.goi} xong chưa. Người này gọi là CHỦ. ${this.luat} Chỉ trả về một JSON, không giải thích.`,
          prompt: `Bây giờ ${gio(t)}.\n\nVIỆC ĐANG MỞ (số việc | tên việc | người giao | ở đâu | hạn):\n${ds}\n\nTIN MỚI, dòng có số trong ngoặc vuông là tin mới, dòng thụt vào là tin trước đó cho dễ hiểu:\n${l.join('\n\n')}\n\nChọn mọi việc mà tin mới có đụng tới, cụ thể là một trong các trường hợp:\n- đã xong, xong một phần, bị huỷ hoặc không cần làm nữa. Ví dụ: bên bán báo đã nhận tiền; CHỦ trả lời "ok" khi được hỏi duyệt; hàng đã giao, có người nhận; người giao nói thôi khỏi.\n- CHỦ vừa làm phần của mình: gửi bill, gửi tệp, gửi báo giá, trả lời câu được hỏi, chuyển cho kế toán.\n- có người trả lời, hỏi lại, hối CHỦ hoặc trả hồ sơ về việc đó.\n- ngày giao, ngày hẹn, giá đổi khác.\n Một chuyện thường xong ở cuộc trò chuyện khác nơi giao việc, nên so theo tên đối tác, tên hàng, số tiền, mã đơn. Thà đưa dư, sẽ có người xét lại.\nTrả về {"k":[["số việc",[số tin làm chứng]], ...]}, không có thì {"k":[]}.` });
        const k = json(r.text)?.k; if (!Array.isArray(k)) throw new Error('trả về sai dạng'); for (const x of k) { const v = theo.get(String(x?.[0] ?? '').replace('#', '').trim().toUpperCase()), rs = M(x?.[1]).map(i => T[Number(i) - 1]?.r).filter(Boolean); if (v && rs.length) goi.set(v.id, [...(goi.get(v.id) || []), ...rs]); }
      }
      // Việc vừa xét chưa lâu thì gom lại đợi thêm tin, một cuộc đang nhắn qua nhắn lại mà lần nào cũng xét thì tốn hạn mức vô ích
      for (const [id, rs] of this.hoan) goi.set(id, [...new Set([...rs, ...(goi.get(id) || [])])]); this.hoan.clear(); const vua = new Map(kho.q('SELECT id,lan FROM viecx WHERE lan>?').all(t - 25 * PHUT).map(x => [x.id, x.lan])), xet = [...goi.keys()].filter(id => { if (!vua.has(id)) return true; this.hoan.set(id, goi.get(id)); return false; }); for (const id of xet.splice(16)) this.hoan.set(id, goi.get(id));
      const n = xet.length ? await this.xet(xet, goi) : 0; kho.set('xong.r', Math.max(r0, r1)); kho.set('xong.lan', t); this.log(`[việc đã xong] đọc ${T.length} tin ở ${L.length} cuộc, ${goi.size} việc có dấu hiệu, đóng ${n}`); this.bao(); return n;
    } catch (e) { for (const [id, rs] of goi) this.hoan.set(id, rs); this.loi(e); return 0; } finally { this.dang = false; }
  }

  /* ---------- soát từng việc ---------- */
  /** Soát các việc gấp. Hồ sơ không có gì mới so với lần soát trước thì khỏi hỏi lại. */
  async soat() { if (this.dang || !this.bat || this.nay() < this.han) return 0; this.dang = true; try { const n = await this.xet(this.gap().slice(0, 120).map(v => v.id)); this.kho.set('xong.soat', this.nay()); this.kho.set('xong.ban', BAN); this.log(`[việc đã xong] soát hết việc đang mở, đóng ${n}`); this.bao(); return n; } catch (e) { this.loi(e); return 0; } finally { this.dang = false; } }
  /** Việc khác có dính tới việc này: cùng tên riêng hiếm gặp, hoặc trùng nhiều chữ hiếm */
  lien(v, ds, n) {
    if (!this.df || this.dfLuc < this.nay() - GIO) { this.df = new Map(); const T = this.kho.q('SELECT title FROM viec').all(); this.dfN = T.length || 1; this.dfLuc = this.nay(); for (const x of T) for (const w of new Set(words(x.title))) this.df.set(w, (this.df.get(w) || 0) + 1); }
    const nang = w => (w.length < 2 ? 0 : Math.log((this.dfN + 1) / (this.df.get(w) || 1))), A = new Set(words(v.title)), tong = [...A].reduce((s, w) => s + nang(w), 0) || 1, R = tenRieng(v.title).map(x => ` ${words(x).join(' ')} `);
    return ds.map(x => { const s = ` ${words(`${x.title} ${x.who || ''} ${x.convname || ''}`).join(' ')} `, B = new Set(words(x.title)); let d = 0; for (const w of A) if (B.has(w)) d += nang(w); return { x, d: d / tong + (R.some(k => s.includes(k)) ? .4 : 0) + (x.conv && x.conv === v.conv ? .1 : 0) }; }).filter(x => x.d >= .4).sort((a, b) => b.d - a.d).slice(0, n).map(x => x.x);
  }
  /** Một hồ sơ phải tìm tới 4 tên riêng trong cả kho, 40 việc là hơn trăm lượt tìm. Trước mỗi lượt nhường cho người đang dùng app, làm liền một mạch thì app đứng gần chục giây. */
  async hoSo(v, rs = [], dong = [], mo = [], nho = new Map()) {
    const { kho } = this, t = this.nay(), z = kho.q('SELECT hk,mo FROM viecx WHERE id=?').get(v.id) || {}, buoc = kho.get('nhac')?.quyet?.find(q => q.id === v.id), goc = Math.min(v.created || t, ...(v.src || []).map(s => s.ts)), tu = Math.max(t - 30 * NGAY, goc - 6 * GIO), G = new Map(), S = "SELECT m.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,c.name,c.type FROM msg m JOIN conv c ON c.id=m.conv JOIN acc a ON a.id=c.acc WHERE c.ai=1 AND a.ai=1 AND c.kin=0 AND m.del=0 AND m.kind NOT IN ('undo','sticker')", lay = l => { for (const m of l) G.set(m.r, m); };
    const quanh = r => { const m = kho.q('SELECT conv,ts FROM msg WHERE r=?').get(r); if (!m) return; lay(kho.q(`${S} AND m.conv=? AND m.ts<=? ORDER BY m.ts DESC,m.r DESC LIMIT 4`).all(m.conv, m.ts)); lay(kho.q(`${S} AND m.conv=? AND m.ts>? ORDER BY m.ts,m.r LIMIT 3`).all(m.conv, m.ts)); };
    for (const r of [...new Set([...rs.slice(-6), ...(v.id.startsWith('bot:') && v.r ? [v.r] : []), ...(buoc?.src || []).map(s => s.r).slice(0, 2)])]) quanh(r); const C = [...new Set([v.conv, ...(v.src || []).map(s => s.conv), ...(buoc?.src || []).map(s => s.conv)].filter(Boolean))].slice(0, 4); for (const c of C) lay(kho.q(`${S} AND m.conv=? AND m.ts>=? ORDER BY m.ts DESC,m.r DESC LIMIT ?`).all(c, tu, C.length > 2 ? 10 : 14));
    for (const x of gioTrong(`${v.title} ${v.note || ''}`, t).slice(0, 4)) lay(kho.q(`${S} AND m.ts>=? AND m.ts<? ORDER BY m.ts LIMIT 40`).all(x, x + PHUT).filter(m => C.includes(m.conv) || m.self).slice(0, 6));
    // Tên viết liền viết rời ("CongtyA", "Công ty A") là một; tệp và nhóm mang tên đó cũng tính
    for (const k of [...new Set([...tenRieng(buoc?.viec), ...tenRieng(v.title)])].slice(0, 5)) { const cach = [k, ...kho.cachViet(k)]; if (!nho.has(k)) { const l = new Map(); for (const q of cach) { await NHUONG(); for (const m of kho.timTin({ q, tu: t - 30 * NGAY, ai: true, limit: 12 })) l.set(m.r, m); } nho.set(k, [...l.values()].sort((a, b) => b.ts - a.ts)); } const f = cach.map(x => flat(x)), noi = c => { const q = `~${c}`; if (!nho.has(q)) nho.set(q, !!kho.q('SELECT 1 FROM msg WHERE conv=? AND self=1 AND ts>? LIMIT 1').get(c, t - 30 * NGAY)); return nho.get(q); }; for (const m of nho.get(k).filter(m => m.ts >= tu).filter(m => m.type !== 1 || C.includes(m.conv) || (!/^[tf]/.test(m.conv) && noi(m.conv))) // nhóm mình không hề nói gì thì có nhắc trùng tên cũng là chuyện khác
      .filter(m => { const s = flat(`${m.text} ${m.x}`).replace(/[_\s]+/g, ' '); return f.some(x => s.includes(x)); }).slice(0, 6)) if (!G.has(m.r)) { if (m.kind === 'mail') lay(kho.q(`${S} AND m.r=?`).all(m.r)); else quanh(m.r); } }
    let L = motBan([...G.values()].sort((a, b) => a.ts - b.ts || a.r - b.r)); if (L.length > 40) { const giu = new Set(rs); L = L.filter((m, i) => giu.has(m.r) || i >= L.length - 40); }
    const D = this.lien(v, dong, 4), O = v.id.startsWith('tl:') ? this.lien(v, mo.filter(x => x.id.startsWith('bot:')), 5) : []; const im = Math.floor((t - goc) / IM); return { v, L, D, O, buoc: buoc?.viec || '', nenB: buoc?.vi || '', mo: z.mo || 0, tu, hk: `${BAN}|${Math.max(0, ...L.map(m => m.r))}|${D.map(x => x.id)}|${O.map(x => x.id)}|${v.title}|${buoc?.viec || ''}|${z.mo || 0}|${im}`, cu: z.hk };
  }
  async xet(ids, goi = new Map()) {
    const { kho } = this, t = this.nay(), dong = this.viec.dong({ limit: 400 }).filter(v => v.st === 'xong' && v.dong > t - 14 * NGAY), mo = this.viec.mo(), H = [], nho = new Map(); let n = 0; // nho: nhiều việc cùng nhắc một tên thì tìm một lần
    for (const id of ids) { await NHUONG(); const v = this.viec.mot(id); if (v?.st !== 'mo') continue; const h = await this.hoSo(v, goi.get(id), dong, mo, nho); if (h.hk !== h.cu && (h.L.length || h.D.length || h.O.length || (h.v.due && h.v.due < ngay(t)))) H.push(h); }
    const lo = async () => { while (H.length) {
      const T = [], Dv = [], Mv = [], K = []; let dai = 0;
      while (H.length && K.length < 8 && (dai < 34_000 || !K.length)) {
        const h = H.shift(), v = h.v; let c = ''; const s = [`### VIỆC ${K.length + 1} (${maViec(v.id).startsWith('TL') ? maViec(v.id) : `#${maViec(v.id)}`}): ${v.title}`, [v.who && `người giao ${v.who}`, v.convname && `ở ${v.convname}`, v.due && `hạn ${v.due}`, v.note && `ghi chú hạn: ${gon(v.note, 160)}`, v.created && `ghi nhận ${gio(v.created)}`].filter(Boolean).join(', '), v.quote && `câu gốc: ${gon(v.quote, 260)}`, h.buoc && `BƯỚC CHỦ phải làm theo bản nhắc: ${h.buoc}${h.nenB ? ` (lúc soạn: ${gon(h.nenB, 360)})` : ''}`, h.mo && `CHỦ đã mở lại việc này lúc ${gio(h.mo)}, tức là lúc đó CHƯA xong. Chỉ tính tin sau lúc đó.`].filter(Boolean);
        for (const x of h.D) { Dv.push(x); s.push(`V${Dv.length} việc đã đóng ${x.dong ? gio(x.dong) : ''}: ${gon(x.title, 140)}${x.ly ? `. Lý do đóng: ${gon(x.ly, 260)}` : ''}`); } for (const x of h.O) { Mv.push(x); s.push(`M${Mv.length} việc khác đang mở: ${gon(x.title, 140)}`); }
        for (const m of h.L) { if (m.conv !== c) { c = m.conv; s.push(`~ ${m.type === 1 ? 'Nhóm' : m.type === 2 ? 'Thư' : 'Riêng'} ${gon(m.name, 60)}`); } T.push(m); const g = gioThu(m.ts); s.push(`[${T.length}] ${g.slice(0, 8)} ${g.slice(-5)} ${this.dong1(m, 230)}`); } if (!h.L.length) s.push('(không có tin nào)'); h.s = s.join('\n'); dai += h.s.length; K.push(h);
      }
      const r = await this.claude.hoi({ model: this.tro.ky, suc: 'medium', han: 240_000, system: `Bạn xét từng việc của ${this.tro.goi} xem đã xong chưa. Người này gọi là CHỦ. ${this.luat} Chỉ trả về một JSON, không giải thích.`,
        prompt: `Bây giờ ${gio(t)}.\n\n${K.map(h => h.s).join('\n\n')}\n\nVới từng việc: việc gộp nhiều chuyện (khác đối tác, khác đơn hàng) thì tách ra từng phần rồi xét riêng từng phần, còn lại chỉ có một phần.\nCách xét:\n- Xong khi có căn cứ thật: CHỦ đã tự làm (đã gửi đúng tệp, đã trả lời, đã duyệt, đã chốt), người nhờ xác nhận được rồi, bên bán báo đã nhận tiền, hàng đã có người nhận, hoặc chuyện đó nằm trong một việc V đã đóng.\n- CHỦ nhắn "ok", "oke rồi em" ngay sau khi được hỏi hoá đơn nháp, báo giá, giá, lịch là đã duyệt xong chuyện đó. Việc tên là "chốt", "duyệt", "kiểm", "xem" thì tới đó là xong, không đợi các bước sau.\n- Việc trả tiền hoặc theo dõi thanh toán chỉ xong khi bên bán báo đã nhận tiền, kế toán báo đã chuyển, hoặc có ảnh chuyển khoản thành công. Đã gửi hồ sơ, đã hối kế toán, hứa mai chuyển đều chưa xong.\n- Theo dõi giao hàng chỉ xong khi hàng tới nơi. Có vận đơn, báo đang giao là chưa xong.\n- Hứa làm, đang làm, để hỏi lại là chưa xong.\n- Việc bị huỷ, người nhờ nói thôi khỏi thì cũng tính là xong, ghi huy = 1.\n- Buổi họp, cuộc hẹn, chuyến đi có ngày cố định mà ngày đó đã qua và không ai nhắc lại: xong = 1, qua = 1.\n- Tin phải nói về đúng chuyện đó: cùng đối tác và cùng đơn. Cùng người mà khác đơn, khác đợt thì không tính. Chuyện mới phát sinh sau khi xong không làm việc cũ thành chưa xong.\n- chac là phần trăm chắc chắn. Đoán thì để dưới 85. Đóng nhầm tệ hơn để sót.\n- Việc có chữ TL mà một phần chưa xong đã nằm trọn trong một việc M đang mở thì ghi trung = số M đó.\n- ${LANM}\n
Với việc CHƯA xong hết, xét thêm ba điều:\n1. buoc, chỉ khi việc có dòng BƯỚC: riêng bước đó CHỦ đã làm chưa, không cần đợi cả việc xong. CHỦ đã gửi bill, gửi hồ sơ đã ký vào nhóm kế toán thì bước "ký bill, trình ký, chuyển kế toán" là xong. CHỦ gửi lại đơn hàng, bảng khối lượng theo yêu cầu thì bước "chốt, gửi lại" là xong. Người nhận trả lại bản đã xử lý càng chắc.\n2. luot: BÂY GIỜ tới lượt ai làm tiếp. ai = "CHỦ" khi CHỦ còn nợ một việc cụ thể: có người hỏi, xin, hối mà CHỦ chưa đáp; hồ sơ bị trả về; CHỦ hứa làm mà chưa làm; việc CHỦ phải tự đi làm. ai = tên người hoặc bộ phận khi CHỦ đã làm xong phần mình (đã gửi, đã hỏi, đã chuyển) và đang đợi họ gửi lại, ký, chuyển tiền, giao hàng, trả lời. CHỦ gửi rồi mà chưa ai trả lời vẫn là tới lượt họ. Chỉ theo dõi, đợi tới ngày giao, đợi tiền về là tới lượt người khác. Tên việc và ghi chú hạn do máy đọc tin rồi ghi lại, chỗ nào ghi "TAO đã gửi", "chờ kế toán" kèm ngày giờ thì tin được, dùng làm căn cứ được dù không có tin đó ở đây (so = []). Không có gì cho thấy CHỦ đã làm thì là "CHỦ". gi = việc người đó phải làm, tối đa 12 từ, viết trơn không dấu ngoặc.\n3. ngay: ngày giao, ngày hẹn, hạn trong việc này đã đổi sang ngày khác theo tin mới nhất thì ghi ngày mới. Không đổi hoặc không rõ thì null.\n- Việc đang chờ người khác, không phải chuyện tiền hay hàng chưa về, mà hơn 10 ngày không ai nhắc lại thì coi như đã xong: phan có xong = 1, im = 1, so = tin cuối cùng có nhắc tới việc đó.\n\nTrả về {"k":[{"v":số thứ tự việc,"phan":[{"y":"tên phần, tối đa 10 từ","xong":0 hoặc 1,"chac":0-100,"so":[số tin hoặc "V1"],"ly":"một câu ngắn: ai nói gì, lúc nào, gọi CHỦ là ${this.tro.goi}, nhắc việc khác thì ghi tên việc chứ không ghi ký hiệu V, M","qua":0,"huy":0,"im":0,"trung":""}],"con":"chỉ khi xong một phần: viết lại tên việc cho phần còn lại","buoc":{"xong":0 hoặc 1,"chac":0-100,"so":[số tin],"ly":"một câu ngắn"} hoặc null,"luot":{"ai":"CHỦ hoặc tên người","gi":"việc phải làm tiếp","chac":0-100,"so":[số tin],"ly":"một câu ngắn: CHỦ đã làm gì, lúc nào"},"ngay":{"moi":"YYYY-MM-DD","chac":0-100,"so":[số tin],"ly":"ai báo ngày nào, lúc nào"} hoặc null}]} đủ ${K.length} việc.` });
      const k = nhatK(r.text); if (!k) throw new Error('trả về sai dạng');
      for (const x of k) { const h = K[Number(x?.v) - 1]; if (!h || h.da) continue; h.da = true; if (this.ket(h, x, T, Dv, Mv)) n++; }
      kho.tx(() => { for (const h of K) if (h.da) kho.q('INSERT INTO viecx(id,hk,lan) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET hk=excluded.hk,lan=excluded.lan').run(h.v.id, h.hk, t); });
    } };
    await Promise.all([lo(), lo()]); return n; // hai lượt song song cho đỡ lâu
  }
  /** Ghi kết luận cho một việc. Trả true nếu đã đóng. */
  ket(h, x, T, Dv, Mv) {
    const { viec } = this, v = viec.mot(h.v.id); if (v?.st !== 'mo') return false; const t = this.nay(), nayN = ngay(t), S = (s, n = 300) => gon(String(s ?? '').replace(/CHỦ/g, this.tro.goi).replace(/((?:việc|ở|theo|với|của|tại)\s+)([VM])(\d+)(?!\d)/gi, (c, d, l, i) => { const x = (l.toUpperCase() === 'V' ? Dv : Mv)[i - 1]; return x ? `${d}${/việc\s+$/i.test(d) ? '' : 'việc '}#${maViec(x.id)}` : c; }), n);
    // Tin làm căn cứ phải nằm trong hồ sơ của chính việc này và mới hơn lúc người dùng bảo chưa xong. Một tin có khi nằm ở hồ sơ hai việc, dẫn số nào cũng được.
    const cua = new Set(h.L.map(m => m.r)), tinCua = so => [...new Map(M(so).map(i => T[Number(i) - 1]).filter(m => m && cua.has(m.r) && m.ts > h.mo).map(m => [m.r, m])).values()], dan = l => l.slice(0, 4).map(m => ({ r: m.r, conv: m.conv, ten: m.name, acc: m.conv.split(':')[0], ts: m.ts })), moiNhat = l => Math.max(0, ...l.map(m => m.ts)), ob = o => (o && typeof o === 'object' ? o : null);
    const P = M(x.phan).filter(ob).slice(0, 6).map(p => {
      const tin = tinCua(p.so), dg = M(p.so).map(s => /^V(\d+)$/i.exec(String(s))?.[1]).map(i => Dv[i - 1]).filter(d => d && h.D.includes(d) && d.dong > h.mo), qua = Number(p.qua) === 1 && !!v.due && v.due < nayN && !h.mo, m = Mv[Number(/^M?(\d+)$/i.exec(String(p.trung || ''))?.[1]) - 1];
      const im = Number(p.im) === 1, co = im ? tin.length > 0 && v.nhom !== 'tien' && moiNhat(tin) < t - IM && (v.created || 0) < t - IM : tin.length > 0 || dg.length > 0 || qua, xong = Number(p.xong) === 1 && co, c = Number(p.chac) || 0; return { y: S(p.y), ly: S(p.ly), c, huy: Number(p.huy) === 1, xong: xong && c >= CHAC, ngo: xong && c >= NGHI && c < CHAC, bc: dan(tin), dg, trung: v.id.startsWith('tl:') && m && h.O.includes(m) && viec.mot(m.id)?.st === 'mo' ? m : null };
    });
    if (!P.length) return false; const X = P.filter(p => p.xong), con = P.filter(p => !p.xong), noi = l => l.map(p => p.ly || p.y).filter(Boolean).join('; '), bc = l => l.flatMap(p => p.bc).slice(0, 6), them = l => [...new Set(l.flatMap(p => p.dg).map(d => `Đã đóng ở việc #${maViec(d.id)}`))].join('; ');
    const ly = l => [noi(l), them(l)].filter(Boolean).join('. ');
    if (!con.length) { viec.may(v.id, { st: X.every(p => p.huy) ? 'bo' : 'xong', ly: ly(X), bc: bc(X) }); return true; }
    if (con.every(p => p.trung)) { const g = [...new Set(con.map(p => p.trung))]; viec.may(v.id, { st: 'bo', ly: [X.length && ly(X), `Trùng với việc ${g.map(d => `#${maViec(d.id)}`).join(', ')} đang mở nên chỉ giữ việc đó`].filter(Boolean).join('. '), bc: bc(X), thay: g[0].id }); return true; }
    const o = {}; if (X.length && v.id.startsWith('tl:')) viec.tach(v.id, X.map(p => ({ y: p.y, st: p.huy ? 'bo' : 'xong', ly: ly([p]), bc: p.bc })), S(x.con) || con.map(p => p.y).join(', '));
    else if (X.length) Object.assign(o, { ly: `Xong một phần: ${ly(X)}${x.con ? `. Còn lại: ${S(x.con)}` : ''}`, bc: bc(X), phan: 1 }); else if (con.every(p => p.ngo)) Object.assign(o, { ly: ly(con), bc: bc(con) });
    // Hạn đổi theo tin mới nhất. Người dùng tự dời hạn sau tin đó thì theo người dùng.
    const N = ob(x.ngay), nt = N ? tinCua(N.so) : [], moi = /^\d{4}-\d\d-\d\d$/.test(N?.moi) && !Number.isNaN(Date.parse(N.moi)) ? N.moi : ''; if (v.ngay) o.ngay = v.ngay;
    if (moi && nt.length && Number(N.chac) >= 80 && moi !== v.due && moi >= ngay(moiNhat(nt)) && Date.parse(moi) < t + 400 * NGAY && !(v.doi && !v.ngay && v.doi > moiNhat(nt))) try { viec.han([{ id: v.id, due: moi }]); o.ngay = { cu: v.ngay?.cu ?? (v.due || ''), moi, ly: S(N.ly), bc: dan(nt) }; } catch { /* ngày không có thật, ví dụ 31/02 */ }
    // Tới lượt ai: phần mình xong rồi thì việc này không còn nằm trong danh sách phải làm
    const l = ob(x.luot), lt = l ? tinCua(l.so) : [], minh = !l?.ai || ['chu', flat(this.tro.goi)].includes(flat(l.ai).trim()); const ghi = v.id.startsWith('bot:') && (v.updated || 0) > h.mo ? gioTrong(`${v.title} ${v.note || ''}`, t)[0] || 0 : 0; // không có tin thì phải có giờ ghi trong tên việc
    if (l && !minh && (lt.length || ghi > h.mo) && Number(l.chac) >= LUOT) { o.cho = { ai: S(l.ai, 50), gi: S(l.gi, 120), ly: S(l.ly), bc: dan(lt), tu: moiNhat(lt) || ghi, ts: t }; if (!o.phan) { delete o.ly; delete o.bc; } }
    const b = ob(x.buoc), bt = b && h.buoc ? tinCua(b.so) : []; if (bt.length && Number(b.xong) === 1 && Number(b.chac) >= LUOT) viec.buoc(v.id, { ly: S(b.ly), bc: dan(bt), moi: o.cho ? '' : S(l?.gi, 160) });
    viec.ngo(v.id, o); return false;
  }
}
