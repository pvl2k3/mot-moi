// Đọc lại nhóm đồng bộ Zalo trên Telegram bằng phiên có sẵn của bot.
// Giới hạn cứng: chỉ gọi getMessages và downloadMedia trên đúng MỘT nhóm. Không gửi, không xoá, không liệt kê chat khác.
import fs from 'node:fs';
import path from 'node:path';
import { chongTreo, conChay } from './noi-tg.mjs';

const NGU = ms => new Promise(r => setTimeout(r, ms));
export const docEnv = f => { const o = {}; try { for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const m = /^(TG_API_ID|TG_API_HASH|TG_SESSION|TG_GROUP_ID)=(.*)$/.exec(l.trim()); if (m) o[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, '$2'); /* chỉ lấy mã số của bot, không giữ khoá */ const b = /^TG_TOKEN=["']?(\d+):/.exec(l.trim()); if (b) o.TG_BOT_ID = b[1]; } } catch { /* không có */ } return o; };

/** Tách tin Telegram do bot đăng: dòng đầu in đậm là tên người gửi trên Zalo */
const MB = 1048576, BU = /^🕘 (\d\d):(\d\d) (\d\d)\/(\d\d) · (?:Zalo (\d+)|([^\n]+?)):?(?:\n([\s\S]*))?$/u, QUA = /^📎 (.+) \(([\d.]+) ([KMG]?B)\)\n⚠️/u;
/** Tin bot bù lại sau khi mất kết nối: giờ gửi thật và người gửi nằm ở dòng đầu "🕘 08:00 01/05 · Zalo 100…:" */
export function tachBu(s, dangLuc) {
  const m = BU.exec(s || ''); if (!m) return null;
  const nam = new Date(dangLuc + 252e5).getUTCFullYear(), luc = y => Date.UTC(y, m[4] - 1, +m[3], +m[1], +m[2]) - 252e5; let ts = luc(nam); if (ts > dangLuc + 6e4) ts = luc(nam - 1);
  let text = (m[7] || '').trim(), kind = null, x = null; const q = QUA.exec(text);
  if (q) { kind = 'file'; x = { name: q[1], size: Math.round(q[2] * ({ KB: 1024, MB, GB: 1024 * MB }[q[3]] || 1)) }; text = ''; } else if (/^🎟️ \[Sticker\]$/u.test(text)) { kind = 'sticker'; x = {}; text = ''; }
  return { ts, uid: m[5] || '', who: m[6] || '', text, kind, x };
}

/** minh: tin do chính chủ gõ, không có dòng tên người gửi ở đầu */
export function tachTin(x, minh = false) {
  if (x.className !== 'Message') return { bo: 'dichvu' };
  const s = x.message || '', b = (x.entities || []).find(e => e.className === 'MessageEntityBold');
  if (!minh && b && b.offset > 0 && b.offset <= 4 && b.offset + b.length >= s.length && x.replyTo) return { bo: 'camxuc' };
  const head = !minh && b && b.offset === 0 && (b.length >= s.length || s[b.length] === '\n') && !s.slice(0, b.length).includes('\n');
  const who = head ? s.slice(0, b.length).replace(/:$/, '').trim() : '', text = head ? s.slice(b.length + 1) : s;
  const d = x.media?.document, at = d?.attributes || [], fn = at.find(a => a.fileName)?.fileName || '', mime = d?.mimeType || '', md = x.media?.className;
  let kind = 'text', xx = {};
  if (md === 'MessageMediaPhoto') kind = 'photo';
  else if (md === 'MessageMediaDocument') {
    const size = Number(d?.size) || undefined, vid = at.find(a => a.className === 'DocumentAttributeVideo'), au = at.find(a => a.className === 'DocumentAttributeAudio');
    kind = at.some(a => a.className === 'DocumentAttributeSticker') || mime === 'image/webp' || mime === 'application/x-tgsticker' ? 'sticker' : vid || mime.startsWith('video/') ? 'video' : au?.voice || mime.startsWith('audio/ogg') ? 'voice' : mime.startsWith('image/') && !fn ? 'photo' : 'file';
    xx = kind === 'file' ? { name: fn || 'Tệp', size } : kind === 'sticker' ? {} : { size, dur: Math.round((vid?.duration || au?.duration || 0) * 1000) || undefined, gif: at.some(a => a.className === 'DocumentAttributeAnimated') ? 1 : undefined };
  } else if (md === 'MessageMediaGeo') { kind = 'loc'; xx = { url: `https://www.google.com/maps?q=${x.media.geo?.lat},${x.media.geo?.long}` }; }
  if (kind === 'text' && !text.trim()) return { bo: 'trong' };
  if (kind === 'text' && !head && !minh && /^(🗑|⚠️|➕|➖|✅|❌|🔄|ℹ️|🔔|📌|👋|🚪)/u.test(s)) return { bo: 'baocua bot' };
  return { who, text: text.trim(), kind, x: Object.fromEntries(Object.entries(xx).filter(([, v]) => v !== undefined)) };
}

export class Tele {
  constructor({ kho, env, acc = 'z1', log = console.log, tao = null }) { Object.assign(this, { kho, env, acc, log, tao }); this.nhom = Number(env.TG_GROUP_ID); this.dem = 0; this.cho = []; }
  get co() { return !!(this.env.TG_API_ID && this.env.TG_API_HASH && this.env.TG_SESSION && this.nhom); }
  giu() { clearTimeout(this.nghi); this.nghi = setTimeout(() => this.dong(), 180_000); this.nghi.unref?.(); }
  async may() {
    this.giu();
    return this.kn ??= (async () => {
      let c;
      if (this.tao) c = await this.tao();
      else {
        const { TelegramClient, sessions } = await import('teleproto');
        c = new TelegramClient(new sessions.StringSession(this.env.TG_SESSION), Number(this.env.TG_API_ID), this.env.TG_API_HASH, { connectionRetries: 3, requestRetries: 2, autoReconnect: true });
        chongTreo(c); try { c.setLogLevel('error'); } catch { /* bản khác */ }
      }
      await c.connect(); if (!(await c.isUserAuthorized())) throw new Error('Phiên Telegram của bot đã hết hạn');
      return c;
    })().catch(e => { this.kn = null; throw e; });
  }
  async dong() { const k = this.kn; this.kn = null; clearTimeout(this.nghi); try { await (await k)?.disconnect(); } catch { /* đã đứt */ } }
  /** Gọi có nghỉ khi Telegram bảo chậm lại */
  async goi(f) {
    for (let i = 0; ; i++) {
      try { return await f(await this.may()); } catch (e) {
        const s = Number(e?.seconds) || Number(/(\d+) seconds/.exec(e?.message || '')?.[1]) || 0;
        if (i >= 4) throw e;
        if (s) { this.log(`[tele] Telegram bảo chờ ${s} giây`); await NGU((s + 1) * 1000); } else { await this.dong(); await NGU(2000 * (i + 1)); }
      }
    }
  }

  /** Bot chỉ ghi số tin Telegram cho ảnh đầu của album. Các ảnh còn lại đã có trong kho thì gắn số vào, để không bị nhân đôi. */
  ghepAlbum(a) {
    const { kho } = this, co = a.map(x => kho.q('SELECT r,conv,uid,self,ts FROM msg WHERE tg=?').get(x.id)), dau = co.find(Boolean), thieu = a.filter((x, i) => !co[i]); if (!dau || !thieu.length) return;
    const k = kho.q("SELECT r,ts FROM msg WHERE conv=? AND uid=? AND self=? AND kind IN ('photo','video') AND tg IS NULL AND ts BETWEEN ? AND ? ORDER BY ts,r").all(dau.conv, dau.uid, dau.self, dau.ts - 6e4, dau.ts + 6e4), sau = m => m.ts > dau.ts || (m.ts === dau.ts && m.r > dau.r);
    const chon = [...k.filter(sau), ...k.filter(m => !sau(m)).reverse()].slice(0, thieu.length); chon.forEach((m, i) => kho.q('UPDATE msg SET tg=? WHERE r=?').run(thieu[i].id, m.r));
  }

  /** Từ ngày bot có kho riêng, tin nào cũng nằm sẵn trong kho. Tin Telegram không có mã trong kho là tin gõ từ Telegram, hoặc bot đăng lại lần hai sau khi khởi động. */
  daCo(conv, t, self, ts) {
    const { kho } = this, khop = m => { const x = JSON.parse(m.x); return t.kind === 'file' ? x.name === t.x.name : t.kind === 'photo' || t.kind === 'video' ? !t.text || m.text === t.text : m.text === t.text; };
    const l = kho.q('SELECT r,tg,ts,text,x FROM msg WHERE conv=? AND kind=? AND self=? AND ts BETWEEN ? AND ? ORDER BY abs(ts-?)').all(conv, t.kind, self ? 1 : 0, ts - 864e5, ts + 18e4, ts), gan = ['photo', 'video', 'sticker'].includes(t.kind) ? 9e5 : 864e5;
    const moi = l.find(m => !m.tg && ts - m.ts < gan && khop(m)); if (moi) return moi;
    return ['photo', 'video', 'sticker'].includes(t.kind) ? null : l.find(m => m.tg && khop(m)) || null;
  }

  /** Đi hết lịch sử nhóm từ mới về cũ. Dừng giữa chừng thì lần sau đi tiếp. */
  async nhap({ bao = () => {}, nghi = 700, toi = 1 } = {}) {
    const { kho, acc } = this, S = kho.get('tele.nhap') || { off: 0, xong: false, tong: 0, dem: {} };
    if (S.xong || this.dangNhap) return S; this.dangNhap = true;
    const topic = new Map(kho.db.prepare('SELECT id,zid,type,topic FROM conv WHERE acc=? AND topic IS NOT NULL').all(acc).map(c => [c.topic, c])), day = kho.get('bot.day') || Infinity, tuMinh = String(kho.get('bot.self') || ''), minh = this.minh ?? kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who ?? '';
    const coTg = kho.q('SELECT r FROM msg WHERE tg=?'), trung = kho.q('SELECT r FROM msg WHERE conv=? AND ts BETWEEN ? AND ? AND kind=? AND text=? AND tg IS NULL LIMIT 1');
    const cong = k => { S.dem[k] = (S.dem[k] || 0) + 1; };
    try {
      while (!this.dung) {
        const ls = await this.goi(c => c.getMessages(this.nhom, { limit: 100, ...(S.off ? { offsetId: S.off } : {}) }));
        if (!ls?.length) { S.xong = true; break; }
        if (!S.tong) S.tong = Number(ls.total) || 0; if (!S.off) kho.set('tele.moi', Math.max(...ls.map(x => x.id)));
        // Album bị cắt ở cuối trang thì để dành cho trang sau, để luôn xử lý trọn một album
        const G = x => (x.groupedId ? String(x.groupedId) : ''), cuoi = G(ls.at(-1)), cat = cuoi ? ls.findIndex(x => G(x) === cuoi) : 0, L = cat > 0 ? ls.slice(0, cat) : [...ls];
        kho.tx(() => {
          const album = new Map(); for (const x of L) if (G(x)) (album.get(G(x)) || album.set(G(x), []).get(G(x))).unshift(x);
          const ten = new Map(); for (const [g, a] of album) { this.ghepAlbum(a); for (const x of a) { const w = x.message && tachTin(x).who; if (w) ten.set(g, w); } }
          for (const x of L) {
            S.off = x.id;
            if (coTg.get(x.id)) { cong('da co'); continue; }
            const t = tachTin(x); if (t.bo) { cong(t.bo); continue; }
            const bu = t.who ? null : tachBu(t.text, x.date * 1000); if (bu) { t.text = bu.text; if (bu.kind) { t.kind = bu.kind; t.x = bu.x; } }
            const top = x.replyTo?.replyToTopId ?? x.replyTo?.replyToMsgId, c = topic.get(Number(top)); if (!c) { cong('ngoai hoi thoai'); continue; }
            const tuGo = !!x.out && !t.who; if (tuGo && t.text.startsWith('/')) { cong('lenh bot'); continue; }
            const who = t.who || (bu ? bu.who || kho.tenOf(acc, bu.uid) : ten.get(G(x))) || '', self = tuGo || (!!minh && who === minh) || (!!bu?.uid && bu.uid === tuMinh), ts = bu ? bu.ts : x.date * 1000;
            const cu = ts > day ? this.daCo(c.id, t, self, ts) : t.text && trung.get(c.id, ts - 18e4, ts + 18e4, t.kind, t.text);
            if (cu) { if (!cu.tg) kho.q('UPDATE msg SET tg=? WHERE r=?').run(x.id, cu.r); cong(cu.tg ? 'dang lai' : 'da co'); continue; }
            kho.add({ id: `${acc}:tg${x.id}`, conv: c.id, ts, uid: bu?.uid || (self ? '' : c.type === 0 ? c.zid : who && kho.ng.theoTen(c.id, who)) || '', self, who: self ? '' : who || (c.type === 0 ? kho.tenOf(acc, c.zid) : ''), kind: t.kind, text: t.text, x: t.x, tg: x.id }); cong('them');
          }
          kho.set('tele.nhap', S);
        });
        bao(S); if (S.off <= toi) { S.xong = true; break; }
        await NGU(nghi);
      }
      if (S.xong) S.ts = Date.now();
      kho.set('tele.nhap', S); kho.tinhLai(acc);
    } finally { this.dangNhap = false; }
    return S;
  }

  /** Ảnh, tệp chủ gửi từ Telegram: bot chỉ ghi lại phần chữ, ảnh thì chỉ còn trong nhóm đồng bộ. Đọc tiếp từ tin cuối đã đọc.
      trongKho(id): tin này do bot đăng và đã có trong kho của bot. Trả { them, sua }. */
  async moi({ trongKho = () => false } = {}) {
    const { kho, acc } = this, ra = { them: 0, sua: 0 }; if (this.dangMoi || this.dung) return ra; this.dangMoi = true;
    try {
      const tu = kho.get('tele.moi') || kho.q('SELECT max(tg) t FROM msg WHERE id>=? AND id<?').get(`${acc}:tg`, `${acc}:th`).t || kho.q('SELECT max(tg) t FROM msg WHERE conv>=? AND conv<?').get(`${acc}:`, `${acc};`).t; if (!tu) return ra;
      const L = []; for (let off = 0; L.length < 20_000 && !this.dung;) { const ls = await this.goi(c => c.getMessages(this.nhom, { limit: 100, minId: tu, ...(off ? { offsetId: off } : {}) })), l = (ls || []).filter(x => x.id > tu && (!off || x.id < off)); if (!l.length) break; L.push(...l); off = Math.min(...l.map(x => x.id)); if (off <= tu + 1) break; await NGU(300); }
      if (!L.length) return ra; L.sort((a, b) => a.id - b.id);
      const topic = new Map(kho.db.prepare('SELECT id,zid,type,topic FROM conv WHERE acc=? AND topic IS NOT NULL').all(acc).map(c => [c.topic, c])), coTg = kho.q('SELECT r FROM msg WHERE tg=?'), chu = kho.q('SELECT r FROM msg WHERE conv=? AND self=1 AND tg IS NULL AND text=? AND ts BETWEEN ? AND ? AND id>=? AND id<? ORDER BY abs(ts-?) LIMIT 1');
      const doi = new Map(), bao = [], tin = [];
      kho.tx(() => {
        for (const x of L) {
          const c = topic.get(Number(x.replyTo?.replyToTopId ?? x.replyTo?.replyToMsgId)), ts = x.date * 1000; if (!c || x.className !== 'Message') continue;
          if (!x.out) { // bot báo không gửi được sang Zalo: ghi vào tin gần nhất chủ gửi từ Telegram ngay trước đó
            if (!(x.message || '').startsWith('⚠️ Gửi thất bại')) continue;
            const m = kho.q("SELECT r,x FROM msg WHERE conv=? AND self=1 AND tg<? AND ts>? AND (id>=? AND id<? OR id>=? AND id<?) ORDER BY tg DESC LIMIT 1").get(c.id, x.id, ts - 6e5, `${acc}:tg`, `${acc}:th`, `${acc}:out`, `${acc}:ouu`); if (m) { kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify({ ...JSON.parse(m.x), hong: 1 }), m.r); bao.push([c.id, m.r]); ra.sua++; } continue;
          }
          if (coTg.get(x.id) || trongKho(x.id)) continue; const t = tachTin(x, true); if (t.bo || t.text.startsWith('/')) continue;
          const cu = t.text && chu.get(c.id, t.text, ts - 12e4, ts + 12e4, `${acc}:out`, `${acc}:ouu`, ts);
          if (t.kind === 'text') { if (cu) kho.q('UPDATE msg SET tg=? WHERE r=?').run(x.id, cu.r); continue; }
          const m = { id: `${acc}:tg${x.id}`, conv: c.id, ts, self: true, kind: t.kind, text: t.text, x: t.x, tg: x.id };
          if (cu) { kho.thay(cu.r, m); kho.q('UPDATE msg SET tg=? WHERE r=?').run(x.id, cu.r); bao.push([c.id, cu.r]); ra.sua++; } else { const r = kho.add(m); if (r) { ra.them++; if (Date.now() - ts < 6e5) tin.push([c.id, r]); } } doi.set(c.id, ts);
        }
        for (const [id, ts] of doi) { kho.tinhLai1(id); kho.q('UPDATE conv SET unread=0 WHERE id=? AND last_ts<=?').run(id, ts); kho.q('UPDATE conv SET goi=0 WHERE id=? AND goi>0 AND goi<=?').run(id, ts); } kho.set('tele.moi', L.at(-1).id);
      });
      for (const [conv, r] of tin) kho.emit('tin', { conv, r }); for (const [conv, r] of bao) kho.emit('sua', { conv, r }); return ra;
    } finally { this.dangMoi = false; }
  }

  /** Tải ảnh/tệp của một tin về máy chủ. Tối đa 3 cái cùng lúc. */
  async taiVe(tg, dich, max, tien = () => {}) {
    if (this.dem >= 3) await new Promise(r => this.cho.push(r)); this.dem++;
    try {
      const m = (await this.goi(c => c.getMessages(this.nhom, { ids: [Number(tg)] })))?.[0]; if (!m?.media) return null;
      const md = m.media.className; if (md !== 'MessageMediaPhoto' && md !== 'MessageMediaDocument') return null;
      const d = m.media.document, size = Number(d?.size) || 0; if (size > max) return { lon: true, size };
      const name = d?.attributes?.find(a => a.fileName)?.fileName || '', mime = md === 'MessageMediaPhoto' ? 'image/jpeg' : d?.mimeType || '', lan = Date.now(); let tmp = '', k = 0; // mỗi lần làm lại dùng một tên khác, lỡ lần trước còn ghi dở cũng không lẫn vào
      const b = await this.goi(c => conChay((cham, signal) => { if (tmp) fs.rmSync(tmp, { force: true }); tmp = `${dich}.${lan}-${++k}.part`; return c.downloadMedia(m, { outputFile: tmp, signal, progressCallback: n => { cham(); this.giu(); tien(Number(n), size); } }); }, 100_000));
      if (Buffer.isBuffer(b)) fs.writeFileSync(tmp, b);
      const n = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0; if (!n) { fs.rmSync(tmp, { force: true }); return null; } if (size && n !== size) { fs.rmSync(tmp, { force: true }); throw new Error('tải thiếu'); }
      const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8) || { 'image/jpeg': '.jpg', 'video/mp4': '.mp4', 'audio/ogg': '.ogg', 'application/pdf': '.pdf' }[mime] || '', p = dich + ext;
      fs.renameSync(tmp, p); fs.chmodSync(p, 0o600); return { path: p, name, mime, size: fs.statSync(p).size };
    } finally { this.dem--; this.cho.shift()?.(); }
  }
}
