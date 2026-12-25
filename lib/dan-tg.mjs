// Nhãn dán của một tài khoản Telegram: bộ đã thêm, hay dùng, đang thịnh hành, tìm theo chữ hoặc theo hình, và tải hình về.
// Chỉ đọc. Không thêm hay bỏ bộ nào trong tài khoản, việc đó làm trong Telegram.
import fs from 'node:fs';
import path from 'node:path';
import { soLon } from './tg.mjs';
import { flat } from './norm.mjs';

const TUOI = 10 * 6e4, NANG = 4 * 1048576, HETHAN = /FILE_REFERENCE/;
/** Telegram gắn nhãn dán theo hình cảm xúc, nên chữ tiếng Việt hay gõ thì đổi ra hình tương ứng để có thêm kết quả */
const HINH = [[/\b(xin chao|chao|hello|hi|alo|bye|tam biet)\b/, '👋'], [/\b(cam on|cam mon|thanks?|thank you|tks)\b/, '🙏'], [/\b(ok|oke|okie|dong y|da nhan|nhan duoc|like|dung roi|chuan)\b|(^|\s)(được|tốt)(\s|$)/, '👍'], [/\b(haha|hihi|hehe|cuoi|buon cuoi)\b/, '😂'], [/\bvui\b/, '😄'], [/\b(yeu|thuong|love)\b|(^|\s)nhớ(\s|$)/, '❤'], [/\b(buon|khoc|huhu|hic)\b/, '😢'], [/(^|\s)(giận|tức|bực)(\s|$)/, '😡'], [/(^|\s)(mệt|ngủ|good night|g9)(\s|$)/, '😴'], [/\b(chuc mung|sinh nhat|happy birthday|nam moi)\b/, '🎉'], [/\b(xin loi|sorry)\b/, '😔'], [/\b(wow|bat ngo)\b/, '😮'], [/(^|\s)sợ(\s|$)/, '😱'], [/\b(co len|manh me)\b/, '💪'], [/\b(tuyet|gioi|dinh|hay qua)\b/, '👏'], [/\b(cafe|ca phe|cf)\b/, '☕'], [/\b(noel|giang sinh|christmas)\b/, '🎄'], [/\b(di lam|lam viec)\b|(^|\s)bận(\s|$)/, '👨‍💻'], [/\bcho chut\b|(^|\s)đợi(\s|$)/, '⏳'], [/\b(suy nghi|hmm+)\b/, '🤔']];
export const hinhCua = q => { const g = String(q).normalize('NFC').toLowerCase(), k = flat(q); return HINH.find(([r]) => r.test(g) || r.test(k))?.[1] || ''; };
const LAHINH = /^[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f]+$/u;
/** Nhìn mấy byte đầu là biết loại tệp: a Lottie nén, v video, s ảnh */
export const loaiTep = b => (b[0] === 0x1f && b[1] === 0x8b ? 'a' : b.readUInt32BE(0) === 0x1a45dfa3 ? 'v' : 's');
export const loaiCua = d => (d.mimeType === 'application/x-tgsticker' ? 'a' : d.mimeType === 'video/webm' ? 'v' : 's');

