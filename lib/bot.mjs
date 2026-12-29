// Đọc kho tin của bot zalo-tg. CHỈ ĐỌC: không ghi, không khoá, không khởi động lại gì của bot. (Chỗ duy nhất app ghi sang là tệp yêu cầu lấy bù, xem nhoBu trong cau.mjs.)
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { docTin, flat, khungTrich, mot } from './norm.mjs';
import { GocViec, khoaViec, tenGoc } from './goc-viec.mjs';

const CHUA = new Set(['Chưa rõ tên', 'Nhóm chưa rõ tên', 'Nhóm mới']);
const NGHI = () => new Promise(r => setImmediate(r));
const J = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const moc = f => { try { const s = fs.statSync(f); return `${s.ino}:${s.size}:${Math.round(s.mtimeMs)}`; } catch { return ''; } };
const JSONL = ['hoi-luu-tru.jsonl', 'todo-backfill.jsonl.truoc-gop', 'todo-backfill.jsonl', 'todo-inbound.jsonl', 'todo-outgoing.jsonl'];
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', mp4: 'video/mp4', aac: 'audio/aac', m4a: 'audio/mp4', mp3: 'audio/mpeg', mov: 'video/quicktime', webm: 'video/webm', wav: 'audio/wav', ogg: 'audio/ogg', bmp: 'image/bmp' };
export const mimeOf = n => MIME[path.extname(n).slice(1).toLowerCase()] || 'application/octet-stream';

export class NguonBot {
  constructor({ kho, dir, acc = 'z1', nhom = '', log = console.log }) { Object.assign(this, { kho, dir, acc, nhom, log }); this.data = path.join(dir, 'data'); this.moc = {}; this.off = 0; this.ino = 0; }
  get co() { return fs.existsSync(path.join(this.data, 'messages.db')); }

  /** Tên hội thoại, tên người, mã của chính chủ */
  napTen() {
    const f = path.join(this.data, 'topics.json'), g = path.join(this.data, 'zalo-names.json'), k = moc(f) + moc(g);
    if (this.moc.ten === k) return false; this.moc.ten = k;
    const { kho, acc, tuZalo } = this, tp = Object.values(J(f, {}).topics || {}), nm = J(g, {}), xau = (u, n) => kho.tenXau(acc, u, n), ten = (u, n) => { if (xau(u, n) || kho.ng.daDat(acc, u)) return; const co = kho.tenOf(acc, u); if (!tuZalo || xau(u, co)) kho.setTen(acc, u, n); };
    if (nm.self?.name) kho.q('UPDATE acc SET who=? WHERE id=?').run(String(nm.self.name), acc);
    kho.tx(() => {
      for (const t of tp) if (t?.zaloId) { const type = t.type === 1 ? 1 : 0, u = String(t.zaloId), co = kho.conv(`${acc}:${type}:${u}`)?.name, giu = type ? tuZalo && co && !CHUA.has(co) : xau(u, t.name) || kho.ng.daDat(acc, u) || (tuZalo && !xau(u, co)); kho.setConv({ acc, zid: u, type, name: giu ? '' : t.name, topic: Number(t.topicId) || null }); if (!type) ten(u, t.name); }
      for (const [u, n] of Object.entries(nm.names || {})) ten(u, typeof n === 'string' ? n : n?.name);
      for (const [u, h] of Object.entries(nm.avatars || {})) kho.setAnh(acc, 'u', u, h); for (const [g, h] of Object.entries(nm.groupAvatars || {})) kho.setAnh(acc, 'g', g, h);
    });
    if (nm.self?.uid) kho.set('bot.self', String(nm.self.uid));
    this.self = String(nm.self?.uid || kho.get('bot.self') || '');
    return true;
  }
  /** App vừa lấy tên thẳng từ Zalo thì tên trong kho của bot chỉ để bù chỗ thiếu */
  get tuZalo() { return Date.now() - (this.cau?.lucTen || 0) < 48 * 36e5; }
  /** Bản gốc bot cất để trả lời trích dẫn, tra theo mã tin Zalo */
  quote(id) { const d = this.mo().prepare('SELECT q.data FROM msg_key k JOIN quote q ON q.tg_msg_id=k.tg_msg_id WHERE k.zalo_msg_id=?').get(id)?.data; if (!d) return null; try { const o = JSON.parse(d); return String(o.msgId) === id ? o : null; } catch { return null; } }
  laMinh(uid, isSelf) { return isSelf === true || String(uid) === '0' || (!!this.self && String(uid) === this.self); }

