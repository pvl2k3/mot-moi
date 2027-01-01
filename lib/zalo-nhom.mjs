// Phần Zalo ngoài nhắn tin: bình chọn, ghi chú, nhắc hẹn, quản lý nhóm, tìm người, kết bạn. Người dùng bấm mới gọi, app không tự làm việc nào ở đây.
import fs from 'node:fs';
import path from 'node:path';
import { coAnh, docTin, tuTat } from './norm.mjs';
import { NickZalo, HET, JS } from './zalo.mjs';
import { qr } from './cua.mjs';
import { sangMp4, xemPhim } from './phim.mjs';
import { soZalo } from './so-dt.mjs';

const LAU = 'Zalo không trả lời, thử lại sau ít phút.', G = p => HET(Promise.resolve(p), 30_000, LAU), LAP = { '': 0, ngay: 1, tuan: 2, thang: 3 }, LAPN = ['', 'ngay', 'tuan', 'thang'];
/** Số điện thoại về dạng 84xxxxxxxxx, sai dạng thì trả rỗng */
export const sdt = s => { const t = String(s || '').replace(/[^\d+]/g, '').replace(/^\+/, ''), k = t.startsWith('0') ? `84${t.slice(1)}` : t; return /^84\d{9}$/.test(k) || (/^\d{9,15}$/.test(k) && !k.startsWith('0') && String(s).trim().startsWith('+')) ? k : ''; };
const LOI = m => { throw new Error(m); };
/** Quan hệ với một người, từ trả lời của getFriendRequestStatus. Tên của Zalo dễ hiểu ngược: is_requested là MÌNH đã gửi lời mời cho họ, is_requesting là HỌ đang mời mình (dò trên nick thật 29/12/2026, 8 trên 8 người đúng như vậy).
    Zalo không trả lời thì chuaRo, để màn hình đừng báo là chưa kết bạn. ban: điều đã biết từ chỗ khác. */
export const quanHeZ = (t, ban = false) => (t ? { ban: !!t.is_friend, daGui: !!t.is_requested, moi: !!t.is_requesting } : { ban, daGui: false, moi: false, ...(ban ? {} : { chuaRo: true }) });
const ms = t => { t = Number(t) || 0; return t && t < 1e11 ? t * 1000 : t; };

export class NickZaloDu extends NickZalo {
  constructor(o) { super(o); this.may = o.may; }
  async vao(api) {
    // Có người gửi hoặc rút lời mời kết bạn, hoặc vừa thành bạn bè
    api.listener.on('friend_event', e => { try { this.demLm(e); } catch (x) { this.log(`[${this.acc}] lời mời: ${x.message}`); } if (![0, 1, 2, 3, 4, 6, 7].includes(e?.type)) return; if (e.type === 2 && !e.isSelf) { const u = String(e.data?.fromUid || ''); this.xinAnh([u]); setTimeout(() => this.day('loimoi', { acc: this.acc, ten: this.kho.tenOf(this.acc, u), chu: String(e.data?.message || '').slice(0, 200), moi: true }), this.nghiAnh ? 0 : 2500).unref?.(); } else this.day('loimoi', { acc: this.acc }); if (e.type === 0) this.napBan(String(e.threadId || e.data || '')); });
    await super.vao(api);
  }
  /** Lời mời kết bạn chưa xem, chỉ đếm từ những gì Zalo tự báo, không hỏi thêm Zalo câu nào. Xem trên điện thoại rồi thì thôi. */
  demLm({ type, data, isSelf } = {}) {
    const k = `${this.acc}.lmoi`, L = this.kho.get(k) || []; let M = L; const u = String((typeof data === 'object' ? data?.fromUid : data) || ''), kia = String((typeof data === 'object' && data?.toUid) || '');
    if (type === 2 && !isSelf && /^\d{5,}$/.test(u)) M = [...L.filter(x => x !== u), u].slice(-200); else if (type === 5) M = []; else if ([0, 3, 4, 6].includes(type)) M = L.filter(x => x !== u && x !== kia);
    if (M.length !== L.length || M.some((x, i) => x !== L[i])) { this.kho.set(k, M.length ? M : null); this.bao(); }
  }
  /** Bạn mới thì có ngay một dòng trong danh bạ */
  napBan(uid) { if (!/^\d{5,}$/.test(uid) || uid === this.uid) return; this.xinAnh([uid]); this.kho.setConv({ acc: this.acc, zid: uid, type: 0, name: this.kho.tenOf(this.acc, uid) || 'Chưa rõ tên' }); this.kho.emit('nap'); }
  nhomCua(conv) { const c = this.kho.conv(conv); if (c?.type !== 1 || c.acc !== this.acc) LOI('Đây không phải nhóm'); return c; }
  rieng(conv) { const c = this.kho.conv(conv); if (c?.type !== 0 || c.acc !== this.acc) LOI('Đây không phải tin riêng'); return c; }
  /** Vai của mình trong nhóm: 2 trưởng nhóm, 1 phó nhóm */
  vai(conv) { return this.kho.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(conv, String(this.uid ?? ''))?.vai || 0; }
  async lamMoi(c) { await G(this.napMot([c.zid])); this.kho.emit('nap'); }

