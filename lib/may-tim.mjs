// Phía luồng chính của ô tìm: giao phép tìm cho luồng riêng (tho-tim.mjs), báo cho luồng đó biết dòng nào trong kho vừa đổi.
// Chỉ luồng chính ghi kho, nên lệnh tự chạy đặt ở đường nối của luồng chính là bắt được mọi thay đổi, không sót chỗ nào.
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { BoDo, BoTim } from './bo-tim.mjs';

const LOI = (st, t) => Object.assign(new Error(t), { st }), NHIEU = 200_000, NGHI = () => new Promise(s => setImmediate(s));
/** Phép tìm bị phép mới hơn của cùng trang đó thay */
export const CU = Object.freeze({ cu: 1 });

export class MayTim {
  /** tho: chạy ở luồng riêng. nap: bao lâu sau khi bật mới nạp mục lục */
  constructor({ kho, muc, tho = true, nap = 1500, log = () => {} }) {
    Object.assign(this, { kho, muc, log, nap, tho }); this.so = 0; this.cho = new Map(); this.cua = new Map(); this.hong = 0; this.sach(); this.cuoc = new Set(); this.ten = new Set();
    // Mỗi chỗ đổi chỉ ghi lại mã, lúc nào cần mới đọc lại dòng đó. Tin mới vào thì khỏi báo, luồng kia tự dò từ mã lớn nhất.
    kho.db.function('mm_doi', (loai, ma) => { this.ghi(loai, ma); return 0; });
    kho.db.exec(`CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_tin AFTER UPDATE OF conv,kind,ts,text,x ON main.msg WHEN old.text IS NOT new.text OR (old.x IS NOT new.x AND instr(new.x,'"tag"')>0) OR old.conv IS NOT new.conv OR old.kind IS NOT new.kind OR old.ts IS NOT new.ts BEGIN SELECT mm_doi(0,new.r); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_tinx AFTER DELETE ON main.msg BEGIN SELECT mm_doi(0,old.r); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_cuocm AFTER INSERT ON main.conv BEGIN SELECT mm_doi(1,new.id); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_cuocx AFTER DELETE ON main.conv BEGIN SELECT mm_doi(1,old.id); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_cuoc AFTER UPDATE OF acc,kin ON main.conv WHEN old.kin IS NOT new.kin OR old.acc IS NOT new.acc BEGIN SELECT mm_doi(1,new.id); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_cuoct AFTER UPDATE OF name,norm,type,last_ts ON main.conv WHEN old.name IS NOT new.name OR old.norm IS NOT new.norm OR old.type IS NOT new.type OR old.last_ts IS NOT new.last_ts BEGIN SELECT mm_doi(2,new.id); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_tenm AFTER INSERT ON main.ten BEGIN SELECT mm_doi(3,new.acc||' '||new.uid); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_tenx AFTER DELETE ON main.ten BEGIN SELECT mm_doi(3,old.acc||' '||old.uid); END;
    CREATE TEMP TRIGGER IF NOT EXISTS mmdoi_ten AFTER UPDATE OF name ON main.ten WHEN old.name IS NOT new.name BEGIN SELECT mm_doi(3,new.acc||' '||new.uid); END;`);
    muc.khiDoi = r => { if (!r) { this.d.tepLai = true; this.d.tep.clear(); } else if (!this.d.tepLai) { this.d.tep.add(r); if (this.d.tep.size > NHIEU) muc.khiDoi(0); } };
    kho.on('dungTim', () => { this.sach(); this.d.lai = true; });
    this.hen = setInterval(() => { try { this.day(); } catch (e) { this.log(`[tìm] ${e.message}`); } }, 1000); this.hen.unref();
    if (tho) this.mo(nap); else this.bo = new BoTim(kho.db);
  }
  sach() { this.d = { tin: new Set(), cuoc: new Set(), tep: new Set(), lai: false, tepLai: false }; }
  /** loai: 0 tin, 1 cuộc vừa có, vừa mất, vừa ẩn, 2 cuộc đổi tên hay có tin mới, 3 tên người. Hai loại sau chỉ sổ tên ở luồng chính cần. */
  ghi(loai, ma) {
    if (loai === 0) { if (!this.d.lai) { this.d.tin.add(ma); if (this.d.tin.size > NHIEU) { this.sach(); this.d.lai = true; } } return; }
    if (loai === 3) { this.ten.add(ma); return; } this.cuoc.add(ma); if (loai === 1 && !this.d.lai) this.d.cuoc.add(ma);
  }
  /** Đưa những chỗ vừa đổi sang luồng tìm. Lần nào tìm cũng gọi trước, còn thì mỗi giây một lần cho khỏi dồn. */
  day() {
    const { d } = this; if (!d.lai && !d.tepLai && !d.tin.size && !d.cuoc.size && !d.tep.size) return; if (this.tho && !this.w) return; // luồng tìm chưa chạy thì lúc chạy nó đọc thẳng kho
    const v = { t: 'doi', tin: [...d.tin], cuoc: [...d.cuoc], tep: [...d.tep], lai: d.lai, tepLai: d.tepLai }; this.sach(); if (this.w) this.w.postMessage(v); else this.noi = (this.noi || Promise.resolve()).then(() => this.bo.doi(v)).catch(e => this.log(`[tìm] ${e.message}`));
  }

