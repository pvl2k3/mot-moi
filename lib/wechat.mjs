// Nối tài khoản WeChat cá nhân. Phần nói chuyện với WeChat là chương trình agent-wechat (https://github.com/thisnick/agent-wechat, giấy phép MIT) chạy trên PC của chủ,
// vì người làm ra nó khuyên tránh nhất là đăng nhập từ địa chỉ của trung tâm dữ liệu. PC mở đường hầm SSH ngược về máy chủ, app chỉ hỏi nó qua HTTP ở 127.0.0.1 hay một ổ cắm trong thư mục dữ liệu.
// App không tự đăng nhập và không tự gửi gì: chủ tự quét mã, mọi việc khác đều do người dùng bấm. WeChat không cho phần mềm ngoài nên có rủi ro bị khoá; màn hình nối phải nói rõ và chờ người dùng đồng ý.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { coAnh, coHan, dinhDang } from './norm.mjs';
import { mimeOf } from './bot.mjs';
import { MUC, chia } from '../public/tach.js';

const LOI = m => { throw new Error(m); }, PHUT = 6e4, NGU = ms => new Promise(r => setTimeout(r, ms));
const CHUA = 'Việc này app chưa làm được với WeChat, mở WeChat trên điện thoại để làm.', CHUACAI = 'Chưa cài phần nối WeChat.', DAXUAT = 'WeChat đã đăng xuất khỏi app. Đăng nhập lại trong Cài đặt.';
const PCTAT = 'PC đang tắt hoặc mất mạng nên WeChat tạm ngưng. Mở PC lên là app tự nối lại.', PCDUNG = 'Phần nối WeChat trên PC chưa chạy. Khởi động lại PC là nó tự chạy.', CHAM = 'PC trả lời quá lâu. Thử lại sau ít phút.';
/** Phần nối chạy ngay trên máy chủ: hỏng thì máy chủ tự mở lại, đừng bảo người dùng đi bật PC */
const TAICHO = 'Phần nối WeChat trên máy chủ đang mở lại, thử lại sau ít phút.', CHAMCHU = 'Phần nối WeChat trả lời quá lâu. Thử lại sau ít phút.';
const KHONGRO = 'Không rõ tin đã đi chưa. Kiểm tra trong WeChat trên điện thoại trước khi gửi lại.';
/** Lỗi mà không rõ tin đã đi chưa: dù chủ đang bấm Huỷ cũng không được coi là đã huỷ */
const kro = (m = KHONGRO) => Object.assign(new Error(m), { khongRo: true });
/** Mức của WeChat: tệp và video 512 MB, ảnh và tin thoại 25 MB */
export const TEP_WX = 512, ANH_WX = 26_214_383;
const sach = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
export const LA_NHOM = /@(im\.)?chatroom$/;
const LA_ANH = /\.(jpe?g|png|webp)$/i, LA_VIDEO = /\.(mp4|mov|m4v|3gp|3g2)$/i;
/** Mục có sẵn của WeChat, app tự đặt tên cho dễ hiểu */
const TRUYEN = 'filehelper', TEN_HT = { [TRUYEN]: 'Truyền tệp', weixin: 'Đội ngũ WeChat', notifymessage: 'Thông báo dịch vụ' }, GIU_HT = new Set(Object.keys(TEN_HT));
/** Chỗ chứa riêng của WeChat (gom tài khoản công khai, lời mời kết bạn, dịch vụ cũ đã bỏ), không phải cuộc trò chuyện nên không đưa vào app */
const CHUA_RIENG = new Set(['fmessage', 'medianote', 'qmessage', 'tmessage', 'floatbottle', 'masssendapp', 'newsapp', 'blogapp', 'weibo', 'qqmail', 'qqsync', 'lbsapp', 'shakeapp', 'brandsessionholder', 'brandservicesessionholder', 'service_officialaccounts', 'appbrandcustomerservicemsg', '@opencustomerservicemsg', 'wa_app_kefu_message', '@placeholder_foldgroup', 'notification_messages']);
/** Tài khoản công khai, dịch vụ, thông báo: để ở mục Khác cho khỏi lẫn với người thật */
const laPhu = (u, loai) => loai === 'business' || (loai === 'system' && u !== TRUYEN && u !== 'weixin') || u === 'notifymessage' || u === 'wxzhifu' || u.startsWith('gh_');
const CO_MSG = /^msg_/, KHAC_NICK = 'Nick vừa quét khác với nick ô này đang giữ nên app chưa nối. Bấm đăng nhập lại rồi quét bằng đúng nick, hoặc thêm một ô WeChat mới cho nick kia.';