  /* ---- bảng tin nhóm: ghi chú, tin ghim, bình chọn, nhắc hẹn ---- */
  /** Bảng tin, mỗi trang 30 mục, mới nhất trước. Trả danh sách, gắn thêm con: còn trang sau. */
  async bang(conv, trang = 1) {
    const { kho, acc } = this, c = this.nhomCua(conv), r = await G(this.noi().getListBoard({ page: Math.max(1, Math.min(200, Number(trang) || 1)), count: 30 }, c.zid)), I = r?.items || [];
    const q = this.vai(conv), nua = (t, id, ai) => ({ id: String(id || ''), t, cua: String(ai || '') === this.uid || q > 0 || undefined }); return Object.assign(I.map(({ boardType: t, data: d }) => { const p = JS(d?.params); return t === 3 ? { ...nua(3, d.poll_id || p.pollId, d.creator), loai: 'Bình chọn', chu: String(d.question || ''), ts: ms(d.created_time), ai: kho.tenOf(acc, d.creator), poll: Number(d.poll_id || p.pollId) || undefined, dong: d.closed ? 1 : undefined, lua: (d.options || []).slice(0, 12).map(x => ({ chu: String(x.content), n: Number(x.votes) || 0 })) } : { ...nua(t === 2 ? 2 : 0, d?.id, d?.creatorId), loai: t === 2 ? 'Tin ghim' : 'Ghi chú', chu: String(p.title || p.msg || p.extra || '') || 'Ảnh hoặc tệp', ts: ms(d?.createTime), ai: String(d?.creatorId) === this.uid ? 'Bạn' : kho.tenOf(acc, d?.creatorId) }; }), { con: I.length >= 30 });
  }
  /** Mã, tên, ảnh của một người để vẽ. Chưa có tên thì để trống, màn hình tự ghi. */
  mat(u) { u = String(u); return { u, t: u === this.uid ? 'Bạn' : this.kho.tenOf(this.acc, u) || '', a: this.kho.anh(this.acc, 'u', u) || undefined }; }
  poll(d) {
    const ten = u => this.mat(u).t || 'Chưa rõ tên'; this.xinAnh([...new Set((d.options || []).flatMap(o => o.voters || []).map(String))]);
    return { id: Number(d.poll_id), hoi: String(d.question || ''), ai: ten(d.creator), cua: String(d.creator) === this.uid, ts: ms(d.created_time), het: ms(d.expired_time), dong: !!d.closed, nhieu: !!d.allow_multi_choices, them: !!d.allow_add_new_option, an: !!d.is_anonymous, kin: !!d.is_hide_vote_preview, n: Number(d.num_vote) || 0, lua: (d.options || []).map(o => ({ id: Number(o.option_id), chu: String(o.content), n: Number(o.votes) || 0, toi: !!o.voted, ai: d.is_anonymous ? [] : (o.voters || []).slice(0, 1000).map(u => this.mat(u)) })) };
  }
  async xemPoll(id) { return this.poll(await G(this.noi().getPollDetail(Number(id)))); }
  async boPoll(id, lua) { await G(this.noi().votePoll(Number(id), lua.map(Number))); return this.xemPoll(id); }
  /** chu: một hay nhiều lựa chọn mới. chon: chọn luôn các lựa chọn vừa thêm. Cái nào đã có sẵn thì bỏ qua. */
  async themLua(id, chu, chon = false) {
    const p = await this.xemPoll(id), co = new Set(p.lua.map(l => l.chu.trim().toLowerCase())), L = [...new Set([].concat(chu ?? []).map(x => String(x).trim().slice(0, 200)).filter(Boolean))], moi = L.filter(x => !co.has(x.toLowerCase())).slice(0, 30); if (!L.length) LOI('Lựa chọn trống'); if (!moi.length) LOI(L.length > 1 ? 'Các lựa chọn này đã có rồi' : 'Lựa chọn này đã có rồi');
    const mot = chon && !p.nhieu; /* chỉ được chọn một: chọn cái mới đầu tiên, bỏ cái cũ */ await G(this.noi().addPollOptions({ pollId: Number(id), options: moi.map((content, i) => ({ content, voted: !!chon && (p.nhieu || !i) })), votedOptionIds: mot ? [] : p.lua.filter(l => l.toi).map(l => l.id) })); return this.xemPoll(id);
  }
  async dongPoll(id) { await G(this.noi().lockPoll(Number(id))); return this.xemPoll(id); }
  async taoPoll(conv, b) {
    const c = this.nhomCua(conv), lua = [...new Set([].concat(b.lua || []).map(x => String(x).trim().slice(0, 200)).filter(Boolean))].slice(0, 30), hoi = String(b.hoi || '').trim().slice(0, 500); if (!hoi) LOI('Chưa ghi câu hỏi'); if (lua.length < 2) LOI('Cần ít nhất 2 lựa chọn khác nhau');
    if (b.het && !(Number(b.het) > Date.now())) LOI('Giờ hết hạn phải sau lúc này');
    const p = this.poll(await G(this.noi().createPoll({ question: hoi, options: lua, expiredTime: Number(b.het) || 0, allowMultiChoices: !!b.nhieu, allowAddNewOption: !!b.them, hideVotePreview: !!b.kin, isAnonymous: !!b.an }, c.zid)));
    if (b.ghim && p.id) { try { await this.ghimMuc(conv, p.id, 3); p.ghim = true; } catch (e) { p.hongGhim = true; this.log(`[${this.acc}] ghim bình chọn mới: ${e.message}`); } } return p; // bình chọn đã gửi rồi, ghim hỏng thì chỉ báo
  }
  async taoGhiChu(conv, chu, ghim) { const c = this.nhomCua(conv); chu = String(chu || '').trim().slice(0, 4000); if (!chu) LOI('Ghi chú trống'); await G(this.noi().createNote({ title: chu, pinAct: !!ghim }, c.zid)); return { ok: true }; }
  /** Nhắc hẹn của Zalo: mọi người trong cuộc trò chuyện đều thấy và được Zalo nhắc */
  async taoHen(conv, b) { const c = this.kho.conv(conv), chu = String(b.chu || '').trim().slice(0, 500), at = Number(b.at); if (!chu) LOI('Chưa ghi nội dung nhắc hẹn'); if (!(at > Date.now())) LOI('Giờ nhắc phải sau lúc này'); await G(this.noi().createReminder({ title: chu, emoji: '⏰', startTime: at, repeat: LAP[b.lap] ?? 0 }, c.zid, c.type)); return { ok: true }; }
  async dsHen(conv) { const c = this.kho.conv(conv), l = await G(this.noi().getListReminder({ page: 1, count: 30 }, c.zid, c.type)); return (Array.isArray(l) ? l : []).map(d => { const u = String(d.creatorUid || d.creatorId || ''); return { id: String(d.reminderId || d.id || ''), chu: String(JS(d.params).title || ''), at: ms(d.startTime), lap: LAPN[d.repeat] || '', ai: u === this.uid ? 'Bạn' : this.kho.tenOf(this.acc, u), cua: u === this.uid, ...(d.responseMem ? { di: Number(d.responseMem.acceptMember) || 0, ko: Number(d.responseMem.rejectMember) || 0, toi: Number(d.responseMem.myResp) || 0 } : {}) }; }).filter(d => d.id); }
  /** Ai nhận lời, ai từ chối một nhắc hẹn của nhóm */
  async traHen(conv, id) { this.nhomCua(conv); const a = this.noi(); if (typeof a.getReminderResponses !== 'function') LOI('Bot đang giữ Zalo này chưa có phần xem ai tham gia nhắc hẹn.'); const r = await G(a.getReminderResponses(String(id))), L = k => (r?.[k] || []).map(u => this.mat(u)); return { di: L('acceptMember'), ko: L('rejectMember') }; }
  async xoaHen(conv, id) { const c = this.kho.conv(conv); await G(this.noi().removeReminder(String(id), c.zid, c.type)); return { ok: true }; }

