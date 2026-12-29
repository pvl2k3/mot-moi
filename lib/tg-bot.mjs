// Bot, @tên và link t.me trong Telegram: tìm đúng tài khoản, chat với bot, bấm nút, bàn phím, vào nhóm.
// Mọi việc ở đây chỉ chạy khi người dùng bấm. App không tự bấm Start, không tự vào nhóm, không tự nhắn cho bot nào.
import { HET } from './zalo.mjs';
import { NickTele, docTg, laKenh, loiTg, soCua, tenNguoi } from './tg.mjs';

const NGU = ms => new Promise(r => setTimeout(r, ms).unref?.()), LOI = m => { throw new Error(m); }, GIO = 36e5;
export const LATEN = /^[a-z]\w{3,31}$/i;
/** Tên @ đang dùng. Tài khoản có nhiều tên thì lấy tên đang bật đầu tiên. */
export const unCua = e => String(e?.username || e?.usernames?.find(u => u.active)?.username || '');
const soLon = async s => (await import('teleproto')).helpers.returnBigInt(String(s));
const nutPhim = b => [b.className === 'KeyboardButton' ? 't' : b.className === 'KeyboardButtonRequestPhone' ? 'sdt' : 'khac', String(b.text || '').slice(0, 200)];
const LOIBOT = { DATA_INVALID: 'Nút này đã cũ, bot không nhận nữa. Gõ /start để lấy bảng nút mới.', MESSAGE_ID_INVALID: 'Tin này không còn trên Telegram.', BOT_INVALID: 'Bot này không còn dùng được.', USER_IS_BLOCKED: 'Bot này đã chặn bạn.', INPUT_USER_DEACTIVATED: 'Bot này đã bị xoá.', START_PARAM_INVALID: 'Link mở bot này không đúng.', CHANNELS_TOO_MUCH: 'Tài khoản Telegram này đã ở quá nhiều nhóm, rời bớt rồi vào lại.', USERS_TOO_MUCH: 'Nhóm này đã đủ người.', CHANNEL_PRIVATE: 'Nhóm này đã chuyển thành riêng tư.' };

export class NickBot extends NickTele {
  /* ---- bot nào đang biết ---- */
  kb(conv) { return `kb:${conv}`; }
  ghiBot(conv, o) { const k = `bot:${conv}`, c = this.kho.get(k), n = { ...c, ...o }; if (JSON.stringify(c) !== JSON.stringify(n)) { this.kho.set(k, n); return true; } return false; }
  napNguoi(u) { super.napNguoi(u); if (u?.className === 'User' && !u.min && this.uid && String(u.id) === this.uid && (this.kho.get(`${this.acc}.un`) || '') !== unCua(u)) this.kho.set(`${this.acc}.un`, unCua(u)); /* tên @ của chính mình, để lọc ra tin có nhắc mình */ if (u?.className === 'User' && u.bot && !u.min) this.ghiBot(`${this.acc}:0:${u.id}`, { un: unCua(u) }); }
  /** Phần màn hình cần về một bot, trả ngay thứ đang nhớ */
  ttBot(conv) { const b = this.kho.get(`bot:${conv}`); return b ? { un: b.un, mota: b.mota, lenh: b.lenh, app: b.app, chan: b.chan } : undefined; }
  /** Bàn phím bot đưa ra ở cuộc trò chuyện này */
  phim(conv) { return this.kho.get(this.kb(conv)) || undefined; }
  /** Phần thêm của một cuộc trò chuyện Telegram khi mở ra */
  ttChat(conv) { const b = this.ttBot(conv); if (b) this.napBot(conv).catch(() => {}); return { bot: b, kb: this.phim(conv), tgu: unCua(this.me) || undefined }; }
  /** Giới thiệu, danh sách lệnh, đang chặn hay không: hỏi lại sau 6 giờ. Có gì mới thì báo màn hình vẽ lại. */
  async napBot(conv, ep = false) {
    const b = this.kho.get(`bot:${conv}`); if (!b || !this.san || (!ep && b.luc > Date.now() - 6 * GIO) || (this.dangBot ??= new Set()).has(conv)) return; this.dangBot.add(conv);
    try {
      const e = await this.ai(this.kho.conv(conv)?.zid || conv.split(':')[2]), { fullUser: f } = await this.goi(() => this.api.invoke(new this.T.users.GetFullUser({ id: e })), 20_000), i = f.botInfo, m = i?.menuButton, cu = JSON.stringify(this.ttBot(conv));
      this.ghiBot(conv, { luc: Date.now(), mota: String(i?.description || '').slice(0, 1000) || undefined, gt: String(f.about || '').slice(0, 500) || undefined, lenh: this.lenhTu(i?.commands), app: m?.className === 'BotMenuButton' ? String(m.text || 'Mở').slice(0, 60) : undefined, chan: f.blocked ? 1 : undefined });
      if (JSON.stringify(this.ttBot(conv)) !== cu) this.day('bot', { conv });
    } catch (e) { this.log(`[${this.acc}] thông tin bot: ${e.errorMessage || e.message}`); } finally { this.dangBot.delete(conv); }
  }
  lenhTu(l) { const o = (l || []).slice(0, 100).map(c => [String(c.command || '').slice(0, 40), String(c.description || '').slice(0, 200)]).filter(c => c[0]); return o.length ? o : undefined; }

