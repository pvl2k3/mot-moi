// Bong bóng chat trên điện thoại Android (app cài từ bản 1.0.3). App đóng rồi vẫn giữ đường nghe chạy nền, máy chủ báo tin mới qua đó để điện thoại nổi ảnh người nhắn lên màn hình.
// Chỉ báo cho máy có bật (nghe?nen=1&bong=...), theo đúng luật của thông báo tin mới. Trò chuyện ẩn, thư và kênh Telegram thì không bao giờ có bong bóng.
// Trò chuyện đang nổi bong bóng mà bị ẩn hay bị xoá thì điện thoại phải bỏ hẳn ảnh và tên của nó, khác với cuộc đã đọc là chỉ xoá số.
const NHIEU = 5, NHO = 150, NHO_GUI = 300, NGAY = 864e5;
/** Tin nào thì không bao giờ thành bong bóng: tin mình gửi, tin đã thu hồi, dòng thông báo của ứng dụng (xem laBao trong norm.mjs) */
const TIN = "self=0 AND kind<>'undo' AND NOT (kind IN ('other','note') AND COALESCE(json_extract(x,'$.ht'),0)<>0 AND COALESCE(json_extract(x,'$.the'),0)=0)";

/** Tin đáng báo nhất của một cuộc từ lúc tu: tin nhắc tên mình trước, rồi tới tin mới nhất. Không chỉ nhìn dòng cuối, vì dòng cuối có thể là thông báo của ứng dụng hay tin chen sau câu nhắc tên. hop(r): trả tin nếu được phép báo. */
export const tinDangBao = (kho, conv, tu, hop) => {
  const goi = kho.q('SELECT goi FROM conv WHERE id=?').get(conv)?.goi, L = [...(goi > tu ? kho.q(`SELECT r FROM msg WHERE conv=? AND ts=? AND ${TIN}`).all(conv, goi) : []), ...kho.q(`SELECT r FROM msg WHERE conv=? AND ts>? AND ${TIN} ORDER BY ts DESC,r DESC LIMIT 20`).all(conv, tu)];
  for (const { r } of L) { const m = hop(r); if (m) return m; } return null;
};

