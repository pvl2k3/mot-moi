// Telegram giả: một "đám mây" giữ người, nhóm, tin và tệp của một tài khoản. Tin dùng đúng lớp dữ liệu của thư viện teleproto.
// Kênh kho cũng nằm trong đám mây này, nên hai máy chủ thử dùng chung một đám mây là thử được việc dựng lại trên máy mới.
import fs from 'node:fs';
import path from 'node:path';
import { Api, helpers } from 'teleproto';

export const B = s => helpers.returnBigInt(String(s)), P = z => { z = String(z); return z.startsWith('-100') ? new Api.PeerChannel({ channelId: B(z.slice(4)) }) : z.startsWith('-') ? new Api.PeerChat({ chatId: B(z.slice(1)) }) : new Api.PeerUser({ userId: B(z) }); };
const zid = p => (p?.userId !== undefined ? String(p.userId) : p?.chatId !== undefined ? `-${p.chatId}` : p?.channelId !== undefined ? `-100${p.channelId}` : String(p));
const loi = (m, seconds) => Object.assign(new Error(m), { errorMessage: m, seconds });
export const nguoi = (id, firstName, o = {}) => new Api.User({ id: B(id), accessHash: B(1), firstName, ...o });
export const nhomLon = (id, title, o = {}) => new Api.Channel({ id: B(id), accessHash: B(1), title, photo: new Api.ChatPhotoEmpty(), date: 1, megagroup: true, ...o });
export const nhomNho = (id, title, o = {}) => new Api.Chat({ id: B(id), title, photo: new Api.ChatPhotoEmpty(), participantsCount: 3, date: 1, version: 1, ...o });

export class MayTg {
  constructor({ me = nguoi('7000', 'Sếp', { lastName: 'Thử' }), mk2 = '' } = {}) { Object.assign(this, { me, mk2 }); this.ai = new Map([['7000', me]]); this.tin = new Map(); this.tepB = new Map(); this.so = 100; this.kenhSo = 900000; this.phien = new Set(); this.khach = new Set(); this.goi = []; this.dlg = new Map(); this.truoc = null; }
  them(e, o = {}) { const z = e.className === 'User' ? String(e.id) : e.className === 'Chat' ? `-${e.id}` : `-100${e.id}`; this.ai.set(z, e); if (!this.tin.has(z)) this.tin.set(z, []); this.dlg.set(z, { pinned: false, unread: 0, ra: 0, muteUntil: 0, ...o }); return z; }
  /** Bỏ một tin vào đám mây. b: nội dung tệp đi kèm */
  bo(z, o = {}, b = null) {
    const l = this.tin.get(z), id = z.startsWith('-100') ? (l.at(-1)?.id || 0) + 1 : ++this.so, { tu, truoc = 0, ...x } = o, m = new Api.Message({ id, peerId: P(z), date: Math.floor(Date.now() / 1000) - truoc, message: '', ...(tu ? { fromId: P(tu) } : {}), ...x }); if (b) this.tepB.set(`${z}/${id}`, b); l.push(m); return m;
  }
  day(loai, u) { for (const c of this.khach) c.khiCo?.(loai, u); }
  /** Tin mới tới ngay lúc đang nối */
  toi(z, o, b) { const m = this.bo(z, o, b); if (!m.out && this.dlg.get(z)) this.dlg.get(z).unread++; this.day('tin', m); return m; }
  static anh(w = 640, h = 480) { return new Api.MessageMediaPhoto({ photo: new Api.Photo({ id: B(1), accessHash: B(1), fileReference: Buffer.alloc(1), date: 1, sizes: [new Api.PhotoSize({ type: 'x', w, h, size: 100 })], dcId: 1 }) }); }
  static tl(size, mimeType, attributes) { return new Api.MessageMediaDocument({ document: new Api.Document({ id: B(1), accessHash: B(1), fileReference: Buffer.alloc(1), date: 1, mimeType, size: B(size), dcId: 1, attributes }) }); }
  static tep(b, ten, mime = 'application/pdf') { return MayTg.tl(b.length, mime, [new Api.DocumentAttributeFilename({ fileName: ten })]); }