  them(o, live, tg = null) {
    const { kho, acc } = this, type = (o.type ?? o.threadType) === 1 ? 1 : 0, zid = String(o.zaloId || ''); let ts = Number(o.ts);
    if (!zid || !(ts > 0)) return null;
    if (ts < 1e11) ts *= 1000;
    const conv = `${acc}:${type}:${zid}`, cu = kho.q('SELECT name FROM conv WHERE id=?').get(conv), minh = o.msgId && String(o.msgId) !== '0' ? this.laMinh(o.uidFrom ?? '', o.isSelf) : o.isOwner !== false;
    if (type) { if (!cu) kho.setConv({ acc, zid, type, name: o.conv || 'Nhóm chưa rõ tên' }); } else if (!cu || kho.tenXau(acc, zid, cu.name)) { // tin do mình gửi thì dName là tên mình, không phải tên người kia
      const t = [kho.tenOf(acc, zid), minh ? '' : o.dName].find(t => !kho.tenXau(acc, zid, t)); if (!cu || t) { kho.setConv({ acc, zid, type, name: t || '' }); if (cu && live) kho.emit('nap'); }
    }
    if (live) this.cau?.xinAnh([type ? (minh ? '' : String(o.uidFrom ?? '')) : zid]); // người mới thì hỏi Zalo tên và ảnh đại diện
    const id = o.msgId && String(o.msgId) !== '0' ? String(o.msgId) : null;
    if (!id) { // tin chủ gõ từ Telegram, chưa có mã Zalo: bỏ nếu đã có bản có mã
      const text = String(o.text ?? o.content ?? ''), self = o.isOwner !== false;
      if (!text) return null;
      if (kho.q('SELECT 1 FROM msg WHERE conv=? AND ts BETWEEN ? AND ? AND self=? AND text=?').get(conv, ts - 12e4, ts + 12e4, self ? 1 : 0, text)) return null;
      return kho.add({ id: `${acc}:out${ts}:${zid}`, conv, ts, uid: self || type ? '' : zid, self, who: self ? '' : o.name || '', kind: 'text', text }, live);
    }
    const self = this.laMinh(o.uidFrom ?? '', o.isSelf), uid = String(o.uidFrom ?? '') || (self || type ? '' : zid);
    // Bot cất tên họ tự đặt. Tin mới thì ghi nhận, khác tên đang hiện thì hỏi Zalo; tin cũ chỉ bù cho người chưa có tên.
    if (o.dName && !self) { if (kho.tenXau(acc, uid, kho.tenOf(acc, uid)) || (live && !this.tuZalo && !kho.ng.daDat(acc, uid))) { if (!kho.tenXau(acc, uid, o.dName)) kho.setTen(acc, uid, o.dName); } else if (live && kho.ng.zalo(acc, uid, o.dName)) this.cau?.hoiTen(uid); }
    const d = docTin(o.content, o.msgType, kho.ng.ngu(acc, uid, self, o.dName));
    if (d.kind === 'undo') { const g = o.content?.deleteMsg ? String(o.content.globalMsgId ?? '') : ''; const m = g && kho.q('SELECT r FROM msg WHERE id=? AND del=0').get(`${acc}:${g}`); if (m) { kho.q('UPDATE msg SET del=1 WHERE r=?').run(m.r); kho.emit('thuhoi', m.r); } }
    const rp = o.reply ? khungTrich(o.reply, this.laMinh(o.reply.uid)) : null;
    // Tin gửi từ app: bot nhận lại từ Zalo thì thay vào bản tạm app đã hiện, không thành hai tin
    const ma = `${acc}:${id}`, tam = self && live && this.cau && d.kind !== 'undo' ? this.cau.khopTam(ma, conv, d, ts) : null; if (tam) { if (tg) kho.q('UPDATE msg SET tg=? WHERE r=?').run(tg, tam); this.cau.ganGoc(ma, tam); kho.emit('sua', { conv, r: tam }); return null; }
    const r = kho.add({ id: ma, conv, ts, uid, self, who: self ? '' : o.dName || kho.tenOf(acc, uid) || (type === 0 ? kho.tenOf(acc, zid) : ''), ...d, reply: rp, tg }, live); if (r) this.cau?.ganGoc(ma, r); return r;
  }