  /* ---------- luồng riêng ---------- */
  mo(doi = 0) {
    if (this.dung || this.w || !this.tho) return; /* đã chuyển sang tìm ngay trong app thì thôi: mở lại ở đây thì mọi báo đổi chạy sang luồng đó, bộ tìm đang dùng không biết cuộc nào vừa ẩn */ const w = this.w = new Worker(new URL('./tho-tim.mjs', import.meta.url), { workerData: { tep: path.join(this.kho.dir, 'motmoi.db'), doi }, execArgv: ['--no-warnings'], resourceLimits: { maxOldGenerationSizeMb: 384 } }); this.sach(); w.unref();
    w.on('message', v => { if (v.t === 'log') return this.log(`[tìm] ${v.chu}`); if (v.t === 'san') { this.hong = 0; this.san = true; return; } const c = this.cho.get(v.id); if (!c) return; this.cho.delete(v.id); clearTimeout(c.hen); if (v.ms > 1000) this.log(`[tìm] ${c.viec} hết ${Math.round(v.ms)} ms`); if (v.cu) c.ok(CU); else if (v.loi) c.ko(new Error(v.loi)); else c.ok(v.kq); });
    const mat = e => { if (this.w !== w) return; this.w = null; this.san = false; this.hong++; for (const c of this.cho.values()) { clearTimeout(c.hen); c.ko(LOI(503, 'Bộ tìm vừa khởi động lại, tìm lại giúp')); } this.cho.clear(); if (this.dung) return; this.log(`[tìm] luồng tìm ngừng: ${e?.message || e}`); if (this.hong > 3) { this.log('[tìm] luồng tìm hỏng nhiều lần, chuyển sang tìm ngay trong app'); this.tho = false; this.bo = new BoTim(this.kho.db); return; } setTimeout(() => this.mo(), 300 * this.hong).unref(); };
    w.on('error', mat); w.on('exit', mat);
  }
  /** viec: tat, mot, loc. ma: mã của trang đang hỏi, phép tìm sau của cùng trang thì bỏ phép trước còn dở. Mã có dạng trang.lượt: hai câu hỏi tới ngược thứ tự thì câu lượt nhỏ hơn mới là câu cũ. */
  async hoi(viec, a, ma = '') {
    const [trang, so] = String(ma).split('.'), luot = Number(so) || 0, truoc = trang && this.cua.get(trang); if (truoc?.luot > luot) return CU; ma = trang; this.muc.kip(); this.day(); const id = ++this.so;
    if (ma) { if (truoc) this.boQua(truoc.id); this.cua.delete(ma); this.cua.set(ma, { id, luot }); if (this.cua.size > 200) this.cua.delete(this.cua.keys().next().value); }
    if (!this.tho) { await this.noi; const nghi = async () => { await NGHI(); if (ma && this.cua.get(ma)?.id !== id) throw new BoDo('có phép tìm mới hơn'); }; try { const kq = await this.bo[viec](...a, nghi); return ma && this.cua.get(ma)?.id !== id ? CU : kq; } catch (e) { if (e instanceof BoDo) return CU; throw e; } }
    if (!this.w) this.mo(); return new Promise((ok, ko) => { const hen = setTimeout(() => { if (!this.cho.delete(id)) return; ko(LOI(503, 'Tìm lâu quá, thử lại')); this.w?.postMessage({ t: 'thoi', id }); }, 60_000); hen.unref(); this.cho.set(id, { ok, ko, hen, viec }); this.w.postMessage({ t: viec, id, a }); });
  }
  /** Trang đó đã gõ chữ khác: trả lời luôn cho khỏi treo, rồi bảo luồng tìm bỏ dở */
  boQua(id) { const c = this.cho.get(id); if (!c) return; this.cho.delete(id); clearTimeout(c.hen); c.ok(CU); this.w?.postMessage({ t: 'thoi', id }); }
  /** Có người vừa bấm vào ô tìm: đọc sẵn chỉ mục chữ trong lúc họ còn gõ */
  am(lau = 45_000, thua = 1) { this.w?.postMessage({ t: 'am', lau, thua }); }
  async tat() { this.dung = true; clearInterval(this.hen); if (this.bo) this.bo.dung = true; const { w } = this; this.w = null; for (const c of this.cho.values()) { clearTimeout(c.hen); c.ko(LOI(503, 'App đang tắt')); } this.cho.clear(); if (w) await w.terminate(); }
}
