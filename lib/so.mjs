// Sổ tay của người dùng: việc và nhắc hẹn, tin nhắn nhanh, thẻ phân loại, tin đánh dấu, nháp. Nằm hết trên máy chủ nên đổi máy vẫn còn.
import { flat, mot, locKieu } from './norm.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st });
const VN = 7 * 36e5, NGAY = 864e5;
export const LAP = { ngay: 'Hằng ngày', lamviec: 'Thứ Hai tới thứ Bảy', tuan: 'Hằng tuần', thang: 'Hằng tháng' };

/** Lần nhắc kế tiếp sau `sau`, giữ nguyên giờ Việt Nam. Hằng tháng rơi vào ngày không có (31/2) thì lấy ngày cuối tháng. */
export const keTiep = (at, lap, sau = Date.now(), goc = 0) => {
  if (!LAP[lap] || !at) return 0; let t = at;
  if (lap === 'thang') { const d = new Date(at + VN), ng = goc || d.getUTCDate(); for (let k = 1; t <= sau; k++) { const c = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k + 1, 0)).getUTCDate(); t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, Math.min(ng, c), d.getUTCHours(), d.getUTCMinutes()) - VN; } return t; }
  const b = lap === 'tuan' ? 7 * NGAY : NGAY; t += Math.max(0, Math.floor((sau - t) / b) + 1) * b; if (lap === 'lamviec') while (new Date(t + VN).getUTCDay() === 0) t += NGAY; return t;
};

export class So {
  constructor({ kho, bao = () => {}, log = console.log }) {
    Object.assign(this, { kho, bao, log });
    // Người kia vừa nhắn lại thì việc "chỉ nhắc nếu chưa trả lời" tự xong
    kho.on('tin', e => { const m = kho.q('SELECT self,kind,ts FROM msg WHERE r=?').get(e.r); if (m && !m.self && m.kind !== 'undo') { const n = kho.q("UPDATE nv SET st='xong',xong=?,ly='Họ đã trả lời' WHERE st='mo' AND cho=1 AND conv=? AND ts<?").run(Date.now(), e.conv, m.ts).changes; if (n) this.bao('nv'); } });
  }