export class Bong {
  /** tin(rs): các tin được phép báo trong những tin này. bao(t, d): gửi cho những máy có bật. doi: đợi chừng này mới báo, cuộc nào đang mở trên máy khác thì kịp thành đã đọc nên điện thoại khỏi nổi lên rồi tắt ngay. */
  constructor({ kho, tin, bao, co, doi = 1200 }) { Object.assign(this, { kho, tin, bao, co, doi }); this.cho = new Map(); this.da = new Set(); this.gan = new Set(); }
  duoc(m) { return !m.kin && m.type !== 2 && !this.kho.get(`kenh:${m.conv}`); }
  /** da: đã báo mà chưa đọc. gan: mọi cuộc điện thoại có thể đang giữ bong bóng, kể cả đã đọc rồi. */
  nho(c, xem = false) { for (const [t, n] of [...(xem ? [] : [[this.da, NHO]]), [this.gan, NHO_GUI]]) { t.delete(c); t.add(c); if (t.size > n) t.delete(t.values().next().value); } }
  /** Cuộc đã ẩn, hay đã xoá. Xoá trong app thì dòng của nó vẫn còn, chỉ không còn tin nào nên giờ tin cuối về 0. */
  mat(c) { const x = this.kho.q('SELECT kin,last_ts FROM conv WHERE id=?').get(c); return !x || !!x.kin || !x.last_ts; }
  /** Một bong bóng. nhom: để máy chỉ nhận chat riêng thì bỏ qua. goi: có nhắc tên mình. */
  ve(m) {
    const [acc, , zid] = m.conv.split(':'), nhom = m.type === 1, c = this.kho.q('SELECT unread,kin FROM conv WHERE id=?').get(m.conv); if (!c?.unread || c.kin) return null;
    return { conv: m.conv, ten: m.name, ai: nhom && m.who !== m.name ? m.who : '', chu: m.chu, anh: this.kho.anh(acc, nhom ? 'g' : 'u', zid) || '', n: Math.min(999, c.unread), ts: m.ts, goi: m.goi === m.ts, nhom };
  }
  /** Chủ máy tự mở bong bóng cho một cuộc, không đợi có tin mới (app từ bản 1.0.4). Trả null khi cuộc đó không được phép có bong bóng: trò chuyện ẩn, thư, kênh, cuộc chưa có tin nào. */
  tuMo(id) {
    const c = this.kho.q('SELECT id,acc,zid,type,name,unread,kin,last_ts FROM conv WHERE id=?').get(String(id || '')); if (!c || !c.last_ts || !this.duoc({ conv: c.id, type: c.type, kin: c.kin })) return null; const nhom = c.type === 1;
    this.nho(c.id, !c.unread); return { conv: c.id, ten: c.name, ai: '', chu: '', anh: this.kho.anh(c.acc, nhom ? 'g' : 'u', c.zid) || '', n: Math.min(999, c.unread), ts: c.last_ts, goi: false, nhom };
  }
  /** Vừa có tin mới. Một cuộc nhắn liền mấy tin thì báo một lần, theo tin cuối, nhưng tin có nhắc tên mình thì không để tin thường chen mất. */
  moi(rs) {
    if (this.co()) for (const m of this.tin(rs)) if (this.duoc(m)) this.hen(m);
  }
  hen(m) { const cu = this.cho.get(m.conv); if (cu) { if (cu.m.goi !== cu.m.ts || m.goi === m.ts) cu.m = m; return; } const x = { m, hen: setTimeout(() => { this.cho.delete(m.conv); this.gui(x.m); }, this.doi) }; this.cho.set(m.conv, x); }
  gui(m) { const d = this.ve(m); if (!d) return; this.nho(m.conv); this.bao('bong', d); }
  /** Cuộc nào đã nổi bong bóng mà giờ đã đọc, đọc ở bất cứ máy nào, thì bảo điện thoại cất số đỏ đi. Cuộc vừa bị ẩn hay bị xoá thì bảo bỏ hẳn. */
  soat() {
    if (!this.gan.size) return; const bo = [...this.gan].filter(c => this.mat(c)); for (const c of bo) { this.gan.delete(c); this.da.delete(c); }
    const ds = [...this.da].filter(c => !this.kho.q('SELECT unread FROM conv WHERE id=?').get(c)?.unread); for (const c of ds) this.da.delete(c); if (ds.length || bo.length) this.bao('bongdoc', { ds, ...(bo.length ? { bo } : {}) });
  }
  moiNhat(conv, tu, rieng) { return tinDangBao(this.kho, conv, tu, r => { const [m] = this.tin([r]); return m && this.duoc(m) && !(rieng && m.type === 1 && m.goi !== m.ts) ? m : null; }); }
  /** Nguồn vừa lấy bù tin đã lỡ lúc mất kết nối (những tin đó không đi qua đường tin mới): cuộc nào còn chưa đọc thì cũng nổi */
  bu(conv, tu) { if (!this.co()) return; const m = this.moiNhat(conv, Math.max(tu || 0, Date.now() - NGAY)); if (m) this.hen(m); }
  /** Máy vừa nối lại hỏi: từ lúc tu tới giờ có cuộc nào mới chưa đọc, và trong những cuộc đang giữ (co) cuộc nào đã đọc rồi (doc), cuộc nào phải bỏ hẳn (bo). tu bỏ trống là lần đầu, chỉ lấy mốc giờ.
   *  khoa: máy đang khoá và không cho hiện nội dung. Chỉ trả lời về những cuộc máy đó đã có sẵn, và nó không được dời mốc giờ. con: còn tin nào chưa đọc không, để máy biết có phải cất câu "Có tin mới" đi không.
   *  chi, tru (app từ 1.0.5): máy chỉ cho nổi những cuộc này, hay không cho nổi những cuộc này. Các cuộc không được nổi vẫn trả về vì máy có thể bật cả thông báo, nhưng đếm riêng để không chiếm chỗ của cuộc được nổi. */
  hoi({ tu = 0, rieng = false, co = [], khoa = false, chi = null, tru = [] }) {
    const t = Date.now(), ds = [], doc = [], bo = [], moi = tu > 0 ? this.kho.q('SELECT id FROM conv WHERE last_ts>? AND unread>0 AND kin=0 AND type<2 ORDER BY last_ts DESC LIMIT 60').all(tu) : []; let noi = 0, im = 0; if (!khoa) for (const c of moi) {
      const duoc = chi ? chi.includes(c.id) : !tru.includes(c.id); if (!duoc && im >= NHIEU) continue; const m = this.moiNhat(c.id, tu, rieng), d = m && this.ve(m); if (d) { ds.push(d); this.nho(d.conv); if (duoc) noi++; else im++; } if (noi >= NHIEU) break;
    }
    for (const c of co.slice(0, 120)) { if (this.mat(c)) bo.push(c); else if (this.kho.q('SELECT unread FROM conv WHERE id=?').get(c).unread) this.nho(c); else { doc.push(c); this.nho(c, true); } } return { t, ds, doc, bo, ...(khoa ? { khoa, ...(tu > 0 ? { con: moi.some(c => this.moiNhat(c.id, tu, rieng)) } : {}) } : {}) };
  }
  tat() { for (const x of this.cho.values()) clearTimeout(x.hen); this.cho.clear(); }
}
