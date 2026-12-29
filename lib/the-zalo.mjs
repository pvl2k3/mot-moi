// Thẻ Zalo vẽ sẵn (thẻ tài khoản ngân hàng, thông báo của Zalo). Trong tin chỉ có một địa chỉ, nội dung thật nằm trên máy chủ Zalo và bị xoá sau vài tháng,
// nên app tải về ngay khi tin tới, bóc lấy chữ rồi cất vào chính tin đó.
import { choPhep } from './tep.mjs';
import { docTin, flat, laBao, xungBan } from './norm.mjs';
import { NH } from './them.mjs';

const GIAI = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }, giai = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (a, k) => (k[0] === '#' && !GIAI[k] ? String.fromCodePoint(Math.min(0x10ffff, k[1] === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1)))) : GIAI[k.toLowerCase()] ?? a));
/** Từng dòng chữ người ta thấy trên thẻ. Bản tiếng Anh nằm trong i18n thì bỏ. */
export const dongChu = html => giai(String(html).replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<(style|script|i18n)\b[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')).split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

/** Mã QR chuyển khoản (chuẩn EMV của Napas): mỗi mục gồm 2 số tên, 2 số độ dài rồi tới nội dung */
const muc = s => { const o = {}; for (let i = 0; i + 4 <= s.length;) { const n = Number(s.slice(i + 2, i + 4)); if (!Number.isInteger(n) || i + 4 + n > s.length) return null; o[s.slice(i, i + 2)] = s.slice(i + 4, i + 4 + n); i += 4 + n; } return o; };
const crc = s => { let c = 0xffff; for (const b of Buffer.from(s)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); };
/** Trả { bin, stk } nếu mã đúng, sai một chữ cũng bỏ vì quét ra là chuyển nhầm tiền */
export const docQR = s => { if (!/6304[0-9A-F]{4}$/i.test(s) || crc(s.slice(0, -4)) !== s.slice(-4).toUpperCase()) return null; const a = muc(s), b = a?.['38'] && muc(a['38']), c = b?.['00'] === 'A000000727' && muc(b['01'] || ''); return c?.['00'] && c['01'] ? { bin: c['00'], stk: c['01'] } : null; };

/** Thẻ tài khoản ngân hàng → { ten, stk, chu, qr }. Không thấy số tài khoản thì trả null. */
export function docNganHang(html) {
  const L = dongChu(html), i = L.findIndex(x => /^ngân hàng\s/i.test(x)), so = i < 0 ? -1 : L.findIndex((x, k) => k > i && /^[0-9A-Za-z]{4,24}$/.test(x.replace(/\s/g, ''))), CHUNG = /^(quét|bấm|scan|press|lưu|save|chuyển khoản|transfer)\b/i;
  let qr = ''; for (const m of String(html).matchAll(/[?&](?:amp;)?content=([^"'&\s\\<]{40,600})/g)) { let s = giai(m[1]); try { s = decodeURIComponent(s); } catch { /* giữ nguyên */ } if (docQR(s)) { qr = s; break; } }
  const q = qr ? docQR(qr) : null, stk = so < 0 ? q?.stk || '' : L[so].replace(/\s/g, ''); if (!stk) return null; if (q && q.stk.toUpperCase() !== stk.toUpperCase()) qr = '';
  const ten = i >= 0 ? L[i].replace(/^ngân hàng\s+/i, '') : NH.find(n => String(n.bin) === q?.bin)?.ten || '', chu = so >= 0 && L[so + 1] && !CHUNG.test(L[so + 1]) ? L[so + 1] : ''; return { ten: ten.slice(0, 80), stk, chu: chu.slice(0, 80), qr };
}
export const chuNH = n => `Tài khoản ngân hàng ${n.ten}: ${n.stk}${n.chu ? `, ${n.chu}` : ''}`.replace(/\s+:/, ':');

/** Câu thông báo chỉ còn chữ, không còn bản gốc: tên người gây ra việc đó phải đứng đúng đầu câu và trùng người gửi, phần sau phải đúng mẫu câu của Zalo. Không khớp hẳn thì coi là tin thường. */
const GHIMCU = /^(đã ghim|đã bỏ ghim|(bỏ )?ghim \d+) (\d+ )?tin nhắn(?![\p{L}])|^(đã )?(bỏ )?ghim (bình chọn|nhắc hẹn|ghi chú)(?![\p{L}])/u, BANCU = /^Bạn vừa kết bạn với [^\n]{1,90}$|^Bạn đã bị xoá khỏi nhóm\.?$|^[^\n]{1,60} is now your friend\.?$/, XUNG = new Set(['anh', 'chi', 'em', 'ban', 'toi', 'minh', 'chu', 'co', 'bac', 'ong', 'ba', 'a', 'c', 'e', 't', 'm', 'ai', 'cau', 'di']);
export function baoCu(text, ten) {
  const s = String(text || '').normalize('NFC').trim(); if (BANCU.test(s)) return { ten: '', con: s };
  for (const t of [...new Set(ten.map(x => String(x || '').normalize('NFC').trim()).filter(Boolean))].sort((a, b) => b.length - a.length)) if (!XUNG.has(flat(t)) && s.startsWith(`${t} `)) { const con = s.slice(t.length + 1); if (GHIMCU.test(con)) return { ten: t, con }; }
  return null;
}

export class TheZalo {
  constructor({ kho, log = console.log, fetchFn = fetch, choPhepFn = choPhep, nay = Date.now }) { Object.assign(this, { kho, log, fetchFn, choPhepFn, nay }); this.doi = new Map(); this.moc = this.daLuu = kho.get('thezalo.moc') || 0; this.dang = false; kho.on?.('the', r => { if (!this.doi.has(r)) this.doi.set(r, { n: 0, at: 0 }); }); }
  /** Tìm tin mới có thẻ chưa đọc */
  tim() { const { kho } = this, max = kho.q('SELECT max(r) r FROM msg').get().r || 0; if (max > this.moc) { for (const m of kho.q(`SELECT r FROM msg WHERE ${this.moc ? '+' : ''}kind='other' AND r>? AND x LIKE '%"zi":%'`).all(this.moc)) if (!this.doi.has(m.r)) this.doi.set(m.r, { n: 0, at: 0 }); this.moc = max; } }
  /** Nhớ đã dò tới đâu, lùi về trước thẻ còn đang chờ: mở lại app mà dò từ đầu thì đứng gần chục giây khi kho lớn */
  nhoMoc() { const m = this.doi.size ? Math.min(...this.doi.keys(), this.moc + 1) - 1 : this.moc; if (m < this.daLuu || m > this.daLuu + 200) this.kho.set('thezalo.moc', this.daLuu = m); }
  /** Tin cũ app chưa hiểu loại thì đọc lại một lần từ mã gốc. goc(id): mã gốc của Zalo 1 nằm trong kho của bot. */
  va(goc = () => null) {
    const { kho } = this; if (kho.get('va.khac')) return 0; let n = 0; const C = new Set(), J = s => { try { return JSON.parse(s); } catch { return null; } };
    const L = kho.db.prepare("SELECT m.r,m.id,m.ts,m.conv,m.kind,m.text,m.x,g.c,g.type gt FROM msg m LEFT JOIN goc g ON g.r=m.r WHERE m.conv LIKE 'z%' AND ((m.kind IN ('other','text') AND m.text='') OR (m.kind='text' AND m.text IN ('[chat.ecard]','[chat.delete]','[chat.undo]')))").all();
    kho.tx(() => { for (const m of L) {
      const x = J(m.x) || {}, thay = d => { kho.thay(m.r, { id: m.id, ts: m.ts, kind: d.kind, text: d.text, x: { ...(x.tag ? { tag: x.tag } : {}), ...d.x } }); C.add(m.conv); n++; };
      if (m.text) { thay(m.text === '[chat.ecard]' ? { kind: 'note', text: 'Bản lưu cũ không giữ nội dung nhắc hẹn này', x: {} } : { kind: 'undo', text: '', x: {} }); continue; } // bản cất trên Telegram chỉ ghi tên loại
      const o = m.c ? { c: J(m.c), t: m.gt } : m.gt ? { c: '', t: m.gt } : goc(m.id) || (x.url ? { c: { href: x.url }, t: '' } : null); if (!o) continue; const d = docTin(o.c, o.t || x.type || ''); if (d.kind === 'undo' || ((d.kind === 'other' || d.kind === 'text') && !d.text && !d.x.zi)) continue; thay(d);
    } }); for (const c of C) kho.tinhLai1(c); kho.set('va.khac', this.nay()); this.moc = 0; if (n) this.log(`[thẻ Zalo] đọc lại ${n} tin trước đây không hiện được`); return n;
  }
  /** Tin cũ lấy từ điện thoại không ghi loại, bản đầu của app chỉ chép chữ: cuộc gọi thành "sendBubbleMessage", danh thiếp chỉ còn cái tên, ảnh và tệp có chữ kèm thành tin chữ. Đọc lại một lần từ mã gốc, từng khúc nhỏ ở phía sau. */
  async vaKieu(khuc = 1500, nghi = 15) {
    const { kho } = this; if (kho.get('va.kieu')?.xong) return 0; const max = kho.q('SELECT max(r) r FROM goc').get().r || 0, C = new Set(); let { r = 0, n = 0 } = kho.get('va.kieu') || {}, lan = 0;
    const Q = kho.q("SELECT m.r,m.id,m.ts,m.conv,m.kind,m.text,m.x,g.c FROM goc g CROSS JOIN msg m ON m.r=g.r WHERE g.r>? AND g.r<=? AND g.type='' AND g.c LIKE '{%' AND m.del=0 AND m.kind IN ('text','other')");
    while (r < max) {
      if (this.dung || !kho.db.isOpen) return n; const L = Q.all(r, r + khuc); r += khuc;
      if (L.length) kho.tx(() => { for (const m of L) { let c, x; try { c = JSON.parse(m.c); x = JSON.parse(m.x); } catch { continue; } if (x.nh || x.sua || x.zi || x.mat) continue; const d = docTin(c, ''); if (d.kind === 'text' || (d.kind === 'other' && (!d.x.ht || (x.the && m.text.length > d.text.length + 40)))) continue; kho.thay(m.r, { id: m.id, ts: m.ts, kind: d.kind, text: d.text, x: { ...(x.tag ? { tag: x.tag } : {}), ...d.x } }); if (d.kind === 'undo') kho.q('UPDATE msg SET del=1 WHERE r=?').run(m.r); C.add(m.conv); n++; } });
      if (++lan % 40 === 0) kho.set('va.kieu', { r, n }); await new Promise(k => setTimeout(k, nghi));
    }
    for (const c of C) { if (this.dung || !kho.db.isOpen) return n; kho.tinhLai1(c); await new Promise(k => setImmediate(k)); } kho.set('va.kieu', { r, n, xong: this.nay() }); if (n) { this.log(`[thẻ Zalo] đọc lại ${n} tin cũ bị hiện sai kiểu`); kho.emit('nap'); } return n;
  }
  /** Đọc lại thêm một lần theo cách nhận kiểu mới: ảnh có chữ mà không ghi cỡ, tệp, ghi âm, video, vị trí, bình chọn, link. Cũng đi theo mã dòng của goc từng khúc nhỏ, nhớ chỗ đang dở; chỉ đổi dòng nào bản mới rõ hơn hẳn (kho.doiKieu). */
  async vaKieu2(khuc = 800, nghi = 20) {
    const { kho } = this; let { r = 0, n = 0, xong } = kho.get('va.kieu2') || {}; if (xong) return 0; const max = kho.q('SELECT max(r) r FROM goc').get().r || 0; let lan = 0; const loai = {}, dung = () => this.dung || !kho.db.isOpen;
    const Q = kho.q("SELECT m.r,m.id,m.ts,m.conv,m.kind,m.text,m.x,g.c,c.last_ts FROM goc g CROSS JOIN msg m ON m.r=g.r CROSS JOIN conv c ON c.id=m.conv WHERE g.r>? AND g.r<=? AND (g.type='' OR (g.type IN ('chat.photo','chat.sticker') AND (g.c LIKE '%latitude%' OR g.c LIKE '%is_deleted%'))) AND g.c LIKE '{%' AND m.del=0 AND m.conv LIKE 'z%' AND m.kind IN ('text','other','photo','video','sticker')");
    while (r < max) {
      const L = Q.all(r, r + khuc).filter(m => m.kind === 'text' || m.kind === 'other' || !/"(href|sid)":/.test(m.x) || /voice|video|duration/.test(m.c)); r += khuc;
      if (L.length) kho.tx(() => { const C = new Set(); for (const m of L) { let c; try { c = JSON.parse(m.c); } catch { continue; } const d = docTin(c, ''); if (!kho.doiKieu(m, d)) continue; n++; loai[d.kind] = (loai[d.kind] || 0) + 1; if (m.ts >= m.last_ts) C.add(m.conv); else if (d.kind === 'undo') kho.q('UPDATE conv SET n=n-1 WHERE id=?').run(m.conv); /* bớt ngay, app tắt giữa chừng vẫn đúng */ } for (const c of C) kho.tinhLai1(c); }); // dòng cuối của cuộc trò chuyện đổi thì danh sách bên trái đổi cùng lúc
      if (++lan % 40 === 0) kho.set('va.kieu2', { r, n }); await new Promise(k => setTimeout(k, nghi)); if (dung()) return n;
    }
    kho.set('va.kieu2', { r, n, xong: this.nay() }); if (n) { this.log(`[thẻ Zalo] đọc lại ${n} tin cũ theo cách nhận kiểu mới (${Object.entries(loai).map(([k, s]) => `${k} ${s}`).join(', ')})`); kho.emit('nap'); } return n;
  }
  /** Thông báo của Zalo (ai ghim tin, ai vào nhóm, kết bạn, bình chọn) từng bị cất như lời của một người. Đọc lại một lần, từng khúc nhỏ ở phía sau: có bản gốc thì đọc theo bản gốc, chỉ còn chữ thì phải đúng hẳn mẫu câu của Zalo. */
  async vaBao(khuc = 1500, nghi = 15) {
    const { kho } = this; let { r = 0, n = 0, xong } = kho.get('va.bao') || {}; if (xong) return 0; const max = kho.q('SELECT max(r) r FROM goc').get().r || 0; let lan = 0; const nghi1 = () => new Promise(k => setTimeout(k, nghi)), dung = () => this.dung || !kho.db.isOpen;
    const Q = kho.q("SELECT m.r,m.id,m.ts,m.conv,m.uid,m.who,m.self,m.kind,m.text,m.x,g.c,g.type gt FROM goc g CROSS JOIN msg m ON m.r=g.r WHERE g.r>? AND g.r<=? AND (g.type IN ('chat.ecard','group.poll') OR g.c LIKE '%\"msginfo.actionlist\"%' OR g.c LIKE '%\"show.profile\"%' OR (g.type='' AND g.c LIKE '%pollId%')) AND m.del=0 AND m.conv LIKE 'z%' AND m.kind IN ('text','other','note','poll')");
    while (r < max) {
      const L = Q.all(r, r + khuc); r += khuc;
      if (L.length) kho.tx(() => { for (const m of L) {
        let c; try { c = JSON.parse(m.c); } catch { continue; } if (!c || typeof c !== 'object') continue; if (c.action === 'show.profile' && !c.title) c.title = m.text; const acc = m.conv.split(':')[0], d = docTin(c, m.gt, kho.ng.ngu(acc, m.uid, !!m.self, m.who));
        if (laBao(d)) { if (!d.text && !m.text) continue; if (m.uid || m.who || m.self || m.kind !== d.kind || m.text !== (d.text || m.text) || !laBao(m)) { kho.thanhBao(m.r, { ...d, text: d.text || m.text }); n++; } } else if (d.kind === 'poll' && m.kind === 'other' && !m.text) { kho.thay(m.r, { id: m.id, ts: m.ts, ...d }); n++; }
      } });
      if (++lan % 40 === 0) kho.set('va.bao', { r, n }); await nghi1(); if (dung()) return n;
    }
    const thay = new Set(); for (const q of ['ghim', '"ban vua ket ban voi"', '"ban da bi xoa khoi nhom"', '"is now your friend"']) {
      const L = kho.q("SELECT m.r,m.conv,m.uid,m.who,m.self,m.text FROM tim t CROSS JOIN msg m ON m.r=t.rowid WHERE tim MATCH ? AND m.kind='text' AND m.del=0 AND m.conv>='z' AND m.conv<'{'").all(`norm:${q}`);
      for (let i = 0; i < L.length; i += 200) { kho.tx(() => { for (const m of L.slice(i, i + 200)) {
        if (thay.has(m.r)) continue; thay.add(m.r); const acc = m.conv.split(':')[0], g = kho.ng.ngu(acc, m.uid, !!m.self, m.who), b = baoCu(m.text, m.self ? [g.tenMinh] : [m.who, ...(m.uid ? kho.ng.moiTen(acc, m.uid) : [])]); if (!b) continue;
        kho.thanhBao(m.r, { kind: 'other', text: !b.ten ? b.con : m.self ? xungBan(`${b.ten} ${b.con}`, g) : `${(m.uid && kho.tenOf(acc, m.uid)) || b.ten} ${b.con}`, x: { ht: 1 } }); n++;
      } }); await nghi1(); if (dung()) return n; }
    }
    kho.set('va.bao', { r, n, xong: this.nay() }); if (n) { this.log(`[thông báo Zalo] tách ${n} dòng thông báo cũ khỏi tin nhắn`); kho.emit('nap'); } return n;
  }
  async nen(lo = 30) {
    if (this.dang || this.dung) return 0; this.dang = true; let n = 0;
    try { this.tim(); for (const [r, d] of [...this.doi].filter(([, d]) => d.at <= this.nay()).slice(0, lo)) { if (this.dung) break; if (await this.doc(r, d)) n++; } this.nhoMoc(); } finally { this.dang = false; }
    if (n) this.log(`[thẻ Zalo] đọc được ${n} thẻ`); return n;
  }
  async doc(r, d = { n: 0 }) {
    const { kho } = this, m = kho.q("SELECT r,id,conv,ts,text,x FROM msg WHERE r=? AND kind='other'").get(r), x = m && JSON.parse(m.x); if (!x?.zi) { this.doi.delete(r); return false; }
    const xong = (text, o) => { const { zi, ...con } = x; this.doi.delete(r); kho.tx(() => { kho.thay(r, { id: m.id, ts: m.ts, kind: 'other', text, x: { ...con, ...o } }); if (kho.conv(m.conv)?.last_ts <= m.ts) kho.tinhLai1(m.conv); }); kho.emit('sua', { conv: m.conv, r }); return !o.mat; };
    if (!this.choPhepFn(x.zi)) return xong(m.text, { mat: 1 });
    let html = ''; try {
      const u = new URL(x.zi); u.searchParams.set('data', 'html'); const s = await this.fetchFn(u.href, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0' } });
      if ([403, 404, 410].includes(s.status)) { await s.body?.cancel(); return xong(m.text, { mat: 1 }); } if (!s.ok || (s.url && !this.choPhepFn(s.url)) || Number(s.headers.get('content-length')) > 2e6) { await s.body?.cancel(); throw new Error(`mã ${s.status}`); } html = await s.text();
    } catch (e) { d.n = (d.n || 0) + 1; d.at = this.nay() + Math.min(60, 2 ** d.n) * 6e4; this.doi.set(r, d); if (d.n === 1) this.log(`[thẻ Zalo] ${e.message}, thử lại sau`); return false; }
    if (x.the === 'nh') { const nh = docNganHang(html); return nh ? xong(chuNH(nh), { nh }) : xong(m.text, { mat: 1 }); }
    // Thẻ thông báo: chữ trên thẻ dài hơn hẳn tên thẻ thì lấy chữ trên thẻ, ngắn thì tên thẻ đã đủ
    const L = dongChu(html), t = L.join('\n').slice(0, 3000); return xong(t.length > Math.max(120, m.text.length * 1.3) ? t : m.text || t || 'Thông báo của Zalo', {});
  }
}
