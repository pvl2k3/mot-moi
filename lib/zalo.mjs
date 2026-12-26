// Nối một nick Zalo bằng mã QR (zca-js). Chỉ dùng cho nick KHÔNG chạy bot zalo-tg.
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { docTin, coAnh, dinhDang, khungTrich, laBao } from './norm.mjs';
import { keo } from './dongbo.mjs';
import { canhSong, latToi } from './bu.mjs';
import { daDoc, dauTep } from './gop-tin.mjs';
import { cauNhom, coRaVao } from './bao-nhom.mjs';
import { MUC, byte, chia, vua } from '../public/tach.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SO = n => n.toLocaleString('vi-VN'), NGU = ms => new Promise(r => setTimeout(r, ms)), NGHI = () => new Promise(r => setImmediate(r)), NGHEN = /vượt quá số request|too many request|rate.?limit/i;
const LOAI = { 1: 'webchat', 31: 'chat.voice', 32: 'chat.photo', 36: 'chat.sticker', 38: 'chat.recommended', 43: 'chat.location.new', 44: 'chat.video.msg', 46: 'share.file', 49: 'chat.gif' };
/** Loại tin theo cách gọi của Zalo, để trích dẫn khi không còn mã gốc */
const TRICH = { text: 'webchat', photo: 'chat.photo', file: 'share.file', video: 'chat.video.msg', voice: 'chat.voice', sticker: 'chat.sticker', link: 'chat.recommended', card: 'chat.recommended', loc: 'chat.location.new' };
/** Phần định dạng mà mọi tin chữ của Zalo đều mang theo. Trích dẫn tin chữ trong nhóm mà thiếu nó thì Zalo từ chối (mã 114). */
const EXT = { color: 0, size: 0, type: 0, subType: 0, ext: '{"shouldParseLinkOrContact":0}' };
/** Dựng lại nội dung gốc của một tin từ những gì app đã lưu, để khung trích dẫn bên người nhận có ảnh nhỏ và tên tệp */
const noiDung = m => {
  const x = JSON.parse(m.x || '{}'), C = (o, p) => ({ title: '', description: '', href: '', thumb: '', childnumber: 0, action: '', params: JSON.stringify(p || {}), type: '', ...o });
  switch (m.kind) {
    case 'photo': return C({ title: m.text, href: x.alt || x.href || '', thumb: x.thumb || x.href || '' }, { hd: x.href || '', width: x.w || 0, height: x.h || 0 });
    case 'file': return C({ title: x.name || m.text, href: x.href || '' }, { fileSize: String(x.size || 0), fileExt: (/\.([^.]+)$/.exec(x.name || '')?.[1] || '').toLowerCase() });
    case 'video': return C({ description: m.text, href: x.href || '', thumb: x.thumb || '' }, { duration: x.dur || 0, fileSize: x.size || 0 });
    case 'voice': return C({ href: x.href || '' }, { m4a: x.href || '', duration: x.dur || 0 });
    case 'sticker': return { id: x.sid || 0, catId: x.cat || 0, type: x.st || 7 };
    case 'loc': return C({ title: m.text, href: x.url || '' });
    case 'card': return C({ title: m.text, description: JSON.stringify(x.phone ? { phone: x.phone } : {}), thumb: x.hinh || '', action: 'recommened.user', params: x.uid || '' });
    default: return C({ title: m.text, description: x.mota || '', href: x.url || '', thumb: x.hinh || '', action: 'recommened.link' });
  }
};
const CHUACHAC = 'Zalo không trả lời, chưa chắc tin đã đi. Xem lại trên điện thoại trước khi gửi lại.', CHEDAI = /quá dài|too long/i;
/** Tên được nhắc, kiểu chữ và dấu quan trọng của một phần chữ: kemChu là dạng gửi Zalo, dauChu là dạng app cất */
const kemChu = (p, khan) => ({ ...(p.nhac.length ? { mentions: p.nhac } : {}), ...(p.st.length ? { styles: p.st.map(([start, len, k]) => ({ start, len, st: k })) } : {}), ...(khan ? { urgency: khan } : {}) });
const dauChu = (p, khan) => ({ ...(p.nhac.length ? { tag: p.nhac.map(m => [m.pos, m.len, ...(/^\d{5,}$/.test(m.uid || '') ? [String(m.uid)] : [])]) } : {}), ...(p.st.length ? { st: p.st } : {}), ...(khan ? { khan } : {}) });
/** Trên mức này thì tải lên từng khúc, dưới mức này để zca-js gửi như trước */
const TEP_LON = 50 * 1048576;
/** Nghỉ giữa các lần tự đăng nhập lại */
const NGHI_VAO = [15_000, 60_000, 180_000, 600_000];
const LY = { 3000: 'Có nơi khác vừa mở Zalo Web hoặc Zalo máy tính bằng nick này nên app bị ngắt.', 3003: 'Zalo đã ngắt phiên này.' };
const TUY = { selfListen: true, checkUpdate: false, logging: false, imageMetadataGetter: async p => { const b = await fs.promises.readFile(p), k = coAnh(b); return k && { ...k, size: b.length }; } };
export const HET = (p, ms, loi) => { let t; return Promise.race([p, new Promise((_, ko) => { t = setTimeout(() => ko(new Error(loi)), ms); t.unref?.(); })]).finally(() => clearTimeout(t)); };
export const JS = o => { if (o && typeof o === 'object') return o; try { return JSON.parse(o) ?? {}; } catch { return {}; } };
const LYDB = { 6: 'Trên điện thoại đã bấm từ chối đồng bộ. Bấm Lấy tin cũ để thử lại.', 7: 'Đồng bộ đã bị huỷ trên điện thoại. Bấm Lấy tin cũ để thử lại.', 8: 'Điện thoại đang bận đồng bộ chỗ khác. Đợi vài phút rồi thử lại.', 9: 'Điện thoại sắp hết bộ nhớ nên không đồng bộ được.', 10: 'Điện thoại đã đăng xuất nick này nên không lấy được tin cũ.',
  im: 'Đã gửi yêu cầu nhưng điện thoại không trả lời. Kiểm tra ba thứ rồi thử lại: điện thoại đang đăng nhập đúng nick này, có mạng, và Zalo trên điện thoại là bản mới nhất. Nhớ mở sẵn Zalo trên màn hình trước khi bấm.', ngu: 'Zalo trên điện thoại vẫn chạy ngầm nên không gửi tin được. Mở hẳn Zalo lên màn hình rồi thử lại.', lau: 'Chưa thấy bấm đồng ý trên điện thoại sau 3 phút nên app dừng. Mở sẵn Zalo rồi thử lại.', dut: 'Điện thoại ngừng gửi giữa chừng. Giữ Zalo mở trên màn hình rồi thử lại.', mang: 'Mất kết nối với Zalo giữa chừng. Đợi vài phút rồi thử lại.',
  moi: 'Zalo vừa đổi cách mã hoá tin đồng bộ, app chưa đọc được kiểu mới nên chưa gửi gì sang điện thoại. Phải cập nhật app, bấm lại cũng không được. Tin mới vẫn về bình thường.', ma: 'Điện thoại có gửi tin nhưng app không giải mã được. Phải sửa app, báo lỗi ở trang GitHub của app.' };

export class NickZalo {
  constructor({ kho, khoa, acc, log = console.log, bao = () => {}, day = () => {}, tep = null, khiVao = null, tuyKin = {}, thu = () => import('zca-js') }) { Object.assign(this, { kho, khoa, acc, log, bao, day, tep, khiVao, tuyKin, thu }); this.tt = { st: 'chua' }; }
  dat(tt) { this.tt = { ...tt, luc: Date.now() }; this.bao(); }
  get cfg() { const r = this.kho.q('SELECT cfg FROM acc WHERE id=?').get(this.acc); try { return this.khoa.mo(r?.cfg); } catch { return null; } }
  luu(o) { this.kho.q('UPDATE acc SET cfg=?, src=? WHERE id=?').run(o ? this.khoa.goi(o) : '', o ? 'qr' : '', this.acc); }

  /** Đăng nhập lại bằng phiên đã cất. Lỗi mạng thì thử hoài tới khi được. Zalo từ chối thì thử thêm vài lần nữa rồi mới bắt quét mã, vì có lúc Zalo từ chối nhầm. */
  async khoiDong() {
    const c = this.cfg, lan = this.lanVao = (this.lanVao || 0) + 1; clearTimeout(this.hen); if (!c?.cookie) return; const cu = () => this.tat || this.dangQR || lan !== this.lanVao;
    try { this.dat({ st: 'noi' }); const { Zalo } = await this.thu(), api = await HET(new Zalo(TUY).login({ cookie: c.cookie, imei: c.imei, userAgent: c.userAgent }), this.choVao ?? 60_000, 'Zalo không trả lời'); if (cu()) return; this.truotVao = this.biTuChoi = 0; await this.vao(api); } catch (e) {
      if (cu()) return; const tuChoi = e?.name === 'ZcaApiError' && !/^Failed to fetch/.test(e.message), n = this.truotVao = (this.truotVao || 0) + 1, ky = String(e?.message || e).slice(0, 200); if (tuChoi) this.biTuChoi = (this.biTuChoi || 0) + 1;
      const thoi = this.biTuChoi > 3, sau = (this.nghiVao || NGHI_VAO)[Math.min(n, 4) - 1]; this.log(`[${this.acc}] đăng nhập lại hỏng lần ${n}: ${ky}${thoi ? '. Phải quét mã lại' : `. Thử lại sau ${Math.round(sau / 1000)} giây`}`);
      if (thoi) { this.truotVao = this.biTuChoi = 0; this.dat({ st: 'loi', loi: 'Không đăng nhập lại được, cần quét mã QR lại.', ky }); return; } this.dat({ st: 'dut', loi: `${tuChoi ? 'Zalo chưa cho vào lại' : 'Chưa nối được tới Zalo'}. App tự thử lại.`, ky }); this.hen = setTimeout(() => this.khoiDong(), sau); this.hen.unref?.();
    }
  }