  /* ---- tìm theo tên ---- */
  /** Sau khi mở lại app, thư viện quên mã truy cập của những ai chưa từng nhắn: tìm lại bằng @tên đã nhớ rồi mới lục danh sách */
  async ai(zid) {
    zid = String(zid); if (/^\d+$/.test(zid) && this.api) { const n = await soLon(zid); try { return await this.api.getInputEntity(n); } catch { const un = this.kho.get(`bot:${this.acc}:0:${zid}`)?.un || this.kho.get(`un:${this.acc}:${zid}`); if (un) try { const e = await this.timTen(un, true); if (String(e.id) === zid) return await this.api.getInputEntity(n); } catch { /* đã đổi tên, thử cách cũ */ } } }
    return super.ai(zid);
  }
  /** @tên → tài khoản, nhóm hoặc kênh thật trên Telegram. Nhớ 10 phút vì Telegram giới hạn số lần hỏi. */
  async timTen(ten, moi = false) {
    ten = String(ten || '').replace(/^@/, ''); if (!LATEN.test(ten)) LOI('Tên này không đúng dạng của Telegram.'); const c = this.noi(), k = ten.toLowerCase(), M = this.nhoTen ??= new Map(), co = M.get(k); if (!moi && co?.luc > Date.now() - 6e5) return co.e;
    const x = await this.lam(() => c.invoke(new this.T.contacts.ResolveUsername({ username: ten })), { USERNAME_NOT_OCCUPIED: `Telegram không có tài khoản nào tên @${ten}. Có thể họ đã đổi tên hoặc xoá tài khoản.`, USERNAME_INVALID: `@${ten} không phải tên trên Telegram.` });
    const z = soCua(x.peer), e = z.startsWith('-') ? x.chats.find(c => [`-${c.id}`, `-100${c.id}`].includes(z)) : x.users.find(u => String(u.id) === z); if (!e) LOI(`Telegram không cho xem @${ten}.`);
    if (e.className === 'User') { this.napNguoi(e); const un = unCua(e), ku = `un:${this.acc}:${e.id}`; if (!e.bot && un && this.kho.get(ku) !== un) this.kho.set(ku, un); } if (M.size > 500) M.clear(); M.set(k, { e, luc: Date.now() }); return e;
  }
  /** Mã trong kho của một tin, để nhảy tới đúng tin mà link chỉ */
  dongTin(zid, so) { return (so > 0 && this.kho.q('SELECT r FROM msg WHERE id=?').get(this.ma(zid, so))?.r) || undefined; }
  /** Bấm @tên hay link t.me. Trả về việc màn hình cần làm: mở chat với bot, xem một người, mở nhóm, hoặc phải mở bằng Telegram. */
  async moTen(ten, { tin = 0 } = {}) {
    const e = await this.timTen(ten), { kho, acc } = this, un = unCua(e) || String(ten).replace(/^@/, '');
    if (e.className === 'User') { const uid = String(e.id); if (!e.bot) return { k: 'nguoi', uid, un, ten: kho.tenOf(acc, uid) || tenNguoi(e) }; if (this.boQua(e, uid)) return { k: 'ngoai', un, ten: tenNguoi(e), ly: 'Bot này giữ mã khoá nên app không đưa vào, chỉ mở bằng Telegram.' }; this.bo.delete(uid); const conv = this.napHoi(e, uid); await Promise.race([this.napBot(conv), NGU(2500)]); return { k: 'bot', conv, un }; }
    const zid = e.className === 'Channel' ? `-100${e.id}` : `-${e.id}`, kenh = laKenh(e), id = `${acc}:1:${zid}`, o = { ten: tenNguoi(e), un, n: Number(e.participantsCount) || undefined };
    if (!e.left && !this.boQua(e, zid)) { this.bo.delete(zid); const conv = kho.conv(id) ? id : this.napHoi(e, zid); return { k: 'nhom', conv, tin: this.dongTin(zid, tin), ...o }; }
    if (!e.left) return { k: 'ngoai', ...o, ly: `${kenh ? 'Kênh' : 'Nhóm'} này không đưa vào app.` };
    try { const { fullChat: f } = await HET(this.api.invoke(new this.T.channels.GetFullChannel({ channel: await this.ai(zid) })), 8000, 'TIMEOUT'); o.n = Number(f.participantsCount) || o.n; o.mota = String(f.about || '').slice(0, 600) || undefined; } catch { /* chỉ thiếu phần giới thiệu */ }
    return { k: kenh ? 'kenh' : 'nhom', duyet: e.joinRequest ? 1 : undefined, ...o };
  }
  /** Link dạng t.me/c/<nhóm>/<tin>: chỉ mở được nhóm mình đang ở */
  moNhom(zid, tin = 0) { const conv = `${this.acc}:1:${zid}`, c = /^-100\d+$/.test(zid) && this.kho.conv(conv); return c ? { k: 'nhom', conv, ten: c.name, tin: this.dongTin(zid, tin) } : { k: 'ngoai', ten: 'Nhóm hoặc kênh riêng tư', ly: 'Tài khoản đang nối chưa ở trong nhóm hay kênh này.' }; }
  /** Nút mà app không bấm thay được thì cần đường mở đúng tin đó, hoặc đúng bot đó, trong Telegram */
  buGoc(tin) { return tin.map(m => { if (!m.x.mk) return m; const c = this.kho.q('SELECT m.conv,g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.r=?').get(m.r), zid = c?.conv.split(':')[2] || '', un = this.kho.get(`bot:${c?.conv}`)?.un; return { ...m, lt: zid.startsWith('-100') ? `https://t.me/c/${zid.slice(4)}/${c.cli}` : un ? `https://t.me/${un}` : undefined }; }); }
  /** Người dùng bấm Vào nhóm */
  async vaoNhom(ten) {
    const e = await this.timTen(ten), T = this.T; if (e.className !== 'Channel') LOI('Đây không phải nhóm hay kênh.'); const zid = `-100${e.id}`; let x;
    try { x = await HET(this.api.invoke(new T.channels.JoinChannel({ channel: await this.ai(zid) })), 30_000, 'Telegram không trả lời.'); } catch (err) { if (/INVITE_REQUEST_SENT/.test(err.errorMessage || err.message)) return { doi: true }; LOI(loiTg(err, LOIBOT)); }
    if (/WebView/.test(x?.className || '')) return { ngoai: true }; this.nhoTen.delete(String(ten).replace(/^@/, '').toLowerCase()); this.bo.delete(zid); const n = x?.chats?.find(c => String(c.id) === String(e.id)) || Object.assign(e, { left: false }); return { conv: this.napHoi(n, zid) };
  }