  /** Nhập lần đầu: toàn bộ messages.db và các file jsonl. Chạy lại nhiều lần cũng không trùng. */
  async nhap(bao = () => {}) {
    const { kho } = this, t0 = Date.now(); this.napTen();
    let i = 0, moi = 0; const dem = {}, sua = kho.get('bot.nhap') ? new Set() : null; // lần sau chỉ tính lại cuộc có tin mới: tính hết cả tài khoản là đứng app hơn chục giây khi kho lớn
    const lo = async (it, f) => { let b = []; const x = () => { kho.tx(() => { for (const o of b) { const r = f(o); if (r) { moi++; sua?.add(kho.q('SELECT conv FROM msg WHERE r=?').get(r)?.conv); } } }); i += b.length; b = []; bao(i); }; for (const o of it) { b.push(o); if (b.length >= 1000) { x(); await NGHI(); } } if (b.length) x(); };
    for (const f of JSONL) {
      const p = path.join(this.data, f); if (!fs.existsSync(p)) continue;
      const buf = fs.readFileSync(p); if (f === 'todo-inbound.jsonl') { this.off = buf.lastIndexOf(10) + 1; this.ino = fs.statSync(p).ino; } else this.moc[f] = moc(p);
      const ls = buf.subarray(0, buf.lastIndexOf(10) + 1).toString('utf8').split('\n').filter(Boolean); dem[f] = ls.length;
      await lo(ls, l => { try { return this.them(JSON.parse(l), false); } catch { return null; } });
    }
    const db = this.mo(); let last = 0, cu = 0; dem.quote = 0;
    for (;;) {
      const rs = db.prepare('SELECT tg_msg_id g,data,created_at c FROM quote WHERE tg_msg_id>? ORDER BY tg_msg_id LIMIT 4000').all(last); if (!rs.length) break;
      dem.quote += rs.length;
      await lo(rs, r => { last = r.g; cu = Math.max(cu, r.c); try { return this.them(JSON.parse(r.data), false, r.g); } catch { return null; } });
    }
    this.cu = cu; this.vaTen(); kho.tinhLai(this.acc, sua); this.tinhTat(); this.nhanTep(); this.napViec();
    kho.set('bot.nhap', { ts: Date.now(), dem, moi, ms: Date.now() - t0 }); kho.set('bot.cu', cu); kho.set('bot.day', this.mo().prepare('SELECT min(created_at) t FROM quote').get().t || 0);
    this.log(`[bot] nhập xong ${JSON.stringify(dem)}, tin mới ${moi}, ${Date.now() - t0} ms`);
    return { dem, moi };
  }
  mo() { return this.db ??= new DatabaseSync(path.join(this.data, 'messages.db'), { readOnly: true }); }

