// Phần còn lại cho đủ như Zalo trên máy tính: mục Khác, ẩn trò chuyện, xoá hội thoại, rời và giải tán nhóm, cài đặt nhóm, ghim tin, danh bạ, hồ sơ, quyền riêng tư.
// Người dùng bấm mới gọi. Riêng dongBoThem chỉ đọc, để danh sách trong app giống trên Zalo.
import { createHash } from 'node:crypto';
import { HET, JS } from './zalo.mjs';
import { NickZaloKin } from './zalo-kin.mjs';
import { themRieng } from './rieng.mjs';
import { choPhep } from './tep.mjs';
import { quanHeZ } from './zalo-nhom.mjs';
import { soZalo } from './so-dt.mjs';
import { chuSo, chuTen } from './ngan-hang.mjs';

const LOI = m => { throw new Error(m); }, md5 = s => createHash('md5').update(s).digest('hex'), ms = t => { t = Number(t) || 0; return t && t < 1e11 ? t * 1000 : t; };
const MA = { 161: 'Nhóm này không còn, có thể đã bị giải tán.', 166: 'Bạn không có quyền làm việc này trong nhóm.' };
const G = (p, giay = 30) => HET(Promise.resolve(p), giay * 1000, 'Zalo không trả lời, thử lại sau ít phút.').catch(e => { throw MA[e?.code] ? Object.assign(new Error(MA[e.code]), { code: e.code }) : e; });
/** Loại tin Zalo cho ghim, số là mã Zalo dùng trong bảng ghim */
const GHIM = { webchat: 1, 'chat.voice': 31, 'chat.photo': 32, 'chat.sticker': 36, 'chat.recommended': 38, 'chat.video.msg': 44, 'share.file': 46, 'chat.gif': 49 }, KINDG = { 31: 'voice', 32: 'photo', 36: 'sticker', 38: 'link', 44: 'video', 46: 'file', 49: 'photo' }, TENG = { 31: 'Tin thoại', 32: 'Ảnh', 36: 'Nhãn dán', 38: 'Link', 44: 'Video', 46: 'Tệp', 49: 'Ảnh động' };
/** Cài đặt nhóm. dao: trên Zalo là khoá, trên màn hình là cho phép, nên phải đảo lại. */
export const CAINHOM = [['blockName', 1], ['setTopicOnly', 1], ['lockCreatePost', 1], ['lockCreatePoll', 1], ['lockSendMsg', 1], ['addMemberOnly', 1], ['joinAppr', 0], ['signAdminMsg', 0], ['enableMsgHistory', 0], ['lockViewMember', 1]];
/** Quyền riêng tư: tên trong getSettings và các giá trị được phép */
export const QUYEN = { view_birthday: [0, 1, 2], show_online_status: [0, 1], display_seen_status: [0, 1], receive_message: [1, 2], accept_stranger_call: [2, 3, 4], add_friend_via_phone: [0, 1], add_friend_via_qr: [0, 1], add_friend_via_group: [0, 1], add_friend_via_contact: [0, 1], display_on_recommend_friend: [0, 1], archived_chat_status: [0, 1] };
/** Ngành nghề của tài khoản kinh doanh, số là mã của Zalo. 0 là "dịch vụ khác", Zalo không hiện. */
const NGANH = { 1: 'Bất động sản', 2: 'Công nghệ và thiết bị', 3: 'Du lịch và lưu trú', 4: 'Giáo dục và đào tạo', 5: 'Mua sắm và bán lẻ', 6: 'Mỹ phẩm và làm đẹp', 7: 'Nhà hàng và quán', 8: 'Ô tô và xe máy', 9: 'Thời trang và may mặc', 10: 'Thực phẩm và đồ uống', 11: 'Truyền thông và giải trí', 12: 'Truyền thông nội bộ', 13: 'Vận tải', 14: 'Viễn thông' };
/** Vài mục Zalo đọc bằng tên này mà ghi bằng tên khác */
const TEN_GHI = { archived_chat_status: 'archivedChatStatus' };

export class NickZaloHet extends NickZaloKin {
  async vao(api) {
    themRieng(api);
    api.listener.on('group_event', e => { try { this.suKienNhom(e); } catch (x) { this.log(`[${this.acc}] việc nhóm: ${x.message}`); } });
    await super.vao(api); await Promise.all([this.mayToi(), this.xinMuc()].map(p => p.catch(() => {}))); this.vaCuoc();
  }
  /** Cloud của tôi: nơi mình tự gửi cho mình trên Zalo */
  async mayToi() { const id = String(await this.api?.mmToi?.() || ''); if (!/^\d{5,}$/.test(id)) return; const c = this.kho.setConv({ acc: this.acc, zid: id, type: 0, name: 'Cloud của tôi' }); this.kho.setTen(this.acc, id, 'Cloud của tôi'); this.kho.set(`${this.acc}.cloud`, c); }
  suKienNhom(e) {
    const g = String(e?.threadId || ''), d = e?.data || {}, conv = `${this.acc}:1:${g}`; if (!/^\d+$/.test(g)) return; this.boGhimCu(conv);
    if (e.type === 'update_setting' && d.groupSetting && this.kho.conv(conv)) { const t = this.kho.get(`tv:${conv}`) || {}, kg = Number(d.groupSetting.lockSendMsg) ? 1 : undefined; if (t.kg !== kg) { this.kho.set(`tv:${conv}`, { ...t, kg }); this.kho.emit('nap'); } }
    if (e.type === 'join_request' && Number.isFinite(Number(d.totalPending)) && this.ghiCho(conv, Number(d.totalPending))) this.day('chovao', { conv });
    if (['leave', 'remove_member', 'block_member'].includes(e.type) && (d.updateMembers || []).some(m => String(m.id) === this.uid)) this.daRoi(conv, e.type === 'leave' ? 'roi' : 'bixoa');
  }
  /** Không còn trong nhóm: tin cũ vẫn xem được, ô soạn tin thì đóng */
  daRoi(conv, ly) { if (!this.kho.conv(conv) || this.kho.get(`roi:${conv}`)?.ly === 'giaitan') return; this.kho.set(`roi:${conv}`, { ts: Date.now(), ly }); this.kho.q('DELETE FROM tv WHERE conv=? AND uid=?').run(conv, this.uid); this.kho.emit('nap'); }
  async napMot(gs) { await super.napMot(gs); for (const g of gs) { const c = `${this.acc}:1:${g}`; if (this.kho.get(`roi:${c}`) && this.kho.q('SELECT 1 FROM tv WHERE conv=? AND uid=?').get(c, this.uid)) this.kho.q('DELETE FROM kv WHERE k=?').run(`roi:${c}`); } }
  cua(conv) { const c = this.kho.conv(conv); if (!c || c.acc !== this.acc || c.type > 1) LOI('Không có cuộc trò chuyện này'); return c; }

