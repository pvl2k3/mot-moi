// Hàng gửi tin: giữ tệp chờ gửi, đếm ngược để còn huỷ, giữ tin hẹn giờ, rồi gửi lần lượt từng tin theo đúng thứ tự.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { coAnh, locKieu } from './norm.mjs';

const MB = 1048576, LOI = (st, m) => Object.assign(new Error(m), { st });
/** Tệp to nhất app nhận: Telegram cho 2 GB, chừa ra một chút. Mỗi tài khoản còn mức riêng, xem muc. */
export const TOI_DA = 1900 * MB, NHIEU = 20;
const NANG = b => (b >= 1024 * MB ? `${(b / 1024 / MB).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} GB` : b >= MB ? `${Math.round(b / MB)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
/** Từ cỡ này thì đi hàng riêng, để tin chữ gửi sau không phải đợi tệp tải xong */
const LON = 20 * MB;
/** Hai tên cho cùng một tệp trên đĩa: xong ngay và không tốn thêm chỗ. Khác ổ đĩa thì chép. */
export const noiTep = (tu, den) => { try { fs.linkSync(tu, den); } catch { fs.copyFileSync(tu, den); } };
/** Trễ quá mức này so với giờ hẹn thì không tự gửi nữa, để người dùng quyết */
const TRE = 15 * 6e4;
const LA_ANH = /\.(jpe?g|png|webp|gif)$/;

/** Tên tệp an toàn để đặt trên đĩa, giữ dấu tiếng Việt, đuôi luôn viết thường */
export const tenSach = t => {
  const s = String(t || '').normalize('NFC').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '_').replace(/^[.\s]+/, '').trim() || 'tep', e = path.extname(s);
  let n = s.slice(0, s.length - e.length) || 'tep'; while (Buffer.byteLength(n) > 180) n = n.slice(0, -1);
  return n + e.toLowerCase().slice(0, 12);
};

export class HangGui {
  constructor({ kho, dir, noi, bao, log = console.log, hoan, trong = () => Infinity, muc = () => ({ mb: 100, cam: [] }) }) {
    Object.assign(this, { kho, dir, noi, bao, log, hoan, trong, muc }); this.hen = new Map(); this.chuoi = new Map(); this.nua = new Map(); this.di = new Map(); this.gif = new Map();
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    kho.q("UPDATE gui SET st='loi',err='App khởi động lại trước khi gửi' WHERE st IN ('cho','dang')").run();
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
  don() { const giu = new Set(this.kho.q("SELECT x FROM gui WHERE st='hen' OR (st='loi' AND at>?)").all(Date.now() - 7 * 864e5).flatMap(g => (JSON.parse(g.x).tep || []).map(t => t.id))); for (const [id, x] of this.nua) if (x.luc < Date.now() - 6 * 36e5) this.boKhuc(id); for (const id of fs.readdirSync(this.dir)) { if (giu.has(id) || this.nua.has(id)) continue; try { if (fs.statSync(path.join(this.dir, id)).mtimeMs < Date.now() - 2 * 864e5) this.xoa(id); } catch { /* vừa bị xoá */ } } }

  /* ---- hàng gửi ---- */
  kiem(conv) {
    const c = this.kho.conv(conv); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này');
    if (!this.kho.get('gui', false)) throw LOI(403, 'Đang tắt gửi tin. Bật trong Cài đặt nếu muốn gửi từ app.');
    if (!this.noi(c.acc)) throw LOI(400, 'Bot giữ Zalo 1 chưa mở cổng cho app nên ở đây chỉ xem được, trả lời trong Telegram.'); if (this.kho.get(`roi:${conv}`)) throw LOI(400, 'Bạn không còn trong nhóm này nên không gửi được.'); return c;
  }
  tre(c) { return this.hoan ?? (c.type === 2 ? 10_000 : Number(this.kho.get('gui.cho', 0)) * 1000); }
  /** Tệp này tài khoản kia có gửi được không, để báo ngay chứ không đợi gửi rồi mới hỏng */
  xetTep(acc, t) {
    const m = this.muc(acc), ex = path.extname(t.name).slice(1).toLowerCase(), noi = { t: 'Telegram', m: 'App' }[acc[0]] || 'Zalo';
    if (t.size > m.mb * MB) throw LOI(400, `${noi} chỉ ${acc[0] === 'z' ? 'cho nick này ' : ''}gửi tệp tới ${NANG(m.mb * MB)}, ${t.name} nặng ${NANG(t.size)}.`); if (m.cam?.includes(ex)) throw LOI(400, `Zalo không nhận tệp .${ex}. Nén ${t.name} thành .zip rồi gửi lại.`);
  }
  /** o = { text, st: [[vị trí, dài, kiểu]], gif: mã ảnh động vừa tìm, trich: r, tag: [{uid,ten}], tep: [id], dan: {id,cate,type}, thoai: giây (tệp là ghi âm), the: uid, khan: 1 quan trọng, 2 khẩn, at: giờ hẹn } */
  xep(conv, o) {
    const c = this.kiem(conv), tho = String(o.text || ''), text = tho.trim(), x = {}; if (text.length > 8000) throw LOI(400, 'Tin quá dài');
    const tep = [].concat(o.tep || []).map(id => this.tep(id)); if (tep.some(t => !t)) throw LOI(400, 'Có tệp không còn trên máy chủ, đính kèm lại giúp.'); if (tep.length > NHIEU) throw LOI(400, `Mỗi lần gửi tối đa ${NHIEU} tệp`); for (const t of tep) this.xetTep(c.acc, t);
    if (tep.length) x.tep = tep.map(t => this.ra(t));
    if (o.dan) { const d = { id: Number(o.dan.id), cate: Number(o.dan.cate), type: Number(o.dan.type) }; if (!(d.id > 0) || !(d.cate >= 0) || !(d.type > 0) || c.type === 2) throw LOI(400, 'Nhãn dán không hợp lệ'); x.dan = d; }
    if (o.gif) { const g = this.timGif(o.gif); if (!g || c.type === 2 || c.kind === 'tele') throw LOI(400, 'Ảnh động này không còn trong kết quả tìm, tìm lại giúp.'); x.gif = g; this.kho.set('gif.gan', [g, ...(this.kho.get('gif.gan') || []).filter(y => y.id !== g.id)].slice(0, 24)); }
    if (o.thoai) { if (tep.length !== 1 || text || c.type === 2) throw LOI(400, 'Ghi âm không hợp lệ'); x.thoai = Math.max(1, Math.round(Number(o.thoai) || 1)); }
    if (o.the) { if (!/^\d{5,}$/.test(o.the) || c.type === 2) throw LOI(400, 'Danh thiếp không hợp lệ'); x.the = String(o.the); x.theTen = this.kho.tenOf(c.acc, x.the); }
    if ([1, 2].includes(o.khan) && c.type !== 2 && text) x.khan = o.khan;
    if (c.kind === 'tele' && (x.dan || x.the)) throw LOI(400, 'App chưa gửi nhãn dán và danh thiếp sang Telegram được.'); if (c.kind === 'tele') delete x.khan; if (x.gif && (x.tep || x.dan)) throw LOI(400, 'Ảnh động gửi riêng một tin.');
    if (!text && !x.tep && !x.dan && !x.the && !x.gif) throw LOI(400, 'Tin trống'); if (text && Array.isArray(o.st) && c.type !== 2) { const bo = tho.length - tho.trimStart().length, st = locKieu(o.st.map(k => (k?.[0] < bo ? [0, k[1] - (bo - k[0]), k[2]] : [k?.[0] - bo, k?.[1], k?.[2]])), text.length); if (st.length) x.st = st; }
    if (o.trich) { const m = this.kho.q('SELECT who,self,text,kind FROM msg WHERE r=? AND conv=?').get(Number(o.trich), conv); if (!m) throw LOI(400, 'Không thấy tin cần trả lời'); if (!text) throw LOI(400, 'Trả lời kèm trích dẫn thì cần có chữ.'); x.trich = Number(o.trich); x.trichChu = `${m.self ? 'Bạn' : m.who}: ${m.text || 'ảnh, tệp hoặc nhãn dán'}`.slice(0, 200); }
    if (Array.isArray(o.tag) && c.type === 1) x.tag = o.tag.slice(0, 30).filter(t => /^(-1|\d+)$/.test(t?.uid || '') && t.ten).map(t => ({ uid: String(t.uid), ten: String(t.ten).slice(0, 100) }));
    if (o.at) { const at = this.gioHen(o.at), id = Number(this.kho.q("INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,'hen',?)").run(conv, text, at, JSON.stringify(x)).lastInsertRowid); this.bao('gui', { id, st: 'hen', conv }); return { id, at }; }
    const at = Date.now() + this.tre(c), id = Number(this.kho.q("INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,'cho',?)").run(conv, text, at, JSON.stringify(x)).lastInsertRowid);
    this.dat(id, c, at); return { id, at };
  }
  gioHen(at) { at = Number(at); if (!(at > Date.now() + 2e4)) throw LOI(400, 'Giờ hẹn phải sau lúc này'); if (at > Date.now() + 366 * 864e5) throw LOI(400, 'Hẹn xa nhất là một năm'); return at; }
  /** Gọi đều đặn: tin nào tới giờ hẹn thì cho đi. App tắt lúc đó mà mở lại quá trễ thì để người dùng quyết. */
  nhip() {
    for (const g of this.kho.q("SELECT id,conv,at FROM gui WHERE st='hen' AND at<=? ORDER BY at,id").all(Date.now())) {
      const c = this.kho.conv(g.conv), tre = Date.now() - g.at > TRE; if (c && !tre && this.kho.get('gui', false)) { this.kho.q("UPDATE gui SET st='cho' WHERE id=?").run(g.id); this.dat(g.id, c, Date.now()); continue; }
      const loi = tre ? 'App không chạy đúng lúc hẹn nên chưa gửi' : 'Tới giờ hẹn nhưng đang tắt gửi tin'; this.kho.q("UPDATE gui SET st='loi',err=?,at=? WHERE id=?").run(loi, Date.now(), g.id); this.bao('gui', { id: g.id, st: 'loi', conv: g.conv, loi });
    }
  }
  /** Mọi tin đang hẹn giờ, gần nhất trước */
  dsHen() { return this.kho.q("SELECT g.id,g.conv,g.text,g.at,g.x,c.name ten,c.acc,c.type FROM gui g JOIN conv c ON c.id=g.conv WHERE g.st='hen' ORDER BY g.at").all().map(g => ({ ...g, x: JSON.parse(g.x) })); }
  /** Đổi giờ một tin hẹn. at rỗng là gửi ngay */
  doiHen(id, at) { const g = this.dong(id); if (g?.st !== 'hen') throw LOI(400, 'Tin này không còn hẹn giờ'); const c = this.kiem(g.conv); if (at) { at = this.gioHen(at); this.kho.q('UPDATE gui SET at=? WHERE id=?').run(at, g.id); this.bao('gui', { id: g.id, st: 'hen', conv: g.conv }); } else { this.kho.q("UPDATE gui SET st='cho',at=? WHERE id=?").run(Date.now(), g.id); this.dat(g.id, c, Date.now()); } return { ok: true, at }; }
  dat(id, c, at) { this.hen.set(id, setTimeout(() => { this.hen.delete(id); this.vaoChuoi(id, c); }, Math.max(0, at - Date.now()))); this.bao('gui', { id, st: 'cho', conv: c.id }); }
  /** Cùng một tài khoản thì tin trước xong mới tới tin sau */
  vaoChuoi(id, c) { const k = c.acc + ((this.dong(id)?.x.tep || []).some(t => t.size > LON) ? ':lon' : ''), p = (this.chuoi.get(k) || Promise.resolve()).then(() => this.gui1(id, c)); this.chuoi.set(k, p); return p; }
  async gui1(id, c) {
    const g = this.kho.q("SELECT text,x FROM gui WHERE id=? AND st='cho'").get(id); if (!g) return; const o = { text: g.text, ...JSON.parse(g.x) }, giu = o.tep || [];
    // Gửi được phần nào thì ghi lại phần còn lại, để bấm Gửi lại không bị gửi trùng
    const luu = () => { const { text, ...x } = o; this.kho.q('UPDATE gui SET text=?,x=? WHERE id=?').run(text || '', JSON.stringify(x), id); };
    this.kho.q("UPDATE gui SET st='dang' WHERE id=?").run(id); this.bao('gui', { id, st: 'dang', conv: c.id });
    // Tệp lớn: báo phần trăm, và còn đang tải thì còn huỷ được
    const A = new AbortController(), d = { A, n: 0, tong: 0, luc: 0 }, tien = (n, tong) => { Object.assign(d, { n, tong }); if (n < tong && Date.now() - d.luc < 900) return; d.luc = Date.now(); this.bao('gui', { id, st: 'tien', conv: c.id, n, tong }); }; this.di.set(id, d);
    try {
      await this.noi(c.acc).gui(c.id, { ...o, tien, tinHieu: A.signal, tep: giu.map(t => this.tep(t.id)).filter(Boolean) }, con => { Object.assign(o, con); luu(); });
      this.kho.q("UPDATE gui SET st='xong' WHERE id=?").run(id); for (const t of giu) this.xoa(t.id); this.bao('gui', { id, st: 'xong', conv: c.id });
    } catch (e) { if (A.signal.aborted) { this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(id); this.bao('gui', { id, st: 'huy', conv: c.id }); return; } this.log(`[gửi] ${c.acc}: ${e.message}`); const loi = loiGui(e); this.kho.q("UPDATE gui SET st='loi',err=? WHERE id=?").run(loi, id); this.bao('gui', { id, st: 'loi', conv: c.id, loi }); } finally { this.di.delete(id); }
  }
  dong(id) { const g = this.kho.q('SELECT * FROM gui WHERE id=?').get(Number(id)); return g && { ...g, x: JSON.parse(g.x) }; }
  async huy(id) {
    id = Number(id); const t = this.hen.get(id), d = this.di.get(id);
    if (d && d.n < d.tong) { d.A.abort(); for (let i = 0; i < 100 && this.di.has(id); i++) await new Promise(r => setTimeout(r, 100)); const g = this.dong(id); return g?.st === 'huy' ? { ok: true, text: g.text, st: g.x.st, tep: g.x.tep || [] } : { ok: false }; }
    if (!t && this.dong(id)?.st !== 'hen') return { ok: false }; clearTimeout(t); this.hen.delete(id); this.kho.q("UPDATE gui SET st='huy' WHERE id=?").run(id); const g = this.dong(id); this.bao('gui', { id, st: 'huy', conv: g.conv }); return { ok: true, text: g.text, st: g.x.st, tep: g.x.tep || [] };
  }
  lai(id) { const g = this.dong(id); if (g?.st !== 'loi') throw LOI(400, 'Tin này không gửi lại được'); const c = this.kiem(g.conv); if (g.x.tep?.some(t => !this.tep(t.id))) throw LOI(400, 'Tệp của tin này không còn trên máy chủ, đính kèm lại giúp.'); this.kho.q("UPDATE gui SET st='cho',err=NULL,at=? WHERE id=?").run(Date.now(), g.id); this.dat(g.id, c, Date.now()); return { ok: true }; }
  bo(id) { const g = this.dong(id); if (g?.st !== 'loi') return { ok: false }; for (const t of g.x.tep || []) this.xoa(t.id); this.kho.q('DELETE FROM gui WHERE id=?').run(g.id); this.bao('gui', { id: g.id, st: 'bo', conv: g.conv }); return { ok: true }; }
  /** Tin chưa đi của một cuộc trò chuyện, để hiện ngay dưới cùng */
  cho(conv) { return this.kho.q("SELECT id,text,at,st,err,x FROM gui WHERE conv=? AND (st IN ('cho','dang','hen') OR (st='loi' AND at>?)) ORDER BY st='hen', CASE WHEN st='hen' THEN at END, id").all(conv, Date.now() - 3 * 864e5).map(g => ({ ...g, x: JSON.parse(g.x), con: Math.max(0, g.at - Date.now()), ...(this.di.get(g.id)?.tong ? { tien: [this.di.get(g.id).n, this.di.get(g.id).tong] } : {}) })); }
  tat() { for (const t of this.hen.values()) clearTimeout(t); this.hen.clear(); }
}

/** Lời báo lỗi dễ hiểu thay cho câu tiếng Anh của thư viện */
export function loiGui(e) {
  const m = String(e?.message || e);
  if (/is not allowed/.test(m)) return 'Zalo không nhận loại tệp này. Nén thành .zip rồi gửi lại.';
  const s = /maximum size of (\d+)/.exec(m); if (s) return `Tệp lớn hơn mức Zalo cho gửi (${s[1]} MB).`;
  if (/maximum file/.test(m)) return 'Gửi quá nhiều tệp một lúc, chia ra vài lần.';
  if (/fetch failed|ECONN|ETIMEDOUT|EAI_AGAIN|network/i.test(m)) return 'Máy chủ không kết nối được tới Zalo, thử lại sau ít phút.';
  return /[à-ỹđ]/i.test(m) ? m : `Zalo báo lỗi: ${m.slice(0, 200)}`;
}