  /* ---- nói chuyện với bot ---- */
  botCua(conv) { const c = this.kho.conv(conv); if (!c || c.type !== 0 || !this.kho.get(`bot:${conv}`)) LOI('Đây không phải cuộc trò chuyện với bot.'); return c; }
  /** Tin nằm trong câu trả lời của Telegram: thư viện không tự báo nên phải tự nhận */
  async nhanTra(x, conv, zid) {
    const L = (x?.updates || []).filter(u => /^UpdateNew(Channel)?Message$/.test(u.className)).map(u => u.message); for (const m of L) await this.nghe('tin', m); if (!L.length) { const max = this.kho.get(`cu:${conv}`)?.max || 0; await this.napMoi({ id: conv, zid, top: 0 }, max).catch(() => {}); this.kho.tinhLai1(conv); this.kho.emit('nap'); }
  }
  /** Bấm Bắt đầu. start: mã trong link t.me/bot?start=… */
  async batDau(conv, start = '') {
    const c = this.botCua(conv), T = this.T; this.noi(); if (start && !/^[\w-]{1,64}$/.test(start)) LOI('Link mở bot này không đúng.'); const e = await this.ai(c.zid).catch(x => LOI(loiTg(x)));
    if (this.kho.get(`bot:${conv}`).chan) { await this.lam(() => this.api.invoke(new T.contacts.Unblock({ id: e })), LOIBOT); this.ghiBot(conv, { chan: undefined }); }
    if (!start) await this.gui(conv, { text: '/start', nguyen: true }); else await this.nhanTra(await this.lam(async () => this.api.invoke(new T.messages.StartBot({ bot: e, peer: e, randomId: await soLon(`${Date.now()}${Math.floor(Math.random() * 1e5)}`), startParam: start })), LOIBOT), conv, c.zid);
    this.day('bot', { conv });
  }
  /** Bấm nút dưới tin của bot. v là giá trị nút lúc người dùng nhìn thấy: bot vừa đổi nút thì thôi, không bấm nhầm sang nút khác. */
  async bam(r, i, j, v) {
    const m = this.goc(r), b = JSON.parse(m.x).mk?.[i]?.[j]; if (!b || b[0] !== 'cb' || b[2] !== v) LOI('Bot vừa đổi các nút của tin này, xem lại rồi bấm.'); const peer = await this.ai(m.c1.zid).catch(x => LOI(loiTg(x)));
    try { const a = await HET(this.api.invoke(new this.T.messages.GetBotCallbackAnswer({ peer, msgId: m.msgId, data: Buffer.from(v, 'base64') })), 30_000, 'BOT_RESPONSE_TIMEOUT'); return { chu: String(a?.message || '').slice(0, 1000), bang: !!a?.alert, mo: /^(https?|tg):/i.test(a?.url || '') ? a.url : undefined }; } catch (e) { if (/BOT_RESPONSE_TIMEOUT/.test(e.errorMessage || e.message)) return { chu: '', cham: true }; LOI(loiTg(e, LOIBOT)); }
  }
  /** Gửi số điện thoại của chính mình cho bot, sau khi người dùng đã đồng ý */
  async guiSo(conv) {
    const c = this.botCua(conv), T = this.T, u = this.me; if (!u?.phone) LOI('Telegram không cho app biết số điện thoại của tài khoản này.'); const x = await this.lam(async () => this.api.invoke(new T.messages.SendMedia({ peer: await this.ai(c.zid), media: new T.InputMediaContact({ phoneNumber: String(u.phone), firstName: String(u.firstName || ''), lastName: String(u.lastName || ''), vcard: '' }), message: '', randomId: await soLon(`${Date.now()}${Math.floor(Math.random() * 1e5)}`) })), LOIBOT); await this.nhanTra(x, conv, c.zid);
  }

