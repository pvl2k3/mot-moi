// Zalo 1 do bot zalo-tg giữ đăng nhập, mà Zalo chỉ cho mỗi nick một phiên Web. Nên app không tự đăng nhập nick này: tin vẫn đọc từ kho của bot,
// còn việc người dùng bấm trong app thì nhờ bot làm hộ qua một unix socket trong thư mục data của bot (src/zalo/cong-app.ts bên bot).
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { NickZaloHet } from './zalo-het.mjs';
import { HET } from './zalo.mjs';

/** Một đầu dây tới bot: mỗi dòng một JSON, tự nối lại khi bot khởi động lại */
export class Cong extends EventEmitter {
  constructor(duong, { log = () => {}, cho = 5000, xa = 60_000 } = {}) { super(); Object.assign(this, { duong, log, cho, xa }); this.so = 0; this.doi = new Map(); this.nghi = cho; }
  mo() {
    if (this.tatHan || this.s) return; const s = this.s = net.connect(this.duong); let phan = []; s.setEncoding('utf8');
    s.on('data', b => { let i, d = 0; while ((i = b.indexOf('\n', d)) >= 0) { phan.push(b.slice(d, i)); const dong = phan.join(''); phan = []; d = i + 1; let o; try { o = JSON.parse(dong); } catch { continue; } this.nhan(o); } if (d < b.length) phan.push(b.slice(d)); });
    s.on('error', () => {}); // luôn có close theo sau
    s.on('close', () => { this.s = null; const co = this.noiRoi; this.noiRoi = false; for (const x of this.doi.values()) x.ko(new Error('Bot vừa ngắt giữa chừng, chưa chắc việc này đã xong. Xem lại trên điện thoại trước khi làm lại.')); this.doi.clear(); if (co) this.emit('mat'); if (this.tatHan) return; clearTimeout(this.hen); this.hen = setTimeout(() => this.mo(), this.nghi); this.hen.unref?.(); this.nghi = Math.min(this.xa, this.nghi * 2); });
  }
  nhan(o) {
    if (o.chao) { this.noiRoi = true; this.nghi = this.cho; this.emit('chao', o); return; } if (o.k) { this.emit('viec', o); return; }
    const x = this.doi.get(o.id); if (!x) return; this.doi.delete(o.id); if (o.ok) x.xong(o.v); else x.ko(Object.assign(new Error(String(o.e || 'Zalo báo lỗi')), o.code !== undefined ? { code: o.code } : {}));
  }
  goi(m, a) { return new Promise((xong, ko) => { if (!this.s || !this.noiRoi) return ko(new Error('Chưa nối được với bot đang giữ Zalo 1')); const id = ++this.so; this.doi.set(id, { xong, ko }); this.s.write(`${JSON.stringify({ id, m, a })}\n`); }); }
  tat() { this.tatHan = true; clearTimeout(this.hen); this.s?.destroy(); }
}

const LAU = 6 * 36e5, DUT = 'Bot đang mất kết nối với Zalo nên Zalo 1 tạm thời chỉ xem được. Bot tự nối lại.';

