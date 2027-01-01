// Hàng gửi tin: giữ tệp chờ gửi, đếm ngược để còn huỷ, giữ tin hẹn giờ, rồi gửi lần lượt từng tin theo đúng thứ tự.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { coAnh, locKieu } from './norm.mjs';
import { GIU_LOI } from './kho.mjs';
import { DAI } from '../public/tach.js';
import { KIN_AI, META_AI, vuongIm } from '../public/goims.js';

const MB = 1048576, LOI = (st, m) => Object.assign(new Error(m), { st });
/** Tệp to nhất app nhận: Telegram cho 2 GB, chừa ra một chút. Mỗi tài khoản còn mức riêng, xem muc. */
export const TOI_DA = 1900 * MB, NHIEU = 20;
export const NANG = b => (b >= 1024 * MB ? `${(b / 1024 / MB).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} GB` : b >= MB ? `${Math.round(b / MB)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
/** Từ cỡ này thì đi hàng riêng, để tin chữ gửi sau không phải đợi tệp tải xong */
export const LON = 20 * MB;
/** Hai tên cho cùng một tệp trên đĩa: xong ngay và không tốn thêm chỗ. Khác ổ đĩa thì chép. */
export const noiTep = (tu, den) => { try { fs.linkSync(tu, den); } catch { fs.copyFileSync(tu, den); } };
/** Trễ quá mức này so với giờ hẹn thì không tự gửi nữa, để người dùng quyết */
const TRE = 15 * 6e4;
/** Thư đang trả lời đã bị xoá thì báo lỗi chứ không lùi về thư cuối, kẻo đi nhầm người */
export const MAT_THU = 'Thư đang trả lời không còn trong app nên thư này chưa gửi.';
const LA_ANH = /\.(jpe?g|png|webp|gif)$/;
/** Nhãn dán, ảnh động tìm được, dấu quan trọng là đồ riêng của Zalo. Danh thiếp thì WeChat cũng có. */
export const KHONGZ = c => ['tele', 'mess', 'wx'].includes(c.kind);
/** Mã trang đặt cho một lần gửi */
const MA = /^[\w-]{8,64}$/;
export const TEN_NOI = { t: 'Telegram', f: 'Messenger', w: 'WeChat' };

/** Tên tệp an toàn để đặt trên đĩa, cả Linux lẫn Windows: giữ dấu tiếng Việt, đuôi luôn viết thường, tính độ dài theo byte. Windows bỏ dấu chấm, dấu cách ở cuối tên và giữ riêng những tên như CON, NUL. */
export const tenSach = t => {
  const s = String(t || '').slice(-1000).normalize('NFC').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '_').replace(/^[.\s]+|[.\s]+$/g, '') || 'tep', e = path.extname(s);
  let n = s.slice(0, s.length - e.length) || 'tep'; while (Buffer.byteLength(n) > 180) n = n.slice(0, /[\udc00-\udfff]$/.test(n) ? -2 : -1); if (/^(con|prn|aux|nul|com\d|lpt\d)\s*(\.|$)/i.test(n)) n = `_${n}`;
  return n + e.toLowerCase().slice(0, 12).replace(/[.\s\ud800-\udbff]+$/, '');
};

export class HangGui {
  constructor({ kho, dir, noi, bao, log = console.log, hoan, trong = () => Infinity, muc = () => ({ mb: 100, cam: [] }) }) {
    Object.assign(this, { kho, dir, noi, bao, log, hoan, trong, muc }); this.hen = new Map(); this.chuoi = new Map(); this.nua = new Map(); this.di = new Map(); this.gif = new Map(); this.daSoat = new Map();
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    kho.q("UPDATE gui SET err=CASE st WHEN 'cho' THEN 'App khởi động lại trước khi gửi' ELSE 'App khởi động lại đúng lúc đang gửi, không rõ tin đã đi chưa. Xem lại cuộc trò chuyện trước khi gửi lại.' END,st='loi' WHERE st IN ('cho','dang')").run();
  }

  /* ---- tệp chờ gửi ---- */
  /** Còn đủ chỗ cho tệp này không: một phần để nhận, một phần để mã hoá trước khi cất lên Telegram */
  duCho(tong = 0) { const dang = [...this.nua.values()].reduce((a, x) => a + (x.luc > Date.now() - 9e5 ? x.tong - x.co : 0), 0); if (this.trong() < 3 * 1024 * MB + (tong > LON ? tong * 2 : 0) + dang) throw LOI(507, 'Ổ đĩa máy chủ sắp đầy, chưa nhận thêm tệp được.'); }
  /** Nhận một tệp từ trình duyệt, ghi thẳng ra đĩa */
  async nhan(q, ten) {
    const QUA = LOI(413, `Tệp lớn hơn ${NANG(TOI_DA)}, app không gửi được.`), dai = Number(q.headers['content-length']) || 0; if (dai > TOI_DA) throw QUA; this.duCho(dai);
    const id = randomBytes(12).toString('hex'), d = path.join(this.dir, id), f = path.join(d, tenSach(ten)); fs.mkdirSync(d, { mode: 0o700 }); let n = 0;
    try { await pipeline(q, new Transform({ transform(c, _, ok) { n += c.length; ok(n > TOI_DA ? QUA : null, c); } }), fs.createWriteStream(f, { mode: 0o600 })); if (!n) throw LOI(400, 'Tệp trống'); } catch (e) { this.xoa(id); throw e; }
    return this.ra(this.tep(id));
  }
  /** Tệp lớn thì trình duyệt cắt ra gửi từng khúc nối nhau. Rớt mạng thì gửi lại khúc đang dở, không phải làm lại từ đầu.
      Chưa có id là khúc đầu. Trả { id, co } khi còn thiếu, đủ rồi thì trả như nhan. */
  async nhanKhuc(q, { ten, tong, id, tu }) {
    if (!id) {
      tong = Number(tong); if (!(tong > 0 && Number.isSafeInteger(tong))) throw LOI(400, 'Tệp trống'); if (tong > TOI_DA) throw LOI(413, `Tệp lớn hơn ${NANG(TOI_DA)}, app không gửi được.`); this.duCho(tong);
      id = randomBytes(12).toString('hex'); fs.mkdirSync(path.join(this.dir, id), { mode: 0o700 }); fs.writeFileSync(path.join(this.dir, id, 'nhan.dodang'), '', { mode: 0o600 }); this.nua.set(id, { ten: tenSach(ten), tong, co: 0, luc: Date.now() }); tu = 0;
    }
    const x = this.nua.get(id), f = path.join(this.dir, String(id), 'nhan.dodang'); if (!x) { const t = this.tep(id); if (t) return this.ra(t); throw LOI(410, 'Máy chủ vừa khởi động lại nên phải tải tệp này lên lại từ đầu.'); }
    // Lần gửi trước của chính khúc này có thể còn treo: dừng hẳn rồi mới ghi tiếp, không thì hai bên ghi chồng lên nhau
    x.q?.destroy(); await x.viec?.catch(() => {}); tu = Number(tu); if (!(tu >= 0 && tu <= x.co)) throw LOI(409, `Sai chỗ nối ${x.co}`);
    x.q = q; x.luc = Date.now(); await (x.viec = (async () => { x.luc = Date.now(); await fs.promises.truncate(f, tu); let n = tu; try { await pipeline(q, new Transform({ transform(c, _, ok) { n += c.length; ok(n > x.tong ? LOI(400, 'Tệp dài hơn đã báo') : null, c); } }), fs.createWriteStream(f, { flags: 'a', mode: 0o600 })); } finally { x.co = fs.existsSync(f) ? fs.statSync(f).size : 0; if (x.q === q) x.q = null; } })());
    if (!this.nua.has(id)) throw LOI(410, 'Đã bỏ tệp này.'); if (x.co < x.tong) return { id, co: x.co }; fs.renameSync(f, path.join(this.dir, id, x.ten)); this.nua.delete(id); return this.ra(this.tep(id));
  }
  /** Người dùng bỏ tệp đang tải lên dở */
  boKhuc(id) { const x = this.nua.get(id); if (!x) return { ok: false }; this.nua.delete(id); x.q?.destroy(); Promise.resolve(x.viec).catch(() => {}).then(() => this.xoa(id)); return { ok: true }; }
  /** Ảnh động vừa tìm được, nhớ trong máy chủ để trình duyệt chỉ cần gửi mã chứ không gửi địa chỉ */
  nhoGif(l) { for (const g of l) { this.gif.delete(g.id); this.gif.set(g.id, g); } while (this.gif.size > 3000) this.gif.delete(this.gif.keys().next().value); }
  timGif(id) { return this.gif.get(String(id)) || (this.kho.get('gif.gan') || []).find(g => g.id === String(id)); }
  /** Đưa một tệp có sẵn trên máy chủ vào hàng chờ, dùng khi chuyển tiếp */
  chep(tu, ten) { const id = randomBytes(12).toString('hex'), d = path.join(this.dir, id); fs.mkdirSync(d, { mode: 0o700 }); noiTep(tu, path.join(d, tenSach(ten))); return this.tep(id); }
  tep(id) {
    if (!/^[0-9a-f]{24}$/.test(id || '')) return null; let name; try { [name] = fs.readdirSync(path.join(this.dir, id)); } catch { /* đã gửi hoặc đã dọn */ } if (!name || this.nua.has(id) || name === 'nhan.dodang') return null;
    const p = path.join(this.dir, id, name), o = { id, name, path: p, size: fs.statSync(p).size };
    if (LA_ANH.test(name)) { const fd = fs.openSync(p, 'r'), b = Buffer.alloc(Math.min(o.size, 512 * 1024)); fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd); const k = coAnh(b); if (k) Object.assign(o, { anh: true, w: k.width, h: k.height }); }
    return o;
  }
  ra(t) { return t && { id: t.id, name: t.name, size: t.size, anh: t.anh, w: t.w, h: t.h }; }
  xoa(id) { if (/^[0-9a-f]{24}$/.test(id || '')) fs.rmSync(path.join(this.dir, id), { recursive: true, force: true }); }
  /** Dọn tệp bỏ dở quá 2 ngày, trừ tệp của tin hẹn giờ và tin gửi lỗi còn đợi gửi lại */
  don() { const giu = new Set([...(this.giuThem?.() || []), ...this.kho.q("SELECT x FROM gui WHERE st='hen' OR (st='loi' AND at>?)").all(Date.now() - GIU_LOI).flatMap(g => (JSON.parse(g.x).tep || []).map(t => t.id))]); for (const [id, x] of this.nua) if (x.luc < Date.now() - 6 * 36e5) this.boKhuc(id); for (const id of fs.readdirSync(this.dir)) { if (giu.has(id) || this.nua.has(id)) continue; try { if (fs.statSync(path.join(this.dir, id)).mtimeMs < Date.now() - 2 * 864e5) this.xoa(id); } catch { /* vừa bị xoá */ } } }

  /* ---- hàng gửi ---- */
  kiem(conv) {
    const c = this.kho.conv(conv); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này');
    if (!this.kho.get('gui', false)) throw LOI(403, 'Đang tắt gửi tin. Bật trong Cài đặt nếu muốn gửi từ app.');
    if (!this.noi(c.acc)) throw LOI(400, 'Bot giữ nick Zalo này chưa mở cổng cho app nên ở đây chỉ xem được, trả lời trong Telegram.'); if (this.kho.get(`roi:${conv}`)) throw LOI(400, 'Bạn không còn trong nhóm này nên không gửi được.'); const k = conv[0] === 't' && this.kho.get(`kenh:${conv}`); if (k && !k.viet) throw LOI(400, 'Kênh này chỉ quản trị viên đăng bài được.'); return c;
  }
  tre(c) { return this.hoan ?? (c.type === 2 ? 10_000 : Number(this.kho.get('gui.cho', 0)) * 1000); }
  /** Tệp này tài khoản kia có gửi được không, để báo ngay chứ không đợi gửi rồi mới hỏng */
  xetTep(acc, t) {
    const m = this.muc(acc), ex = path.extname(t.name).slice(1).toLowerCase(), noi = { ...TEN_NOI, m: 'App' }[acc[0]] || 'Zalo';
    if (t.size > m.mb * MB) throw LOI(400, `${noi} chỉ ${acc[0] === 'z' ? 'cho nick này ' : ''}gửi tệp tới ${NANG(m.mb * MB)}, ${t.name} nặng ${NANG(t.size)}.`); if (m.cam?.includes(ex)) throw LOI(400, `Zalo không nhận tệp .${ex}. Nén ${t.name} thành .zip rồi gửi lại.`);
  }
  /** Trang đặt cho mỗi lần bấm Gửi một mã (o.ma), nhớ cùng tin trong hàng. Mạng đứt lúc chờ trả lời thì trang không biết tin đã vào hàng chưa, nên nó gửi lại đúng mã cũ: đã có rồi thì trả kết quả lần đầu chứ không gửi thêm một tin nữa. */
  coMa(conv, ma) { const g = MA.test(ma || '') && this.kho.q('SELECT id,at,st FROM gui WHERE conv=? AND instr(x,?)>0 ORDER BY id LIMIT 1').get(String(conv), `"ma":"${ma}"`); return g ? { id: g.id, at: g.at, cu: g.st } : null; }
  /** laTep: các mã trong tep là ảnh hay video nhưng gửi nguyên bản ở dạng tệp. lk: địa chỉ web trong tin, gửi kèm khung xem trước.
      o = { text, st: [[vị trí, dài, kiểu]], gif: mã ảnh động vừa tìm, trich: r, tl: số của thư đang trả lời, tag: [{uid,ten}], tep: [id], dan: {id,cate,type} của Zalo hoặc {tg: mã} của Telegram, thoai: giây (tệp là ghi âm), the: uid, khan: 1 quan trọng, 2 khẩn, at: giờ hẹn, lon: mã lượt gửi tệp lớn mà tin này phải đi sau, ma: xem coMa }. tu: số của tin gốc khi chuyển tiếp, chỉ máy chủ đặt chứ không nhận từ trình duyệt */
  xep(conv, o, tu = 0) {
    const co = this.coMa(conv, o.ma); if (co) return co; const c = this.kiem(conv), tho = String(o.text || ''), text = tho.trim(), x = MA.test(o.ma || '') ? { ma: o.ma } : {}; if (text.length > (c.type === 2 ? 90_000 : DAI)) throw LOI(400, c.type === 2 ? 'Thư quá dài' : `Mỗi lượt gửi được tới ${DAI.toLocaleString('vi-VN')} chữ, tin này ${text.length.toLocaleString('vi-VN')} chữ. Gửi thành tệp giúp.`); if (c.type === 2 && o.tca === true) x.tca = true;
    if (c.type === 2 && o.tl) { x.tl = Number(o.tl); if (!this.kho.q("SELECT 1 FROM msg WHERE r=? AND conv=? AND kind='mail'").get(x.tl, conv)) throw LOI(409, MAT_THU); } // trả lời đúng thư đang ghi ở dòng "Tới" lúc bấm gửi, không phải thư về sau cùng
    const tep = [].concat(o.tep || []).map(id => this.tep(id)); if (tep.some(t => !t)) throw LOI(400, 'Có tệp không còn trên máy chủ, đính kèm lại giúp.'); if (tep.length > NHIEU) throw LOI(400, `Mỗi lần gửi tối đa ${NHIEU} tệp`); for (const t of tep) this.xetTep(c.acc, t);
    if (tep.length) x.tep = tep.map(t => (Array.isArray(o.laTep) && o.laTep.includes(t.id) ? { ...this.ra(t), laTep: 1 } : this.ra(t))); if (tu > 0) x.tu = Number(tu); if (typeof o.lk === 'string' && o.lk.length < 2000 && /^https?:\/\/\S+$/i.test(o.lk) && c.kind === 'zalo' && text.includes(o.lk)) x.lk = o.lk; else if (tu > 0 && c.kind === 'zalo') { const l = this.kho.q("SELECT json_extract(x,'$.url') u FROM msg WHERE r=? AND kind='link'").get(Number(tu))?.u; if (l && text.includes(l)) x.lk = l; } /* chuyển tiếp một link thì khung xem trước đi theo */
    if (o.dan) { const tg = /^\d{5,20}$/.test(o.dan.tg || '') ? String(o.dan.tg) : '', d = tg ? { tg, e: String(o.dan.e || '').slice(0, 16) || undefined, r: tu > 0 ? Number(tu) : undefined } : { id: Number(o.dan.id), cate: Number(o.dan.cate), type: Number(o.dan.type) }; if ((!tg && (!(d.id > 0) || !(d.cate >= 0) || !(d.type > 0))) || c.type === 2) throw LOI(400, 'Nhãn dán không hợp lệ'); x.dan = d; if (!tg && !(tu > 0)) this.kho.set('dan.gan', [d, ...(this.kho.get('dan.gan') || []).filter(y => y.id !== d.id)].slice(0, 24)); /* để máy khác mở ra cũng thấy */ }
    if (o.gif) { const g = this.timGif(o.gif); if (!g || c.type === 2 || KHONGZ(c)) throw LOI(400, 'Ảnh động này không còn trong kết quả tìm, tìm lại giúp.'); x.gif = g; this.kho.set('gif.gan', [g, ...(this.kho.get('gif.gan') || []).filter(y => y.id !== g.id)].slice(0, 24)); }
    if (o.thoai) { if (tep.length !== 1 || text || c.type === 2) throw LOI(400, 'Ghi âm không hợp lệ'); x.thoai = Math.max(1, Math.round(Number(o.thoai) || 1)); }
    if (o.the) { if (!/^\d{5,}$/.test(o.the) || c.type === 2) throw LOI(400, 'Danh thiếp không hợp lệ'); x.the = String(o.the); x.theTen = this.kho.tenOf(c.acc, x.the); if (o.theSo === true && c.kind === 'zalo') x.theSo = 1; }
    if ([1, 2].includes(o.khan) && c.type !== 2 && text) x.khan = o.khan; if (o.lon > 0) x.lon = Number(o.lon);
    if (o.nguyen === true && c.kind === 'tele') x.nguyen = true; // bấm nút hay lệnh của bot: gửi đúng nguyên chữ, đi ngay
    if (KHONGZ(c) && c.kind !== 'wx' && x.the) throw LOI(400, `App chưa gửi danh thiếp sang ${c.kind === 'mess' ? 'Messenger' : 'Telegram'} được.`); if (c.kind === 'mess' && x.thoai) throw LOI(400, 'App chưa gửi tin thoại sang Messenger được.'); if (KHONGZ(c)) delete x.khan; if (x.gif && (x.tep || x.dan)) throw LOI(400, 'Ảnh động gửi riêng một tin.');
    if (!text && !x.tep && !x.dan && !x.the && !x.gif) throw LOI(400, 'Tin trống'); if (text && Array.isArray(o.st) && c.type !== 2) { const bo = tho.length - tho.trimStart().length, st = locKieu(o.st.map(k => (k?.[0] < bo ? [0, k[1] - (bo - k[0]), k[2]] : [k?.[0] - bo, k?.[1], k?.[2]])), text.length); if (st.length) x.st = st; }
    if (o.trich) { const m = this.kho.q('SELECT who,self,text,kind FROM msg WHERE r=? AND conv=?').get(Number(o.trich), conv); if (!m) throw LOI(400, 'Không thấy tin cần trả lời'); if (!text) throw LOI(400, 'Trả lời kèm trích dẫn thì cần có chữ.'); x.trich = Number(o.trich); x.trichChu = `${m.self ? 'Bạn' : m.who}: ${m.text || 'ảnh, tệp hoặc nhãn dán'}`.slice(0, 200); }
    const duocTag = c.kind === 'mess' ? (c.type === 1 ? /^(-[12]|\d+)$/ : new RegExp(`^(-2|${META_AI})$`)) : c.type === 1 && /^(-1|\d+)$/; // Messenger: -2 là gửi im lặng, cuộc một với một chỉ có im lặng và Meta AI
    if (Array.isArray(o.tag) && duocTag) x.tag = o.tag.slice(0, 100).filter(t => duocTag.test(t?.uid || '') && t.ten).map(t => ({ uid: String(t.uid), ten: String(t.ten).slice(0, 100) }));
    let nhac; if (c.kind === 'mess' && x.tag) { const im = vuongIm(text, x.tag, tep.length); if (im) throw LOI(400, im); if (this.kho.get(`mahoa:${conv}`) && x.tag.some(t => t.uid === META_AI)) { x.tag = x.tag.filter(t => t.uid !== META_AI); nhac = KIN_AI; } } // cuộc mã hoá thì chữ vẫn đi như thường, chỉ không hỏi được Meta AI: nói cho người gửi biết
    if (o.at) { const at = this.gioHen(o.at), id = Number(this.kho.q("INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,'hen',?)").run(conv, text, at, JSON.stringify(x)).lastInsertRowid); this.bao('gui', { id, st: 'hen', conv }); return { id, at, nhac }; }
    const tre = x.nguyen ? 0 : this.tre(c), at = Date.now() + tre, id = Number(this.kho.q("INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,'cho',?)").run(conv, text, at, JSON.stringify(x)).lastInsertRowid);
    this.dat(id, c, at, tre); return { id, at, nhac };
  }
  /** Thư soạn trong khung lớn (lib/thu.mjs lo người nhận, nội dung và bản nháp) */
  xepThu(conv, text, thu, ids, at) {
    const c = this.kiem(conv), tep = ids.map(id => this.tep(id)); if (tep.some(t => !t)) throw LOI(400, 'Có tệp không còn trên máy chủ, đính kèm lại giúp.'); for (const t of tep) this.xetTep(c.acc, t); const tong = tep.reduce((a, t) => a + t.size, 0), muc = this.muc(c.acc).mb * MB; if (tong > muc) throw LOI(400, `Các tệp cộng lại ${NANG(tong)}, mỗi thư chỉ gửi được tới ${NANG(muc)}.`);
    const x = JSON.stringify({ thu, ...(tep.length ? { tep: tep.map(t => this.ra(t)) } : {}) }), hen = at ? this.gioHen(at) : 0, tre = this.tre(c), luc = hen || Date.now() + tre, id = Number(this.kho.q('INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,?,?)').run(conv, text, luc, hen ? 'hen' : 'cho', x).lastInsertRowid);
    if (hen) this.bao('gui', { id, st: 'hen', conv }); else this.dat(id, c, luc, tre); return { id, at: luc, tre: hen ? undefined : tre, hen: !!hen };
  }
  gioHen(at) { at = Number(at); if (!(at > Date.now() + 2e4)) throw LOI(400, 'Giờ hẹn phải sau lúc này'); if (at > Date.now() + 366 * 864e5) throw LOI(400, 'Hẹn xa nhất là một năm'); return at; }
  /** Gọi đều đặn: tin nào tới giờ hẹn thì cho đi. App tắt lúc đó mà mở lại quá trễ thì để người dùng quyết. */
  nhip() {
    for (const g of this.kho.q("SELECT id,conv,at FROM gui WHERE st='hen' AND at<=? ORDER BY at,id").all(Date.now())) {
      const c = this.kho.conv(g.conv), tre = Date.now() - g.at > TRE; if (c && !tre && this.kho.get('gui', false)) { this.kho.q("UPDATE gui SET st='cho' WHERE id=?").run(g.id); this.dat(g.id, c, Date.now()); continue; }
      const loi = tre ? 'App không chạy đúng lúc hẹn nên chưa gửi' : 'Tới giờ hẹn nhưng đang tắt gửi tin'; this.kho.q("UPDATE gui SET st='loi',err=?,at=? WHERE id=?").run(loi, Date.now(), g.id); this.bao('gui', { id: g.id, st: 'loi', conv: g.conv, loi });
    }
  }
  /** Tin báo "không rõ đã đi chưa" mà nơi gửi tra lại được (WeChat) thì app tự tra. Bên kia nhận rồi thì thôi báo lỗi, khỏi để người dùng gửi lại thành hai tin. Mỗi tin tra tối đa 5 lần, cách nhau một phút. */
  async soat() {
    if (this.dangSoat) return; this.dangSoat = true;
    try {
      for (const g of this.kho.q("SELECT id,conv,text,x FROM gui WHERE st='loi' AND at>? ORDER BY id").all(Date.now() - 864e5)) {
        const x = JSON.parse(g.x), n = x.txn && this.noi(this.kho.conv(g.conv)?.acc), s = this.daSoat.get(g.id) || { n: 0, luc: 0 }; if (!n?.daDi || s.n >= 5 || Date.now() - s.luc < 6e4) continue; this.daSoat.set(g.id, { ...s, luc: Date.now() }); const den = await n.daDi({ text: g.text, ...x }); if (den !== null) this.daSoat.set(g.id, { n: s.n + 1, luc: Date.now() });
        if (den && this.kho.q("UPDATE gui SET st='xong',err=NULL WHERE id=? AND st='loi'").run(g.id).changes) { this.daSoat.delete(g.id); for (const t of x.tep || []) this.xoa(t.id); this.log(`[gửi] tin ${g.id}: đã tới nơi, thôi báo lỗi`); this.bao('gui', { id: g.id, st: 'xong', conv: g.conv }); }
      }
    } finally { this.dangSoat = false; }
  }
  /** Mọi tin đang hẹn giờ, gần nhất trước */
  dsHen() { return this.kho.q("SELECT g.id,g.conv,g.text,g.at,g.x,c.name ten,c.acc,c.type FROM gui g JOIN conv c ON c.id=g.conv WHERE g.st='hen' ORDER BY g.at").all().map(g => ({ ...g, x: JSON.parse(g.x) })); }
  /** Đổi giờ một tin hẹn. at rỗng là gửi ngay */
  doiHen(id, at) { const g = this.dong(id); if (g?.st !== 'hen') throw LOI(400, 'Tin này không còn hẹn giờ'); const c = this.kiem(g.conv); if (at) { at = this.gioHen(at); this.kho.q('UPDATE gui SET at=? WHERE id=?').run(at, g.id); this.bao('gui', { id: g.id, st: 'hen', conv: g.conv }); } else { this.kho.q("UPDATE gui SET st='cho',at=? WHERE id=?").run(Date.now(), g.id); this.dat(g.id, c, Date.now()); } return { ok: true, at }; }
  /** cho: đợi đúng bấy nhiêu mili giây. Nhiều tin xếp một lượt mà cùng mức đợi thì đồng hồ của Node reo đúng thứ tự xếp, tính lại từ at thì lệch vài mili giây là đảo. */
  dat(id, c, at, cho = at - Date.now()) { this.hen.set(id, setTimeout(() => { this.hen.delete(id); this.vaoChuoi(id, c); }, Math.max(0, cho))); this.bao('gui', { id, st: 'cho', conv: c.id }); }
  /** Cùng một tài khoản thì tin trước xong mới tới tin sau */
  vaoChuoi(id, c) { const x = this.dong(id)?.x || {}, k = c.acc + (x.lon || (x.tep || []).some(t => t.size > LON) ? ':lon' : ''), p = (this.chuoi.get(k) || Promise.resolve()).then(() => this.gui1(id, c)).catch(e => { if (this.kho.db.isOpen) this.log(`[gửi] ${c.acc}: hỏng ngoài dự tính: ${e.message}`); }); /* một tin hỏng lạ không được làm đứng cả hàng */ this.chuoi.set(k, p); return p; }
  async gui1(id, c) {
    const g = this.kho.q("SELECT text,x FROM gui WHERE id=? AND st='cho'").get(id); if (!g) return; const o = { text: g.text, ...JSON.parse(g.x) }; let giu = o.tep || [];
    if (!this.kho.get('gui', false)) { const loi = 'Đang tắt gửi tin nên chưa gửi'; this.kho.q("UPDATE gui SET st='loi',err=? WHERE id=?").run(loi, id); this.bao('gui', { id, st: 'loi', conv: c.id, loi }); return; } // vừa tắt gửi trong lúc tin này còn đợi tới lượt
    // Gửi được phần nào thì ghi lại phần còn lại, để bấm Gửi lại không bị gửi trùng
    const luu = () => { const { text, ...x } = o; this.kho.q('UPDATE gui SET text=?,x=? WHERE id=?').run(text || '', JSON.stringify(x), id); };
    this.kho.q("UPDATE gui SET st='dang' WHERE id=?").run(id); this.bao('gui', { id, st: 'dang', conv: c.id });
    // Tệp lớn thì báo phần trăm, tin dài bị tách thì báo đang tới phần mấy (phan). Còn đang đi dở thì còn dừng được.
    const A = new AbortController(), d = { A, n: 0, tong: 0, luc: 0 }, tien = (n, tong, phan) => { Object.assign(d, { n, tong, phan }); if (n < tong && !phan && Date.now() - d.luc < 900) return; d.luc = Date.now(); this.bao('gui', { id, st: 'tien', conv: c.id, n, tong, phan }); }; this.di.set(id, d);
    try {
      // Nhãn dán gửi sang nền tảng khác: nơi nhận có dạng nhãn dán thì đổi sang dạng đó, không thì thành ảnh
      let dan = o.dan; if (dan && this.choDan) { const k = await this.choDan(dan, c); if (k.tep) { giu = o.tep = [...giu, this.ra(this.chep(k.tep.path, k.tep.name))]; dan = o.dan = undefined; luu(); this.bao('gui', { id, st: 'dang', conv: c.id }); } else dan = k.dan; }
      await this.noi(c.acc).gui(c.id, { ...o, dan, tien, tinHieu: A.signal, tep: giu.map(t => { const p = this.tep(t.id); return p && t.laTep ? { ...p, laTep: 1 } : p; }).filter(Boolean) }, con => { Object.assign(o, con); luu(); });
      this.kho.q("UPDATE gui SET st='xong' WHERE id=?").run(id); for (const t of giu) this.xoa(t.id); this.bao('gui', { id, st: 'xong', conv: c.id });
    } catch (e) { if (A.signal.aborted && !e.khongRo) { this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(id); this.bao('gui', { id, st: 'huy', conv: c.id }); this.boKem(id); return; } this.log(`[gửi] ${c.acc}: ${e.ghi || e.message}${o.tep?.length ? ` (${o.tep.map(t => `${path.extname(t.name || '')} ${(t.size / 1e6).toFixed(1)} MB`).join(', ')})` : ''}`); const loi = loiGui(e, c.acc), hong = (i, conv, l) => { this.kho.q("UPDATE gui SET st='loi',err=? WHERE id=?").run(l, i); this.bao('gui', { id: i, st: 'loi', conv, loi: l }); }; hong(id, c.id, loi);
      if (A.signal.aborted) for (const g of this.kemTheo(id, 'cho')) { clearTimeout(this.hen.get(g.id)); this.hen.delete(g.id); hong(g.id, g.conv, 'Tệp đi trước bị dừng giữa chừng, không rõ đã tới chưa, nên tin này chưa gửi.'); } } finally { this.di.delete(id); }
  }
  dong(id) { const g = this.kho.q('SELECT * FROM gui WHERE id=?').get(Number(id)); return g && { ...g, x: JSON.parse(g.x) }; }
  /** Lời nhắn đi sau một tệp lớn: tệp bị huỷ thì lời nhắn cũng không đi nữa, chữ trả lại cùng lúc với tệp */
  kemTheo(id, st) { return this.kho.q('SELECT id,conv,text,x FROM gui WHERE id>? AND st=?').all(id, st).filter(g => JSON.parse(g.x).lon === id); }
  boKem(id) { for (const g of this.kemTheo(id, 'cho')) { clearTimeout(this.hen.get(g.id)); this.hen.delete(g.id); this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(g.id); this.bao('gui', { id: g.id, st: 'huy', conv: g.conv }); } }
  async huy(id) { const r = await this.huy1(id); if (r.ok) r.text = [r.text, ...this.kemTheo(Number(id), 'huy').map(g => g.text)].filter(Boolean).join('\n'); return r; }
  /** Phần trả lại ô soạn khi huỷ: chữ, kiểu, tên được nhắc, trích dẫn, tệp. da: đã đi được mấy phần của tin dài */
  traLai(id, da = 0) { const { text, x } = this.dong(id), t = x.trich && this.kho.q('SELECT r,kind FROM msg WHERE r=?').get(x.trich), i = String(x.trichChu || '').indexOf(': '); return { ok: true, text, st: x.st, tag: x.tag, khan: x.khan, thoai: x.thoai, trich: t ? { r: t.r, ai: x.trichChu.slice(0, i), chu: x.trichChu.slice(i + 2), ...(['photo', 'video'].includes(t.kind) ? { anh: 1 } : {}) } : undefined, tep: x.tep || [], tca: x.tca, tl: x.tl, thu: x.thu?.nhap, ...(da ? { da } : {}) }; }
  async huy1(id) {
    id = Number(id); const t = this.hen.get(id), d = this.di.get(id);
    if (d && d.n < d.tong) { d.A.abort(); for (let i = 0; i < 100 && this.di.has(id); i++) await new Promise(r => setTimeout(r, 100)); const g = this.dong(id); return g?.st === 'huy' ? this.traLai(id, d.phan ? d.n : 0) : { ok: false, cho: this.di.has(id) || undefined, loi: g?.st === 'loi' ? g.err : undefined }; }
    if (!t && this.dong(id)?.st !== 'hen') return { ok: false }; clearTimeout(t); this.hen.delete(id); this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(id); const g = this.dong(id); this.bao('gui', { id, st: 'huy', conv: g.conv }); this.boKem(id); return this.traLai(id);
  }
  /** khongTrich: bỏ khung trích dẫn rồi gửi lại phần chữ, dùng khi bên kia không nhận trích dẫn tin quá cũ */
  lai(id, khongTrich = false) { const g = this.dong(id); if (g?.st !== 'loi') throw LOI(400, 'Tin này không gửi lại được'); const c = this.kiem(g.conv); if (khongTrich && g.x.trich) { delete g.x.trich; delete g.x.trichChu; this.kho.q('UPDATE gui SET x=? WHERE id=?').run(JSON.stringify(g.x), g.id); } if (g.x.tep?.some(t => !this.tep(t.id))) throw LOI(400, 'Tệp của tin này không còn trên máy chủ, đính kèm lại giúp.'); this.kho.q("UPDATE gui SET st='cho',err=NULL,at=? WHERE id=?").run(Date.now(), g.id); this.dat(g.id, c, Date.now()); return { ok: true }; }
  bo(id) { const g = this.dong(id); if (g?.st !== 'loi') return { ok: false }; if (g.x.thu) this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(g.id); else { for (const t of g.x.tep || []) this.xoa(t.id); this.kho.q('DELETE FROM gui WHERE id=?').run(g.id); } this.bao('gui', { id: g.id, st: 'bo', conv: g.conv }); return { ok: true, thu: g.x.thu?.nhap }; }
  /** Tin chưa đi của một cuộc trò chuyện, để hiện ngay dưới cùng. Tin hỏng hiện lâu bằng dấu đỏ ngoài danh sách (Kho.convs), không thì thấy đỏ mà mở ra không có gì. */
  cho(conv) { return this.kho.q("SELECT id,text,at,st,err,x FROM gui WHERE conv=? AND (st IN ('cho','dang','hen') OR (st='loi' AND at>?)) ORDER BY st='hen', CASE WHEN st='hen' THEN at END, id").all(conv, Date.now() - GIU_LOI).map(g => ({ ...g, x: JSON.parse(g.x), con: Math.max(0, g.at - Date.now()), ...(this.di.get(g.id)?.tong ? { tien: [this.di.get(g.id).n, this.di.get(g.id).tong, this.di.get(g.id).phan] } : {}) })); }
  tat() { for (const t of this.hen.values()) clearTimeout(t); this.hen.clear(); }
}

/** Lời báo lỗi dễ hiểu thay cho câu tiếng Anh của thư viện */
export function loiGui(e, acc = 'z') {
  const m = String(e?.message || e), noi = { ...TEN_NOI, m: 'máy chủ gửi thư' }[acc[0]] || 'Zalo';
  if (acc[0] === 'm') {
    if (e?.code === 'EAUTH' || e?.responseCode === 535) return 'Máy chủ gửi thư từ chối đăng nhập. Kiểm tra lại mật khẩu ứng dụng của hộp thư này.'; const hu = (e?.rejected || []).join(', ');
    if (e?.code === 'EENVELOPE') return `Máy chủ gửi thư không nhận địa chỉ${hu ? ` ${hu}` : ' người nhận'}. Xem lại địa chỉ rồi gửi lại.`; if (e?.responseCode === 552 || /size|too large/i.test(m)) return 'Thư kèm tệp nặng quá mức máy chủ mail cho gửi. Bớt tệp hoặc gửi bằng link.';
  }
  if (/is not allowed/.test(m)) return 'Zalo không nhận loại tệp này. Nén thành .zip rồi gửi lại.';
  const s = /maximum size of (\d+)/.exec(m); if (s) return `Tệp lớn hơn mức Zalo cho gửi (${s[1]} MB).`;
  if (/maximum file/.test(m)) return 'Gửi quá nhiều tệp một lúc, chia ra vài lần.';
  if (/fetch failed|ECONN|ETIMEDOUT|EAI_AGAIN|network/i.test(m)) return `Chưa kết nối được tới ${noi}, thử lại sau ít phút.`;
  return /[à-ỹđ]/i.test(m) ? m : `${noi[0].toUpperCase()}${noi.slice(1)} báo lỗi: ${m.slice(0, 200)}`;
}
