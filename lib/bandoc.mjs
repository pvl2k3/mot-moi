// Bản đọc trên Telegram: tin của các nick Zalo nối thẳng vào app (không qua bot) được chép nguyên chữ, ảnh, tệp sang một nhóm riêng của chính người dùng,
// mỗi cuộc trò chuyện một chủ đề, để mở Telegram trên điện thoại là đọc lại được. Không mã hoá. Nhắn trong nhóm đó không gửi sang Zalo.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { laBao, mot } from './norm.mjs';
import { loiTg } from './tg.mjs';

const MB = 1048576, PHUT = 6e4, TO = 1900 * MB, DAI = 3800, NGU = ms => new Promise(r => setTimeout(r, ms)), MEDIA = new Set(['photo', 'video', 'file', 'voice']);
const vn = ts => { const d = new Date(ts + 252e5), h = x => String(x).padStart(2, '0'); return { gio: `${h(d.getUTCHours())}:${h(d.getUTCMinutes())}`, ngay: `${h(d.getUTCDate())}/${h(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` }; };
const MAT = /^(CHANNEL_(INVALID|PRIVATE)|CHAT_ID_INVALID|PEER_ID_INVALID|INPUT_USER_DEACTIVATED)$/, MAT_CHU_DE = /^(TOPIC_(DELETED|ID_INVALID)|REPLY_MESSAGE_ID_INVALID|MSG_ID_INVALID)$/, HU_ANH = /^(PHOTO_|IMAGE_PROCESS|MEDIA_(INVALID|EMPTY)|FILE_PARTS_INVALID)/;

export class BanDoc {
  /** tele(): nick Telegram đang giữ kho, đang nối. nick(acc): nick Zalo có nối thẳng vào app không */
  constructor({ kho, tep, tele, cua, log = console.log, bao = () => {}, nghi = 1500 }) {
    Object.assign(this, { kho, tep, tele, cua, log, bao, nghi }); this.doi = 0; this.loi = ''; this.lan = new Map(); this.den = new Map();
    kho.db.exec('CREATE TABLE IF NOT EXISTS docc(conv TEXT PRIMARY KEY, topic INT, ten TEXT); CREATE TABLE IF NOT EXISTS docm(r INTEGER PRIMARY KEY, ts INT, tg INT)');
  }
  nhom(acc) { return this.kho.get(`doc.${acc}`); }
  bat(acc) { return (this.kho.get(`doc.tat.${acc}`) ?? this.kho.get('doc.tatsan')) !== true; }
  la(zid) { return this.kho.q("SELECT 1 FROM kv WHERE k LIKE 'doc.%' AND json_valid(v) AND json_type(v)='object' AND json_extract(v,'$.id')=?").get(String(zid)) !== undefined; }
  dat(acc, bat) { this.kho.set(`doc.tat.${acc}`, bat ? (this.kho.get('doc.tatsan') ? false : null) : true); this.loi = ''; this.doi = 0; this.den.delete(acc); this.bao(); if (bat) this.nhip().catch(() => {}); }
  /** Chọn lúc tạo kho, áp cho mọi nick Zalo đang có và nick nối sau này. Vẫn đổi riêng từng nick được bằng dat() */
  datSan(bat) { const { kho } = this; kho.set('doc.tatsan', bat ? null : true); for (const a of kho.accs()) if (a.kind === 'zalo') kho.set(`doc.tat.${a.id}`, bat ? null : true); this.den.clear(); this.bao(); }
  /** Đang có nick nào tắt, để ô chọn lúc tạo kho hiện đúng */
  get coTat() { return this.kho.get('doc.tatsan') === true || this.kho.accs().some(a => a.kind === 'zalo' && !this.bat(a.id)); }
  /** Số liệu cho trang Cài đặt */
  tt(acc) { const g = this.nhom(acc), c = this.nho?.[acc], t0 = Date.now(), a = c?.den > t0 ? c.a : this.kho.q('SELECT count(*) n,count(d.r) x FROM conv c CROSS JOIN msg m ON m.conv=c.id LEFT JOIN docm d ON d.r=m.r AND d.ts=m.ts WHERE c.acc=? AND c.kin=0').get(acc); if (a !== c?.a) (this.nho ??= {})[acc] = { den: Date.now() + Math.max(8000, (Date.now() - t0) * 200), a }; /* đếm lâu thì giữ số lâu */ return { bat: this.bat(acc), n: a.n, xong: a.x, link: g ? `https://t.me/c/${g.id.replace(/^-100/, '')}` : '', loi: this.loi || undefined }; }
  /** Đường mở một cuộc, hoặc đúng một tin, trong Telegram */
  link(conv, r = 0) { const g = this.nhom(conv.split(':')[0]), c = g && this.kho.q('SELECT topic FROM docc WHERE conv=?').get(conv); if (!c?.topic) return ''; const m = r && this.kho.q('SELECT tg FROM docm WHERE r=? AND tg>0').get(r)?.tg; return r && !m ? '' : `https://t.me/c/${g.id.replace(/^-100/, '')}/${c.topic}${m ? `/${m}` : ''}`; }