  /* ---- danh sách: mục Khác, ẩn, đánh dấu chưa đọc ---- */
  async dongBoDS() { await super.dongBoDS(); await this.dongBoThem(); }
  async dongBoThem() {
    const { kho, acc, api } = this; if (!api) return; const luc = Date.now();
    const [k, a, d] = await Promise.all(['getArchivedChatList', 'getHiddenConversations', 'getUnreadMark'].map(async t => { if (typeof api[t] !== 'function') return null; try { return await G(api[t]()); } catch (e) { this.log(`[${acc}] ${t}: ${e.message}`); return null; } }));
    if (this.vuaDoi > luc || this.api !== api) return; let doi = 0;
    if (Array.isArray(k?.items)) doi += this.datCot('khac', k.items.map(x => `${acc}:${Number(x.type) === 1 ? 1 : 0}:${x.id}`));
    if (Array.isArray(a?.threads)) {
      this.maAn = String(a.pin || ''); const q = kho.get(`${acc}.quenma`), cho = q && !this.maAn ? q : []; if (q && this.maAn) kho.bo(`${acc}.quenma`); // mã còn nguyên là lần bấm Quên mã trước không thành
      doi += this.datCot('kin', [...a.threads.map(x => `${acc}:${Number(x.is_group) === 1 ? 1 : 0}:${x.thread_id}`), ...cho]); if (cho.length) kho.emit('quenma', { acc, ds: cho }); // Zalo đã xoá các cuộc này: vẫn ẩn cho tới khi app xoá xong
    }
    if (d?.data) {
      const cu = this.coDau || new Set(), moi = this.coDau = new Set(); for (const [t, l] of [[0, d.data.convsUser], [1, d.data.convsGroup]]) for (const x of l || []) { const c = this.timId(t, x.id); if (c) moi.add(c); }
      for (const c of moi) if (!cu.has(c)) doi += Number(kho.q('UPDATE conv SET unread=1 WHERE id=? AND unread=0').run(c).changes);
    }
    if (doi) kho.emit('nap');
  }
  /** Mã dài quá 16 số có thể đã bị làm tròn khi Zalo trả về dạng số, lúc đó so theo số làm tròn */
  timId(type, id) { const c = `${this.acc}:${type}:${id}`; if (this.kho.conv(c)) return c; const n = Number(id); return this.kho.q('SELECT id,zid FROM conv WHERE acc=? AND type=?').all(this.acc, type).find(x => Number(x.zid) === n)?.id; }
  datCot(cot, ds) {
    const { kho, acc } = this, moi = new Set(ds), cu = new Set(kho.q(`SELECT id FROM conv WHERE acc=? AND ${cot}<>0`).all(acc).map(x => x.id)); let n = 0;
    kho.tx(() => { for (const c of cu) if (!moi.has(c)) n += Number(kho.q(`UPDATE conv SET ${cot}=0 WHERE id=?`).run(c).changes); for (const c of moi) if (!cu.has(c)) n += Number(kho.q(`UPDATE conv SET ${cot}=1 WHERE id=?`).run(c).changes); }); return n;
  }
  dat1(conv, cot, v) { this.vuaDoi = Date.now(); this.kho.q(`UPDATE conv SET ${cot}=? WHERE id=?`).run(v, conv); this.kho.emit('nap'); }
  async chuyenKhac(conv, on) {
    const c = this.cua(conv); await G(this.noi().updateArchivedChatList(!!on, { id: c.zid, type: c.type })); if (on && c.ghim) { await this.ghim(conv, false).catch(() => {}); this.kho.q('UPDATE conv SET ghim=0 WHERE id=?').run(conv); } this.dat1(conv, 'khac', on ? 1 : 0); return { ok: true };
  }
  async chuaDoc(conv, on) { const c = this.cua(conv), a = this.noi(); await G(on ? a.addUnreadMark(c.zid, c.type) : a.removeUnreadMark(c.zid, c.type)); this.vuaDoi = Date.now(); (this.coDau ??= new Set())[on ? 'add' : 'delete'](conv); }
  /** Mở đọc trong app thì gỡ luôn dấu chưa đọc trên Zalo */
  daMo(conv) { if (this.coDau?.has(conv) && this.api) this.chuaDoc(conv, false).catch(e => this.log(`[${this.acc}] dấu chưa đọc: ${e.message}`)); }

  /* ---- ẩn trò chuyện ---- */
  async layMaAn() { const a = await G(this.noi().getHiddenConversations()); return this.maAn = String(a?.pin || ''); }
  async anDi(conv, on, ma = '') {
    const c = this.cua(conv), a = this.noi(); if (on && !await this.layMaAn()) { if (!/^\d{4}$/.test(ma)) return { canMa: true }; await G(a.updateHiddenConversPin(ma)); this.maAn = md5(ma); }
    await G(a.setHiddenConversations(!!on, c.zid, c.type)); this.dat1(conv, 'kin', on ? 1 : 0); return { ok: true };
  }
  /** Đúng mã thì trả true. Nick chưa đặt mã, hoặc chưa hỏi được Zalo thì trả null. */
  async dungMa(ma) { if (!this.maAn) { if (!this.api || this.tt.st !== 'ok') return null; await this.layMaAn().catch(() => ''); } return this.maAn ? this.maAn.toLowerCase() === md5(String(ma)) : null; }
  async doiMa(cu, moi) { if (!/^\d{4}$/.test(moi)) LOI('Mã gồm đúng 4 chữ số'); if (await this.layMaAn() && this.maAn.toLowerCase() !== md5(String(cu))) LOI('Mã cũ không đúng'); await G(this.noi().updateHiddenConversPin(moi)); this.maAn = md5(moi); return { ok: true }; }