export class NickCau extends NickZaloHet {
  /** bot: NguonBot đang đọc kho tin. san: gọi khi lần đầu nối được với cổng của bot. */
  constructor(o) {
    super(o); this.bot = o.bot; this.san = o.san || (() => {}); this.tuyCong = o.cong; this.daCu = true; this.nhoGoc = new Map(); this.viecCo = new Set(); this.lucTen = Number(this.kho.get(`${this.acc}.napTen`)) || 0; this.nghiHoi = 4000; this.bot.cau = this;
    const L = this.tai = new EventEmitter(); L.setMaxListeners(50); L.start = L.stop = () => {};
    this.tay = new Proxy({}, { get: (_, k) => (k === 'listener' ? L : k === 'getOwnId' ? () => this.uidBot : this.viecCo.has(k) ? (...a) => this.cong.goi(k, a) : undefined) });
  }
  get cfg() { return null; }
  luu() { /* bot giữ phiên đăng nhập, app không cất gì */ }
  get khongCu() { return true; }
  async khoiDong() {
    if (this.cong) return; const c = this.cong = new Cong(path.join(this.bot.data, 'cong-app.sock'), { log: this.log, ...this.tuyCong });
    c.on('chao', o => { this.chao(o).catch(e => this.log(`[${this.acc}] cổng bot: ${e.message}`)); }); c.on('mat', () => { this.log(`[${this.acc}] mất cổng của bot`); this.dat({ st: 'dut', loi: 'Bot zalo-tg đang khởi động lại hoặc đã tắt nên Zalo 1 tạm thời chỉ xem được. App tự nối lại.' }); });
    c.on('viec', o => { if (o.k === 'noi') { if (o.ok && this.tt.st === 'dut' && this.api) this.nhoBu(); this.dat(o.ok ? { st: 'ok' } : { st: 'dut', loi: DUT }); return; } if (this.api && Array.isArray(o.d)) this.tai.emit(o.k, ...o.d); }); c.mo();
  }
  async chao(o) {
    this.viecCo = new Set(o.viec || []); this.uidBot = String(o.uid || ''); if (!this.uidBot) { this.dat({ st: 'dut', loi: 'Bot chưa đăng nhập Zalo. Gửi /login cho bot trong Telegram.' }); return; }
    const moi = !this.api || this.uid !== this.uidBot; this.log(`[${this.acc}] nối được cổng của bot, ${this.viecCo.size} việc${o.ok ? '' : ', bot chưa nối xong Zalo'}`);
    if (!moi) { this.dsCu = null; this.dat(o.ok ? { st: 'ok' } : { st: 'dut', loi: DUT }); this.xinMuc().catch(() => {}); /* bot vừa lên bản mới thì có thể làm được thêm việc */ this.vaCuoc(); if (o.ok) await this.dongBoDS(); return; }
    this.tai.removeAllListeners(); this.nheNhang = true; const p = this.vao(this.tay); this.dat(o.ok ? { st: 'ok' } : { st: 'dut', loi: DUT }); this.san(); await p;
  }
  /** Bot nối lại nhanh thì chỉ tự xin bù 3 phút, trong khi đường nối có thể đã chết ngầm từ lâu. App biết tin cuối về lúc nào
   *  nên ghi số phút cần bù vào tệp yêu cầu mà bot vẫn đọc mỗi phút. Đợi hơn một phút để không chen vào lượt bot đang tự chạy. */
  nhoBu() {
    const { kho, acc } = this, tu = Math.max(...[0, 1].map(t => kho.tinCuoi(acc, t)?.ts || 0)); if (!tu) return; clearTimeout(this.henBu);
    this.henBu = setTimeout(() => { const p = Math.min(14 * 1440, Math.ceil((Date.now() - tu) / 6e4) + 5); try { fs.writeFileSync(path.join(this.bot.data, 'lay-bu-ngay.txt'), String(p)); this.log(`[${acc}] Zalo vừa nối lại, nhờ bot lấy bù ${p} phút`); } catch (e) { this.log(`[${acc}] không nhờ bot lấy bù được: ${e.message}`); } }, this.choBu ?? 100_000); this.henBu.unref?.();
  }
  async qr() { throw new Error('Zalo 1 do bot giữ đăng nhập, không quét mã ở đây'); }
  async ngat() { throw new Error('Zalo 1 do bot giữ đăng nhập, không ngắt ở đây được'); }
  dungLai() { clearTimeout(this.henBu); super.dungLai(); this.cong?.tat(); }
  noi() { if (!this.api || this.tt.st !== 'ok') throw new Error(this.tt.loi || 'Chưa nối được với bot đang giữ Zalo 1'); return this.api; }

  /** Danh bạ có thể lớn, nên khi app khởi động lại thì dùng bản đã lưu, quá 6 giờ mới hỏi Zalo */
  async napTen() {
    const { kho, acc } = this, nhe = this.nheNhang; this.nheNhang = false;
    if (nhe && Date.now() - this.lucTen < LAU) { this.ban = kho.get(`${acc}.ban`) || []; this.sdtBan = new Map(Object.entries(kho.get(`${acc}.sdt`) || {})); return; }
    await super.napTen(); kho.set(`${acc}.sdt`, Object.fromEntries(this.sdtBan)); this.lucTen = Date.now(); kho.set(`${acc}.napTen`, this.lucTen); this.xepNhom();
  }
  /** Kho của bot còn giữ nhóm mà nick đã rời từ trước. Zalo không liệt kê nữa thì nhóm đó chỉ còn để xem lại. */
  xepNhom() {
    const { kho, acc } = this, co = new Set(this.dsNhom || []); if (!co.size) return 0; let n = 0;
    kho.tx(() => { for (const c of kho.q('SELECT id,zid FROM conv WHERE acc=? AND type=1').all(acc)) { const k = `roi:${c.id}`, r = kho.get(k); if (co.has(c.zid)) { if (r?.ly === 'khong') kho.q('DELETE FROM kv WHERE k=?').run(k); } else if (!r) { kho.set(k, { ts: Date.now(), ly: 'khong' }); n++; } } });
    if (n) { this.log(`[${acc}] ${n} nhóm nick này không còn tham gia`); kho.emit('nap'); } return n;
  }
  async dongBoDS() { await super.dongBoDS(); if (this.api && this.lucTen && Date.now() - this.lucTen > LAU && !this.dangTen) { this.dangTen = true; this.napTen().catch(e => this.log(`[${this.acc}] danh bạ: ${e.message}`)).finally(() => { this.dangTen = false; }); } }
  async napNhom() { /* tin nằm ở kho của bot */ }
  async cuHon() { return { them: 0, het: true }; }
  async dongBo() { throw new Error('Tin của Zalo 1 lấy từ bot, không lấy từ điện thoại'); }