  async qr() {
    if (this.dangQR) return; this.dangQR = true; clearTimeout(this.hen); this.dat({ st: 'qr' });
    try {
      const m = await this.thu(), T = m.LoginQRCallbackEventType; let moi = null;
      const api = await new m.Zalo(TUY).loginQR({ userAgent: UA }, e => {
        if (e.actions?.abort) this.huyQR = e.actions.abort;
        if (e.type === T.QRCodeGenerated) this.dat({ st: 'qr', anh: `data:image/png;base64,${e.data.image}`, het: Date.now() + 100_000 });
        else if (e.type === T.QRCodeScanned) this.dat({ st: 'quet', ten: e.data.display_name });
        else if (e.type === T.QRCodeExpired) e.actions.abort();
        else if (e.type === T.QRCodeDeclined) { this.tuChoi = true; e.actions.abort(); }
        else if (e.type === T.GotLoginInfo) moi = { cookie: e.data.cookie, imei: e.data.imei, userAgent: e.data.userAgent };
      });
      const uid = String(api.getOwnId());
      // Chốt an toàn: đúng nick đang chạy bot thì dừng ngay, không mở đường nhận tin nên bot không bị đá ra.
      if (uid && uid === String(this.kho.get('bot.self') || '')) { this.dat({ st: 'loi', loi: 'Nick này đang chạy bot zalo-tg nên app dừng lại, không nối. Tin của nick này đã có trong app rồi. Hãy quét bằng nick khác.' }); return; }
      // Zalo chỉ cho mỗi nick một phiên Web: nối cùng một nick vào hai ô thì hai bên đá nhau liên tục
      const kia = this.kho.accs().find(a => a.kind === 'zalo' && a.id !== this.acc && a.src === 'qr' && this.kho.get(`${a.id}.uid`) === uid); if (uid && kia) { this.dat({ st: 'loi', loi: `Nick này đang nối trong app rồi. Hãy quét bằng nick khác.` }); return; }
      if (moi) this.luu(moi);
      await this.vao(api);
    } catch (e) {
      const tc = this.tuChoi; this.tuChoi = false;
      this.dat({ st: 'loi', loi: tc ? 'Bạn đã bấm từ chối trên điện thoại.' : /Abort/i.test(e?.constructor?.name + e?.message) ? 'Mã QR đã hết hạn. Bấm Nối để lấy mã mới.' : 'Không đăng nhập được Zalo.', ky: String(e?.message || '').slice(0, 200) });
    } finally { this.dangQR = false; this.huyQR = null; }
  }

  async vao(api) {
    const { kho, acc } = this; this.api = api; this.uid = String(api.getOwnId());
    kho.set(`${acc}.uid`, this.uid);
    try { const i = await api.fetchAccountInfo(), n = i?.profile?.displayName || i?.displayName; if (n) kho.q('UPDATE acc SET who=? WHERE id=?').run(String(n), acc); kho.setAnh(acc, 'u', this.uid, i?.profile?.avatar || i?.avatar); } catch { /* không cần */ }
    const L = api.listener; try { this.khiVao?.(api); } catch (e) { this.log(`[${acc}] phần gọi: ${e.message}`); }
    L.on('message', m => { try { this.nhan(m, true); } catch (e) { this.log(`[${acc}] ${e.message}`); } });
    L.on('old_messages', (ms, loai) => { let n = 0; const C = new Set(); const tu = this.mocBu?.[loai]?.ts, moi = m => tu > 0 && Number(m.data?.ts) > Math.max(tu, Date.now() - 864e5); /* tin tới trong lúc đứt thì vẫn là tin chưa đọc */ kho.tx(() => { for (const m of [...ms].sort((a, b) => Number(a.data?.ts) - Number(b.data?.ts))) if (this.nhan(m, moi(m))) { n++; C.add(`${acc}:${m.type === 1 ? 1 : 0}:${m.threadId}`); } }); this.log(`[${acc}] Zalo gửi lại ${ms.length} tin gần đây, thêm mới ${n}`); if (n) { kho.tinhLai(acc, C); kho.emit('nap'); } });
    L.on('undo', u => { const g = u.data?.content?.globalMsgId; if (g) this.daXoa(`${acc}:${g}`); });
    L.on('reaction', x => { try { this.nhanCx(x, true); } catch (e) { this.log(`[${acc}] cảm xúc: ${e.message}`); } });
    L.on('old_reactions', l => { for (const x of l || []) try { this.nhanCx(x, false); } catch { /* dạng lạ */ } });
    L.on('typing', t => { const c = kho.conv(`${acc}:${t.type === 1 ? 1 : 0}:${t.threadId}`), u = String(t.data?.uid || ''); if (c && u !== this.uid) this.day('go', { conv: c.id, ai: kho.tenOf(acc, u) || (c.type ? '' : c.name) }); });
    L.on('delivered_messages', l => this.nhanDen(l, 'nhan')); L.on('seen_messages', l => this.nhanDen(l, 'xem'));
    L.on('group_event', e => { const g = String(e?.threadId || ''); if (!/^\d+$/.test(g)) return; try { this.baoNhom(g, e); } catch (x) { this.log(`[${acc}] dòng báo của nhóm: ${x.message}`); } clearTimeout(this.henNhom?.[g]); (this.henNhom ??= {})[g] = setTimeout(() => this.napMot([g]).then(() => { kho.emit('nap'); }).catch(() => {}), 1500); this.henNhom[g].unref?.(); });
    L.on('connected', () => { this.dat({ st: 'ok', ...(this.dangDB ? { chay: true, db: this.tt.db, buoc: this.tt.buoc } : {}) }); this.xinBu(L); this.thoiCanh?.(); this.thoiCanh = canhSong(L, { ...this.tuyCanh, song: () => this.log(`[${acc}] đường nối Zalo có trả lời khi gọi thử`), hoi: dau => this.kin?.thuSong(dau) ?? null, chet: (ms, ly, tuoi) => this.log(`[${acc}] ${ly ? 'máy chủ Zalo thôi trả lời lệnh, không gửi gì về' : 'đường nối Zalo im'} ${Math.round(ms / 1000)} giây, đã nối ${Math.round(tuoi / 60_000)} phút, cắt để nối lại`) }); });
    L.on('error', () => {});
    L.on('closed', (code, ly) => { if (this.tat) return; if (LY[code]) this.dat({ st: 'dut', loi: `${LY[code]} App không tự giành lại, bấm Nối lại khi cần.` }); else { this.dat({ st: 'dut', loi: `Mất kết nối (mã ${code}). App tự thử lại.` }); clearTimeout(this.hen); this.hen = setTimeout(() => this.khoiDong(), 60_000); this.hen.unref?.(); } });
    L.start({ retryOnClose: true });
    this.napTen().then(() => { kho.tinhGoi(acc); return this.dongBoDS(); }).then(() => this.napNhom()).catch(e => this.log(`[${acc}] danh bạ: ${e.message}`));
  }

  /** Danh bạ: mọi bạn bè và nhóm đều thành một dòng trong Hộp thư, kể cả khi chưa có tin, kèm ảnh đại diện */
  async napTen() {
    const { kho, acc, api } = this, n = this.ghiBan(await api.getAllFriends()); kho.emit('nap'); const gs = this.dsNhom = Object.keys((await api.getAllGroups())?.gridVerMap || {});
    for (let i = 0; i < gs.length; i += 50) { await this.napMot(gs.slice(i, i + 50)); await NGU(this.nghiAnh ?? 800); }
    this.log(`[${acc}] danh bạ: ${n} bạn bè, ${gs.length} nhóm`); kho.vaTen(acc); kho.emit('nap');
    this.xinAnh(this.nguoiGan());
  }