  /* ---- việc và nhắc hẹn ---- */
  ra(v) {
    const { kho } = this, c = v.conv && kho.conv(v.conv), m = v.r && kho.q('SELECT r,who,self,kind,text,x FROM msg WHERE r=?').get(v.r);
    return { ...v, ten: c?.name, acc: c?.acc, type: c?.type, tin: m ? `${m.self ? 'Bạn' : m.who || c?.name || ''}: ${mot(m)}`.slice(0, 200) : undefined, qua: v.st === 'mo' && v.at > 0 && v.at <= Date.now() ? 1 : undefined };
  }
  viec({ xong = false, conv = '' } = {}) { return this.kho.db.prepare(`SELECT * FROM nv WHERE st=?${conv ? ' AND conv=?' : ''} ORDER BY ${xong ? 'xong DESC' : 'at=0, at, id DESC'} LIMIT ?`).all(xong ? 'xong' : 'mo', ...(conv ? [conv] : []), xong ? 50 : 500).map(v => this.ra(v)); }
  lay(id) { const v = this.kho.q('SELECT * FROM nv WHERE id=?').get(Number(id)); if (!v) throw LOI(404, 'Việc này không còn'); return v; }
  soat(b) {
    const chu = String(b.chu || '').replace(/\s+/g, ' ').trim().slice(0, 300), at = Number(b.at) || 0, lap = LAP[b.lap] ? b.lap : ''; if (!chu) throw LOI(400, 'Chưa ghi việc cần nhắc'); if (at && !(at > 1e12 && at < Date.now() + 5 * 366 * NGAY)) throw LOI(400, 'Giờ nhắc không hợp lệ'); if (lap && !at) throw LOI(400, 'Muốn lặp lại thì cần chọn giờ nhắc');
    const m = b.r ? this.kho.q('SELECT r,conv FROM msg WHERE r=?').get(Number(b.r)) : null, conv = m?.conv || (b.conv && this.kho.conv(String(b.conv)) ? String(b.conv) : null); if (b.cho && (!conv || !at)) throw LOI(400, 'Nhắc khi họ chưa trả lời thì cần chọn giờ'); return { chu, ghi: String(b.ghi || '').trim().slice(0, 2000), at, lap: b.cho ? '' : lap, cho: b.cho ? 1 : 0, conv, r: m?.r ?? null, ng: at ? new Date(at + VN).getUTCDate() : 0 };
  }
  them(b) { const v = this.soat(b); if (v.at && v.at < Date.now() - 6e4) throw LOI(400, 'Giờ nhắc đã qua rồi'); const id = Number(this.kho.q('INSERT INTO nv(chu,ghi,at,lap,ng,cho,conv,r,ts) VALUES(?,?,?,?,?,?,?,?,?)').run(v.chu, v.ghi, v.at, v.lap, v.ng, v.cho, v.conv, v.r, Date.now()).lastInsertRowid); this.bao('nv'); return this.ra(this.lay(id)); }
  sua(id, b) { const c = this.lay(id), v = this.soat({ ...c, ...b }); if (v.at !== c.at && v.at && v.at < Date.now() - 6e4) throw LOI(400, 'Giờ nhắc đã qua rồi'); this.kho.q('UPDATE nv SET chu=?,ghi=?,ng=CASE WHEN at=? THEN ng ELSE ? END,bao=CASE WHEN at=? THEN bao ELSE 0 END,at=?,lap=?,cho=? WHERE id=?').run(v.chu, v.ghi, v.at, v.ng, v.at, v.at, v.lap, v.cho, c.id); this.bao('nv'); return this.ra(this.lay(id)); }
  /** Việc lặp lại thì bấm Xong là hẹn sang lần sau */
  xong(id, on = true) {
    const v = this.lay(id), ke = on && v.lap ? keTiep(v.at, v.lap, Math.max(Date.now(), v.at), v.ng) : 0;
    if (ke) this.kho.q('UPDATE nv SET at=?,bao=0 WHERE id=?').run(ke, v.id); else this.kho.q('UPDATE nv SET st=?,xong=?,ly=\'\' WHERE id=?').run(on ? 'xong' : 'mo', on ? Date.now() : 0, v.id); this.bao('nv'); return { ke, cu: v.at };
  }
  hoan(id, at) { const v = this.lay(id); at = Number(at); if (!(at > Date.now())) throw LOI(400, 'Giờ nhắc đã qua rồi'); this.kho.q("UPDATE nv SET at=?,bao=0,st='mo' WHERE id=?").run(at, v.id); this.bao('nv'); return this.ra(this.lay(id)); }
  xoa(id) { const v = this.lay(id); this.kho.q('DELETE FROM nv WHERE id=?').run(v.id); this.bao('nv'); return { v }; }
  /** Gọi đều đặn: việc nào tới giờ mà chưa báo thì báo một lần */
  nhip() {
    const { kho } = this, l = kho.q("SELECT * FROM nv WHERE st='mo' AND at>0 AND at<=? AND bao<at ORDER BY at").all(Date.now()); if (!l.length) return 0;
    for (const v of l) kho.q('UPDATE nv SET bao=? WHERE id=?').run(Date.now(), v.id); this.bao('nhacviec', { ds: l.map(v => this.ra(v)) }); this.bao('nv'); return l.length;
  }
  dem() { const n = this.kho.q("SELECT count(*) n, sum(at>0 AND at<=?) q FROM nv WHERE st='mo'").get(Date.now()); return { mo: n.n, qua: n.q || 0 }; }

  /* ---- tin nhắn nhanh ---- */
  mau() { return this.kho.q('SELECT id,tat,chu FROM mau ORDER BY dung DESC, tat').all(); }
  luuMau(b) {
    const tat = flat(String(b.tat || '')).replace(/[^a-z0-9]+/g, '').slice(0, 20), chu = String(b.chu || '').trim().slice(0, 4000); if (!tat || !chu) throw LOI(400, 'Cần cả từ gõ tắt và nội dung'); const c = this.kho.q('SELECT id FROM mau WHERE tat=?').get(tat); if (c && c.id !== Number(b.id)) throw LOI(409, `Đã có tin nhanh /${tat}`);
    if (b.id) this.kho.q('UPDATE mau SET tat=?,chu=? WHERE id=?').run(tat, chu, Number(b.id)); else this.kho.q('INSERT INTO mau(tat,chu) VALUES(?,?)').run(tat, chu); return { ds: this.mau() };
  }
  nhapMau(l) { let n = 0; for (const x of l) { const t = flat(String(x.tat || '')).replace(/[^a-z0-9]+/g, '').slice(0, 20), c = String(x.chu || '').trim(); if (t && c) n += Number(this.kho.q('INSERT INTO mau(tat,chu) VALUES(?,?) ON CONFLICT(tat) DO NOTHING').run(t, c).changes); } return n; }
  xoaMau(id) { this.kho.q('DELETE FROM mau WHERE id=?').run(Number(id)); return { ds: this.mau() }; }
  dungMau(id) { this.kho.q('UPDATE mau SET dung=dung+1 WHERE id=?').run(Number(id)); return { ok: true }; }

