// Sổ tay của người dùng: việc và nhắc hẹn, tin nhắn nhanh, thẻ phân loại, tin đánh dấu, nháp. Nằm hết trên máy chủ nên đổi máy vẫn còn.
import { flat, mot, locKieu } from './norm.mjs';
import { DAI } from '../public/tach.js';
import { doiMa } from '../public/bieu.js';

const LOI = (st, m) => Object.assign(new Error(m), { st });
const VN = 7 * 36e5, NGAY = 864e5;
const ngayVN = t => Math.floor((t + VN) / NGAY), muc = x => Math.max(0, Math.floor(Number(x)) || 0);
export const LAP = { ngay: 'Hằng ngày', lamviec: 'Thứ Hai tới thứ Bảy', tuan: 'Hằng tuần', thang: 'Hằng tháng' };

/** Lần nhắc kế tiếp sau `sau`, giữ nguyên giờ Việt Nam. Hằng tháng rơi vào ngày không có (31/2) thì lấy ngày cuối tháng. */
export const keTiep = (at, lap, sau = Date.now(), goc = 0) => {
  if (!LAP[lap] || !at) return 0; let t = at;
  if (lap === 'thang') { const d = new Date(at + VN), ng = goc || d.getUTCDate(); for (let k = 1; t <= sau; k++) { const c = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k + 1, 0)).getUTCDate(); t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, Math.min(ng, c), d.getUTCHours(), d.getUTCMinutes()) - VN; } return t; }
  const b = lap === 'tuan' ? 7 * NGAY : NGAY; t += Math.max(0, Math.floor((sau - t) / b) + 1) * b; if (lap === 'lamviec') while (new Date(t + VN).getUTCDay() === 0) t += NGAY; return t;
};

/** Nháp đã đổi sang tiếng khác thì nhớ kèm câu gốc, mở lại app vẫn đối chiếu và lấy lại được. cu: câu gốc nguyên trong ô soạn, ra: bản dịch lúc mới đổi. */
const locDich = d => { if (!d || !/^(vi|en|zh|ja|ko)$/.test(d.sang) || typeof d.cu !== 'string' || !d.cu.trim() || typeof d.ra !== 'string' || d.cu.length > 6500 || d.ra.length > DAI) return undefined; const st = locKieu(d.st, d.cu.length, true); return { cu: d.cu, ra: d.ra, sang: d.sang, ...(st.length ? { st } : {}) }; };
export class So {
  constructor({ kho, bao = () => {}, log = console.log }) {
    Object.assign(this, { kho, bao, log });
    // Người kia vừa nhắn lại thì việc "chỉ nhắc nếu chưa trả lời" tự xong
    kho.on('tin', e => { if (e.ht) return; const m = kho.q('SELECT self,kind,ts FROM msg WHERE r=?').get(e.r); if (m && !m.self && m.kind !== 'undo') { const n = kho.q("UPDATE nv SET st='xong',xong=?,ly='Họ đã trả lời' WHERE st='mo' AND cho=1 AND conv=? AND ts<?").run(Date.now(), e.conv, m.ts).changes; if (n) this.bao('nv'); } });
  }