  /** displayName là tên chủ đặt cho họ (chưa đặt thì giống zaloName là tên họ tự đặt). nhe: chỉ đụng tới người có gì đổi. */
  ghiBan(fr, nhe = false) {
    const { kho, acc } = this, l = Array.isArray(fr) ? fr : []; let n = 0; this.ban = l.map(f => String(f?.userId || '')).filter(Boolean); kho.set(`${acc}.ban`, this.ban); this.sdtBan = new Map(l.filter(f => /^\+?\d{9,15}$/.test(f?.phoneNumber || '')).map(f => [String(f.userId), f.phoneNumber.replace(/^\+?84/, '0')]));
    kho.tx(() => { for (const f of l) { const t = f?.displayName || f?.zaloName; if (!f?.userId || !t) continue; n++; const doi = kho.ng.dat(acc, f.userId, t, f.zaloName, false); if (nhe && !doi) continue; kho.setConv({ acc, zid: f.userId, type: 0, name: t }); kho.setAnh(acc, 'u', f.userId, f.avatar); } kho.ng.luu(acc); kho.set(`${acc}.lucBan`, Date.now()); }); return n;
  }
  /** Chủ đặt hay đổi tên gợi nhớ trên điện thoại thì Zalo không báo cho máy khác, nên cứ nửa tiếng app hỏi lại danh bạ một lần */
  async hoiBan() {
    const { kho, acc, api } = this; if (this.dangBan || !api?.getAllFriends || Date.now() - (Number(kho.get(`${acc}.lucBan`)) || 0) < 18e5) return; this.dangBan = true;
    try { const fr = await api.getAllFriends(), k = kho.ng.doiLan; if (Array.isArray(fr) && fr.length) this.ghiBan(fr, true); if (kho.ng.doiLan !== k) kho.emit('nap'); } catch (e) { this.log(`[${acc}] danh bạ: ${e.message}`); } finally { this.dangBan = false; }
  }
  /** Zalo trả hồ sơ một người, có cả hai tên. Hồ sơ của người lạ không kèm tên chủ đặt, nên hai tên giống nhau thì không xoá tên chủ đã đặt. */
  haiTen(uid, p) {
    const { kho, acc } = this, z = String(p?.zaloName || '').trim(), t = String(p?.displayName || '').trim() || z; if (!t || kho.tenXau(acc, uid, t)) return false;
    if (!z || kho.tenXau(acc, uid, z)) return kho.tenXau(acc, uid, kho.tenOf(acc, uid)) && kho.setTen(acc, uid, t); if (t === z && kho.ng.daDat(acc, uid)) { kho.ng.zalo(acc, uid, z); return false; } return kho.ng.dat(acc, uid, t, z);
  }

  /** Tên, ảnh, mô tả và thành viên của vài nhóm */
  async napMot(gs) {
    const { kho, acc, api } = this, r = await api.getGroupInfo(gs);
    kho.tx(() => { for (const [id, g] of Object.entries(r?.gridInfoMap || {})) {
      const conv = kho.setConv({ acc, zid: id, type: 1, name: g.name }); kho.setAnh(acc, 'g', id, g.fullAvt || g.avt);
      for (const m of g.currentMems || []) { if (!kho.tenOf(acc, m.id)) kho.setTen(acc, m.id, m.dName || m.zaloName); else if (m.zaloName) kho.ng.zalo(acc, m.id, m.zaloName); kho.setAnh(acc, 'u', m.id, m.avatar); }
      const tv = [g.creatorId, ...(g.adminIds || []), ...(g.memberIds || []), ...(g.memVerList || []).map(x => String(x).split('_')[0]), ...(g.currentMems || []).map(m => m.id)].filter(Boolean).map(String);
      kho.setTV(conv, tv, String(g.creatorId || ''), (g.adminIds || []).map(String)); kho.set(`tv:${conv}`, { n: Number(g.totalMember) || new Set(tv).size, mota: String(g.desc || '').slice(0, 1000) });
    } });
  }
  /** Lấy ghim và tắt thông báo đang đặt trên Zalo để hai bên giống nhau */
  async dongBoDS() {
    this.hoiBan(); this.hoiNguoiCu(); const { kho, acc, api } = this; if (!api?.getPinConversations) return;
    try {
      const p = await api.getPinConversations(), m = await api.getMute(), ds = (p?.conversations || []).map(String), gs = x => { const b = Number(x.startTime) || 0; return Number(x.duration) === -1 ? -1 : (b > 1e11 ? b : b * 1000) + Number(x.duration) * 1000; };
      const k = JSON.stringify([ds, m?.chatEntries, m?.groupChatEntries].map(l => (l || []).map(x => (typeof x === 'string' ? x : [x.id, x.duration, x.startTime])))); if (k === this.dsCu) return; this.dsCu = k;
      kho.tx(() => {
        kho.q('UPDATE conv SET ghim=0,tat=0 WHERE acc=? AND (ghim<>0 OR tat<>0)').run(acc);
        ds.forEach((x, i) => { const g = /^([ug])(\d+)$/.exec(x); if (g) kho.q('UPDATE conv SET ghim=? WHERE id=?').run(ds.length - i, `${acc}:${g[1] === 'g' ? 1 : 0}:${g[2]}`); });
        for (const [k, t] of [['chatEntries', 0], ['groupChatEntries', 1]]) for (const x of m?.[k] || []) kho.q('UPDATE conv SET tat=? WHERE id=?').run(gs(x), `${acc}:${t}:${x.id}`);
      }); kho.emit('nap');
    } catch (e) { this.log(`[${acc}] ghim và tắt thông báo: ${e.message}`); }
  }

  /** Nhóm chưa có tin nào thì lấy trang tin mới nhất từ đám mây của Zalo, từng nhóm một cho chậm rãi */
  async napNhom(toi = 80) {
    const { kho, acc, api } = this, l = kho.q('SELECT id FROM conv WHERE acc=? AND type=1 AND last_ts=0').all(acc).filter(c => !kho.get(`cu:${c.id}`)).slice(0, toi); let n = 0, loi = 0;
    for (const c of l) { if (this.api !== api || this.tat) return; try { n += (await this.cuHon(c.id)).them; } catch (e) { if (++loi >= 3) { this.log(`[${acc}] tin nhóm: ${e.message}`); break; } } await NGU(this.nghiNhom ?? 1500); }
    if (l.length) { this.log(`[${acc}] lấy tin gần đây của ${l.length} nhóm: ${n} tin`); kho.emit('nap'); }
  }

  /** Người nhắn tới mang tên khác tên app đang hiện: hỏi Zalo xem tên nào là tên chủ đặt, mỗi người một ngày một lần */
  hoiTen(uid) { this.daHoiTen ??= new Map(); if (Date.now() - (this.daHoiTen.get(uid) || 0) < 864e5) return; this.daHoiTen.set(uid, Date.now()); this.xinAnh([], [uid]); }
  /** Người chưa biết ảnh hoặc tên thì hỏi Zalo, gom lại mỗi lần tối đa 50 người. hoi: những người phải hỏi dù đã biết */
  xinAnh(uids, hoi = []) {
    const { kho, acc } = this; this.canAnh ??= new Set(); for (const u of hoi) if (/^\d{5,}$/.test(u) && u !== this.uid) this.canAnh.add(u); this.truotAnh ??= new Map(); const may = kho.get(`${acc}.cloud`); for (const u of uids) if (/^\d{5,}$/.test(u || '') && u !== this.uid && `${acc}:0:${u}` !== may && !(kho.coAnh(acc, 'u', u) && !kho.tenXau(acc, u, kho.tenOf(acc, u))) && !(this.truotAnh.get(u)?.n > 2)) this.canAnh.add(u);
    if (!this.canAnh.size || this.dangAnh || Date.now() < (this.nghenAnh || 0)) return; this.dangAnh = true;
    setTimeout(async () => {
      let n = 0, luot = 0;
      try {
        while (this.canAnh.size && this.api) {
          const b = [...this.canAnh].slice(0, 50); b.forEach(u => this.canAnh.delete(u)); const r = await this.api.getUserInfo(b).catch(e => {
            // Zalo báo hỏi nhiều quá: không phải lỗi của ai trong nhóm này. Nghỉ 10 phút, còn bị thì 20, 40 phút, tối đa 2 giờ. Hỏi dồn tiếp thì cả nick bị chặn lâu hơn.
            if (NGHEN.test(e.message)) { b.forEach(u => this.canAnh.add(u)); this.luiAnh = Math.min((this.luiAnh || this.nghiNghen || 6e5 / 2) * 2, 72e5); this.nghenAnh = Date.now() + this.luiAnh; clearTimeout(this.henAnh); this.henAnh = setTimeout(() => this.xinAnh([]), this.luiAnh + 50); this.henAnh.unref?.(); throw new Error(`Zalo báo hỏi nhiều quá, nghỉ ${Math.round(this.luiAnh / 6e4)} phút, còn ${this.canAnh.size} người chưa hỏi`); }
            for (const u of b) { const t = this.truotAnh.get(u) || { n: 0, luc: 0 }; if (Date.now() - t.luc > 5000) { t.n++; t.luc = Date.now(); } this.truotAnh.set(u, t); if (t.n < 3) this.canAnh.add(u); } /* lần hỏi sau thử lại, trượt 3 lần thì thôi tới khi nối lại. Một tin có thể gọi vào đây mấy lần liền nhau nên các lần trượt sát nhau chỉ tính một. */ throw e; }), P = Object.entries({ ...r?.unchanged_profiles, ...r?.changed_profiles }); this.luiAnh = 0;
          kho.tx(() => {
            for (const [k, p] of P) {
              const u = String(p.userId || k.split('_')[0]), t = String(p.displayName || p.zaloName || '').trim(), c = kho.conv(`${acc}:0:${u}`); if (kho.setAnh(acc, 'u', u, p.avatar)) n++; if (!t) continue;
              if (kho.tenXau(acc, u, t)) kho.set(`${acc}.trungten`, [...new Set([...(kho.get(`${acc}.trungten`) || []), u])]); // Zalo nói đúng là người này trùng tên mình
              if (kho.tenXau(acc, u, kho.tenOf(acc, u))) kho.setTen(acc, u, t); if (this.haiTen(u, p)) n++; if (c && kho.tenXau(acc, u, c.name)) { kho.setConv({ acc, zid: u, type: 0, name: kho.tenOf(acc, u) }); n++; }
            }
            for (const u of b) if (!kho.coAnh(acc, 'u', u)) kho.setAnh(acc, 'u', u, '');
          }); await NGU((this.nghiHoi ?? 1000) * (++luot > 5 ? 10 : 1)); // nhiều người quá thì hỏi thưa ra
        }
        if (kho.vaTen(acc) || n) kho.emit('nap');
      } catch (e) { this.log(`[${acc}] ảnh đại diện: ${e.message}`); } finally { this.dangAnh = false; }
    }, this.nghiAnh ?? 1500).unref?.();
  }
  /** Người trong tin nhóm cũ mới có mã mà chưa có tên thì hỏi Zalo dần dần: 5 phút một lần, mỗi lần tối đa 50 người, nhóm ít tin đi trước. Chỗ đang làm cất ở kv <acc>.nguoiCu nên tắt app thì lần sau làm tiếp. */
  async hoiNguoiCu() {
    const { kho, acc } = this, K = `${acc}.nguoiCu`, NHO = 3000; if (this.dangCu || this.tat) return; this.dangCu = true; clearTimeout(this.henCu);
    try {
      if (!this.api?.getUserInfo || this.dangAnh || this.canAnh?.size || Date.now() < (this.nghenAnh || 0)) return; if (this.xongLo) { kho.set(K, this.xongLo); this.xongLo = null; } // lượt trước hỏi xong rồi mới ghi là đã qua
      const m = { lon: 0, c: '', ts: 0, r: 0, ...kho.get(K) }, S = new Set(); if (m.xong) return;
      for (let trang = 0; trang < 150 && S.size < 50; trang++) {
        if (!m.mo) { const c = kho.q('SELECT id FROM conv WHERE acc=? AND type=1 AND id>? AND (n>?)=? ORDER BY id LIMIT 1').get(acc, m.c, NHO, m.lon)?.id; if (!c) { if (m.lon) { m.xong = 1; break; } Object.assign(m, { lon: 1, c: '' }); continue; } Object.assign(m, { mo: 1, c, ts: 0, r: 0 }); }
        const l = kho.q('SELECT r,ts,uid,who,self FROM msg WHERE conv=? AND (ts,r)>(?,?) ORDER BY ts,r LIMIT 1500').all(m.c, m.ts, m.r); for (const x of l) { if (S.size >= 50) break; m.ts = x.ts; m.r = x.r; if (!x.who && !x.self && x.uid && x.uid !== this.uid && !kho.tenOf(acc, x.uid)) S.add(x.uid); }
        if (S.size < 50 && l.length < 1500) m.mo = 0; await NGU(this.nghiAnh ?? 15); if (!kho.db.isOpen || this.tat) return;
      }
      if (S.size) { this.xongLo = m; this.nCu = (this.nCu || 0) + S.size; this.xinAnh([], [...S]); } else kho.set(K, m); if (m.xong && this.nCu) this.log(`[${acc}] đã hỏi Zalo tên của ${this.nCu} người trong các nhóm cũ`);
    } catch (e) { this.log(`[${acc}] tên người trong nhóm cũ: ${e.message}`); } finally { this.dangCu = false; if (!this.tat && kho.db.isOpen && (this.xongLo || !kho.get(K)?.xong)) { this.henCu = setTimeout(() => this.hoiNguoiCu(), this.nghiCu ?? 3e5); this.henCu.unref?.(); } }
  }
  /** Những người nhắn gần đây nhất: 60 tin cuối của các cuộc mới nhất, tối đa toi người. Người trong cuộc cũ thì mở cuộc đó ra mới hỏi. */
  nguoiGan(toi = 400) {
    const { kho, acc } = this, S = new Set(), L = kho.q('SELECT id FROM conv WHERE acc=? AND last_ts>0 ORDER BY last_ts DESC LIMIT 150').all(acc);
    for (const { id } of L) { for (const { uid } of kho.q("SELECT DISTINCT uid FROM (SELECT uid,self FROM msg WHERE conv=? ORDER BY ts DESC,r DESC LIMIT 60) WHERE self=0 AND uid<>''").all(id)) if (!kho.coAnh(acc, 'u', uid)) S.add(uid); if (S.size >= toi) break; } return [...S].slice(0, toi);
  }