  /** Quên mã: Zalo xoá mã và xoá luôn mọi cuộc đang ẩn trên mọi máy. Trả các cuộc đang ẩn để bên gọi xoá nốt trong app, không thì chúng hiện ra danh sách chung và quên mã thành lối mở trò chuyện ẩn. */
  async xoaMa() {
    const a = this.noi(); if (typeof a.resetHiddenConversPin !== 'function') LOI('Nick này chưa xoá mã từ app được, làm trên điện thoại: Cài đặt, Tin nhắn, Ẩn trò chuyện.'); if (!await this.layMaAn()) return this.kho.get(`${this.acc}.quenma`) || LOI('Nick này chưa đặt mã ẩn trò chuyện.');
    const L = this.kho.q('SELECT id FROM conv WHERE acc=? AND kin=1').all(this.acc).map(x => x.id); this.vuaDoi = Date.now() + 6e4; /* lượt đồng bộ chen giữa không được bỏ dấu ẩn trước khi xoá xong */ this.kho.set(`${this.acc}.quenma`, L);
    try { await G(a.resetHiddenConversPin()); } catch (e) {
      // Có mã lỗi là Zalo từ chối hẳn. Quá giờ hay đứt mạng thì phải hỏi lại mã còn không: mã đã mất là Zalo xoá xong rồi. Hỏi cũng không được thì giữ sổ quenma, để lượt đồng bộ sau không đưa các cuộc này ra danh sách chung.
      const con = Number.isFinite(Number(e?.code ?? NaN)) ? '?' : await this.layMaAn().catch(() => null); if (con !== '') { this.vuaDoi = Date.now(); if (con) this.kho.bo(`${this.acc}.quenma`); throw e; }
    } this.maAn = ''; return L;
  }

  /* ---- xoá hội thoại, báo xấu ---- */
  /** Xoá lịch sử ở phía mình trên mọi máy. Zalo cần mã của tin mới nhất để biết xoá tới đâu. */
  async xoaChat(conv) {
    const c = this.cua(conv), { kho } = this, m = kho.q("SELECT m.id,m.uid,m.self,m.ts,g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv=? ORDER BY m.ts DESC,m.r DESC LIMIT 1").get(conv), id = m?.id.slice(this.acc.length + 1);
    if (!m || !/^\d+$/.test(id)) LOI('App không có mã gốc của tin nào trong cuộc trò chuyện này nên không xoá trên Zalo được. Xoá trên điện thoại, hoặc đợi có tin mới rồi thử lại.');
    if (kho.q("SELECT 1 FROM msg WHERE conv=? AND ts>? AND kind<>'undo' LIMIT 1").get(conv, m.ts)) { const cuoi = kho.q("SELECT ts FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC LIMIT 1").get(conv).ts; if (Date.now() - cuoi < 6e4) LOI('Có tin vừa gửi chưa xong, đợi một phút rồi xoá lại.'); }
    await G(this.noi().deleteChat({ ownerId: m.self ? this.uid : m.uid, cliMsgId: m.cli, globalMsgId: id }, c.zid, c.type)); kho.set(`xoa:${conv}`, Date.now()); if (c.ghim) kho.q('UPDATE conv SET ghim=0 WHERE id=?').run(conv); return { ok: true };
  }
  async baoXau(conv, ly, chu = '') { const c = this.cua(conv); ly = Number(ly); chu = String(chu).trim().slice(0, 500); if (![0, 1, 2, 3].includes(ly)) LOI('Chọn một lý do'); if (!ly && !chu) LOI('Ghi rõ lý do báo xấu'); await G(this.noi().sendReport(ly ? { reason: ly } : { reason: 0, content: chu }, c.zid, c.type)); return { ok: true }; }

  /* ---- rời, giải tán, mời, cài đặt nhóm ---- */
  async roiNhom(conv, im, thay = '') {
    const c = this.nhomCua(conv), a = this.noi(); if (this.vai(conv) === 2) { if (!/^\d{5,}$/.test(thay) || thay === this.uid) LOI('Đang là trưởng nhóm. Chọn người nhận quyền trưởng nhóm rồi mới rời được.'); await G(a.changeGroupOwner(thay, c.zid)); }
    await G(a.leaveGroup(c.zid, !!im)); this.daRoi(conv, 'roi'); this.kho.q('UPDATE conv SET an=?,ghim=0,khac=0 WHERE id=?').run(Date.now(), conv); this.kho.emit('nap'); return { ok: true };
  }
  async giaiTan(conv) { const c = this.nhomCua(conv); if (this.vai(conv) !== 2) LOI('Chỉ trưởng nhóm giải tán được nhóm'); await G(this.noi().disperseGroup(c.zid)); this.daRoi(conv, 'giaitan'); this.kho.q('UPDATE conv SET an=?,ghim=0,khac=0 WHERE id=?').run(Date.now(), conv); this.kho.emit('nap'); return { ok: true }; }
  /** Mời một người vào nhiều nhóm. Trả về tên các nhóm không mời được. */
  async themVaoNhom(uid, gids) {
    gids = [...new Set(gids.map(String))].filter(g => this.kho.conv(`${this.acc}:1:${g}`)).slice(0, 50); if (!/^\d{5,}$/.test(uid) || !gids.length) LOI('Chưa chọn nhóm nào'); const r = await G(this.noi().inviteUserToGroups(String(uid), gids)), M = r?.grid_message_map || {};
    this.napMot(gids).then(() => this.kho.emit('nap')).catch(() => {}); return { loi: gids.filter(g => Number(M[g]?.error_code)).map(g => this.kho.conv(`${this.acc}:1:${g}`).name) };
  }
  async caiGoc(c) { const g = (await G(this.noi().getGroupInfo(c.zid)))?.gridInfoMap?.[c.zid]; if (!g) LOI(MA[161]); return g; }
  async caiNhom(conv) { const c = this.nhomCua(conv), g = await this.caiGoc(c), s = g.setting || {}, vai = this.vai(conv); return { sua: vai > 0, chu: vai === 2, cong: Number(g.type) === 2, ds: Object.fromEntries(CAINHOM.filter(([k]) => s[k] !== undefined).map(([k, dao]) => [k, dao ? !Number(s[k]) : !!Number(s[k])])) }; }
  async datNhom(conv, k, on) {
    const c = this.nhomCua(conv), o = CAINHOM.find(x => x[0] === k); if (!o) LOI('Không có cài đặt này'); if (!this.vai(conv)) LOI('Chỉ trưởng nhóm và phó nhóm đổi được cài đặt nhóm'); const s = (await this.caiGoc(c)).setting || {};
    // Zalo nhận cả bộ cài đặt một lần, nên lấy bộ đang có rồi chỉ thay một mục
    await G(this.noi().mmCaiNhom({ id: c.zid, dat: { ...Object.fromEntries(CAINHOM.map(([x]) => [x, Number(s[x]) ? 1 : 0])), ...Object.fromEntries(['bannFeature', 'dirtyMedia', 'banDuration'].map(x => [x, Number(s[x]) || 0])), [k]: Number(o[1] ? !on : !!on) } })); return this.caiNhom(conv);
  }
  async nangCong(conv) { const c = this.nhomCua(conv); if (this.vai(conv) !== 2) LOI('Chỉ trưởng nhóm nâng cấp được'); await G(this.noi().upgradeGroupToCommunity(c.zid)); return { ok: true }; }
  async dsChanNhom(conv) { const c = this.nhomCua(conv), ds = []; for (let p = 1; p < 6; p++) { const r = await G(this.noi().getGroupBlockedMember({ page: p, count: 50 }, c.zid)); ds.push(...(r?.blocked_members || [])); if (!Number(r?.has_more)) break; } return { ds: ds.map(x => this.ngNguoi(x.id, x.dName || x.zaloName, x.avatar)) }; }
  async chanNhom(conv, uids, on) { const c = this.nhomCua(conv), a = this.noi(); if (!this.vai(conv)) LOI('Chỉ trưởng nhóm và phó nhóm chặn được thành viên'); await G(on ? a.addGroupBlockedMember(uids.map(String), c.zid) : a.removeGroupBlockedMember(uids.map(String), c.zid)); if (on) await this.lamMoi(c).catch(() => {}); return { ok: true }; }
  ngNguoi(uid, ten, anh) { const { kho, acc } = this; uid = String(uid); if (ten && !kho.tenOf(acc, uid)) kho.setTen(acc, uid, ten); if (anh) kho.setAnh(acc, 'u', uid, anh); return { uid, ten: kho.tenOf(acc, uid) || ten || 'Chưa rõ tên', anh: kho.anh(acc, 'u', uid) }; }