export class DanTele {
  constructor(n, { dir, log }) { Object.assign(this, { n, dir, log }); this.xoaNho(); }
  xoaNho() { this.doc = new Map(); this.bo = new Map(); this.trong = new Map(); this.tim1 = new Map(); this.L = null; this.uid = this.n.uid; }
  get duoc() { return !!this.n.api && this.n.tt.st === 'ok'; }
  /** Đổi sang tài khoản Telegram khác thì mọi mã cũ đều vô dụng */
  san() { if (!this.duoc) throw new Error('Telegram đang mất kết nối'); if (this.uid !== this.n.uid) this.xoaNho(); return this.n.T; }
  hoi(q) { return this.n.lam(() => this.n.api.invoke(q)); }
  /** Nhớ một nhãn dán để gửi và tải hình. lai: cách lấy lại khi mã tệp hết hạn (Telegram đổi mã sau vài giờ). Trả thứ trang cần để vẽ, null nếu tài khoản này không gửi được. */
  nho(d, lai) {
    if (d?.className !== 'Document') return null; const s = (d.attributes || []).find(a => a.className === 'DocumentAttributeSticker'); if (!s || s.mask) return null;
    if ((d.videoThumbs || []).some(t => t.type === 'f') && !this.n.me?.premium) return null; // loại có hiệu ứng tràn màn hình, chỉ tài khoản trả tiền mới gửi được
    const id = String(d.id), l = loaiCua(d); this.doc.delete(id); this.doc.set(id, { d, lai }); while (this.doc.size > 12_000) this.doc.delete(this.doc.keys().next().value); return { id, e: s.alt || '', d: l === 's' ? undefined : 1 };
  }
  ds1(l, lai) { const co = new Set(); return (l || []).map(d => this.nho(d, lai)).filter(x => x && !co.has(x.id) && co.add(x.id)); }
  bo2(s) { if (!s || s.masks || s.emojis || s.archived) return null; const id = String(s.id); this.bo.set(id, { ...this.bo.get(id), s }); return { id, ten: String(s.title || ''), n: Number(s.count) || 0 }; }
  /** Mọi thứ trong bảng: hay dùng (yêu thích đứng trước), bộ đã thêm, bộ đang thịnh hành */
  async tatCa() {
    const T = this.san().messages; if (this.L && Date.now() - this.L.luc < TUOI) return this.L.v; const hash = await soLon('0'), g = (q, ten) => this.hoi(q).catch(e => { this.log(`[${this.n.acc}] nhãn dán, ${ten}: ${e.message}`); return { loi: e }; });
    const [A, G, Y, H] = await Promise.all([g(new T.GetAllStickers({ hash }), 'bộ đã thêm'), g(new T.GetRecentStickers({ hash }), 'gần đây'), g(new T.GetFavedStickers({ hash }), 'yêu thích'), g(new T.GetFeaturedStickers({ hash }), 'thịnh hành')]); if (A.loi && G.loi && H.loi) throw A.loi;
    const bo = (A.sets || []).map(s => this.bo2(s)).filter(Boolean), co = new Set(bo.map(b => b.id)), hot = (H.sets || []).map(c => { const b = this.bo2(c.set); if (b) this.bo.get(b.id).bia ??= c.cover || c.covers?.[0] || c.documents?.[0]; return b; }).filter(b => b && !co.has(b.id)), lai = () => { this.L = null; return this.tatCa(); };
    const gan = this.ds1([...(Y.stickers || []), ...(G.stickers || [])], lai).slice(0, 60), v = { gan, bo, hot }; this.L = { luc: Date.now(), v }; return v;
  }
  /** Các nhãn dán của một bộ */
  async trongBo(id) {
    const T = this.san(); let x = this.bo.get(id); if (!x) { this.L = null; await this.tatCa(); x = this.bo.get(id); } if (!x) throw new Error('Không thấy bộ nhãn dán này nữa'); const k = this.trong.get(id); if (k && Date.now() - k.luc < TUOI * 6) return k.ds;
    const r = await this.hoi(new T.messages.GetStickerSet({ stickerset: new T.InputStickerSetID({ id: x.s.id, accessHash: x.s.accessHash }), hash: 0 })), lai = () => { this.trong.delete(id); return this.trongBo(id); }, ds = this.ds1(r.documents, lai); this.trong.set(id, { luc: Date.now(), ds }); return ds;
  }
  /** Tìm theo chữ (Telegram tự hiểu tiếng Việt) và theo hình cảm xúc */
  async tim(q, n = 60) {
    const T = this.san().messages; q = String(q).trim().slice(0, 60); const k = `${n > 20 ? 1 : 0}${q.toLowerCase()}`, cu = this.tim1.get(k); if (cu && Date.now() - cu.luc < TUOI * 3) return cu.ds; if (!q) return [];
    const hash = await soLon('0'), hinh = LAHINH.test(q) ? q.replace(/\ufe0f/g, '') : '', em = hinh || hinhCua(q), lai = () => { this.tim1.delete(k); return this.tim(q, n); }; let loi; const g = r => this.hoi(r).then(x => x.stickers || [], e => { loi = e; return []; });
    const [a, b] = await Promise.all([hinh ? [] : g(new T.SearchStickers({ q, emoticon: '', langCode: ['vi', 'en'], offset: 0, limit: n, hash })), em ? g(new T.GetStickers({ emoticon: em, hash })) : []]), ds = this.ds1([...a, ...b], lai).slice(0, n); if (!ds.length && loi) throw loi;
    this.tim1.set(k, { luc: Date.now(), ds }); while (this.tim1.size > 300) this.tim1.delete(this.tim1.keys().next().value); return ds;
  }
  /** Tệp gốc của một nhãn dán trong tin. Lần sau gặp lại cùng nhãn dán thì đã có sẵn hình. */
  async cuaTin(m) { this.san(); const g = this.n.goc(m.r), lay = async () => { const [t] = await this.n.goi(async () => this.n.api.getMessages(await this.n.ai(g.c1.zid), { ids: [g.msgId] })); return t?.media?.document; }, d = await lay(); if (d?.className !== 'Document') return ''; const id = String(d.id); this.doc.set(id, { d, lai: async () => { const d = await lay(); if (d) this.doc.set(id, { ...this.doc.get(id), d }); } }); return id; }
  /** Cả bộ chứa một nhãn dán đã biết. Nhãn dán lẻ, không thuộc bộ nào thì trả null. */
  async boCua(id) {
    const T = this.san(), s = this.doc.get(id)?.d.attributes?.find(a => a.className === 'DocumentAttributeSticker')?.stickerset; if (!s || s.className === 'InputStickerSetEmpty') return null; const r = await this.hoi(new T.messages.GetStickerSet({ stickerset: s, hash: 0 })); if (!r?.set || r.set.masks || r.set.emojis) return null;
    const so = String(r.set.id); this.bo.set(so, { ...this.bo.get(so), s: r.set }); return { so, ten: String(r.set.title || ''), ds: await this.trongBo(so) };
  }
  /** Làm một việc cần mã tệp còn hạn: hết hạn thì hỏi lại Telegram rồi làm lại một lần */
  async voi(id, f) { this.san(); const x = this.doc.get(id); if (!x) return null; try { return await f(x.d); } catch (e) { if (!HETHAN.test(`${e.errorMessage || ''} ${e.message}`) || !x.lai) throw e; await x.lai(); return f((this.doc.get(id) || x).d); } }
  async tai(d, thumb) {
    if (!thumb && Number(d.size) > NANG) throw new Error('nhãn dán lớn bất thường'); const p = path.join(this.dir, `t${d.id}${thumb ? 'n' : 'g'}`); if (fs.existsSync(p)) return p; fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); let tam = '', k = 0; const lan = Date.now();
    try { await this.n.tai((cham, signal) => { if (tam) fs.rmSync(tam, { force: true }); tam = `${p}.${lan}-${++k}.part`; return this.n.api.downloadMedia(d, { outputFile: tam, signal, ...(thumb ? { thumb } : {}), progressCallback: () => cham() }); }); if (!fs.statSync(tam).size) throw new Error('tải thiếu'); fs.chmodSync(tam, 0o600); fs.renameSync(tam, p); return p; } catch (e) { fs.rmSync(tam, { force: true }); throw e; }
  }
  tep(id) { return this.voi(id, d => this.tai(d)); }
  /** Hình nhỏ đứng yên Telegram làm sẵn, không có thì trả null */
  nhoXiu(id) { return this.voi(id, d => { const t = (d.thumbs || []).filter(t => /^PhotoSize(Progressive)?$/.test(t.className) && t.w >= 90).sort((a, b) => a.w - b.w)[0]; return t ? this.tai(d, t) : null; }); }
  async bia(id) { this.san(); if (!this.bo.has(id)) await this.tatCa(); const x = this.bo.get(id); if (!x) return ''; if (x.bia && this.nho(x.bia, () => { this.L = null; return this.tatCa(); })) return String(x.bia.id); return (await this.trongBo(id))[0]?.id || ''; }
}