  /** Chạy mỗi lần nối: cuộc nào đang mang tên chính chủ hoặc chưa có tên thì sửa, người nào chưa có ảnh đại diện thì hỏi Zalo. Nhóm không đặt ảnh thì hỏi ảnh vài thành viên để ghép. */
  vaCuoc() {
    const { kho, acc } = this, hoi = []; let n = 0; this.truotAnh?.clear();
    kho.tx(() => {
      for (const c of kho.q('SELECT id,zid,name,n FROM conv WHERE acc=? AND type=0 AND id<>? AND zid<>? ORDER BY last_ts DESC').all(acc, kho.get(`${acc}.cloud`) || '', String(this.uid || ''))) {
        if (kho.tenXau(acc, c.zid, c.name)) { const t = kho.tenOf(acc, c.zid), dung = !kho.tenXau(acc, c.zid, t); if (dung || c.name !== 'Chưa rõ tên') { kho.setConv({ acc, zid: c.zid, type: 0, name: dung ? t : 'Chưa rõ tên' }); n++; } if (!dung) hoi.push(c.zid); }
        if (c.n && !kho.coAnh(acc, 'u', c.zid)) hoi.push(c.zid);
      }
    });
    for (const c of kho.q('SELECT id,zid FROM conv WHERE acc=? AND type=1 AND last_ts>0').all(acc)) if (!kho.anh(acc, 'g', c.zid)) hoi.push(...kho.q('SELECT uid FROM tv WHERE conv=? ORDER BY vai DESC, uid LIMIT 6').all(c.id).map(x => x.uid).filter(u => !kho.coAnh(acc, 'u', u)));
    if (n) { this.log(`[${acc}] sửa tên ${n} cuộc trò chuyện riêng`); kho.emit('nap'); } this.xinAnh(hoi); return n;
  }

  /** Nối xong, lần đầu hay nối lại, thì hỏi Zalo các tin tới sau tin cuối đã có để không sót tin lúc đứt */
  xinBu(L) {
    const { kho, acc } = this, moc = this.mocBu = { 0: kho.tinCuoi(acc, 0), 1: kho.tinCuoi(acc, 1) }, dau = !this.daCu, lan = this.lanBu = (this.lanBu || 0) + 1; this.daCu = true;
    setTimeout(async () => { try { for (const t of [0, 1]) { if (dau && !moc[t]) L.requestOldMessages(t); L.requestOldReactions?.(t); } await latToi(L, moc, { con: () => this.lanBu === lan && !this.tat, ...this.tuyBu }); } catch (e) { this.log(`[${acc}] lấy bù: ${e.message}`); } }, this.choBu ?? 3000).unref?.();
  }
  nhan(m, live) {
    const { kho, acc } = this, d = m.data, type = m.type === 1 ? 1 : 0, zid = String(m.threadId), conv = `${acc}:${type}:${zid}`, uid = String(d.uidFrom || ''), self = m.isSelf || uid === '0' || uid === this.uid;
    if (d.dName && !self && kho.ng.zalo(acc, uid, d.dName) && live) this.hoiTen(uid); // tin mang tên họ tự đặt, tên chủ đặt được ưu tiên hơn
    if (!kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) kho.setConv({ acc, zid, type, name: type ? 'Nhóm mới' : kho.tenOf(acc, zid) || (self ? '' : d.dName) || '' });
    const t = docTin(d.content, d.msgType, kho.ng.ngu(acc, uid, self, d.dName)), q = d.quote; if (t.kind === 'undo' || (type && t.x?.ht && coRaVao(kho, conv, Number(d.ts), `${acc}:${d.msgId}`, t))) return null; if (!self) this.xinAnh([uid]);
    const tag = (Array.isArray(d.mentions) ? d.mentions : []).slice(0, 30).map(x => [Number(x.pos), Number(x.len), ...(/^\d{5,}$/.test(x.uid || '') ? [String(x.uid)] : [])]).filter(x => x[0] >= 0 && x[1] > 0); if (tag.length && t.kind === 'text') t.x.tag = tag;
    const id = `${acc}:${d.msgId}`, tam = self && this.khopTam(id, conv, t, Number(d.ts)), kia = self && !tam ? this.dongKia(id, conv, d, t) : null, r = tam || kia?.khac ? null : this.them(id, conv, d, t, q, uid, self, live), co = r || tam || kia?.r || kho.q('SELECT r FROM msg WHERE id=?').get(id)?.r;
    if (co) kho.setGoc(co, { cli: d.cliMsgId, type: d.msgType, c: d.content, ext: d.propertyExt, ttl: d.ttl }); if (tam || kia) kho.emit('sua', { conv, r: tam || kia.r }); if (tam && Number(d.cliMsgId) && kho.q('SELECT 1 FROM msg WHERE id=?').get(`${acc}:c${d.cliMsgId}`)) kho.emit('trung', acc); /* đang gửi mà lấy tin cũ từ điện thoại chen vào giữa: nhờ gộp */ return r;
  }
  /** Tin của mình vừa về, mà app đã có đúng tin đó từ đường khác. Điện thoại chỉ gửi kèm mã phụ nên tin cũ nằm ở dòng <acc>:c<mã phụ>: dòng đó nhận luôn mã chính. Dòng có mã chính khác (khac) thì giữ nguyên dòng đó. Cứ thêm dòng mới thì một tin hiện hai lần. */
  dongKia(id, conv, d, t) {
    const { kho, acc } = this, cli = String(d.cliMsgId || ''), ts = Number(d.ts); if (!/^[1-9]\d{5,}$/.test(cli) || kho.q('SELECT 1 FROM msg WHERE id=?').get(id)) return null;
    const c = kho.q('SELECT r,kind,text,x,del FROM msg WHERE id=? AND conv=?').get(`${acc}:c${cli}`, conv); if (c) {
      const x = JSON.parse(c.x || '{}'); if (c.del) kho.q('UPDATE msg SET id=? WHERE r=?').run(id, c.r); else kho.thay(c.r, { id, ts, ...((t.kind === 'other' || !t.text && !Object.values(t.x || {}).some(Boolean)) && (c.kind !== 'other' || c.text) || daDoc(c.kind, c.text, x) && (!t.text || x.the && c.text.length > t.text.length) ? { kind: c.kind, text: c.text, x: t.x?.url && !x.url ? { ...x, url: t.x.url } : x } : { kind: t.kind, text: t.text || (c.kind === t.kind ? c.text : ''), x: c.kind === t.kind ? { ...x, ...t.x } : t.x }) }); return { r: c.r }; // chữ app đã đọc ra từ trước (danh thiếp, thiệp) thì giữ
    }
    const tep = dauTep(t.x || {}), m = kho.q('SELECT m.r,m.x FROM msg m CROSS JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.ts BETWEEN ? AND ? AND m.self=1 AND m.del=0 AND m.kind=? AND m.text=? AND g.cli=?').all(conv, ts - 6e5, ts + 6e5, t.kind, t.text || '', cli).find(m => t.kind === 'text' || dauTep(JSON.parse(m.x)).some(u => tep.includes(u))); return m ? { r: m.r, khac: true } : null;
  }
  them(id, conv, d, t, q, uid, self, live) {
    const { kho, acc } = this; return kho.add({ id, conv, ts: Number(d.ts), uid, self, who: self ? '' : d.dName || kho.tenOf(acc, uid), ...t, reply: q ? khungTrich(q, String(q.ownerId) === this.uid) : null }, live);
  }