  /* ---- tin đến ---- */
  nhan(m, conv, live) {
    const r = super.nhan(m, conv, live), k = m.replyMarkup; if (!k || m.out || !/^ReplyKeyboard/.test(k.className) || (k.selective && conv.split(':')[1] === '1' && !m.mentioned)) return r;
    const co = this.kho.get(this.kb(conv)); if (co?.id > m.id) return r; const id = m.id, dong = r || this.kho.q('SELECT r FROM msg WHERE id=?').get(this.ma(conv.split(':')[2], m.id))?.r;
    if (k.className === 'ReplyKeyboardHide') this.kho.bo(this.kb(conv)); else if (k.className === 'ReplyKeyboardForceReply') this.kho.set(this.kb(conv), { id, r: dong, ep: 1, goi: k.placeholder || undefined }); else this.kho.set(this.kb(conv), { id, r: dong, h: k.rows.slice(0, 40).map(h => h.buttons.slice(0, 12).map(nutPhim)), mot: k.singleUse ? 1 : undefined, goi: k.placeholder || undefined }); return r;
  }
  async raw(u) {
    const uid = u.botId !== undefined ? String(u.botId) : u.className === 'UpdatePeerBlocked' ? soCua(u.peerId) : '', conv = `${this.acc}:0:${uid}`;
    if (uid && this.kho.get(`bot:${conv}`)) { const doi = u.className === 'UpdateBotCommands' ? soCua(u.peer) === uid && { lenh: this.lenhTu(u.commands) } : u.className === 'UpdateBotMenuButton' ? { app: u.button?.className === 'BotMenuButton' ? String(u.button.text || 'Mở').slice(0, 60) : undefined } : u.className === 'UpdatePeerBlocked' ? { chan: u.blocked ? 1 : undefined } : null; if (doi && this.ghiBot(conv, doi)) this.day('bot', { conv }); }
    return super.raw(u);
  }
  /** Tin đã có trong app từ trước: đọc lại 100 tin cuối mỗi cuộc một lần để có nút bấm, lệnh, link giấu dưới chữ */
  async vaNut() {
    const { kho, acc } = this, k = `${acc}.vanut`; if (kho.get(k) || !this.api) return; let n = 0, hut = 0; const L = kho.q('SELECT id,zid FROM conv WHERE acc=? AND last_ts>0 ORDER BY last_ts DESC').all(acc);
    for (const c of L) try {
      if (this.tat || !this.api) return; const e = await this.ai(c.zid), ms = await this.goi(() => this.api.getMessages(e, { limit: 100 }));
      kho.tx(() => { for (const t of ms || []) { const d = t && docTg(t); if (!d) continue; const m = kho.q('SELECT r,text,x FROM msg WHERE id=?').get(this.ma(c.zid, t.id)); if (!m || m.text !== d.text) continue; const x = JSON.parse(m.x), y = { ...x }; for (const f of ['tag', 'lk', 'mk', 'st', 'pid']) if (d.x[f] !== undefined) y[f] = d.x[f]; if (JSON.stringify(x) !== JSON.stringify(y)) { kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify(y), m.r); n++; } } }); await NGU(this.nghi ?? 400);
    } catch (e) { if (/AUTH_KEY|SESSION_/.test(e.errorMessage || e.message)) throw e; hut++; this.log(`[${acc}] đọc lại nút của bot: ${e.errorMessage || e.message}`); }
    if (n) this.log(`[${acc}] thêm nút, lệnh, link cho ${n} tin cũ`); if (hut < L.length || !L.length) kho.set(k, 1);
  }

  /* ---- người ---- */
  async xemNguoi(uid) {
    const { kho, acc } = this, o = await super.xemNguoi(uid), conv = `${acc}:0:${uid}`; if (!o.bot) { const k = `un:${acc}:${uid}`; if (o.tenDung && kho.get(k) !== o.tenDung) kho.set(k, o.tenDung); return o; }
    if (!kho.get(`bot:${conv}`)) this.ghiBot(conv, { un: o.tenDung }); await this.napBot(conv, true); const b = kho.get(`bot:${conv}`); return { ...o, chu: b.gt || b.mota || '', truy: 0, sdt: '', ngoai: this.boQua({ className: 'User' }, uid) || undefined };
  }
  /** Nhắn riêng từ bảng thông tin: bot thì mở khung chat có nút Bắt đầu */
  async moRieng(uid) { if (!/^\d+$/.test(uid)) LOI('Không mở được'); if (this.boQua({ className: 'User' }, uid)) LOI('Bot này chỉ mở bằng Telegram.'); if (this.kho.get(`bot:${this.acc}:0:${uid}`)) this.bo.delete(uid); return super.moRieng(uid); }
}