  /* ---- việc và nhắc hẹn ---- */
  ra(v) {
    const { kho } = this, c = v.conv && kho.conv(v.conv); if (c?.kin > 1) v = { ...v, conv: undefined, r: undefined }; // cuộc của tài khoản đã xoá khỏi danh sách: việc tự ghi vẫn nhắc, còn tên người và câu tin thì thôi
    const m = v.r && kho.q('SELECT r,who,self,kind,text,x FROM msg WHERE r=?').get(v.r);
    return { ...v, goc: this.goc(v) || undefined, ...(v.conv && { ten: c?.name, acc: c?.acc, type: c?.type, kin: c?.kin || undefined }), tin: m ? `${m.self ? 'Bạn' : m.who || c?.name || ''}: ${doiMa(mot(m), v.conv)}`.slice(0, 200) : undefined, qua: v.st === 'mo' && v.at > 0 && v.at <= Date.now() ? 1 : undefined };
  }
  viec({ xong = false, conv = '' } = {}) { return this.kho.db.prepare(`SELECT * FROM nv WHERE st=?${conv ? ' AND conv=?' : ''} ORDER BY ${xong ? 'xong DESC' : 'at=0, at, id DESC'} LIMIT ?`).all(xong ? 'xong' : 'mo', ...(conv ? [conv] : []), xong ? 50 : 500).map(v => this.ra(v)); }
  lay(id) { const v = this.kho.q('SELECT * FROM nv WHERE id=?').get(Number(id)); if (!v) throw LOI(404, 'Việc này không còn'); return v; }
  soat(b) {
    const chu = String(b.chu || '').replace(/\s+/g, ' ').trim().slice(0, 300), at = Number(b.at) || 0, lap = LAP[b.lap] ? b.lap : ''; if (!chu) throw LOI(400, 'Chưa ghi việc cần nhắc'); if (at && !(at > 1e12 && at < Date.now() + 5 * 366 * NGAY)) throw LOI(400, 'Giờ nhắc không hợp lệ'); if (lap && !at) throw LOI(400, 'Muốn lặp lại thì cần chọn giờ nhắc');
    const m = b.r ? this.kho.q('SELECT r,conv FROM msg WHERE r=?').get(Number(b.r)) : null, conv = m?.conv || (b.conv && this.kho.conv(String(b.conv)) ? String(b.conv) : null); if (b.cho && (!conv || !at)) throw LOI(400, 'Nhắc khi họ chưa trả lời thì cần chọn giờ'); return { chu, ghi: String(b.ghi || '').trim().slice(0, 2000), at, lap, cho: b.cho ? 1 : 0, conv, r: m?.r ?? null, ng: at ? new Date(at + VN).getUTCDate() : 0 };
  }
  them(b) { const v = this.soat(b); if (v.at && v.at < Date.now() - 6e4) throw LOI(400, 'Giờ nhắc đã qua rồi'); const id = Number(this.kho.q('INSERT INTO nv(chu,ghi,at,lap,ng,cho,conv,r,ts) VALUES(?,?,?,?,?,?,?,?,?)').run(v.chu, v.ghi, v.at, v.lap, v.ng, v.cho, v.conv, v.r, Date.now()).lastInsertRowid); this.bao('nv'); return this.ra(this.lay(id)); }
  sua(id, b) {
    const c = this.lay(id), v = this.soat({ ...c, ...b }); if (Math.floor(v.at / 6e4) === Math.floor(c.at / 6e4)) v.at = c.at; // ô giờ trên màn hình không có giây
    const doi = v.at !== c.at; if (doi && v.at && v.at < Date.now() - 6e4) throw LOI(400, 'Giờ nhắc đã qua rồi'); const ng = doi ? v.ng : v.lap === 'thang' && c.lap !== 'thang' ? new Date((this.goc(c) || c.at) + VN).getUTCDate() : c.ng;
    this.kho.q('UPDATE nv SET chu=?,ghi=?,ng=?,bao=?,at=?,lap=?,cho=? WHERE id=?').run(v.chu, v.ghi, ng, doi ? 0 : c.bao, v.at, v.lap, v.cho, c.id); if (doi || !v.lap) this.datGoc(c, 0); this.bao('nv'); return this.ra(this.lay(id));
  }
  /** Việc lặp đang hoãn thì nhớ giờ gốc, để lần sau vẫn đúng giờ cũ chứ không trôi theo giờ hoãn. Cất trong kv: { mã việc: [lúc tạo, giờ hoãn, giờ gốc] }, chỉ tin khi còn đúng việc đó và đúng giờ hoãn đó. */
  goc(v) { const g = v.lap && this.kho.get('nv.goc', {})[v.id]; return g && g[0] === v.ts && g[1] === v.at ? g[2] : 0; }
  datGoc(v, goc) { const { kho } = this, g = kho.get('nv.goc', {}); if (!goc && !g[v.id]) return; if (goc) g[v.id] = [v.ts, v.at, goc]; else delete g[v.id]; kho.set('nv.goc', g); }
  /** Việc lặp lại thì bấm Xong là hẹn sang lần sau, tính từ giờ gốc. v: việc trước lúc bấm, để Hoàn tác. reo: bấm từ thẻ báo hay thông báo của một lượt đã reo; việc đã nằm ở lượt sau nghĩa là máy khác bấm Xong rồi, không nhảy thêm lượt nữa. */
  xong(id, on = true, reo = false) {
    const v = this.lay(id), n = Date.now(), g = this.goc(v); let ke = 0; if (on && reo && v.lap && v.st === 'mo' && !g && v.at > n) return { ke: v.at, cu: v.at, v };
    if (on && v.lap && v.st === 'mo') {
      ke = g ? keTiep(g, v.lap, n, v.ng) : keTiep(v.at, v.lap, Math.max(n, v.at), v.ng);
      if (g && ngayVN(g) < ngayVN(n) && ngayVN(ke) === ngayVN(n) && ke - n < 6 * 36e5) ke = keTiep(ke, v.lap, ke, v.ng); // việc 9:00 hoãn sang 8:00 sáng hôm sau, làm xong lúc 8:05 thì tính luôn cho 9:00 hôm đó. Cách xa hơn, như việc 21:00, thì tối vẫn nhắc.
    }
    if (ke) { this.kho.q('UPDATE nv SET at=?,bao=0 WHERE id=?').run(ke, v.id); this.datGoc(v, 0); } else this.kho.q('UPDATE nv SET st=?,xong=?,ly=\'\',bao=? WHERE id=?').run(on ? 'xong' : 'mo', on ? n : 0, !on && v.lap && v.at <= n ? n : v.bao /* mở lại việc lặp thì đợi lượt sau, không reo ngay */, v.id); this.bao('nv'); return { ke, cu: v.at, v: { ...v, goc: g || undefined } };
  }
  hoan(id, at) {
    const v = this.lay(id), g = v.lap ? this.goc(v) || v.at : 0; at = Number(at); if (!(at > Date.now())) throw LOI(400, 'Giờ nhắc đã qua rồi');
    this.kho.q("UPDATE nv SET at=?,bao=0,st='mo',ng=? WHERE id=?").run(at, g ? v.ng : new Date(at + VN).getUTCDate(), v.id); this.datGoc({ ...v, at }, g); this.bao('nv'); return this.ra(this.lay(id));
  }
  xoa(id) { const v = this.lay(id), goc = this.goc(v) || undefined; this.kho.q('DELETE FROM nv WHERE id=?').run(v.id); this.datGoc(v, 0); this.bao('nv'); return { v: { ...v, goc } }; }
  /** Hoàn tác Xong hay Xoá: trả việc về đúng như trước, kể cả giờ đã qua, phần lặp và dấu đã báo, nên không reo lại */
  lai(v) {
    const { kho } = this, id = muc(v?.id), ts = muc(v?.ts); if (!id || !ts) throw LOI(400, 'Không hoàn tác được việc này'); const s = this.soat({ ...v, cho: false }), cho = v.cho && s.conv && s.at ? 1 : 0, xong = v.st === 'xong', at = [s.at, s.lap, muc(v.ng) || s.ng, cho, xong ? 'xong' : 'mo', muc(v.bao), muc(v.tele), xong ? muc(v.xong) : 0, xong ? String(v.ly || '').slice(0, 200) : ''], co = kho.q('SELECT ts FROM nv WHERE id=?').get(id); let moi = id;
    if (co?.ts === ts) kho.q('UPDATE nv SET at=?,lap=?,ng=?,cho=?,st=?,bao=?,tele=?,xong=?,ly=? WHERE id=?').run(...at, id); // việc vẫn còn đó, chỉ trả lại giờ
    else moi = Number(kho.q('INSERT INTO nv(at,lap,ng,cho,st,bao,tele,xong,ly,id,chu,ghi,conv,r,ts) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...at, co ? null : id /* mã cũ đã có việc khác dùng */, s.chu, s.ghi, s.conv, s.r, ts).lastInsertRowid);
    this.datGoc({ id: moi, ts, at: s.at }, s.lap && v.goc > 1e12 ? Number(v.goc) : 0); this.bao('nv'); return this.ra(this.lay(moi));
  }
  /** Gọi đều đặn: việc nào tới giờ mà chưa báo thì báo một lần. Việc lặp chưa bấm Xong mà đã tới lượt kế thì dời sang lượt đó rồi báo lại; máy chủ nghỉ nhiều ngày thì cũng chỉ báo lượt mới nhất. */
  nhip() {
    const { kho } = this, n = Date.now(); let doi = 0; for (const v of kho.q("SELECT * FROM nv WHERE st='mo' AND at>0 AND at<=? AND lap<>''").all(n)) { const g = this.goc(v) || v.at; let t = v.at; for (let k; (k = keTiep(g, v.lap, t, v.ng)) && k <= n;) t = k; if (t !== v.at) { kho.q('UPDATE nv SET at=? WHERE id=?').run(t, v.id); this.datGoc(v, 0); doi++; } }
    const l = kho.q("SELECT * FROM nv WHERE st='mo' AND at>0 AND at<=? AND bao<at ORDER BY at").all(n); if (!l.length) { if (doi) this.bao('nv'); return 0; }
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

  /* ---- nhãn phân loại, phần đi với Zalo nằm ở lib/nhan.mjs ---- */
  the(acc = '') { return this.kho.q("SELECT t.id,t.ten,t.mau,(SELECT count(*) FROM thec x JOIN conv c ON c.id=x.conv WHERE x.the=t.id AND c.kin=0 AND (?1='' OR c.acc=?1)) n FROM the t ORDER BY t.id").all(acc); }
  luuThe(b) {
    const ten = String(b.ten || '').replace(/\s+/g, ' ').trim().slice(0, 40), mau = Math.max(0, Math.min(7, Number(b.mau) || 0)); if (!ten) throw LOI(400, 'Chưa đặt tên nhãn'); const c = this.kho.q('SELECT id FROM the WHERE ten=?').get(ten); if (c && c.id !== Number(b.id)) throw LOI(409, `Đã có nhãn ${ten}`);
    if (b.id) this.kho.q('UPDATE the SET ten=?,mau=? WHERE id=?').run(ten, mau, Number(b.id)); else this.kho.q('INSERT INTO the(ten,mau) VALUES(?,?)').run(ten, mau); return { ds: this.the() };
  }
  xoaThe(id) { this.kho.q('DELETE FROM thec WHERE the=?').run(Number(id)); this.kho.q('DELETE FROM the WHERE id=?').run(Number(id)); return { ds: this.the() }; }
  ganThe(conv, the, on) { if (!this.kho.conv(conv) || !this.kho.q('SELECT 1 FROM the WHERE id=?').get(Number(the))) throw LOI(404, 'Không có nhãn này'); if (on) this.kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(Number(the), conv); else this.kho.q('DELETE FROM thec WHERE the=? AND conv=?').run(Number(the), conv); return { ds: this.theCua(conv) }; }
  theCua(conv) { return this.kho.q('SELECT the FROM thec WHERE conv=? ORDER BY the').all(conv).map(x => x.the); }

  /* ---- tin đánh dấu ---- */
  sao(rs, on) { for (const r of rs) if (on) this.kho.q('INSERT OR IGNORE INTO sao(r,ts) SELECT r,? FROM msg WHERE r=?').run(Date.now(), Number(r)); else this.kho.q('DELETE FROM sao WHERE r=?').run(Number(r)); return { ok: true }; }
  dsSao({ conv = '', before = 0, limit = 60 } = {}) { return this.kho.db.prepare(`SELECT s.ts luc,m.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,(SELECT text FROM chu WHERE r=m.r AND m.kind='voice') chu,c.name conv_name,c.acc,c.type,c.zid FROM sao s JOIN msg m ON m.r=s.r JOIN conv c ON c.id=m.conv WHERE (?1='' AND c.kin=0 OR m.conv=?1) AND (?2=0 OR s.ts<?2) ORDER BY s.ts DESC LIMIT ?3`).all(conv, before, limit).map(({ zid, x, chu, ...m }) => ({ ...m, x: undefined, text: `${mot({ ...m, x })}${chu ? ` ${chu.replace(/\s+/g, ' ').trim()}` : ''}`.slice(0, 400), anh: m.type === 2 ? '' : this.kho.anh(m.acc, m.type ? 'g' : 'u', zid) })); }

  /* ---- nháp ---- */
  dongNhap(conv) { const n = this.kho.q('SELECT x,ts FROM nhapd WHERE conv=?').get(conv); return n ? { ...JSON.parse(n.x), ts: n.ts } : null; }
  /** kia: máy khác còn một nháp riêng nằm dưới bản này, trang chỉ cần biết giờ lưu của nó */
  nhap(conv) { const n = this.dongNhap(conv); if (!n) return null; const { may, kia, ...d } = n; return { ...d, ...(kia ? { kia: { ts: kia.ts } } : {}) }; }
  /** Mỗi cuộc một nháp, bản lưu sau thắng. b.may: trang nào lưu, b.ts: giờ lưu của bản trang đó đang cầm, b.tu: khúc chữ nó điền sẵn từ danh sách. Trang chỉ xoá được nháp của chính nó hoặc nháp nó đã mở ra.
      Gõ câu khác khi máy kia đang có nháp thì nháp máy kia nằm chờ trong "kia", câu này gửi hay xoá xong thì nó trở lại. Trang bản cũ không gửi may: ghi đè như trước. */
  luuNhap(conv, b) {
    if (!this.kho.conv(conv)) throw LOI(404, 'Không có cuộc trò chuyện này'); const chu = String(b.chu || '').slice(0, DAI), trich = b.trich && Number(b.trich.r) ? { r: Number(b.trich.r), ai: String(b.trich.ai || '').slice(0, 100), chu: String(b.trich.chu || '').slice(0, 200) } : undefined, tag = (Array.isArray(b.tag) ? b.tag : []).slice(0, 100).filter(t => /^(-[12]|\d+)$/.test(t?.uid || '')).map(t => ({ uid: t.uid, ten: String(t.ten).slice(0, 100) })), st = locKieu(b.st, chu.length, true), tl = Number(b.tl) > 0 ? Number(b.tl) : undefined /* thư đang trả lời, để mở ở máy khác vẫn đúng người nhận */, dich = chu.trim() && locDich(b.dich);
    const cu = this.dongNhap(conv), may = String(b.may || '').slice(0, 40), rong = !chu.trim() && !trich, K = `${conv} ${may}`, S0 = this.soNhap ??= new Map(), stt = Number(b.so) || 0; if (may) { if (stt < (S0.get(K) || 0)) return { ok: true }; S0.delete(K); S0.set(K, stt); if (S0.size > 500) S0.delete(S0.keys().next().value); } // hai lần lưu tới ngược thứ tự: câu đã gửi không được sống lại thành nháp
    const cua = n => !!n && ((!!n.may && n.may === may) || n.ts === Number(b.ts)), noi = (n, d) => (n && d ? { ...n, kia: noi(n.kia, d - 1) } : undefined) /* ba bốn nháp khác nhau chồng lên nhau thì vẫn giữ, tới lượt là trở lại */, minh = !cu || !may || cua(cu) || (!!b.tu && cu.chu.slice(0, 120) === b.tu); let kia = may && minh ? cu?.kia : undefined; if (!minh && !rong) kia = noi(cu.chu.trim() === chu.trim() ? cu.kia : cu, 4);
    const ghi = (x, ts) => { this.kho.q('INSERT INTO nhapd(conv,x,ts) VALUES(?,?,?) ON CONFLICT(conv) DO UPDATE SET x=excluded.x,ts=excluded.ts').run(conv, JSON.stringify(x), ts); return ts; };
    if (!rong) return { ok: true, doi: true, ts: ghi({ chu, trich, tag, tl, tca: b.tca === true || undefined, ...(st.length ? { st } : {}), ...(dich ? { dich } : {}), may: may || undefined, kia }, Math.max(Date.now(), (cu?.ts || 0) + 1)) };
    if (!minh) { if (!cua(cu.kia)) return { ok: true, ts: 0 }; const { ts, ...n } = cu; ghi({ ...n, kia: cu.kia.kia }, ts); return { ok: true, doi: true, ts: 0 }; }
    if (kia) { const { ts, may: _, ...n } = kia; ghi(n, ts); /* bỏ mã trang: trang viết ra nó đã theo nháp của máy kia rồi, không biết nó vừa trở lại, câu gõ tiếp ở đó đừng đè mất */ } else this.kho.q('DELETE FROM nhapd WHERE conv=?').run(conv); return { ok: true, doi: !!cu, ts: 0 };
  }
}
