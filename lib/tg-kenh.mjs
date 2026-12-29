// Kênh Telegram: chỉ quản trị viên đăng bài, người theo dõi đọc và thả cảm xúc. Khác nhóm ở chỗ không có danh sách người, cảm xúc và lượt xem chỉ là con số, và Telegram không báo hết các lần đổi nên mở kênh ra thì phải hỏi lại.
import { NickBot, unCua } from './tg-bot.mjs';
import { cxKenh, laKenh, loiTg } from './tg.mjs';
import { TEN_KENH, TEN_TEP } from './luu.mjs';

const GIO = 36e5, MOI = 30, LOI = m => { throw new Error(m); };
const chuQuyen = e => !!(e.creator || e.adminRights?.postMessages);

export class NickKenh extends NickBot {
  /** donCuoc(conv): bỏ bản chép của một cuộc ra khỏi app */
  constructor({ donCuoc = null, ...o }) { super(o); this.donCuoc = donCuoc; }
  /** Kho của app cũng là kênh. Máy chủ mới chưa biết số kênh kho, kênh vừa tạo thì chưa kịp ghi số: nhìn thêm tên và người lập. Kênh bot zalo-tg cất tệp lớn cũng vậy, chỉ máy đọc. */
  boQua(e, zid) { return super.boQua(e, zid) || (laKenh(e) && !!e.creator && (e.title === TEN_KENH || e.title === TEN_TEP || /^zalo-tg kho /.test(e.title))); }
  /** Kênh không lấy mà bản trước đã lỡ đưa vào thì bỏ bản chép ra khỏi app */
  lot(zid) { const conv = `${this.acc}:1:${zid}`; if (this.donCuoc && this.kho.get(`kenh:${conv}`) && this.kho.conv(conv)) setImmediate(() => this.donCuoc(conv).catch(e => this.log(`[${this.acc}] bỏ kênh kho: ${e.message}`))); }
  /** kenh:<cuộc trò chuyện> giữ tên @, số người theo dõi (n), giới thiệu (mota), tài khoản này có đăng bài được không (viet). Có khoá này nghĩa là kênh. */
  ghiKenh(conv, o) { const k = `kenh:${conv}`, c = this.kho.get(k), n = { ...c, ...o }; if (JSON.stringify(c) !== JSON.stringify(n)) { this.kho.set(k, n); return true; } return false; }
  napHoi(e, zid) {
    if (!laKenh(e)) return super.napHoi(e, zid); const { kho } = this, moi = !kho.conv(`${this.acc}:1:${zid}`), c = super.napHoi(e, zid); if (moi) kho.q('UPDATE conv SET ai=0 WHERE id=?').run(c); // bài đăng cho cả nghìn người đọc, không phải việc của mình: trợ lý không đọc, muốn thì bật trong Tuỳ chọn
    this.ghiKenh(c, { un: unCua(e), ...(e.min ? {} : { viet: chuQuyen(e) ? 1 : undefined }), ...(Number(e.participantsCount) ? { n: Number(e.participantsCount) } : {}) }); if (!e.left && kho.get(`roi:${c}`)) { kho.bo(`roi:${c}`); kho.q('UPDATE conv SET an=0 WHERE id=?').run(c); } return c;
  }
  /** Màn hình hỏi tới kênh nào thì tiện thể lấy lại kênh đó */
  ttChat(conv) { if (this.kho.get(`kenh:${conv}`)) this.xemKenh(conv).catch(e => this.log(`[${this.acc}] xem lại kênh: ${e.errorMessage || e.message}`)); return super.ttChat(conv); }
  /** Mở kênh ra thì lấy lại các bài gần nhất, tối đa một phút một lần: lượt xem, cảm xúc, số bình luận, bài vừa sửa, bài chưa kịp báo. Giới thiệu và số người theo dõi thì 6 giờ một lần. */
  async xemKenh(conv) {
    const { kho, T } = this, L = this.lucKenh ??= new Map(); if (!this.san || this.dangDS || L.get(conv) > Date.now() - (this.nhipKenh ?? 6e4)) return; L.set(conv, Date.now());
    const zid = kho.conv(conv).zid, e = await this.ai(zid), l = (await this.goi(() => this.api.getMessages(e, { limit: MOI }), 20_000)).filter(Boolean), id = `cu:${conv}`, t = kho.get(id) || {}; let doi = false;
    kho.tx(() => { for (const m of [...l].reverse()) if (kho.q('SELECT 1 FROM msg WHERE id=?').get(this.ma(zid, m.id)) ? this.sua(m, true) : m.id > (t.max || 0) && this.nhan(m, conv, false)) doi = true; if (l.length && l[0].id > (t.max || 0) && t.max) kho.set(id, { ...t, max: l[0].id }); }); if (doi) kho.tinhLai1(conv);
    if (!(kho.get(`kenh:${conv}`)?.luc > Date.now() - 6 * GIO)) { const { fullChat: f } = await this.goi(() => this.api.invoke(new T.channels.GetFullChannel({ channel: e })), 20_000); if (this.ghiKenh(conv, { luc: Date.now(), n: Number(f.participantsCount) || undefined, mota: String(f.about || '').slice(0, 1000) || undefined })) doi = true; }
    if (doi) { this.day('bot', { conv, het: 1 }); kho.emit('nap'); } const xem = !kho.get('gui', false) ? [] : l.filter(m => m.post && !(this.daDem ??= new Set()).has(`${conv}/${m.id}`)).map(m => m.id);
    if (xem.length) { for (const i of xem) this.daDem.add(`${conv}/${i}`); await this.goi(() => this.api.invoke(new T.messages.GetMessagesViews({ peer: e, id: xem, increment: true })), 20_000); } // đã xem thì tính một lượt xem, như app gốc. Đang tắt gửi thì không báo gì ra ngoài
  }
  /** Đổi vài con số của một bài mà không đụng tới chữ */
  ghiX(m, o) { const { kho } = this, x = JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(m.r).x || '{}'), n = JSON.stringify({ ...x, ...o }); if (n !== JSON.stringify(x)) { kho.q('UPDATE msg SET x=? WHERE r=?').run(n, m.r); return true; } return false; }
  async raw(u) {
    const so = u.className === 'UpdateMessageReactions' ? ['cx'] : u.className === 'UpdateChannelMessageViews' ? ['xem'] : null, z = so && (u.channelId !== undefined ? `-100${u.channelId}` : u.peer?.channelId !== undefined ? `-100${u.peer.channelId}` : ''), conv = `${this.acc}:1:${z}`; if (!z || !this.kho.get(`kenh:${conv}`)) return super.raw(u);
    const m = this.kho.q('SELECT r,conv,ts FROM msg WHERE id=?').get(this.ma(z, u.msgId ?? u.id)); if (!m) return; if (so[0] === 'xem') { this.ghiX(m, { xm: Number(u.views) || undefined }); return; } if (this.ghiX(m, { cxk: cxKenh(u.reactions) })) this.kho.emit('sua', m);
  }
  async camXuc(r, icon) {
    const m = this.goc(r); if (!this.kho.get(`kenh:${m.conv}`)) return super.camXuc(r, icon); await this.thaCx(m, icon);
    const e = await this.ai(m.c1.zid), [t] = await this.goi(() => this.api.getMessages(e, { ids: [m.msgId] })); if (t) { this.sua(t, true); this.kho.emit('sua', { conv: m.conv, r: m.r }); }
  }
  /** Kênh không cho xem danh sách người theo dõi */
  async napTV(conv) { if (!this.kho.get(`kenh:${conv}`)) return super.napTV(conv); }
  /** Địa chỉ của bài trên Telegram, để mở phần bình luận */
  buGoc(tin) {
    tin = super.buGoc(tin); if (!tin.some(m => m.x.bl !== undefined && !m.lt)) return tin;
    return tin.map(m => { if (m.x.bl === undefined || m.lt) return m; const c = this.kho.q('SELECT m.conv,g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.r=?').get(m.r), un = c && this.kho.get(`kenh:${c.conv}`)?.un; return c ? { ...m, lt: un ? `https://t.me/${un}/${c.cli}` : `https://t.me/c/${c.conv.split(':')[2].slice(4)}/${c.cli}` } : m; });
  }
  async boKenhNay(conv) { const c = this.kho.conv(conv); if (!c || !this.kho.get(`kenh:${conv}`)) LOI('Đây không phải kênh.'); await this.lam(async () => this.api.invoke(new this.T.channels.LeaveChannel({ channel: await this.ai(c.zid) }))).catch(e => LOI(loiTg(e))); this.bo.add(c.zid); this.kho.set(`roi:${conv}`, { ts: Date.now(), ly: 'boKenh' }); this.kho.q('UPDATE conv SET an=? WHERE id=?').run(Date.now(), conv); }
}