  /** Có người vào, ra nhóm, nhóm đổi tên: Zalo chỉ báo sự kiện nên app tự viết dòng thông báo. Mã dòng ghép từ giờ và người, nối lại mà Zalo báo lần nữa thì vẫn một dòng. */
  baoNhom(g, e) {
    const { kho, acc } = this, d = e.data || {}, conv = `${acc}:1:${g}`, cu = kho.q('SELECT name FROM conv WHERE id=?').get(conv), text = cauNhom(e.type, d, { toi: this.uid, cu: cu?.name, ten: (u, n) => kho.tenOf(acc, u) || n }); if (!text) return null;
    if (!cu) { if (e.type !== 'join') return null; kho.setConv({ acc, zid: g, type: 1, name: String(d.groupName || '') || 'Nhóm mới' }); }
    const t = Number(d.time), ts = t > 1e12 && t < Date.now() + 6e4 ? t : Date.now(), id = `${acc}:sk${t > 1e12 ? t : ts}${e.type}${String(d.updateMembers?.[0]?.id || d.sourceId || '')}`; if (coRaVao(kho, conv, ts, id, { kind: 'other', text })) return null;
    return kho.add({ id, conv, ts, uid: '', self: 0, who: '', kind: 'other', text, x: { ht: 1 } }, true);
  }

  /** Lấy tin cũ hơn của một nhóm từ kho đám mây của Zalo, mỗi lần một trang 50 tin */
  async cuHon(conv) {
    if (!this.api) throw new Error('Nick này chưa nối'); const { kho, acc } = this, c = kho.conv(conv);
    if (c.type !== 1) return { them: 0, het: true };
    const k = `cu:${conv}`, s = kho.get(k) || {}; if (s.het) return { them: 0, het: true };
    const r = await this.api.getCloudMessage(c.zid, s.id, { isOld: s.old }); let n = 0;
    kho.tx(() => { for (const m of r.groupMsgs || []) if (this.nhan(m, false)) n++; });
    this.log(`[${acc}] tin nhóm: ${r.groupMsgs?.length || 0} tin, còn cũ hơn: ${r.hasMore ? 'có' : 'không'}`); const het = !r.hasMore || (!r.groupMsgs?.length && (r.isFiltered || r.lastMsgId === s.id)); kho.set(k, { id: r.lastMsgId, old: r.isOld, het }); if (n) kho.tinhLai(acc, r.groupMsgs.map(m => `${acc}:${m.type === 1 ? 1 : 0}:${m.threadId}`)); return { them: n, het };
  }

