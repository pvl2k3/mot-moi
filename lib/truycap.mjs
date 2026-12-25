// Người bên kia đang hoạt động hay truy cập lúc nào, như Zalo và Telegram hiện. Chỉ hỏi cuộc đang mở và mấy cuộc đang thấy trên danh sách,
// hỏi thưa từng cuộc một, vì Zalo chặn nick hỏi dồn dập. Không nhớ xuống đĩa: mở lại app là hỏi lại.
const PHUT = 6e4;

export class TruyCap {
  /** gian: giãn cách giữa hai lần hỏi của một nick. nghi: bị Zalo chê hỏi nhiều thì nghỉ bao lâu. */
  constructor({ kho, nick, bao = () => {}, log = console.log, gian = 1800, nghi = 20 * PHUT }) { Object.assign(this, { kho, nick, bao, log, gian, nghi }); this.nho = new Map(); this.hang = new Map(); this.nghiToi = new Map(); this.banCu = new Map(); }
  /** Zalo chỉ cho xem của bạn bè, nên người lạ và tài khoản OA thì khỏi hỏi */
  duoc(c) {
    if (c?.type !== 0 || c.kin || c.acc[0] === 'w' /* WeChat không cho biết */ || !this.nick[c.acc]?.api || this.nick[c.acc].tt?.st !== 'ok' || c.zid === String(this.kho.get(`${c.acc}.uid`) || '') || this.kho.get(`${c.acc}.cloud`) === c.id) return false; if (c.acc[0] !== 'z') return true;
    let b = this.banCu.get(c.acc); if (!b?.s.size || b.luc < Date.now() - PHUT) this.banCu.set(c.acc, b = { luc: Date.now(), s: new Set((this.kho.get(`${c.acc}.ban`) || []).map(String)) }); return b.s.has(c.zid);
  }
  ra(conv) { const v = this.nho.get(conv); return v && !v.an && v.t ? v.t : 0; }
  /** Màn hình gọi đều trong lúc đang mở: mo là cuộc đang đọc, ds là các cuộc đang thấy trên danh sách. Trả ngay phần đã biết, phần mới hỏi thì báo sau. */
  can(mo, ds = []) {
    const nay = Date.now(), ra = {}; for (const [id, tuoi] of [[mo, 50_000], ...ds.slice(0, 20).map(x => [x, 4 * PHUT])]) {
      if (typeof id !== 'string' || id in ra) continue; const c = this.kho.conv(id); if (!this.duoc(c)) continue; ra[id] = this.ra(id); const v = this.nho.get(id); if (v && v.luc > nay - (v.an ? 30 * PHUT : tuoi)) continue;
      const h = this.hang.get(c.acc) || { l: [], chay: false }; this.hang.set(c.acc, h); const cu = h.l.findIndex(x => x.id === id); if (cu >= 0) h.l.splice(cu, 1); h.l[id === mo ? 'unshift' : 'push']({ id, zid: c.zid, luc: nay }); if (h.l.length > 24) h.l.length = 24; if (!h.chay) this.chay(c.acc, h);
    } return ra;
  }
  async chay(acc, h) {
    h.chay = true; try {
      for (let x; (x = h.l.shift()) && !this.dung;) {
        if (x.luc < Date.now() - PHUT) continue; if (this.nghiToi.get(acc) > Date.now()) { h.l.length = 0; return; } const n = this.nick[acc]; if (!n?.api) return;
        try { this.dat(x.id, await n.xemTruyCap(x.zid)); } catch (e) { if (/Vượt quá số request|FLOOD|too many/i.test(e.message)) { this.nghiToi.set(acc, Date.now() + this.nghi); this.log(`[${acc}] trạng thái hoạt động: bị chê hỏi nhiều, nghỉ ${Math.round(this.nghi / PHUT)} phút`); } else this.nho.set(x.id, { t: this.nho.get(x.id)?.t || 0, luc: Date.now() }); }
        if (h.l.length) await new Promise(r => setTimeout(r, this.gian));
      }
    } finally { h.chay = false; }
  }
  dat(id, { t, an }) { const cu = this.ra(id); this.nho.set(id, { t, an, luc: Date.now() }); if (this.nho.size > 2000) this.nho.delete(this.nho.keys().next().value); const moi = this.ra(id); if (moi !== cu) this.bao('truycap', { [id]: moi }); }
  /** Vừa nhắn hay đang gõ thì chắc chắn đang hoạt động. Người tắt trạng thái thì vẫn không hiện, đúng ý họ. */
  vua(id, luc = Date.now()) { const v = this.nho.get(id); if (!v || v.an || luc <= v.t || luc < Date.now() - 5 * PHUT) return; const bao = luc - v.t > 30_000; v.t = luc; if (bao) this.bao('truycap', { [id]: luc }); }
}
