// Gộp các tin Zalo bị cất hai lần. Cùng một tin có thể vào app bằng ba đường, mỗi đường biết một mã khác nhau:
//   <acc>:<số>    từ Zalo hoặc từ sổ của bot, có mã chính của Zalo. Luôn giữ dòng này.
//   <acc>:c<số>   từ điện thoại, tin của chính mình: điện thoại chỉ gửi kèm mã phụ (cliMsgId)
//   <acc>:tg<số>  từ nhóm Telegram của bot: chỉ có số tin Telegram
//   <acc>:out…    tin gõ từ Telegram mà bot không ghi được mã Zalo
// Hai dòng chỉ được coi là một khi cùng cuộc trò chuyện, cùng người gửi, cùng loại, cùng nội dung và sát giờ nhau. Mỗi dòng ghép nhiều nhất với một dòng, không chắc thì để nguyên cả hai.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { flat, timDuoc } from './norm.mjs';

const NGHI = () => new Promise(s => setTimeout(s, 4));
const GIAY = 1000, CHU = 5 * GIAY, TEP = 60 * GIAY, ALBUM = 120 * GIAY;
const MA = { text: 'webchat', photo: 'chat.photo', video: 'chat.video.msg', file: 'share.file', voice: 'chat.voice', sticker: 'chat.sticker', link: 'chat.recommended', loc: 'chat.location.new', card: 'chat.recommended' };
const CON = ['tep', 'luu', 'ocr', 'cx', 'sao', 'boc', 'tan', 'ghi', 'nv', 'viec', 'cho', 'thug'], NHO = [['viec', 'id', 'src'], ['viec', 'id', 'bc'], ['viecd', 'id', 'bc'], ['viecx', 'id', 'ngo'], ['chat', 'id', 'src'], ['kv', 'k', 'v', "k IN ('nhac','viec.noi')"]];
const gon = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
/** Khúc cuối của địa chỉ tệp trên Zalo, không kể tên máy và phần ký sau dấu hỏi: cùng tệp thì giống nhau dù lấy từ đường nào */
const duoi = u => { const m = /^https?:\/\/[^/]+\/([^?#]+)/.exec(String(u || '')); const s = m ? m[1].split('/').pop() : ''; return s.length > 11 ? s : ''; };
export const dauTep = x => [...new Set([x.href, x.alt].map(duoi).filter(Boolean))];

export class GopTin {
  /** dir: nơi cất bản lưu của các dòng đã xoá. tep, nho: thư mục tệp và ảnh nhỏ của app. ban(r): tin này đang có tệp tải dở */
  constructor({ kho, dir = '', tep = '', nho = '', ban = null, log = console.log }) { Object.assign(this, { kho, dir, tep, nho, ban, log }); }
  /** Dòng này vào bằng đường nào: c, tg, out, hoặc '' là có mã chính */
  static loai(id) { return /^z\d+:(c(?=\d)|tg(?=\d)|out)/.exec(id)?.[1] || ''; }
  /** Những cuộc có dòng nghi trùng: Map cuộc → số các dòng */
  async nghi(acc, tu = 0) {
    const C = new Map(), cuoi = this.kho.q('SELECT max(r) r FROM msg').get().r || 0; // số dòng cuối bảng bị xoá thì SQLite cấp lại cho tin khác nên luôn chừa dòng cuối. Tin từ Telegram thì chừa nhiều hơn, vì bản chính của nó có thể còn đang trên đường về.
    for (const [a, b] of [['c', 'd'], ['out', 'ouu'], ['tg', 'th']]) { const dinh = cuoi - (this.chua ?? (a === 'c' ? 1 : 2000)); let k = `${acc}:${a}`; for (;;) {
      const l = this.kho.q('SELECT id,r,conv FROM msg WHERE id>? AND id<? ORDER BY id LIMIT 3000').all(k, `${acc}:${b}`); if (!l.length) break; k = l.at(-1).id;
      for (const m of l) if (m.r > tu && m.r <= dinh && GopTin.loai(m.id)) { const L = C.get(m.conv); if (L) L.push(m.r); else C.set(m.conv, [m.r]); } await NGHI();
    } } return C;
  }
  /** Ghép trong một cuộc. Trả về [{ bo, giu, vi }], bo là dòng thừa, giu là dòng ở lại */
  async ghep(conv, rs) {
    const { kho } = this, COT = 'm.r,m.id,m.conv,m.ts,m.uid,m.self,m.kind,m.text,m.x,m.tg,m.del', lay = kho.q(`SELECT ${COT} FROM msg m WHERE r=?`), quanh = kho.q(`SELECT ${COT},g.cli FROM msg m LEFT JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.ts BETWEEN ? AND ? AND m.self=? AND +m.kind=? AND m.del=0 ORDER BY m.ts,m.r`);
    const nap = m => ({ ...m, l: GopTin.loai(m.id), x: JSON.parse(m.x || '{}'), chu: gon(m.text) }), D = rs.map(r => lay.get(r)).filter(m => m && !m.del && m.conv === conv).map(nap).sort((a, b) => a.ts - b.ts || a.r - b.r);
    let dem = 0; const bo = new Map(), nhan = new Set(), BAC = { c: [''], tg: ['', 'c'], out: ['', 'c', 'tg'] }; // nhan: dòng đã nhận một dòng thừa của đường đó rồi
    const hop = (d, n) => { // mã nói rõ là hai tin khác nhau thì thôi, dù nội dung có giống
      if (n.r === d.r || bo.has(n.r) || nhan.has(`${n.r}:${d.l}`) || !BAC[d.l].includes(n.l)) return false;
      if (d.tg && n.tg && d.tg !== n.tg) return false; const cd = /:c(\d+)$/.exec(d.id)?.[1], cn = n.cli || /:c(\d+)$/.exec(n.id)?.[1]; if (cd && cn && cd !== cn) return false;
      return !d.uid || !n.uid || d.self || d.uid === n.uid;
    };
    const chon = (d, L, vi) => { const n = L.filter(n => hop(d, n)).sort((a, b) => BAC[d.l].indexOf(a.l) - BAC[d.l].indexOf(b.l) || Math.abs(a.ts - d.ts) - Math.abs(b.ts - d.ts))[0]; if (!n) return false; bo.set(d.r, { bo: d, giu: n, vi }); nhan.add(`${n.r}:${d.l}`); return true; };
    const tim = (d, W) => quanh.all(conv, d.ts - W, d.ts + W, d.self, d.kind).map(nap);
    // c trước rồi tới tg, out: dòng c nào nhập vào dòng có mã chính xong thì không còn đứng nhận nữa
    for (const l of ['c', 'tg', 'out']) {
      const anh = []; for (const d of D) {
        if (d.l !== l) continue; if (++dem % 60 === 0) await NGHI(); const cd = /:c(\d+)$/.exec(d.id)?.[1];
        if (cd) { const L = tim(d, TEP).filter(n => n.cli === cd); if (L.length && chon(d, L, 'ma')) continue; }
        if (d.kind === 'text') { if (d.chu) chon(d, tim(d, CHU).filter(n => n.chu === d.chu), 'chu'); continue; }
        if (d.kind === 'sticker') { if (d.x.sid) chon(d, tim(d, CHU).filter(n => String(n.x.sid) === String(d.x.sid)), 'nhan'); else anh.push(d); continue; }
        const A = dauTep(d.x); if (A.length) { chon(d, tim(d, ALBUM).filter(n => dauTep(n.x).some(u => A.includes(u))), 'tep'); continue; }
        if (d.kind === 'file') { if (d.x.name && d.x.size) chon(d, tim(d, TEP).filter(n => n.x.name === d.x.name && Number(n.x.size) === Number(d.x.size)), 'ten'); continue; }
        if (['photo', 'video', 'voice'].includes(d.kind)) anh.push(d);
      }
      // Ảnh từ Telegram không có địa chỉ Zalo để so: gom từng đợt gửi liền nhau, hai bên bằng số thì ghép theo thứ tự, lệch số thì để nguyên
      for (const L of this.dot(anh)) { const d0 = L[0], N = quanh.all(conv, d0.ts - this.lech, L.at(-1).ts + this.lech, d0.self, d0.kind).map(nap).filter(n => n.l === ''  && !bo.has(n.r)); if (N.length === L.length && L.every((d, i) => hop(d, N[i]) && Math.abs(d.ts - N[i].ts) <= this.lech)) L.forEach((d, i) => chon(d, [N[i]], 'dot')); }
    } return [...bo.values()];
  }
  lech = 20 * GIAY;
  /** Gom các ảnh gửi liền nhau của cùng một người thành từng đợt */
  dot(A) { const O = []; for (const d of A) { const c = O.findLast(L => L[0].self === d.self && L[0].kind === d.kind); if (c && d.ts - c.at(-1).ts <= 2 * this.lech) c.push(d); else O.push([d]); } return O; }

  /** Những chỗ trong app nhớ số dòng của tin dưới dạng JSON: việc, bản nhắc, câu trả lời của trợ lý. Trả về Map số dòng → các chỗ đang nhắc tới nó */
  choNho() {
    const { kho } = this, R = new Map(), xem = (v, noi) => { if (!v || typeof v !== 'object') return; if (Number.isInteger(v.r) && v.conv) { const L = R.get(v.r) || new Set(); L.add(noi); R.set(v.r, L); } for (const k in v) xem(v[k], noi); };
    for (const [b, k, c, chi = '1'] of NHO) for (const x of kho.q(`SELECT ${k} k,${c} v FROM ${b} WHERE ${chi} AND ${c} LIKE '%"r":%'`).all()) try { xem(JSON.parse(x.v), JSON.stringify([b, k, c, x.k])); } catch { /* không phải JSON */ } return R;
  }
  doiNho(noi, bo, giu) {
    const [b, k, c, ma] = JSON.parse(noi), v = this.kho.q(`SELECT ${c} v FROM ${b} WHERE ${k}=?`).get(ma)?.v; if (!v) return; const doi = x => { if (!x || typeof x !== 'object') return; if (x.r === bo) x.r = giu; for (const i in x) doi(x[i]); }, o = JSON.parse(v); doi(o); this.kho.q(`UPDATE ${b} SET ${c}=? WHERE ${k}=?`).run(JSON.stringify(o), ma);
  }
  /** Chép dòng sang số tin khác bằng lệnh thêm, để mục lục của Kho biết mà cân lại */
  chuyen(b, tu, den, i) { const o = this.kho.q(`SELECT * FROM ${b} WHERE r=? AND i=?`).get(tu, i); if (!o) return; o.r = den; const k = Object.keys(o); this.kho.q(`INSERT INTO ${b}(${k}) VALUES(${k.map(() => '?')})`).run(...k.map(x => o[x])); }
  /** Nhập một dòng thừa vào dòng ở lại rồi xoá nó. Gọi trong một giao dịch. Trả về bản lưu của dòng đã xoá, hoặc null nếu lúc này chưa gộp được. */
  nhap(p, R, F) {
    const { kho } = this, hang = r => kho.q('SELECT m.*,c.text chuT FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.r=?').get(r), d = hang(p.bo.r), n = hang(p.giu.r); if (!d || !n || d.id !== p.bo.id || n.id !== p.giu.id || d.del || n.del || d.conv !== n.conv) return null;
    // Tệp đang tải hay đang chuyển trong kho Telegram thì để lượt sau
    if (this.ban?.(d.r) || this.ban?.(n.r) || kho.q('SELECT 1 FROM luu WHERE r IN (?,?) AND ro=0 AND chac<>-1').get(d.r, n.r)) return null;
    const L = { giu: n.r, giuId: n.id, vi: p.vi, msg: { ...d, chuT: undefined }, chu: d.chuT ?? undefined }; for (const b of CON) { const l = kho.q(`SELECT * FROM ${b} WHERE r=?`).all(d.r); if (l.length) L[b] = l; }
    const cd = /:c(\d+)$/.exec(d.id)?.[1]; if (cd && !kho.q('SELECT 1 FROM goc WHERE r=?').get(n.r)) kho.setGoc(n.r, { cli: cd, type: MA[n.kind] || '' });
    if (d.tg && !n.tg || d.reply && !n.reply || d.uid && !n.uid) kho.q("UPDATE msg SET tg=COALESCE(tg,?),reply=COALESCE(reply,?),uid=CASE WHEN uid='' THEN ? ELSE uid END WHERE r=?").run(d.tg, d.reply, d.uid, n.r); if (d.who && !n.who) kho.setWho(n.r, d.who);
    // Tệp: dòng ở lại chưa có ở đâu thì nhận tệp của dòng thừa, có rồi thì bỏ bản thừa trên máy chủ. Bản thừa trên Telegram để nguyên đó.
    for (const i of new Set([...(L.tep || []), ...(L.luu || [])].map(t => t.i))) {
      const t = L.tep?.find(t => t.i === i), k = L.luu?.find(t => t.i === i), c = kho.q('SELECT path FROM tep WHERE r=? AND i=?').get(n.r, i), co = c?.path || kho.q('SELECT 1 FROM luu WHERE r=? AND i=?').get(n.r, i);
      if (!co && (t?.path || k)) { for (const b of ['tep', 'luu']) kho.q(`DELETE FROM ${b} WHERE r=? AND i=?`).run(n.r, i); this.chuyen('tep', d.r, n.r, i); this.chuyen('luu', d.r, n.r, i); } else if (t?.path) F.push(t.path);
    }
    for (const b of ['ocr', 'cx', 'sao', 'boc', 'ghi', 'tan']) if (L[b]) kho.q(`UPDATE OR IGNORE ${b} SET r=? WHERE r=?`).run(n.r, d.r);
    if (d.chuT && !n.chuT) kho.addChu(n.r, d.chuT); for (const b of ['nv', 'viec', 'cho']) if (L[b]) kho.q(`UPDATE ${b} SET r=? WHERE r=?`).run(n.r, d.r); for (const noi of R.get(d.r) || []) this.doiNho(noi, d.r, n.r);
    kho.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(d.r, timDuoc(d, JSON.parse(d.x)), flat(d.who), flat(d.chuT || '')); for (const b of ['msg', 'chu', 'goc', ...CON.filter(b => !['nv', 'viec', 'cho', 'ghi'].includes(b))]) kho.q(`DELETE FROM ${b} WHERE r=?`).run(d.r);
    if (this.nho) for (const v of ['', 'v']) F.push(path.join(this.nho, String(d.r % 64), `${d.r}${v}.jpg`)); return L;
  }
  /** Gộp cả một tài khoản. het: xét lại mọi dòng (vừa lấy tin cũ từ điện thoại), không thì chỉ các dòng vào sau lần gộp trước. Trả về số dòng đã gộp. */
  async chay(acc, { het = false } = {}) {
    if (this.dang) { this.lai = { acc, het: het || this.lai?.het }; return 0; } this.dang = true; let n = 0, cho = 0; const { kho } = this, t0 = Date.now(), k = `gop:${acc}`, tu = het || kho.get(k)?.v !== 2 ? 0 : kho.get(k).r || 0, /* v: đổi luật thì xét lại từ đầu một lần */ dinh = (kho.q('SELECT max(r) r FROM msg').get().r || 0) - (this.chua ?? 2000);
    try {
      const M = await this.nghi(acc, tu), R = M.size ? this.choNho() : new Map(); let f = ''; for (const [conv, rs] of M) {
        const P = await this.ghep(conv, rs); if (this.dung) return n; let m = 0; for (let i = 0; i < P.length; i += 40) {
          const L = [], F = []; kho.tx(() => { for (const p of P.slice(i, i + 40)) { const o = this.nhap(p, R, F); if (o) L.push(o); else cho++; }
            if (L.length && this.dir) { if (!f) { fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); f = path.join(this.dir, `${acc}-${new Date(t0).toISOString().replace(/\D/g, '').slice(0, 14)}.jsonl.gz`); } fs.appendFileSync(f, gzipSync(L.map(o => JSON.stringify(o) + '\n').join('')), { mode: 0o600 }); } }); // lưu bản cũ xong mới chốt xoá
          for (const x of F) if (this.duocXoa(x)) await fs.promises.rm(x, { force: true }).catch(() => {}); m += L.length; await NGHI(); if (this.dung) break;
        } if (m) { kho.tinhLai1(conv); n += m; } if (this.dung) return n;
      }
      kho.set(k, { v: 2, r: cho ? tu : dinh, ts: Date.now(), n: (kho.get(k)?.n || 0) + n }); if (n || cho) this.log(`[${acc}] gộp tin bị cất hai lần: ${n} tin trong ${Math.round((Date.now() - t0) / 1000)} giây${cho ? `, ${cho} tin để lượt sau` : ''}`); if (n) kho.emit('nap'); return n;
    } finally { this.dang = false; const l = this.lai; this.lai = null; if (l && !this.dung) setTimeout(() => this.chay(l.acc, l).catch(e => this.log(`[gộp] ${e.message}`)), 1000).unref?.(); }
  }
  /** Chỉ xoá tệp trong hai thư mục của app, đừng đụng tệp của bot */
  duocXoa(f) { return [this.tep, this.nho].some(d => d && path.resolve(f).startsWith(path.resolve(d) + path.sep)); }
}