  /* ---- mã gốc của tin: cần cho trả lời, cảm xúc, thu hồi, ghim, xoá ---- */
  /** Tin bot vừa nhận: nội dung thì đợi kho của bot, ở đây chỉ giữ mã gốc */
  nhan(m) {
    const { kho, acc } = this, d = m?.data || {}, id = `${acc}:${d.msgId}`; if (!/^\d+$/.test(d.msgId || '')) return null; const k = `roi:${acc}:1:${m.threadId}`; if (m.type === 1 && kho.get(k)?.ly === 'khong') { kho.q('DELETE FROM kv WHERE k=?').run(k); kho.emit('nap'); }
    const o = { cli: d.cliMsgId, type: d.msgType, c: d.content, ext: d.propertyExt, ttl: d.ttl }, r = kho.q('SELECT r,conv FROM msg WHERE id=?').get(id); if (r) { kho.setGoc(r.r, o); kho.emit('sua', r); return null; }
    this.nhoGoc.set(id, o); if (this.nhoGoc.size > 2000) this.nhoGoc.delete(this.nhoGoc.keys().next().value); return null;
  }
  /** NguonBot gọi khi một tin vừa vào kho của app */
  ganGoc(id, r) { const o = this.nhoGoc.get(id); if (!o) return; this.nhoGoc.delete(id); this.kho.setGoc(r, o); }
  /** Tin cũ chưa có mã gốc thì tìm trong kho của bot */
  timGoc(r) {
    const { kho, acc } = this; if (kho.q('SELECT 1 FROM goc WHERE r=?').get(r)) return true; const id = kho.q('SELECT id FROM msg WHERE r=?').get(r)?.id.slice(acc.length + 1); if (!/^\d+$/.test(id || '')) return false;
    const o = this.bot.quote(id); if (!Number(o?.cliMsgId)) return false; kho.setGoc(r, { cli: o.cliMsgId, type: o.msgType, c: o.content, ext: o.propertyExt, ttl: o.ttl }); return true;
  }
  buGoc(tin) { this.kho.tx(() => { for (const m of tin) if (!m.g && !m.del && this.timGoc(m.r)) m.g = 1; }); return tin; }
  goc(r) { this.timGoc(Number(r)); return super.goc(r); }
  async daXem(conv, n) { this.kho.tx(() => { for (const m of this.kho.q('SELECT r FROM msg WHERE conv=? AND self=0 ORDER BY ts DESC LIMIT ?').all(conv, Math.min(50, Math.max(1, n)))) this.timGoc(m.r); }); return super.daXem(conv, n); }
  async xoaChat(conv) {
    const c = this.cua(conv), { kho } = this, l = kho.q("SELECT r,id FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC,r DESC LIMIT 20").all(conv);
    // Nhóm tắt chuyển sang Telegram thì bot không cất mã gốc, hỏi lại Zalo
    if (l.length && !this.timGoc(l[0].r)) { if (c.type === 1 && this.viecCo.has('getGroupChatHistory')) { const h = await HET(this.noi().getGroupChatHistory(c.zid, 20), 20_000, '').catch(() => null); for (const g of h?.groupMsgs || []) { const d = g.data || g, m = l.find(m => m.id === `${this.acc}:${d.msgId}`); if (m) kho.setGoc(m.r, { cli: d.cliMsgId, type: d.msgType, c: d.content, ttl: d.ttl }); } } for (const m of l) if (this.timGoc(m.r)) break; }
    return super.xoaChat(conv);
  }
}