  /* ---- lời mời vào nhóm ---- */
  async loiMoiNhom() { const r = await G(this.noi().getGroupInviteBoxList()); return { ds: (r?.invitations || []).map(x => { const g = x.groupInfo || {}, id = String(g.groupId || ''), n = x.inviterInfo || {}; this.kho.setAnh(this.acc, 'g', id, g.fullAvt || g.avt); return { id, ten: String(g.name || 'Nhóm'), n: Number(g.totalMember) || 0, anh: this.kho.anh(this.acc, 'g', id), ai: String(n.dName || n.zaloName || ''), het: ms(x.expiredTs) }; }).filter(x => x.id) }; }
  async nhanMoi(id, on, chan) { if (!/^\d+$/.test(id)) LOI('Không rõ nhóm nào'); const a = this.noi(); await G(on ? a.joinGroupInviteBox(id) : a.deleteGroupInviteBox(id, !!chan)); if (on) setTimeout(() => this.napMot([id]).then(() => this.kho.emit('nap')).catch(() => {}), this.nghiAnh ?? 1500).unref?.(); return { ok: true }; }

  /* ---- bảng tin và tin ghim ---- */
  async suaGhiChu(conv, id, chu, ghim) { const c = this.nhomCua(conv); chu = String(chu || '').trim().slice(0, 4000); if (!chu) LOI('Ghi chú trống'); await G(this.noi().editNote({ title: chu, topicId: String(id), pinAct: !!ghim }, c.zid)); this.boGhimCu(conv); return { ok: true }; }
  async xoaMuc(conv, id) { const c = this.nhomCua(conv); await G(this.noi().mmXoaMuc({ id: c.zid, muc: String(id) })); this.boGhimCu(conv); return { ok: true }; }
  async suaHen(conv, b) { const c = this.cua(conv), chu = String(b.chu || '').trim().slice(0, 500), at = Number(b.at); if (!chu) LOI('Chưa ghi nội dung nhắc hẹn'); if (!(at > Date.now())) LOI('Giờ nhắc phải sau lúc này'); await G(this.noi().editReminder({ title: chu, topicId: String(b.h), emoji: '⏰', startTime: at, repeat: { ngay: 1, tuan: 2, thang: 3 }[b.lap] || 0 }, c.zid, c.type)); return { ok: true }; }
  async chiaPoll(id) { await G(this.noi().sharePoll(Number(id))); return { ok: true }; }
  boGhimCu(conv) { this.nhoGhim?.delete(conv); this.day('ghimtin', { conv }); }
  /** Các mục đang ghim ở đầu cuộc trò chuyện, nhớ 5 phút cho đỡ hỏi Zalo */
  async dsGhim(conv, moi = false) {
    const c = this.cua(conv), nho = this.nhoGhim ??= new Map(), co = nho.get(conv); if (!moi && co && Date.now() - co.luc < 3e5) return co; const a = this.noi(), nhom = c.type === 1, r = await G(nhom ? a.mmDsGhim({ id: c.zid }) : a.getFriendBoardList(c.zid)), l = [].concat(nhom ? r?.items || r?.topics || r?.pinTopics || [] : r?.data || []).map(JS);
    const o = { luc: Date.now(), ver: Number(r?.boardVersion ?? r?.version) || 0, toi: Number(r?.pinLimit) || 0, ds: l.map(x => this.mucGhim(c, x.data && typeof x.data === 'object' ? { ...x.data, type: x.data.type ?? x.type } : x)).filter(x => x.id) }; nho.set(conv, o); return o;
  }
  /** Tin gốc của một mục ghim. Tin mình gửi từ điện thoại chỉ có mã phụ (client_msg_id), không có mã chính, nên phải thử cả hai rồi mới dò theo giờ gửi. */
  tinGhim(c, p, minh) {
    const { kho, acc } = this, g = String(p.global_msg_id || ''), cli = String(p.client_msg_id || ''), COT = 'm.r,m.uid,m.who,m.self,m.text,m.kind,m.ts'; for (const id of [g, cli && `c${cli}`]) { const m = id && id !== '0' && kho.q(`SELECT ${COT} FROM msg m WHERE id=? AND conv=? AND del=0`).get(`${acc}:${id}`, c.id); if (m) return m; }
    const ts = Number(cli); if (!(ts > 1.2e12 && ts < 4e12)) return null;
    const l = kho.q(`SELECT ${COT},g.cli,g.type gt FROM msg m LEFT JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.ts BETWEEN ? AND ? AND m.del=0`).all(c.id, ts - 6e4, ts + 6e4), dung = l.find(m => String(m.cli || '') === cli); if (dung) return dung;
    const lm = Number(p.msg_type), k = KINDG[lm], chu = String(p.title || '').trim(), gan = l.filter(m => !m.cli && !!m.self === minh && (k ? m.kind === k : m.kind === 'text' && !!chu && m.text.trim() === chu) && Math.abs(m.ts - ts) < 5e3); return gan.length === 1 ? gan[0] : null; // hai tin giống nhau sát giờ thì thà không nhảy còn hơn nhảy nhầm
  }
  mucGhim(c, d) {
    const { kho, acc } = this, p = JS(d.params), t = Number(d.type ?? d.topicType) || 0, tao = String(d.creatorId || d.creator || ''); let u = t === 2 ? String(p.senderUid || '') : tao; if (t === 2 && u === '0') u = tao && tao !== '0' ? tao : this.uid;
    const m = t === 2 ? this.tinGhim(c, p, u === this.uid) : null, lm = Number(p.msg_type), chu = String(m?.text || p.title || p.msg || d.question || '').trim(), thumb = String(p.thumb || ''), ts = m?.ts || (Number(p.client_msg_id) > 1.2e12 ? Number(p.client_msg_id) : 0);
    const o = { id: String(d.id || d.topicId || ''), t, r: m?.r, k: t === 2 ? m?.kind || KINDG[lm] || 'text' : undefined, chu: kho.ng.chuHien(c.id, chu).slice(0, 300) || TENG[lm] || (t === 2 ? 'Tin nhắn' : 'Mục đã ghim'), loai: t === 2 ? TENG[lm] || 'Tin nhắn' : t === 3 ? 'Bình chọn' : t === 0 ? 'Ghi chú' : 'Nhắc hẹn', ts, ai: (m ? !!m.self : !!u && u === this.uid) ? 'Bạn' : (m && ((m.uid && kho.tenOf(acc, m.uid)) || m.who)) || kho.tenOf(acc, u) || (t === 2 && String(p.senderName || '')) || '', poll: t === 3 ? Number(p.pollId || d.poll_id) || undefined : undefined };
    if (t === 2 && !m && this.choHinh(thumb)) { o.hinh = 1; Object.defineProperty(o, 'thumb', { value: thumb }); } return o; // link ảnh giữ lại ở máy chủ, trang chỉ biết là có ảnh
  }
  choHinh(u) { return !!u && choPhep(u); }
  async ghimTin(r) {
    const m = this.goc(r), l = GHIM[m.gt || 'webchat']; if (!l) LOI('Loại tin này Zalo không ghim được'); if (!m.self) await this.chacTen([m.uid], 'ghim'); const n = m.c ? JS(m.c) : {}, nd = typeof n === 'object' ? n : {}, ten = m.self ? this.kho.q('SELECT who FROM acc WHERE id=?').get(this.acc)?.who || '' : this.kho.ng.tenThat(this.acc, m.uid); // cả nhóm đọc được tên này
    const tin = { client_msg_id: m.cli, global_msg_id: m.msgId, senderUid: m.self ? this.uid : m.uid, senderName: ten, title: String(m.text || nd.title || ''), ...(l === 38 ? { ...(nd.href ? { href: String(nd.href) } : {}), ...(nd.thumb ? { thumb: String(nd.thumb) } : {}) } : nd.thumb || nd.href ? { thumb: String(nd.thumb || nd.href) } : {}), msg_type: l };
    await G(this.noi()[m.c1.type ? 'mmGhimMoi' : 'mmGhimRieng']({ id: m.c1.zid, tin })).catch(async e => { throw await this.hetGhim(m.conv, e) ? Object.assign(new Error(e.message), { st: 409 }) : e; }); this.boGhimCu(m.conv); return { ok: true };
  }
  /** Ghim không vào vì cuộc này đã đủ số mục ghim: Zalo từ chối hẳn (có mã lỗi) và đang ghim tới mức Zalo cho biết, không biết mức thì từ ba mục */
  async hetGhim(conv, e) { if (!Number.isFinite(Number(e?.code ?? NaN)) || MA[e.code]) return false; const o = await this.dsGhim(conv, true).catch(() => null); return !!o && o.ds.length >= (o.toi || 3); }
  /** Bỏ một mục đang ghim rồi ghim tin mới vào chỗ đó. Tin mới không ghim được thì ghim lại mục cũ, vì cả nhóm đang thấy mục đó. */
  async thayGhim(conv, id, r) {
    const c = this.cua(conv), cu = (await this.dsGhim(conv, true)).ds.find(x => x.id === String(id)); await this.boGhim(conv, id);
    try { return await this.ghimTin(r); } catch (e) {
      const lai = cu && (cu.t === 2 ? cu.r && this.ghimTin(cu.r) : c.type && this.ghimMuc(conv, cu.id, cu.t)), duoc = !!lai && await lai.then(() => true, () => false);
      LOI(`Chưa ghim được tin mới: ${e.message.replace(/\.$/, '')}.${cu ? duoc ? ' Mục cũ đã được ghim lại.' : ' Mục cũ đã bị bỏ ghim mà chưa ghim lại được, ghim lại bằng tay giúp.' : ''}`);
    }
  }
  /** Ghim lên đầu một mục đang có trong bảng tin nhóm */
  async ghimMuc(conv, id, t) { const c = this.nhomCua(conv); await G(this.noi().mmGhimLai({ id: c.zid, muc: String(id), loai: Number(t) || 0 })); this.boGhimCu(conv); return { ok: true }; }
  async boGhim(conv, id) { const c = this.cua(conv), o = await this.dsGhim(conv, true), x = o.ds.find(x => x.id === String(id)); if (!x) return { ok: true }; await G(this.noi()[c.type ? 'mmBoGhim' : 'mmBoGhimRieng']({ id: c.zid, muc: x.id, loai: x.t, ver: o.ver })); this.boGhimCu(conv); return { ok: true }; }

