// Báo tin nhắn mới ra máy cả khi đã đóng app, cho iPhone và trình duyệt. Chỉ máy nào tự bật mới nhận (kv day.tin = { địa chỉ đẩy: { xem, tieng } }).
// Cùng luật với thông báo lúc app đang mở: bỏ tin của mình, cuộc đã tắt thông báo thì chỉ báo khi nhắc tên. App Android có đường riêng (lib/bong.mjs), không đi qua đây.
import { createHash } from 'node:crypto';
import { tinDangBao } from './bong.mjs';

export class DayTin {
  /** tin(rs): các tin được phép báo. doi: đợi chừng này rồi mới báo, cuộc nào đang mở trên máy khác thì kịp thành đã đọc. cach: cùng một cuộc thì cách nhau ít nhất chừng này. */
  constructor({ kho, day, tin, log = () => {}, doi = 2500, cach = 10_000 }) { Object.assign(this, { kho, day, tin, log, doi, cach }); this.cho = new Map(); this.luc = new Map(); }
  ds() { return this.kho.get('day.tin') || {}; }
  /** Đặt cho một máy. o = null là thôi báo. */
  dat(ep, o) { const m = this.ds(); if (o) m[ep] = { xem: o.xem !== false, tieng: o.tieng !== false }; else delete m[ep]; const con = new Set(this.kho.q('SELECT ep FROM day').all().map(x => x.ep)); for (const k of Object.keys(m)) if (!con.has(k)) delete m[k]; this.kho.set('day.tin', Object.keys(m).length ? m : null); return { ok: true }; }
  co() { return Object.keys(this.ds()).length > 0; }
  moi(rs) { if (this.co()) for (const m of this.tin(rs)) this.hen(m); }
  /** Nguồn vừa lấy bù những tin lỡ lúc mất kết nối (không đi qua đường tin mới): cuộc nào còn chưa đọc thì báo một lần, cùng luật chọn tin với bong bóng */
  bu(conv, tu) { if (!this.co()) return; const m = this.kho.q('SELECT unread FROM conv WHERE id=?').get(conv)?.unread && tinDangBao(this.kho, conv, Math.max(tu || 0, Date.now() - 864e5), r => this.tin([r])[0]); if (m) this.hen(m); }
  hen(m) {
    const cu = this.cho.get(m.conv); if (cu) { if (cu.m.goi !== cu.m.ts || m.goi === m.ts) cu.m = m; cu.n++; return; } // tin nhắc tên thì không để tin thường chen mất
    const x = { m, n: 1, hen: setTimeout(() => { this.cho.delete(m.conv); this.gui(x.m).catch(e => this.log(`[đẩy tin] ${e.message}`)); }, Math.max(this.doi, (this.luc.get(m.conv) || 0) + this.cach - Date.now())) }; x.hen.unref?.(); this.cho.set(m.conv, x);
  }
  async gui(m) {
    if (!this.kho.db.isOpen) return; const c = this.kho.q('SELECT unread,kin FROM conv WHERE id=?').get(m.conv); if (!c?.unread) return; this.luc.delete(m.conv); this.luc.set(m.conv, Date.now()); if (this.luc.size > 500) this.luc.delete(this.luc.keys().next().value);
    const M = this.ds(), kin = c.kin || m.kin, k = `t${createHash('sha1').update(m.conv).digest('hex').slice(0, 16)}`, goi = m.goi === m.ts; // thẻ thông báo nằm lại trên máy nên không để lộ mã cuộc trò chuyện
    const ve = o => (kin ? { t: 'Trò chuyện đã ẩn', b: 'Có tin mới', u: 'hopthu', k: 'tinan' } : { t: o.xem ? (goi ? `${m.name}: có nhắc tên bạn` : m.name) : m.type === 2 ? m.who || 'Thư mới' : m.name /* thư thì tên cuộc là tiêu đề thư, có khi là mã đăng nhập */, b: o.xem ? `${m.type === 1 && m.who && m.who !== m.name ? `${m.who}: ` : ''}${m.chu}${c.unread > 1 ? `\n${Math.min(c.unread, 999)} tin chưa đọc` : ''}` : 'Có tin nhắn mới', u: `tin-${m.conv}`, k });
    return this.day.gui({ t: m.name }, { song: 86400, loc: ep => M[ep], rieng: d => ({ ...ve(M[d.ep]), ...(M[d.ep].tieng ? {} : { im: 1 }) }) });
  }
  /** Việc khác đáng báo lúc đã đóng app, như có người mời kết bạn. an: câu thay cho máy không cho hiện nội dung. */
  khac(o, an) { if (!this.co()) return; const M = this.ds(); return this.day.gui({ t: o.t }, { song: 86400, loc: ep => M[ep], rieng: d => ({ ...o, ...(M[d.ep].xem ? {} : { t: an, b: '' }), ...(M[d.ep].tieng ? {} : { im: 1 }) }) }).catch(e => this.log(`[đẩy tin] ${e.message}`)); }
  tat() { for (const x of this.cho.values()) clearTimeout(x.hen); this.cho.clear(); }
}