/* ---------- nội dung tin ---------- */
const BC = JSON.parse(fs.readFileSync(new URL('./wx-emoji.json', import.meta.url), 'utf8')), RE_BC = new RegExp(Object.keys(BC).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
/** WeChat gửi biểu cảm bằng chữ như [微笑], [Smile] hay /::). Dấu cách riêng sau tên được nhắc cũng đổi về dấu cách thường. */
export const doiBC = s => String(s ?? '').replace(RE_BC, k => BC[k]).replace(/\u2005/g, ' ');
const LOAI_TRICH = { 3: 'photo', 34: 'voice', 43: 'video', 62: 'video', 47: 'sticker', 48: 'loc', 42: 'card' }, LOAI_APP = { 6: 'file', 130: 'file', 74: 'file', 8: 'sticker', 5: 'link', 4: 'link', 3: 'link', 51: 'link' };
const TEN_LOAI = { photo: 'Ảnh', voice: 'Tin thoại', video: 'Video', sticker: 'Nhãn dán', file: 'Tệp', loc: 'Vị trí', card: 'Danh thiếp', link: 'Liên kết' };
const MUC_CT = { image: 'Ảnh', voice: 'Tin thoại', video: 'Video', link: 'Liên kết', location: 'Vị trí', music: 'Bài hát', file: 'Tệp', contact_card: 'Danh thiếp', chat_history: 'Đoạn trò chuyện', mini_program: 'Chương trình nhỏ', note: 'Ghi chú', channels: 'Video Channels', channels_live: 'Phát trực tiếp', sticker: 'Nhãn dán', other: 'Tin khác' };
const daiGiay = g => (g < 60 ? `${g} giây` : `${Math.floor(g / 60)} phút${g % 60 ? ` ${g % 60} giây` : ''}`);
const cuocGoi = (s, toi) => {
  const o = s.outcome || 'unknown', g = Math.round(Number(s.durationSeconds)) || 0, dau = s.media === 'video' ? 'Cuộc gọi video' : 'Cuộc gọi', duoc = o === 'connected' || o === 'ended' || g > 0;
  const chu = duoc ? `${toi ? 'đi' : 'đến'}${g ? `, ${daiGiay(g)}` : ''}` : o === 'answered_elsewhere' ? 'đến, đã nghe trên máy khác' : /elsewhere$/.test(o) ? 'đến, đã từ chối trên máy khác' : toi ? `đi, ${/declined_by_peer/.test(o) ? 'bên kia từ chối' : /busy/.test(o) ? 'bên kia đang bận' : o === 'canceled' ? 'đã huỷ' : 'không ai nghe'}` : o === 'declined' ? 'đến, đã từ chối' : 'nhỡ';
  return { text: `${dau} ${chu}`, x: { dur: g * 1000 || undefined, di: toi ? 1 : 0, nho: duoc || /elsewhere$|^declined$/.test(o) ? undefined : 1 } };
};
const TIEN = { pending: '', pending_delayed: '', accepted: 'Đã nhận.', accepted_delayed: 'Đã nhận.', rejected: 'Đã trả lại.', expired: 'Đã hết hạn.', opened: 'Đã mở.', all_opened: 'Đã có người nhận hết.' };
/** Đoạn trò chuyện được chuyển tiếp: ghi lại thành chữ, mỗi dòng một tin */
const doanCT = h => { const o = [`Đoạn trò chuyện được chuyển tiếp${h.title ? `: ${h.title}` : ''}`]; for (const i of (h.items || []).slice(0, 60)) { const n = MUC_CT[i.kind], chu = doiBC(i.text || i.title || '').trim(); o.push(`${i.senderName ? `${i.senderName}: ` : ''}${i.kind === 'text' ? chu : `[${n || 'Tin khác'}]${chu ? ` ${chu}` : ''}`}${i.url && !chu.includes(i.url) ? ` ${i.url}` : ''}`); } if (h.truncated || h.items?.length > 60) o.push('...'); return o.join('\n').slice(0, 6000); };

/** Tin của WeChat → { kind, text, x } như tin Zalo. m.tep: tên và cỡ tệp app đã hỏi thêm. ten(mã WeChat): tên đang hiện, so(mã WeChat): mã số trong app. Trả null khi tin không có gì để hiện. */
export function docWx(m, { own = '', ten = () => '', so = () => '' } = {}) {
  const t = m.type, a = t === 49 ? m.appMessageType : null, s = m.summary || {}, f = m.tep || {}, toi = m.direction === 'outgoing', chu = doiBC(t === 1 && !m.quote ? tachTrich(m.body)?.text ?? m.body : m.body), ra = (kind, text, x = {}) => ({ kind, text: text || '', x: sach({ ...x, hz: coHan(text) || coHan(x.name) ? 1 : undefined }) }), bo = m.mediaGroup?.id, NOI = 'Mở WeChat trên điện thoại để xem.';
  if (s.kind === 'pat') { const ai = u => (u === own ? 'bạn' : ten(u) || 'một người'), T = ai(s.fromId); return ra('other', `${T[0].toUpperCase()}${T.slice(1)} đã vỗ nhẹ ${s.fromId === s.pattedId ? 'chính mình' : ai(s.pattedId)}${s.suffix ? ` ${s.suffix}` : ''}`, { ht: 1 }); }
  if (s.kind === 'contact_card') return ra('card', s.nickname || s.alias || 'Danh thiếp', { uid: s.cardKind === 'personal' && s.username ? so(s.username) : '' });
  if (s.kind === 'call' || t === 50) { const c = cuocGoi(s, toi); return ra('call', c.text, c.x); }
  if (s.kind === 'transfer') return ra('other', [`Chuyển khoản WeChat${s.amountText ? ` ${s.amountText}` : ''}${s.memo ? `: ${s.memo}` : ''}`, TIEN[s.status] ?? '', !TIEN[s.status] && !toi ? 'Mở WeChat trên điện thoại để nhận.' : ''].filter(Boolean).join('\n'));
  if (s.kind === 'red_packet') return ra('other', [`Lì xì WeChat${s.greeting ? `: ${s.greeting}` : ''}`, TIEN[s.status] ?? '', !TIEN[s.status] && !toi ? 'Mở WeChat trên điện thoại để nhận.' : ''].filter(Boolean).join('\n'));
  if (s.kind === 'split_bill') return ra('other', `Chia tiền${s.title ? `: ${s.title}` : ''}\n${NOI}`);
  if (s.kind === 'file_upload') return ra('file', s.filename || 'Tệp', { name: s.filename || 'Tệp', size: s.size || undefined, cho: 1 });
  if (s.kind === 'group_announcement') return ra('text', `Thông báo nhóm:\n${doiBC(s.text)}`);
  if (s.kind === 'group_note') { const l = (s.entries || []).map(e => e.text).filter(x => typeof x === 'string' && x.trim()); return ra('text', doiBC([`Ghi chú nhóm${s.title ? `: ${s.title}` : ''}`, ...l].join('\n')).slice(0, 6000)); }
  if (s.kind === 'mini_program') return ra('other', `Chương trình nhỏ${s.title || s.appName ? `: ${s.title || s.appName}` : ''}\n${NOI}`);
  if (s.kind === 'channels_live') return ra('other', `Phát trực tiếp${s.title || s.hostName ? `: ${[s.hostName, s.title].filter(Boolean).join(', ')}` : ''}\n${NOI}`);
  if (s.kind === 'location_sharing') return ra('other', `Chia sẻ vị trí trực tiếp${s.title ? `: ${s.title}` : ''}\n${NOI}`);
  if (s.kind === 'note') return ra('text', doiBC([s.title, s.excerpt].filter(Boolean).join('\n')) || 'Ghi chú');
  switch (t) {
    case 1: return chu ? ra('text', chu) : null;
    case 3: return ra('photo', '', { w: f.w, h: f.h, size: f.size, bo });
    case 34: return ra('voice', '', { dur: f.dur });
    case 43: case 62: return ra('video', '', { w: f.w, h: f.h, size: f.size, bo });
    case 47: return ra('sticker', '', { me: 1, w: f.w, h: f.h });
    case 48: { const l = m.location || {}; return ra('loc', [l.name, l.address].filter(Boolean).join(', ') || 'Vị trí', { url: Number.isFinite(l.latitude) && Number.isFinite(l.longitude) ? `https://www.google.com/maps?q=${l.latitude},${l.longitude}` : '' }); }
    case 10000: case 10002: { const c = chu.trim(); return c ? ra('other', c, { ht: 1 }) : null; }
    case 49: break;
    default: return ra('other', chu || `Tin dạng này app chưa đọc được.\n${NOI}`);
  }
  if (m.chatHistory?.items?.length) return ra('text', doanCT(m.chatHistory));
  if (a === 6 || a === 130) return ra('file', f.name || 'Tệp', { name: f.name || 'Tệp', size: f.size });
  if (a === 74 || a === 131) return ra('file', f.name || 'Tệp', { name: f.name || 'Tệp', size: f.size, cho: 1 });
  if (a === 8) return ra('sticker', '', { me: 1, w: f.w, h: f.h });
  if (a === 57) return ra('text', chu || 'Tin trả lời');
  const l = m.link; if (l) { const mota = String(l.music?.singer || l.description || '').trim(); return l.url ? ra('link', doiBC(l.title) || l.url, { url: l.url, name: l.sourceName && l.sourceName !== l.title ? l.sourceName : '', mota: mota && mota !== l.title && mota !== l.url ? mota.slice(0, 300) : '', hinh: f.hinh ? 'wx' : '' }) : ra('other', [`${l.durationSeconds !== undefined || a === 51 ? 'Video Channels' : 'Liên kết'}${l.sourceName ? ` của ${l.sourceName}` : ''}${l.title ? `: ${doiBC(l.title)}` : ''}`, NOI].join('\n')); }
  return ra('other', chu || `Tin dạng này app chưa đọc được.\n${NOI}`);
}
/** Khung trích dẫn. g là mã tin gốc, để bấm vào là tới đúng tin. */
export const trichWx = (q, { own = '', ten = () => '', so = () => '' } = {}) => {
  const k = q.type === 49 ? LOAI_APP[q.appMessageType] : LOAI_TRICH[q.type], toi = q.direction === 'outgoing' || (own && q.senderId === own), chu = q.state === 'recalled' ? 'Tin đã thu hồi' : doiBC(q.partial?.text || q.embeddedText || q.embeddedLink?.title || '').trim();
  return sach({ who: toi ? 'Bạn' : ten(q.senderId) || q.senderName || '', u: !toi && q.senderId ? so(q.senderId) : '', text: (chu || (k ? `[${TEN_LOAI[k]}]` : 'Tin trước đó')).slice(0, 300), g: q.serverId, k });
};

/**
 * Trích dẫn bằng chữ, đúng kiểu WeChat đời trước:「Tên: nội dung」, một dòng gạch, rồi tới câu trả lời.
 * Chương trình nối luôn ghi tên gợi nhớ của chủ vào khung trích dẫn thật, bên kia đọc được, nên người nào chủ đã đặt tên riêng thì tin trả lời đi theo kiểu này với tên người đó tự đặt.
 */
const GACH = '- - - - - - - - - - - - - - -', RE_TRICH = /^「([^\n:：]{1,100})[:：] ?([\s\S]{0,2000}?)」\n(?:- ?|—){6,}\n([\s\S]+)$/, LOAI_ANH = { photo: 'Image', voice: 'Voice', video: 'Video', sticker: 'Sticker', file: 'File', loc: 'Location', card: 'Contact card', link: 'Link' };
export const ghepTrich = (ten, chu, loai) => { const t = String(chu || '').replace(/\s+/g, ' ').replace(/[「」]/g, '"').trim(), k = LOAI_ANH[loai]; return `「${String(ten).replace(/[\n「」:：]/g, ' ').trim()}: ${[k ? `[${k}]` : '', t.length > 120 ? `${t.slice(0, 120)}...` : t].filter(Boolean).join(' ') || '...'}」\n${GACH}\n`; };
export const tachTrich = s => { const m = RE_TRICH.exec(String(s ?? '')); return m && { ten: m[1].trim(), chu: m[2].trim(), text: m[3] }; };

/* ---------- nói chuyện với chương trình trên PC ---------- */
const CAU = {
  auth_required: DAXUAT, session_superseded: DAXUAT, push_session_superseded: DAXUAT, unauthorized: 'Mã nối với phần nối WeChat không còn đúng. Cài lại phần nối đó.', forbidden: 'Mã nối với phần nối WeChat không cho làm việc này. Cài lại phần nối đó.',
  profile_busy: 'Phần nối WeChat đang bận, thử lại sau ít phút.', operation_in_progress: 'WeChat đang làm dở một việc khác, thử lại sau ít phút.', service_rejected: 'WeChat không nhận tin này. Có thể bên kia đã xoá hoặc chặn mình, hoặc mình không còn trong nhóm.', submission_outcome_unknown: KHONGRO,
  mention_all_forbidden: 'Chỉ trưởng nhóm và quản trị viên nhắc được cả nhóm.', mention_all_permission_unavailable: 'Chưa rõ mình có quyền nhắc cả nhóm không. Bỏ @All rồi gửi lại.', transport_unavailable: 'WeChat đang mất nối, app tự nối lại.', media_encoder_unavailable: 'Thiếu FFmpeg nên chưa đổi được tin thoại, video. Cài lại phần nối WeChat.',
  group_change_rejected: 'WeChat không cho làm việc này, thường là vì mình không phải chủ nhóm hay quản trị viên.', group_change_uncertain: 'WeChat chưa trả lời, không rõ đã đổi chưa. Xem lại trên điện thoại.', group_member_not_found: 'Người này không còn trong nhóm.', contact_request_not_actionable: 'Lời mời này không còn nữa.', stale_contact_request: 'Lời mời này vừa thay đổi, mở lại rồi thử.', media_processing_failed: 'Phần nối WeChat không đọc được tệp này nên chưa gửi được.', recall_window_expired: 'Đã quá hạn thu hồi. WeChat cho thu hồi trong 2 phút, tệp trong 3 giờ.', contact_not_found: 'WeChat không tìm thấy người này.', unsupported_contact_card_target: 'WeChat không cho gửi danh thiếp này.', media_expired: 'Tệp này đã hết hạn trên WeChat.', disk_full: 'Ổ đĩa của máy chạy phần nối WeChat đã đầy.',
};
const loiWx = (ma, st, e = {}) => Object.assign(new Error(CAU[ma] || `WeChat báo lỗi ${ma || st}${e.reason ? ` (${e.reason})` : ''}.`), { ma, st });
/** chuaDi: chắc chắn lệnh chưa tới PC, nên gửi lại không sợ trùng */
const loiMang = (e, taiCho) => { const c = e?.code || ''; return Object.assign(new Error(taiCho ? c === 'ETIMEDOUT' ? CHAMCHU : TAICHO : ['ECONNREFUSED', 'ENOENT', 'EHOSTUNREACH'].includes(c) ? PCTAT : c === 'ETIMEDOUT' ? CHAM : PCDUNG), { mang: true, code: c, chuaDi: ['ECONNREFUSED', 'ENOENT', 'EHOSTUNREACH'].includes(c), goc: e?.message }); };

/** Phần nối do bộ cài chép lên: { url, token, may }, thêm taiCho: true khi nó chạy ngay trên máy chủ, khỏi cần PC. Chỉ nhận địa chỉ của chính máy chủ này. */
export function docNoi(j) {
  const token = String(j?.token || ''), url = String(j?.url || ''); if (!/^[\x21-\x7e]{16,1024}$/.test(token)) return null; const m = /^http:\/\/127\.0\.0\.1:(\d{2,5})\/?$/.exec(url), u = /^unix:(\/[^\u0000]{1,100})$/.exec(url);
  const o = m ? { host: '127.0.0.1', port: Number(m[1]) } : u ? { socketPath: u[1] } : null; return o && { o, token, may: String(j.may || ''), ...(j.taiCho === true && { taiCho: true }) };
}
/** Mã người và nhóm của WeChat là chữ (wxid_…, …@chatroom), cả app lại dùng mã số: đổi thành một số cố định, đủ dài để không trùng. Bảng đổi ngược nằm ở kv ma.wx:<số>. */
export const soCua = u => ((BigInt(`0x${createHash('sha256').update(String(u)).digest('hex').slice(0, 16)}`) % 8_000_000_000_000_000_000n) + 1_000_000_000_000_000_000n).toString();

export class CauWx {
  constructor({ kho, dir, log = console.log, nghi = [2e3, 5e3, 15e3, 30e3], cham = 45e3 }) { Object.assign(this, { kho, dir, log, nghi, cham }); this.nick = {}; this.tepNoi = path.join(dir, 'noi.json'); this.ag = new http.Agent({ keepAlive: true, maxSockets: 8 }); this.S = new Map(); this.T = new Map(); this.napH = null; }
  mang(e) { return loiMang(e, this.noi?.taiCho); }
  get noi() { let t; try { t = fs.statSync(this.tepNoi).mtimeMs; } catch { this.c = null; return null; } if (this.c?.t !== t) { let v = null; try { v = docNoi(JSON.parse(fs.readFileSync(this.tepNoi, 'utf8'))); } catch { /* đang chép dở hoặc hỏng */ } this.c = { t, v }; } return this.c.v; }
  get co() { return !!this.noi; }
  so(u) { u = String(u || ''); if (!u) return ''; let n = this.S.get(u); if (n) return n; n = soCua(u); if (this.kho.get(`ma.wx:${n}`) !== u) this.kho.set(`ma.wx:${n}`, u); this.S.set(u, n); this.T.set(n, u); return n; }
  ten(n) { n = String(n || ''); let u = this.T.get(n); if (u) return u; u = this.kho.get(`ma.wx:${n}`) || ''; if (u) { this.S.set(u, n); this.T.set(n, u); } return u; }

  /** Một câu hỏi HTTP. key: khoá chống làm hai lần. gui(q): tự ghi phần thân dài. nhan(res): tự đọc phần trả về dài. tho: trả nguyên khối byte. */
  yc(m, duong, { body, key, han = 30e3, gui, nhan, tho, dau = {}, hieu } = {}) {
    const n = this.noi; if (!n) return Promise.reject(Object.assign(new Error(CHUACAI), { mang: true, chuaDi: true })); const b = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const lam = lai => new Promise((ok, ko) => {
      const q = http.request({ ...n.o, agent: this.ag, method: m, path: `/v1${duong}`, signal: hieu, headers: { authorization: `Bearer ${n.token}`, accept: tho || nhan ? '*/*' : 'application/json', ...(b ? { 'content-type': 'application/json', 'content-length': b.length } : gui ? {} : m === 'GET' ? {} : { 'content-length': 0 }), ...(key ? { 'idempotency-key': key } : {}), ...dau } }, res => {
        const hong = e => ko(this.mang(e)); res.on('error', hong); res.on('close', () => { if (!res.complete) hong({ code: 'ECONNRESET' }); });
        if (nhan && res.statusCode < 300) { Promise.resolve(nhan(res)).then(ok, e => { q.destroy(); ko(e.ma || e.lon || e.mang ? e : /ECONN|EPIPE|PREMATURE/.test(e.code || '') ? this.mang(e) : e); }); return; }
        const L = []; let dai = 0; res.on('data', d => { dai += d.length; if (dai > 64e6) q.destroy(new Error('trả lời quá dài')); else L.push(d); });
        res.on('end', () => { const s = Buffer.concat(L); if (res.statusCode < 300 && tho) return ok(s); let j = null; try { j = s.length ? JSON.parse(s) : {}; } catch { /* không phải JSON */ } if (res.statusCode < 300 && j) return ok(j); ko(loiWx(j?.error?.code || '', res.statusCode, j?.error)); });
      });
      q.setTimeout(han, () => q.destroy(Object.assign(new Error('hết giờ'), { code: 'ETIMEDOUT' })));
      q.on('error', e => { if (hieu?.aborted) return ko(new Error('HUY')); if (!lai && !gui && q.reusedSocket && e.code === 'ECONNRESET') return lam(true).then(ok, ko); ko(e.mang ? e : this.mang(e)); });
      if (gui) Promise.resolve(gui(q)).catch(e => q.destroy(e)); else q.end(b || undefined);
    });
    return lam(false);
  }
  /** Đường nghe tin: gọi nhan cho từng việc. Im quá lâu thì coi như đứt. Trả { het, dong }: het xong lúc đường này dừng, mang theo lỗi, hoặc null khi tự đóng. */
  nghe(duong, nhan) {
    const n = this.noi; let q = null, hen = null, xong = false, ok; const het = new Promise(r => { ok = r; }), thoi = e => { if (xong) return; xong = true; clearTimeout(hen); q?.destroy(); ok(e); }, song = () => { clearTimeout(hen); hen = setTimeout(() => thoi(this.mang({ code: 'ETIMEDOUT' })), this.cham); };
    if (!n) thoi(Object.assign(new Error(CHUACAI), { mang: true, chuaDi: true })); else {
      song(); q = http.request({ ...n.o, agent: false, method: 'GET', path: `/v1${duong}`, headers: { authorization: `Bearer ${n.token}`, accept: 'text/event-stream' } }, res => {
        if (res.statusCode !== 200) { const L = []; res.on('data', d => L.push(d)); res.on('error', e => thoi(this.mang(e))); res.on('end', () => { let j = {}; try { j = JSON.parse(Buffer.concat(L)); } catch { /* không phải JSON */ } thoi(loiWx(j.error?.code || '', res.statusCode, j.error)); }); return; }
        let b = ''; res.setEncoding('utf8'); res.on('error', e => thoi(this.mang(e))); res.on('close', () => thoi(this.mang({ code: 'ECONNRESET' })));
        res.on('data', d => {
          if (xong) return; song(); b += d; let i;
          while (!xong && (i = b.indexOf('\n\n')) >= 0) { const k = b.slice(0, i), dl = []; b = b.slice(i + 2); let loai = ''; for (const l of k.split('\n')) if (l.startsWith('data:')) dl.push(l.slice(5).trimStart()); else if (l.startsWith('event:')) loai = l.slice(6).trim(); if (!dl.length) continue; let j; try { j = JSON.parse(dl.join('\n')); } catch { continue; } if (loai === 'error') return thoi(loiWx(j.error?.code || j.code || 'stream', 0, j.error || j)); nhan(j); }
          if (b.length > 4e6) thoi(this.mang({ code: 'ECONNRESET' }));
        });
      }); q.on('error', e => thoi(this.mang(e))); q.end();
    } return { het, dong: () => thoi(null) };
  }
  nap() { this.napH ??= setTimeout(() => { this.napH = null; if (this.kho.db.isOpen) this.kho.emit('nap'); }, 400); this.napH.unref?.(); }
  /** Tài khoản đã bỏ trong app lúc PC đang tắt: PC mở lại thì đăng xuất nốt, để WeChat không treo ở đó */
  async nhip() { for (const n of Object.values(this.nick)) n.nhip().catch(() => {}); for (const h of this.kho.get('wx.thoat') || []) { if (!this.co) return; if (Object.values(this.nick).some(n => n.hub === h && (n.vaoGi || n.dung))) continue; /* chủ đang đăng nhập lại đúng chỗ này thì thôi */ try { await this.yc('POST', `/accounts/${encodeURIComponent(h)}/logout`, { key: `mm-thoat-${h}-${Date.now()}` }); } catch (e) { if (e.mang) return; } this.kho.set('wx.thoat', (this.kho.get('wx.thoat') || []).filter(x => x !== h)); } }
  tat() { for (const n of Object.values(this.nick)) n.dungLai(); clearTimeout(this.napH); this.ag.destroy(); }
}

/* ---------- một tài khoản ---------- */
/** available: PC báo xong hẳn. Nhãn dán kết thúc bằng chữ này chứ không phải accepted như ảnh và chữ. */
const XONG_GUI = new Set(['accepted', 'available', 'partial', 'failed', 'cancelled', 'needs_review', 'expired', 'unsupported']), XONG_TAI = new Set(['available', 'failed', 'cancelled', 'expired', 'unsupported', 'needs_review']), XONG_VIEC = new Set(['succeeded', 'failed', 'cancelled', 'needs_review', 'expired', 'rejected', 'needs_login', 'partial']);
const DA_NHAN = k => k.state === 'available' && k.result?.serverAcceptance === 'accepted';
/** Tệp WeChat không nhận ở dạng ảnh, video, tin thoại hay nhãn dán thì gửi lại dưới dạng tệp */
const DOI_DANG = /^(image|video|voice|audio|sticker|gif|thumbnail)_|^(media_source_limit|media_encoder_unavailable|media_decode_failed|media_processing_failed|unsupported_media|media_too_large|unsupported|invalid_image|invalid_video)/;
const NHAC_LAI = /^mention_(member|group_membership)/;
const KQ_DN = { expired: 'Quá 5 phút chưa quét mã nên đã ngưng. Bấm đăng nhập để lấy mã mới.', rejected: 'Điện thoại đã từ chối lần đăng nhập này.', needs_login: 'WeChat đòi quét mã lại.' };
const KIEU_TEP = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/mpeg': '.mp3', 'application/pdf': '.pdf' };
/** Tin thoại về máy là WAV: đọc độ dài ở phần đầu tệp */
export function daiWav(b, dai) { if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return 0; let i = 12, toc = 0; while (i + 8 <= b.length) { const k = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (k === 'fmt ' && i + 20 <= b.length) toc = b.readUInt32LE(i + 16); if (k === 'data') return toc ? Math.round(Math.min(n, dai - i - 8) / toc * 1000) : 0; i += 8 + n + (n & 1); } return 0; }
/** Nhìn mấy byte đầu để biết loại tệp, vì có lúc PC không nói loại */
const kieuDau = b => { const s = b.toString('latin1', 0, 12); return s.startsWith('GIF') ? 'image/gif' : s.startsWith('\xff\xd8\xff') ? 'image/jpeg' : s.startsWith('\x89PNG') ? 'image/png' : s.startsWith('RIFF') ? (s.endsWith('WEBP') ? 'image/webp' : s.endsWith('WAVE') ? 'audio/wav' : '') : s.slice(4, 8) === 'ftyp' ? (s.slice(8) === 'qt  ' ? 'video/quicktime' : 'video/mp4') : s.startsWith('%PDF') ? 'application/pdf' : ''; };
const dauTep = (f, n = 512 * 1024) => { const d = fs.openSync(f, 'r'); try { const b = Buffer.alloc(Math.min(n, fs.fstatSync(d).size)); fs.readSync(d, b, 0, b.length, 0); return b; } finally { fs.closeSync(d); } };

export class NickWx {
  /** gian: quãng nghỉ giữa hai tin gửi, vì chương trình nối không tự giãn mà gửi dồn thì WeChat để ý */
  constructor({ kho, acc, cau, log = console.log, bao = () => {}, day = () => {}, tep = null, gian = [800, 1500], soat = 60e3, cho = 10e3, gom = 700, lai = 400, danhBaMs = 60e3 }) {
    Object.assign(this, { kho, acc, cau, log, bao, day, tep, gian, nhipSoat: soat, choMat: cho, gom, nhipLai: lai, danhBaMs }); this.tt = { st: 'chua' }; this.goc0 = { st: 'chua' }; this.ten = 'WeChat'; this.muc = { mb: TEP_WX, cam: [] };
    this.vong = 0; this.lanVao = 0; this.doiCho = new Map(); this.dangGui = new Map(); this.lucGui = 0; this.docL = new Map(); this.sauS = new Set(); this.lucBan = 0; this.daXin = new Set(); this.lucTV = new Map(); this.hangLay = []; this.chayLay = 0; this.anhQ = []; this.chayAnh = 0; this.banS = null; cau.nick[acc] = this;
  }
  dat(tt) { if (tt) this.goc0 = tt; this.tt = { ...this.goc0, ...(this.vaoGi ? { st: 'noi', viec: 'vao', loi: undefined, vao: { buoc: this.vaoGi.buoc, gen: this.vaoGi.gen, het: this.vaoGi.het, wifi: this.vaoGi.wifi } } : {}), ...(this.loiVao ? { loiVao: this.loiVao } : {}), ...(this.chuyen ? { chuyen: this.chuyen } : {}), luc: Date.now() }; this.bao(); }
  get dung() { return !!this.kho.q("SELECT 1 FROM acc WHERE id=? AND src<>''").get(this.acc); }
  get uid() { return String(this.kho.get(`${this.acc}.uid`) || ''); }
  get own() { return String(this.kho.get(`${this.acc}.own`) || ''); }
  get hub() { return this.kho.get(`${this.acc}.hub`) || ''; }
  get san() { return this.goc0.st === 'ok' && this.cau.co; }
  /** Chỗ khác trong app hỏi x.api để biết đang nối không */
  get api() { return this.san ? this : null; }
  get mat() { return this.dung && this.goc0.st === 'loi' && !!this.goc0.mat; }
  get ng() { const { kho, acc, cau } = this; return this._ng ??= { get own() { return String(kho.get(`${acc}.own`) || ''); }, ten: u => (u ? kho.tenOf(acc, cau.so(u)) : ''), so: u => cau.so(u) }; }
  get ban() { return this.banS ??= new Set(this.kho.get(`${this.acc}.ban`) || []); }
  luu(co) { this.kho.q("UPDATE acc SET src=?, cfg='' WHERE id=?").run(co ? 'qr' : '', this.acc); }
  q(m, duong, o) { return this.cau.yc(m, `/accounts/${encodeURIComponent(this.hub)}${duong}`, o); }
  /** Mã WeChat trong đường dẫn: có @ và ký tự lạ nên phải mã hoá */
  d(u) { return encodeURIComponent(u); }
  cuoc(u) { return `${this.acc}:${LA_NHOM.test(u) ? 1 : 0}:${this.cau.so(u)}`; }
  /** Mã WeChat của một cuộc trò chuyện */
  phia(conv) { const u = this.cau.ten(String(conv).slice(this.acc.length + 3)); if (!u) LOI('Không rõ cuộc trò chuyện này trên WeChat.'); return u; }
  ma(m) { return `${this.acc}:${m.serverId || `l${createHash('sha256').update(String(m.id)).digest('hex').slice(0, 20)}`}`; }
  noi() { if (!this.san) LOI(this.mat ? DAXUAT : this.goc0.loi || 'WeChat đang mất nối, app tự nối lại.'); return this; }

  /* ---- đợi việc chạy nền bên PC ---- */
  /** Nghỉ, nhưng việc mang mã id có tin mới thì dậy ngay */
  nghiToi(id, ms) { return new Promise(ok => { const x = this.doiCho.get(id) || new Set(), t = setTimeout(xong, ms); this.doiCho.set(id, x.add(xong)); function xong() { clearTimeout(t); x.delete(xong); ok(); } }).finally(() => { if (!this.doiCho.get(id)?.size) this.doiCho.delete(id); }); }
  danhThuc(id) { for (const f of [...(this.doiCho.get(id) || [])]) f(); }
  /** Hỏi tới khi việc ở duong xong. Rớt mạng giữa chừng thì hỏi tiếp tới 45 giây. Quá han thì trả { state: 'het' }. */
  async doi(duong, id, xong, { han = 5 * PHUT, buoc, dung } = {}) {
    const dau = Date.now(); let n = 0, hong = 0;
    for (;;) {
      const thuc = this.nghiToi(id, Math.min(250 * 2 ** n++, 3000)); let j = null;
      try { j = await this.q('GET', duong); hong = 0; } catch (e) { if (!e.mang) throw e; hong ||= Date.now(); if (Date.now() - hong > 45e3) throw e; }
      if (j) { await buoc?.(j); if (xong.has(j.state)) return j; } if (dung?.()) return { state: 'dung' }; if (Date.now() - dau > han) return { state: 'het' }; await thuc;
    }
  }
  /** Lệnh trả về một việc chạy nền (ghim, đặt tên, thu hồi...): đợi nó xong */
  async viec(op, loi = 'WeChat không làm được việc này.', han = 40e3) { if (!op?.id) return op; const r = XONG_VIEC.has(op.state) ? op : await this.doi(`/operations/${this.d(op.id)}`, op.id, XONG_VIEC, { han }); if (r.state === 'succeeded') return r; const hong = m => { throw Object.assign(new Error(m), { kq: r.state }); }; if (['het', 'needs_review', 'partial'].includes(r.state)) hong('WeChat chưa trả lời, không rõ đã xong chưa. Xem lại trên điện thoại.'); const ma = r.result?.code || r.result?.reason || ''; hong(CAU[ma] || `${loi}${ma && ma !== 'operation_failed' ? ` (${ma})` : ''}`); }

  /* ---- đăng nhập ---- */
  /** Bắt đầu đăng nhập, chạy nền, màn hình theo dõi qua tt.vao. Chỉ chạy khi chủ bấm: máy tính nào vào sau thì máy vào trước bị đẩy ra. quet: bắt quét mã, không dùng lại máy đã tin. */
  vao({ quet = false } = {}) {
    const { cau } = this; if (!cau.co) LOI(CHUACAI); if (this.vaoGi) LOI('Đang đăng nhập dở.'); if (this.dung && this.goc0.st === 'ok') LOI('Tài khoản này đang nối rồi.');
    const lan = ++this.lanVao; this.dungLai(); this.loiVao = ''; this.chuyen = ''; this.vaoGi = { buoc: 'mo' }; this.dat(this.dung ? { ...this.goc0 } : { st: 'chua' });
    this.viecVao = this.chayVao(lan, quet).catch(e => { if (lan !== this.lanVao) return; this.vaoGi = null; this.loiVao = e.message; this.log(`[${this.acc}] đăng nhập WeChat: ${e.ma || e.message}`); this.dat(); if (this.dung && !this.goc0.mat) this.chay(); });
  }
  /** Bỏ chỗ đang nghe dở. Dùng khi PC là kho mới hay app nghỉ quá lâu: số cũ không còn nghĩa, mà giữ lại thì không bao giờ có tin mới. Chỗ đọc dở tin cũ của từng cuộc cũng tính lại từ đầu, vì có thể hở một khúc ở giữa; cuộc chủ đã xoá sạch thì vẫn nhớ lúc xoá. */
  boCur() {
    const { kho, acc } = this, k = [`cu:${acc}:`, `cu:${acc};`]; this.curMoi = ''; clearTimeout(this.hCur); this.hCur = null; this.docL.clear(); this.luuDoc(); kho.bo(`${acc}.cur`);
    kho.q("DELETE FROM kv WHERE k>=? AND k<? AND json_extract(v,'$.xoa') IS NULL").run(...k); kho.q("UPDATE kv SET v=json_remove(v,'$.het','$.c','$.t') WHERE k>=? AND k<?").run(...k);
  }
  /** Chỗ chứa mới bên PC cho ô này. PC gắn chặt mỗi chỗ chứa với một nick, nên quét nhầm nick khác thì phải đổi chỗ. */
  hubMoi() { this.kho.set(`${this.acc}.hub`, `${this.acc}-${randomBytes(3).toString('hex')}`); this.boCur(); }
  /** Đăng xuất một chỗ chứa bên PC. PC đang tắt thì nhớ lại để làm sau. */
  async thoatHub(hub, vi) { const { kho, acc } = this; if (!hub) return; try { await this.cau.yc('POST', `/accounts/${encodeURIComponent(hub)}/logout`, { key: `mm-${vi}-${hub}-${Date.now()}` }); } catch (e) { if (e.st === 404) return; this.log(`[${acc}] đăng xuất WeChat: ${e.ma || e.message}`); if (e.mang) kho.set('wx.thoat', [...new Set([...(kho.get('wx.thoat') || []), hub])]); } }
  async moHub(moi) { if (moi || !this.hub) this.hubMoi(); try { return await this.q('GET', ''); } catch (e) { if (e.st !== 404) throw e; } await this.cau.yc('POST', '/accounts', { body: { id: this.hub } }); this.boCur(); return this.q('GET', ''); }
  /** PC đang giữ một nick khác với nick của ô này */
  khacNick(a) { return !!(a?.ownUsername && this.own && a.ownUsername !== this.own); }
  get coTin() { return !!this.kho.q('SELECT 1 FROM conv WHERE acc=? LIMIT 1').get(this.acc); }
  async chayVao(lan, quet, moi = false) {
    const { kho, acc } = this, con = () => lan === this.lanVao; let a = await this.moHub(moi); if (!con()) return; if (this.khacNick(a) && this.coTin) { await this.thoatHub(this.hub, 'nham'); if (!con()) return; this.hubMoi(); a = await this.moHub(false); if (!con()) return; }
    await this.q('PATCH', '/settings', { body: { autoDownloadMaxBytes: 0 } }).catch(e => { if (e.mang) throw e; }); // app tự lấy tệp mình cần, PC khỏi giữ thêm một bản của mọi video
    if (!(a.authenticated && a.connection === 'online')) {
      const xin = () => this.q('POST', '/auth/login', { body: { strategy: quet || !this.own || moi ? 'qr' : 'auto', timeoutSeconds: 300, qrRefresh: { mode: 'auto', maxRefreshes: 3 } } }); let op;
      try { op = await xin(); } catch (e) { if (e.ma !== 'operation_in_progress') throw e; await this.q('POST', '/auth/disconnect').catch(() => {}); await NGU(1500); if (!con()) return; op = await xin(); }
      if (!con()) { this.q('DELETE', `/account-operations/${this.d(op.id)}`).catch(() => {}); return; } this.vaoGi.op = op.id;
      const BUOC = { starting: 'mo', resuming: 'mo', awaiting_scan: 'qr', awaiting_approval: 'duyet', authenticating: 'lay' };
      const r = await this.doi(`/account-operations/${this.d(op.id)}`, op.id, XONG_VIEC, { han: 6 * PHUT, dung: () => !con(), buoc: j => { if (!con() || !BUOC[j.state]) return; const k = j.result || {}, m = { buoc: BUOC[j.state], gen: k.qrAvailable ? k.qrGeneration : undefined, het: k.expiresAt ? k.expiresAt * 1000 : undefined, wifi: k.lanChallenge ? 1 : undefined }, v = this.vaoGi; if (v.buoc !== m.buoc || v.gen !== m.gen || v.het !== m.het || v.wifi !== m.wifi) { Object.assign(v, m); this.dat(); } } });
      if (!con()) return; const ma = r.result?.code || r.result?.reason || '';
      if (/account_identity_mismatch|account_device_mismatch/.test(ma)) { if (this.coTin) LOI(KHAC_NICK); if (moi) LOI('WeChat không nhận lần đăng nhập này. Thử lại sau ít phút.'); return this.chayVao(lan, true, true); }
      if (r.state !== 'succeeded') LOI(r.state === 'failed' ? CAU[ma] && ma !== 'auth_required' ? CAU[ma] : `WeChat không cho đăng nhập${ma ? ` (${ma})` : ''}. ${/lan_challenge/.test(ma) ? this.cau.noi?.taiCho ? 'WeChat đòi điện thoại ở cùng mạng với máy chủ nên không vào thẳng được. Phải đăng nhập nhờ PC một lần rồi dời sang máy chủ.' : 'Điện thoại phải dùng cùng mạng Wi-Fi với PC lúc bấm đồng ý.' : 'Thử lại sau ít phút, đừng thử dồn nhiều lần.'}` : KQ_DN[r.state] || 'Chưa đăng nhập được, thử lại.'); a = await this.q('GET', ''); if (!con()) return;
    }
    const own = a.ownUsername; if (!own) LOI('WeChat chưa báo tên tài khoản, thử lại sau ít phút.'); 
    const kia = kho.accs().find(x => x.kind === 'wx' && x.id !== acc && kho.get(`${x.id}.own`) === own && (x.src || kho.q('SELECT 1 FROM conv WHERE acc=? LIMIT 1').get(x.id))), n = kia && this.cau.nick[kia.id];
    if (n && !n.vaoGi) { // nick này đã có sẵn một ô với tin cũ: đưa luôn lần đăng nhập này sang ô đó, để tin không bị tách làm hai chỗ và chủ khỏi phải quét lại
      const cu = n.hub; kho.set(`${n.acc}.hub`, this.hub); n.boCur(); this.vaoGi = null; if (this.coTin) this.hubMoi(); else { kho.bo(`${acc}.hub`); this.boCur(); } this.chuyen = n.acc; this.dat(); if (cu && cu !== n.hub) this.cau.yc('POST', `/accounts/${encodeURIComponent(cu)}/auth/disconnect`).catch(() => {}); return n.nhanVao(own);
    }
    if (kia) { await this.thoatHub(this.hub, 'trung'); if (con()) this.hubMoi(); LOI('Nick này đang được đăng nhập ở một ô WeChat khác trong app. Đợi ô đó xong đã.'); }
    if (this.khacNick(a) && this.coTin) { await this.thoatHub(this.hub, 'nham'); if (con()) this.hubMoi(); LOI(KHAC_NICK); } return this.nhanVao(own, con);
  }
  /** PC đã đăng nhập xong nick own: ghi lại rồi bắt đầu nghe */
  async nhanVao(own, con = () => true) {
    const { kho, acc } = this; this.loiVao = '';
    const uid = this.cau.so(own), h = await this.q('GET', '/profile').catch(() => ({})); if (!con()) return; if (!kho.get(`${acc}.tu`) || this.own !== own) kho.set(`${acc}.tu`, Date.now()); kho.set(`${acc}.own`, own); kho.set(`${acc}.uid`, uid); kho.set(`${acc}.cloud`, `${acc}:0:${this.cau.so(TRUYEN)}`);
    this.datTen(h.nickname || h.alias || 'WeChat'); kho.setAnh(acc, 'u', uid, `wx:${uid}`); kho.set(`${acc}.vaoLuc`, Date.now()); this.luu(true); kho.set('wx.thoat', (kho.get('wx.thoat') || []).filter(x => x !== this.hub)); this.vaoGi = null; this.dat({ st: 'noi' }); this.log(`[${acc}] đã đăng nhập WeChat`); this.chay();
  }
  datTen(ten) { const { kho, acc } = this; if (kho.q('UPDATE acc SET who=? WHERE id=? AND who<>?').run(ten, acc, ten).changes) this.cau.nap(); kho.setTen(acc, this.uid, ten); }
  /** Hình mã QR đang chờ quét */
  async qr() { const v = this.vaoGi; if (!v?.op || !v.gen) LOI('Chưa có mã.'); return this.q('GET', `/account-operations/${this.d(v.op)}/qr?generation=${v.gen}`, { tho: true }); }
  huy() { const v = this.vaoGi; this.loiVao = this.chuyen = ''; if (!v) { this.dat(); return; } this.lanVao++; this.vaoGi = null; if (v.op) this.q('DELETE', `/account-operations/${this.d(v.op)}`).catch(() => {}); this.dat(); if (this.dung && !this.goc0.mat) this.chay(); }
  khoiDong() { if (!this.dung) return; if (!this.cau.co) return this.dat({ st: 'dut', loi: CHUACAI }); this.dat({ st: 'noi' }); this.chay(); }
  /** Dừng nghe, không đăng xuất */
  dungLai() { this.vong++; this.luong?.dong(); this.luong = null; this.danhThuc('vong'); if (this.kho.db.isOpen) { this.xaSau(); this.luuDoc(); this.ghiCur(true); } for (const h of ['hDoc', 'hDS', 'hCur']) { clearTimeout(this[h]); this[h] = null; } }
  /** Ngắt: đăng xuất WeChat khỏi PC, giữ lại tin đã về. PC đang tắt thì nhớ lại, PC mở lên là đăng xuất nốt. */
  async ngat() {
    const { hub } = this; if (this.vaoGi) this.huy(); this.dungLai(); this.luu(false); this.boCur(); this.dat({ st: 'chua' }); await this.thoatHub(hub, 'ngat');
  }

  /* ---- giữ đường nối ---- */
  chay() { this.dungLai(); const v = this.vong; this.lapChay(v).catch(e => { this.log(`[${this.acc}] WeChat: ${e.stack || e.message}`); if (v === this.vong) setTimeout(() => { if (v === this.vong && this.dung) this.chay(); }, 30e3).unref?.(); }); }
  async lapChay(v) {
    let hong = 0; const con = () => v === this.vong && this.dung && this.kho.db.isOpen && !this.goc0.mat; this.napDoc();
    while (con()) {
      try {
        const st = await this.xet(v); if (!con() || st === 'mat') return;
        if (st === 'ok') { if (!this.kho.get(`${this.acc}.cur`)) await this.dongBo(v); if (!con()) return; if (this.docL.size) this.henDoc(this.gom); if (this.dsL) this.henDS(); const luc = Date.now(); try { await this.ngheTin(v); } finally { if (Date.now() - luc > 10e3) hong = 0; } if (!con()) return; await this.nghiToi('vong', 300); } else await this.nghiToi('vong', this.cau.nghi[1]);
      } catch (e) {
        if (!con()) return; if (!e.mang && e.st !== 401 && e.st !== 403) this.log(`[${this.acc}] WeChat: ${e.ma || e.stack || e.message}`); hong++;
        if (hong > 1 || !e.mang || e.chuaDi) this.dat({ st: 'dut', loi: e.mang || e.ma ? e.message : 'WeChat gặp lỗi, app tự thử lại.' }); else this.dat({ st: 'noi' }); await this.nghiToi('vong', this.cau.nghi[Math.min(hong - 1, this.cau.nghi.length - 1)]);
      }
    }
  }
  matNoi(loi) { const cu = this.goc0; this.dat({ st: 'loi', mat: 1, loi }); if (!cu.mat) this.log(`[${this.acc}] WeChat đã đăng xuất khỏi app`); return 'mat'; }
  /** Hỏi trạng thái: ok, noi (PC đang tự nối lại), mat (phải đăng nhập lại). Mới mở PC thì có lúc chưa kịp nạp phiên, nên chưa đăng nhập phải thấy ba lần liền mới tin. chac: WeChat vừa báo đã đăng xuất. */
  async xet(v, chac = false) {
    for (let lan = 0; ; lan++) {
      let a; try { a = await this.q('GET', ''); } catch (e) { if (e.st === 404) return this.matNoi('Phần nối không còn giữ đăng nhập WeChat này. Đăng nhập lại để nhận tin mới, tin cũ vẫn còn đủ.'); throw e; } if (v !== this.vong) return 'mat'; if (this.khacNick(a)) return this.matNoi('Phần nối đang giữ một nick WeChat khác. Bấm đăng nhập lại để dùng tiếp nick này, tin cũ vẫn còn đủ.');
      if (!a.authenticated && a.connection === 'reconnecting') { this.lucNoi ||= Date.now(); const loi = Date.now() - this.lucNoi > 3 * PHUT ? 'Phần nối đã chạy mà WeChat chưa vào lại được, app vẫn đang đợi.' : undefined; if (this.goc0.st !== 'noi' || this.goc0.loi !== loi) this.dat({ st: 'noi', loi }); return 'noi'; } this.lucNoi = 0; // PC mới bật, đang tự vào lại bằng phiên cũ: chưa phải bị đăng xuất
      if (a.authenticated) { if (a.connection === 'online') { if (this.goc0.st !== 'ok') { this.dat({ st: 'ok' }); this.tep?.thuLai?.(this.acc); this.kho.emit('nap'); } return 'ok'; } this.dat({ st: 'noi', loi: a.connection === 'disconnected' ? 'WeChat đang ngắt, app đợi nó nối lại.' : undefined }); return 'noi'; }
      if (chac || lan >= 2) return this.matNoi('WeChat đã đăng xuất khỏi app, thường là vì điện thoại vừa chuyển sang nick WeChat khác, hoặc WeChat vừa được mở trên một máy tính khác. Bấm đăng nhập lại để dùng tiếp ở đây, tin cũ vẫn còn đủ.'); this.dat({ st: 'noi' }); await this.nghiToi('vong', this.choMat); if (v !== this.vong) return 'mat';
    }
  }
  /** Đang bị đăng xuất mà PC đã đăng nhập lại (từ trước khi app mở) thì nối tiếp. Chỉ hỏi trạng thái, không bao giờ tự đăng nhập. */
  async nhip() { if (!this.mat || this.vaoGi || !this.cau.co) return; const a = await this.q('GET', '').catch(() => null); if (a?.authenticated && !this.khacNick(a) && this.mat && !this.vaoGi) { this.dat({ st: 'noi' }); this.chay(); } }

  /* ---- nghe tin ---- */
  async ngheTin(v) {
    const hang = []; let dang = null, hong = null; const cur = this.kho.get(`${this.acc}.cur`);
    const bom = async () => { try { while (hang.length && v === this.vong && !hong) await this.xuLo(hang.splice(0, 6), v); } catch (e) { hong = e; luong.dong(); } finally { dang = null; } };
    const luong = this.luong = this.cau.nghe(`/accounts/${this.d(this.hub)}/events/stream?after=${encodeURIComponent(cur)}`, e => { hang.push(e); if (!hong) dang ??= bom(); });
    const t = setInterval(() => this.soat(v), this.nhipSoat); t.unref?.(); let e; try { e = await luong.het; } finally { clearInterval(t); } await dang; if (v !== this.vong) return; this.ghiCur(true);
    if (e?.ma === 'event_cursor_expired' || e?.st === 410) { this.log(`[${this.acc}] app nghỉ quá lâu, đọc lại danh sách WeChat`); this.boCur(); return; } if (hong) throw hong; if (e) throw e;
  }
  soat(v = this.vong, chac = false) { if (this.dangSoat) return this.dangSoat; return this.dangSoat = this.xet(v, chac).then(st => { if (st !== 'ok' && v === this.vong) this.luong?.dong(); }, e => { if (v === this.vong && e.st) this.luong?.dong(); }).finally(() => { this.dangSoat = null; }); }
  /** Đã xử lý xong tới đâu thì ghi lại, app tắt giữa chừng thì lần sau nghe tiếp từ đó */
  ghiCur(ngay) { if (!this.curMoi) return; if (!ngay) { this.hCur ??= setTimeout(() => { this.hCur = null; if (this.kho.db.isOpen) this.ghiCur(true); }, 1000); this.hCur.unref?.(); return; } clearTimeout(this.hCur); this.hCur = null; this.xaSau(); this.luuDoc(); this.kho.set(`${this.acc}.cur`, this.curMoi); this.curMoi = ''; }
  async xuLo(L, v) {
    const T = new Map(); for (const e of L) if ((e.kind === 'message.committed' || e.kind === 'message.updated') && e.data?.messageId && e.data.change !== 'file_upload_removed') T.set(e, this.layTin(e.data.messageId).then(m => ({ m }), loi => ({ loi }))); let co = false;
    try { for (const e of L) { if (v !== this.vong) return; try { await this.su(e, T.get(e)); } catch (x) { if (x.mang) throw x; this.log(`[${this.acc}] bỏ qua một việc ${e.kind}: ${x.ma || x.stack || x.message}`); if (e.data?.threadId) this.docLai(e.data.threadId, true); } if (v !== this.vong) return; if (e.cursor) this.curMoi = String(e.cursor); co ||= T.has(e); } } finally { this.xaSau(); }
    this.ghiCur(co);
  }
  /** Tính lại dòng cuối của các cuộc vừa ghi tin không theo đường tin mới. Luôn làm trước khi ghi chỗ đã nghe tới, không thì app tắt đúng lúc đó là cuộc trò chuyện mất khỏi danh sách. */
  xaSau() { if (!this.sauS.size || !this.kho.db.isOpen) return; const l = [...this.sauS]; this.sauS.clear(); this.kho.tinhLai(this.acc, l); this.cau.nap(); }
  /** PC đang bận đọc kho thì thử lại vài lần */
  async kien(fn) { for (let n = 0; ; n++) try { return await fn(); } catch (e) { if (e.mang || !(e.st >= 500 || /^profile_(busy|unavailable)$/.test(e.ma || '')) || n >= 3) throw e; await NGU(this.nhipLai * 2 ** n); } }
  /** Một tin, kèm tên và cỡ tệp vì phần đó WeChat để riêng. PC đang bận thì thử lại vài lần. */
  layTin(id) { return this.kien(async () => { const m = await this.q('GET', `/messages/${this.d(id)}`).catch(e => { if (e.st === 404) return null; throw e; }); if (m) await this.kemTep([m]); return m; }); }
  /** Hỏi tên và cỡ của tệp, ảnh, video trong các tin này */
  async kemTep(L) {
    const C = L.filter(m => m && !m.recall && ([3, 43, 62].includes(m.type) || (m.type === 49 && ([6, 130, 74, 131].includes(m.appMessageType) || m.link)))); for (let i = 0; i < C.length; i += 40) {
      const K = C.slice(i, i + 40), r = await this.q('POST', '/media/lookup', { body: { messageIds: K.map(m => m.id) } }).catch(e => { if (e.mang) throw e; return null; }); if (!r) continue; const A = (r.items || []).flatMap(x => x.assets || [x]);
      for (const m of K) { const l = A.filter(a => a.messageId === m.id), a = l.find(x => x.filename) || l[0]; if (a) m.tep = sach({ name: a.filename, size: a.byteLength || a.advertisedByteLength || undefined, hinh: m.link && l.some(x => x.kind === 'image' || x.kind === 'thumbnail') ? 1 : undefined }); }
    }
  }
  async su(e, doc) {
    const { kho } = this, d = e.data || {};
    switch (e.kind) {
      case 'message.committed': {
        const { m, loi } = await doc; if (loi) throw loi; if (!m) return; const ts = Date.parse(m.createdAt) || Date.now();
        if (d.origin === 'local_send') { this.sauGui(m); return; } // tin app vừa gửi: chỗ gửi tự ghi, kèm luôn tệp gốc. Nếu lỡ mất thì ở đây ghi bù.
        const moi = d.origin === 'live' || (d.origin !== 'contact_sync' && Date.now() - ts < 10 * PHUT), conv = this.cuoc(m.threadId); await this.them(m, moi); if (!moi) this.sauS.add(conv); if (!CHUA_RIENG.has(m.threadId)) this.docLai(m.threadId, !kho.conv(conv)); return;
      }
      case 'message.updated': {
        if (d.change === 'file_upload_removed') { const c = kho.q("SELECT m.r,m.conv,m.kind FROM goc g JOIN msg m ON m.r=g.r WHERE g.cli=? AND m.conv=? AND m.ts>?").get(d.messageId, this.cuoc(d.threadId), Date.now() - 3 * 864e5); if (c) this.xoaHan(c); return; }
        const { m, loi } = await doc; if (loi) throw loi; if (m) await this.sua(m); return;
      }
      case 'message.recalled': { const c = kho.q('SELECT r,conv,kind FROM msg WHERE id=?').get(`${this.acc}:${d.serverId}`); if (c) this.xoaHan(c); this.docLai(d.threadId); return; }
      case 'thread.updated': case 'thread.read-state': if (d.threadId) this.docLai(d.threadId); return;
      case 'contact.updated': if (d.contactId) { this.docDS(LA_NHOM.test(d.contactId) ? 'nhom' : 'nguoi', d.contactId, d.origin === 'live'); if (kho.conv(this.cuoc(d.contactId))) this.docLai(d.contactId); } return;
      case 'group.updated': if (d.groupId) { this.docDS('nhom', d.groupId); if (kho.conv(this.cuoc(d.groupId))) this.docLai(d.groupId); } return; // tắt thông báo của nhóm cũng báo qua đây
      case 'metadata.changed': if (d.kind === 'contact_catalog') this.docDS('nguoi', '*'); else if (d.kind === 'contacts') this.docBanSau(); else if (['group_catalog', 'group_detail', 'members'].includes(d.kind)) this.docDS('nhom', '*'); return;
      case 'job.updated': case 'send.updated': case 'operation.updated': this.danhThuc(d.id || d.jobId); return;
      case 'media.ready': if (d.jobId) this.danhThuc(d.jobId); return;
      case 'account.connection': case 'account.updated': this.soat(this.vong, d.authentication === 'logged_out'); return;
    }
  }
  /** Đợi lượt gửi của cuộc trò chuyện đó xong đã, rồi mới xem tin này đã được ghi chưa */
  sauGui(m) { const conv = this.cuoc(m.threadId); setTimeout(async () => { try { await this.dangGui.get(conv)?.catch(() => {}); if (this.kho.db.isOpen) { await this.them(m, true); this.docLai(m.threadId); } } catch (e) { this.log(`[${this.acc}] tin vừa gửi: ${e.message}`); } }, this.sauGuiMs ?? 3500).unref?.(); }

  /* ---- ghi vào kho ---- */
  /** Ghi một tin. Trả số dòng, hoặc null khi tin đã có hay không có gì để hiện. */
  async them(m, live, som = true) {
    if (!m?.threadId) return null; const { kho, acc, cau } = this, u = m.threadId, conv = this.cuoc(u), id = this.ma(m), co = this.dongCua(id); if (m.recall) { if (co) this.xoaHan(co); return null; }
    if (co) { if (co.kind !== 'undo' && CO_MSG.test(m.id) && !CO_MSG.test(kho.q('SELECT cli FROM goc WHERE r=?').get(co.r)?.cli || '')) this.ghiGoc(co.r, m); return null; } // lúc gửi chưa kịp có mã tin bên PC thì bù vào đây, thiếu nó là không trả lời, không thu hồi được
    if (this.tamCua(m, conv, id)) { await this.sua(m); return null; }
    if (!kho.conv(conv) && !(await this.moCuoc(u))) return null; if (this.dongCua(id)) return null; const d = docWx(m, this.ng); if (!d) return null; const toi = m.direction === 'outgoing', ht = !!d.x.ht, ai = toi || ht ? '' : m.senderId || (conv[3] === '0' ? u : ''), uid = toi ? this.uid : ai ? cau.so(ai) : '', who = ai ? kho.tenOf(acc, uid) : '';
    const r = kho.add({ id, conv, ts: Date.parse(m.createdAt) || Date.now(), uid, who, self: toi, ...d, reply: m.quote ? trichWx(m.quote, this.ng) : this.trichChu(m, conv) }, live); if (!r) return null; this.ghiGoc(r, m);
    if (ai && !who) this.xinTen(u, ai); if (live && !toi && !ht && conv[3] === '1' && (m.mentions?.self || m.mentions?.all)) kho.q('UPDATE conv SET goi=? WHERE id=?').run(Date.parse(m.createdAt) || Date.now(), conv);
    if (live && som && ['photo', 'sticker', 'voice'].includes(d.kind)) this.laySom(r); return r;
  }
  dongCua(id) { return this.kho.q('SELECT r,conv,ts,kind,x FROM msg WHERE id=?').get(id); }
  ghiGoc(r, m) { this.kho.setGoc(r, { cli: m.id, type: 'wx', c: { s: m.serverId } }); }
  /** Tin đang tải lên thì WeChat báo trước bằng một mã, tải xong mới cho mã thật, còn mã bên PC và giờ thì giữ nguyên. Tìm dòng tạm đó để thay, không thì thành hai tin. */
  tamCua(m, conv, id) { return this.kho.q('SELECT m.r,m.conv,m.ts,m.kind,m.x FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.ts=? AND g.cli=? AND m.id<>?').get(conv, Date.parse(m.createdAt) || 0, String(m.id), id); }
  /** Khung trích dẫn của tin trả lời bằng chữ */
  trichChu(m, conv) { const t = m.type === 1 && tachTrich(m.body); return t ? { who: this.kho.ng.hien(conv, t.ten), text: doiBC(t.chu).slice(0, 300) } : null; }
  /** Tin đã ghi vừa đổi: tệp tải lên xong, chuyển khoản đã nhận... */
  async sua(m) {
    const { kho } = this, id = this.ma(m), conv = this.cuoc(m.threadId), c = this.dongCua(id) || this.tamCua(m, conv, id); if (!c) { if (await this.them(m, false)) this.sauS.add(conv); return; } if (c.kind === 'undo') return; if (m.recall) return this.xoaHan(c); const d = docWx(m, this.ng); if (!d) return;
    const cu = JSON.parse(c.x); for (const k of ['w', 'h', 'dur', 'size']) if (d.kind === c.kind && d.x[k] === undefined && cu[k] !== undefined) d.x[k] = cu[k]; kho.thay(c.r, { id, ts: c.ts, ...d }); this.ghiGoc(c.r, m); if (cu.cho && !d.x.cho) kho.q("DELETE FROM tep WHERE r=? AND st<>'ok'").run(c.r); this.sauS.add(c.conv); this.xaSau(); kho.emit('sua', { conv: c.conv, r: c.r });
  }
  /** Bên kia hoặc mình thu hồi: app xoá cả chữ lẫn tệp */
  xoaHan(m) { if (m.kind === 'undo') return; this.kho.emit('thuhoi', m.r); for (const f of this.kho.xoaHan(m.r)) try { fs.rmSync(f, { force: true }); } catch { /* đã mất */ } this.kho.tinhLai1(m.conv); this.kho.emit('sua', { conv: m.conv, r: m.r }); }
  /** Ảnh, nhãn dán, tin thoại vừa tới thì lấy về luôn: vừa có sẵn để xem, vừa biết cỡ ảnh và độ dài tiếng. Tối đa hai cái một lúc. */
  laySom(r) { if (!this.tep?.lay || this.tep.quaMuc?.()) return; this.hangLay.push(r); if (this.chayLay >= 2) return; this.chayLay++; (async () => { try { for (let x; (x = this.hangLay.shift()) !== undefined;) if (this.san) await this.tep.lay(x, 0, ANH_WX * 2).catch(() => null); } finally { this.chayLay--; } })(); }

  /* ---- danh sách trò chuyện, người, nhóm ---- */
  async moCuoc(u) { try { return this.phong(await this.q('GET', `/threads/${this.d(u)}`)); } catch (e) { if (e.st !== 404) throw e; } return this.phong({ id: u, displayName: '' }); }
  /** Ghi một cuộc trò chuyện: tên, ghim, tắt báo, số chưa đọc. Trả mã trong app, rỗng nếu là chỗ chứa riêng của WeChat. */
  phong(t) {
    const { kho, acc, cau } = this, u = t.id, nhom = LA_NHOM.test(u); if (!u || CHUA_RIENG.has(u)) return ''; const zid = cau.so(u), id = this.cuoc(u), cu = kho.conv(id), kb = t.displayName && t.displayName !== u ? t.displayName : '';
    let ten = TEN_HT[u] || (!nhom && kho.tenOf(acc, zid)) || kb; if (nhom && !kb) { if (!cu) kho.set(`tv:${id}`, { ...(kho.get(`tv:${id}`) || {}), tu: 1 }); ten = ''; } else if (nhom && kho.get(`tv:${id}`)?.tu) { const { tu, ...x } = kho.get(`tv:${id}`); kho.set(`tv:${id}`, x); }
    if (!nhom && ten) { if (!kho.tenOf(acc, zid)) { kho.ng.dat(acc, zid, ten, ten); if (!GIU_HT.has(u)) this.docDS('nguoi', u); } } else if (!nhom && !cu) this.docDS('nguoi', u); kho.setConv({ acc, zid, type: nhom ? 1 : 0, name: ten });
    if (u !== TRUYEN && !kho.coAnh(acc, nhom ? 'g' : 'u', zid)) kho.setAnh(acc, nhom ? 'g' : 'u', zid, `wx:${zid}`); const c = kho.conv(id), gap = !!t.folded, kd = !nhom && laPhu(u, t.classification?.category); if (!cu ? gap || kd : t.folded !== null && t.folded !== undefined && gap !== !!kho.get(`gap:${id}`)) kho.q('UPDATE conv SET khac=? WHERE id=?').run(gap || kd ? 1 : 0, id); if (gap) kho.set(`gap:${id}`, 1); else if (kho.get(`gap:${id}`)) kho.bo(`gap:${id}`);
    const n = kho.conChuaDoc(id, t.badgeCount ?? t.unreadCount); if (Number.isInteger(n) && n !== c.unread) kho.q('UPDATE conv SET unread=?1, goi=CASE WHEN ?1=0 THEN 0 ELSE goi END WHERE id=?2').run(n, id); if (t.pinned === true && !c.ghim) kho.q('UPDATE conv SET ghim=? WHERE id=?').run(Date.now(), id); else if (t.pinned === false && c.ghim) kho.q('UPDATE conv SET ghim=0 WHERE id=?').run(id);
    if (t.muted === true && !c.tat) kho.q('UPDATE conv SET tat=-1 WHERE id=?').run(id); else if (t.muted === false && c.tat === -1) kho.q('UPDATE conv SET tat=0 WHERE id=?').run(id); if (nhom && (!cu || (c.last_ts && !kho.get(`tv:${id}`)?.n))) this.napSau(id); return id;
  }
  /** Đọc lại một cuộc trò chuyện sau khi nó đổi. Số chưa đọc của WeChat là số đúng, nên lần đọc cuối luôn chạy sau khi các tin đã ghi xong. tin: đọc lại cả mấy tin cuối vì vừa có tin ghi hỏng. */
  docLai(u, tin = false) { if (!u) return; this.docL.set(u, { tin: tin || !!this.docL.get(u)?.tin, lan: 0, sau: 0 }); this.henDoc(this.gom); }
  henDoc(ms) { if (this.dangDoc) return; const luc = Date.now() + ms; if (this.hDoc) { if (this.hDocLuc <= luc) return; clearTimeout(this.hDoc); } this.hDocLuc = luc; this.hDoc = setTimeout(() => { this.hDoc = null; if (this.kho.db.isOpen) this.chayDoc(); }, ms); this.hDoc.unref?.(); }
  /** Cuộc nào đọc xong mới gạch tên khỏi danh sách. Lỗi thì để lại, lần sau đọc tiếp, thưa dần và tối đa sáu lần. Mất nối thì đợi nối lại. */
  async chayDoc() {
    if (this.dangDoc || !this.san) return; this.dangDoc = true; const v = this.vong, D = this.docL, het = e => e.mang || e.st === 401 || e.st === 403; let nghi = 0;
    const hong = (u, o, e) => { if (het(e)) throw e; if (++o.lan > 5) { this.log(`[${this.acc}] thôi đọc lại một cuộc trò chuyện: ${e.ma || e.message}`); if (D.get(u) === o) D.delete(u); } else o.sau = Date.now() + Math.min(PHUT, this.gom * 4 ** o.lan); };
    try {
      const L = [...D].filter(([, o]) => o.sau <= Date.now()), nhieu = L.length > 20; if (nhieu) try { for await (const t of this.trang('/threads', 200, 15)) { if (v !== this.vong) return; this.phong(t); } } catch (e) { for (const [u, o] of L) hong(u, o, e); return; }
      for (const [u, o] of L) try {
        if (!nhieu) { const t = await this.q('GET', `/threads/${this.d(u)}`).catch(e => { if (e.st === 404) return null; throw e; }); if (v !== this.vong) return; if (t) this.phong(t); }
        if (o.tin) { const l = await this.tinCuoi(u, 20); if (v !== this.vong) return; await this.themL(l); this.sauS.add(this.cuoc(u)); } if (D.get(u) === o) D.delete(u);
      } catch (e) { hong(u, o, e); }
    } catch (e) { nghi = this.cau.nghi[1]; if (!het(e)) this.log(`[${this.acc}] đọc lại: ${e.ma || e.message}`); } finally { this.dangDoc = false; if (this.kho.db.isOpen) { this.xaSau(); if (!D.size) this.luuDoc(); this.cau.nap(); if (D.size && this.san) this.henDoc(Math.max(nghi, this.gom, Math.min(...[...D.values()].map(o => o.sau)) - Date.now())); } }
  }
  /** Các cuộc còn phải đọc lại được ghi cùng lúc với chỗ đã nghe tới, để app tắt giữa chừng thì lần sau vẫn đọc */
  luuDoc() { const l = [...this.docL].slice(0, 500).map(([u, o]) => (o.tin ? [u, 1] : [u])), s = l.length ? JSON.stringify(l) : ''; if (s === (this.docGhi ?? '')) return; this.docGhi = s; if (l.length) this.kho.set(`${this.acc}.doc`, l); else this.kho.bo(`${this.acc}.doc`); }
  napDoc() { if (this.docGhi !== undefined) return; const l = this.kho.get(`${this.acc}.doc`) || []; this.docGhi = l.length ? JSON.stringify(l) : ''; for (const [u, tin] of l) if (!this.docL.has(u)) this.docL.set(u, { tin: !!tin, lan: 0, sau: 0 }); }
  /** Ghi một loạt tin cũ. Một tin hỏng thì bỏ qua tin đó, đứt mạng thì dừng để làm lại. Trả số tin mới ghi. */
  async themL(l) { let n = 0; const xoa = l.length && this.kho.get(`cu:${this.cuoc(l[0].threadId)}`)?.xoa; if (xoa) l = l.filter(m => Date.parse(m.createdAt) > xoa); /* chủ đã xoá sạch cuộc này thì tin từ trước lúc đó không quay lại */ for (const m of l) try { if (await this.them(m, false)) n++; } catch (e) { if (e.mang) throw e; this.log(`[${this.acc}] bỏ qua một tin: ${e.ma || e.stack || e.message}`); } return n; }
  /** Đọc hết một danh sách của PC, từng trang. Mục vừa bị xoá giữa chừng thì PC chỉ trả mã trống, bỏ qua. xem: nhận nguyên từng trang */
  async *trang(duong, limit = 200, max = 60, xem) { let cur = '', n = 0; do { const r = await this.q('GET', `${duong}${duong.includes('?') ? '&' : '?'}limit=${limit}${cur ? `&cursor=${encodeURIComponent(cur)}` : ''}`, { han: 60e3 }); xem?.(r, n); for (const x of r.items || []) if (x && !x.deleted) yield x; cur = r.nextCursor || ''; } while (cur && ++n < max); }
  /** Một khúc tin của một cuộc, cũ trước mới sau. cur: đọc tiếp từ khúc trước. Trả { l, sau: chỗ đọc tiếp } */
  async doan(u, n, cur = '') { const r = await this.kien(() => this.q('GET', `/threads/${this.d(u)}/messages?limit=${n}${cur ? `&cursor=${encodeURIComponent(cur)}` : ''}`, { han: 60e3 }).catch(e => { if (e.st === 404) return {}; throw e; })), l = (r.items || []).filter(m => m?.threadId && !m.deleted); await this.kemTep(l.filter(m => !this.dongCua(this.ma(m)))); return { l: l.reverse(), sau: r.nextCursor || '' }; }
  async tinCuoi(u, n) { return (await this.doan(u, n)).l; }
  /** Người đổi tên, nhóm đổi tên: gom lại rồi đọc một lượt. '*' là đọc lại hết. */
  docDS(loai, u, anh = false) { const S = this.dsL ??= { nguoi: new Set(), nhom: new Set(), anh: new Set() }; S[loai].add(u); if (anh) S.anh.add(u); this.henDS(); }
  henDS(ms = this.gom * 3) { this.hDS ??= setTimeout(() => { this.hDS = null; if (this.kho.db.isOpen) this.chayDS().catch(e => { if (!e.mang) this.log(`[${this.acc}] danh bạ: ${e.ma || e.message}`); }); }, ms); this.hDS.unref?.(); }
  /** WeChat báo "danh bạ đổi" cả khi app chỉ vừa hỏi một tấm ảnh đại diện, mà không nói đổi ai. Nên đọc lại cả danh bạ nhưng mỗi phút tối đa một lượt, và lần báo cuối luôn có một lượt theo sau. */
  docBanSau(tu = Date.now()) { this.hBan ??= setTimeout(() => { this.hBan = null; if (!this.kho.db.isOpen) return; if ((this.anhQ.length || this.chayAnh) && Date.now() - tu < 5 * this.danhBaMs) return this.docBanSau(tu); this.docDS('nguoi', '*'); }, Math.max(this.gom * 3, Math.min(this.danhBaMs, this.lucBan + this.danhBaMs - Date.now()))); this.hBan.unref?.(); }
  async chayDS() {
    if (!this.dsL || !this.san || this.dangDocDS) return; this.dangDocDS = true; const S = this.dsL, v = this.vong; this.dsL = null; try {
      if (S.nguoi.has('*')) for (const u of S.anh) this.anhMoi(u); if (S.nguoi.has('*') || S.nguoi.size > 20) await this.napBan(v); else for (const u of S.nguoi) { const c = await this.q('GET', `/contacts/${this.d(u)}`).catch(e => { if (e.st === 404) return { mat: 1 }; if (e.mang) throw e; return null; }); if (v !== this.vong) return; if (c?.mat) this.datBan(this.cau.so(u), false); else if (c) { this.ghiNguoi(c); if (S.anh.has(u)) this.anhMoi(u); } } this.kho.ng.luu(this.acc);
      if (S.nhom.has('*') || S.nhom.size > 20) await this.napNhom(v); else for (const u of S.nhom) { const g = await this.q('GET', `/groups/${this.d(u)}`).catch(e => { if (e.mang) throw e; return null; }); if (v !== this.vong) return; if (g) { this.ghiNhom(g); if (this.kho.conv(this.cuoc(u))) await this.napTV(this.cuoc(u), true); } } S.xong = 1;
    } catch (e) { if (!e.mang && (S.lan = (S.lan || 0) + 1) > 4) S.xong = 1; throw e; } finally { this.dangDocDS = false; if (!S.xong) { const M = this.dsL ??= { nguoi: new Set(), nhom: new Set(), anh: new Set() }; for (const k of ['nguoi', 'nhom', 'anh']) for (const u of S[k]) M[k].add(u); M.lan = S.lan; } if (this.kho.db.isOpen) { this.luuBan(); this.kho.vaTen(this.acc); this.cau.nap(); if (this.dsL && this.san) this.henDS(S.xong ? undefined : Math.max(this.gom * 3, this.cau.nghi[1])); } }
  }
  /** Ai đang là bạn. Đổi thì ghi xuống kho, app mở lại vẫn đúng. Đang đọc cả danh bạ thì nhớ thêm những người vừa đổi giữa chừng. */
  datBan(n, co) { this.banLe?.set(n, co); if (co === this.ban.has(n)) return; if (co) this.ban.add(n); else this.ban.delete(n); this.banDoi = true; }
  luuBan() { if (!this.banDoi) return; this.banDoi = false; this.kho.set(`${this.acc}.ban`, [...this.ban]); }
  /** Người trong danh bạ: tên hiện là tên chủ đặt, tên gốc là tên người đó tự đặt */
  ghiNguoi(c, moi = null) {
    const { kho, acc, cau } = this, u = c.username || c.id; if (!u || LA_NHOM.test(u) || GIU_HT.has(u)) return; const n = cau.so(u); if (u === this.own) return; const goc = c.nickname || c.alias || u; kho.ng.dat(acc, n, c.remark || c.nickname || c.alias || '', c.remark || c.nickname || c.alias ? goc : '', false);
    if (c.relation) { const co = c.relation === 'friend' && !laPhu(u, c.classification?.category); if (moi) { if (co) moi.add(n); } else this.datBan(n, co); } if (!kho.coAnh(acc, 'u', n)) kho.setAnh(acc, 'u', n, `wx:${n}`);
    const ten = kho.tenOf(acc, n); if (c.relation === 'friend' && ten && c.classification?.category !== 'business' && !kho.conv(`${acc}:0:${n}`)) kho.setConv({ acc, zid: n, type: 0, name: ten }); // bạn chưa nhắn lần nào cũng có mặt trong Danh bạ, bấm vào là nhắn được
  }
  ghiNhom(g) {
    const { kho, acc, cau } = this, u = g.id || g.roomId, id = this.cuoc(u), cu = kho.conv(id), ten = g.remark || g.name || (g.displayName !== u && g.displayName) || ''; if (!cu) { if (ten && g.isInGroup === true) { kho.setConv({ acc, zid: cau.so(u), type: 1, name: ten }); if (!kho.coAnh(acc, 'g', cau.so(u))) kho.setAnh(acc, 'g', cau.so(u), `wx:${cau.so(u)}`); } return; } if (ten) { const t = kho.get(`tv:${id}`); if (t?.tu) { delete t.tu; kho.set(`tv:${id}`, t); } kho.setConv({ acc, zid: cau.so(u), type: 1, name: ten }); }
    const roi = kho.get(`roi:${id}`); if (g.isInGroup === false && !roi) kho.set(`roi:${id}`, { ts: Date.now(), ly: 'khong' }); else if (g.isInGroup === true && roi) kho.bo(`roi:${id}`);
  }
  /** Từng khúc một, xen vào giữa cho app trả lời việc khác */
  async lo(ds, fn, v) { let L = []; const ghi = () => { if (L.length && this.kho.db.isOpen) this.kho.tx(() => L.forEach(fn)); L = []; }; for await (const x of ds) { if (v !== undefined && v !== this.vong) return false; L.push(x); if (L.length >= 100) { ghi(); await NGU(5); } } ghi(); return true; }
  async napBan(v) {
    let n = 0, du = false; const moi = new Set(); this.lucBan = Date.now(); this.banLe = new Map(); try {
      if (await this.lo(this.trang('/contacts', 200, 60, r => { du = !r.nextCursor; }), c => { this.ghiNguoi(c, moi); n++; }, v)) {
        this.kho.ng.luu(this.acc); for (const [x, co] of this.banLe) if (co) moi.add(x); else moi.delete(x); if (!du) for (const x of this.ban) moi.add(x); // chưa đọc hết danh sách thì chỉ thêm chứ không bỏ ai
        if (moi.size && (moi.size !== this.ban.size || [...moi].some(x => !this.ban.has(x)))) { this.banS = moi; this.banDoi = true; } this.luuBan(); // danh sách rỗng là PC chưa kịp có danh bạ, giữ bản đang có
      }
    } finally { this.banLe = null; } return n;
  }
  async napNhom(v) { let n = 0; const la = []; await this.lo(this.trang('/groups'), g => { this.ghiNhom(g); n++; if (!this.kho.conv(this.cuoc(g.id || g.roomId))) la.push(g.id || g.roomId); }, v); if (la.length) this.nhomLe(la.slice(0, 300), v).catch(e => { if (!e.mang) this.log(`[${this.acc}] nhóm chưa có tin: ${e.ma || e.message}`); }); return n; }
  /** Nhóm chưa có cuộc trò chuyện: danh sách không nói mình còn ở trong nhóm không, nên hỏi từng nhóm, còn thì mới đưa vào app */
  async nhomLe(L, v) { let co = 0; for (const u of L) { const g = await this.q('GET', `/groups/${this.d(u)}`).catch(e => { if (e.mang) throw e; return null; }); if (v !== undefined && v !== this.vong || !this.kho.db.isOpen) return; if (g) { this.ghiNhom(g); if (this.kho.conv(this.cuoc(u))) co++; } await NGU(20); } if (co) this.cau.nap(); }
  /** Lần đầu, hoặc khi app nghỉ quá lâu: đọc mọi cuộc trò chuyện, danh bạ, nhóm và vài tin cuối của mỗi cuộc. WeChat không đưa tin cũ từ trước lúc đăng nhập. */
  async dongBo(v) {
    const { kho, acc } = this, T = []; if (!kho.conv(this.cuoc(TRUYEN))) this.phong({ id: TRUYEN }); let cur = '', dau = Date.now(), n = 0; this.dat({ st: 'ok', viec: 'dongbo' }); for await (const t of this.trang('/threads', 200, 25, (r, i) => { if (!i) cur = String(r.asOfEventCursor || ''); })) { if (v !== this.vong) return; T.push(t); }
    const ban = await this.napBan(v); if (v !== this.vong) return; await this.lo(T, t => this.phong(t), v); const nhom = await this.napNhom(v); if (v !== this.vong) return; const C = T.filter(t => t.lastMessage && !CHUA_RIENG.has(t.id)).slice(0, 100), la = l => l.length && !l.some(m => this.dongCua(this.ma(m)));
    try {
      for (const t of C) try { // hai chục tin cuối của mỗi cuộc. Cuộc đã có tin mà cả khúc này đều lạ là còn hở ở giữa, đọc lùi tới khi gặp tin đã có
        const id = this.cuoc(t.id), co = !!kho.q('SELECT 1 FROM msg WHERE conv=? LIMIT 1').get(id); this.sauS.add(id); let k = await this.doan(t.id, 20), ho = co && la(k.l); if (v !== this.vong) return; n += await this.themL(k.l);
        for (let i = 0; ho && k.sau && i < 10; i++) { k = await this.doan(t.id, 200, k.sau); if (v !== this.vong) return; ho = la(k.l); n += await this.themL(k.l); }
      } catch (e) { if (e.mang || e.st === 401 || e.st === 403) throw e; this.log(`[${acc}] chưa đọc được tin của một cuộc trò chuyện: ${e.ma || e.message}`); this.docLai(t.id, true); }
    } finally { this.xaSau(); } kho.vaTen(acc); this.luuDoc(); kho.set(`${acc}.cur`, cur || '0'); kho.set(`${acc}.dsLuc`, Date.now()); this.dat({ st: 'ok' }); kho.emit('nap');
    this.log(`[${acc}] WeChat: ${T.length} cuộc trò chuyện, ${ban} người, ${nhom} nhóm, ${n} tin, ${((Date.now() - dau) / 1000).toFixed(1)} giây`);
    if (ban < 5 && Date.now() - (kho.get(`${acc}.vaoLuc`) || 0) < 30 * PHUT) setTimeout(async () => { if (v !== this.vong) return; for (const k of ['contact', 'group']) await this.q('POST', `/${k}-sync`).catch(e => this.log(`[${acc}] ${k}-sync: ${e.ma || e.message}`)); }, 20e3).unref?.(); // vừa đăng nhập mà danh bạ còn trống thì nhắc PC lấy về, một lần
  }
  /** Gọi 15 phút một lần, mỗi ngày đọc lại danh bạ và nhóm một lượt phòng khi sót */
  async dongBoDS() { const { kho, acc } = this; if (!this.san || this.dangDS || Date.now() - (kho.get(`${acc}.dsLuc`) || 0) < 864e5) return; this.dangDS = true; try { const v = this.vong; await this.napBan(v); await this.napNhom(v); if (v === this.vong) { kho.set(`${acc}.dsLuc`, Date.now()); this.cau.nap(); } } catch (e) { if (!e.mang) this.log(`[${acc}] danh bạ: ${e.ma || e.message}`); } finally { this.dangDS = false; } }
  /** Thành viên nhóm. Hỏi PC, không hỏi WeChat, nhớ 10 phút. */
  napTV(conv, ep = false) { return this.docTV(conv, ep).catch(e => { if (!e.mang && !['auth_required', 'group_not_found'].includes(e.ma)) this.log(`[${this.acc}] thành viên nhóm: ${e.ma || e.message}`); }); }
  async docTV(conv, ep) {
    const { kho, acc, cau } = this, c = kho.conv(conv); if (c?.type !== 1 || !this.san || (!ep && Date.now() - (this.lucTV.get(conv) || 0) < 10 * PHUT)) return; this.lucTV.set(conv, Date.now()); const u = this.phia(conv), L = []; let g = {}; try { g = await this.q('GET', `/groups/${this.d(u)}`).catch(e => { if (e.mang) throw e; return {}; }); for await (const m of this.trang(`/groups/${this.d(u)}/members`, 200, 5)) L.push(m); } catch (e) { this.lucTV.delete(conv); throw e; } if (!L.length || !kho.db.isOpen) return;
    const S = L.map(m => cau.so(m.username || m.id)); kho.tx(() => {
      L.forEach((m, i) => { const n = S[i], w = m.username || m.id; if (w === this.own) return; const goc = m.nickname || m.roomDisplayName || ''; if (kho.ng.daDat(acc, n)) { if (m.nickname) kho.ng.dat(acc, n, kho.tenOf(acc, n), m.nickname, false); } else if (goc && !this.ban.has(n)) kho.ng.dat(acc, n, goc, goc, false); if (m.roomDisplayName && m.roomDisplayName !== kho.tenOf(acc, n) && m.roomDisplayName !== kho.ng.gocCua(acc, n)) kho.ng.nhoCu(acc, n, m.roomDisplayName); if (!kho.coAnh(acc, 'u', n)) kho.setAnh(acc, 'u', n, `wx:${n}@${c.zid}`); });
      kho.setTV(conv, S, g.ownerId ? cau.so(g.ownerId) : '', (g.administratorIds || []).map(x => cau.so(x))); const t = kho.get(`tv:${conv}`) || {}; if (t.n !== S.length) kho.set(`tv:${conv}`, { ...t, n: S.length });
      if (t.tu) { const k = L.filter(m => (m.username || m.id) !== this.own).map(m => kho.tenOf(acc, cau.so(m.username || m.id))).filter(Boolean); if (k.length) kho.setConv({ acc, zid: c.zid, type: 1, name: k.length > 3 ? `${k.slice(0, 3).join(', ')} và ${k.length - 3} người khác` : k.join(', ') }); } // nhóm không đặt tên thì gọi theo thành viên, như WeChat
    }); kho.ng.luu(acc); if (g.id) this.ghiNhom(g); kho.vaTen(acc); cau.nap();
  }
  /** Nhóm mới thấy lần đầu: đọc thành viên lần lượt từng nhóm */
  napSau(c) { (this.hangTV ??= new Set()).add(c); if (this.chayTV) return; this.chayTV = true; setTimeout(async () => { try { for (const x of this.hangTV) { this.hangTV.delete(x); if (!this.san) break; await this.napTV(x); } } finally { this.chayTV = false; } }, 300).unref?.(); }
  /** Màn hình thấy người chưa có ảnh hay chưa có tên */
  xinAnh(uids) { const { kho, acc, cau } = this; for (const n of uids) { const u = n && n !== this.uid && cau.ten(n); if (!u || u === TRUYEN) continue; if (kho.q('SELECT 1 FROM anh WHERE id=?').get(`${acc}:u:${n}`) === undefined) kho.setAnh(acc, 'u', n, `wx:${n}`); if (this.san && !kho.tenOf(acc, n) && !this.daXin.has(n)) { this.daXin.add(n); this.docDS('nguoi', u); } } }
  /** Người gửi chưa có tên: trong nhóm thì đọc lại thành viên, nhắn riêng thì hỏi danh bạ */
  xinTen(u, ai) { if (LA_NHOM.test(u)) { const c = this.cuoc(u); if (Date.now() - (this.lucTV.get(c) || 0) > PHUT) { this.lucTV.delete(c); this.napSau(c); } } else this.docDS('nguoi', ai); }

  /* ---- tệp ---- */
  goc(r) { const m = this.kho.q('SELECT m.r,m.id,m.conv,m.ts,m.uid,m.self,m.text,m.kind,m.x,g.cli,g.c,c.zid,c.type FROM msg m JOIN goc g ON g.r=m.r JOIN conv c ON c.id=m.conv WHERE m.r=?').get(Number(r)); if (!m || !m.conv.startsWith(`${this.acc}:`)) LOI('Tin này không thao tác được trên WeChat.'); return { ...m, sv: m.c ? JSON.parse(m.c).s || '' : '' }; }
  /** Mã tin bên PC có thể đổi khi PC dọn kho: hỏi lại, sai thì dò trong mấy trang tin cuối theo mã của WeChat. */
  async timLai(m) {
    const dung = x => x && (!m.sv || String(x.serverId) === m.sv), a = CO_MSG.test(m.cli) ? await this.q('GET', `/messages/${this.d(m.cli)}`).catch(e => { if (e.st === 404 || e.st === 400) return null; throw e; }) : null; if (dung(a)) return a; let n = 0;
    for await (const x of this.trang(`/threads/${this.d(this.phia(m.conv))}/messages`, 100, 10)) { if (m.sv && String(x.serverId) === m.sv) { this.kho.setGoc(m.r, { cli: x.id, type: 'wx', c: { s: m.sv } }); m.cli = x.id; return x; } if (++n > 1000) break; } LOI('Phần nối WeChat không còn giữ tin này.');
  }
  /** Tải tệp của một tin về dich. Trả { path, name, mime, size }, { lon, size } khi quá max, null khi WeChat không còn giữ. */
  async taiVe(r, dich, max = Infinity, tien = () => {}, chiNho = false) {
    this.noi(); const m = this.goc(r), x = JSON.parse(m.x), tam = `${dich}.${Date.now()}.part`; if (x.cho) return null; const thay = async () => { const l = (await this.q('GET', `/messages/${this.d(m.cli)}/media`)).items || []; return m.kind === 'voice' ? l.filter(a => a.variant !== 'encoded' && a.contentType !== 'audio/silk') : l; } , nho = a => a.variant === 'thumbnail', nang = a => a?.byteLength || a?.advertisedByteLength || 0;
    let l; try { if (!CO_MSG.test(m.cli)) await this.timLai(m); l = await thay(); } catch (e) { if (e.st !== 404 && e.st !== 400) throw e; await this.timLai(m); l = await thay(); } const to = chiNho ? 0 : Math.max(0, ...l.filter(a => !nho(a)).map(nang)); if (to > max) return { lon: true, size: to };
    // Bản đẹp nhất trước, hết hạn thì tới bản nhẹ hơn. Ảnh thu nhỏ chỉ dùng cho link, hoặc khi mọi bản khác của tấm ảnh đều đã mất.
    let a = null, hu = null; const C = chiNho ? l.filter(nho) : [...l.filter(y => !nho(y)), ...(['photo', 'link', 'sticker'].includes(m.kind) ? l.filter(nho) : [])]; if (chiNho && !C.length) return null; for (const y of C.length ? C : [null]) {
      if (y?.state === 'available') { a = y; break; } let j; try { j = await this.q('POST', `/messages/${this.d(m.cli)}/media-transfers`, { body: { messageId: m.cli, assetId: y?.id ?? null, quality: 'best' } }); } catch (e) { if (e.mang || !(e.ma === 'media_expired' || e.st === 410 || /unsupported/.test(e.ma || ''))) throw e; continue; }
      const k = XONG_TAI.has(j.state) ? j : await this.doi(`/media-jobs/${this.d(j.id)}`, j.id, XONG_TAI, { han: 30 * PHUT, buoc: z => { if (z.totalBytes) tien(z.completedBytes || 0, z.totalBytes); } }); if (['expired', 'unsupported'].includes(k.state) || k.reason === 'media_expired') continue; if (k.state !== 'available') { hu ??= new Error(CAU[k.reason] || `WeChat chưa cho tải tệp này${k.reason ? ` (${k.reason})` : ''}.`); continue; }
      const L = await thay(), id = k.assetId || k.result?.assetId || y?.id; a = L.find(z => z.id === id && z.state === 'available') || L.find(z => z.id === y?.id && z.state === 'available'); if (a) break; hu ??= new Error('Phần nối WeChat báo đã tải xong mà chưa có tệp.');
    } if (hu && (!a || nho(a)) && m.kind !== 'link' && !chiNho) throw hu; if (!a) return null; if (nang(a) > max) return { lon: true, size: nang(a) };
    try {
      let n = 0; const mime = await this.q('GET', `/media/${this.d(a.id)}/content`, { han: 60e3, nhan: async res => { const tong = Number(res.headers['content-length']) || nang(a); await pipeline(res, new Transform({ transform(c, _, ok) { n += c.length; if (n > max) return ok(Object.assign(new Error('lớn'), { lon: true })); if (tong) tien(n, tong); ok(null, c); } }), fs.createWriteStream(tam, { mode: 0o600 })); if (Number(res.headers['content-length']) && n !== Number(res.headers['content-length'])) throw new Error('tải thiếu'); return String(res.headers['content-type'] || '').split(';')[0]; } }); if (!n) LOI('tải thiếu');
      const ten = x.name || a.filename || '', b = dauTep(tam), anh = coAnh(b), kieu = kieuDau(b) || mime || a.contentType || '', duoi = (['photo', 'sticker', 'voice', 'link'].includes(m.kind) ? KIEU_TEP[kieu] : path.extname(ten) || KIEU_TEP[kieu]) || (m.kind === 'video' ? '.mp4' : ''), p = `${dich}${duoi.toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8)}`;
      fs.renameSync(tam, p); const them = {}; if (['photo', 'sticker'].includes(m.kind) && anh && (x.w !== anh.width || x.h !== anh.height)) Object.assign(them, { w: anh.width, h: anh.height }); if (m.kind === 'voice' && !x.dur) { const g = daiWav(b, n); if (g) them.dur = g; } if (Object.keys(them).length) { this.kho.q('UPDATE msg SET x=json_patch(x,?) WHERE r=?').run(JSON.stringify(them), m.r); this.kho.emit('sua', { conv: m.conv, r: m.r }); }
      return { path: p, name: ten || undefined, mime: mimeOf(p) !== 'application/octet-stream' ? mimeOf(p) : kieu || 'application/octet-stream', size: n };
    } catch (e) { fs.rmSync(tam, { force: true }); if (e.lon) return { lon: true, size: Math.max(nang(a), max + 1) }; throw e; }
  }
  /** Ảnh nhỏ của tin liên kết, hoặc hình bìa của video để khỏi phải tải cả video về */
  async anhLink(r, dich) { const k = await this.taiVe(r, dich, 4 * 1048576, () => {}, this.goc(r).kind === 'video'); if (!k || k.lon) return null; try { return fs.readFileSync(k.path); } finally { fs.rmSync(k.path, { force: true }); } }
  /** Ảnh đại diện, url dạng wx:<mã số>[@<mã nhóm>][:<lần đổi>]. Hỏi từ tốn: hai cái một lúc, mỗi cái cách nhau một chút. Người không đặt ảnh thì nhớ lại để khỏi hỏi nữa. */
  taiAnh(id, url) { return new Promise((ok, ko) => { this.anhQ.push({ id, url, ok, ko }); this.bomAnh(); }); }
  async bomAnh() {
    if (this.chayAnh >= 2) return; this.chayAnh++; try {
      for (let x; (x = this.anhQ.shift());) { const cham = this.anhGian ?? 300; try { if (!this.san) x.ok(null); else { const { b, hoi } = await this.anh1(x.url); if (b === '') { this.kho.q("UPDATE anh SET url='',path=NULL WHERE id=? AND url=?").run(x.id, x.url); this.cau.nap(); } x.ok(b || null); if (hoi) await NGU(cham); } } catch (e) { x.ko(e); } }
    } finally { this.chayAnh--; }
  }
  /** Trả { b: ảnh, hoặc rỗng khi người này không đặt ảnh, hoi: có phải hỏi tới WeChat không } */
  async anh1(url) {
    const [, n, phong, lan] = /^wx:(\d+)(?:@(\d+))?(?::(\w+))?$/.exec(url) || [], u = n && this.cau.ten(n); if (!u) return { b: null }; if (u === this.own) { const b = await this.q('GET', '/profile/avatar', { tho: true, han: 25e3 }).catch(e => { if (e.st === 404 || e.st === 410) return ''; throw e; }); return { b, hoi: true }; } const lay = () => this.q('GET', `/avatars/${this.d(u)}`, { tho: true, han: 20e3 }).catch(e => { if (e.st === 404 || e.st === 410) return null; throw e; }); if (!lan) { const b = await lay(); if (b) return { b }; }
    const k0 = `anhx:${this.acc}:${n}`, x = this.kho.get(k0); if (x?.t > Date.now()) return { b: null }; // lần trước WeChat không đưa ảnh thì lâu lâu mới hỏi lại
    const nhom = phong && this.cau.ten(phong); let op; try { op = await this.q('POST', `/avatars/${this.d(u)}/refresh`, { body: nhom ? { roomId: nhom } : {} }); } catch (e) { if (e.mang || e.st >= 500 || [401, 403, 409, 429].includes(e.st)) throw e; return { b: '', hoi: true }; }
    const k = op.id && !XONG_VIEC.has(op.state) ? await this.doi(`/operations/${this.d(op.id)}`, op.id, XONG_VIEC, { han: 25e3 }) : op, b = await lay(); if (b) { if (x) this.kho.bo(k0); return { b, hoi: true }; } if (k.state === 'succeeded' || k.state === 'partial') return { b: '', hoi: true };
    // Người không đặt ảnh và lúc mạng trục trặc đều chỉ báo hỏng như nhau: lần đầu 10 phút sau hỏi lại, rồi một ngày, rồi mỗi tuần
    if (k.state === 'failed') { const lan = (x?.lan || 0) + 1; this.kho.set(k0, { lan, t: Date.now() + (lan === 1 ? 10 * PHUT : lan === 2 ? 864e5 : 7 * 864e5) }); return { b: null, hoi: true }; } throw new Error(k.result?.code || k.state || 'chưa có ảnh');
  }
  /** Người này vừa đổi hồ sơ: lấy lại ảnh ở lần hiện kế tiếp */
  anhMoi(u) { const n = this.cau.so(u), id = `${this.acc}:u:${n}`, a = this.kho.q('SELECT url FROM anh WHERE id=?').get(id); this.kho.bo(`anhx:${this.acc}:${n}`); this.kho.setAnh(this.acc, 'u', n, `${/^wx:\d+(@\d+)?/.exec(a?.url || '')?.[0] || `wx:${n}`}:${Date.now().toString(36)}`); }

  /* ---- gửi ---- */
  /** Chữ của một tin, cắt thành từng phần như lúc gửi. Có trích dẫn thì chừa chỗ cho câu trích. daDi cũng đếm bằng hàm này, đếm lệch là tin còn thiếu phần sau mà app báo đã gửi. */
  phanChu(o) { const x = this.kho.ng.raNgoai(this.acc, dinhDang(String(o.text || ''), o.st).text, undefined, o.tag); return chia(x.text, [], x.tag, o.trich ? [MUC.w[0] - 1000, true] : MUC.w); }
  /**
   * Mỗi phần chữ, mỗi tệp là một tin, chữ đi trước. Mỗi tin có một số riêng (txn) ghi lại trước khi gửi và dùng làm khoá chống trùng bên PC: rớt mạng rồi bấm Gửi lại cũng không thành hai tin.
   * Tin WeChat từ chối thì đổi số mới, tin không rõ đã đi chưa thì không bao giờ tự gửi lại.
   */
  gui(conv, o, con = () => {}) { const p = this.guiHet(conv, o, con); this.dangGui.set(conv, p); p.catch(() => {}).finally(() => { if (this.dangGui.get(conv) === p) this.dangGui.delete(conv); }); return p; }
  async guiHet(conv, o, con) {
    const { kho, acc } = this, c = kho.conv(conv); if (o.gif) LOI(CHUA); if (!this.san) LOI(this.mat ? 'WeChat đã đăng xuất khỏi app. Đăng nhập lại trong Cài đặt rồi gửi lại.' : `${this.goc0.loi || 'WeChat đang mất nối.'} Đợi nối lại rồi gửi lại.`); const u = this.phia(conv);
    let phan = this.phanChu(o), trich = o.trich, the = o.the, n = 0; const tep = [...(o.tep || [])], G = { u, conv, txn: BigInt(o.txn || Date.now() * 1000 + Math.floor(Math.random() * 1000)), thu: !!o.txn, hieu: o.tinHieu, ghi: them => { con({ txn: String(G.txn), ...them }); } }; G.ghi();
    const tong = phan.length + tep.length + (the ? 1 : 0), dung = () => { if (o.tinHieu?.aborted) LOI('HUY'); };
    while (phan.length) { if (tong > 1) o.tien?.(n, tong, true); dung(); const p = phan[0]; await this.guiChu(G, p, c, trich); trich = undefined; phan = phan.slice(1); n++; G.txn++; G.ghi({ trich: undefined, trichChu: undefined, st: undefined, ...p.con }); }
    if (the) { dung(); const k = await this.phat(G, { kind: 'contact_card', threadId: u, contactId: this.cau.ten(the) || LOI('Không rõ người này trên WeChat.') }); await this.ghiGui(G, k, { type: 42, body: null, summary: { kind: 'contact_card', cardKind: 'personal', username: this.cau.ten(the), nickname: kho.ng.gocCua(acc, the) } }); the = undefined; n++; G.txn++; G.ghi({ the: undefined, theTen: undefined }); }
    while (tep.length) { if (tong > 1) o.tien?.(n, tong, true); dung(); await this.guiTep(G, tep[0], o, tep.length + n > 1 ? undefined : o.tien); tep.shift(); n++; G.txn++; G.ghi({ tep: tep.map(({ path: _, ...y }) => y) }); } if (tong > 1) o.tien?.(n, n, true);
  }
  async guiChu(G, p, c, trich) {
    const g = trich ? this.goc(trich) : null, dau = g ? await this.dauTrich(g) : '', chu = dau + p.text, cho = dau ? p.nhac?.map(t => ({ ...t, pos: t.pos + dau.length })) : p.nhac; let nhac = c.type === 1 ? this.nhac(chu, cho) : { text: chu }, quote = g && !dau ? sach({ messageId: CO_MSG.test(g.cli) ? g.cli : undefined, serverId: g.sv }) : undefined, lam = 0;
    for (;;) try { const k = await this.phat(G, { threadId: G.u, text: nhac.text, ...(quote ? { quote } : {}), ...(nhac.mentions ? { mentions: nhac.mentions } : {}) }); await this.ghiGui(G, k, { type: 1, body: nhac.text }, g ? { reply: { who: g.self ? 'Bạn' : this.kho.tenOf(this.acc, g.uid), u: g.self ? '' : g.uid, text: (g.text || `[${TEN_LOAI[g.kind] || 'Tin trước đó'}]`).slice(0, 300), g: g.sv, k: g.kind } } : {}); return; } catch (e) {
      if (++lam > 3 || e.mang || !e.ma) throw e; if (/^quote_|^invalid_quote/.test(e.ma) && quote?.messageId && g.sv) { quote = { serverId: g.sv }; G.doiSo(); continue; }
      if (NHAC_LAI.test(e.ma) && nhac.mentions) { if (lam === 1) await this.q('POST', `/groups/${this.d(G.u)}/members/refresh`).then(op => op?.id && this.doi(`/operations/${this.d(op.id)}`, op.id, XONG_VIEC, { han: 20e3 })).catch(() => {}); else nhac = { text: chu }; G.doiSo(); continue; } throw e;
    }
  }
  /** Khung trích dẫn của chương trình nối luôn mang tên gợi nhớ mà chủ đặt cho người kia. Hỏi đúng chỗ nó sẽ đọc: có tên gợi nhớ, hay không chắc, thì trả về phần trích bằng chữ với tên người đó tự đặt. Rỗng là trích dẫn thật được. */
  async dauTrich(g) {
    if (g.self) return ''; const { kho, acc } = this, u = this.cau.ten(g.uid); if (!u) return ''; const c = await this.kien(() => this.q('GET', `/contacts/${this.d(u)}`).catch(e => { if (e.st === 404) return null; throw e; }));
    if (c && !kho.ng.daDat(acc, g.uid) && (!c.remark || c.remark === c.nickname)) return ''; const x = JSON.parse(g.x); return ghepTrich(c?.nickname || (kho.ng.daDat(acc, g.uid) ? kho.ng.goc(acc)[g.uid]?.z : kho.ng.gocCua(acc, g.uid)) || c?.alias || 'WeChat', g.kind === 'file' ? x.name || g.text : g.kind === 'loc' ? '' : g.text, g.kind);
  }
  /** Chỗ nhắc tên: WeChat đòi khép mỗi tên bằng một dấu cách riêng (U+2005), và nhắc cả nhóm thì không kèm tên ai khác */
  nhac(text, l) {
    if (!l?.length) return { text }; const tat = l.some(t => t.uid === '-1'), D = [], M = []; let s = '', i = 0; for (const t of [...l].sort((a, b) => a.pos - b.pos)) { const u = t.uid === '-1' ? '' : this.cau.ten(t.uid); if (t.pos < i || (tat ? t.uid !== '-1' : !u)) continue; s += text.slice(i, t.pos); const start = s.length; s += `${text.slice(t.pos, t.pos + t.len)}\u2005`; i = t.pos + t.len; if (text[i] === ' ') i++; let k = 0; if (!tat) { k = D.indexOf(u); if (k < 0) { if (D.length >= 128) continue; k = D.push(u) - 1; } } M.push({ index: k, start, end: s.length }); } s += text.slice(i);
    return M.length ? { text: s, mentions: tat ? { all: true, positions: M.slice(0, 256) } : { userIds: D, positions: M.slice(0, 256) } } : { text };
  }
  /** Đưa một tệp sang PC. Gửi thẳng từ đĩa, không giữ cả tệp trong bộ nhớ. */
  async taiLen(t, tien, hieu) {
    const dai = fs.statSync(t.path).size, bien = `mm${randomBytes(12).toString('hex')}`, ten = String(t.name || 'tep').replace(/[\r\n"\\]/g, '_'), dau = Buffer.from(`--${bien}\r\nContent-Disposition: form-data; name="file"; filename="${ten}"\r\nContent-Type: ${mimeOf(t.name)}\r\n\r\n`), cuoi = Buffer.from(`\r\n--${bien}--\r\n`); let n = 0;
    return this.q('POST', '/uploads', { han: 120e3, hieu, dau: { 'content-type': `multipart/form-data; boundary=${bien}`, 'content-length': dau.length + dai + cuoi.length }, gui: async q => { q.write(dau); await pipeline(fs.createReadStream(t.path, { highWaterMark: 256 * 1024 }), new Transform({ transform(c, _, ok) { n += c.length; tien?.(n, dai); ok(null, c); } }), q, { end: false }); q.end(cuoi); } });
  }
  /** Các cách gửi một tệp, thử lần lượt: đúng dạng trước, WeChat không nhận dạng đó thì gửi thành tệp thường */
  cach(t, o) { const b = t.size || fs.statSync(t.path).size, gif = /\.gif$/i.test(t.name); if (o.thoai) return b <= ANH_WX ? ['voice', 'file'] : ['file']; if (/^nhan-dan\.(png|gif)$/i.test(t.name)) return b <= 1048576 ? ['sticker', gif ? 'file' : 'image'] : [gif ? 'file' : 'image']; if (t.laTep) return ['file']; if (LA_ANH.test(t.name) && b <= ANH_WX) return ['image', 'file']; if (LA_VIDEO.test(t.name)) return ['video', 'file']; return ['file']; }
  async guiTep(G, t, o, tien) {
    const D = this.cach(t, o); let nguon = null; G.han = Math.min(40 * PHUT, 4 * PHUT + (t.size || fs.statSync(t.path).size) / 50); /* tính cho đường truyền 50 KB/giây: tệp nhỏ mà kẹt thì không bắt tin gửi sau đợi cả buổi */ const tai = async () => nguon ??= (await this.taiLen(t, tien && ((a, b) => tien(a, b * 2)), G.hieu)).id, buoc = tien && (j => { if (j.totalBytes && j.phase !== 'completed') tien(j.totalBytes + (j.completedBytes || 0), j.totalBytes * 2); });
    for (const [i, kind] of D.entries()) try {
      const than = async () => { const s = await tai(); if (kind !== 'sticker') return { kind, threadId: G.u, sourceId: s, ...(kind === 'image' ? { imageQuality: 'original' } : kind === 'video' ? { videoQuality: 'original' } : {}) }; const p = await this.q('POST', '/sticker-preparations', { body: { sourceId: s, fit: true }, key: `mm-nd-${this.hub}-${G.txn}` }), k = XONG_TAI.has(p.state) ? p : await this.doi(`/sticker-preparations/${this.d(p.id)}`, p.id, XONG_TAI, { han: PHUT }); if (k.state !== 'available') throw loiWx(k.reason || 'sticker_failed', 0); return { kind, threadId: G.u, source: { kind: 'prepared', preparationId: p.id } }; };
      const k = await this.phat(G, than, buoc), type = { image: 3, voice: 34, video: 43, sticker: 47 }[kind] || 49, r = await this.ghiGui(G, k, { type, appMessageType: type === 49 ? 6 : null, body: null, tep: { name: t.name, size: t.size, w: t.w, h: t.h, dur: kind === 'voice' && !k.nhieu ? o.thoai * 1000 : undefined } }, {}, k.nhieu);
      if (r && !k.nhieu) { this.tep?.nhanSan(r, t); const m = this.kho.q('SELECT x FROM msg WHERE r=?').get(r), x = JSON.parse(m.x), them = sach({ w: x.w || t.w, h: x.h || t.h, dur: x.dur || (kind === 'voice' ? o.thoai * 1000 : undefined) }); this.kho.q('UPDATE msg SET x=json_patch(x,?) WHERE r=?').run(JSON.stringify(them), r); this.kho.emit('sua', { conv: G.conv, r }); } return;
    } catch (e) { if (i + 1 < D.length && e.ma && !e.mang && (DOI_DANG.test(e.ma) || (kind === 'sticker' && e.st !== 401))) { this.log(`[${this.acc}] gửi ${kind} không được (${e.ma}), gửi thành ${D[i + 1]}`); G.doiSo(); continue; } throw e; }
  }
  /** Gửi một tin và đợi kết quả. than: nội dung, hoặc hàm dựng nội dung (đưa tệp lên trước). Trả { sv: [mã WeChat], ml: [mã bên PC] }. */
  async phat(G, than, buoc) {
    const { thu } = G; G.doiSo = () => { G.txn++; G.thu = false; G.ghi(); }; const key = `mm-${this.hub}-${G.txn}`, tim = () => this.q('GET', `/sends/by-idempotency-key?key=${encodeURIComponent(key)}`).catch(e => { if (e.st === 404) return null; throw e; }); let j = thu ? await tim() : null; G.thu = false;
    if (!j) {
      const body = typeof than === 'function' ? await than() : than; if (G.hieu?.aborted) LOI('HUY'); const [a, b] = this.gian, doi = this.lucGui + a + Math.random() * (b - a) - Date.now(); if (doi > 0) await NGU(doi); this.lucGui = Date.now(); if (G.hieu?.aborted) LOI('HUY');
      for (let n = 0; !j; n++) try { j = await this.q('POST', '/sends', { body, key, han: 60e3 }); } catch (e) { if (!e.mang) throw e; if (e.chuaDi && !n) throw e; if (n >= 4) throw kro(); await NGU(1500 * (n + 1)); j = await tim().catch(() => null); } // cùng khoá thì PC coi là cùng một tin, nên hỏi lại không sợ thành hai tin
    }
    const media = String(j.id).startsWith('job_'), duong = media ? `/media-jobs/${this.d(j.id)}` : `/sends/${this.d(j.id)}`; let huy = false;
    let k = XONG_GUI.has(j.state) ? j : await this.doi(duong, j.id, XONG_GUI, { han: media ? G.han || 40 * PHUT : 3 * PHUT, buoc: async y => { buoc?.(y); if (G.hieu?.aborted && !huy) { huy = true; await this.q('POST', `${duong}/cancel`).catch(() => {}); } } }).catch(e => { throw e.mang ? kro() : e; });
    if (DA_NHAN(k)) k = { ...k, state: 'accepted' }; const D = Array.isArray(k.result?.chunks) ? k.result.chunks : []; let C = D.filter(x => x.state === 'accepted'); // ghi âm dài thì WeChat tách làm nhiều đoạn, mỗi đoạn có kết quả riêng
    if (k.state === 'accepted' || k.state === 'partial') { if (!k.localMessageId && !k.result?.messageId && !k.result?.messageIds?.length) { await this.nghiToi(k.id, 400); k = await this.q('GET', duong).catch(() => k); if (Array.isArray(k.result?.chunks)) C = k.result.chunks.filter(x => x.state === 'accepted'); } const ml = (k.result?.messageIds || [k.localMessageId ?? k.result?.messageId]).filter(Boolean).map(String), sv = (C.length ? C.map(x => x.serverMessageId) : [k.serverId ?? k.serverMessageId ?? k.result?.serverMessageId]).filter(Boolean).map(String); return { sv, ml, dai: C.map(x => x.durationMs), nhieu: Math.max(ml.length, sv.length) > 1 }; }
    if (['het', 'available'].includes(k.state)) throw kro(); G.doiSo(); const thoi = huy || G.hieu?.aborted; if (C.length) throw kro(`Mới đi được ${C.length} trên ${D.length} đoạn của ghi âm này. Bấm Gửi lại là gửi lại từ đầu, bên kia sẽ nhận trùng phần đã đi.`);
    if (k.state === 'cancelled') LOI(thoi ? 'HUY' : 'Tin đã bị huỷ.'); if (k.state === 'needs_review') { if (thoi && k.reason === 'media_cancelled' && ['reserving', 'uploading'].includes(k.phase)) LOI('HUY'); throw kro(); } throw loiWx(k.errorCode || k.reason || (k.state === 'failed' ? 'service_rejected' : k.state), 0);
  }
  /** Tin đang báo "không rõ đã đi chưa": hỏi lại PC theo đúng khoá của lần gửi đó. true là WeChat đã nhận, khỏi gửi lại. null là chưa hỏi được PC. Chỉ trả lời khi còn đúng một phần chưa chắc. Nick đã đăng xuất vẫn hỏi được, vì PC còn giữ sổ gửi. */
  async daDi(o) { if (!this.cau.co || !this.hub) return null; if (!o.txn || (o.tep || []).length + (o.the ? 1 : 0) + (o.text ? this.phanChu(o).length : 0) !== 1) return false; const k = await this.q('GET', `/sends/by-idempotency-key?key=${encodeURIComponent(`mm-${this.hub}-${o.txn}`)}`).catch(e => (e.st === 404 ? {} : null)); return k && (k.state === 'accepted' || DA_NHAN(k)); }
  /** Ghi tin vừa gửi vào app. Lấy bản PC đã lưu, chưa có thì dựng từ thứ vừa gửi. */
  async ghiGui(G, k, mau, them = {}, som = false) {
    const { kho, acc } = this; let dau = null; for (let i = 0; i < Math.max(k.ml.length, k.sv.length, 1); i++) {
      const id = k.ml[i] || null, sv = k.sv[i] || ''; let m = id ? await this.layTin(id).catch(() => null) : null; if (m && sv && String(m.serverId) !== sv) m = null; if (!m && sv) m = (await this.tinCuoi(G.u, 10).catch(() => [])).find(x => String(x.serverId) === sv) || null; if (!m && !sv) continue; // chưa có mã nào để nhận ra thì đợi PC báo tin này về, ghi bừa là thành hai tin
      m ??= { id: id || `gui:${sv}`, threadId: G.u, serverId: sv, senderId: this.own, direction: 'outgoing', createdAt: new Date().toISOString(), ...mau }; if (mau.tep) m.tep = sach({ ...mau.tep, ...m.tep, name: mau.tep.name, w: mau.tep.w, h: mau.tep.h, dur: mau.tep.dur || k.dai?.[i] }); const r = (await this.them(m, true, som || !mau.tep)) || this.dongCua(this.ma(m))?.r; if (r && them.reply && !JSON.parse(kho.q('SELECT reply FROM msg WHERE r=?').get(r).reply || '{}').g) kho.q('UPDATE msg SET reply=? WHERE r=?').run(JSON.stringify(sach(them.reply)), r); dau ??= r;
    } if (!kho.conv(G.conv)?.last_ts) kho.tinhLai(acc, [G.conv]); return dau;
  }

  /* ---- thao tác ---- */
  async thuHoi(r) { const m = this.goc(r); if (!m.self) LOI('Chỉ thu hồi được tin của mình'); this.noi(); await this.timLai(m); if (!m.sv) LOI('Tin này chưa có mã của WeChat nên chưa thu hồi được.'); const op = await this.q('POST', `/messages/${this.d(m.cli)}/recall`, { body: { serverId: m.sv }, key: `mm-th-${this.hub}-${m.r}-${Date.now()}` }), k = await this.viec(op, 'WeChat không cho thu hồi tin này.'), st = k.result?.status; if (st && !['recalled', 'already_recalled'].includes(st)) LOI(st === 'not_eligible' ? CAU.recall_window_expired : 'WeChat chưa thu hồi được tin này. Xem lại trên điện thoại.'); const c = this.kho.q('SELECT r,conv,kind FROM msg WHERE r=?').get(m.r); if (c) this.xoaHan(c); }
  den(conv) { return this.kho.denCua(this.acc, conv); }
  async ghim(conv, co) { const u = this.phia(conv); await this.viec(await this.noi().q('PUT', `/threads/${this.d(u)}/pin`, { body: { pinned: !!co } }), 'WeChat chưa ghim được.'); }
  /** Tắt thông báo hẳn hay mở lại thì đặt luôn trên WeChat. Tắt có hẹn giờ thì chỉ đặt trong app, vì WeChat không có. */
  async tatBao(conv, den) { if (den !== -1 && den !== 0) return; const u = this.phia(conv); if (u === TRUYEN) return; await this.viec(await this.noi().q('PUT', `/threads/${this.d(u)}/notifications`, { body: { muted: den === -1 } }), 'WeChat chưa tắt thông báo được.'); }
  /** Báo đã đọc. Trạng thái đọc của PC đổi liên tục khi có tin mới, nên trật thì đọc lại rồi báo lại. */
  async daXem(conv) {
    if (!this.san) return; const u = this.phia(conv); for (let n = 0; n < 4; n++) { const t = await this.q('GET', `/threads/${this.d(u)}`).catch(e => { if (e.st === 404) return null; throw e; }); if (!t) return; if (!(t.unreadCount > 0 || t.markedUnread)) return; try { await this.q('POST', `/threads/${this.d(u)}/read-state`, { body: { expectedVersion: t.readStateVersion } }); this.docLai(u); return; } catch (e) { if (e.ma !== 'read_state_conflict') throw e; await NGU(150 * (n + 1)); } }
  }
  async chuaDoc(conv) { if (!this.san) return; await this.q('PUT', `/threads/${this.d(this.phia(conv))}/unread-mark`); }
  /** Báo đang nhập, chỉ có khi nhắn riêng. Ngưng gõ thì tự báo thôi. */
  async dangGo(conv) { if (!this.san || conv[3] !== '0') return; const u = this.phia(conv); if (GIU_HT.has(u)) return; const g = co => this.q('PUT', `/threads/${this.d(u)}/typing`, { body: { active: co, mode: 'typing' } }).catch(() => {}); clearTimeout(this.hGo); this.hGo = setTimeout(() => g(false), 7000); this.hGo.unref?.(); await g(true); }
  /** Lấy tin cũ hơn còn nằm trên PC. WeChat không đưa tin từ trước lúc đăng nhập máy này. */
  async cuHon(conv) {
    const { kho } = this, k = `cu:${conv}`, u = this.phia(conv); this.noi(); let cu = kho.get(k) || {}, n = 0, lai = false; if (cu.het) return { them: 0, het: true }; const { xoa } = cu, dat = o => { cu = xoa ? { ...o, xoa } : o; kho.set(k, cu); };
    if (cu.c && !(Date.now() - (cu.t || 0) < 25 * PHUT)) cu = {}; // PC chỉ giữ chỗ đọc dở nửa tiếng, quá thì đọc lại từ tin mới nhất, tin đã có thì lướt qua
    for (let i = 0; i < 40 && !n && !cu.het; i++) {
      let r; try { r = await this.doan(u, cu.c ? 100 : 200, cu.c); } catch (e) { if (!cu.c || lai || !/cursor/.test(e.ma || '')) throw e; lai = true; cu = {}; continue; }
      const toi = xoa && r.l.some(m => Date.parse(m.createdAt) <= xoa); try { n += await this.themL(r.l); } finally { this.sauS.add(conv); this.xaSau(); } dat(r.sau && !toi ? { c: r.sau, t: Date.now() } : { het: true });
    } return { them: n, het: !!cu.het };
  }
  /** WeChat không cho biết ai đang hoạt động */
  async xemTruyCap() { return { t: 0, an: true }; }
  async truyCap() { return 0; }
  async xemNguoi(uid) {
    const { kho, acc } = this, u = this.cau.ten(uid); if (!u) LOI('Không rõ người này'); const c = this.san ? await this.q('GET', `/contacts/${this.d(u)}`).catch(e => { if (e.st === 404) return {}; throw e; }) : {}; if (c.id) { this.ghiNguoi(c); kho.ng.luu(acc); this.luuBan(); } const g = c.region || {}, noi = [g.city, g.province, g.country].filter(Boolean), ten = kho.tenOf(acc, uid), goc = kho.ng.gocCua(acc, uid);
    return { uid, ten, tenDung: goc !== ten ? goc : '', anh: kho.anh(acc, 'u', uid), bia: '', chu: c.signature || '', sdt: '', me: uid === this.uid, wx: true, ma: c.alias || (/^wxid_/.test(u) ? '' : u), vung: noi.join(', '), ban: this.ban.has(uid), nhan: this.nhanDuoc(uid), truy: 0 };
  }
  /** Nhắn riêng được không: là bạn, hoặc đã có sẵn cuộc trò chuyện riêng */
  nhanDuoc(uid) { return this.ban.has(uid) || !!this.kho.conv(`${this.acc}:0:${uid}`); }
  async moRieng(uid) { const { kho, acc } = this, id = `${acc}:0:${uid}`; if (kho.conv(id)) return { conv: id }; const u = this.cau.ten(uid); if (!u || uid === this.uid) LOI('Không mở được'); if (!this.ban.has(uid)) LOI('Người này chưa kết bạn trên WeChat nên chưa nhắn riêng được. Kết bạn trên điện thoại trước.'); return { conv: kho.setConv({ acc, zid: uid, type: 0, name: kho.tenOf(acc, uid) }) }; }
  /* ---- nhóm và kết bạn, chỉ khi chủ bấm ---- */
  tenWx(uids) { return [...new Set(uids.map(u => this.cau.ten(u)).filter(u => u && u !== this.own && !LA_NHOM.test(u)))].slice(0, 40); }
  nhomCua(conv) { const u = this.phia(conv); if (!LA_NHOM.test(u)) LOI('Đây không phải nhóm'); return this.noi() && u; }
  viecNhom(m, duong, body, loi, key = `mm-nhom-${this.hub}-${Date.now()}`) { return this.q(m, duong, { body, key }).then(op => this.viec(op, loi, 60e3)); }
  async taoNhom(ten, uids) {
    const members = this.tenWx(uids); if (members.length < 2) LOI('Nhóm cần ít nhất 2 người khác'); this.noi(); ten = String(ten || '').trim().slice(0, 100); const r = (await this.viecNhom('POST', '/groups', sach({ name: ten || undefined, members }), 'WeChat chưa tạo được nhóm.')).result || {}, u = r.groupId;
    if (!u) LOI('WeChat không trả về mã nhóm mới, mở WeChat trên điện thoại để kiểm tra.'); const conv = this.phong({ id: u, kind: 'group', displayName: ten }); await this.napTV(conv, true); this.docDS('nhom', u); this.kho.emit('nap'); return { conv, loi: (r.unconfirmedMembers || []).map(x => this.kho.tenOf(this.acc, this.cau.so(x)) || x) };
  }
  async themTV(conv, uids) { const u = this.nhomCua(conv), members = this.tenWx(uids); if (!members.length) LOI('Chưa chọn ai'); const r = (await this.viecNhom('POST', `/groups/${this.d(u)}/members`, { members }, 'WeChat chưa thêm được.')).result || {}; await this.napTV(conv, true); const co = this.kho.q('SELECT 1 FROM tv WHERE conv=? AND uid=?').get(conv, this.cau.so(members[0])); return { loi: (r.unconfirmedMembers || []).map(x => this.kho.tenOf(this.acc, this.cau.so(x)) || x), cho: co ? 0 : 1 }; }
  async xoaTV(conv, uid) { const u = this.nhomCua(conv), members = this.tenWx([uid]); if (!members.length) LOI('Không rõ người này'); await this.viecNhom('DELETE', `/groups/${this.d(u)}/members`, { members }, 'WeChat không cho xoá người này khỏi nhóm.'); await this.napTV(conv, true); return { ok: true }; }
  async phoNhom(conv, uid, on) { const u = this.nhomCua(conv), [x] = this.tenWx([uid]); if (!x) LOI('Không rõ người này'); await this.q(on ? 'PUT' : 'DELETE', `/groups/${this.d(u)}/administrators/${this.d(x)}`, { han: 60e3 }); await this.napTV(conv, true); return { ok: true }; }
  async tenNhom(conv, ten) { const u = this.nhomCua(conv); await this.viecNhom('PATCH', `/groups/${this.d(u)}`, { name: ten }, 'WeChat không cho đổi tên nhóm này.'); this.kho.setConv({ acc: this.acc, zid: this.cau.so(u), type: 1, name: ten }); this.docDS('nhom', u); }
  async roiNhom(conv) { const u = this.nhomCua(conv); await this.viecNhom('POST', `/groups/${this.d(u)}/leave`, undefined, 'WeChat chưa cho rời nhóm.'); const { kho } = this; kho.set(`roi:${conv}`, { ts: Date.now(), ly: 'roi' }); kho.q('UPDATE conv SET an=?,ghim=0 WHERE id=?').run(Date.now(), conv); kho.q('DELETE FROM tv WHERE conv=? AND uid=?').run(conv, this.uid); kho.emit('nap'); return { ok: true }; }
  /** Lời mời kết bạn đang đợi mình, và mình đã gửi từ điện thoại */
  async loiMoi() {
    const { kho, acc, cau } = this; this.noi(); const L = []; for await (const x of this.trang('/contact-requests', 100, 3)) L.push(x);
    const ra = x => { const uid = cau.so(x.peerId), ten = x.displayName && x.displayName !== x.peerId ? x.displayName : kho.tenOf(acc, uid) || 'Chưa rõ tên'; if (!kho.coAnh(acc, 'u', uid)) kho.setAnh(acc, 'u', uid, `wx:${uid}`); return { uid, ten, anh: kho.anh(acc, 'u', uid), chu: String(x.message || '').slice(0, 300), ts: x.updatedAt * 1000 || 0 }; };
    return { nhan: L.filter(x => x.actionable && !x.isContact).map(ra), gui: L.filter(x => x.direction === 'outgoing' && x.state === 'request_sent' && !x.isContact).map(ra) };
  }
  async ketBan(uid, viec) {
    if (!['nhan', 'tuchoi'].includes(viec)) LOI(CHUA); const u = this.cau.ten(uid); this.noi(); if (!u) LOI('Không rõ người này'); let x = null; for await (const r of this.trang('/contact-requests', 100, 5)) if (r.peerId === u && r.actionable) { x = r; break; } if (!x) LOI('Lời mời này không còn nữa.');
    const d = `/contact-requests/${this.d(x.id)}`, body = { expectedVersion: x.version }, kL = `${this.acc}.kb`, L = this.kho.get(kL) || {}, v = String(x.version), lan = L[v] || 0;
    try { await this.viec(viec === 'nhan' ? await this.q('POST', `${d}/accept`, { body, key: `mm-kb-${lan}-${this.hub}-${v}`.slice(0, 120) }) : await this.q('DELETE', d, { body }), viec === 'nhan' ? 'WeChat chưa nhận lời kết bạn được.' : 'Chưa bỏ được lời mời này.', 60e3); } catch (e) { if (['failed', 'cancelled'].includes(e.kq)) this.kho.set(kL, Object.fromEntries([...Object.entries(L).filter(([y]) => y !== v).slice(-19), [v, lan + 1]])); throw e; } // cùng khoá thì PC chỉ nhắc lại kết quả cũ, nên hỏng hẳn rồi mới đổi khoá để lần bấm sau được hỏi thật
    if (viec === 'nhan') { const c = await this.q('GET', `/contacts/${this.d(u)}`).catch(() => null); if (c) { this.ghiNguoi(c); this.kho.ng.luu(this.acc); this.luuBan(); } this.kho.emit('nap'); } return { ok: true };
  }
  /** Bạn bè và nhóm cho trang Danh bạ, lấy từ bản đã đồng bộ nên không hỏi WeChat */
  danhBa() {
    const { kho, acc } = this, ban = new Set([...(this.ban.size ? this.ban : kho.get(`${acc}.ban`) || [])].map(String)), l = kho.q('SELECT id,zid,type,name,CASE WHEN kin THEN 0 ELSE last_ts END last_ts FROM conv WHERE acc=? AND type<2 ORDER BY norm').all(acc), may = kho.get(`${acc}.cloud`);
    return { ban: l.filter(c => !c.type && c.id !== may && ban.has(c.zid)).map(c => ({ uid: c.zid, ten: c.name, anh: kho.anh(acc, 'u', c.zid), conv: c.id, last: c.last_ts || undefined })), nhom: l.filter(c => c.type && !kho.get(`roi:${c.id}`)).map(c => ({ conv: c.id, ten: c.name, anh: kho.anh(acc, 'g', c.zid), n: kho.get(`tv:${c.id}`)?.n || 0, vai: kho.laTruong(c.id, acc) ? 2 : 0, last: c.last_ts })), du: true };
  }
  doiTen(conv, ten) { return this.doiTenNguoi(conv.split(':')[2], ten); }
  /** Đặt tên gợi nhớ (备注) cho một người, đặt luôn trên WeChat. Trống là bỏ tên gợi nhớ. */
  async doiTenNguoi(uid, ten) {
    const { kho, acc } = this, u = this.cau.ten(uid); this.noi(); if (!u) LOI('Không rõ người này'); ten = String(ten || '').trim(); for (let n = 0; ; n++) {
      const c = await this.q('GET', `/contacts/${this.d(u)}`); if (!c.privacyVersion) LOI('WeChat chỉ cho đặt tên gợi nhớ cho người đã kết bạn.'); try { await this.viec(await this.q('PATCH', `/contacts/${this.d(u)}`, { body: { expectedVersion: c.privacyVersion, remark: ten || null }, key: `mm-ten-${this.hub}-${Date.now()}` }), 'WeChat chưa đổi được tên gợi nhớ.'); } catch (e) { if (n < 2 && /conflict|version|stale/.test(e.ma || '')) { await NGU(300); continue; } throw e; }
      const goc = c.nickname || c.alias || u; kho.ng.dat(acc, uid, ten || goc, goc); this.cau.nap(); return;
    }
  }
}
for (const k of ['camXuc', 'xoaMinh', 'bang', 'mauZalo', 'theZalo', 'xoaChung', 'xemPoll', 'taoPoll', 'boPoll', 'themLua', 'dongPoll', 'taoGhiChu', 'dsHen', 'taoHen', 'xoaHen', 'taoNhom', 'themTV', 'xoaTV', 'phoNhom', 'truongNhom', 'tenNhom', 'anhNhom', 'linkNhom', 'choDuyet', 'duyet', 'roiNhom', 'xemLink', 'vaoLink', 'dangTuXoa', 'tuXoa', 'loiMoi', 'timSdt', 'nguoi', 'ketBan', 'quanHe']) NickWx.prototype[k] ??= async () => LOI(CHUA);