  /* ---- danh bạ ---- */
  danhBa() {
    const { kho, acc } = this, ban = new Set(this.ban || kho.get(`${acc}.ban`) || []), l = kho.q('SELECT id,zid,type,name,norm,last_ts,kin FROM conv WHERE acc=? AND type<2 ORDER BY norm').all(acc), may = kho.get(`${acc}.cloud`), giu = kho.soDt?.theoNick(this.maNick), /* sdt: số Zalo đang cho xem, không có thì số app đã cất (giu). khac: các số app cất ngoài số đó. Trò chuyện đang ẩn thì không đưa số đã cất ra, kể cả lúc đã gõ mã, vì trang còn giữ danh sách sau khi khoá lại. */ soB = c => { const z = this.sdtBan?.get(c.zid), g = (!c.kin && giu?.get(c.zid)) || [], khac = g.filter(s => s !== (z ? soZalo(z) : g[0])); return { sdt: z || g[0], giu: !z && g.length ? 1 : undefined, khac: khac.length ? khac : undefined }; };
    return { ban: l.filter(c => !c.type && c.id !== may && (!ban.size || ban.has(c.zid))).map(c => ({ uid: c.zid, ten: c.name, anh: kho.anh(acc, 'u', c.zid), conv: c.id, ...soB(c), last: (!c.kin && c.last_ts) || undefined })), nhom: l.filter(c => c.type && !kho.get(`roi:${c.id}`)).map(c => ({ conv: c.id, ten: c.name, anh: kho.anh(acc, 'g', c.zid), n: kho.get(`tv:${c.id}`)?.n || 0, vai: this.vai(c.id), last: c.kin ? 0 : c.last_ts })), du: ban.size > 0 };
  }
  /** Danh bạ và danh sách chặn trong app đổi theo ngay, khỏi đợi lần đồng bộ sau */
  async ketBan(uid, viec, loi) {
    const r = await super.ketBan(uid, viec, loi), { kho, acc } = this, k = { nhan: ['ban', 1], huy: ['ban', 0], chan: ['chan', 1], bochan: ['chan', 0] }[viec]; uid = String(uid);
    if (k) { const s = new Set((k[0] === 'ban' && this.ban) || kho.get(`${acc}.${k[0]}`) || []); s[k[1] ? 'add' : 'delete'](uid); kho.set(`${acc}.${k[0]}`, [...s]); if (k[0] === 'ban') this.ban = [...s]; } return r;
  }
  async quanHe(conv) { const q = await super.quanHe(conv); if (!this.daHoiChan) { this.daHoiChan = true; await this.dsChan().catch(() => { this.daHoiChan = false; }); } return { ...q, chan: (this.kho.get(`${this.acc}.chan`) || []).includes(this.cua(conv).zid) }; }
  /** Quan hệ với người của cuộc trò chuyện riêng này, chỉ dựa vào những gì app đang giữ, không hỏi Zalo: la là chưa kết bạn, chan là mình đang chặn. Danh bạ chưa về lần nào thì không nói gì. */
  quen(c) {
    if (c.type || c.zid === this.maNick || c.id === this.kho.get(`${this.acc}.cloud`)) return {}; const ban = this.ban || this.kho.get(`${this.acc}.ban`) || [], ch = this.kho.get(`${this.acc}.chan`) || [];
    if (this.api && !this.daHoiChan && Date.now() > (this.nghiChan || 0)) { this.daHoiChan = true; const cu = JSON.stringify(ch); this.dsChan().then(({ ds }) => { if (JSON.stringify(ds.map(x => x.uid)) !== cu) this.kho.emit('nap'); }).catch(() => { this.daHoiChan = false; this.nghiChan = Date.now() + 6e5; }); }
    return { la: (ban.length > 0 && !ban.includes(c.zid)) || undefined, chan: ch.includes(c.zid) || undefined };
  }
  async dsChan() { const ds = []; for (let p = 1; p < 20; p++) { const r = await G(this.noi().mmChan({ trang: p })), l = Array.isArray(r) ? r : r?.profiles || r?.items || []; ds.push(...(Array.isArray(l) ? l : Object.values(l))); if (!Number(r?.has_more ?? r?.hasMore) || !l.length) break; } const l = ds.map(x => this.ngNguoi(x.userId || x.uid || x.id, x.displayName || x.dpn || x.zaloName || x.dName, x.avatar || x.avt)).filter(x => /^\d{5,}$/.test(x.uid)); this.kho.set(`${this.acc}.chan`, l.map(x => x.uid)); return { ds: l }; }
  /** Nhóm chung với một người, Zalo tự đếm nên đủ cả nhóm đông mà app chỉ có một phần thành viên. Nhớ 10 phút mỗi người. Bot chưa có đường này, hay Zalo báo lỗi thì thôi, lỗi thì 10 phút sau mới hỏi ai nữa. */
  chungCo(uid) { return this.nhoChung?.get(uid)?.ds; }
  async hoiChung(uid) {
    const { acc, api } = this, N = this.nhoChung ??= new Map(), co = N.get(uid); if (co && Date.now() - co.luc < 6e5) return co.dang || true; if (typeof api?.getRelatedFriendGroup !== 'function' || this.tt.st !== 'ok' || Date.now() < (this.nghiChung || 0)) return false;
    const dang = (async () => {
      try { const r = (await G(api.getRelatedFriendGroup(uid), 8))?.groupRelateds, l = r && (Array.isArray(r) ? r : r[uid]); if (r && typeof r === 'object' && l === undefined) return N.set(uid, { luc: Date.now(), ds: [] }), true; if (!Array.isArray(l)) throw new Error('dạng lạ'); N.set(uid, { luc: Date.now(), ds: [...new Set(l.map(g => String(g?.groupId ?? g?.id ?? g).split('_')[0]).filter(g => /^\d+$/.test(g)))] }); return true; } catch (e) { if (co) N.set(uid, { ...co, dang: undefined }); else N.delete(uid); this.nghiChung = Date.now() + 6e5; if (this.loiChung !== e.message) this.log(`[${acc}] nhóm chung: ${e.message}`); this.loiChung = e.message; return false; }
    })(); if (N.size > 300) N.delete(N.keys().next().value); N.set(uid, { ds: co?.ds, luc: Date.now(), dang }); return dang;
  }
  /** Trang của một người, như khi bấm ảnh đại diện trên Zalo. Zalo không trả lời phần nào thì để trống phần đó. */
  async xemNguoi(uid) {
    const { kho, acc } = this, a = this.noi(), toi = uid === this.uid; if (!/^\d{5,}$/.test(uid)) LOI('Không rõ người này'); if (!this.daHoiChan && !toi) { this.daHoiChan = true; this.dsChan().catch(() => { this.daHoiChan = false; }); }
    let thieu = ''; const [r, t, truy] = await Promise.all([G(a.getUserInfo(uid), 15).catch(e => { thieu = e.code === 221 ? 'nhieu' : 'loi'; this.log(`[${acc}] xem thông tin người: ${e.message}`); return null; }), toi ? null : G(a.getFriendRequestStatus(uid), 15).catch(() => null), toi ? 0 : this.truyCap(uid)]);
    const p = Object.entries(r?.changed_profiles || {}).find(([k, x]) => k.split('_')[0] === uid || String(x?.userId) === uid)?.[1]; if (!p && !t) LOI('Zalo không trả lời, thử lại sau ít phút.');
    if (p) { const n = String(p.displayName || p.zaloName || '').trim(); let doi = kho.setAnh(acc, 'u', uid, p.avatar); kho.setAnh(acc, 'b', uid, p.cover); if (n && kho.tenXau(acc, uid, kho.tenOf(acc, uid)) && !kho.tenXau(acc, uid, n)) { kho.setTen(acc, uid, n); doi = true; } if (!toi && this.haiTen(uid, p)) doi = true; if (doi) kho.emit('nap'); }
    const so = /^\+?\d{9,15}$/.test(p?.phoneNumber || '') ? p.phoneNumber.replace(/^\+?84/, '0') : '', sinh = String(p?.sdob || '').trim(); if (so && !toi) this.giuSo(uid, so, 'ban');
    return { uid, ten: kho.tenOf(acc, uid) || String(p?.displayName || p?.zaloName || ''), zalo: String(p?.zaloName || ''), tenDung: String(p?.username || ''), anh: kho.anh(acc, 'u', uid), bia: kho.anh(acc, 'b', uid), gioi: [0, 1].includes(p?.gender) ? p.gender : undefined, sinh: /^\d\d?\/\d\d?(\/\d{4})?$/.test(sinh) ? sinh : '', chu: String(p?.status || '').trim().slice(0, 300), sdt: so || this.sdtBan?.get(uid) || '', me: toi, kd: toi ? undefined : await this.kinhDoanh(uid, p), ...quanHeZ(t, !!p?.isFr || toi), ...(p ? {} : { thieu: thieu || 'loi' }), chan: (kho.get(`${acc}.chan`) || []).includes(uid), truy };
  }
  /** Tài khoản kinh doanh thì Zalo có thêm ngành nghề, địa chỉ, trang web, mail. Nhớ một giờ. Không có hay chưa hỏi được thì bỏ qua. */
  async kinhDoanh(uid, p) {
    if (!(Number(p?.bizPkg?.pkgId) > 0)) return undefined; const N = this.nhoKD ??= new Map(), co = N.get(uid); if (co && Date.now() - co.luc < 36e5) return co.o; if (typeof this.api?.getBizAccount !== 'function') return {}; const c = x => String(x || '').trim().slice(0, 500);
    try { const b = (await G(this.api.getBizAccount(uid), 6))?.biz, web = c(b?.website), o = b ? { nganh: NGANH[b.cate], mota: c(b.desc) || undefined, dc: c(b.addr) || undefined, web: web || undefined, mail: c(b.email) || undefined } : {}; if (N.size > 300) N.clear(); N.set(uid, { luc: Date.now(), o }); return o; } catch (e) { this.log(`[${this.acc}] hồ sơ kinh doanh: ${e.message}`); return {}; }
  }
  async goiY() { const r = await G(this.noi().getFriendRecommendations()); return { ds: (r?.recommItems || []).map(x => x.dataInfo).filter(d => d?.recommType === 1).map(d => ({ ...this.ngNguoi(d.userId, d.displayName || d.zaloName, d.avatar), ly: String(d.recommInfo?.customText || ''), src: Number(d.recommSrc) || 0, type: Number(d.type) || 0 })) }; }
  async boGoiY(uid, src, type) { await G(this.noi().mmBoGoiY({ uid: String(uid), src: Number(src) || 0, type: Number(type) || 0 })); return { ok: true }; }
  /** Ai đang truy cập và ai là bạn thân, mỗi thứ một lệnh cho cả danh bạ. Zalo không trả lời hay bot chưa có đường này thì thôi, trang tự giấu mục đó. */
  async nhomBan() {
    const a = this.api, N = this.nhoNhom ??= {}, lay = async (k, viec, han, doc) => { const co = N[k]; if (co && Date.now() - co.luc < han) return co.ds; if (typeof a?.[viec] !== 'function' || this.tt.st !== 'ok') return undefined; let ds; try { ds = doc(await G(a[viec](), 10)); } catch (e) { this.log(`[${this.acc}] ${viec}: ${e.message}`); ds = co?.ds; } N[k] = { luc: Date.now(), ds }; return ds; }, ma = (L, k) => [...new Set((Array.isArray(L) ? L : []).map(x => String(x?.[k] ?? '')).filter(x => /^\d{5,}$/.test(x)))];
    const [onl, than] = await Promise.all([lay('onl', 'getFriendOnlines', 6e4, r => ma(r?.onlines, 'userId')), lay('than', 'getCloseFriends', 6e5, r => ma(r, 'userId'))]); return { onl, than };
  }
  async timTen(s) { const u = await G(this.noi().findUserByUsername(String(s).trim().replace(/^@/, ''))).catch(() => null), uid = String(u?.uid || ''); if (!/^\d+$/.test(uid)) LOI('Không tìm thấy ai có tên người dùng này.'); return this.nguoi(uid, u.display_name || u.zalo_name, u.avatar); }

