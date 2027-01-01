// Nối một tài khoản Telegram của người dùng (teleproto, giao thức MTProto chính thức) để đọc và trả lời tin như Zalo và mail.
// Người dùng tự đăng nhập. App chỉ làm điều người dùng bấm, trừ việc báo đã xem khi mở cuộc trò chuyện (Telegram đòi như vậy).
import fs from 'node:fs';
import path from 'node:path';
import { CX, dinhDang, mot } from './norm.mjs';
import { MUC, chia } from '../public/tach.js';
import { mimeOf } from './bot.mjs';
import { docThuMuc } from './thu-muc.mjs';
import { HET } from './zalo.mjs';
import { chongTreo, conChay, noiLai, quaGio } from './noi-tg.mjs';

const NGU = ms => new Promise(r => setTimeout(r, ms).unref?.()), LOI = m => { throw new Error(m); }, MB = 1048576;
const LAU = 'Telegram không trả lời, chưa chắc tin đã đi. Xem lại trên điện thoại trước khi gửi lại.', CHUA = 'Việc này app chưa làm được với Telegram, mở Telegram để làm.';
const sach = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
/** Mã của một cuộc trò chuyện hoặc người: người là số dương, nhóm nhỏ là -số, nhóm lớn là -100số */
export const soCua = p => (!p ? '' : p.userId !== undefined ? String(p.userId) : p.chatId !== undefined ? `-${p.chatId}` : p.channelId !== undefined ? `-100${p.channelId}` : '');
export const tenNguoi = u => (!u ? '' : u.title || [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || (u.username ? `@${u.username}` : '') || (u.deleted ? 'Tài khoản đã xoá' : u.phone ? `+${u.phone}` : ''));
/** Cảm xúc mà Telegram nhận, thay cho hình gần giống trong bảng của Zalo */
const DOI = { '😆': '😁', '😮': '😱', '😂': '🤣', '😄': '😁', '😲': '😱', '☹️': '😢', '😞': '😢', '😥': '😢', '👊': '🤝', '💣': '💔', '🌹': '😘', '🤟': '🤗', '🍻': '🍾', '🎂': '🎉', '🎁': '🎉', '😠': '😡', '🤑': '🤩', '😅': '😁', '😉': '😘', '😖': '🥴', '😕': '🤨', '👋': '🤝', '✌️': '👌', '☀️': '🔥', '🥀': '💔', '😳': '🤯', '🙂': '😁', '😊': '🥰', '☺️': '🥰', '😰': '😨', '😜': '🤪', '🙁': '😢', '😏': '😎', '😓': '😢', '🤭': '🙈', '😌': '👌', '🙄': '🤨', '😋': '😘', '😪': '😴', '😒': '😐', '😤': '😡', '🤫': '🙊', '😵': '🤯', '💀': '👻', '🤕': '😢', '🥺': '😢', '😫': '😢', '😚': '😘', '🤐': '😐', '☕': '🔥', '☝️': '👍', '✊': '💯', '🍺': '🍾' };
export const cxTele = i => (DOI[i] || i).replace(/\ufe0f/g, '');

const LOIVAO = {
  PHONE_CODE_INVALID: 'Mã không đúng, xem lại tin nhắn của Telegram.', PHONE_CODE_EMPTY: 'Chưa nhập mã.', PHONE_CODE_EXPIRED: 'Mã đã hết hạn, bấm lấy mã mới.', PASSWORD_HASH_INVALID: 'Mật khẩu hai lớp của Telegram không đúng.',
  PHONE_NUMBER_INVALID: 'Số điện thoại không đúng. Nhập đủ mã nước, ví dụ +84901234567.', PHONE_NUMBER_BANNED: 'Telegram đang khoá số điện thoại này.', PHONE_NUMBER_UNOCCUPIED: 'Số này chưa có tài khoản Telegram. Cài Telegram trên điện thoại và tạo tài khoản trước.', PHONE_PASSWORD_FLOOD: 'Thử quá nhiều lần, Telegram bắt đợi rồi mới cho đăng nhập.',
  API_ID_INVALID: 'Mã ứng dụng Telegram (api_id, api_hash) không đúng.', API_ID_PUBLISHED_FLOOD: 'Telegram không cho đăng nhập bằng mã ứng dụng này.', AUTH_TOKEN_EXPIRED: 'Mã QR đã hết hạn, bấm lấy mã mới.',
};
const LOITIN = { CHAT_WRITE_FORBIDDEN: 'Nhóm này không cho bạn nhắn.', USER_BANNED_IN_CHANNEL: 'Tài khoản này đang bị chặn nhắn trong nhóm.', PEER_FLOOD: 'Telegram đang hạn chế tài khoản này nhắn cho người lạ.', USER_IS_BLOCKED: 'Người này đã chặn bạn.', YOU_BLOCKED_USER: 'Bạn đang chặn người này trên Telegram.', MESSAGE_TOO_LONG: 'Tin quá dài.', MESSAGE_DELETE_FORBIDDEN: 'Telegram không cho thu hồi tin này.', MESSAGE_ID_INVALID: 'Tin này không còn trên Telegram.', REACTION_INVALID: 'Cuộc trò chuyện này không cho dùng cảm xúc đó.', REACTIONS_TOO_MANY: 'Tin này đã đủ số cảm xúc.', CHAT_SEND_MEDIA_FORBIDDEN: 'Nhóm này không cho gửi ảnh và tệp.', CHAT_SEND_PHOTOS_FORBIDDEN: 'Nhóm này không cho gửi ảnh.', CHAT_SEND_DOCS_FORBIDDEN: 'Nhóm này không cho gửi tệp.', CHAT_SEND_VOICES_FORBIDDEN: 'Nhóm này không cho gửi tin thoại.', PINNED_DIALOGS_TOO_MUCH: 'Telegram không cho ghim thêm, bỏ bớt ghim cũ trước.', AUTH_KEY_UNREGISTERED: 'Telegram đã đăng xuất app.' };
export const loiTg = (e, them = {}) => {
  const m = String(e?.errorMessage || e?.message || e), s = /(?:FLOOD_WAIT|SLOWMODE_WAIT|FLOOD_PREMIUM_WAIT|TAKEOUT_INIT_DELAY)_?(\d+)?/.exec(m), g = Number(e?.seconds || s?.[1]) || 0;
  if (s || e?.seconds) return `Telegram bắt đợi ${g > 90 ? `${Math.ceil(g / 60)} phút` : g ? `${g} giây` : 'một lúc'} rồi mới cho làm tiếp.`;
  return them[m] || LOITIN[m] || LOIVAO[m] || (/[à-ỹđ]/i.test(m) ? m : /ECONN|ETIMEDOUT|EAI_AGAIN|network|Not connected|disconnected|TIMEOUT/i.test(m) ? 'Máy chủ không kết nối được tới Telegram, thử lại sau ít phút.' : `Telegram báo lỗi: ${m.slice(0, 160)}`);
};
/** Thư viện nhận mã dạng số nguyên lớn */
export const soLon = async s => (await import('teleproto')).helpers.returnBigInt(String(s));
const MAT = /AUTH_KEY_UNREGISTERED|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED|AUTH_KEY_DUPLICATED|AUTH_KEY_INVALID/;

const cuocGoi = (a, di) => { const giay = Number(a.duration) || 0, nho = !giay; return { kind: 'call', text: `${a.video ? 'Cuộc gọi video' : 'Cuộc gọi'} ${nho ? (di ? 'đi, không ai nghe' : 'nhỡ') : `${di ? 'đi' : 'đến'}, ${giay < 60 ? `${giay} giây` : `${Math.floor(giay / 60)} phút${giay % 60 ? ` ${giay % 60} giây` : ''}`}`}`, x: sach({ dur: giay * 1000 || undefined, di: di ? 1 : 0, nho: nho ? 1 : undefined }) }; };
const KC = { MessageEntityBold: 'b', MessageEntityItalic: 'i', MessageEntityUnderline: 'u', MessageEntityStrike: 's' };
const chuCua = t => String(typeof t === 'string' ? t : t?.text ?? '');
const MAU = s => (s?.bgDanger ? 'd' : s?.bgSuccess ? 's' : s?.bgPrimary ? 'p' : ''), gonDuoi = l => { while (l.length > 2 && !l.at(-1)) l.pop(); return l; };
/** Một nút dưới tin của bot: [loại, chữ, giá trị, màu]. cb: bấm thì hỏi bot, mk: như cb nhưng Telegram đòi mật khẩu, url: mở trang, chep: chép chữ, ng: mở một người, khac: chỉ Telegram làm được (mini app, trả tiền, trò chơi) */
const nutTg = b => { const [k, v = ''] = b.className === 'KeyboardButtonCallback' ? [b.requiresPassword ? 'mk' : 'cb', Buffer.from(b.data || []).toString('base64')] : /^KeyboardButtonUrl(Auth)?$/.test(b.className) ? ['url', String(b.url || '')] : b.className === 'KeyboardButtonCopy' ? ['chep', String(b.copyText || '')] : b.className === 'KeyboardButtonUserProfile' ? ['ng', String(b.userId)] : ['khac']; return gonDuoi([k, String(b.text || '').slice(0, 200), v, MAU(b.style)]); };
/** Link giấu dưới chữ hoặc viết thiếu https (a), lệnh của bot (l), chữ bấm để chép (c): [vị trí, dài, loại, địa chỉ] */
const lkTg = (E, text) => E.map(e => { const c = e.className, s = text.slice(e.offset, e.offset + e.length); if (c === 'MessageEntityTextUrl') return /^(https?|tg):/i.test(e.url || '') && [e.offset, e.length, 'a', e.url]; if (c === 'MessageEntityUrl') return !/^[a-z][\w+.-]*:\/\//i.test(s) ? [e.offset, e.length, 'a', `https://${s}`] : /^tg:/i.test(s) && [e.offset, e.length, 'a', s]; return c === 'MessageEntityBotCommand' ? [e.offset, e.length, 'l'] : /^MessageEntity(Code|Pre)$/.test(c) && [e.offset, e.length, 'c']; }).filter(Boolean).slice(0, 100);
/** Những người mà một dòng thông báo nhắc tới, để hỏi tên trước khi ghi */
const nguoiTg = a => (a?.className === 'MessageActionChatAddUser' ? a.users || [] : a?.className === 'MessageActionChatDeleteUser' ? [a.userId] : []).map(String);
const HAN = [[2592000, 'tháng'], [604800, 'tuần'], [86400, 'ngày'], [3600, 'giờ'], [60, 'phút'], [1, 'giây']], dai = s => { const [n, t] = HAN.find(h => s >= h[0]) || HAN.at(-1); return `${Math.round(s / n)} ${t}`; };
/** Thông báo trong nhóm Telegram (ai vào, ai rời, đổi tên, ghim tin) thành một câu như Telegram. ngu: ai làm, cách gọi tên, chữ của tin được ghim. */
function baoTg(m, { ai, ma, ten, ghim }) {
  const a = m.action, k = String(a?.className || '').replace('MessageAction', ''), T = a?.title ? `"${a.title}"` : '', A = ai || 'Có người', N = nguoiTg(a), goi = u => { const t = ten(u) || 'một người'; return t === 'Bạn' ? 'bạn' : t; };
  switch (k) {
    case 'ChatCreate': return `${A} đã tạo nhóm ${T}`.trim(); case 'ChannelCreate': return `Nhóm ${T} đã được tạo`; case 'ChatEditTitle': return `${A} đã đổi tên nhóm thành ${T}`; case 'ChatEditPhoto': return `${A} đã đổi ảnh nhóm`; case 'ChatDeletePhoto': return `${A} đã gỡ ảnh nhóm`;
    case 'ChatAddUser': return N.length === 1 && N[0] === ma ? `${A} đã vào nhóm` : `${A} đã thêm ${N.slice(0, 5).map(goi).join(', ')}${N.length > 5 ? ` và ${N.length - 5} người khác` : ''} vào nhóm`;
    case 'ChatDeleteUser': return N[0] === ma ? `${A} đã rời nhóm` : `${A} đã mời ${goi(N[0])} ra khỏi nhóm`; case 'ChatJoinedByLink': return `${A} đã vào nhóm bằng link mời`; case 'ChatJoinedByRequest': return `${A} đã được duyệt vào nhóm`;
    case 'PinMessage': return `${A} đã ghim ${ghim ? `tin nhắn: ${ghim}` : 'một tin nhắn'}`; case 'ContactSignUp': return `${A} vừa bắt đầu dùng Telegram`; case 'ScreenshotTaken': return `${A} đã chụp màn hình cuộc trò chuyện`;
    case 'SetMessagesTTL': return a.period ? `${A} đã đặt tin tự xoá sau ${dai(a.period)}` : `${A} đã tắt tin tự xoá`; case 'GroupCall': return a.duration ? `Cuộc gọi nhóm đã kết thúc, ${dai(a.duration)}` : `${A} đã bắt đầu cuộc gọi nhóm`; case 'TopicCreate': return `${A} đã tạo chủ đề ${T}`; case 'CustomAction': return String(a.message || '').slice(0, 300);
  } return '';
}
/** Tin Telegram → { kind, text, x } như tin Zalo. Trả null nếu là dòng thông báo không cần lưu. */
export const laKenh = e => !!e?.broadcast && !e.megagroup;
/** Cảm xúc của một bài trong kênh: [[hình, số lượt, mình có thả không]]. Kênh không cho biết ai thả, mà số lượt có khi hàng nghìn, nên chỉ giữ con số. */
export const cxKenh = x => { const l = (x?.results || []).map(p => [p.reaction?.emoticon || (p.reaction?.className === 'ReactionPaid' ? '⭐' : ''), Number(p.count) || 0, p.chosenOrder === undefined || p.chosenOrder === null ? 0 : 1]).filter(p => p[0] && p[1]); return l.length ? l : undefined; };
const baiKenh = m => (m.post ? { xm: Number(m.views) || undefined, bl: m.replies?.comments ? Number(m.replies.replies) || 0 : undefined, ky: String(m.postAuthor || '').slice(0, 80) || undefined, cxk: cxKenh(m.reactions) } : {});
export function docTg(m, ngu = null) {
  if (m.className === 'MessageService') { if (m.action?.className === 'MessageActionPhoneCall') return cuocGoi(m.action, !!m.out); const t = ngu && baoTg(m, ngu); return t ? { kind: 'other', text: t, x: { ht: 1 } } : null; }
  if (m.className !== 'Message') return null;
  const text = String(m.message || ''), E = m.entities || [], st = E.filter(e => KC[e.className]).slice(0, 60).map(e => [e.offset, e.length, KC[e.className]]), tag = E.filter(e => /^MessageEntityMention(Name)?$|^InputMessageEntityMentionName$/.test(e.className)).slice(0, 60).map(e => { const u = e.userId?.userId ?? e.userId; return u ? [e.offset, e.length, String(u)] : [e.offset, e.length]; });
  const an = E.find(e => e.className === 'MessageEntityTextUrl' && /^https?:/i.test(e.url || ''))?.url, D = m.media, d = D?.document, at = d?.attributes || [], co = k => at.find(a => a.className === k), f = m.fwdFrom ? tenNguoi(m.forward?.sender || m.forward?.chat) || m.fwdFrom.fromName || '1' : undefined;
  const lk = lkTg(E, text), mk = m.replyMarkup?.className === 'ReplyInlineMarkup' ? m.replyMarkup.rows.map(h => h.buttons.map(nutTg)).filter(h => h.length) : [], co1 = l => (l.length ? l : undefined);
  // Bot hay sửa tin có nút để lật trang nên không ghi "Đã sửa", và đổi luôn ảnh thì phải biết để bỏ ảnh cũ (pid)
  const chung = { ct: f, sua: m.editDate && !m.editHide && !mk.length ? 1 : undefined, mk: co1(mk), ...baiKenh(m), pid: mk.length && (D?.photo?.id ?? d?.id) !== undefined ? String(D.photo?.id ?? d.id) : undefined }, ra = (kind, t, x = {}) => ({ kind, text: t, x: sach({ ...x, ...(text && t.startsWith(text) ? { st: co1(st), tag: co1(tag), lk: co1(lk) } : {}), ...chung }) });
  const bo = m.groupedId ? String(m.groupedId) : undefined; if (D?.ttlSeconds) return ra('other', 'Ảnh hoặc video chỉ xem một lần, mở Telegram để xem.');
  switch (D?.className) {
    case 'MessageMediaPhoto': { const s = (D.photo?.sizes || []).filter(s => s.w).at(-1); return ra('photo', text, { w: s?.w, h: s?.h, bo }); }
    case 'MessageMediaDocument': {
      const mime = d?.mimeType || '', vi = co('DocumentAttributeVideo'), au = co('DocumentAttributeAudio'), im = co('DocumentAttributeImageSize'), name = co('DocumentAttributeFilename')?.fileName || '', size = Number(d?.size) || undefined;
      if (co('DocumentAttributeSticker')) return ra('sticker', co('DocumentAttributeSticker').alt || '', { dn: d?.id !== undefined ? String(d.id) : undefined, dk: mime === 'application/x-tgsticker' || mime === 'video/webm' ? 1 : undefined });
      if (au?.voice) return ra('voice', text, { dur: au.duration ? au.duration * 1000 : undefined, size });
      if (vi) return ra('video', text, { size, dur: vi.duration ? Math.round(vi.duration * 1000) : undefined, name: name || undefined, w: vi.w, h: vi.h, gif: co('DocumentAttributeAnimated') ? 1 : undefined });
      if (/^image\/(jpeg|png|webp|gif)$/.test(mime) && !name) return ra('photo', text, { w: im?.w, h: im?.h, bo });
      return ra('file', text || name || au?.title || 'Tệp', { name: name || (au ? `${[au.performer, au.title].filter(Boolean).join(' - ') || 'Nhạc'}.mp3` : 'Tệp'), size });
    }
    case 'MessageMediaGeo': case 'MessageMediaGeoLive': case 'MessageMediaVenue': { const g = D.geo, u = g?.lat !== undefined ? `https://www.google.com/maps?q=${g.lat},${g.long}` : ''; return ra('loc', [D.title, D.address].filter(Boolean).join(', ') || (D.className === 'MessageMediaGeoLive' ? 'Vị trí trực tiếp' : 'Vị trí'), { url: u }); }
    case 'MessageMediaContact': return ra('card', [D.firstName, D.lastName].filter(Boolean).join(' ') || D.phoneNumber, { phone: D.phoneNumber, uid: Number(D.userId) > 0 ? String(D.userId) : undefined });
    case 'MessageMediaPoll': return ra('poll', [chuCua(D.poll?.question), ...(D.poll?.answers || []).map(a => `• ${chuCua(a.text)}`)].join('\n'), {});
    case 'MessageMediaDice': return ra('text', D.emoticon || '🎲');
    case 'MessageMediaWebPage': { const w = D.webpage; if (w?.url && /^https?:\/\/\S+$/.test(text.trim())) return ra('link', text, { url: text.trim(), name: w.title, mota: w.description?.slice(0, 300) }); break; }
    case 'MessageMediaToDo': { const l = D.todo; return ra('text', [text, chuCua(l?.title), ...(l?.list || []).map(v => `${(D.completions || []).some(x => x.id === v.id) ? '☑' : '☐'} ${chuCua(v.title)}`)].filter(Boolean).join('\n')); }
    case 'MessageMediaGame': return ra('text', [text, `Trò chơi: ${D.game?.title || ''}`, D.game?.description].filter(Boolean).join('\n'));
    case 'MessageMediaInvoice': return ra('text', [text, `Hoá đơn: ${D.title || ''}`, D.description, Number(D.totalAmount) ? `${Number(D.totalAmount).toLocaleString('vi-VN')} ${D.currency || ''}` : ''].filter(Boolean).join('\n'));
    case 'MessageMediaPaidMedia': return ra('text', text || `Ảnh hoặc video phải trả ${Number(D.starsAmount) || ''} sao Telegram mới xem được`);
    case 'MessageMediaGiveaway': case 'MessageMediaGiveawayResults': return ra('text', text || [D.className === 'MessageMediaGiveaway' ? 'Tặng quà Telegram' : 'Kết quả tặng quà Telegram', D.quantity ? `${D.quantity} phần` : '', D.winnersCount ? `${D.winnersCount} người trúng` : '', D.prizeDescription].filter(Boolean).join(', '));
    case 'MessageMediaStory': return ra('text', text || 'Chia sẻ một tin (story) trên Telegram');
    case undefined: break;
    default: if (!text) return ra('other', 'Tin dạng này xem trong Telegram.', { loai: D.className });
  }
  return text ? ra('text', text, { url: an }) : null;
}

/** Telegram, BotFather, Replies, Verification Codes */
export const AN_BOT = new Set(['777000', '93372553', '1271266957', '489000']);

export class NickTele {
  /** env: mã ứng dụng của bot (TG_API_ID, TG_API_HASH) và nhóm đồng bộ cần bỏ qua (TG_GROUP_ID). tao(phien): thay cho thư viện khi thử. */
  constructor({ kho, khoa, acc, log = console.log, bao = () => {}, day = () => {}, tep = null, may = null, env = {}, tao = null, khiVao = () => {}, boKenh = () => false }) { Object.assign(this, { kho, khoa, acc, log, bao, day, tep, may, env, tao, khiVao, boKenh }); this.tt = { st: 'chua' }; this.bo = new Set(); this.chuoi = Promise.resolve(); }
  dat(tt) { this.tt = { ...tt, luc: Date.now() }; this.bao(); }
  get cfg() { const r = this.kho.q('SELECT cfg FROM acc WHERE id=?').get(this.acc); try { return this.khoa.mo(r?.cfg); } catch { return null; } }
  /** Đang gọi được Telegram */
  get san() { return !!this.api && this.tt.st === 'ok'; }
  /** Đã từng nối mà giờ không còn phiên: phải đăng nhập lại. Xét theo thứ đã lưu, để thoát giữa chừng hay khởi động lại máy chủ thì vẫn nhớ. */
  get mat() { return this.tt.st !== 'ok' && !!this.kho.q("SELECT 1 FROM acc WHERE id=? AND src<>''").get(this.acc) && !this.cfg?.phien; }
  luu(o) { this.kho.q('UPDATE acc SET cfg=?, src=? WHERE id=?').run(o ? this.khoa.goi(o) : '', o ? 'qr' : '', this.acc); }
  /** Mã ứng dụng: ưu tiên mã người dùng tự nhập, không có thì dùng mã của bot */
  get ung() { if (this.ungThu) return this.ungThu; const k = this.kho.get('tg.api'); try { if (k?.id) return { id: Number(k.id), hash: this.khoa.mo(k.hash) }; } catch { /* khoá đã đổi */ } return this.env.TG_API_ID && this.env.TG_API_HASH ? { id: Number(this.env.TG_API_ID), hash: this.env.TG_API_HASH } : null; }

  async may1(phien = '') {
    const u = this.ung || LOI('Chưa có mã ứng dụng Telegram (api_id và api_hash).'); if (this.tao) return this.tao(phien, u);
    const { TelegramClient, sessions } = await import('teleproto'), c = new TelegramClient(new sessions.StringSession(phien), u.id, u.hash, { deviceModel: 'Một mối', systemVersion: 'Máy chủ', appVersion: '1.0', langCode: 'vi', systemLangCode: 'vi', connectionRetries: 5, requestRetries: 3, autoReconnect: true, floodSleepThreshold: 30 });
    try { c.setLogLevel('none'); } catch { /* bản khác */ } return chongTreo(c);
  }
  async bo1(c) { try { await HET((c.destroy || c.disconnect).call(c), 10_000, 'chậm'); } catch { /* đã đứt */ } }

  /* ---- đăng nhập ---- */
  /** Đợi người dùng nhập mã hoặc mật khẩu trên màn hình app. Chữ nhập vào đi thẳng tới Telegram, không ghi lại ở đâu. */
  hoi(st, them, A) { return new Promise((ok, ko) => { if (A.signal.aborted) return ko(new Error('HUY')); this.nhanUng(); this.dap = v => { this.dap = null; this.dat({ st: 'noi', viec: 'vao' }); ok(String(v)); }; A.signal.addEventListener('abort', () => ko(new Error('HUY')), { once: true }); this.dat({ st, ...them }); }); }
  /** Bắt đầu đăng nhập bằng mã QR, hoặc bằng số điện thoại khi có sdt */
  /** Telegram đã nhận mã ứng dụng vừa nhập thì mới cất, kẻo mã sai nằm lại mà không sửa được */
  nhanUng() { const u = this.ungThu; if (!u) return; this.ungThu = null; this.kho.set('tg.api', { id: String(u.id), hash: this.khoa.goi(u.hash) }); this.bao(); }
  async vaoTk({ sdt = '', ung = null } = {}) {
    if (this.dangVao) { this.huy(); await this.dangVao.catch(() => {}); } if (this.tt.st === 'ok') return; this.ungThu = ung;
    this.dangVao = this._vaoTk(String(sdt).replace(/[^\d+]/g, '')); try { await this.dangVao; } finally { this.dangVao = this.ungThu = null; }
  }
  async _vaoTk(sdt) {
    const A = this.A = new AbortController(), han = setTimeout(() => { this.quaGio = true; A.abort(); }, 10 * 60_000); han.unref?.(); this.quaGio = false; let c = null, loi = '', cuoi = '', xong = false; this.dat({ st: 'noi', viec: 'vao' });
    try {
      c = await this.may1(); await HET(c.connect(), 30_000, 'TIMEOUT'); const u = this.ung;
      const chung = {
        password: async goi => { const l = loi; loi = ''; return this.hoi('mk', { goi: String(goi || '').slice(0, 100), loi: l }, A); },
        onError: async e => { if (A.signal.aborted) return true; cuoi = String(e.errorMessage || e.message); loi = loiTg(e); return !/PHONE_CODE_INVALID|PHONE_CODE_EMPTY|PASSWORD_HASH_INVALID|is empty/.test(cuoi); },
      };
      if (sdt) await c.signInUser({ apiId: u.id, apiHash: u.hash }, { ...chung, phoneNumber: sdt, phoneCode: async app => { const l = loi; loi = ''; return this.hoi('ma', { app: !!app, sdt: `${sdt.slice(0, -6)}***${sdt.slice(-3)}`, loi: l }, A); }, firstAndLastNames: async () => { throw new Error('PHONE_NUMBER_UNOCCUPIED'); }, emailAddress: async () => { throw new Error('Telegram đòi xác minh email cho số này. Hãy đăng nhập bằng mã QR.'); }, emailVerification: async () => { throw new Error('Telegram đòi xác minh email cho số này. Hãy đăng nhập bằng mã QR.'); } });
      else await c.signInUserWithQrCode({ apiId: u.id, apiHash: u.hash }, { ...chung, abortSignal: A.signal, qrCode: async ({ token, expires }) => { if (!A.signal.aborted && !['mk', 'ok'].includes(this.tt.st)) { this.nhanUng(); this.dat({ st: 'qr', chu: `tg://login?token=${Buffer.from(token).toString('base64url')}`, het: Number(expires) * 1000 || Date.now() + 30_000 }); } } });
      this.nhanUng(); const me = await HET(c.getMe(), 30_000, 'TIMEOUT'), uid = String(me.id), { kho, acc } = this, kia = kho.accs().find(a => a.kind === 'tele' && a.id !== acc && a.src && kho.get(`${a.id}.uid`) === uid), cu = kho.get(`${acc}.uid`);
      if (kia) LOI(`Tài khoản Telegram này đang nối trong app rồi.`);
      if (cu && cu !== uid && kho.q('SELECT 1 FROM msg WHERE id LIKE ? LIMIT 1').get(`${acc}:%`)) LOI('Ô này đang giữ tin của một tài khoản Telegram khác. Hãy thêm một ô mới cho tài khoản này.');
      this.luu({ phien: c.session.save() }); xong = true; await this.vao(c, me);
    } catch (e) {
      if (c && !xong) { try { if (await c.checkAuthorization?.()) await c.invoke(new (await this.Api()).auth.LogOut()); } catch { /* chưa vào được thì không có gì để thoát */ } await this.bo1(c); }
      const h = A.signal.aborted, g = cuoi || String(e.errorMessage || e.message), ngoai = !h && (/FLOOD|BANNED/.test(g) || !(g in LOIVAO || /[à-ỹđ]/i.test(g))); this.dat(h && !this.quaGio ? { st: 'chua' } : { st: 'loi', ngoai, loi: h ? 'Đợi quá lâu nên app dừng lại, bấm đăng nhập lại.' : e.message === 'AUTH_USER_CANCEL' ? loi || loiTg(cuoi) : loiTg(e), ky: String(e.errorMessage || e.message).slice(0, 200), ...(!h && /API_ID/.test(g) ? { ungSai: true } : {}) });
      if (!h) this.log(`[${this.acc}] đăng nhập Telegram: ${e.errorMessage || e.message}`);
    } finally { clearTimeout(han); this.dap = null; }
  }
  huy() { this.A?.abort(); }
  /** Nhận mã hoặc mật khẩu vừa nhập */
  traLoi(v) { if (!this.dap) LOI('Lần đăng nhập này đã hết hạn, làm lại từ đầu.'); if (!String(v || '').trim()) LOI('Chưa nhập gì.'); this.dap(v); }
  async Api() { return (await import('teleproto')).Api; }

  async khoiDong() {
    const g = this.cfg; if (!g?.phien || this.dangMo) return; this.dangMo = true; clearTimeout(this.hen); let c = null;
    try { this.dat({ st: 'noi' }); c = await this.may1(g.phien); await HET(c.connect(), 40_000, 'TIMEOUT'); await this.vao(c, await HET(c.getMe(), 30_000, 'TIMEOUT')); } catch (e) {
      if (c) await this.bo1(c); this.api = null; const m = String(e.errorMessage || e.message);
      if (MAT.test(m) || /undefined|reading 'id'/.test(m)) this.matPhien(m); else { this.dat({ st: 'dut', loi: 'Chưa nối được tới Telegram. App tự thử lại.', ky: m.slice(0, 200) }); if (!this.tat) { this.hen = setTimeout(() => this.khoiDong(), 60_000); this.hen.unref?.(); } }
    } finally { this.dangMo = false; }
  }
  /** Telegram đã đăng xuất app: giữ nguyên tin, xoá phiên hỏng, đòi đăng nhập lại */
  matPhien(m) { this.log(`[${this.acc}] mất phiên Telegram: ${m}`); const c = this.api; this.api = null; if (c) this.bo1(c); this.kho.q("UPDATE acc SET cfg='' WHERE id=?").run(this.acc); this.dat({ st: 'loi', ky: String(m).slice(0, 200) }); }

  async vao(c, me) {
    const { kho, acc } = this; if (!me?.id) throw new Error('AUTH_KEY_UNREGISTERED'); this.api = c; this.me = me; this.uid = String(me.id); this.T = await this.Api();
    kho.set(`${acc}.uid`, this.uid); kho.q('UPDATE acc SET who=? WHERE id=?').run(tenNguoi(me), acc); this.napNguoi(me);
    if (this.tao) c.khiCo = (l, u) => this.nghe(l, u); else { const { events } = await import('teleproto'); c.addEventHandler(e => this.nghe('tin', e.message), new events.NewMessage({})); c.addEventHandler(u => this.nghe('raw', u), new events.Raw({})); }
    this.dat({ st: 'ok' }); try { this.khiVao(this); } catch (e) { this.log(`[${acc}] ${e.message}`); }
    clearInterval(this.nhipT); this.nhipT = setInterval(() => this.kiem(), 60_000); this.nhipT.unref?.();
    this.dangNap = this.napDS().then(() => this.vaGif()).then(() => this.vaKhac()).then(() => this.vaNut?.()).catch(e => { this.log(`[${acc}] danh sách Telegram: ${e.errorMessage || e.message}`); if (MAT.test(e.errorMessage || e.message)) this.matPhien(e.errorMessage || e.message); });
  }
  /** Mỗi phút hỏi một câu nhẹ để biết còn nối không, và xoá các tin đã tới giờ tự xoá */
  async kiem() {
    this.donTan(); const c = this.api; if (!c || this.dangKiem) return; this.dangKiem = true;
    try { await HET(c.invoke(new this.T.updates.GetState()), 25_000, 'TIMEOUT'); this.hong = 0; if (this.tt.st === 'dut' && this.api === c) { this.dat({ st: 'ok' }); this.napDS().catch(() => {}); } } catch (e) {
      const m = String(e.errorMessage || e.message); if (this.api !== c) return; if (MAT.test(m)) this.matPhien(m); else if (/FLOOD/.test(m)) { /* bận, không phải đứt */ } else if (++this.hong >= 2) { if (this.tt.st === 'ok') this.dat({ st: 'dut', loi: 'Mất kết nối tới Telegram. App tự nối lại.' }); if (this.hong >= 5) { this.hong = 0; this.api = null; await this.bo1(c); this.khoiDong(); } }
    } finally { this.dangKiem = false; }
  }

  /** Bản trước lưu ảnh động như video thường: hỏi lại Telegram một lần để đánh dấu */
  async vaGif() {
    const { kho, acc } = this, k = `${acc}.vagif`; if (kho.get(k) || !this.api) return; const by = new Map();
    for (const m of kho.q("SELECT m.r,m.conv,m.x,g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv>=? AND m.conv<? AND m.kind='video' AND COALESCE(json_extract(m.x,'$.dur'),0)<=60000").all(`${acc}:`, `${acc};`)) (by.get(m.conv) || by.set(m.conv, []).get(m.conv)).push(m);
    let hut = 0; for (const [conv, l] of by) try { const e = await this.ai(kho.conv(conv).zid); for (let i = 0; i < l.length; i += 100) { const b = l.slice(i, i + 100), ms = await this.goi(() => this.api.getMessages(e, { ids: b.map(m => Number(m.cli)) })); kho.tx(() => { for (const t of ms || []) { const m = t && b.find(m => Number(m.cli) === t.id); if (m && docTg(t)?.x.gif) kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify({ ...JSON.parse(m.x), gif: 1 }), m.r); } }); await NGU(this.nghi ?? 300); } } catch (e) { if (MAT.test(e.errorMessage || e.message)) throw e; hut++; this.log(`[${acc}] xem lại ảnh động: ${e.errorMessage || e.message}`); }
    if (hut < by.size || !by.size) kho.set(k, 1);
  }

  /** Loại tin bản trước chưa đọc được: hỏi lại Telegram một lần */
  async vaKhac() {
    const { kho, acc } = this, k = `${acc}.vakhac`; if (kho.get(k) || !this.api) return; const by = new Map(), CU = 'Tin dạng này xem trong Telegram.'; let n = 0, hut = 0;
    for (const m of kho.db.prepare("SELECT m.r,m.id,m.ts,m.conv,g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.kind='other' AND m.text=? AND m.conv>=? AND m.conv<?").all(CU, `${acc}:`, `${acc};`)) (by.get(m.conv) || by.set(m.conv, []).get(m.conv)).push(m);
    for (const [conv, l] of by) try { const e = await this.ai(kho.conv(conv).zid); for (let i = 0; i < l.length; i += 100) { const b = l.slice(i, i + 100), ms = await this.goi(() => this.api.getMessages(e, { ids: b.map(m => Number(m.cli)) })); for (const t of ms || []) { const m = t && b.find(m => Number(m.cli) === t.id), d = m && docTg(t); if (!d || (d.kind === 'other' && d.text === CU && !d.x.loai)) continue; kho.thay(m.r, { id: m.id, ts: m.ts, ...d }); n++; } } kho.tinhLai1(conv); } catch (e) { if (MAT.test(e.errorMessage || e.message)) throw e; hut++; this.log(`[${acc}] đọc lại loại tin lạ: ${e.errorMessage || e.message}`); }
    if (n) this.log(`[${acc}] đọc lại ${n} tin trước đây không hiện được: ${[...new Set(kho.db.prepare("SELECT json_extract(x,'$.loai') l FROM msg WHERE kind='other' AND conv>=? AND conv<? AND json_extract(x,'$.loai') IS NOT NULL").all(`${acc}:`, `${acc};`).map(x => x.l))].join(', ') || 'đủ'}`); if (hut < by.size || !by.size) kho.set(k, 1);
  }

  /* ---- danh sách và tin cũ ---- */
  /** Không đưa vào app: tin mã đăng nhập của Telegram, BotFather và bot trả mã (tin có mã khoá), bot zalo-tg cùng nhóm đồng bộ của nó, kho dữ liệu của app */
  boQua(e, zid) { return !e || AN_BOT.has(zid) || zid === String(this.env.TG_GROUP_ID || '') || zid === String(this.env.TG_BOT_ID || '') || !!e.support || !!e.monoforum || !!e.deactivated || !!e.migratedTo || !!e.left || /Forbidden$/.test(e.className || '') || this.boKenh(zid); }
  napNguoi(u) { if (!u?.id || u.className !== 'User') return; const { kho, acc } = this, id = String(u.id), t = tenNguoi(u); if (t && !(u.min && kho.tenOf(acc, id))) kho.setTen(acc, id, t); kho.setAnh(acc, 'u', id, u.photo?.photoId ? `tg:${u.photo.photoId}` : ''); }
  napHoi(e, zid) {
    const { kho, acc } = this, nh = zid.startsWith('-'); if (!nh) { this.napNguoi(e); this.ghiQuen(zid, e); } const c = kho.setConv({ acc, zid, type: nh ? 1 : 0, name: zid === this.uid ? 'Tin đã lưu' : tenNguoi(e) }); if (nh) { kho.setAnh(acc, 'g', zid, e.photo?.photoId ? `tg:${e.photo.photoId}` : ''); const n = Number(e.participantsCount) || 0, x = kho.get(`tv:${c}`) || {}; if (n && x.n !== n) kho.set(`tv:${c}`, { ...x, n }); } return c;
  }
  /** Ai có trong danh bạ Telegram: thư mục của Telegram phân biệt người quen với người lạ */
  ghiQuen(zid, e) { if (e.min) return; const k = `${this.acc}.lh`, l = this.kho.get(k) || [], co = l.includes(zid); if (co !== !!e.contact) this.kho.set(k, co ? l.filter(z => z !== zid) : [...l, zid]); }
  /** Thư mục trò chuyện người dùng xếp bên Telegram. Lấy không được thì giữ danh sách cũ. */
  async napThuMuc() {
    const c = this.api, { T, kho, acc } = this; if (!c) return; const r = await this.goi(() => c.invoke(new T.messages.GetDialogFilters())), l = docThuMuc(r, p => (p?.className === 'InputPeerSelf' ? this.uid : soCua(p)));
    if (JSON.stringify(kho.get(`${acc}.tm`) || []) !== JSON.stringify(l)) { kho.set(`${acc}.tm`, l); kho.emit('nap'); }
  }
  /** Các cuộc trò chuyện gần nhất: tên, ghim, tắt thông báo, chưa đọc, rồi lấy tin còn thiếu */
  async napDS({ nhieu = 300 } = {}) {
    if (this.dangDS) return; this.dangDS = true; const { kho, acc } = this, c = this.api; let them = 0, k = 0;
    try {
      const ds = await this.goi(() => c.getDialogs({ limit: nhieu })), L = [], doi = new Set(), tinh = () => { if (doi.size) kho.tinhLai(acc, [...doi]); doi.clear(); }; // chỉ tính lại cuộc vừa có tin mới, tính hết cả tài khoản thì app khựng nửa giây mỗi 15 phút
      kho.tx(() => ds.forEach((d, i) => {
        const g = d.dialog || d, zid = soCua(g.peer), e = d.entity; if (!zid || !e) return; if (this.boQua(e, zid)) { this.bo.add(zid); this.lot?.(zid); return; } this.bo.delete(zid); const moi = !kho.conv(`${acc}:${zid.startsWith('-') ? 1 : 0}:${zid}`), id = this.napHoi(e, zid), mu = Number(g.notifySettings?.muteUntil) || 0, tat = mu * 1000 > Date.now() ? (mu > 2_000_000_000 ? -1 : mu * 1000) : 0;
        kho.q('UPDATE conv SET ghim=?,tat=? WHERE id=?').run(g.pinned ? ds.length - i : 0, tat, id); if (moi && g.folderId === 1) kho.q('UPDATE conv SET an=? WHERE id=?').run(Date.now(), id);
        L.push({ id, zid, top: Number(g.topMessage) || 0, unread: Number(g.unreadCount) || 0, goi: Number(g.unreadMentionsCount) || 0, ra: Number(g.readOutboxMaxId) || 0 });
      })); kho.emit('nap'); await this.napThuMuc().catch(e => { if (MAT.test(e.errorMessage || e.message)) throw e; this.log(`[${acc}] thư mục Telegram: ${e.errorMessage || e.message}`); });
      for (const d of L) {
        if (this.api !== c || this.tat || this.ngung) return; const t = kho.get(`cu:${d.id}`) || {}, truoc = kho.conv(d.id)?.last_ts || 0; let bu = 0;
        if (d.top > (t.max || 0)) { doi.add(d.id); them += bu = await this.napMoi(d, t.max || 0).catch(e => { if (MAT.test(e.errorMessage || e.message)) throw e; this.log(`[${acc}] tin cũ: ${e.errorMessage || e.message}`); return 0; }); if (++k % 10 === 0) { tinh(); kho.emit('nap'); } await NGU(this.nghi ?? 350); }
        if (bu) kho.tinhLai1(d.id); /* tính lại giờ tin cuối ngay, kẻo điện thoại hỏi bù đúng lúc này thì không thấy cuộc này */ kho.q('UPDATE conv SET unread=? WHERE id=?').run(kho.conChuaDoc(d.id, d.unread), d.id); if (d.goi) kho.q('UPDATE conv SET goi=last_ts WHERE id=? AND goi=0').run(d.id); if (bu && t.max && d.unread) kho.emit('bu', { conv: d.id, tu: truoc }); /* tin lỡ lúc mất kết nối: điện thoại có bong bóng chat cũng phải biết */
        const m = d.ra && kho.q('SELECT ts FROM msg WHERE id=?').get(this.ma(d.zid, d.ra)); if (m) kho.setDen(d.id, d.zid.startsWith('-') ? '0' : d.zid, 'xem', m.ts);
      }
      tinh(); kho.vaTen(acc); kho.emit('nap'); if (them || nhieu > 100) this.log(`[${acc}] Telegram: ${L.length} cuộc trò chuyện, thêm ${them} tin`);
    } finally { this.dangDS = false; }
  }
  /** Tin mới hơn số đã có. Lần đầu lấy 50 tin gần nhất, các lần sau bù cho đủ. */
  async napMoi(d, max) {
    const e = await this.ai(d.zid), k = `cu:${d.id}`; let n = 0, off = 0, dem = 0, min = 0, cao = max;
    for (;;) {
      const l = await this.goi(() => this.api.getMessages(e, { limit: max ? 100 : 50, minId: max, ...(off ? { offsetId: off } : {}) })); if (!l.length) break; dem += l.length; min = Math.min(...l.map(m => m.id)); cao = Math.max(cao, ...l.map(m => m.id));
      this.kho.tx(() => { for (const m of [...l].reverse()) if (this.nhan(m, d.id, false)) n++; }); if (!max || l.length < 100 || dem >= 3000) break; off = min; await NGU(this.nghi ?? 350);
    }
    const t = this.kho.get(k) || {}; this.kho.set(k, { ...t, max: Math.max(cao, d.top || 0, t.max || 0), min: t.min || min || 0, het: t.het || (!max && dem < 50) }); return n;
  }
  /** Cuộn lên trên cùng thì lấy thêm một trang 100 tin cũ hơn từ Telegram */
  async cuHon(conv) {
    this.noi(); const c = this.kho.conv(conv), k = `cu:${conv}`, t = this.kho.get(k) || {}; if (t.het) return { them: 0, het: true }; const l = await this.goi(async () => this.api.getMessages(await this.ai(c.zid), { limit: 100, ...(t.min ? { offsetId: t.min } : {}) })); let n = 0;
    this.kho.tx(() => { for (const m of [...l].reverse()) if (this.nhan(m, conv, false)) n++; }); const het = l.length < 100; this.kho.set(k, { ...t, min: l.length ? Math.min(...l.map(m => m.id)) : t.min, max: t.max || (l.length ? Math.max(...l.map(m => m.id)) : 0), het }); this.kho.tinhLai1(conv); return { them: n, het };
  }
  /** Dừng việc lấy tin cũ trong lúc dựng lại dữ liệu, để không ghi chen vào giữa */
  async ngungNap(on) { this.ngung = on; if (on) for (let i = 0; this.dangDS && i < 400; i++) await NGU(50); }
  async dongBoDS() { if (this.api && this.tt.st === 'ok') await this.napDS({ nhieu: 100 }).catch(e => this.log(`[${this.acc}] ${e.errorMessage || e.message}`)); }
  /** Gọi Telegram, gặp lời bảo đợi ngắn thì đợi rồi gọi lại */
  async goi(f, han = 60_000) { for (let i = 0; ; i++) try { return await HET(f(), han, 'TIMEOUT'); } catch (e) { const g = Number(e.seconds) || 0; if (!g || g > 120 || i >= 3) throw e; await NGU((g + 1) * 1000); } }
  async ai(zid) {
    const c = this.api, n = await soLon(zid);
    try { return await c.getInputEntity(n); } catch (e) { if (this.timLan > Date.now() - 6e5) LOI('Không tìm thấy cuộc trò chuyện này trên Telegram nữa.'); this.timLan = Date.now(); await c.getDialogs({}); return c.getInputEntity(n).catch(() => LOI('Không tìm thấy cuộc trò chuyện này trên Telegram nữa.')); }
  }

  /* ---- tin đến ---- */
  /** Mã tin trong kho: nhóm lớn đánh số riêng từng nhóm, còn lại đánh số chung cả tài khoản */
  ma(zid, id) { return zid.startsWith('-100') ? `${this.acc}:${zid}_${id}` : `${this.acc}:${id}`; }
  /** Lần lượt từng cái một để tin không lộn thứ tự */
  nghe(loai, u) { this.chuoi = this.chuoi.then(() => (loai === 'tin' ? this.moi(u) : this.raw(u))).catch(e => this.log(`[${this.acc}] ${e.errorMessage || e.message}`)); return this.chuoi; }
  async moi(m) {
    if (!m?.peerId) return; const { kho, acc } = this, zid = soCua(m.peerId), conv = `${acc}:${zid.startsWith('-') ? 1 : 0}:${zid}`; if (this.bo.has(zid)) return;
    if (!kho.conv(conv)) { const e = await this.api.getEntity(m.peerId).catch(() => null); if (!e) return; if (this.boQua(e, zid)) { this.bo.add(zid); return; } this.napHoi(e, zid); }
    const s = soCua(m.fromId) || (m.out ? this.uid : zid); if (/^\d+$/.test(s) && s !== this.uid && !kho.tenOf(acc, s)) this.napNguoi(m.sender || await this.api.getEntity(m.fromId || m.peerId).catch(() => null));
    if (m.className === 'MessageService') for (const u of nguoiTg(m.action)) if (/^\d+$/.test(u) && u !== this.uid && !kho.tenOf(acc, u)) this.napNguoi(await soLon(u).then(i => this.api.getEntity(i)).catch(() => null));
    const r = this.nhan(m, conv, true), k = `cu:${conv}`, t = kho.get(k) || {}; if (m.id > (t.max || 0)) kho.set(k, { ...t, max: m.id, min: t.min || m.id }); if (r && m.mentioned && !m.out) kho.q('UPDATE conv SET goi=(SELECT ts FROM msg WHERE r=?) WHERE id=? AND type=1').run(r, conv);
  }
  nhan(m, conv, live) {
    const { kho, acc } = this, zid = conv.slice(conv.indexOf(':', acc.length + 1) + 1), self = !!m.out || (zid === this.uid), f = soCua(m.fromId), uid = self ? this.uid : f || (zid.startsWith('-') ? '' : zid);
    if (!self && m.sender && /^\d+$/.test(uid) && !kho.tenOf(acc, uid)) this.napNguoi(m.sender); const who = self ? '' : /^\d+$/.test(uid) ? kho.tenOf(acc, uid) || tenNguoi(m.sender) : tenNguoi(m.sender) || kho.conv(conv)?.name || '', t = docTg(m, { ai: self ? 'Bạn' : who, ma: uid, ten: u => (u === this.uid ? 'Bạn' : kho.tenOf(acc, u)), ghim: m.action?.className === 'MessageActionPinMessage' && m.replyTo?.replyToMsgId ? mot(kho.q('SELECT kind,text FROM msg WHERE id=?').get(this.ma(zid, m.replyTo.replyToMsgId)) || { kind: 'text', text: '' }).slice(0, 120) : '' }); if (!t) return null;
    const R = m.replyTo, g = R?.replyToMsgId && !(R.forumTopic && !R.replyToTopId) && !R.replyToPeerId ? this.ma(zid, R.replyToMsgId) : '', q = g && kho.q('SELECT who,self,kind,text FROM msg WHERE id=?').get(g), reply = g ? { who: q ? (q.self ? 'Bạn' : q.who) : '', text: String(R.quoteText || q?.text || (q ? '' : 'Tin trước đó')).slice(0, 300), g: g.slice(acc.length + 1) } : null;
    const id = this.ma(zid, m.id), r = kho.add({ id, conv, ts: m.date * 1000 + (m.id % 1000), uid: /^\d+$/.test(uid) ? uid : '', self, who, ...t, reply }, live), co = r || kho.q('SELECT r FROM msg WHERE id=?').get(id)?.r;
    if (r) kho.setGoc(r, { cli: String(m.id), type: 'tg' }); if (co && m.ttlPeriod) { kho.q('INSERT OR REPLACE INTO tan(r,at) VALUES(?,?)').run(co, (m.date + m.ttlPeriod) * 1000); if (!kho.get('tan.co')) kho.set('tan.co', true); /* từ đây kho trên Telegram phải lọc (lib/loc-tan.mjs) */ } if (co && m.reactions && !m.post) this.napCx(co, m.reactions); if (!self && !who && /^\d+$/.test(uid)) this.xinAnh([uid]); return r;
  }
  /** Ai chưa biết tên thì hỏi Telegram */
  xinAnh(uids) {
    const { kho, acc } = this; this.can ??= new Set(); for (const u of uids) if (/^\d+$/.test(u || '') && !kho.tenOf(acc, u)) this.can.add(u); if (!this.can.size || this.dangTen) return; this.dangTen = true;
    setTimeout(async () => { try { for (const u of [...this.can].slice(0, 200)) { this.can.delete(u); if (!this.api) break; const e = await this.api.getEntity(await soLon(u)).catch(() => null); if (e) this.napNguoi(e); await NGU(this.nghi ?? 200); } if (kho.vaTen(acc)) kho.emit('nap'); } catch (e) { this.log(`[${acc}] tên: ${e.message}`); } finally { this.dangTen = false; } }, this.nghi ?? 1500).unref?.();
  }
  /** Ghi lại toàn bộ cảm xúc của một tin theo bản Telegram vừa gửi */
  napCx(r, x) {
    const { kho, acc } = this; kho.q('DELETE FROM cx WHERE r=?').run(r); const dem = {};
    for (const p of x.recentReactions || []) { const i = p.reaction?.emoticon; if (!i) continue; const u = p.my ? this.uid : soCua(p.peerId); dem[i] = (dem[i] || 0) + 1; kho.setCx(r, u, `e:${i}`, u === this.uid ? '' : kho.tenOf(acc, u), Number(p.date) * 1000 || Date.now()); }
    for (const p of x.results || []) { const i = p.reaction?.emoticon; if (!i) continue; if (p.chosenOrder !== undefined && p.chosenOrder !== null && kho.setCx(r, this.uid, `e:${i}`)) dem[i] = (dem[i] || 0) + 1; for (let k = dem[i] || 0; k < Math.min(Number(p.count), 99); k++) kho.setCx(r, `~${k}`, `e:${i}`); }
  }
  async raw(u) {
    const { kho, acc } = this, P = u.peer ? soCua(u.peer) : u.channelId !== undefined ? `-100${u.channelId}` : u.chatId !== undefined ? `-${u.chatId}` : u.userId !== undefined ? String(u.userId) : '', conv = P && `${acc}:${P.startsWith('-') ? 1 : 0}:${P}`, tin = id => kho.q('SELECT r,conv,ts FROM msg WHERE id=?').get(this.ma(P, id));
    switch (u.className) {
      case 'UpdateEditMessage': case 'UpdateEditChannelMessage': return this.sua(u.message);
      case 'UpdateNewMessage': case 'UpdateNewChannelMessage': return u.message?.className === 'MessageService' ? this.moi(u.message) : undefined; // thư viện chỉ báo tin thường, dòng thông báo và cuộc gọi phải lấy ở đây
      case 'UpdateDeleteMessages': for (const i of u.messages) this.xoaHan(kho.q('SELECT r,conv FROM msg WHERE id=?').get(`${acc}:${i}`)); return;
      case 'UpdateDeleteChannelMessages': for (const i of u.messages) this.xoaHan(tin(i)); return;
      case 'UpdateUserStatus': { const id = `${acc}:0:${soCua(u.userId)}`, x = u.status; if (kho.conv(id) && /Online|Offline/.test(x?.className || '')) this.day('truycap', { conv: id, t: x.className === 'UserStatusOnline' ? Date.now() : x.wasOnline * 1000 }); return; }
      case 'UpdateReadHistoryInbox': case 'UpdateReadChannelInbox': if (kho.conv(conv)) { const n = kho.conChuaDoc(conv, Number(u.stillUnreadCount) || 0); kho.q('UPDATE conv SET unread=?, goi=CASE WHEN ?=0 THEN 0 ELSE goi END WHERE id=?').run(n, n, conv); kho.emit('nap'); } return;
      case 'UpdateReadHistoryOutbox': case 'UpdateReadChannelOutbox': { const m = tin(u.maxId); if (m && kho.setDen(m.conv, P.startsWith('-') ? '0' : P, 'xem', m.ts)) this.day('den', { conv: m.conv, den: this.den(m.conv) }); return; }
      case 'UpdateUserTyping': case 'UpdateChatUserTyping': case 'UpdateChannelUserTyping': { const c = kho.conv(conv), a = u.fromId ? soCua(u.fromId) : P; if (c && a !== this.uid && !/Cancel/.test(u.action?.className || '')) this.day('go', { conv, ai: kho.tenOf(acc, a) || (c.type ? '' : c.name) }); return; }
      case 'UpdateMessageReactions': { const m = tin(u.msgId); if (m) { kho.tx(() => this.napCx(m.r, u.reactions)); kho.emit('sua', m); } return; }
      case 'UpdateDialogFilter': case 'UpdateDialogFilterOrder': case 'UpdateDialogFilters': clearTimeout(this.henTM); this.henTM = setTimeout(() => this.napThuMuc().catch(e => this.log(`[${acc}] thư mục Telegram: ${e.errorMessage || e.message}`)), this.nghiTM ?? 1500); this.henTM.unref?.(); return;
      case 'UpdateConnectionState': return;
    }
  }
  /** im: chỉ ghi, nơi gọi tự báo màn hình. Trả true nếu tin có đổi. */
  sua(m, im = false) {
    if (!m?.peerId) return; const { kho } = this, c = kho.q('SELECT r,conv,ts,kind,text,x FROM msg WHERE id=?').get(this.ma(soCua(m.peerId), m.id)), t = docTg(m); if (!c || !t) return;
    if (c.text !== t.text || c.kind !== t.kind || c.x !== JSON.stringify(t.x)) { const p = JSON.parse(c.x).pid; if (p && p !== t.x.pid) this.tep?.quen(c.r); kho.thay(c.r, { id: this.ma(soCua(m.peerId), m.id), ts: c.ts, ...t }); kho.tinhLai1(c.conv); if (!im) kho.emit('sua', c); return true; }
  }
  /** Telegram xoá tin cho cả hai bên thì app cũng xoá nội dung và tệp, không giữ lại */
  xoaHan(m) { if (!m) return; this.kho.emit('thuhoi', m.r); for (const f of this.kho.xoaHan(m.r)) try { fs.rmSync(f, { force: true }); } catch { /* đã mất */ } this.kho.tinhLai1(m.conv); this.kho.emit('sua', m); }
  donTan() { for (const m of this.kho.q('SELECT t.r,m.conv FROM tan t JOIN msg m ON m.r=t.r WHERE t.at<? AND m.id LIKE ?').all(Date.now(), `${this.acc}:%`)) this.xoaHan(m); }

  /* ---- tệp ---- */
  goc(r) { const { kho, acc } = this, m = kho.q('SELECT m.r,m.id,m.conv,m.ts,m.uid,m.self,m.text,m.kind,m.x,g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.r=?').get(Number(r)); if (!m || !m.conv.startsWith(`${acc}:`)) LOI('Tin này không thao tác được trên Telegram.'); return { ...m, msgId: Number(m.cli), c1: kho.conv(m.conv) }; }
  /** Việc tải, gửi tệp: quá giờ thì bỏ đường cũ, nối lại rồi làm lại một lần. f nhận (cham, signal) như conChay. */
  async tai(f, ms = 100_000) { const c = this.noi(); try { return await conChay(f, ms); } catch (e) { if (!quaGio(e) || this.api !== c) throw e; if (await noiLai(c)) this.log(`[${this.acc}] đường tải Telegram bị treo, đã nối lại`); return conChay(f, ms); } }
  /** Tải tệp của một tin từ Telegram về đường dẫn dich (chưa có đuôi). Trả null nếu tin không còn. */
  async taiVe(r, dich, max, tien = () => {}) {
    this.noi(); const m = this.goc(r), e = await this.ai(m.c1.zid), [t] = await this.goi(() => this.api.getMessages(e, { ids: [m.msgId] })); if (!t?.media || t.media.ttlSeconds) return null;
    const d = t.media.document, size = Number(d?.size) || 0; if (size > max) return { lon: true, size }; const mime = d?.mimeType || 'image/jpeg', name = (d?.attributes || []).find(a => a.fileName)?.fileName || '', duoi = path.extname(name) || { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'video/mp4': '.mp4', 'audio/ogg': '.ogg', 'audio/mpeg': '.mp3', 'application/pdf': '.pdf' }[mime] || '', p = `${dich}${duoi.toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8)}`, lan = Date.now(); let tam = '', k = 0; // mỗi lần làm lại dùng một tên khác, lỡ lần trước còn ghi dở cũng không lẫn vào
    try { await this.tai((cham, signal) => { if (tam) fs.rmSync(tam, { force: true }); tam = `${p}.${lan}-${++k}.part`; return this.api.downloadMedia(t, { outputFile: tam, signal, progressCallback: n => { cham(); tien(Number(n), size); } }); }); fs.chmodSync(tam, 0o600); const n = fs.statSync(tam).size; if (!n || (size && n !== size)) throw new Error('tải thiếu'); fs.renameSync(tam, p); return { path: p, name: name || undefined, mime: mimeOf(p) !== 'application/octet-stream' ? mimeOf(p) : mime, size: n }; } catch (x) { fs.rmSync(tam, { force: true }); throw x; }
  }
  /** Ảnh đại diện, id dạng t1:u:123. to: bản lớn (640 điểm) để xem kín khung */
  async taiAnh(id, _url, to = false) { const c = this.noi(), e = await this.ai(id.split(':')[2]), b = await HET(c.downloadProfilePhoto(e, { isBig: to }), 30_000, 'TIMEOUT'); return Buffer.isBuffer(b) ? b : null; }

  /* ---- gửi và thao tác ---- */
  noi() { if (!this.san) LOI('Telegram đang mất kết nối'); return this.api; }
  /** Thư viện chỉ nhận đường dẫn hoặc đúng loại này; đưa đồ vật khác vào thì báo "Cannot use … as file" */
  async coFile() { if (!this.File && !this.tao) this.File = (await import('teleproto/client/uploads.js')).CustomFile; return this.File; }
  /** Một tệp trên đĩa, gửi đi dưới tên khác */
  async tepTen(ten, p) { const F = await this.coFile(), size = fs.statSync(p).size; return F ? new F(ten, size, p) : { path: p, name: ten, size, thuNghiem: true }; }
  /** Chữ đang soạn thành chữ và kiểu chữ của Telegram: đậm, nghiêng, gạch, nhắc tên */
  async kieuChu(s, co, tag = []) {
    const { T } = this, { text, st } = dinhDang(s, co), K = { b: T.MessageEntityBold, i: T.MessageEntityItalic, u: T.MessageEntityUnderline, s: T.MessageEntityStrike }, E = st.filter(x => K[x[2]]).map(([offset, length, k]) => new K[k]({ offset, length })); let i = 0;
    for (const t of tag) { const k = `@${t.ten}`, p = text.indexOf(k, i); if (p < 0 || t.uid === '-1') continue; i = p + k.length; const u = await this.ai(t.uid).catch(() => null); if (u) E.push(new T.InputMessageEntityMentionName({ offset: p, length: k.length, userId: new T.InputUser({ userId: u.userId, accessHash: u.accessHash }) })); } return { text, E };
  }
  async gui(conv, o, con = () => {}) {
    if (o.the || o.gif) LOI(CHUA); const c = this.noi(), { kho } = this, cv = kho.conv(conv), e = await this.ai(cv.zid).catch(x => LOI(loiTg(x))), tep = o.tep || [], T = this.T, L = async (p, han = 60_000) => HET(p, han, LAU).catch(x => LOI(loiTg(x)));
    const xep = (m, t) => { if (!m) return; const r = this.nhan(m, conv, true) || kho.q('SELECT r FROM msg WHERE id=?').get(this.ma(cv.zid, m.id))?.r; const k = `cu:${conv}`, q = kho.get(k) || {}; if (m.id > (q.max || 0)) kho.set(k, { ...q, max: m.id, min: q.min || m.id }); if (r && t && this.tep) this.tep.nhanSan(r, t); };
    const reply = o.trich ? this.goc(o.trich).msgId : undefined, kieu = (s, co, tag) => (o.nguyen ? { text: s, E: [] } : this.kieuChu(s, co, tag));
    if (o.dan) { xep(await this.guiDan(e, o.dan, reply)); con({ dan: undefined, trich: undefined }); if (!o.text && !tep.length) return; }
    if (o.thoai && tep[0]) { const t = tep[0], f = path.join(path.dirname(t.path), 'thoai.ogg'); if (path.basename(t.path) !== 'thoai.ogg') { if (!this.may?.ogg) LOI('Máy chủ chưa đổi được ghi âm'); await this.may.ogg(t.path, `${path.dirname(t.path)}.ogg`); fs.rmSync(t.path, { force: true }); fs.renameSync(`${path.dirname(t.path)}.ogg`, f); } xep(await L(c.sendFile(e, { file: f, voiceNote: true, attributes: [new T.DocumentAttributeAudio({ voice: true, duration: o.thoai })], replyTo: reply }), 300_000), { ...t, name: 'thoai.ogg', path: f, size: fs.statSync(f).size }); con({ thoai: undefined, tep: [], trich: undefined }); return; }
    const dau = o.nguyen ? { text: String(o.text || ''), st: [] } : dinhDang(String(o.text || ''), o.st); let chu = dau.text, kc = dau.st, tag = o.tag, kem = tep.length && chu.length <= 1000 ? await kieu(chu, kc, tag) : null, rep = reply;
    // Chữ dài quá mức một tin thì tách ra gửi lần lượt, chỉ tin đầu là trả lời
    if (chu && !kem) { let n = 0; while (chu) { const D = chia(chu, kc, tag, MUC.t), p = D[0]; if (!p) break; if (n || D.length > 1) o.tien?.(n, n + D.length, true); if (n) await NGU(300); if (o.tinHieu?.aborted) LOI('Đã huỷ'); const { text, E } = await kieu(p.text, p.st, p.tag); xep(await L(c.sendMessage(e, { message: text, formattingEntities: E, replyTo: rep }))); rep = undefined; ({ text: chu, st: kc = [], tag } = p.con); con({ ...p.con, trich: undefined }); n++; } if (n > 1) o.tien?.(n, n, true); }
    const anh = tep.filter(t => /\.(jpe?g|png|webp)$/i.test(t.name) && t.size <= 10 * MB && !t.laTep), khac = tep.filter(t => !anh.includes(t)), F = t => (this.File ? new this.File(t.name, t.size, t.path) : t.path); if (tep.length) await this.coFile(); const gon = l => l.map(({ path: _, ...t }) => t);
    for (let i = 0; i < anh.length; i += 10) { const l = anh.slice(i, i + 10), s = await L(c.sendFile(e, { file: l.length > 1 ? l.map(F) : F(l[0]), caption: kem?.text || '', formattingEntities: kem?.E || [], replyTo: rep }), 300_000); [].concat(s).forEach((m, k) => xep(m, l[k])); kem = null; rep = undefined; con({ text: '', st: undefined, trich: undefined, tag: undefined, tep: gon([...anh.slice(i + 10), ...khac]) }); }
    for (let i = 0; i < khac.length; i++) { const t = khac[i], v = !t.laTep && /\.(mp4|mov)$/i.test(t.name); xep(await this.guiTo(e, { file: F(t), caption: kem?.text || '', formattingEntities: kem?.E || [], forceDocument: !v, supportsStreaming: v || undefined, replyTo: rep }, t, o), t); kem = null; rep = undefined; con({ text: '', st: undefined, trich: undefined, tag: undefined, tep: gon(khac.slice(i + 1)) }); }
  }
  /** Gửi nhãn dán. d.gui: nhãn dán sẵn có trên Telegram, gọi với cách gửi. d.tep: hình của nơi khác đã đổi sang dạng nhãn dán của Telegram (lib/dan.mjs). */
  async guiDan(e, d, replyTo) {
    const c = this.noi(), { T } = this, L = async (p, han = 60_000) => HET(p, han, LAU).catch(x => LOI(loiTg(x, { CHAT_SEND_STICKERS_FORBIDDEN: 'Nhóm này không cho gửi nhãn dán.', PREMIUM_ACCOUNT_REQUIRED: 'Nhãn dán này chỉ tài khoản Telegram trả tiền mới gửi được.' }))); if (d.gui) return L(d.gui(file => c.sendFile(e, { file, replyTo })));
    if (!d.tep) LOI(CHUA); const { path: p, name, dong } = d.tep, S = new T.DocumentAttributeSticker({ alt: d.e || '🙂', stickerset: new T.InputStickerSetEmpty() }), file = await this.tepTen(name, p);
    return L(c.sendFile(e, { file, replyTo, attributes: dong ? [new T.DocumentAttributeVideo({ duration: 3, w: 512, h: 512, nosound: true }), S] : [new T.DocumentAttributeImageSize({ w: 512, h: 512 }), S], ...(dong ? {} : { forceDocument: true }) }), 120_000);
  }
  /** Gửi một tệp: còn nhúc nhích thì còn đợi, đứng yên 3 phút thì thôi. Có báo phần trăm và huỷ được giữa chừng. */
  async guiTo(e, p, t, { tien = () => {}, tinHieu } = {}) {
    let het = false; const c = this.noi(); try {
      return await conChay((cham, signal) => { const b = f => { cham(); het = f >= 1; tien(Math.min(t.size, Math.round(f * t.size)), t.size); }; for (const s of [signal, tinHieu]) { if (s?.aborted) b.isCanceled = true; s?.addEventListener('abort', () => { b.isCanceled = true; }, { once: true }); } tien(0, t.size); return c.sendFile(e, { ...p, progressCallback: b }); }, 3 * 6e4);
    } catch (x) { if (tinHieu?.aborted) throw x; if (quaGio(x)) { await noiLai(c); LOI(het ? LAU : 'Mạng tới Telegram bị đứng nên tệp chưa đi. Bấm Gửi lại để gửi lại.'); } LOI(loiTg(x)); }
  }
  async lam(f, them) { this.noi(); return HET(f(), 30_000, 'Telegram không trả lời.').catch(e => LOI(loiTg(e, them))); }
  async thuHoi(r) { const m = this.goc(r); if (!m.self) LOI('Chỉ thu hồi được tin của mình'); await this.lam(async () => this.api.deleteMessages(await this.ai(m.c1.zid), [m.msgId], { revoke: true })); this.xoaHan(m); }
  /** Sửa chữ của tin mình đã gửi. Link giấu dưới chữ và tên được nhắc mà chữ đó còn nguyên thì giữ lại. */
  async suaTin(r, { text = '', st, tag = [] } = {}) {
    const m = this.goc(r), x = JSON.parse(m.x || '{}'), chu = String(text).trim(), { T } = this; if (!m.self) LOI('Chỉ sửa được tin của mình'); if (!['text', 'photo', 'video', 'file', 'link'].includes(m.kind)) LOI('Loại tin này không sửa được'); if (!chu && m.kind === 'text') LOI('Tin không được để trống. Muốn bỏ tin thì bấm Thu hồi.'); if (chu.length > (m.kind === 'text' ? 4096 : 1024)) LOI(`Telegram chỉ cho ${m.kind === 'text' ? '4.096' : '1.024'} ký tự một tin`);
    const cu = (x.tag || []).filter(([p, n, u]) => u && !tag.some(t => `@${t.ten}` === m.text.slice(p, p + n))), k = await this.kieuChu(chu, st, tag); for (const [p, n, u, url] of [...cu.map(([p, n, u]) => [p, n, u]), ...(x.lk || []).filter(([p, n, l, url]) => l === 'c' || (l === 'a' && ![`https://${m.text.slice(p, p + n)}`, m.text.slice(p, p + n)].includes(url))).map(([p, n, l, url]) => [p, n, '', l === 'c' ? 'c' : url])]) { const s = m.text.slice(p, p + n), i = k.text.indexOf(s); if (!s || i < 0) continue; if (url === 'c') k.E.push(new T.MessageEntityCode({ offset: i, length: n })); else if (url) k.E.push(new T.MessageEntityTextUrl({ offset: i, length: n, url })); else { const a = await this.ai(u).catch(() => null); if (a) k.E.push(new T.InputMessageEntityMentionName({ offset: i, length: n, userId: new T.InputUser({ userId: a.userId, accessHash: a.accessHash }) })); } }
    k.E.sort((a, b) => a.offset - b.offset); const t = await this.lam(async () => this.api.editMessage(await this.ai(m.c1.zid), { message: m.msgId, text: k.text, formattingEntities: k.E }), { MESSAGE_EDIT_TIME_EXPIRED: 'Tin gửi đã quá 48 giờ nên Telegram không cho sửa nữa.', MESSAGE_NOT_MODIFIED: 'Tin chưa có gì thay đổi.', MESSAGE_AUTHOR_REQUIRED: 'Chỉ sửa được tin của mình' }); if (t?.className === 'Message') this.sua(t); return { ok: true };
  }
  /** Xoá ở phía mình. Nhóm lớn của Telegram chỉ có xoá cho mọi người nên không làm. */
  async xoaMinh(r) { const m = this.goc(r); if (m.c1.zid.startsWith('-100')) LOI('Nhóm Telegram này không có kiểu xoá riêng phía mình.'); await this.lam(async () => this.api.deleteMessages(await this.ai(m.c1.zid), [m.msgId], { revoke: false })); }
  async thaCx(m, icon) {
    const i = icon && cxTele(CX[icon] || ''), T = this.T; await this.lam(async () => this.api.invoke(new T.messages.SendReaction({ peer: await this.ai(m.c1.zid), msgId: m.msgId, reaction: i ? [new T.ReactionEmoji({ emoticon: i })] : [] })), { REACTION_INVALID: 'Cuộc trò chuyện này không cho dùng cảm xúc đó.' }); return i;
  }
  async camXuc(r, icon) {
    const m = this.goc(r), i = await this.thaCx(m, icon); this.kho.setCx(m.r, this.uid, ''); if (i) this.kho.setCx(m.r, this.uid, `e:${i}`); this.kho.emit('sua', { conv: m.conv, r: m.r });
  }
  den(conv) { return this.kho.denCua(this.acc, conv); }
  async ghim(conv, on) { const c = this.kho.conv(conv), T = this.T; await this.lam(async () => this.api.invoke(new T.messages.ToggleDialogPin({ pinned: on || undefined, peer: new T.InputDialogPeer({ peer: await this.ai(c.zid) }) }))); }
  async tatBao(conv, giay) { const c = this.kho.conv(conv), T = this.T; await this.lam(async () => this.api.invoke(new T.account.UpdateNotifySettings({ peer: new T.InputNotifyPeer({ peer: await this.ai(c.zid) }), settings: new T.InputPeerNotifySettings({ muteUntil: giay === -1 ? 2147483647 : giay ? Math.round(Date.now() / 1000) + giay : 0 }) }))); }
  /** Mở cuộc trò chuyện là báo đã xem, như chính Telegram. Điều khoản API không cho xem lén. */
  async daXem(conv) { const c = this.kho.conv(conv), m = this.kho.q('SELECT g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv=? ORDER BY m.ts DESC LIMIT 1').get(conv); if (!m || !this.api) return; await this.api.markAsRead(await this.ai(c.zid), undefined, { maxId: Number(m.cli) }); }
  /** Báo đang nhập, màn hình gọi tối đa 5 giây một lần */
  async dangGo(conv) { const c = this.kho.conv(conv), T = this.T; if (!this.api || this.tt.st !== 'ok') return; await this.api.invoke(new T.messages.SetTyping({ peer: await this.ai(c.zid), action: new T.SendMessageTypingAction() })).catch(() => {}); }
  async xemTruyCap(uid) { const u = await HET(this.api.getEntity(await soLon(uid)), 10_000, 'Telegram không trả lời'), s = u?.status, t = s?.className === 'UserStatusOnline' ? Date.now() : s?.wasOnline ? s.wasOnline * 1000 : 0; return { t, an: !t }; }
  async truyCap(uid) { try { return (await HET(this.xemTruyCap(uid), 3000, '')).t; } catch { return 0; } }
  /** Thành viên nhóm, lấy khi mở cột thông tin. Nhóm ẩn danh sách thì thôi. */
  async napTV(conv) {
    const { kho, acc } = this, c = kho.conv(conv), k = `tv:${conv}`, x = kho.get(k) || {}; if (c?.type !== 1 || x.luc > Date.now() - 6 * 36e5 || !this.api) return;
    try { const l = await this.goi(async () => this.api.getParticipants(await this.ai(c.zid), { limit: 200 }), 20_000), vai = p => (/Creator/.test(p?.className || '') ? 2 : /Admin/.test(p?.className || '') ? 1 : 0); kho.tx(() => { for (const u of l) this.napNguoi(u); kho.setTV(conv, l.map(u => String(u.id)), String(l.find(u => vai(u.participant) === 2)?.id || ''), l.filter(u => vai(u.participant) === 1).map(u => String(u.id))); kho.set(k, { ...x, n: Math.max(x.n || 0, l.total || l.length), luc: Date.now() }); }); } catch (e) { kho.set(k, { ...x, luc: Date.now() }); this.log(`[${acc}] thành viên nhóm: ${e.errorMessage || e.message}`); }
  }
  /** Thông tin một người: Telegram chỉ cho biết tên, tên người dùng, số điện thoại nếu người đó cho xem */
  async xemNguoi(uid) {
    const { kho, acc } = this; if (!/^\d+$/.test(uid)) LOI('Không rõ người này'); const u = await this.goi(async () => this.api.getEntity(await this.ai(uid)), 20_000), s = u.status, sdt = String(u.phone || '');
    return { uid, ten: kho.tenOf(acc, uid) || [u.firstName, u.lastName].filter(Boolean).join(' '), tenDung: String(u.username || ''), anh: kho.anh(acc, 'u', uid), bia: '', chu: '', sdt: /^84\d{9}$/.test(sdt) ? `0${sdt.slice(2)}` : sdt && `+${sdt}`, me: !!u.self, tele: true, bot: !!u.bot || undefined, truy: s?.className === 'UserStatusOnline' ? Date.now() : s?.wasOnline ? s.wasOnline * 1000 : 0 };
  }
  /** Mở cuộc trò chuyện riêng với một người trong nhóm */
  moRieng(uid) { const { kho, acc } = this; if (!/^\d+$/.test(uid)) LOI('Không mở được'); return { conv: kho.setConv({ acc, zid: uid, type: 0, name: kho.tenOf(acc, uid) }) }; }

  dungLai() { this.tat = true; this.huy(); clearTimeout(this.hen); clearInterval(this.nhipT); const c = this.api; this.api = null; if (c) this.bo1(c); }
  /** Ngắt: đăng xuất app khỏi Telegram để phiên không còn dùng được, giữ lại tin đã về */
  async ngat() { const c = this.api; if (c) try { await HET(c.invoke(new this.T.auth.LogOut()), 15_000, 'TIMEOUT'); } catch (e) { this.log(`[${this.acc}] đăng xuất: ${e.errorMessage || e.message}`); } this.dungLai(); this.luu(null); this.tat = false; this.dat({ st: 'chua' }); }
}
for (const k of ['bang', 'doiTen', 'mauZalo', 'xoaChung', 'xemPoll', 'taoPoll', 'boPoll', 'themLua', 'dongPoll', 'taoGhiChu', 'dsHen', 'taoHen', 'xoaHen', 'taoNhom', 'themTV', 'xoaTV', 'phoNhom', 'truongNhom', 'tenNhom', 'anhNhom', 'linkNhom', 'choDuyet', 'duyet', 'roiNhom', 'xemLink', 'vaoLink', 'dangTuXoa', 'tuXoa', 'loiMoi', 'timSdt', 'nguoi', 'ketBan', 'quanHe']) NickTele.prototype[k] ??= async () => LOI(CHUA);