  /** Đổi khi chủ vừa gửi gì đó từ Telegram sang Zalo */
  mocGui() { return moc(path.join(this.data, 'echo-seen.json')) + moc(path.join(this.data, 'todo-outgoing.jsonl')); }
  coQuote(tg) { return !!this.mo().prepare('SELECT 1 FROM quote WHERE tg_msg_id=?').get(tg); }
  vaTen() { return this.kho.vaTen(this.acc); }
  /** Ảnh đại diện nhóm: bot ghim sẵn một tấm trong nhóm Telegram */
  anhNhom() {
    const { kho, acc } = this, tu = kho.get('bot.anhnhom') || 0, den = kho.q('SELECT max(r) r FROM msg').get().r || 0; let n = 0; // lần đầu dò hết ảnh, các lần sau chỉ xem tin thêm vào từ lần trước
    kho.tx(() => { for (const x of kho.db.prepare(`SELECT max(m.r) r,c.zid FROM msg m JOIN conv c ON c.id=m.conv WHERE c.acc=? AND c.type=1 AND ${tu ? '+' : ''}m.kind='photo' AND m.r>? AND m.text LIKE '🖼 Ảnh đại diện nhóm%' GROUP BY c.id`).all(acc, tu)) if (!kho.coAnh(acc, 'g', x.zid) && kho.setAnh(acc, 'g', x.zid, `r:${x.r}`)) n++; kho.set('bot.anhnhom', den); });
    return n;
  }
  /** Nhóm đã tắt chuyển sang Telegram: có tin gần đây nhưng không tin nào có mã Telegram */
  tinhTat() {
    const { kho, acc } = this, tu = Date.now() - 14 * 864e5;
    const rs = kho.db.prepare('SELECT c.id, count(*) n, count(m.tg) g FROM conv c JOIN msg m ON m.conv=c.id AND m.ts>? WHERE c.acc=? AND c.type=1 GROUP BY c.id').all(tu, acc);
    kho.tx(() => { for (const x of rs) kho.q('UPDATE conv SET quiet=? WHERE id=? AND quiet<>?').run(x.n >= 5 && x.g / x.n < .1 ? 1 : 0, x.id, x.n >= 5 && x.g / x.n < .1 ? 1 : 0); });
  }
  /** Ảnh và tệp bot đã tải sẵn: tên file bắt đầu bằng mã tin. Ghi đường dẫn, bộ tải sẽ chép về kho riêng. */
  nhanTep() {
    const { kho, acc } = this; let n = 0, chu = 0;
    const coT = kho.q('SELECT st,path FROM tep WHERE r=? AND i=0'), tim = kho.q('SELECT r,x,kind FROM msg WHERE id=?');
    for (const d of ['todo-media', 'todo-files']) {
      const dir = path.join(this.data, d), k = moc(dir); if (this.moc[d] === k) continue; this.moc[d] = k;
      let ls = []; try { ls = fs.readdirSync(dir); } catch { continue; }
      kho.tx(() => {
        for (const f of ls) {
          const m = /^(\d+)\.([a-z0-9]{1,5})$/i.exec(f); if (!m) continue;
          const t = tim.get(`${acc}:${m[1]}`); if (!t) continue;
          const p = path.join(dir, f), x = JSON.parse(t.x), ext = m[2].toLowerCase();
          if (ext === 'txt' && path.extname(x.name || '').toLowerCase() !== '.txt') { try { if (!kho.q('SELECT 1 FROM chu WHERE r=?').get(t.r) && fs.statSync(p).size < 4e6) { kho.addChu(t.r, fs.readFileSync(p, 'utf8')); chu++; } } catch { /* bỏ qua */ } continue; }
          const c = coT.get(t.r); if (!['photo', 'file', 'video', 'voice'].includes(t.kind) || c?.st === 'ok' || (c?.st === 'bot' && c.path === p)) continue;
          if (t.kind === 'video' && !['mp4', 'mov'].includes(ext)) continue; // khung hình, không phải video
          kho.q("INSERT INTO tep(r,i,path,name,mime,size,st,ts) VALUES(?,0,?,?,?,?,'bot',?) ON CONFLICT(r,i) DO UPDATE SET path=excluded.path,st='bot',mime=excluded.mime,size=excluded.size").run(t.r, p, x.name || f, mimeOf(f), fs.statSync(p).size, Date.now()); n++;
        }
      });
    }
    if (n || chu) this.log(`[bot] nhận ${n} ảnh/tệp có sẵn, ${chu} bản chữ`);
    return { n, chu };
  }
  /** Việc do lượt quét hằng giờ của bot ghi ra. Đánh dấu Xong, Bỏ trong app nằm ở bảng viecd, không ghi gì sang bot. */
  napViec() {
    const { kho, acc } = this, f = path.join(this.data, 'todos.json'), k = moc(f); if (this.moc.viec === k) return false; this.moc.viec = k;
    const cfg = J(path.join(this.data, 'todo-config.json'), {}), its = J(f, {}).items; if (!Array.isArray(its)) return false;
    // Chia nhóm như Sheet của bot: thanh toán khớp không dấu, mua hàng khớp có dấu ("đặt" khác "đạt"), người quan trọng khớp tên người giao hoặc hội thoại
    const K = s => flat(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), D = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), co = (g, l) => { const ks = (Array.isArray(l) ? l : []).map(g).filter(x => x.length > 1); return t => { t = ` ${g(t)} `; return ks.some(x => t.includes(` ${x} `)); }; }, tien = co(K, cfg.tuKhoaThanhToan), mua = co(D, cfg.tuKhoaMuaHang), uu = co(K, cfg.nguoiQuanTrong);
    // Bot chỉ ghi tên người, tên bỏ dấu giống nhau chưa chắc là một người: lấy chỗ đã dò được (lib/goc-viec.mjs), chưa dò thì chỉ nhận khi đúng một cuộc mang đúng tên đó
    const G = this.gocV ??= new GocViec(kho, acc), noi = kho.get('viec.noi', {}); G.nap(); const oDau = v => { const g = noi[v.id]; return g?.k === khoaViec(v) ? g : { conv: G.motTen(tenGoc(v.conv)), r: 0 }; }, dau = new Map(kho.q('SELECT id,st,ts,boi,ly,bc FROM viecd').all().map(x => [x.id, x])), hen = new Map(kho.q('SELECT id,due,goc,ts FROM viech').all().map(x => [x.id, x]));
    kho.tx(() => {
      kho.q("DELETE FROM viec WHERE id LIKE 'bot:%'").run();
      const ins = kho.q('INSERT INTO viec(id,title,st,due,note,who,convname,conv,quote,nhom,created,updated,uu,dong,dongboi,ly,doi,bc,r) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
      for (const v of its) {
        const cn = tenGoc(v.conv), g = oDau(v), t = String(v.title || ''), mo = v.status === 'open', d = mo ? dau.get(`bot:${v.id}`) : null, q = uu(v.from) || uu(v.conv); let h = hen.get(`bot:${v.id}`); if (h && (!mo || h.goc !== (v.due || ''))) { kho.q('DELETE FROM viech WHERE id=?').run(h.id); h = null; } // bot đổi hạn thì theo bot
        ins.run(`bot:${v.id}`, t, d ? d.st : mo ? 'mo' : v.status === 'done' ? 'xong' : 'bo', (h ? h.due : v.due) || null, v.dueNote || null, v.from || null, cn || null, g.conv || null, v.quote || null,
          tien(t) ? 'tien' : mua(t) ? 'mua' : q ? 'uu' : 'khac', v.createdAt || 0, v.updatedAt || 0, q ? 1 : 0, d ? d.ts : mo ? 0 : v.closedAt || v.updatedAt || 0, d ? d.boi || 'app' : mo ? '' : String(v.closedBy || ''), d ? d.ly : mo ? '' : String(v.closeNote || ''), h?.ts || 0, d?.bc || '', g.r || null);
      }
      // Bot đã tự đóng thì không cần giữ dấu của app nữa
      for (const v of its) if (v.status !== 'open' && dau.has(`bot:${v.id}`)) kho.q('DELETE FROM viecd WHERE id=?').run(`bot:${v.id}`);
    });
    kho.emit('viec'); this.doGoc(its); return true;
  }
  /** Dò tin gốc của từng việc ở phía sau, mỗi lần một lượt */
  doGoc(its) { if (this.dangDo) { this.doLai = its; return; } this.dangDo = this.gocV.chay(its, () => this.dung || !this.kho.db.isOpen).catch(e => { if (this.kho.db.isOpen) this.log(`[bot] dò tin gốc của việc: ${e.message}`); }).finally(() => { this.dangDo = null; const l = this.doLai; this.doLai = null; if (l && !this.dung) this.doGoc(l); }); }
  /** Bản cũ lưu thiếu mô tả và hình của link, và coi nhật ký cuộc gọi là link: đọc lại từ kho của bot một lần cho đúng */
  async vaLink() {
    const { kho, acc } = this; if (kho.get('va.link')) return 0; const tim = kho.q("SELECT r,id,ts,text,x FROM msg WHERE id=? AND kind='link'"); let n = 0;
    const sua = o => { if (o?.msgType !== 'chat.recommended' || !o.msgId) return; const m = tim.get(`${acc}:${o.msgId}`); if (!m) return; const d = docTin(o.content, o.msgType); if (d.kind === 'link' && JSON.stringify(d.x) === m.x && d.text === m.text) return; kho.thay(m.r, { id: m.id, ts: m.ts, ...d }); n++; };
    for (const f of JSONL) { let ls = []; try { ls = fs.readFileSync(path.join(this.data, f), 'utf8').split('\n'); } catch { continue; } for (let i = 0; i < ls.length; i += 5000) { kho.tx(() => { for (const l of ls.slice(i, i + 5000)) if (l.includes('chat.recommended')) try { sua(JSON.parse(l)); } catch { /* dòng hỏng */ } }); await NGHI(); } }
    let last = 0; for (;;) { const rs = this.mo().prepare("SELECT tg_msg_id g,data FROM quote WHERE tg_msg_id>? AND data LIKE '%chat.recommended%' ORDER BY tg_msg_id LIMIT 1000").all(last); if (!rs.length) break; last = rs.at(-1).g; kho.tx(() => { for (const r of rs) try { sua(JSON.parse(r.data)); } catch { /* dòng hỏng */ } }); await NGHI(); }
    kho.tx(() => { for (const m of kho.db.prepare("SELECT r,id,ts FROM msg WHERE kind='link' AND text='sendBubbleMessage'").all()) { kho.thay(m.r, { id: m.id, ts: m.ts, kind: 'call', text: 'Cuộc gọi', x: {} }); n++; } });
    kho.set('va.link', Date.now()); if (n) { kho.tinhLai(acc); this.log(`[bot] đọc lại ${n} link và cuộc gọi`); } return n;
  }