  /* ---- hồ sơ và quyền riêng tư của chính mình ---- */
  async hoSo() { const r = await G(this.noi().fetchAccountInfo()), p = r?.profile || r || {}; this.kho.setAnh(this.acc, 'u', this.uid, p.avatar); return { ten: String(p.displayName || p.zaloName || ''), anh: this.kho.anh(this.acc, 'u', this.uid), gioi: Number(p.gender) || 0, sinh: String(p.sdob || ''), chu: String(p.status || ''), sdt: String(p.phoneNumber || ''), tenDung: String(p.username || '') }; }
  async suaHoSo({ ten, sinh, gioi, chu }) {
    const a = this.noi(), cu = await this.hoSo(); ten = String(ten ?? cu.ten).replace(/\s+/g, ' ').trim(); if (ten.length < 2 || ten.length > 40) LOI('Tên từ 2 đến 40 ký tự'); const iso = s => { const m = /^(\d\d?)\/(\d\d?)\/(\d{4})$/.exec(s); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : /^\d{4}-\d\d-\d\d$/.test(s) ? s : ''; }, d = iso(String(sinh || '')) || iso(cu.sinh); gioi = [0, 1].includes(gioi) ? gioi : cu.gioi;
    if (ten !== cu.ten || d !== iso(cu.sinh) || gioi !== cu.gioi) { if (!d) LOI('Chọn ngày sinh'); await G(a.updateProfile({ profile: { name: ten, dob: d, gender: gioi } })); this.kho.q('UPDATE acc SET who=? WHERE id=?').run(ten, this.acc); }
    if (typeof chu === 'string' && chu.trim() !== cu.chu) await G(a.updateProfileBio(chu.trim().slice(0, 200))); return { ok: true };
  }
  async anhToi(f) { await G(this.noi().changeAccountAvatar(f), 60); await this.hoSo().catch(() => {}); return { ok: true }; }
  /** Ảnh đại diện đã dùng, mới nhất đứng đầu. trang: từ 1. Zalo 1 thì tuỳ bản của bot. */
  async anhCu(trang = 1) { const a = this.noi(); if (typeof a.getAvatarList !== 'function') return { chua: true, ds: [] }; const r = await G(a.getAvatarList(24, trang)); return { ds: (r?.photos || []).map(p => ({ id: String(p.photoId || ''), hinh: String(p.thumbnail || p.url || '') })).filter(p => /^[\w-]{1,60}$/.test(p.id) && p.hinh), con: !!Number(r?.hasMore) }; }
  async dungAnhCu(id) { if (!/^[\w-]{1,60}$/.test(id)) LOI('Không rõ ảnh nào'); await G(this.noi().reuseAvatar(id), 60); await this.hoSo().catch(() => {}); return { ok: true }; }
  async xoaAnhCu(id) { if (!/^[\w-]{1,60}$/.test(id)) LOI('Không rõ ảnh nào'); const r = await G(this.noi().deleteAvatar(id)), e = r?.errMap?.[id]?.err; if (e) LOI('Zalo không cho xoá ảnh này.'); return { ok: true }; }
  async qrToi() { const r = await G(this.noi().getQR(this.uid)), url = r?.[this.uid]; if (!/^https:\/\//.test(url || '')) LOI('Zalo chưa trả về mã QR, thử lại sau.'); this.kho.setAnh(this.acc, 'q', this.uid, url); return { anh: this.kho.anh(this.acc, 'q', this.uid) }; }
  async quyen() { const s = await G(this.noi().getSettings()); return { ds: Object.fromEntries(Object.keys(QUYEN).filter(k => s?.[k] !== undefined).map(k => [k, Number(s[k])])) }; }
  async datQuyen(k, v) { if (!QUYEN[k]?.includes(v)) LOI('Không có lựa chọn này'); await G(this.noi().updateSettings(TEN_GHI[k] || k, v)); if (k === 'archived_chat_status') await this.dongBoThem().catch(() => {}); return this.quyen(); }

  /* ---- tài khoản ngân hàng ---- */
  async guiNganHang(conv, { bin, so, ten }) { const c = this.cua(conv); so = String(so || '').replace(/\s/g, ''); ten = String(ten || '').trim().slice(0, 60); if (!Number(bin)) LOI('Chọn ngân hàng'); if (!/^[0-9A-Za-z]{4,24}$/.test(so)) LOI('Số tài khoản chưa đúng'); await G(this.noi().sendBankCard({ binBank: Number(bin), numAccBank: so, nameAccBank: ten || undefined }, c.zid, c.type)); return { ok: true }; }
  /** Nick này đọc, sửa được danh sách tài khoản ngân hàng đã lưu bên Zalo. Zalo 1 thì tuỳ bản của bot. */
  get coNganHang() { return this.tt?.st === 'ok' && typeof this.api?.mmNhDs === 'function'; }
  /** Cả danh sách, mọi trang. Zalo trả lạ hay thiếu trang thì báo lỗi, vì bên gọi coi cái vắng mặt là đã bị xoá trên điện thoại. */
  async dsNganHang() {
    const M = new Map(); for (let t = 0; t < 20; t++) {
      const r = await G(this.noi().mmNhDs({ trang: t, n: 20 })), l = r?.myBanks; if (!Array.isArray(l)) LOI('Zalo trả về danh sách tài khoản ngân hàng ở dạng lạ'); const truoc = M.size; for (const b of l) if (b?.account_id) M.set(String(b.account_id), { i: Number(b.account_id), bin: Number(b.bin) || 0, so: chuSo(b.bank_number), ten: chuTen(b.holder_name), md: !!(b.is_default ?? b.default) });
      if (r.hasMore !== true) { if (Number(r.total) > M.size) LOI('Zalo chưa trả đủ danh sách tài khoản ngân hàng'); return [...M.values()]; } if (M.size === truoc) LOI('Zalo chưa trả đủ danh sách tài khoản ngân hàng');
    } return [...M.values()];
  }
  async tenNganHang() { const r = await G(this.noi().mmNhTen()); return (Array.isArray(r?.banks) ? r.banks : []).map(b => ({ bin: Number(b.bin) || 0, ten: String(b.short_name || b.name || '').slice(0, 60), du: String(b.name || '').slice(0, 120), kt: String(b.search_key_word || '').slice(0, 120), logo: /^https:\/\//.test(b.logo || '') ? b.logo : '' })); }
  /** Tên chủ gửi sang Zalo phải từ 5 chữ trở lên, chỉ gồm chữ và số */
  tenNH5(ten) { const t = chuTen(ten).replace(/[^A-Z0-9]+/g, ' ').trim(); if (t.length < 5) LOI('Zalo cần tên chủ tài khoản từ 5 chữ trở lên.'); return t; }
  async themNganHang({ bin, so, ten }) { await G(this.noi().mmNhThem({ bin, so, ten: this.tenNH5(ten) })).catch(e => { if (Number(e?.code) !== -263) throw Number(e?.code) === 810 ? new Error('Zalo không nhận số tài khoản hoặc tên chủ này.') : e; }); } // -263: bên Zalo có sẵn rồi
  async suaNganHang(ma, x) { await G(this.noi().mmNhSua({ ma, bin: x.bin, so: x.so, ten: this.tenNH5(x.ten) })).catch(e => { if (Number(e?.code) === -265) return this.themNganHang(x); throw e; }); } // -265: vừa bị xoá trên điện thoại
  async xoaNganHang(ma, md) { await G(this.noi().mmNhXoa({ ma, md })).catch(e => { if (Number(e?.code) === -265) return; throw Number(e?.code) === 810 ? new Error('Zalo không cho xoá tài khoản đang là mặc định. Đổi mặc định trong Zalo trên điện thoại trước, hoặc chọn chỉ bỏ khỏi app.') : e; }); } // -265: bên Zalo đã xoá rồi
}