  tao = phien => {
    const M = this; let ph = phien, noi = false, tatE = null; const can = () => { if (M.sap) throw new Error('Not connected'); if (!M.phien.has(ph)) throw loi('AUTH_KEY_UNREGISTERED'); }, l = p => { const z = zid(p); if (!M.tin.has(z)) throw loi('PEER_ID_INVALID'); return M.tin.get(z); }, vao = () => { ph = `phien-${M.phien.size + 1}-${Math.random().toString(36).slice(2)}`; M.phien.add(ph); return M.me; };
    const mk = async o => { if (!M.mk2) return vao(); for (;;) { const v = await o.password('con mèo'); if (v === M.mk2) return vao(); if (await o.onError(loi('PASSWORD_HASH_INVALID'))) throw new Error('AUTH_USER_CANCEL'); } };
    const c = {
      session: { save: () => ph }, async connect() { if (M.sap) throw new Error('ETIMEDOUT'); noi = true; M.khach.add(c); }, async destroy() { noi = false; M.khach.delete(c); tatE?.(); }, async checkAuthorization() { return M.phien.has(ph); }, async getMe() { can(); return M.me; }, addEventHandler() {},
      async signInUserWithQrCode(_, o) { let n = 0; await new Promise((ok, ko) => { const g = () => o.qrCode({ token: Buffer.from(`ma-${++n}`), expires: Math.floor(Date.now() / 1000) + 30 }); g(); M.quet = ok; o.abortSignal.addEventListener('abort', () => ko(new Error('QR login aborted'))); }); return mk(o); },
      async signInUser(_, o) { M.sdt = o.phoneNumber; if (o.phoneNumber === '+84000000000') throw loi('PHONE_NUMBER_INVALID'); if (o.phoneNumber === '+84999999999') { if (await o.onError(await o.firstAndLastNames().catch(e => e))) throw new Error('AUTH_USER_CANCEL'); } for (;;) { const v = await o.phoneCode(true); if (v === '12345') return mk(o); if (await o.onError(loi('PHONE_CODE_INVALID'))) throw new Error('AUTH_USER_CANCEL'); } },
      async invoke(q) {
        M.goi.push(q.className); if (q.className === 'auth.LogOut') { M.phien.delete(ph); return true; } can();
        if (q.className === 'channels.CreateChannel') { const e = new Api.Channel({ id: B(++M.kenhSo), accessHash: B(1), title: q.title, photo: new Api.ChatPhotoEmpty(), date: 1, broadcast: true, creator: true }); M.them(e); M.bo(`-100${M.kenhSo}`, {}); return { chats: [e] }; }
        if (q.className === 'messages.SendReaction') { const e = q.reaction[0]?.emoticon; if (e && !['👍', '❤', '😁', '😱', '😭', '😡'].includes(e)) throw loi('REACTION_INVALID'); M.cx = [q.msgId, e]; } if (q.className === 'messages.UpdatePinnedMessage') M.ghim = q.id; return true;
      },
      async getDialogs({ limit = 1e9 } = {}) { can(); return [...M.dlg].map(([z, d]) => ({ entity: M.ai.get(z), date: M.tin.get(z).at(-1)?.date || 0, dialog: { peer: P(z), topMessage: M.tin.get(z).at(-1)?.id || 0, pinned: d.pinned, unreadCount: d.unread, unreadMentionsCount: 0, readOutboxMaxId: d.ra, notifySettings: { muteUntil: d.muteUntil }, folderId: d.folder } })).sort((a, b) => b.date - a.date).slice(0, limit); },
      async getInputEntity(p) { can(); const z = zid(p), e = M.ai.get(z); if (!e) throw new Error('Could not find the input entity'); return { ...P(z), accessHash: B(1) }; }, async getEntity(p) { can(); const e = M.ai.get(zid(p)); if (!e) throw new Error('không thấy'); return e; },
      async getMessages(p, o) { can(); M.goi.push('getMessages'); const a = l(p); if (o.ids) return o.ids.map(i => a.find(m => m.id === i)); return a.filter(m => (!o.offsetId || m.id < o.offsetId) && m.id > (o.minId || 0)).slice(-(o.limit || 100)).reverse(); },
      async sendMessage(p, o) { can(); if (M.cham) throw loi('FLOOD_WAIT_300', 300); const z = zid(p); return M.bo(z, { out: true, message: o.message, entities: o.formattingEntities, fromId: P('7000'), ...(o.replyTo ? { replyTo: new Api.MessageReplyHeader({ replyToMsgId: o.replyTo }) } : {}) }); },
      async sendFile(p, o) { can(); if (M.cham) throw loi('FLOOD_WAIT_300', 300); const z = zid(p), mot = (f, cap) => { const duong = f.path || f, b = fs.readFileSync(duong), ten = f.name || path.basename(duong), a = /\.(png|jpe?g)$/i.test(ten) && !o.forceDocument; return M.bo(z, { out: true, fromId: P('7000'), message: cap, media: a ? MayTg.anh() : o.voiceNote ? MayTg.tl(b.length, 'audio/ogg', o.attributes) : MayTg.tep(b, ten, 'application/octet-stream') }, b); }; M.gui = o; return Array.isArray(o.file) ? o.file.map((f, i) => mot(f, i ? '' : o.caption)) : mot(o.file, o.caption); },
      async downloadMedia(m, o) { can(); M.goi.push('downloadMedia'); fs.writeFileSync(o.outputFile, M.tepB.get(`${zid(m.peerId)}/${m.id}`)); return o.outputFile; }, async downloadProfilePhoto() { can(); return M.anhDD; },
      async *iterDownload(media, o) { can(); const k = [...M.tin].flatMap(([z, a]) => a.filter(m => m.media === media).map(m => `${z}/${m.id}`))[0], b = M.tepB.get(k); if (o.offset % (512 * 1024) || o.requestSize !== 512 * 1024) throw loi('LIMIT_INVALID'); let p = o.offset, da = 0; for (;;) { const x = b.subarray(p, p + o.requestSize); if (x.length) yield x; p += x.length; da += x.length; if (x.length < o.requestSize || da >= o.limit) return; } },
      async deleteMessages(p, ids, o) { can(); M.xoa = [ids, o]; const z = zid(p); M.tin.set(z, l(p).filter(m => !ids.includes(m.id))); }, async markAsRead(p, _, o) { can(); M.xem = [zid(p), o.maxId]; }, async getParticipants() { can(); return Object.assign([M.me, ...[...M.ai.values()].filter(e => e.className === 'User' && e !== M.me)].slice(0, 5).map((u, i) => Object.assign(Object.create(u), { participant: { className: i ? 'ChannelParticipant' : 'ChannelParticipantCreator' } })), { total: 5 }); },
    }; return c;
  };
}