  /* ---- nhóm ---- */
  /** anh: đường tới tấm ảnh nhóm. Đặt ngay sau khi nhóm có mã, hỏng thì nhóm vẫn lập xong và báo riêng. */
  async taoNhom(ten, uids, anh) {
    uids = [...new Set(uids.map(String).filter(u => /^\d{5,}$/.test(u) && u !== this.uid))].slice(0, 99); if (uids.length < 2) LOI('Nhóm cần ít nhất 2 người khác'); ten = String(ten || '').trim().slice(0, 100);
    const r = await HET(this.noi().createGroup({ name: ten || undefined, members: uids }), 60_000, LAU), id = String(r?.groupId || ''); if (!/^\d+$/.test(id)) LOI('Zalo không trả về mã nhóm mới, mở Zalo trên điện thoại để kiểm tra.');
    const conv = this.kho.setConv({ acc: this.acc, zid: id, type: 1, name: ten || 'Nhóm mới' }); let hongAnh; if (anh) await HET(this.noi().changeGroupAvatar(anh, id), 60_000, LAU).catch(e => { hongAnh = true; this.log(`[${this.acc}] ảnh nhóm mới: ${e.message}`); }); await this.napMot([id]).catch(() => {}); this.kho.emit('nap'); return { conv, hongAnh, loi: (r.errorMembers || []).map(u => this.kho.tenOf(this.acc, u) || String(u)) };
  }
  async themTV(conv, uids) { const c = this.nhomCua(conv), r = await G(this.noi().addUserToGroup(uids.map(String), c.zid)); await this.lamMoi(c).catch(() => {}); return { loi: (r?.errorMembers || []).map(u => this.kho.tenOf(this.acc, u) || String(u)), cho: this.kho.q('SELECT 1 FROM tv WHERE conv=? AND uid=?').get(conv, String(uids[0])) ? 0 : 1 }; }
  /** uid: một người, hoặc một danh sách. Nhiều người mà có người không xoá được thì trả tên họ ở loi. */
  async xoaTV(conv, uid) { const c = this.nhomCua(conv), nhieu = Array.isArray(uid), r = await G(this.noi().removeUserFromGroup(nhieu ? uid.map(String) : String(uid), c.zid)), loi = r?.errorMembers || []; if (loi.length && (!nhieu || loi.length >= uid.length)) LOI(`Zalo không cho xoá ${nhieu && uid.length > 1 ? 'những người này' : 'người này'} khỏi nhóm. Chỉ trưởng nhóm và phó nhóm mới xoá được.`); await this.lamMoi(c).catch(() => {}); return { ok: true, loi: loi.map(u => this.kho.tenOf(this.acc, u) || String(u)) }; }
  async phoNhom(conv, uid, on) { const c = this.nhomCua(conv), a = this.noi(), u = Array.isArray(uid) ? uid.map(String) : String(uid); await G(on ? a.addGroupDeputy(u, c.zid) : a.removeGroupDeputy(u, c.zid)); await this.lamMoi(c).catch(() => {}); return { ok: true }; }
  async truongNhom(conv, uid) { const c = this.nhomCua(conv); await G(this.noi().changeGroupOwner(String(uid), c.zid)); await this.lamMoi(c).catch(() => {}); return { ok: true }; }
  async tenNhom(conv, ten) { const c = this.nhomCua(conv); await G(this.noi().changeGroupName(ten, c.zid)); this.kho.setConv({ acc: this.acc, zid: c.zid, type: 1, name: ten }); }
  async anhNhom(conv, f) { const c = this.nhomCua(conv); await HET(this.noi().changeGroupAvatar(f, c.zid), 60_000, LAU); await this.lamMoi(c).catch(() => {}); return { ok: true }; }
  /** on: true là bật, false là tắt, 'doi' là bỏ link cũ lấy link mới */
  async linkNhom(conv, on) {
    const c = this.nhomCua(conv), a = this.noi(); if (on === false || on === 'doi') await G(a.disableGroupLink(c.zid)); if (on === true || on === 'doi') await G(a.enableGroupLink(c.zid)).catch(e => { if (on === 'doi') LOI(`Link cũ đã bỏ nhưng Zalo chưa cho link mới: ${e.message}. Bấm Bật link mời để thử lại.`); throw e; });
    const r = await G(a.getGroupLinkDetail(c.zid)), link = r?.enabled ? String(r.link || '') : ''; return { bat: !!r?.enabled, link, ...(/^https:\/\//.test(link) ? { qr: qr(link) } : {}), vai: this.vai(conv) };
  }
  /** Những người đang xin vào nhóm. tra: câu trả lời của họ khi nhóm có đặt câu hỏi. */
  async choDuyet(conv) {
    const c = this.nhomCua(conv), { kho, acc } = this, r = await G(this.noi().getPendingGroupMembers(c.zid)), tra = x => (!x ? '' : typeof x === 'string' ? x : [].concat(x.answers ?? x.answer ?? x.content ?? x.msg ?? []).map(y => (typeof y === 'string' ? y : y?.answer ?? y?.content ?? '')).filter(Boolean).join('\n')).slice(0, 500);
    const ds = (r?.users || []).map(u => { const uid = String(u.uid), ten = String(u.dpn || ''); if (ten && !kho.tenOf(acc, uid)) kho.setTen(acc, uid, ten); if (u.avatar) kho.setAnh(acc, 'u', uid, u.avatar); return { uid, name: kho.tenOf(acc, uid) || ten, anh: kho.anh(acc, 'u', uid) || undefined, tra: tra(u.user_submit) || undefined }; }); this.ghiCho(c.id, ds.length); return { ds };
  }
  /** Số người đang xin vào nhóm, nhớ lại để hiện ngay khi mở cột thông tin */
  ghiCho(conv, n) { const k = `cho:${conv}`; if ((this.kho.get(k) || 0) === n) return false; this.kho.set(k, n || null); return true; }
  /** hong: những người Zalo không duyệt được, kèm lý do */
  async duyet(conv, uids, on) {
    const c = this.nhomCua(conv); uids = uids.map(String).filter(u => /^\d{5,}$/.test(u)); if (!uids.length) LOI('Chưa chọn ai'); const r = await G(this.noi().reviewPendingMemberRequest({ members: uids, isApprove: !!on }, c.zid)) || {}, LY = { 166: 'mình không có quyền duyệt', 170: 'đã rút lời xin hoặc người khác đã duyệt', 178: 'đã ở trong nhóm' };
    const hong = uids.filter(u => Number(r[u]) > 0).map(u => ({ ten: this.kho.tenOf(this.acc, u) || u, ly: LY[r[u]] || `mã ${r[u]}` })); this.ghiCho(conv, Math.max(0, (this.kho.get(`cho:${conv}`) || 0) - uids.length)); this.day('chovao', { conv }); await this.lamMoi(c).catch(() => {}); if (hong.length === uids.length && Number(r[uids[0]]) === 166) LOI('Chỉ trưởng nhóm và phó nhóm duyệt được người vào nhóm.'); return { ok: true, hong };
  }
  async roiNhom(conv, im) { const c = this.nhomCua(conv); if (this.vai(conv) === 2) LOI('Đang là trưởng nhóm. Chuyển quyền trưởng nhóm cho người khác rồi mới rời được.'); await G(this.noi().leaveGroup(c.zid, !!im)); this.kho.q('UPDATE conv SET an=?,ghim=0 WHERE id=?').run(Date.now(), c.id); this.kho.q('DELETE FROM tv WHERE conv=? AND uid=?').run(c.id, this.uid); this.kho.emit('nap'); return { ok: true }; }
  async xemLink(link) { if (!/^https:\/\/zalo\.me\/g\/[\w-]+$/.test(link)) LOI('Link nhóm có dạng https://zalo.me/g/...'); const r = await G(this.noi().getGroupLinkInfo({ link })); return { ten: String(r?.name || ''), mota: String(r?.desc || '').slice(0, 500), n: Number(r?.totalMember) || 0, duyet: !!r?.setting?.joinAppr, conv: this.kho.q('SELECT id FROM conv WHERE id=?').get(`${this.acc}:1:${r?.groupId}`)?.id }; }
  async vaoLink(link) { await this.xemLink(link); await G(this.noi().joinGroupLink(link)); setTimeout(() => this.napTen().catch(() => {}), 2000).unref?.(); return { ok: true }; }
  /** 0 là không tự xoá, còn lại tính bằng ngày: 1, 7, 14 */
  async tuXoa(conv, ngay) { const c = this.kho.conv(conv); if (![0, 1, 7, 14].includes(ngay)) LOI('Chỉ có 1, 7 hoặc 14 ngày'); await G(this.noi().updateAutoDeleteChat(ngay * 864e5, c.zid, c.type)); this.txCu = null; return { ngay }; }
  /** Cuộc đang bật tin tự xoá thì tin gửi từ app cũng mang đúng hạn đó, như gửi từ điện thoại. Hỏi Zalo cả danh sách một lần rồi nhớ 10 phút; hỏi chưa được thì gửi như thường, không bắt tin phải đợi. */
  async hanTuXoa(c) {
    const cu = this.txCu; if (!cu || Date.now() - cu.luc > 6e5) this.txCu = { luc: Date.now(), p: HET(Promise.resolve().then(() => this.noi().getAutoDeleteChat?.()), 4000, LAU).then(r => new Map((r?.convers || []).map(x => [`${x.isGroup ? 1 : 0}:${x.destId}`, Number(x.ttl) || 0])), () => cu?.p || new Map()) };
    return (await this.txCu.p).get(`${c.type}:${c.zid}`) || undefined;
  }
  async dangTuXoa(conv) { const c = this.kho.conv(conv), r = await G(this.noi().getAutoDeleteChat()); const x = (r?.convers || []).find(x => String(x.destId) === c.zid && !!x.isGroup === (c.type === 1)); return { ngay: Math.round((Number(x?.ttl) || 0) / 864e5) }; }

  /* ---- người ---- */
  /** Tìm người bằng số điện thoại. Zalo có giới hạn số lần tìm, nên số của bạn bè thì khỏi hỏi, còn lại hỏi rồi thì nhớ một lúc. cat: cất số lại cho người vừa tìm ra (lib/so-dt.mjs). */
  async timSdt(s, { cat = true } = {}) {
    const k = sdt(s); if (!k) LOI('Số điện thoại chưa đúng, ví dụ 0903 456 789'); const so = k.replace(/^84/, '0'), a = this.noi(), ban = [...this.sdtBan || []].find(x => x[1] === so)?.[0]; if (ban) return { ...await this.nguoi(ban), sdt: so };
    const nho = this.nhoSdt ??= new Map(), co = nho.get(k); let u = co && Date.now() - co.luc < (co.u ? 36e5 : 6e5) ? co.u : undefined;
    if (u === undefined) { u = await G(a.findUser(k)).catch(e => { if (Number(e?.code) === 216) return null; this.log(`[${this.acc}] tìm số điện thoại: ${e.message}${e.code ? ` (mã ${e.code})` : ''}`); throw e.code ? Object.assign(new Error(`Zalo báo: ${e.message}`), { code: e.code }) : e; }); if (!/^\d+$/.test(u?.uid || '')) u = null; if (nho.size > 500) nho.clear(); nho.set(k, { u: u && { uid: String(u.uid), ten: u.display_name || u.zalo_name, anh: u.avatar }, luc: Date.now() }); u = nho.get(k).u; }
    if (!u) { const cu = this.kho.soDt?.aiCo(so, this.maNick, this.acc); /* người này vừa tắt cho tìm bằng số, mà app đã cất số của họ từ trước */ if (cu) return { ...await this.nguoi(cu), sdt: so }; LOI('Không có ai dùng Zalo với số này, hoặc người đó không cho tìm bằng số điện thoại.'); }
    if (cat) this.giuSo(u.uid, so, 'tim'); return { ...await this.nguoi(u.uid, u.ten, u.anh), sdt: so };
  }
  /** Người có số điện thoại chứa đoạn số đang gõ: bạn bè đang hiện số, rồi tới số app đã cất (dấu 1 ở cuối) */
  banTheoSo(s) { const k = String(s).replace(/\D/g, '').replace(/^84(?=\d{3})/, '0'); if (k.length < 5) return []; const l = [...this.sdtBan || []].filter(x => x[1].includes(k)).slice(0, 20), co = new Set(l.map(x => x[0])); for (const [u, so] of this.kho.soDt?.tim(k, this.acc, this.maNick) || []) if (!co.has(u) && u !== this.uid) { co.add(u); l.push([u, so, 1]); } return l; }
  /** Ghi nhận một người ngoài danh bạ để mở được cuộc trò chuyện với họ */
  async nguoi(uid, ten, anh) { const { kho, acc } = this; if (ten && !kho.tenOf(acc, uid)) kho.setTen(acc, uid, ten); if (anh) kho.setAnh(acc, 'u', uid, anh); const t = await G(this.noi().getFriendRequestStatus(uid)).catch(() => null); return { uid, ten: kho.tenOf(acc, uid) || ten || 'Chưa rõ tên', anh: kho.anh(acc, 'u', uid), ...quanHeZ(t), me: uid === this.uid }; }
  moRieng(uid) { const { kho, acc } = this; if (!/^\d{5,}$/.test(uid)) LOI('Không mở được'); return { conv: kho.setConv({ acc, zid: uid, type: 0, name: kho.tenOf(acc, uid) }) }; }
  async loiMoi() {
    const a = this.noi(), { kho, acc } = this, [r, g] = await Promise.all([G(a.getFriendRecommendations()), G(a.getSentFriendRequest()).catch(() => ({}))]), ra = (d, chu, ts) => { const uid = String(d.userId), ten = d.displayName || d.zaloName; if (ten && !kho.tenOf(acc, uid)) kho.setTen(acc, uid, ten); kho.setAnh(acc, 'u', uid, d.avatar); return { uid, ten: ten || 'Chưa rõ tên', anh: kho.anh(acc, 'u', uid), chu: String(chu || '').slice(0, 300), ts: ms(ts), sdt: this.soCua(uid) || undefined }; };
    if (kho.get(`${acc}.lmoi`)) { kho.set(`${acc}.lmoi`, null); this.bao(); } return { nhan: (r?.recommItems || []).map(x => x.dataInfo).filter(d => d?.recommType === 2).map(d => ra(d, d.recommInfo?.message, d.recommTime)), gui: Object.values(g || {}).filter(d => d?.userId).map(d => ra(d, d.fReqInfo?.message, d.fReqInfo?.time)) };
  }
  async ketBan(uid, viec, loi = '') {
    const a = this.noi(); uid = String(uid); if (!/^\d{5,}$/.test(uid)) LOI('Không rõ người này');
    if (viec === 'gui') await G(a.sendFriendRequest(String(loi).slice(0, 150), uid)); else if (viec === 'nhan') await G(a.acceptFriendRequest(uid)); else if (viec === 'tuchoi') await G(a.rejectFriendRequest(uid)); else if (viec === 'rut') await G(a.undoFriendRequest(uid)); else if (viec === 'huy') await G(a.removeFriend(uid)); else if (viec === 'chan') await G(a.blockUser(uid)); else if (viec === 'bochan') await G(a.unblockUser(uid)); else LOI('Không có việc này');
    if (['nhan', 'tuchoi', 'chan'].includes(viec)) this.demLm({ type: 4, data: { toUid: uid } }); if (viec === 'nhan') { this.moRieng(uid); this.kho.emit('nap'); } return { ok: true, ...(viec === 'gui' ? { sdt: this.soCua(uid) || undefined } : {}) };
  }
  async quanHe(conv) { const c = this.rieng(conv), t = await G(this.noi().getFriendRequestStatus(c.zid)); const sdt = this.sdtBan?.get(c.zid) || ''; const giu = this.kho.soDt?.cua(c.id).filter(g => g.so !== soZalo(sdt)); return { ...quanHeZ(t), sdt, giu: giu?.length ? giu : undefined }; }

  /* ---- tin ---- */
  /** Xoá ở phía mình: người khác vẫn thấy, app vẫn giữ chữ */
  async xoaMinh(r) { const m = this.goc(r); await G(this.noi().deleteMessage({ data: { cliMsgId: m.cli, msgId: m.msgId, uidFrom: m.self ? this.uid : m.uid }, threadId: m.c1.zid, type: m.c1.type }, true)); return { ok: true }; }
  /** Trưởng nhóm và phó nhóm xoá tin của người khác với cả nhóm */
  async xoaChung(r) { const m = this.goc(r); if (m.self || m.c1.type !== 1 || !this.vai(m.conv)) LOI('Chỉ trưởng nhóm hoặc phó nhóm xoá được tin của người khác'); await G(this.noi().deleteMessage({ data: { cliMsgId: m.cli, msgId: m.msgId, uidFrom: m.uid }, threadId: m.c1.zid, type: 1 }, false)); this.daXoa(m.id); return { ok: true }; }
  /** Chuyển tiếp ghi âm, video: link Zalo của tin gốc còn sống và đúng cỡ thì gửi lại chính link đó, như Zalo tự chuyển tiếp. Không thì trả null để tải tệp lên lại. */
  async linkGoc(r, loai, size) {
    const m = r && this.tep && this.kho.q('SELECT conv,x FROM msg WHERE r=? AND kind=?').get(Number(r), loai); if (m?.conv[0] !== 'z') return null; const x = JSON.parse(m.x);
    for (const url of new Set([x.href, x.alt])) if (url && this.tep.choPhepFn(url)) try { const s = await this.tep.fetchFn(url, { method: 'HEAD', signal: AbortSignal.timeout(10_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } }); if (s.ok && size > 0 && Number(s.headers.get('content-length')) === size) return { url, x }; } catch { /* link đã hết hạn */ }
    return null;
  }
  /** Zalo từ chối hẳn (có mã lỗi) thì chắc chắn tin chưa đi, làm cách khác được. Quá giờ hay đứt mạng thì chưa chắc, phải báo người dùng. */
  tuChoi(e, viec) { if (!Number.isFinite(Number(e?.code ?? NaN))) throw e; this.log(`[${this.acc}] chuyển tiếp ${viec} bằng link gốc: Zalo báo ${e.code} ${e.message}, tải lên lại`); return null; }
  /** Gửi video bằng link gốc. Trả false nếu không làm được, khi đó video đi như một tệp. */
  async guiPhim(c, t, tu, chu = '', ttl) {
    const a = this.noi(), g = a.sendVideo && await this.linkGoc(tu, 'video', t.size), hinh = g?.x.thumb; if (!hinh || !this.tep.choPhepFn(hinh)) return false; let co = null;
    try { const s = await this.tep.fetchFn(hinh, { signal: AbortSignal.timeout(10_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } }); if (!s.ok || Number(s.headers.get('content-length')) > 8e6) { await s.body?.cancel(); return false; } co = coAnh(Buffer.from(await s.arrayBuffer())); } catch { return false; }
    let p = {}; try { p = JSON.parse(JSON.parse(this.kho.q('SELECT c FROM goc WHERE r=?').get(tu)?.c || '{}').params || '{}'); } catch { /* tin cũ không giữ bản gốc */ } let w = Number(p.video_width) || 0, h = Number(p.video_height) || 0; if (!w || !h) { if (!co) return false; [w, h] = [co.width, co.height]; } else if (co && (w > h) !== (co.width > co.height)) [w, h] = [h, w]; // quay dọc mà ghi cỡ ngang
    const s = await HET(a.sendVideo({ videoUrl: g.url, thumbnailUrl: hinh, duration: g.x.dur || 0, width: w, height: h, msg: chu, ttl }, c.zid, c.type), 60_000, 'Zalo không trả lời, chưa chắc video đã đi. Xem lại trên điện thoại trước khi gửi lại.').catch(e => this.tuChoi(e, 'video')); if (!s) return false;
    this.ghi(c.id, s.msgId, { kind: 'video', text: chu, x: { href: g.url, thumb: hinh, size: t.size, dur: g.x.dur } }, t); return true;
  }
  /** Video vừa quay hay vừa chọn: đưa video cùng một ảnh bìa lên kho tệp của Zalo rồi gửi thành video xem được ngay trong khung chat. Trả false khi không làm được mà biết chắc tin chưa đi, lúc đó video đi như một tệp. */
  async guiPhimMoi(c, t, chu, { ttl, tinHieu } = {}) {
    const a = this.noi(); if (typeof a.sendVideo !== 'function' || typeof a.uploadAttachment !== 'function') return false; const p = await xemPhim(t.path), tam = []; if (p?.ma !== 'h264') return false; // kiểu nén khác thì nhiều máy nhận không phát được
    let v, h; try {
      let f = t.path; if (!/\.mp4$/i.test(f)) { f = `${path.dirname(t.path)}.mp4`; tam.push(f); if (!await sangMp4(t.path, f)) return false; } const bia = `${path.dirname(t.path)}.bia.jpg`; tam.push(bia); fs.writeFileSync(bia, p.bia, { mode: 0o600 });
      const [b] = await HET(a.uploadAttachment(bia, c.zid, c.type), 60_000, LAU) || []; h = b?.hdUrl || b?.normalUrl || b?.thumbUrl; if (!h) return false; if (tinHieu?.aborted) LOI('Đã huỷ'); const [u] = await HET(a.uploadAttachment(f, c.zid, c.type), 240_000, LAU) || []; v = u?.fileUrl; if (!v) return false;
    } catch (e) { if (tinHieu?.aborted) throw e; this.log(`[${this.acc}] video ${(t.size / 1e6).toFixed(1)} MB: đưa lên Zalo chưa được (${e.message}), gửi ở dạng tệp`); return false; } finally { for (const f of tam) fs.rmSync(f, { force: true }); }
    if (tinHieu?.aborted) LOI('Đã huỷ'); const dur = Math.round(p.giay * 1000), s = await HET(a.sendVideo({ videoUrl: v, thumbnailUrl: h, duration: dur, width: p.w, height: p.h, msg: chu, ttl }, c.zid, c.type), 60_000, 'Zalo không trả lời, chưa chắc video đã đi. Xem lại trên điện thoại trước khi gửi lại.').catch(e => { if (!Number.isFinite(Number(e?.code ?? NaN))) throw e; this.log(`[${this.acc}] gửi video: Zalo báo ${e.code} ${e.message}, gửi ở dạng tệp`); return null; }); if (!s) return false;
    this.ghi(c.id, s.msgId, { kind: 'video', text: chu, x: { href: v, thumb: h, size: t.size, dur } }, t); return true;
  }
  /** Địa chỉ web trong tin: hỏi Zalo tên trang, mô tả và ảnh, nhớ 10 phút. Trả null khi trang không có gì để xem trước. */
  async doLink(url) {
    const N = this.nhoLink ??= new Map(), co = N.get(url); if (co && Date.now() - co.luc < 6e5) return co.p; const a = this.noi(); if (typeof a.parseLink !== 'function') return null; if (N.size > 200) N.clear();
    const p = HET(Promise.resolve(a.parseLink(url)), 8000, LAU).then(r => { const d = r?.data || {}, ten = String(d.title || '').trim(), hinh = /^https:/.test(d.thumb || '') ? d.thumb : ''; return ten || hinh ? { url, href: String(d.href || url), ten: ten.slice(0, 300), mota: String(d.desc || '').trim().slice(0, 300), src: String(d.src || '').slice(0, 80), hinh } : null; }); N.set(url, { luc: Date.now(), p }); p.catch(() => N.delete(url)); return p;
  }
  /** Gửi chữ kèm khung xem trước của địa chỉ web. Trả false khi Zalo không nhận, lúc đó chữ đi như thường. */
  async guiLink(c, chu, url, ttl) {
    const a = this.noi(), d = typeof a.sendLink === 'function' && await this.doLink(url).catch(() => null); if (!d) return false;
    const s = await HET(a.sendLink({ msg: chu, link: url, ttl }, c.zid, c.type), 60_000, 'Zalo không trả lời, chưa chắc tin đã đi. Xem lại trên điện thoại trước khi gửi lại.').catch(e => { if (!Number.isFinite(Number(e?.code ?? NaN))) throw e; this.log(`[${this.acc}] gửi kèm khung xem trước: Zalo báo ${e.code} ${e.message}, gửi chữ thường`); return null; }); if (!s) return false;
    const { kind, text, x } = docTin({ title: chu, description: d.mota, href: d.href, thumb: d.hinh, params: JSON.stringify({ mediaTitle: d.ten, src: d.src }) }, 'chat.recommended'); this.ghi(c.id, s.msgId, { kind, text, x }); return true;
  }
  /** Báo cho bên kia thấy mình đang soạn tin, màn hình gọi tối đa 5 giây một lần */
  async dangGo(conv) { const a = this.api, c = this.kho.conv(conv); if (c && typeof a?.sendTypingEvent === 'function') await G(a.sendTypingEvent(c.zid, c.type)); }
  /** tu: số của tin gốc nếu đây là chuyển tiếp */
  async guiThoai(c, t, giay, tu, ttl) {
    const g = await this.linkGoc(tu, 'voice', t.size), CHUA = 'Zalo không trả lời, chưa chắc tin thoại đã đi. Xem lại trên điện thoại trước khi gửi lại.', goc = tu && JSON.parse(this.kho.q('SELECT x FROM msg WHERE r=?').get(tu)?.x || '{}').dur, dur = goc || giay * 1000;
    if (g) { const s = await HET(this.noi().sendVoice({ voiceUrl: g.url, ttl }, c.zid, c.type), 60_000, CHUA).catch(e => this.tuChoi(e, 'ghi âm')); if (s) { this.ghi(c.id, s.msgId, { kind: 'voice', text: '', x: { href: g.url, dur } }, t); return; } }
    const a = this.noi(), f = path.join(path.dirname(t.path), 'thoai.m4a'); if (path.basename(t.path) !== 'thoai.m4a') { if (!this.may) LOI('Máy chủ chưa đổi được ghi âm'); await this.may.m4a(t.path, `${path.dirname(t.path)}.m4a`); fs.rmSync(t.path, { force: true }); fs.renameSync(`${path.dirname(t.path)}.m4a`, f); }
    const up = await HET(a.uploadAttachment(f, c.zid, c.type), 120_000, LAU), url = up?.[0]?.fileUrl; if (!url) LOI('Zalo không nhận tệp ghi âm'); const s = await HET(a.sendVoice({ voiceUrl: url, ttl }, c.zid, c.type), 60_000, CHUA);
    this.ghi(c.id, s?.msgId, { kind: 'voice', text: '', x: { dur } }, { ...t, name: 'thoai.m4a', path: f, size: fs.statSync(f).size });
  }

  /* ---- chép từ Zalo về app ---- */
  /** Mã của tin nhanh là id trong câu trả lời, chỉ lúc sửa và xoá Zalo mới gọi nó là itemId */
  async mauZalo() { const r = await G(this.noi().getQuickMessageList()); return (r?.items || []).map(x => ({ id: Number(x.id ?? x.itemId) || 0, tat: x.keyword, chu: typeof x.message === 'string' ? x.message : x.message?.title, hinh: (x.media?.items || []).map(m => m.hdUrl || m.normalUrl || m.rawUrl || m.thumbUrl).filter(u => typeof u === 'string' && /^https:/.test(u)) })); }
  /** Ghi được tin nhanh lên Zalo không. Zalo nối qua bot thì tuỳ bot đã mở cổng cho việc này chưa. */
  get coMauZalo() { return this.tt?.st === 'ok' && typeof this.api?.addQuickMessage === 'function' && typeof this.api.updateQuickMessage === 'function'; }
  /** Tin nhanh này đang nằm đâu trong danh sách trên Zalo: theo mã đã nhớ, mã đó không còn (xoá trên điện thoại rồi thêm lại) thì theo từ gõ tắt */
  timMau(L, tat, ma) { return (Number(ma) && L.find(m => m.id === Number(ma))) || L.find(m => m.id && tuTat(m.tat) === tat); }
  /** ma: mã của tin này trên Zalo nếu đã có. layHinh(các ảnh trên Zalo): gọi khi trong app thiếu ảnh của tin này, vì sửa mà không kèm ảnh là Zalo bỏ luôn ảnh. Trả mã trên Zalo. */
  async luuMauZalo({ tat, chu, hinh, layHinh }, ma) {
    const a = this.noi(), lo = p => HET(Promise.resolve(p), 60_000, LAU), cu = this.timMau(await this.mauZalo(), tat, ma), n = cu?.hinh.length || 0; if (n > 1 && (hinh || layHinh)) LOI(`trên Zalo tin này có ${n} ảnh, app chỉ đưa lên được một ảnh nên không sửa kẻo mất ảnh. Sửa trên điện thoại giúp`);
    if (n && layHinh) hinh = await layHinh(cu.hinh); const b = { keyword: tat, title: chu, ...(hinh ? { media: hinh } : {}) }; if (cu) { await lo(a.updateQuickMessage(b, cu.id)); return cu.id; }
    const r = await lo(a.addQuickMessage(b)), i = r?.item || r; return Number(i?.id ?? i?.itemId) || this.timMau(await this.mauZalo().catch(() => []), tat)?.id || 0;
  }
  async xoaMauZalo(ma, tat) { const m = this.timMau(await this.mauZalo(), tat, ma); if (m) await G(this.noi().removeQuickMessage([m.id])); }
  /** Nhãn phân loại: Zalo đọc và ghi cả danh sách một lần, xem lib/nhan.mjs */
  async layNhan() { return G(this.noi().getLabels()); }
  async datNhan(labelData, version) { return G(this.noi().updateLabels({ labelData, version })); }
}
