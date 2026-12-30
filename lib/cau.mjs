// Zalo 1 do bot zalo-tg giữ đăng nhập, mà Zalo chỉ cho mỗi nick một phiên Web. Nên app không tự đăng nhập nick này: tin vẫn đọc từ kho của bot,
// còn việc người dùng bấm trong app thì nhờ bot làm hộ qua một unix socket trong thư mục data của bot (src/zalo/cong-app.ts bên bot).
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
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
  goi(m, a) { return new Promise((xong, ko) => { if (!this.s || !this.noiRoi) return ko(new Error('Chưa nối được với bot đang giữ nick Zalo này')); const id = ++this.so; this.doi.set(id, { xong, ko }); this.s.write(`${JSON.stringify({ id, m, a })}\n`); }); }
  tat() { this.tatHan = true; clearTimeout(this.hen); this.s?.destroy(); }
}

const LAU = 6 * 36e5, DUT = 'Bot đang mất kết nối với Zalo nên nick này tạm thời chỉ xem được. Bot tự nối lại.';

export class NickCau extends NickZaloHet {
  /** bot: NguonBot đang đọc kho tin. san: gọi khi lần đầu nối được với cổng của bot. */
  constructor(o) {
    super(o); this.bot = o.bot; this.san = o.san || (() => {}); this.tuyCong = o.cong; this.daCu = true; this.nhoGoc = new Map(); this.viecCo = new Set(); this.lucTen = Number(this.kho.get(`${this.acc}.napTen`)) || 0; this.nghiHoi = 4000; this.bot.cau = this;
    const L = this.tai = new EventEmitter(); L.setMaxListeners(50); L.start = L.stop = () => {}; this.hoiOng = new Map(); L.sendRequest = (cmd, sub, data, han = 10_000) => new Promise((xong, ko) => { const reqId = `req_mm${randomBytes(4).toString('hex')}`, h = setTimeout(() => { this.hoiOng.delete(reqId); ko(new Error(`Zalo không trả lời lệnh ${cmd}`)); }, han); this.hoiOng.set(reqId, { cmd, xong: v => { clearTimeout(h); xong(v); } }); this.cong.goi('mmOngGui', [{ cmd, data: { data, reqId } }]).catch(e => { clearTimeout(h); this.hoiOng.delete(reqId); ko(e); }); });
    this.tay = new Proxy({}, { get: (_, k) => (k === 'listener' ? L : k === 'getOwnId' ? () => this.uidBot : k === 'decryptGlobalID' ? l => this.cong.goi('mmGid', [{ ds: [].concat(l) }]) : this.viecCo.has(k) ? (...a) => this.cong.goi(k, a) : undefined) });
  }
  get cfg() { return null; }
  luu() { /* bot giữ phiên đăng nhập, app không cất gì */ }
  /** Xin tin cũ từ điện thoại cũng đi qua đường ống của bot */
  get khongCu() { return !this.viecCo.has('mmOngGui'); }
  /** Bot báo lúc nào đứt, lúc nào nối lại, app không tự biết đường nối của bot */
  get thong() { return !!this.api && this.tt.st === 'ok'; }
  get chuaThong() { return this.uidBot ? super.chuaThong : this.tt.loi || 'Nick này chưa nối'; }
  get khongCuNhom() { return true; } // bot tự lấy bù tin nhóm vào kho của nó
  async khoiDong() {
    if (this.cong) return; const c = this.cong = new Cong(path.join(this.bot.data, 'cong-app.sock'), { log: this.log, ...this.tuyCong });
    c.on('chao', o => { this.chao(o).catch(e => this.log(`[${this.acc}] cổng bot: ${e.message}`)); }); c.on('mat', () => { this.log(`[${this.acc}] mất cổng của bot`); this.dat({ st: 'dut', loi: 'Bot zalo-tg đang khởi động lại hoặc đã tắt nên nick Zalo này tạm thời chỉ xem được. App tự nối lại.' }); this.tai.emit('disconnected', 0); }); // đang hỏi điện thoại dở thì biết ngay là phải đợi
    c.on('viec', o => { if (o.k === 'mm_ong') { this.docOng(); return; } if (o.k === 'noi') { if (o.ok) this.chayKin(); if (o.ok && this.tt.st === 'dut' && this.api) this.nhoBu(); this.dat(o.ok ? { st: 'ok' } : { st: 'dut', loi: DUT }); if (!o.ok) this.tai.emit('disconnected', 0); return; } if (this.api && Array.isArray(o.d)) this.tai.emit(o.k, ...o.d); }); c.mo();
  }
  async chao(o) {
    this.viecCo = new Set(o.viec || []); this.uidBot = String(o.uid || ''); if (!this.uidBot) { this.dat({ st: 'dut', loi: 'Bot chưa đăng nhập Zalo. Gửi /login cho bot trong Telegram.' }); return; }
    const moi = !this.api || this.uid !== this.uidBot; this.log(`[${this.acc}] nối được cổng của bot, ${this.viecCo.size} việc${o.ok ? '' : ', bot chưa nối xong Zalo'}`);
    if (!moi) { this.dsCu = null; this.dat(o.ok ? { st: 'ok' } : { st: 'dut', loi: DUT }); this.xinMuc().catch(() => {}); /* bot vừa lên bản mới thì có thể làm được thêm việc */ this.vaCuoc(); this.docOng(); if (o.ok) { this.chayKin(); await this.dongBoDS(); } return; }
    this.tai.removeAllListeners(); this.nheNhang = true; const p = this.vao(this.tay); this.dat(o.ok ? { st: 'ok' } : { st: 'dut', loi: DUT }); this.san(); this.docOng(); if (o.ok) this.chayKin(); await p;
  }
  /* ---- tin mã hoá đầu cuối: bot chỉ là đường ống, khoá và phép mở nằm ở app ---- */
  duongKin(api, bao) { this.baoOng = bao; const co = v => { if (!this.viecCo.has(v)) throw new Error('bot chưa có đường cho tin mã hoá'); }; return { gui: async (cmd, data) => { co('mmOngGui'); await api.mmOngGui({ cmd, data }); }, nhan: async ds => { co('mmKinNhan'); await api.mmKinNhan({ ds }); } }; }
  chayKin(sau) { if (this.viecCo.has('mmOngGui')) super.chayKin(sau); }
  /** Bot ghi từng khung vào data/ong.jsonl (đầy thì đổi tên thành ong.1.jsonl). Đọc tiếp từ chỗ đã xử lý xong, nên app tắt lúc nào cũng không mất tin. */
  docOng() {
    if (!this.baoOng || !this.kin) return; const k = `kin.ong.${this.acc}`, f = path.join(this.bot.data, 'ong.jsonl'), doc = (tep, tu) => { let h; try { h = fs.openSync(tep, 'r'); const s = fs.fstatSync(h); if (tu > s.size) tu = 0; const b = Buffer.alloc(s.size - tu); fs.readSync(h, b, 0, b.length, tu); return { ino: s.ino, b: b.subarray(0, b.lastIndexOf(10) + 1), tu }; } catch { return null; } finally { if (h !== undefined) fs.closeSync(h); } };
    const xu = r => { let d = r.tu; for (const l of r.b.toString('utf8').split('\n')) { if (!l) continue; const den = d += Buffer.byteLength(l) + 1; let o; try { o = JSON.parse(l); } catch { continue; } const p = this.khungOng(o); Promise.resolve(p).then(() => this.kho.set(k, { ino: r.ino, off: den })); } this.ong = { ino: r.ino, off: d }; };
    const o = this.ong ??= this.kho.get(k) || { ino: 0, off: 0 }; let s; try { s = fs.statSync(f); } catch { return; } if (o.ino && s.ino !== o.ino) { const c = doc(`${f.slice(0, -6)}.1.jsonl`, o.off); if (c?.ino === o.ino) xu(c); this.ong = { ino: s.ino, off: 0 }; } const r = doc(f, this.ong.off); if (r) xu(r);
  }
  /** Câu trả lời và tín hiệu của việc lấy tin cũ thì đưa về đúng dạng mà lib/dongbo.mjs quen dùng, còn lại là tin mã hoá */
  khungOng({ cmd, d, t }) {
    if (cmd === 601) { if (Date.now() - t < 6e4) for (const c of d?.data?.controls || []) { const x = c?.content?.data; try { this.tai.emit('sync_event', { act: c.content.act, data: typeof x === 'string' ? JSON.parse(x) : x || {} }); } catch { /* dạng lạ */ } } return null; }
    if (cmd < 590 || cmd > 592) return this.baoOng(cmd, d); const v = d?.data && typeof d.data === 'object' ? d.data : d, id = [v?.reqId, d?.reqId].find(x => typeof x === 'string'), p = id && this.hoiOng.get(id); if (p?.cmd === cmd) { this.hoiOng.delete(id); p.xong({ code: Number(d?.error_code) || 0, message: String(d?.error_message || ''), data: v }); } return null;
  }
  async tinKin(d) { this.boDauKin(d, this.tinThuong(d).threadId); await this.api.mmOngTin({ tin: d }); }
  /** Bot nối lại nhanh thì chỉ tự xin bù 3 phút, trong khi đường nối có thể đã chết ngầm từ lâu. App biết tin cuối về lúc nào
   *  nên ghi số phút cần bù vào tệp yêu cầu mà bot vẫn đọc mỗi phút. Đợi hơn một phút để không chen vào lượt bot đang tự chạy. */
  nhoBu() {
    const { kho, acc } = this, tu = Math.max(...[0, 1].map(t => kho.tinCuoi(acc, t)?.ts || 0)); if (!tu) return; clearTimeout(this.henBu);
    this.henBu = setTimeout(() => { const p = Math.min(14 * 1440, Math.ceil((Date.now() - tu) / 6e4) + 5); try { fs.writeFileSync(path.join(this.bot.data, 'lay-bu-ngay.txt'), String(p)); this.log(`[${acc}] Zalo vừa nối lại, nhờ bot lấy bù ${p} phút`); } catch (e) { this.log(`[${acc}] không nhờ bot lấy bù được: ${e.message}`); } }, this.choBu ?? 100_000); this.henBu.unref?.();
  }
  async qr() { throw new Error('Nick Zalo này do bot giữ đăng nhập, không quét mã ở đây'); }
  async ngat() { throw new Error('Nick Zalo này do bot giữ đăng nhập, không ngắt ở đây được'); }
  dungLai() { clearTimeout(this.henBu); super.dungLai(); this.cong?.tat(); }
  noi() { if (!this.api || this.tt.st !== 'ok') throw new Error(this.tt.loi || 'Chưa nối được với bot đang giữ nick Zalo này'); return this.api; }