  /* ---- thẻ phân loại ---- */
  the() { return this.kho.q('SELECT t.id,t.ten,t.mau,(SELECT count(*) FROM thec c WHERE c.the=t.id) n FROM the t ORDER BY t.id').all(); }
  luuThe(b) {
    const ten = String(b.ten || '').replace(/\s+/g, ' ').trim().slice(0, 40), mau = Math.max(0, Math.min(7, Number(b.mau) || 0)); if (!ten) throw LOI(400, 'Chưa đặt tên thẻ'); const c = this.kho.q('SELECT id FROM the WHERE ten=?').get(ten); if (c && c.id !== Number(b.id)) throw LOI(409, `Đã có thẻ ${ten}`);
    if (b.id) this.kho.q('UPDATE the SET ten=?,mau=? WHERE id=?').run(ten, mau, Number(b.id)); else this.kho.q('INSERT INTO the(ten,mau) VALUES(?,?)').run(ten, mau); return { ds: this.the() };
  }
  xoaThe(id) { this.kho.q('DELETE FROM thec WHERE the=?').run(Number(id)); this.kho.q('DELETE FROM the WHERE id=?').run(Number(id)); return { ds: this.the() }; }
  ganThe(conv, the, on) { if (!this.kho.conv(conv) || !this.kho.q('SELECT 1 FROM the WHERE id=?').get(Number(the))) throw LOI(404, 'Không có thẻ này'); if (on) this.kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(Number(the), conv); else this.kho.q('DELETE FROM thec WHERE the=? AND conv=?').run(Number(the), conv); return { ds: this.theCua(conv) }; }
  theCua(conv) { return this.kho.q('SELECT the FROM thec WHERE conv=? ORDER BY the').all(conv).map(x => x.the); }
  /** Chép thẻ đang có trên Zalo về, chỉ thêm chứ không bỏ gì. l = [{ ten, conv: [mã] }] */
  nhapThe(l) { let n = 0; this.kho.tx(() => { for (const x of l) { const ten = String(x.ten || '').trim().slice(0, 40); if (!ten) continue; this.kho.q('INSERT INTO the(ten,mau) VALUES(?,?) ON CONFLICT(ten) DO NOTHING').run(ten, Number(x.mau) || 0); const id = this.kho.q('SELECT id FROM the WHERE ten=?').get(ten).id; for (const c of x.conv) if (this.kho.conv(c)) n += Number(this.kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(id, c).changes); } }); return n; }

  /* ---- tin đánh dấu ---- */
  sao(rs, on) { for (const r of rs) if (on) this.kho.q('INSERT OR IGNORE INTO sao(r,ts) SELECT r,? FROM msg WHERE r=?').run(Date.now(), Number(r)); else this.kho.q('DELETE FROM sao WHERE r=?').run(Number(r)); return { ok: true }; }
  dsSao({ conv = '', before = 0, limit = 60 } = {}) { return this.kho.db.prepare(`SELECT s.ts luc,m.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,c.name conv_name,c.acc,c.type,c.zid FROM sao s JOIN msg m ON m.r=s.r JOIN conv c ON c.id=m.conv WHERE (?1='' AND c.kin=0 OR m.conv=?1) AND (?2=0 OR s.ts<?2) ORDER BY s.ts DESC LIMIT ?3`).all(conv, before, limit).map(({ zid, x, ...m }) => ({ ...m, x: undefined, text: mot({ ...m, x }).slice(0, 400), anh: m.type === 2 ? '' : this.kho.anh(m.acc, m.type ? 'g' : 'u', zid) })); }

  /* ---- nháp ---- */
  nhap(conv) { const n = this.kho.q('SELECT x,ts FROM nhapd WHERE conv=?').get(conv); return n ? { ...JSON.parse(n.x), ts: n.ts } : null; }
  luuNhap(conv, b) {
    if (!this.kho.conv(conv)) throw LOI(404, 'Không có cuộc trò chuyện này'); const chu = String(b.chu || '').slice(0, 8000), trich = b.trich && Number(b.trich.r) ? { r: Number(b.trich.r), ai: String(b.trich.ai || '').slice(0, 100), chu: String(b.trich.chu || '').slice(0, 200) } : undefined, tag = (Array.isArray(b.tag) ? b.tag : []).slice(0, 30).filter(t => /^(-1|\d+)$/.test(t?.uid || '')).map(t => ({ uid: t.uid, ten: String(t.ten).slice(0, 100) })), st = locKieu(b.st, chu.length, true);
    if (!chu.trim() && !trich) this.kho.q('DELETE FROM nhapd WHERE conv=?').run(conv); else this.kho.q('INSERT INTO nhapd(conv,x,ts) VALUES(?,?,?) ON CONFLICT(conv) DO UPDATE SET x=excluded.x,ts=excluded.ts').run(conv, JSON.stringify({ chu, trich, tag, ...(st.length ? { st } : {}) }), Date.now()); return { ok: true };
  }
}