  async taoNhom(n, acc) {
    const T = n.T, a = this.kho.q('SELECT name,who FROM acc WHERE id=?').get(acc), r = await n.goi(() => n.api.invoke(new T.channels.CreateChannel({ megagroup: true, forum: true, title: `${a.name}${a.who ? `, ${a.who}` : ''}`.slice(0, 120), about: `App Một mối chép tin ${a.name} vào đây để đọc lại. Nhắn ở đây không gửi sang Zalo.` })));
    const g = { id: `-100${r.chats[0].id}`, uid: n.uid, ts: Date.now() }; this.kho.tx(() => { this.xoaDau(acc); this.kho.set(`doc.${acc}`, g); }); this.log(`[đọc] tạo nhóm Telegram cho ${a.name}`); return g;
  }
  xoaDau(acc) { this.kho.q("DELETE FROM docm WHERE r IN (SELECT m.r FROM msg m JOIN conv c ON c.id=m.conv WHERE c.acc=?)").run(acc); this.kho.q('DELETE FROM docc WHERE conv LIKE ?').run(`${acc}:%`); this.kho.set(`doc.${acc}`, null); this.den.delete(acc); }
  /** Chủ đề của một cuộc trò chuyện, chưa có thì tạo; đổi tên theo tên mới */
  async chuDe(n, g, c) {
    const T = n.T, ten = (c.name || 'Chưa rõ tên').slice(0, 120), cu = this.kho.q('SELECT topic,ten FROM docc WHERE conv=?').get(c.id), e = await n.ai(g.id);
    if (cu?.topic) { if (cu.ten !== ten) { this.kho.q('UPDATE docc SET ten=? WHERE conv=?').run(ten, c.id); await n.goi(() => n.api.invoke(new T.messages.EditForumTopic({ peer: e, topicId: cu.topic, title: ten }))).catch(x => this.log(`[đọc] đổi tên chủ đề: ${x.errorMessage || x.message}`)); } return cu.topic; }
    const r = await n.goi(() => n.api.invoke(new T.messages.CreateForumTopic({ peer: e, title: ten, randomId: BigInt(`0x${randomBytes(7).toString('hex')}`) }))), u = r.updates || [], id = u.find(x => x.message?.action?.className === 'MessageActionTopicCreate')?.message.id || u.find(x => x.className === 'UpdateMessageID')?.id;
    if (!id) throw new Error('Telegram không trả số chủ đề'); this.kho.q('INSERT OR REPLACE INTO docc(conv,topic,ten) VALUES(?,?,?)').run(c.id, id, ten); return id;
  }
  dau(m) { return laBao(m) ? 'Thông báo' : m.self ? 'Tôi' : m.who || this.kho.tenOf(m.conv.split(':')[0], m.uid) || 'Không rõ tên'; }
  chu(m) { const x = m.x, t = m.kind === 'text' || m.kind === 'link' ? m.text || mot(m) : mot(m), q = m.reply && this.kho.veTrich(m.conv, m.r, m.reply); return `${q ? `[Trả lời${q.who ? ` ${q.who}` : ''}: ${this.an(this.kho.gocTrich(m.conv, m.r, m.reply)?.r) ? 'tin đã thu hồi' : mot({ kind: q.k, text: q.text }).slice(0, 120)}]\n` : ''}${t}${x.url && !t.includes(x.url) ? `\n${x.url}` : ''}`.trim() || '[Tin trống]'; }
  /** Gộp các tin chữ liền nhau thành một tin Telegram, tên người gửi in đậm, qua ngày thì có dòng ngày */
  gop(l, n) {
    const ra = []; let s = '', E = [], ds = [], ngay = '', ai = '', luc = 0; const T = n.T, xong = () => { if (ds.length) ra.push({ s, E, ds }); s = ''; E = []; ds = []; ngay = ''; ai = ''; }, dam = (t, K) => { E.push(new K({ offset: s.length, length: t.length })); s += t; };
    for (const m of l) {
      const g = vn(m.ts), ten = this.dau(m), chu = this.chu(m); if (s && s.length + chu.length + ten.length + 30 > DAI) xong(); if (s) s += '\n';
      if (g.ngay !== ngay) { if (s) s += '\n'; dam(g.ngay, T.MessageEntityItalic); s += '\n'; ngay = g.ngay; ai = ''; }
      if (ai !== ten || m.ts - luc > 10 * PHUT) { if (s && !s.endsWith(`${g.ngay}\n`)) s += '\n'; dam(ten, T.MessageEntityBold); s += `  ${g.gio}\n`; ai = ten; }
      let c = chu; while (s.length + c.length > 4000) { const k = 4000 - s.length; ra.push({ s: s + c.slice(0, k), E, ds: [] }); c = c.slice(k); s = ''; E = []; } s += c; ds.push(m); luc = m.ts;
    } xong(); return ra;
  }
  ghi(ds, tg) { this.kho.tx(() => { for (const m of ds) this.kho.q('INSERT OR REPLACE INTO docm(r,ts,tg) VALUES(?,?,?)').run(m.r, m.ts, tg); }); }
  /** Gửi một ảnh, video, tệp. Trả false nếu tạm thời chưa lấy được tệp thì lần sau gửi. */
  async guiTep(n, e, topic, m) {
    const g = vn(m.ts), dau = `${this.dau(m)}, ${g.gio} ${g.ngay}`, chu = m.text && m.text !== m.x.name ? `\n${m.text}` : '', ten = m.x.name || ''; let t = null;
    try { t = await this.tep.lay(m.r, 0, TO); } catch (x) { const k = (this.lan.get(m.r) || 0) + 1; this.lan.set(m.r, k); if (k < 5) return false; this.log(`[đọc] không lấy được tệp ${m.r}: ${x.message}`); }
    if (!t?.path || !fs.existsSync(t.path)) return this.guiChu(n, e, topic, { s: `${dau}\n${mot(m)}${ten && !mot(m).includes(ten) ? ` ${ten}` : ''}\nTệp này không còn lấy được từ Zalo.`, E: [new n.T.MessageEntityBold({ offset: 0, length: this.dau(m).length })], ds: [m] });
    const tenTep = ten || t.name || path.basename(t.path), F = await n.tepTen(tenTep, t.path), gui = tai => n.tai((cham, signal) => { const b = () => cham(); signal?.addEventListener('abort', () => { b.isCanceled = true; }, { once: true }); return n.api.sendFile(e, { file: F, progressCallback: b, caption: `${dau}${chu}`.slice(0, 1000), formattingEntities: [new n.T.MessageEntityBold({ offset: 0, length: this.dau(m).length })], topMsgId: topic, silent: true, ...(tai ? { forceDocument: true } : m.kind === 'video' ? { supportsStreaming: true } : {}) }); }, 3 * PHUT);
    let r; try { r = await gui(m.kind === 'file' || m.kind === 'voice' || (m.kind === 'photo' && (t.size > 10 * MB || !/\.(jpe?g|png|webp)$/i.test(tenTep)))); } catch (x) { if (m.kind !== 'photo' || !HU_ANH.test(x.errorMessage || '')) throw x; r = await gui(true); }
    this.lan.delete(m.r); this.ghi([m], r.id); return true;
  }
  async guiChu(n, e, topic, o) { const r = await n.goi(() => n.api.sendMessage(e, { message: o.s, formattingEntities: o.E, linkPreview: false, topMsgId: topic, silent: true })); if (o.ds.length) this.ghi(o.ds, r.id); return true; }
  /** Tin chưa chép, cũ trước. Lần đầu và mỗi giờ thì soát hết các cuộc của nick, còn lại chỉ xem tin vào kho sau lần soát trước: kho có cả triệu tin của nick khác, quét hết mỗi 15 giây là cả app đứng. */
  chuaChep(acc, sau) {
    const cot = 'm.r,m.conv,m.ts,m.uid,m.who,m.self,m.kind,m.text,m.x,m.reply', loc = 'c.kin=0 AND m.del=0 AND NOT EXISTS (SELECT 1 FROM docm d WHERE d.r=m.r AND d.ts=m.ts) ORDER BY +m.ts,m.r LIMIT 1500'; // dấu + để SQLite đừng dò cả bảng theo giờ
    return sau ? this.kho.q(`SELECT ${cot} FROM msg m CROSS JOIN conv c ON c.id=m.conv WHERE m.r>? AND c.acc=? AND ${loc}`).all(sau, acc) : this.kho.q(`SELECT ${cot} FROM conv c CROSS JOIN msg m ON m.conv=c.id WHERE c.acc=? AND ${loc}`).all(acc);
  }
  async chayAcc(n, acc) {
    const { kho } = this, dinh = kho.q('SELECT max(r) r FROM msg').get().r || 0, cu = this.den.get(acc), sau = cu && Date.now() - cu.luc < 36e5 ? cu.r : 0; if (sau === dinh) return 0;
    const L = this.chuaChep(acc, sau).map(m => ({ ...m, x: JSON.parse(m.x || '{}'), reply: m.reply ? JSON.parse(m.reply) : null })).filter(m => !m.x.kin), dang = L.some(m => m.x.tam), xong = () => this.den.set(acc, { r: dinh, luc: sau ? cu.luc : Date.now() }); if (dang) L.splice(0, L.length, ...L.filter(m => !m.x.tam)); if (!L.length) { if (!dang) xong(); return 0; }
    let g = this.nhom(acc), so = 0, sot = dang; if (!g || g.uid !== n.uid) g = await this.taoNhom(n, acc); const M = Map.groupBy(L, m => m.conv), e = await n.ai(g.id);
    for (const [id, ds] of M) {
      const c = kho.conv(id); if (!c) continue; const topic = await this.chuDe(n, g, c); let chu = []; const xa = async () => { for (const o of this.gop(chu, n)) { await this.guiChu(n, e, topic, o); await NGU(this.nghi); } so += chu.length; chu = []; };
      try { for (const m of ds) { if (this.dung) return so; if (!MEDIA.has(m.kind)) { chu.push(m); continue; } await xa(); if (await this.guiTep(n, e, topic, m)) so++; else sot = true; await NGU(this.nghi); } await xa(); }
      catch (x) { if (!MAT_CHU_DE.test(x.errorMessage || '')) throw x; this.log(`[đọc] chủ đề của ${id} đã bị xoá, tạo lại`); kho.q('DELETE FROM docc WHERE conv=?').run(id); sot = true; }
    }
    if (!sot && L.length < 1500) xong(); return so;
  }
  /* ---- tin đã thu hồi, chỉ khi người dùng bật "xoá luôn trong kho" (lib/luu.mjs giữ sổ xoak) ---- */
  an(r) { return !!r && !!this.kho.q('SELECT 1 FROM xoak WHERE r=?').get(r); }
  /** Bỏ bản chép của các tin vừa thu hồi, và chữ của chúng trong khung trả lời của tin khác */
  async boThuHoi(n) {
    const { kho } = this; if (!kho.get('xoakho') || Date.now() < (this.doiXoa || 0)) return;
    for (const m of kho.q('SELECT k.r,m.conv,m.ts,m.text FROM xoak k CROSS JOIN msg m ON m.r=k.r WHERE k.st&1=0 ORDER BY k.r LIMIT 50').all()) {
      if (this.dung || !kho.get('xoakho')) return; const g = this.nhom(m.conv.split(':')[0]);
      if (g && g.uid === n.uid) {
        const S = new Set([m.r]); for (const t of kho.q('SELECT r,reply FROM msg WHERE conv=? AND ts>=? AND reply IS NOT NULL').all(m.conv, m.ts)) if (kho.gocTrich(m.conv, t.r, JSON.parse(t.reply))?.r === m.r) S.add(t.r);
        for (const tg of new Set([...S].map(r => kho.q('SELECT tg FROM docm WHERE r=? AND tg>0').get(r)?.tg).filter(Boolean))) { await this.chepLai(n, g, m, tg).catch(e => { if (!MAT.test(e.errorMessage || '') && !MAT_CHU_DE.test(e.errorMessage || '')) throw e; }); /* nhóm hay chủ đề đã bị xoá thì bản chép cũng không còn */ await NGU(this.nghi); }
      }
      kho.q('UPDATE xoak SET st=st|1 WHERE r=?').run(m.r);
    }
  }
  /** Một tin trong nhóm gộp nhiều tin Zalo: còn tin khác thì viết lại không có tin đã thu hồi, không thì xoá. Quá hạn sửa của Telegram thì gửi lại phần còn lại rồi mới xoá tin cũ. */
  async chepLai(n, g, goc, tg) {
    const { kho } = this, L = kho.q('SELECT m.r,m.conv,m.ts,m.uid,m.who,m.self,m.kind,m.text,m.x,m.reply FROM docm d CROSS JOIN msg m ON m.r=d.r WHERE d.tg=? AND m.conv=? ORDER BY m.ts,m.r').all(tg, goc.conv).map(m => ({ ...m, x: JSON.parse(m.x || '{}'), reply: m.reply ? JSON.parse(m.reply) : null })), bo = L.filter(m => this.an(m.r)), con = L.filter(m => !this.an(m.r)), e = await n.ai(g.id), xoa = [];
    if (!bo.length && con.every(m => MEDIA.has(m.kind))) return; if (bo.some(m => m.r === goc.r)) xoa.push(...await this.khucDau(n, e, tg, goc.text));
    if (!con.length) xoa.push(tg);
    else { const P = this.gop(con, n); try { await n.goi(() => n.api.editMessage(e, { message: tg, text: P.at(-1).s, formattingEntities: P.at(-1).E, linkPreview: false })); } catch (x) { const l = x.errorMessage || x.message; if (/EDIT_TIME_EXPIRED/.test(l)) { const topic = kho.q('SELECT topic FROM docc WHERE conv=?').get(goc.conv)?.topic; if (topic) for (const o of P) { await this.guiChu(n, e, topic, o); await NGU(this.nghi); } xoa.push(tg); } else if (!/MESSAGE_(NOT_MODIFIED|ID_INVALID)/.test(l)) throw x; } }
    if (xoa.length) await n.goi(() => n.api.deleteMessages(e, xoa, { revoke: true })); if (bo.length) kho.tx(() => { for (const m of bo) kho.q('UPDATE docm SET tg=0 WHERE r=?').run(m.r); });
  }
  /** Tin dài bị cắt thì sổ chỉ ghi số của khúc cuối: tìm các khúc trước theo chính chữ của tin */
  async khucDau(n, e, tg, chu) {
    if (chu.length < 3800) return []; const k = Math.ceil(chu.length / 3800) + 1, ids = Array.from({ length: k }, (_, i) => tg - 1 - i).filter(i => i > 0), l = await n.goi(() => n.api.getMessages(e, { ids })); return (l || []).filter(m => m?.message?.length > 3000 && chu.includes(m.message.slice(-300))).map(m => m.id);
  }
  async nhip() {
    const n = this.tele(); if (this.dang || this.dung || !n || Date.now() < this.doi) return; this.dang = true;
    try { await this.boThuHoi(n).catch(e => { if (e.seconds) throw e; this.doiXoa = Date.now() + 36e5; this.log(`[đọc] bỏ bản chép của tin thu hồi: ${e.errorMessage || e.message}`); }); for (const a of this.kho.accs()) if (a.kind === 'zalo' && this.cua(a.id) && this.bat(a.id)) { try { const k = await this.chayAcc(n, a.id); if (k) { this.nho = {}; this.log(`[đọc] chép ${k} tin ${a.name} sang Telegram`); this.bao(); } this.loi = ''; } catch (e) { if (!MAT.test(e.errorMessage || '')) throw e; this.log(`[đọc] nhóm của ${a.name} không còn trên Telegram`); this.xoaDau(a.id); this.kho.set(`doc.tat.${a.id}`, true); this.loi = 'Nhóm đọc lại đã bị xoá trên Telegram nên app thôi chép. Bật lại thì app tạo nhóm mới.'; this.bao(); } } }
    catch (e) { const s = Number(e.seconds) || 0; this.doi = Date.now() + (s ? (s + 5) * 1000 : 2 * PHUT); this.loi = loiTg(e); this.log(`[đọc] ${e.errorMessage || e.message}`); this.bao(); } finally { this.dang = false; }
  }
}