  /** Đồng bộ tin cũ từ điện thoại, giống nút Đồng bộ tin nhắn của Zalo Web. Phải bấm đồng ý trên điện thoại. */
  async dongBo(ngay) {
    if (!this.api || this.tt.st !== 'ok') throw new Error('Nick này chưa nối'); if (this.dangDB) return; const { kho, acc } = this, dung = this.dangDB = new AbortController(); let n = 0, gui = false, buoc = '', dang = '', luc = 0;
    const noi = (db, b = '') => { if (b !== buoc) this.log(`[${acc}] đồng bộ điện thoại: ${db}`); buoc = b; this.dat({ st: this.tt.st, loi: this.tt.loi, chay: true, db, buoc: b }); };
    try {
      noi('Đang chuẩn bị, chưa gửi gì sang điện thoại.', 'chuanbi');
      const r = await keo({
        api: this.api, ngay, tinHieu: dung.signal, ua: UA, ...this.keoTuy, log: x => this.log(`[${acc}] đồng bộ: ${x}`), nhan: async l => { const C = new Set(); for (const c of l) { const k = await this.catDan(c); n += k; if (k) C.add(`${acc}:${c.type === 1 ? 1 : 0}:${c.threadId}`); } kho.tinhLai(acc, C); if (C.size) kho.emit('nap'); },
        bao: (b, x) => { if (b === 'goi') { gui = true; noi('Đã gửi yêu cầu sang điện thoại, đang chờ điện thoại trả lời. Mở Zalo trên điện thoại, bằng đúng nick này.', b); } else if (b === 'im') noi('Điện thoại chưa trả lời, app đang gọi lại. Mở hẳn Zalo lên màn hình điện thoại, bằng đúng nick này, và để yên đó.', b); else if (b === 'ngam') noi('Zalo trên điện thoại đang chạy ngầm. Mở hẳn Zalo lên màn hình.', b); else if (b === 'hoi') noi('Điện thoại đang hỏi. Bấm đồng ý đồng bộ trên điện thoại.', b); else if (b === 'dongy') noi('Điện thoại đã đồng ý, đang gửi tin.', b); else if (b === 'cuoc') noi(`Điện thoại có ${x.tong} cuộc trò chuyện, đang lấy tin.`, b); else if (b === 'tin') noi(dang = `Đang lấy tin cũ: ${SO(x.tin)} tin, ${x.qua}/${x.tong} cuộc trò chuyện.`, b); else if (b === 'nhan' && dang && x.tong > 1 && Date.now() - luc > 3000) { luc = Date.now(); noi(`${dang} Điện thoại đang gửi phần ${x.goi}/${x.tong}.`, 'tin'); } },
      });
      this.xongCu(); kho.set(`${acc}.db`, { ts: Date.now(), ngay, n }); this.log(`[${acc}] đồng bộ điện thoại: ${r.cuoc} cuộc trò chuyện, ${r.tin} tin, thêm mới ${n}, lỗi ${r.hong}`);
      this.dat({ st: this.tt.st, loi: this.tt.loi, db: `Đã lấy thêm ${SO(n)} tin cũ từ điện thoại.${r.hong ? ` ${r.hong} phần điện thoại không gửi được.` : ''}` });
    } catch (e) {
      this.log(`[${acc}] đồng bộ điện thoại: ${e.message} (mã ${e.code ?? '-'})`); if (n) this.xongCu(); const z = /^z(-?\d+)$/.exec(e.code), thoi = e.code === 'huy'; if (thoi && this.tt.st === 'chua') return;
      const ly = thoi ? 'Đã dừng lấy tin cũ.' : z ? `Zalo từ chối yêu cầu đồng bộ (mã ${z[1]}), điện thoại không được hỏi. Đợi vài phút rồi thử lại.` : e.code === 'mang' && !gui ? 'Chưa gửi được yêu cầu tới Zalo nên điện thoại chưa được hỏi. Đợi vài phút rồi thử lại.' : LYDB[e.code] || 'App bị lỗi khi lấy tin cũ. Thử lại, vẫn vậy thì báo lỗi ở trang GitHub của app.';
      this.dat({ st: this.tt.st, loi: this.tt.loi, hong: !thoi, chiu: e.code === 'moi', db: `${ly}${n ? ` Đã lấy được ${SO(n)} tin trước đó, bấm Lấy tin cũ lần nữa để lấy phần còn lại.` : ''}`, ky: String(e.message).slice(0, 200) });
    } finally { this.dangDB = null; }
  }
  thoiDB() { this.dangDB?.abort(); }
  xongCu() { const { kho, acc } = this; kho.vaTen(acc); kho.emit('nap'); kho.emit('cuxong', acc); kho.set(`${acc}.nguoiCu`, {}); this.xongLo = null; this.xinAnh(this.nguoiGan()); }
  /** Cất tin cũ từng khúc nhỏ, giữa hai khúc app vẫn trả lời việc khác. Nhóm to có cả trăm nghìn tin, cất một lèo là cả app đứng. */
  async catDan(c, khuc = 150) { let n = 0; for (let i = 0; i < c.messages.length; i += khuc) { n += this.catCu({ ...c, messages: c.messages.slice(i, i + khuc) }); await NGHI(); } return n; }
  /** Dòng "tin mã hoá, mở điện thoại để xem" của đúng tin này, nếu có (lib/zalo-kin.mjs) */
  dauKin() { return null; }
  /** Cất tin cũ của một cuộc trò chuyện, trả số tin mới. Tin đã có thì bỏ qua. */
  catCu(c) {
    const { kho, acc } = this, type = c.type === 1 ? 1 : 0, conv = `${acc}:${type}:${c.threadId}`; let n = 0; if (!c.threadId || !c.messages.length) return 0;
    kho.tx(() => {
      if (!kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) kho.setConv({ acc, zid: c.threadId, type, name: kho.tenOf(acc, c.threadId) });
      for (const m of c.messages) {
        const a = m.meta?.attachs?.[0], lo = LOAI[m.msgType] || '', nd = a ? { ...a } : lo && lo !== 'webchat' && /^\s*\{/.test(m.content || '') ? JS(m.content) : m.content; if (a && !a.title && typeof m.content === 'string' && m.content.trim() && !/^\s*[{[]/.test(m.content) && ['rtf', 'vote', 'show.profile', 'msginfo.actionlist'].includes(a.action)) nd.title = m.content; // chữ có kiểu, tin bình chọn: phần kèm chỉ có kiểu chữ, lời nằm ở content
        const uid = String(m.uidFrom || ''), self = uid === this.uid, t = docTin(nd, lo, kho.ng.ngu(acc, uid, self)), q = m.meta?.quote; if (t.kind === 'undo' || t.kind === 'other' && !a) continue;
        const co = m.msgId && m.msgId !== '0', id = `${acc}:${co ? m.msgId : 'c' + m.cliMsgId}`; if (type && t.x?.ht && coRaVao(kho, conv, Number(m.ts), id, t)) continue; // app đã tự viết dòng này lúc nó xảy ra
        const dau = !co && self && !laBao(t) && this.dauKin(conv, m); if (dau) { if (t.kind === 'other' && !t.text && !t.x?.zi) continue; /* bản này cũng không đọc được: để dấu lại chờ bản sau */ kho.thay(dau.r, { id: dau.id, ts: dau.ts, ...t }); if (q?.ownerId) kho.q('UPDATE msg SET reply=? WHERE r=?').run(JSON.stringify(khungTrich(q, m.chuTrich === this.uid)), dau.r); kho.setGoc(dau.r, { cli: m.cliMsgId, type: lo, c: nd }); if (kho.q('SELECT last_ts t FROM conv WHERE id=?').get(conv).t <= dau.ts) kho.tinhLai1(conv); kho.emit('sua', { conv, r: dau.r }); n++; continue; }
        // Tin của mình thì điện thoại không gửi kèm mã chính. App đã có tin đó với mã chính rồi (mã phụ trùng) thì thôi, kẻo hiện hai lần.
        if (!co && kho.q('SELECT 1 FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.ts BETWEEN ? AND ? AND (m.self=1 OR ?) AND g.cli=? AND m.id<>?').get(conv, Number(m.ts) - 6e5, Number(m.ts) + 6e5, laBao(t) ? 1 : 0, String(m.cliMsgId), id)) continue;
        const r = kho.add({ id, conv, ts: Number(m.ts), uid, self, who: self ? '' : kho.tenOf(acc, uid), ...t, reply: q?.ownerId ? khungTrich(q, m.chuTrich === this.uid) : null }, false); if (r) n++;
        else if (co && t.text) { const o = kho.q("SELECT r,id,ts,x FROM msg WHERE id=? AND kind='other' AND text='' AND del=0").get(id); if (o && !JSON.parse(o.x).zi) { kho.thay(o.r, { ...t, id: o.id, ts: o.ts }); n++; } } // lần trước lấy về thiếu chữ thì lần này bù vào
        // Tin app đã có từ trước (bot chép sang) mà thiếu mã gốc thì lấy luôn mã từ điện thoại, để trả lời và thả cảm xúc được
        const g = co && (r || kho.q('SELECT m.r FROM msg m WHERE m.id=? AND m.del=0 AND NOT EXISTS (SELECT 1 FROM goc g WHERE g.r=m.r)').get(id)?.r); if (g) kho.setGoc(g, { cli: m.cliMsgId, type: lo, c: nd });
      }
    }); return n;
  }

  /* ---- gửi và thao tác trên tin ---- */
  noi() { if (!this.api || this.tt.st !== 'ok') throw new Error('Nick Zalo này đang mất kết nối'); return this.api; }
  /** Tin và mã gốc của Zalo, cần cho trích dẫn, cảm xúc, thu hồi */
  goc(r) {
    const { kho, acc } = this, m = kho.q('SELECT m.r,m.id,m.conv,m.ts,m.uid,m.self,m.text,m.kind,g.cli,g.type gt,g.c,g.ext,g.ttl FROM msg m JOIN goc g ON g.r=m.r WHERE m.r=?').get(Number(r)), id = m?.id.slice(acc.length + 1);
    if (!m || !m.conv.startsWith(`${acc}:`) || !/^\d+$/.test(id)) throw new Error('Tin này thiếu mã gốc của Zalo nên không thao tác được.'); return { ...m, msgId: id, c1: kho.conv(m.conv) };
  }
  /** Tin cần trích dẫn khi trả lời. Tin nhận bằng bản app cũ chỉ có mã chính của Zalo (msgId), thiếu mã phụ của máy gửi (cliMsgId): bot cũ không cất.
   *  Zalo tìm tin gốc theo mã chính trước, mã phụ chỉ dùng khi không có mã chính, nên lấy giờ gửi thế vào (mã phụ thật cũng là giờ gửi trên máy người gửi). doan: có phải đoán không. */
  trichDan(r) {
    const { kho, acc } = this, m = kho.q('SELECT m.r,m.id,m.conv,m.ts,m.uid,m.self,m.text,m.kind,m.x,g.cli,g.type gt,g.c,g.ext,g.ttl FROM msg m LEFT JOIN goc g ON g.r=m.r WHERE m.r=?').get(Number(r)), id = m?.id.slice(acc.length + 1) || '', ma = /^\d+$/.test(id) ? id : '', cli = m?.cli || /^c(\d+)$/.exec(id)?.[1] || '';
    if (!m || !m.conv.startsWith(`${acc}:`) || (!ma && !cli) || (!m.self && !m.uid)) throw new Error('Tin này app không có mã của Zalo nên không trích dẫn được. Bấm Gửi không trích dẫn.');
    const chu = m.kind === 'text' && (!m.gt || m.gt === 'webchat'), msgType = chu ? 'webchat' : m.gt && m.gt !== 'webchat' ? m.gt : TRICH[m.kind]; if (!msgType || m.kind === 'poll') throw new Error('Zalo không cho trích dẫn loại tin này. Bấm Gửi không trích dẫn.');
    return { content: chu ? m.text : m.c ? JSON.parse(m.c) : noiDung(m), msgType, propertyExt: m.ext ? JSON.parse(m.ext) : chu ? EXT : undefined, uidFrom: m.self ? this.uid : m.uid, msgId: ma || '0', cliMsgId: cli || String(m.ts), ts: String(m.ts), ttl: m.ttl || 0, doan: !m.cli };
  }
  /** Đánh dấu tin trả lời được dù thiếu mã gốc (tl). Đủ mã thì đã có g. */
  buGoc(tin) {
    const l = tin.filter(m => !m.g && !m.del && TRICH[m.kind]); if (!l.length) return tin; const co = new Set(this.kho.q("SELECT r FROM msg WHERE r IN (SELECT value FROM json_each(?)) AND (self=1 OR uid<>'') AND (id GLOB ? OR id GLOB ?)").all(JSON.stringify(l.map(m => m.r)), `${this.acc}:[0-9]*`, `${this.acc}:c[0-9]*`).map(x => x.r));
    for (const m of l) if (co.has(m.r)) m.tl = 1; return tin;
  }

  /** Chữ dài quá mức một tin thì tách ra gửi lần lượt, cách nhau 0,3 giây như chat.zalo.me. Trích dẫn và dấu quan trọng chỉ đi với tin đầu. Zalo vẫn chê dài thì tách nhỏ hơn rồi gửi tiếp. */
  async guiChu(c, o, con) {
    const { kho } = this; let { text, st = [], tag, trich, khan } = o, muc = MUC.z, n = 0;
    while (text) {
      const L = chia(text, st, tag, muc), p = L[0]; if (!p) break; if (n || L.length > 1) o.tien?.(n, n + L.length, true); if (n) await NGU(300); if (o.tinHieu?.aborted) throw new Error('Đã huỷ');
      const { doan, ...td } = trich ? this.trichDan(trich) : {}, s = await HET(this.noi().sendMessage({ msg: p.text, ...kemChu(p, khan), ...(trich ? { quote: td } : {}) }, c.zid, c.type), 60_000, CHUACHAC).catch(e => {
        if (CHEDAI.test(e.message) && byte(p.text) > 600) { muc = [Math.floor(byte(p.text) * .6), true]; this.log(`[${this.acc}] Zalo chê tin ${byte(p.text)} byte quá dài (mã ${e.code ?? '-'}), tách nhỏ hơn`); return null; }
        if (doan) this.log(`[${this.acc}] trả lời tin thiếu mã gốc (${td.msgType}): Zalo báo ${e.code ?? '-'} ${e.message}`); throw trich && Number(e.code) === 114 ? new Error('Zalo không nhận trích dẫn tin này. Bấm Gửi không trích dẫn.') : e;
      }); if (!s) continue; let reply = null;
      if (trich) { if (doan) this.log(`[${this.acc}] trả lời tin thiếu mã gốc (${td.msgType}): Zalo nhận`); const m = kho.q('SELECT who,self,text,ts,kind FROM msg WHERE r=?').get(trich); reply = { who: m.self ? 'Bạn' : m.who, text: m.text.slice(0, 300), g: td.msgId === '0' ? undefined : td.msgId, t: m.ts, k: m.kind }; }
      this.ghi(c.id, s?.message?.msgId, { kind: 'text', text: p.text, x: dauChu(p, khan), reply }); con({ ...p.con, trich: undefined, khan: undefined }); ({ text, st = [], tag } = p.con); trich = khan = undefined; n++;
    } if (n > 1) o.tien?.(n, n, true);
  }
  /** Gửi một lượt: nhãn dán, chữ, ảnh rồi tới tệp. con(phần còn lại) được gọi sau mỗi phần đã đi. */
  async gui(conv, o, con = () => {}) {
    const api = this.noi(), { kho } = this, c = kho.conv(conv), dd = dinhDang(o.text || '', o.st), { text, st, tag } = kho.ng.raNgoai(this.acc, dd.text, dd.st, o.tag), tep = o.tep || [], anh = tep.filter(t => /\.(jpe?g|png|webp)$/.test(t.name)), khac = tep.filter(t => !anh.includes(t));
    if (o.dan) { const s = await HET(api.sendSticker({ id: o.dan.id, cateId: o.dan.cate, type: o.dan.type }, c.zid, c.type), 60_000, 'Zalo không trả lời, chưa chắc nhãn dán đã đi. Xem lại trên điện thoại trước khi gửi lại.'); this.ghi(conv, s?.msgId, { kind: 'sticker', text: '', x: { sid: o.dan.id, cat: o.dan.cate, st: o.dan.type } }); con({ dan: undefined }); }
    if (o.gif) { const g = o.gif, s = await HET(api.mmGuiGif({ id: c.zid, nhom: c.type === 1, gif: g.id, url: g.url, nho: g.nho, w: g.w, h: g.h }), 60_000, 'Zalo không trả lời, chưa chắc ảnh động đã đi. Xem lại trên điện thoại trước khi gửi lại.'); this.ghi(conv, s?.msgId, { kind: 'photo', text: '', x: { href: g.url, thumb: g.nho, w: g.w, h: g.h } }); con({ gif: undefined }); }
    if (o.the) { const so = o.tu && JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(o.tu)?.x || '{}').phone; await HET(api.sendCard({ userId: o.the, ...(so ? { phoneNumber: String(so) } : {}) }, c.zid, c.type), 60_000, 'Zalo không trả lời, chưa chắc danh thiếp đã đi.'); con({ the: undefined, theTen: undefined }); }
    if (o.thoai && tep[0]) { await this.guiThoai(c, tep[0], o.thoai, o.tu); con({ thoai: undefined, tep: [] }); return; }
    const gon = vua(text, MUC.z); if (o.tu && khac.length === 1 && !anh.length && await this.guiPhim(c, khac[0], o.tu, gon ? text : '')) { con({ ...(gon ? { text: '', st: undefined } : {}), tep: [] }); if (gon) return; khac.length = 0; }
    const kem = anh.length === 1 && !khac.length && !o.trich && !o.roi && gon, cho = CHUACHAC;
    if (text && !kem) await this.guiChu(c, { ...o, text, st, tag }, con);
    if (anh.length) {
      const p = kem && text ? chia(text, st, tag)[0] : null, tin = { msg: kem ? text : '', attachments: anh.map(t => t.path), ...(p ? kemChu(p, o.khan) : {}) }, s = await HET(api.mmGuiAnh ? api.mmGuiAnh({ tin, id: c.zid, nhom: c.type === 1 }) : api.sendMessage(tin, c.zid, c.type), 300_000, cho).catch(e => { if (p && CHEDAI.test(e.message)) return null; throw e; });
      if (!s && p) { this.log(`[${this.acc}] Zalo chê chú thích ảnh ${byte(text)} byte quá dài, gửi chữ riêng`); return this.gui(conv, { ...o, text, st, tag, roi: true }, con); } if (s?.goc) this.log(`[${this.acc}] đã gửi ${anh.length} ảnh gốc${s.cach && s.cach !== 'ngay' ? `, link ảnh: ${s.cach}` : ''}${s.doi === undefined ? '' : s.doi < 0 ? ', máy chủ ảnh chưa cho xem lúc gửi' : `, đợi ảnh ${s.doi} ms`}`); else if (s?.ly) this.log(`[${this.acc}] ảnh đi ở dạng HD: ${s.ly}`);
      const bo = anh.length > 1 ? `a${Date.now()}` : 0; anh.forEach((t, k) => this.ghi(conv, s?.attachment?.[k]?.msgId, { kind: 'photo', text: kem ? text : '', x: { w: t.w, h: t.h, goc: s?.goc ? 1 : undefined, bo } }, t)); con({ text: '', st: undefined, tep: khac.map(({ path, ...t }) => t) });
    }
    for (let k = 0; k < khac.length; k++) {
      const t = khac[k], g = /\.gif$/.test(t.name), ma = !g && t.size > TEP_LON && api.mmTepLon ? await this.guiTo(c, t, o) : (await HET(api.sendMessage({ msg: '', attachments: [t.path] }, c.zid, c.type), 300_000, cho))?.attachment?.[0]?.msgId; this.ghi(conv, ma, g ? { kind: 'photo', text: '', x: { w: t.w, h: t.h } } : { kind: 'file', text: t.name, x: { name: t.name, size: t.size } }, t); con({ tep: khac.slice(k + 1).map(({ path, ...t }) => t) });
    }
  }
  /** Tệp lớn: tải lên từng khúc, có báo phần trăm và huỷ được giữa chừng (lib/rieng-tep.mjs). Mỗi khúc tự có giờ hẹn nên không đặt hạn chung ở đây. */
  async guiTo(c, t, { tien = () => {}, tinHieu } = {}) {
    const api = this.noi(), ma = randomUUID(), nghe = d => { if (d?.ma === ma) tien(d.n, d.tong); }, thoi = () => { Promise.resolve(api.mmThoiTep({ ma })).catch(() => {}); }; if (tinHieu?.aborted) throw new Error('Đã huỷ');
    api.listener.on('mm_tep', nghe); tinHieu?.addEventListener('abort', thoi, { once: true }); tien(0, t.size);
    try { return (await api.mmTepLon({ duong: t.path, ten: t.name, id: c.zid, nhom: c.type === 1, ma }))?.msgId; } finally { api.listener.off('mm_tep', nghe); tinHieu?.removeEventListener('abort', thoi); }
  }
  /** Tệp to nhất Zalo cho nick này gửi, và các đuôi tệp không nhận. Đường gửi cũ của thư viện chỉ kham được 100 MB. */
  async xinMuc() { const m = await this.api?.mmMucTep?.(); if (m?.mb > 0) { const cu = this.muc?.mb; this.muc = { mb: this.api.mmTepLon ? m.mb : Math.min(100, m.mb), cam: m.cam || [] }; if (this.muc.mb !== cu) this.log(`[${this.acc}] Zalo cho gửi tệp tới ${this.muc.mb} MB`); this.bao(); }
    const g = await this.api?.mmMucAnh?.(), k = JSON.stringify(g); if (g && k !== this.mucAnhCu) { this.mucAnhCu = k; this.log(`[${this.acc}] gửi ảnh gốc: ${g.goc ? 'được' : 'không được, ảnh đi ở dạng HD'} (gói zCloud ${g.goi ?? `chưa rõ${g.loi ? `: ${g.loi}` : ''}`}, máy chủ ảnh gốc ${g.may ? 'có' : 'không có'}, cờ ${g.bat ?? 'không có'}, tới ${g.mb} MB)`); }
  }
  /** Gửi xong thì hiện ngay, không đợi Zalo dội lại. Bản Zalo dội về sẽ thay bản tạm này. */
  ghi(conv, msgId, m, tep = null) {
    const { kho, acc } = this; if (!msgId) return; const id = `${acc}:${msgId}`, ts = Date.now(); let r = kho.q('SELECT r FROM msg WHERE id=?').get(id)?.r;
    // Zalo có thể đã dội về trước, với mã khác mã trả lời: có tin giống hệt trong 15 giây thì thôi
    if (!r) { if (kho.q("SELECT 1 FROM msg WHERE conv=? AND self=1 AND kind=? AND text=? AND ts>? AND json_extract(x,'$.tam') IS NULL AND NOT EXISTS (SELECT 1 FROM tep WHERE tep.r=msg.r AND tep.st='ok') LIMIT 1").get(conv, m.kind, m.text, ts - 15_000)) return; r = kho.add({ id, conv, ts, uid: this.uid, self: true, who: '', ...m, x: { ...Object.fromEntries(Object.entries(m.x).filter(([, v]) => v !== undefined)), tam: 1 } }, true); }
    if (r && tep && this.tep) this.tep.nhanSan(r, tep);
  }
  /** Tin của mình do Zalo dội về: khớp với bản tạm vừa ghi thì thay vào, trả về số của tin đó */
  khopTam(id, conv, t, ts) {
    const { kho } = this, S = "SELECT r,kind,x FROM msg WHERE json_extract(x,'$.tam')=1 AND ", m = kho.q(`${S}id=?`).get(id) || (kho.q('SELECT 1 FROM msg WHERE id=?').get(id) ? null : kho.q(`${S}conv=? AND self=1 AND ts>? AND (kind=? OR (kind='file' AND ?='video')) AND text=? ORDER BY r LIMIT 1`).get(conv, ts - 90_000, t.kind, t.kind, t.text)); if (!m) return null;
    const x = { ...JSON.parse(m.x), goc: undefined, ...t.x }; delete x.tam; /* có phải ảnh gốc không thì theo đúng tin Zalo dội về */ kho.thay(m.r, { id, ts, kind: t.kind === 'video' && m.kind === 'file' ? 'file' : t.kind, text: t.text, x }); return m.r;
  }
  daXoa(id) { const m = this.kho.q('SELECT r,conv FROM msg WHERE id=?').get(id); if (!m) return; this.kho.q('UPDATE msg SET del=1 WHERE r=?').run(m.r); this.kho.emit('sua', m); }
  async thuHoi(r) { const api = this.noi(), m = this.goc(r); if (!m.self) throw new Error('Chỉ thu hồi được tin của mình'); await HET(api.undo({ msgId: m.msgId, cliMsgId: m.cli }, m.c1.zid, m.c1.type), 30_000, 'Zalo không trả lời.').catch(e => { throw new Error(/^Zalo không/.test(e.message) ? e.message : 'Zalo không cho thu hồi tin này, thường là vì tin đã gửi quá lâu.'); }); this.daXoa(m.id); }
  async camXuc(r, icon) { const api = this.noi(), m = this.goc(r); await HET(api.addReaction(icon, { data: { msgId: m.msgId, cliMsgId: m.cli }, threadId: m.c1.zid, type: m.c1.type }), 30_000, 'Zalo không trả lời.'); if (!icon) this.kho.setCx(m.r, this.uid, ''); else this.kho.setCx(m.r, this.uid, icon, ''); this.kho.emit('sua', { conv: m.conv, r: m.r }); }
  /** Zalo báo cảm xúc theo mã chính; tin app chưa có mã chính thì tìm theo mã phụ. Mã phụ là giờ máy gửi nên chỉ ngó quanh giờ đó trong đúng cuộc trò chuyện, không dò cả kho (từng làm app đứng 28 giây). */
  timCli(conv, cli) { const { kho, acc } = this, t = Number(cli); return kho.q('SELECT r,conv FROM msg WHERE id=?').get(`${acc}:c${cli}`) || (t > 1e12 && t < 1e13 ? kho.q('SELECT m.r,m.conv FROM msg m CROSS JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.ts BETWEEN ? AND ? AND g.cli=?').get(conv, t - 6e5, t + 6e5, String(cli)) : null); }
  nhanCx(x, live) {
    const { kho, acc } = this, d = x.data || {}, c = JS(d.content), icon = Number(c.rType) === -1 ? '' : String(c.rIcon ?? ''), uid = x.isSelf || d.uidFrom === '0' ? this.uid : String(d.uidFrom || ''); let doi = null;
    for (const m of c.rMsg || []) { const t = kho.q('SELECT r,conv FROM msg WHERE id=?').get(`${acc}:${m.gMsgID}`) || (m.cMsgID ? this.timCli(`${acc}:${x.isGroup ? 1 : 0}:${x.threadId}`, m.cMsgID) : null); if (t && uid && kho.setCx(t.r, uid, icon, uid === this.uid ? '' : d.dName || kho.tenOf(acc, uid), Number(d.ts) || Date.now())) doi = t; }
    if (doi && live) kho.emit('sua', doi);
  }
  nhanDen(l, cot) {
    const { kho, acc } = this, s = new Set();
    for (const x of l || []) { const g = x.type === 1, conv = `${acc}:${g ? 1 : 0}:${x.threadId}`, d = x.data || {}; if (!kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) continue; const ts = kho.q('SELECT ts FROM msg WHERE id=?').get(`${acc}:${d.msgId}`)?.ts ?? kho.q('SELECT ts FROM msg WHERE id=?').get(`${acc}:${d.realMsgId}`)?.ts ?? Date.now(); for (const u of g ? (cot === 'xem' ? d.seenUids : d.deliveredUids) || [] : [String(x.threadId)]) if (u !== this.uid && u !== '0' && kho.setDen(conv, String(u), cot, ts)) s.add(conv); }
    for (const conv of s) this.day('den', { conv, den: this.den(conv) });
  }
  den(conv) { return this.kho.denCua(this.acc, conv); }
  async ghim(conv, on) { const api = this.noi(), c = this.kho.conv(conv); await HET(api.setPinnedConversations(on, c.zid, c.type), 30_000, 'Zalo không trả lời.'); this.dsCu = null; }
  /** giay: -1 là tắt hẳn, 0 là bật lại */
  async tatBao(conv, giay) { const api = this.noi(), c = this.kho.conv(conv); await HET(api.setMute(giay ? { duration: giay, action: 1 } : { action: 3 }, c.zid, c.type), 30_000, 'Zalo không trả lời.'); this.dsCu = null; }
  async doiTen(conv, ten) { return this.doiTenNguoi(this.kho.conv(conv).zid, ten); }
  async doiTenNguoi(uid, ten) { const api = this.noi(), { kho, acc } = this; await HET(api.changeFriendAlias(ten, uid), 30_000, 'Zalo không trả lời.'); kho.ng.dat(acc, uid, ten, kho.ng.gocCua(acc, uid)); if (kho.conv(`${acc}:0:${uid}`)) kho.setConv({ acc, zid: uid, type: 0, name: ten }); }
  /** Chỉ gọi khi chủ bật Báo đã xem trong Cài đặt */
  async daXem(conv, n) {
    const c = this.kho.conv(conv), l = this.kho.q("SELECT m.id,m.uid,m.ts,g.cli,g.type FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.self=0 AND m.uid<>'' ORDER BY m.ts DESC LIMIT ?").all(conv, Math.min(50, Math.max(1, n))); if (!l.length || !this.api) return;
    await this.api.sendSeenEvent(l.map(m => ({ msgId: m.id.slice(this.acc.length + 1), cliMsgId: m.cli, uidFrom: m.uid, idTo: c.type ? c.zid : this.uid, msgType: m.type, st: 0, at: 0, cmd: 0, ts: m.ts })), c.type);
  }
  /** Ảnh động: bỏ trống chữ tìm thì lấy ảnh đang được dùng nhiều. Trả { ds: [{id,url,nho,xem,w,h}], con } */
  async timGif(q, tu = 0) {
    const api = this.noi(), r = await HET(q ? api.mmTimGif({ q, tu, n: 30 }) : api.mmDsGif({ tu, n: 30 }), 20_000, 'Zalo không trả lời.'), l = Array.isArray(r) ? r : r?.data_list || [], H = u => (typeof u === 'string' && /^https:/.test(u) ? u : '');
    return { ds: l.map(g => { const a = g.original || {}, url = H(a.url), nho = H(g.normal?.url) || url, p = g.preview || {}; return { id: String(g.id || ''), url, nho, xem: H(p.url) || nho, w: Number(a.width) || Number(p.width) || 0, h: Number(a.height) || Number(p.height) || 0 }; }).filter(g => g.url && /^[\w-]{1,80}$/.test(g.id)), con: !!r?.has_more };
  }
  /** Bảng tin của nhóm: ghi chú, tin ghim, bình chọn */
  async bang(conv) {
    const { kho, acc } = this, c = kho.conv(conv), r = await HET(this.noi().getListBoard({ page: 1, count: 20 }, c.zid), 20_000, 'Zalo không trả lời.');
    return (r?.items || []).map(({ boardType: t, data: d }) => { const p = JS(d?.params); return t === 3 ? { loai: 'Bình chọn', chu: String(d.question || ''), ts: Number(d.created_time) || 0, ai: kho.tenOf(acc, d.creator), lua: (d.options || []).slice(0, 12).map(x => ({ chu: String(x.content), n: Number(x.votes) || 0 })) } : { loai: t === 2 ? 'Tin ghim' : 'Ghi chú', chu: String(p.title || p.msg || p.extra || '') || 'Ảnh hoặc tệp', ts: Number(d?.createTime) || 0, ai: kho.tenOf(acc, d?.creatorId) }; });
  }
  /** Lần truy cập gần nhất của một người. an: người đó tắt trạng thái truy cập. */
  async xemTruyCap(uid) { const r = await HET(this.noi().lastOnline(uid), 10_000, 'Zalo không trả lời'), t = Number(r?.lastOnline) || 0, ms = t > 1e12 ? t : t > 1e9 ? t * 1000 : 0; return { t: ms > Date.now() + 6e4 ? 0 : Math.min(ms, Date.now()), an: r?.settings?.show_online_status === false }; }
  async truyCap(uid) { try { const v = await HET(this.xemTruyCap(uid), 3000, ''); return v.an ? 0 : v.t; } catch { return 0; } }

  dungLai() { this.tat = true; this.truotVao = this.biTuChoi = 0; this.thoiDB(); clearTimeout(this.hen); try { this.api?.listener.stop(); } catch { /* đã dừng */ } this.api = null; }
  async ngat() { this.dungLai(); this.luu(null); this.kho.set(`${this.acc}.db`, null); this.tat = false; this.daCu = false; this.dat({ st: 'chua' }); }
}
