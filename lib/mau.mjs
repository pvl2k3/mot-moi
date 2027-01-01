// Tin nhắn nhanh: từ gõ tắt, nội dung, ảnh kèm theo. Chép hai chiều với tin nhanh của Zalo.
// Ảnh nằm ở mot-moi-data/mau-anh, thêm một bản trên kênh ảnh và tệp của kho Telegram (lib/luu.mjs lo việc gửi). Đổi máy chủ thì lúc cần app lấy về lại.
import fs from 'node:fs';
import path from 'node:path';
import { tuTat as TAT } from './norm.mjs';
import { NHIEU, noiTep, tenSach } from './gui.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), CHU = s => String(s || '').trim().slice(0, 4000);
/** Zalo báo hết chỗ khi thêm tin nhanh */
const DAY = 821;
export class Mau {
  constructor({ kho, dir, hang, tep, tele = null, log = console.log }) { Object.assign(this, { kho, dir, hang, tep, tele, log }); this.dang = new Map(); if (tele) tele.rieng = this; }
  x(q) { try { return JSON.parse(q.x) || {}; } catch { return {}; } }
  /** Tin hay dùng đứng trước. tep: ảnh kèm theo. z: các nick Zalo đang có tin này. */
  ds() { return this.kho.q('SELECT id,tat,chu,dung,x FROM mau ORDER BY dung DESC, tat').all().map(({ x, ...q }) => { const o = this.x({ x }); return { ...q, tep: o.tep?.length ? o.tep.map((t, i) => ({ i, name: t.name, size: t.size, anh: t.anh, w: t.w, h: t.h })) : undefined, z: Object.keys(o.z || {}) }; }); }
  dong(id) { const q = this.kho.q('SELECT * FROM mau WHERE id=?').get(Number(id)); if (!q) throw LOI(404, 'Tin nhanh này không còn'); return { ...q, x: this.x(q) }; }
  ghi(id, x) { this.kho.q('UPDATE mau SET x=? WHERE id=?').run(JSON.stringify(x), id); }
  cho(id) { return path.join(this.dir, String(Number(id))); }
  async duong(id, i) { const t = this.dong(id).x.tep?.[Number(i)], p = t && await this.lay(id, t); if (!p) throw LOI(404, 'Không còn ảnh này'); return { ...t, path: p }; }
  /** Đường dẫn của một ảnh trên máy chủ. Không còn ở đây (vừa đổi máy chủ) thì lấy về từ kho Telegram, không nơi nào giữ thì trả null. */
  async lay(id, t) {
    const p = path.join(this.cho(id), t.f); if (fs.existsSync(p)) return p; if (!t.tg || !this.tele) return null;
    if (!this.dang.has(p)) { fs.mkdirSync(this.cho(id), { recursive: true, mode: 0o700 }); this.dang.set(p, this.tele.keo(t.tg, p).finally(() => this.dang.delete(p))); } try { await this.dang.get(p); } catch (e) { this.log(`[tin nhanh] lấy ảnh ${t.name} từ kho Telegram: ${e.message}`); throw LOI(503, 'Ảnh này nằm trong kho Telegram, lúc này chưa lấy về được. Thử lại sau ít phút.'); } return p;
  }
  /** Ảnh kế tiếp chưa có bản trên kho Telegram. Đổi kho sang tài khoản Telegram khác thì cất lại. */
  ke() {
    const k = this.kho.get('luu.tep'); for (const q of this.kho.q('SELECT id,tat,x FROM mau ORDER BY id').all()) for (const t of this.x(q).tep || []) if (!t.tg || t.tg.k !== k) { const p = path.join(this.cho(q.id), t.f); if (fs.statSync(p, { throwIfNoEntry: false })?.size) return { id: q.id, f: t.f, path: p, ten: t.name, chu: `Tin nhắn nhanh /${q.tat}\nẢnh, tệp kèm theo, dùng trong app Một mối` }; }
    return null;
  }
  /** Ghi nhận đã cất. Trả false nếu ảnh vừa bị bỏ khỏi tin nhanh. */
  daCat({ id, f }, tg) { const q = this.kho.q('SELECT x FROM mau WHERE id=?').get(id), x = q && this.x(q), t = x?.tep?.find(t => t.f === f); if (!t) return false; t.tg = tg; this.ghi(id, x); return true; }
  /** Cất một tệp đang nằm trong hàng gửi vào chỗ của tin nhanh */
  cat(id, t) { fs.mkdirSync(this.cho(id), { recursive: true, mode: 0o700 }); const f = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${path.extname(t.name)}`; noiTep(t.path, path.join(this.cho(id), f)); return { f, name: tenSach(t.name), size: t.size, anh: t.anh, w: t.w, h: t.h }; }
  /** b = { id?, tat, chu, tep: [mã tệp vừa tải lên], giu: [thứ tự ảnh cũ còn giữ] } */
  luu(b) {
    const tat = TAT(b.tat), chu = CHU(b.chu), moi = [].concat(b.tep || []).map(i => this.hang.tep(i)); if (moi.some(t => !t)) throw LOI(400, 'Có ảnh không còn trên máy chủ, chọn lại giúp.'); if (!tat || (!chu && !moi.length && !b.giu?.length)) throw LOI(400, 'Cần từ gõ tắt, và chữ hoặc ảnh'); const co = this.kho.q('SELECT id FROM mau WHERE tat=?').get(tat); if (co && co.id !== Number(b.id)) throw LOI(409, `Đã có tin nhanh /${tat}`);
    const cu = b.id ? this.dong(b.id) : null, giu = cu && Array.isArray(b.giu) ? (cu.x.tep || []).filter((_, i) => b.giu.includes(i)) : cu && !b.giu ? cu.x.tep || [] : []; if (giu.length + moi.length > NHIEU) throw LOI(400, `Mỗi tin nhanh kèm tối đa ${NHIEU} ảnh`);
    const id = cu ? cu.id : Number(this.kho.q('INSERT INTO mau(tat,chu) VALUES(?,?)').run(tat, chu).lastInsertRowid); if (cu) this.kho.q('UPDATE mau SET tat=?,chu=? WHERE id=?').run(tat, chu, id); const tep = [...giu, ...moi.map(t => this.cat(id, t))]; for (const t of cu?.x.tep || []) if (!giu.includes(t)) fs.rmSync(path.join(this.cho(id), t.f), { force: true });
    this.ghi(id, { ...cu?.x, tep: tep.length ? tep : undefined, thieu: moi.length ? undefined : cu?.x.thieu }); for (const t of moi) this.hang.xoa(t.id); return id;
  }
  xoa(id) { const q = this.kho.q('SELECT id FROM mau WHERE id=?').get(Number(id)); if (!q) return; this.kho.q('DELETE FROM mau WHERE id=?').run(q.id); fs.rmSync(this.cho(q.id), { recursive: true, force: true }); }
  /** Dùng một tin nhanh: đếm lần dùng, đưa ảnh của nó vào chỗ chờ gửi. i: chỉ lấy lại ảnh thứ i, không đếm, dùng khi lần trước chưa lấy được. Mỗi ảnh trả về kèm i là thứ tự của nó trong tin nhanh. */
  async dung(id, i) {
    const q = this.dong(id), T = (q.x.tep || []).map((t, k) => ({ t, k })).filter(({ k }) => i === undefined || k === Number(i)), L = []; let dut; if (i === undefined) this.kho.q('UPDATE mau SET dung=dung+1 WHERE id=?').run(q.id);
    for (const { t, k } of T) { const p = await this.lay(q.id, t).catch(() => { dut = true; return null; }); if (p) L.push({ t, p, k }); }
    return { ok: true, tep: L.map(({ t, p, k }) => ({ ...this.hang.ra(this.hang.chep(p, t.name)), i: k })), thieu: T.length - L.length || undefined, dut };
  }

  /* ---- Zalo ---- */
  /** Chép tin nhanh của một nick Zalo về app. Trùng từ gõ tắt mà khác chữ thì trả ở khac để chủ chọn lấy bản nào. lay: các từ gõ tắt chủ chọn lấy bản trên Zalo. thieu: những tin chưa lấy được ảnh. */
  async nhap(n, lay = []) {
    const L = await n.mauZalo(), khac = [], thieu = []; let moi = 0, doi = 0;
    for (const z of L) {
      const tat = TAT(z.tat), chu = CHU(z.chu); if (!tat || (!chu && !z.hinh.length)) continue; let q = this.kho.q('SELECT * FROM mau WHERE tat=?').get(tat), x = q ? this.x(q) : {};
      if (q && q.chu !== chu && !lay.includes(tat)) { khac.push({ tat, app: q.chu.slice(0, 300), zalo: chu.slice(0, 300) }); continue; }
      if (!q) { q = { id: Number(this.kho.q('INSERT INTO mau(tat,chu) VALUES(?,?)').run(tat, chu).lastInsertRowid) }; moi++; } else if (q.chu !== chu) { this.kho.q('UPDATE mau SET chu=? WHERE id=?').run(chu, q.id); doi++; }
      if (z.hinh.length && (!x.tep?.length || x.thieu)) { x = { ...x, ...await this.layHinh(q.id, tat, z.hinh) }; if (x.thieu) thieu.push(tat); }
      this.ghi(q.id, { ...x, z: { ...x.z, [n.acc]: z.id } });
    }
    for (const q of this.kho.q('SELECT id,tat,x FROM mau').all()) { const x = this.x(q), ma = x.z?.[n.acc]; if (ma === undefined || L.some(z => z.id === ma || TAT(z.tat) === q.tat)) continue; delete x.z[n.acc]; this.ghi(q.id, x); } // đã xoá trên điện thoại thì quên mã cũ
    return { n: moi, doi, khac, thieu };
  }
  /** Lấy ảnh của một tin nhanh trên Zalo về. Trả { tep, thieu }, thieu = 1 khi còn ảnh chưa lấy được: lúc đó không được sửa bản trên Zalo mà không kèm ảnh. */
  async layHinh(id, tat, L) {
    const tep = []; let thieu; for (const u of L.slice(0, NHIEU)) try { tep.push(await this.taiHinh(id, u, tat, tep.length)); } catch (e) { thieu = 1; this.log(`[tin nhanh] ảnh của /${tat}: ${e.message}`); }
    const cu = this.dong(id).x.tep || [], giu = thieu && tep.length <= cu.length; for (const t of giu ? tep : cu) fs.rmSync(path.join(this.cho(id), t.f), { force: true }); const con = giu ? cu : tep; return { tep: con.length ? con : undefined, thieu };
  }
  async taiHinh(id, u, tat, i) {
    if (!this.tep.choPhepFn(u)) throw new Error('địa chỉ lạ'); const r = await this.tep.fetchFn(u, { signal: AbortSignal.timeout(20_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } }); if (!r.ok) throw new Error(`mã ${r.status}`); const b = Buffer.from(await r.arrayBuffer()); if (!b.length || b.length > 20 * 1048576) throw new Error('cỡ ảnh lạ');
    const f = path.join(this.hang.dir, `.mau-${process.pid}-${Date.now()}`); fs.writeFileSync(f, b, { mode: 0o600 }); try { const k = this.hang.chep(f, `${tat}${i ? `-${i + 1}` : ''}.${b[0] === 0x89 ? 'png' : 'jpg'}`); try { return this.cat(id, k); } finally { this.hang.xoa(k.id); } } finally { fs.rmSync(f, { force: true }); }
  }
  /** Đưa tin nhanh lên Zalo. nicks: các nick chủ chọn. Trả lời báo cho những nick chưa được, rỗng là xong hết. */
  async dua(id, nicks) {
    const loi = []; for (const n of nicks) {
      const q = this.dong(id), ma = q.x.z?.[n.acc], hinh = q.x.tep?.find(t => t.anh);
      const layHinh = q.x.thieu ? async L => { const o = await this.layHinh(q.id, q.tat, L); this.ghi(q.id, { ...this.dong(id).x, ...o }); if (o.thieu) throw new Error('ảnh của tin này trên Zalo chưa lấy về được, app không sửa kẻo mất ảnh. Thử lại sau ít phút'); return this.lay(id, o.tep[0]); } : undefined;
      try { const p = hinh && await this.lay(id, hinh); if (hinh && !p) throw new Error('app không còn giữ ảnh của tin này nên không sửa kẻo mất ảnh ở Zalo'); const m = await n.luuMauZalo({ tat: q.tat, chu: q.chu, hinh: p, layHinh }, ma); const x = this.dong(id).x; this.ghi(q.id, { ...x, z: { ...x.z, [n.acc]: m || ma || 0 } }); } catch (e) { loi.push(Number(e.code) === DAY ? 'Zalo đã đủ số tin nhanh cho phép, xoá bớt trên điện thoại rồi lưu lại' : e.message); }
    } return [...new Set(loi)].join('. ');
  }
}
