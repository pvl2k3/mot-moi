// Ảnh đại diện cỡ to nhất lấy được, để xem kín khung, tải về và sao chép. Ảnh trong các danh sách chỉ có 120 điểm mỗi cạnh (Tep.layAnh), phóng lên là nhoè.
// Lấy về rồi thì cất chung chỗ với tệp gửi cho trợ lý (lib/kem.mjs), vì khung xem ảnh, nút Tải về, chép, chuyển tiếp và app trên máy đều đã mở được loại mã k… đó.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { loadImage } from '@napi-rs/canvas';
import { kieu } from './dan.mjs';
import { HET } from './zalo.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), TO = 20 * 1048576, DUOI = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
/** Mã ảnh đại diện: tài khoản, loại (u người, g nhóm, b ảnh bìa), số */
export const MA_ANH = /^[ztmfw]\d:[ugqb]:-?\d+$/;
/** Kho ảnh nhỏ của Zalo ghi cỡ ở đầu tên máy chủ (s120-…). Máy s240 cùng chìa khoá thì trả bản 240, không có cỡ nào lớn hơn (dò 29/12/2026). */
export const vua240 = u => (/^https:\/\/s\d+(?=[-.])/.test(u) ? u.replace(/^https:\/\/s\d+(?=[-.])/, 'https://s240') : '');

export class AnhTo {
  constructor({ kho, tep, kem, nick, log = console.log, han = 6000 }) { Object.assign(this, { kho, tep, kem, nick, log, han }); this.dang = new Map(); this.nghi = new Map(); }
  /** Trả { k, ten, rong, cao, nho }. nho: chỉ mới có bản nhỏ, lần sau mở lại sẽ hỏi bản gốc nữa. */
  lay(id) { id = String(id || ''); if (!MA_ANH.test(id)) return Promise.reject(LOI(400, 'Không rõ ảnh nào')); let p = this.dang.get(id); if (!p) this.dang.set(id, p = this._lay(id).finally(() => this.dang.delete(id))); return p; }
  async _lay(id) {
    const { kho, kem, tep } = this, url = kho.q("SELECT url FROM anh WHERE id=? AND url<>''").get(id)?.url; if (!url) throw LOI(404, 'Chưa có ảnh đại diện này.');
    const [acc, loai, so] = id.split(':'), n = this.nick[acc], k = muc => createHash('sha1').update(`dd:${id}:${url.split('?')[0]}:${muc}`).digest('hex').slice(0, 24), co = m => { const t = kem.tep(m); return t && this.ra(t); }, zalo = acc[0] === 'z' && loai === 'u' && url.startsWith('https:'), tele = url.startsWith('tg:') && !!n?.taiAnh;
    const goc = await co(k('goc')); if (goc) return goc; let vi = ''; const thu = async (muc, f) => { try { return await this.cat(k(muc), id, await f()); } catch (e) { vi ||= e.message; return null; } };
    if (zalo && this.hoiDuoc(acc, id, n)) { const t = await thu('goc', () => this.hoiGoc(acc, id, so, n)); if (t) { this.log(`[${acc}] ảnh đại diện to: bản gốc ${t.rong} x ${t.cao}`); return t; } }
    if (tele) { const t = await thu('goc', async () => (await n.taiAnh(id, url, true)) || Promise.reject(new Error('Telegram không đưa ảnh'))); if (t) return t; }
    const kem1 = zalo || tele, cu = kem1 && await co(k('vua')); if (cu) return { ...cu, nho: true };
    const t = (zalo && vua240(url) && await thu('vua', () => this.tai(vua240(url)))) || await thu(kem1 ? 'vua' : 'goc', async () => { const f = await tep.layAnh(id); if (!f) throw new Error('chưa lấy được ảnh'); return fs.promises.readFile(f.path); });
    if (!t) { this.log(`[${acc}] ảnh đại diện to: ${vi}`); throw LOI(503, 'Chưa lấy được ảnh này, thử lại sau ít phút.'); }
    if (kem1) this.log(`[${acc}] ảnh đại diện to: chỉ có bản ${t.rong} x ${t.cao}, ${vi || 'nick này chưa hỏi được bản gốc'}`); return kem1 ? { ...t, nho: true } : t;
  }
  /** Nick do bot giữ chỉ hỏi được khi bot đã có việc getFullAvatar */
  hoiDuoc(acc, id, n) { const nay = Date.now(); return n?.tt?.st === 'ok' && typeof n.api?.getFullAvatar === 'function' && !(this.nghi.get(acc) > nay) && !(this.nghi.get(id) > nay); }
  /** full_avatar thường là ảnh .jxl, trình duyệt và máy chủ đều không đọc được, khi đó lấy bk_full_avatar là bản .jpg của cùng tấm (đo 30/12/2026) */
  async hoiGoc(acc, id, so, n) {
    if (this.nghi.size > 500) this.nghi.clear(); let r; try { r = await HET(Promise.resolve(n.api.getFullAvatar(so)), this.han, 'Zalo không trả lời'); } catch (e) { this.nghi.set(e.code === 221 ? acc : id, Date.now() + (e.code === 221 ? 5 * 6e4 : 6e4)); throw e; } // 221: hỏi nhiều quá, cho cả nick nghỉ một lúc
    let loi = new Error('Zalo không có bản gốc'); for (const x of [r?.full_avatar, r?.bk_full_avatar]) { const u = String(x || '').replace(/^http:/, 'https:'); if (!u || /\/default(\W|$)/.test(u)) continue; try { const b = await this.tai(u); if (!DUOI[kieu(b)]) throw new Error('bản gốc ở dạng ảnh máy chủ chưa đọc được'); return b; } catch (e) { loi = e; } } this.nghi.set(id, Date.now() + 6e4); throw loi;
  }
  async tai(u) {
    const { tep } = this; if (!tep.choPhepFn(u)) throw new Error('địa chỉ ảnh lạ'); const r = await tep.fetchFn(u, { signal: AbortSignal.timeout(15_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok || (r.url && !tep.choPhepFn(r.url)) || Number(r.headers.get('content-length')) > TO) { await r.body?.cancel(); throw new Error(`tải ảnh: mã ${r.status}`); } return Buffer.from(await r.arrayBuffer());
  }
  /** Đọc thử được thành ảnh rồi mới cất */
  async cat(k, id, b) { const d = DUOI[Buffer.isBuffer(b) ? kieu(b) : '']; if (!d || b.length > TO) throw new Error('không phải ảnh'); const im = await loadImage(b); if (!im?.width) throw new Error('ảnh hỏng'); const t = this.kem.cat(k, `${this.ten(id)}.${d}`, b); return { k, ten: t.name, rong: im.width, cao: im.height }; }
  async ra(t) { const im = await loadImage(t.path).catch(() => null); if (!im?.width) { this.kem.xoa(t.k); return null; } return { k: t.k, ten: t.name, rong: im.width, cao: im.height }; }
  /** Tên tệp có thể đi ra ngoài khi chuyển tiếp hay đính kèm thư, nên chỉ mang tên thật của người đó, không mang tên gợi nhớ */
  ten(id) { const [acc, loai, so] = id.split(':'), { kho } = this, t = loai === 'g' ? (acc[0] === 'w' ? '' : kho.conv(`${acc}:1:${so}`)?.name) : kho.ng.tenThat(acc, so); return `${loai === 'q' ? 'Mã QR kết bạn' : loai === 'b' ? 'Ảnh bìa' : 'Ảnh đại diện'} ${String((loai === 'q' && kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who) || t || '').replace(/\s+/g, ' ').trim().slice(0, 80)}`.trim(); }
}