  /** Bản số điện thoại đã lưu đi theo mỗi lần đọc danh bạ. Để cũ thì khởi động lại sẽ cất nhầm số mà họ đã ẩn và chủ đã xoá. */
  ghiBan(...x) { const n = super.ghiBan(...x), { kho, acc } = this, m = this.sdtBan && Object.fromEntries(this.sdtBan); if (m && JSON.stringify(m) !== JSON.stringify(kho.get(`${acc}.sdt`) || {})) kho.set(`${acc}.sdt`, m); return n; }
  /** Danh bạ có thể lớn, nên khi app khởi động lại thì dùng bản đã lưu, quá 6 giờ mới hỏi Zalo */
  async napTen() {
    const { kho, acc } = this, nhe = this.nheNhang; this.nheNhang = false;
    if (nhe && Date.now() - this.lucTen < LAU) { this.ban = kho.get(`${acc}.ban`) || []; this.sdtBan = new Map(Object.entries(kho.get(`${acc}.sdt`) || {})); this.giuSoBan(); return; }
    await super.napTen(); this.lucTen = Date.now(); kho.set(`${acc}.napTen`, this.lucTen); this.xepNhom();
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
  buGoc(tin) { this.kho.tx(() => { for (const m of tin) if (!m.g && !m.del && this.timGoc(m.r)) m.g = 1; }); return super.buGoc(tin); }
  trichDan(r) { this.timGoc(Number(r)); return super.trichDan(r); }
  goc(r) { this.timGoc(Number(r)); return super.goc(r); }
  async daXem(conv, n) { this.kho.tx(() => { for (const m of this.kho.q('SELECT r FROM msg WHERE conv=? AND self=0 ORDER BY ts DESC LIMIT ?').all(conv, Math.min(50, Math.max(1, n)))) this.timGoc(m.r); }); return super.daXem(conv, n); }
  async xoaChat(conv) {
    const c = this.cua(conv), { kho } = this, l = kho.q("SELECT r,id FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC,r DESC LIMIT 20").all(conv);
    // Nhóm tắt chuyển sang Telegram thì bot không cất mã gốc, hỏi lại Zalo
    if (l.length && !this.timGoc(l[0].r)) { if (c.type === 1 && this.viecCo.has('getGroupChatHistory')) { const h = await HET(this.noi().getGroupChatHistory(c.zid, 20), 20_000, '').catch(() => null); for (const g of h?.groupMsgs || []) { const d = g.data || g, m = l.find(m => m.id === `${this.acc}:${d.msgId}`); if (m) kho.setGoc(m.r, { cli: d.cliMsgId, type: d.msgType, c: d.content, ttl: d.ttl }); } } for (const m of l) if (this.timGoc(m.r)) break; }
    return super.xoaChat(conv);
  }
}