  /** Gọi mỗi vài giây: chỉ lấy phần mới */
  nhip() {
    const { kho } = this; let n = 0;
    if (this.napTen()) this.vaTen();
    const p = path.join(this.data, 'todo-inbound.jsonl');
    try {
      const s = fs.statSync(p);
      if (s.ino !== this.ino || s.size < this.off) { this.off = 0; this.ino = s.ino; }
      if (s.size > this.off) {
        const fd = fs.openSync(p, 'r'), b = Buffer.alloc(s.size - this.off); const got = fs.readSync(fd, b, 0, b.length, this.off); fs.closeSync(fd);
        const end = b.subarray(0, got).lastIndexOf(10) + 1;
        if (end) { this.off += end; kho.tx(() => { for (const l of b.subarray(0, end).toString('utf8').split('\n')) if (l) { try { if (this.moiVe(JSON.parse(l))) n++; } catch { /* dòng hỏng */ } } }); }
      }
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
    for (const f of JSONL) { if (f === 'todo-inbound.jsonl') continue; const q = path.join(this.data, f), k = moc(q); if (!k || this.moc[f] === k) continue; this.moc[f] = k; kho.tx(() => { for (const l of fs.readFileSync(q, 'utf8').split('\n')) if (l) { try { if (this.moiVe(JSON.parse(l))) n++; } catch { /* dòng hỏng */ } } }); }
    const cu = this.cu ?? kho.get('bot.cu', 0), rs = this.mo().prepare('SELECT tg_msg_id g,data,created_at c FROM quote WHERE created_at>=? ORDER BY created_at,tg_msg_id LIMIT 2000').all(cu - 5000);
    if (rs.length) kho.tx(() => { for (const r of rs) { try { if (this.moiVe(JSON.parse(r.data), r.g)) n++; } catch { /* dòng hỏng */ } this.cu = Math.max(this.cu ?? cu, r.c); } if (this.cu > cu) kho.set('bot.cu', this.cu); });
    this.napViec(); if (n || !this.demTep || ++this.demTep > 30) { this.demTep = 1; this.nhanTep(); }
    return n;
  }
  /** Tin cũ hơn 1 ngày nhập muộn thì không tính là chưa đọc */
  moiVe(o, tg = null) { const live = Number(o.ts) > Date.now() - 864e5, r = this.them(o, live, tg); if (r && !live) (this.sua ??= new Set()).add(this.kho.q('SELECT conv FROM msg WHERE r=?').get(r)?.conv); return r; }
  linkTele(conv, tg) { const g = String(this.nhom).replace(/^-100/, ''); return /^\d+$/.test(g) ? `https://t.me/c/${g}/${conv.topic ? conv.topic + '/' : ''}${tg || ''}`.replace(/\/$/, '') : ''; }
}
export { mot };
