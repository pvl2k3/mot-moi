// Nối một hộp mail qua IMAP. Google: mật khẩu ứng dụng. Microsoft 365: đăng nhập bằng mã thiết bị (OAuth).
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import tls from 'node:tls';
import dnsP from 'node:dns/promises';
import { mimeOf } from './bot.mjs';
import { docThu } from './tho-thu.mjs';

/** Nghỉ giữa các lần tự thử lại khi máy chủ mail từ chối đăng nhập. Hết các lần này thì dừng hẳn, vì mật khẩu sai thật mà gõ hoài là bị khoá hộp thư. */
const NGHI_TC = [60_000, 300_000, 1200_000];
const NGU = ms => new Promise(r => setTimeout(r, ms)), MB = 1048576;
/** Thư nặng nhất lấy trọn vẹn, tính cả tệp đính kèm. Gmail và Outlook thường chặn ở mức 20 tới 35 MB. */
const TOI_DA = 100 * MB;
/** Lấy lại bản gốc cho thư cũ: mỗi thư chỉ cần phần đầu (chữ nằm trước tệp đính kèm), mỗi ngày không quá 1 GB vì Gmail chỉ cho tải 2,5 GB một ngày qua đường này */
const BU_THU = 3 * MB, BU_NGAY = 1024 * MB;
/** Mở một mục của hộp thư, đang mở sẵn mục đó rồi thì thôi */
const moMuc = async (x, f) => (x.mailbox?.path === f ? x.mailbox : x.mailboxOpen(f, { readOnly: true }));
export const HANG = {
  google: { host: 'imap.gmail.com', port: 993, smtp: 'smtp.gmail.com', sport: 465 },
  microsoft: { host: 'outlook.office365.com', port: 993, smtp: 'smtp.office365.com', sport: 587 },
};
const SCOPE = 'https://outlook.office.com/IMAP.AccessAsUser.All https://outlook.office.com/SMTP.Send offline_access';
export const goc = s => String(s || '').replace(/^\s*((re|fw|fwd|tr|trả lời|chuyển tiếp)\s*(\[\d+\])?\s*:\s*)+/i, '').trim();
/** Bỏ phần trích lại thư cũ ở cuối, để danh sách và trợ lý không đọc lặp */
export const catTrich = s => { const i = String(s).search(/\n\s*(-{2,}\s*(Original Message|Forwarded message|Thư gốc)|On .{5,200} wrote:|Vào .{5,200} đã viết:|(From|Từ): .{3,200}\n(Sent|Date|Đã gửi|Ngày): )/i); return i > 20 ? s.slice(0, i).trimEnd() : s; };

/** Gõ thử một cổng mail, không gửi gì vào. khop: chứng chỉ đúng tên. ten: các tên khác ghi trong chứng chỉ, mail thuê chung máy chủ hay vậy. */
const goThu = (host, port) => new Promise(ok => {
  const kin = port !== 587, s = kin ? tls.connect({ host, port, servername: host, rejectUnauthorized: false, timeout: 4000 }) : net.connect({ host, port, timeout: 4000 }), xong = v => { s.destroy(); ok(v); };
  s.once(kin ? 'secureConnect' : 'connect', () => xong({ khop: !kin || s.authorized, ten: kin ? String(s.getPeerCertificate()?.subjectaltname || '').split(', ').filter(x => x.startsWith('DNS:')).map(x => x.slice(4).toLowerCase()) : [] })); s.on('error', () => xong(null)); s.once('timeout', () => xong(null));
});
/** Từ tên miền của địa chỉ mail, hỏi DNS xem thư chạy ở hãng nào, hoặc máy chủ IMAP, SMTP tên gì. Không gửi mật khẩu đi đâu. */
export async function doMay(user, { dns = dnsP, go = goThu } = {}) {
  const d = /^[^\s@]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/i.exec(String(user || '').trim())?.[1].toLowerCase(); if (!d) throw new Error('Địa chỉ mail chưa đúng'); const hoi = p => p.catch(() => []), sach = l => [...new Set(l.filter(x => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x)))];
  const [mx, si, ss, au] = await Promise.all([hoi(dns.resolveMx(d)), hoi(dns.resolveSrv(`_imaps._tcp.${d}`)), hoi(dns.resolveSrv(`_submissions._tcp.${d}`)), hoi(dns.resolveCname(`autodiscover.${d}`))]), M = mx.sort((a, b) => a.priority - b.priority).map(x => x.exchange.toLowerCase());
  if (M.some(h => /(^|\.)(google|googlemail)\.com$/.test(h))) return { hang: 'google' }; if (M.some(h => /\.(outlook\.com|mx\.microsoft)$/.test(h)) || au.some(h => /\.outlook\.com$/i.test(h))) return { hang: 'microsoft' };
  // Chỉ nhận tên khớp chứng chỉ, vì lúc nối thật app cũng từ chối máy chủ có chứng chỉ sai tên
  const tim = async (ten, cong) => { const k = await Promise.all(ten.map(h => go(h, cong))), i = k.findIndex(x => x?.khop); if (i >= 0) return ten[i]; const T = sach(k.flatMap(x => x?.ten || [])).filter(h => !ten.includes(h)).slice(0, 8), l = await Promise.all(T.map(h => go(h, cong))); return T[l.findIndex(x => x?.khop)]; };
  const srv = (l, p) => l.filter(x => x.port === p).map(x => x.name.toLowerCase()), host = await tim(sach([...srv(si, 993), `imap.${d}`, `mail.${d}`, ...M, d]), 993); if (!host) return {};
  for (const sport of [465, 587]) { const smtp = await tim(sach([...srv(ss, sport), host, `smtp.${d}`, `mail.${d}`, ...M]), sport); if (smtp) return { host, smtp, sport }; } return { host };
}

export class HopMail {
  constructor({ kho, khoa, acc, tep, log = console.log, bao = () => {}, fetchFn = fetch, tao = null, taoGui = null, choCat, soThu = () => null, goc = null, nghiBu = 250 }) { Object.assign(this, { kho, khoa, acc, tep, log, bao, fetchFn, tao, taoGui, choCat, soThu, goc, nghiBu }); this.hangP = []; this.tt = { st: 'chua' }; }
  get thu() { return this.soThu(); }
  dat(tt) { this.tt = { ...tt, luc: Date.now() }; this.bao(); }
  get cfg() { const r = this.kho.q('SELECT cfg FROM acc WHERE id=?').get(this.acc); try { return this.khoa.mo(r?.cfg); } catch { return null; } }
  luu(o) { this.kho.q('UPDATE acc SET cfg=?, src=?, who=? WHERE id=?').run(o ? this.khoa.goi(o) : '', o ? 'imap' : '', o?.user || '', this.acc); }

  async noi({ hang, user, pass, host, port, smtp, sport, thang = 12 }) {
    const h = HANG[hang] || {}, c = { hang, user: String(user || '').trim(), pass: hang === 'google' ? String(pass || '').replace(/\s+/g, '') : String(pass || ''), host: h.host || String(host || '').trim(), port: h.port || Number(port) || 993, smtp: h.smtp || String(smtp || '').trim(), sport: h.sport || Number(sport) || 465, thang: Math.min(120, Math.max(1, Number(thang) || 12)) };
    if (!c.user || !c.pass || !c.host) throw new Error('Thiếu địa chỉ mail, mật khẩu hoặc máy chủ');
    const x = await this.may(c); try { await x.logout(); } catch { x.close(); }
    this.tuChoi = 0; this.luu(c); this.chay();
  }
  /** Nối lại bằng mật khẩu đang cất. Số lần bị từ chối vẫn giữ, nên bấm hoài cũng chỉ thử mỗi lần bấm một lượt. */
  lai() { if (!this.cfg) throw new Error('Hộp thư này đã ngắt, bấm Nối để đăng nhập lại'); this.dungLai(); this.chay(); }
  /** Những gì đã điền lần trước, trừ mật khẩu, để đăng nhập lại khỏi gõ hết */
  get daDien() { const c = this.cfg; return c ? { hang: c.hang, user: c.user, thang: c.thang, ...(c.hang === 'microsoft' ? { client: c.client, tenant: c.tenant } : c.hang === 'google' ? {} : { host: c.host, smtp: c.smtp, sport: c.sport }) } : {}; }

  /* ---- Microsoft 365: mã thiết bị ---- */
  async ms({ client, tenant = 'organizations', user, thang = 12 }) {
    client = String(client || '').trim(); tenant = String(tenant || '').trim() || 'organizations'; user = String(user || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(client) || !/^[a-z0-9.-]+$/i.test(tenant) || !user.includes('@')) throw new Error('Cần địa chỉ mail và mã ứng dụng (Application ID) do người quản trị cấp');
    const u = `https://login.microsoftonline.com/${tenant}/oauth2/v2.0`, post = (p, b) => this.fetchFn(`${u}/${p}`, { method: 'POST', body: new URLSearchParams(b), signal: AbortSignal.timeout(20_000) }).then(r => r.json());
    const d = await post('devicecode', { client_id: client, scope: SCOPE }); if (!d.device_code) throw new Error(`Microsoft từ chối: ${d.error_description?.split('\r\n')[0] || d.error || 'không rõ'}`);
    if (['dut', 'noi'].includes(this.tt.st) && this.cfg) this.catMS = true; if (this.tt.st !== 'ok') this.lan = null; /* đang tự thử lại bằng phiên cũ thì thôi, kẻo đè mất mã vừa hiện */ const thoi = tt => { if (this.lanMS === lan) if (this.catMS && this.cfg) this.chay(); else this.dat(tt); }; /* bỏ dở việc lấy mã thì phiên cũ nối tiếp */ this.dat({ st: 'ma', ma: d.user_code, url: d.verification_uri, het: Date.now() + d.expires_in * 1000 });
    const lan = this.lanMS = {}; let cho = d.interval || 5;
    (async () => {
      const het = Date.now() + d.expires_in * 1000;
      while (Date.now() < het && this.lanMS === lan) {
        await NGU(cho * 1000); const t = await post('token', { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: client, device_code: d.device_code });
        if (t.access_token) { this.tuChoi = 0; this.luu({ ...HANG.microsoft, hang: 'microsoft', user, client, tenant, rt: t.refresh_token, thang }); this.at = { t: t.access_token, het: Date.now() + (t.expires_in - 120) * 1000 }; this.chay(); return; }
        if (t.error === 'slow_down') cho += 5; else if (t.error !== 'authorization_pending') { thoi({ st: 'loi', loi: `Microsoft chưa cho phép: ${t.error_description?.split('\r\n')[0] || t.error}`, can: 'mk' }); return; }
      }
      thoi({ st: 'loi', loi: 'Mã đã hết hạn, đăng nhập lại để lấy mã mới.', can: 'mk' });
    })().catch(e => thoi({ st: 'loi', loi: 'Không liên lạc được Microsoft.', ky: e.message, can: 'mk' }));
  }
  async token(c) {
    if (this.at && this.at.het > Date.now()) return this.at.t;
    const t = await this.fetchFn(`https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', client_id: c.client, refresh_token: c.rt, scope: SCOPE }), signal: AbortSignal.timeout(20_000) }).then(r => r.json());
    if (!t.access_token && (!t.error || /server_error|temporarily_unavailable/.test(t.error))) throw new Error('Microsoft đang trục trặc'); if (!t.access_token) throw Object.assign(new Error('Microsoft đã thu hồi quyền, cần nối lại'), { authenticationFailed: true });
    if (t.refresh_token && t.refresh_token !== c.rt) { c.rt = t.refresh_token; this.luu(c); }
    this.at = { t: t.access_token, het: Date.now() + (t.expires_in - 120) * 1000 }; return this.at.t;
  }

  async may(c) {
    const auth = c.rt ? { user: c.user, accessToken: await this.token(c) } : { user: c.user, pass: c.pass };
    if (this.tao) return this.tao(c, auth);
    const { ImapFlow } = await import('imapflow'), x = new ImapFlow({ host: c.host, port: c.port, secure: c.port === 993, auth, logger: false, clientInfo: { name: 'Mot Moi' }, maxIdleTime: 5 * 60_000 });
    x.on('error', () => {}); await x.connect(); return x;
  }

  chay() { this.tat = this.catMS = false; const lan = this.lan = {}; this.vong(lan).catch(e => this.log(`[${this.acc}] ${e.message}`)); }
  async vong(lan) {
    let nghi = 5;
    while (!this.tat && this.lan === lan) {
      const c = this.cfg; if (!c) return;
      let x; try {
        if (this.tt.st !== 'ok') this.dat({ st: 'noi' });
        x = this.x = await this.may(c); nghi = 5; this.tuChoi = 0; this.dat({ st: 'ok', cu: this.tt.cu });
        const gui = this.timGui(await x.list());
        await this.moi(x, c, 'INBOX'); if (gui) { await this.moi(x, c, gui); await this.timTen(x, c, gui); }
        await this.cu(x, c, 'INBOX', lan); if (gui) await this.cu(x, c, gui, lan);
        await x.mailboxOpen('INBOX', { readOnly: true }); let goiDay = null, sot = false, lien = 0; const danh = () => { if (goiDay) goiDay(); else sot = true; }; x.on('exists', danh); x.on('flags', danh); x.on('close', () => goiDay?.());
        while (!this.tat && this.lan === lan && x.usable) {
          this.buGoc(lan, gui).catch(e => this.log(`[${this.acc}] bản gốc thư cũ: ${e.message}`)); await this.moi(x, c, 'INBOX'); if (gui) { await this.moi(x, c, gui); } const hop = await x.mailboxOpen('INBOX', { readOnly: true });
          this.dayDoc().catch(e => this.log(`[${this.acc}] dấu đã đọc: ${e.message}`)); await this.dongDoc(x, hop);
          // Hộp mail báo có thay đổi đúng lúc app đang bận lượt trước thì làm thêm một lượt, kẻo phải đợi tới phút sau
          if (sot && lien < 3) { sot = false; lien++; await NGU(700); continue; } sot = false; lien = 0; if (!x.usable) break;
          await new Promise(r => { const t = setTimeout(r, 60_000); goiDay = () => { goiDay = null; clearTimeout(t); setTimeout(r, 400); }; }); goiDay = null;
        }
      } catch (e) {
        if (this.lan !== lan) return; if (e.authenticationFailed) {
          const n = this.tuChoi = (this.tuChoi || 0) + 1, L = this.nghiTC || NGHI_TC, ky = String(e.responseText || e.message).slice(0, 200); this.log(`[${this.acc}] máy chủ mail từ chối đăng nhập lần ${n}`);
          if (n > L.length) { this.dat({ st: 'loi', loi: 'Máy chủ mail từ chối đăng nhập. Nếu vừa đổi mật khẩu thì bấm Đăng nhập lại.', ky, can: 'mk' }); return; }
          this.dat({ st: 'dut', loi: 'Máy chủ mail chưa cho đăng nhập, app tự thử lại vài lần. Nếu vừa đổi mật khẩu thì bấm Đăng nhập lại.', ky, can: 'mk' }); try { x?.close(); } catch { /* chưa mở */ } await NGU(L[n - 1]); continue;
        }
        if (!this.tat) this.dat({ st: 'dut', loi: 'Mất kết nối tới máy chủ mail, app tự nối lại.', ky: String(e.message).slice(0, 200) });
      } finally { try { x?.close(); } catch { /* đã đóng */ } }
      if (this.tat || this.lan !== lan) return; await NGU(nghi * 1000); nghi = Math.min(300, nghi * 2);
    }
  }
  timGui(ds) { return this.hopGui = (ds.find(f => f.specialUse === '\\Sent') || ds.find(f => /(^|[./])(sent|sent items|sent messages|đã gửi|thư đã gửi)$/i.test(f.path)))?.path; }
  /** Tên mình vẫn dùng khi gửi thư, lấy từ mấy thư đã gửi gần đây, để thư gửi từ app không chỉ hiện trơ địa chỉ */
  async timTen(x, c, f) {
    const k = `thu.ten.${this.acc}`; if (this.kho.get(k) != null || !x.fetch) return;
    try { const b = await x.mailboxOpen(f, { readOnly: true }), d = new Map(); if (b.exists) for await (const m of x.fetch(`${Math.max(1, b.exists - 29)}:*`, { envelope: true })) { const v = m.envelope?.from?.[0]; if (v?.name && v.address?.toLowerCase() === c.user.toLowerCase()) d.set(v.name, (d.get(v.name) || 0) + 1); } this.kho.set(k, [...d].sort((a, b) => b[1] - a[1])[0]?.[0] || ''); } catch (e) { this.log(`[${this.acc}] tên người gửi: ${e.message}`); }
  }
  st(f, v) { const k = `mail:${this.acc}:${f}`; if (v) this.kho.set(k, v); return this.kho.get(k); }

  /** Thư mới hơn lần trước. Lần đầu lấy 100 thư gần nhất. */
  async moi(x, c, f) {
    const b = await x.mailboxOpen(f, { readOnly: true }), v = String(b.uidValidity); let s = this.st(f);
    if (!s || s.v !== v) { const us = b.exists ? await x.search({ all: true }, { uid: true }) || [] : []; const l = us.slice(-100); s = { v, hi: us.at(-1) || 0, lo: l[0] || 0, het: !l.length }; for (const u of l.reverse()) await this.lay(x, c, f, u, false); this.kho.tinhLai(this.acc); this.kho.emit('nap'); return this.st(f, s); }
    if (b.uidNext && b.uidNext - 1 <= s.hi) return s;
    const us = (await x.search({ uid: `${s.hi + 1}:*` }, { uid: true }) || []).filter(u => u > s.hi);
    for (const u of us) { await this.lay(x, c, f, u, true); s.hi = u; this.st(f, s); }
    return s;
  }
  /** Đi ngược về quá khứ tới hết số tháng đã chọn */
  async cu(x, c, f, lan) {
    let s = this.st(f); if (!s || s.het) return; const b = await x.mailboxOpen(f, { readOnly: true }); if (String(b.uidValidity) !== s.v) return;
    const tu = new Date(Date.now() - c.thang * 30.5 * 864e5), us = ((await x.search({ since: tu }, { uid: true })) || []).filter(u => u < s.lo).reverse(); let n = 0;
    for (const u of us) { if (this.tat || this.lan !== lan) return; await this.lay(x, c, f, u, false); s.lo = u; if (++n % 25 === 0) { this.st(f, s); this.dat({ st: 'ok', cu: `Đang lấy thư cũ: còn ${us.length - n} thư.` }); if (f === 'INBOX') await this.moi(x, c, f); s = { ...this.st(f), lo: u }; } }
    s.het = true; this.st(f, s); this.kho.tinhLai(this.acc); this.kho.emit('nap'); this.dat({ st: 'ok' });
  }
  async lay(x, c, f, uid, live) {
    const m = await x.fetchOne(String(uid), { uid: true, source: { maxLength: TOI_DA }, internalDate: true, flags: true, size: true }, { uid: true }); if (!m?.source) return;
    try { await this.nhan(m, c, live, m.size > m.source.length, f, uid); } catch (e) { this.log(`[${this.acc}] thư ${uid}: ${e.message}`); }
  }
  /** cut: thư nặng quá mức nên chỉ lấy được phần đầu, tệp cuối cùng bị đứt giữa chừng */
  async nhan(m, c, live, cut = false, f = '', uid = 0) {
    const p = await docThu(m.source), { kho, acc } = this, mid = p.messageId, id = `${acc}:${mid}`; if (p.hong) this.log(`[${acc}] thư ${uid}: không đọc được nội dung (${p.vi}), đã ghi bằng phần đầu thư`); if (kho.q('SELECT 1 FROM msg WHERE id=?').get(id)) return;
    const tuApp = p.headers.get('x-mot-moi'); if (tuApp && kho.q('SELECT 1 FROM msg WHERE id=?').get(`${acc}:${tuApp}`)) return; // Microsoft đổi mã của thư gửi đi, nhận lại thì biết là thư đã có
    const refs = [].concat(p.references || [], p.inReplyTo || []).filter(Boolean), fr = p.from?.value?.[0] || {}, self = (fr.address || '').toLowerCase() === c.user.toLowerCase(), sub = p.subject?.trim() || '(không có tiêu đề)';
    let conv = null; for (const r of [...refs].reverse()) if ((conv = kho.q('SELECT conv FROM msg WHERE id=?').get(`${acc}:${r}`)?.conv)) break;
    if (!conv) { const root = refs[0] || mid, zid = crypto.createHash('sha1').update(root).digest('hex').slice(0, 20); conv = `${acc}:2:${zid}`; if (!kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) { kho.setConv({ acc, zid, type: 2, name: goc(sub) || sub }); if (p.headers.get('list') || p.headers.has('list-unsubscribe') || /^(no-?reply|noreply|donotreply|notification)/i.test(fr.address || '')) kho.q('UPDATE conv SET quiet=1 WHERE id=?').run(conv); } }
    const ats = p.attachments.filter(a => a.that), ad = l => (l ? [].concat(l) : []).flatMap(o => o.value || []).map(v => v.address).filter(Boolean).slice(0, 30);
    const { html, chu: text } = p, ts = +(m.internalDate || p.date || Date.now());
    const x = { sub, from: fr.address || '', to: ad(p.to), cc: ad(p.cc), bcc: p.bcc ? ad(p.bcc) : undefined, rt: p.replyTo?.value?.[0]?.address || undefined, mid, refs: refs.slice(-20), files: ats.map(a => ({ name: a.filename || 'Tệp', size: a.size })) };
    const r = kho.add({ id, conv, ts, uid: fr.address || '', who: self ? '' : fr.name || fr.address || '', self, kind: 'mail', text, x }, live && !m.flags?.has('\\Seen'));
    if (r) this.goc?.cat(r, { html, ats: p.attachments, f, u: uid }); if (r && live && m.flags?.has('\\Seen')) kho.tinhLai1(conv);
    if (r) for (const [i, a] of ats.entries()) { this.catTep(r, i, ts, a, cut && i === ats.length - 1); if (i % 20 === 19) await NGU(0); }
  }
  catTep(r, i, ts, a, cut) { const name = a.filename || 'Tệp'; if (!a.content || cut) return this.tep.ghi(r, i, { name, size: a.size, st: 'lon' }); const d = this.tep.duong(`${r}-${i}`, ts, name); fs.writeFileSync(d, a.content, { mode: 0o600 }); this.tep.ghi(r, i, { path: d, name, mime: mimeOf(name) !== 'application/octet-stream' ? mimeOf(name) : a.contentType, size: a.size, st: 'ok' }); }

  /* ---- bản gốc của thư đã có trong kho ---- */
  /** Làm việc trên đường nối thứ hai, vì đường chính luôn đứng chờ thư mới. Việc gấp (người dùng đang mở thư) chen lên trước. */
  phu(viec, gap = false) { return new Promise((ok, ko) => { this.hangP[gap ? 'unshift' : 'push']({ viec, ok, ko }); this.chayPhu(); }); }
  async chayPhu() {
    if (this.dangP) return; this.dangP = true; clearTimeout(this.tatP);
    while (this.hangP.length) {
      const v = this.hangP.shift(); let han; try {
        if (!this.xp?.usable) { const c = this.cfg; if (!c) throw new Error('Hộp thư đã ngắt'); if (this.tuChoi) throw new Error('Máy chủ mail đang từ chối đăng nhập'); /* mở mười thư cũ là mười lần gõ sai mật khẩu */ this.xp = await this.may(c); }
        v.ok(await Promise.race([v.viec(this.xp), new Promise((_, ko) => { han = setTimeout(() => ko(Object.assign(new Error('máy chủ mail không trả lời'), { treo: 1 })), 60_000); })]));
      } catch (e) { if (e.treo || !this.xp?.usable) this.dongPhu(); v.ko(e); } finally { clearTimeout(han); }
    }
    this.dangP = false; this.tatP = setTimeout(() => this.dongPhu(), 60_000); this.tatP.unref?.();
  }
  dongPhu() { clearTimeout(this.tatP); const x = this.xp; this.xp = null; try { x?.close(); } catch { /* đã đóng */ } }
  /** Người dùng vừa mở một thư chưa có bản gốc: tìm đúng thư đó theo mã. Trả false nếu hộp thư không còn. */
  layGoc(r, mid) {
    if (!mid || /@khong-ma>$/.test(mid)) return Promise.resolve(false);
    return this.phu(async x => {
      if (!this.hopTim) { const l = await x.list(); this.hopTim = [...new Set(['INBOX', this.timGui(l), ...['\\All', '\\Archive', '\\Trash', '\\Junk'].map(k => l.find(f => f.specialUse === k)?.path)])].filter(Boolean); }
      const g = this.goc.dong(r)?.f; for (const f of new Set([g, ...this.hopTim].filter(Boolean))) {
        await moMuc(x, f); const u = (await x.search({ header: { 'message-id': mid } }, { uid: true }) || []).at(-1); if (!u) continue;
        const m = await x.fetchOne(String(u), { uid: true, source: { maxLength: TOI_DA }, size: true }, { uid: true }); if (m?.source && await this.buMot(r, m, f, u)) return true;
      } return false;
    }, true);
  }
  /** Ghi bản gốc cho một thư đã có, sửa luôn phần chữ trống hoặc toàn liên kết và tệp trước đây bỏ sót */
  async buMot(r, m, f, u) {
    const p = await docThu(m.source), { kho } = this, cu = kho.q('SELECT id,conv,ts,kind,text,x FROM msg WHERE r=?').get(r); if (cu?.kind !== 'mail' || cu.id !== `${this.acc}:${p.messageId}`) return false; if (p.hong) { this.log(`[${this.acc}] bản gốc thư ${u}: không đọc được (${p.vi})`); return false; }
    const x = JSON.parse(cu.x), { html } = p, cut = m.size > m.source.length, co = new Set((x.files || []).map(a => `${a.name}|${a.size}`)), thieu = cut ? [] : p.attachments.filter(a => a.that && !co.has(`${a.filename || 'Tệp'}|${a.size}`)), text = p.chu || cu.text;
    kho.tx(() => {
      const n = (x.files || []).length; if (thieu.length) x.files = [...(x.files || []), ...thieu.map(a => ({ name: a.filename || 'Tệp', size: a.size }))];
      if (text !== cu.text || thieu.length) { kho.thay(r, { id: cu.id, ts: cu.ts, kind: 'mail', text, x }); if (kho.q('SELECT last_ts FROM conv WHERE id=?').get(cu.conv)?.last_ts === cu.ts) kho.tinhLai1(cu.conv); }
      this.goc.cat(r, { html, ats: p.attachments, f, u }); thieu.forEach((a, i) => this.catTep(r, n + i, cu.ts, a, false));
    }); return true;
  }
  /** Thư về từ trước khi app biết giữ bản gốc: đi từ mới tới cũ, từng thư một, nghỉ giữa chừng để app vẫn nhẹ */
  async buGoc(lan, gui) {
    if (!this.goc || this.buXong || this.dangBu || this.buNghi > Date.now()) return; this.dangBu = true; const { kho, acc } = this;
    try {
      for (const f of ['INBOX', gui].filter(Boolean)) {
        const k = `mailg:${acc}:${f}`; let s = kho.get(k); if (s?.xong) continue;
        const { v, us } = await this.phu(async x => { const b = await x.mailboxOpen(f, { readOnly: true }); return { v: String(b.uidValidity), us: b.exists ? await x.search({ all: true }, { uid: true }) || [] : [] }; }); if (!s || s.v !== v) s = { v, lo: 0, n: 0 };
        const L = us.filter(u => !s.lo || u < s.lo).sort((a, b) => b - a); for (let i = 0; i < L.length; i += 50) {
          const B = L.slice(i, i + 50), D = await this.phu(async x => { await moMuc(x, f); const o = []; for await (const m of x.fetch(B.join(','), { uid: true, envelope: true, size: true }, { uid: true })) o.push({ u: m.uid, id: `${acc}:${m.envelope?.messageId}` }); return o.sort((a, b) => b.u - a.u); });
          for (const d of D) {
            if (this.tat || this.lan !== lan) return; const r = kho.q('SELECT m.r FROM msg m LEFT JOIN thug g ON g.r=m.r WHERE m.id=? AND g.r IS NULL').get(d.id)?.r; if (!r) continue;
            const nay = new Date().toISOString().slice(0, 10), g = kho.get(`mailg.ngay:${acc}`), da = g?.d === nay ? g.b : 0; if (da > BU_NGAY) { this.buNghi = Date.parse(nay) + 864e5; return; }
            const z = await this.phu(async x => { await moMuc(x, f); const m = await x.fetchOne(String(d.u), { uid: true, source: { maxLength: BU_THU }, size: true }, { uid: true }); if (!m?.source) return 0; try { if (await this.buMot(r, m, f, d.u)) s.n++; } catch (e) { this.log(`[${acc}] bản gốc thư ${d.u}: ${e.message}`); } return m.source.length; });
            kho.set(`mailg.ngay:${acc}`, { d: nay, b: da + z }); await NGU(this.nghiBu);
          }
          s.lo = B.at(-1); kho.set(k, s);
        }
        s.xong = true; kho.set(k, s); kho.emit('nap'); this.log(`[${acc}] đã lấy đủ bản gốc thư cũ trong ${f}: ${s.n} thư`);
      } this.buXong = true;
    } finally { this.dangBu = false; }
  }

  /* ---- đã đọc, thùng rác: app và hộp mail luôn khớp nhau ---- */
  /** Thư trong một cuộc kèm chỗ nằm trên máy chủ. Thư cũ chưa lấy bản gốc thì chưa biết chỗ nên không có ở đây. */
  choNam(conv, n, ca = false) { return this.kho.q(`SELECT m.r,m.id,m.self,g.f,g.u FROM msg m JOIN thug g ON g.r=m.r WHERE m.conv=? AND m.kind='mail' AND g.u>0${ca ? '' : ' AND m.self=0'} ORDER BY m.ts DESC LIMIT ?`).all(conv, n); }
  /** Số của thư đổi khi thư bị dời chỗ, nên lần nào cũng so lại mã thư rồi mới đụng vào */
  async dungThu(x, L) { const o = new Map(), so = new Map(L.map(t => [t.u, t])); for await (const m of x.fetch([...so.keys()].join(','), { uid: true, envelope: true, flags: true }, { uid: true })) { const t = so.get(m.uid), mid = m.envelope?.messageId; if (t && (mid ? `${this.acc}:${mid}` === t.id : t.id.endsWith('@khong-ma>'))) o.set(t.r, m); } return o; }
  /** Đọc hay đánh dấu chưa đọc ở app thì hộp mail cũng vậy. Ghi sổ trước, mất mạng thì lần sau làm tiếp. Đang tắt gửi thì không đụng vào hộp mail: đã đọc chỉ nằm trong app, dấu chưa đọc giữ trong sổ tới lúc bật lại. */
  datDoc(ds, doc) { if (!this.cfg) return null; const k = `mail.cx:${this.acc}`, h = this.kho.get(k) || {}, gui = this.kho.get('gui', false); for (const c of [].concat(ds)) if (gui || !doc) h[c] = { d: doc ? 1 : 0, n: 0 }; else delete h[c]; this.kho.set(k, h); return gui ? this.dayDoc() : null; }
  async dayDoc() {
    if (this.dangDD || !this.cfg || !this.kho.get('gui', false)) return; this.dangDD = true; const k = `mail.cx:${this.acc}`, { kho } = this;
    try { for (;;) {
      const h = kho.get(k) || {}, c = Object.keys(h)[0]; if (!c) return; const { d } = h[c], L = this.choNam(c, d ? 50 : 1);
      const xong = () => { const s = kho.get(k) || {}; if (s[c]?.d === d) { delete s[c]; kho.set(k, s); } };
      try {
        if (L.length) await this.phu(async x => { for (const f of new Set(L.map(t => t.f))) {
          await x.mailboxOpen(f); try { const u = [...(await this.dungThu(x, L.filter(t => t.f === f))).values()].filter(m => !!m.flags?.has('\\Seen') !== !!d).map(m => m.uid); if (u.length) await x[d ? 'messageFlagsAdd' : 'messageFlagsRemove'](u.join(','), ['\\Seen'], { uid: true }); } finally { if (x.usable) await x.mailboxOpen(f, { readOnly: true }); }
        } }, true); xong();
      } catch (e) { const s = kho.get(k) || {}; if (s[c]?.d === d) { if (++s[c].n > 5) delete s[c]; else { const v = s[c]; delete s[c]; s[c] = v; } kho.set(k, s); } throw e; }
    } } finally { this.dangDD = false; }
  }
  /** Thư đã đọc, đã cất hay đã xoá ở Gmail, Outlook thì app cũng thôi báo chưa đọc */
  async dongDoc(x, hop) {
    const { kho, acc } = this, s = this.st('INBOX'); if (!s || String(hop?.uidValidity) !== s.v) return; const cho = kho.get(`mail.cx:${acc}`) || {};
    const D = kho.q('SELECT id,unread FROM conv WHERE acc=? AND unread>0 ORDER BY last_ts DESC LIMIT 60').all(acc).filter(c => !cho[c.id]).map(c => ({ c, L: this.choNam(c.id, Math.min(c.unread, 20)).filter(t => t.f === 'INBOX') })).filter(d => d.L.length); if (!D.length) return;
    const co = await this.dungThu(x, D.flatMap(d => d.L)); let doi = 0;
    for (const { c, L } of D) { const xem = L.filter(t => !co.has(t.r) || co.get(t.r).flags?.has('\\Seen')).length; if (xem) doi += Number(kho.q('UPDATE conv SET unread=? WHERE id=? AND unread=?').run(Math.max(0, c.unread - xem), c.id, c.unread).changes); }
    if (doi) kho.emit('nap');
  }
  /** Dời cả cuộc thư: 'rac' vào Thùng rác, 'spam' vào Thư rác, 've' đưa về chỗ cũ. Trả về số thư đã dời. */
  async doi(conv, toi) {
    const { kho, acc } = this, L = kho.q("SELECT m.r,m.id,m.self,g.f,g.u FROM msg m LEFT JOIN thug g ON g.r=m.r WHERE m.conv=? AND m.kind='mail' ORDER BY m.ts DESC LIMIT 200").all(conv); if (!L.length) return 0;
    return this.phu(async x => {
      const ds = await x.list(), hop = (k, re) => (ds.find(f => f.specialUse === k) || ds.find(f => re.test(f.path)))?.path, gui = this.timGui(ds), rac = hop('\\Trash', /(^|[./])(trash|deleted items|deleted messages|deleted|bin|thùng rác|đã xoá|đã xóa)$/i), spam = hop('\\Junk', /(^|[./])(junk|junk e-?mail|spam|bulk mail|thư rác)$/i);
      const nha = t => (t.self ? gui : 'INBOX'), dich = t => (toi === 've' ? nha(t) : toi === 'spam' ? spam : rac); if (toi !== 've' && !(toi === 'spam' ? spam : rac)) throw new Error(`Hộp mail này không có mục ${toi === 'spam' ? 'Thư rác' : 'Thùng rác'}`);
      let con = toi === 'spam' ? L.filter(t => !t.self) : L, n = 0;
      for (const f of [...new Set([...con.map(t => t.f), ...(toi === 've' ? [rac, spam] : ['INBOX', gui])].filter(Boolean))]) {
        const o = con.filter(t => (!t.f || t.f === f || toi === 've') && dich(t) && dich(t) !== f); if (!o.length) continue; await x.mailboxOpen(f);
        try {
          const thay = new Map(); if (toi !== 've') { const co = o.filter(t => t.f === f && t.u); if (co.length) for (const [r, m] of await this.dungThu(x, co)) thay.set(r, m.uid); }
          for (const t of o) if (!thay.has(t.r) && !t.id.endsWith('@khong-ma>')) { const u = (await x.search({ header: { 'message-id': t.id.slice(acc.length + 1) } }, { uid: true }) || []).at(-1); if (u) thay.set(t.r, u); }
          for (const d of new Set(o.filter(t => thay.has(t.r)).map(dich))) { const l = o.filter(t => thay.has(t.r) && dich(t) === d), k = await x.messageMove(l.map(t => thay.get(t.r)).join(','), d, { uid: true }); if (!k) throw new Error('máy chủ mail không cho dời thư'); for (const t of l) { kho.q('UPDATE thug SET f=?,u=? WHERE r=?').run(d, Number(k.uidMap?.get(thay.get(t.r))) || 0, t.r); n++; } con = con.filter(t => !l.includes(t)); }
        } finally { if (x.usable) await x.mailboxOpen(f, { readOnly: true }); }
      } return n;
    }, true);
  }

  /** Gửi một thư. thu có sẵn là thư soạn trong khung lớn, không có là trả lời nhanh cho thư số tl; tin xếp hàng từ bản cũ không có số thì trả lời thư cuối của cuộc này. */
  async gui(conv, { text, tep = [], thu, tca, tl }) {
    const c = this.cfg; if (!c?.smtp) throw new Error('Hộp mail này chưa có máy chủ gửi'); thu ||= this.thu.nhanh(conv, text, tca, tl);
    const [{ default: nm }, { default: Goi }] = await Promise.all([import('nodemailer'), import('nodemailer/lib/mail-composer')]), dc = l => (l || []).map(v => ({ name: v.ten || '', address: v.dc })), ten = this.thu?.cai(this.acc).ten || '', goc = thu.bg && this.thu.rap(thu);
    const g = new Goi({ from: { name: ten, address: c.user }, to: dc(thu.toi), cc: dc(thu.cc), bcc: dc(thu.bcc), subject: thu.sub, text: thu.chu ?? text, html: goc ? goc.html : thu.html, attachments: [...tep.map(t => ({ filename: t.name, path: t.path })), ...(goc?.anh || [])], messageId: thu.mid, headers: c.hang === 'microsoft' ? { 'X-Mot-Moi': thu.mid } : undefined, ...(thu.tl ? { inReplyTo: thu.tl, references: [...(thu.refs || []), thu.tl].slice(-20).join(' ') } : {}) }).compile();
    const raw = await g.build(), auth = c.rt ? { type: 'OAuth2', user: c.user, accessToken: await this.token(c) } : { user: c.user, pass: c.pass }, may = { host: c.smtp, port: c.sport, secure: c.sport === 465, requireTLS: c.sport !== 465, auth };
    const t = this.taoGui ? this.taoGui(may) : nm.createTransport(may); try { await t.sendMail({ envelope: g.getEnvelope(), raw }); } finally { t.close?.(); }
    // Từ đây thư đã đi rồi: trục trặc gì cũng chỉ ghi lại, không báo lỗi gửi, kẻo bấm gửi lại thành hai thư
    let giu = raw; try { if (thu.bcc?.length) { g.keepBcc = true; giu = await g.build(); } await this.nhan({ source: giu, size: giu.length, internalDate: new Date(), flags: new Set(['\\Seen']) }, c, true); } catch (e) { this.log(`[${this.acc}] ghi thư vừa gửi: ${e.message}`); }
    if (!['google', 'microsoft'].includes(c.hang)) this.catDaGui(c, giu, thu.mid).catch(e => this.log(`[${this.acc}] cất vào mục Đã gửi: ${e.message}`));
  }
  /** Gmail và Microsoft tự cất thư vào mục Đã gửi. Máy chủ mail riêng thường không, nên xem đã có chưa, chưa có thì cất hộ, để mở mail ở chỗ khác vẫn thấy. */
  async catDaGui(c, raw, mid) {
    await NGU(this.choCat ?? 6000); const x = await this.may(c);
    try { const f = this.hopGui || this.timGui(await x.list()); if (!f) return; await x.mailboxOpen(f, { readOnly: true }); const co = await x.search({ header: { 'message-id': mid } }, { uid: true }); if (!co?.length) await x.append(f, raw, ['\\Seen'], new Date()); } finally { try { await x.logout(); } catch { x.close(); } }
  }
  dungLai() { this.tat = true; this.lan = null; this.lanMS = null; try { this.x?.close(); } catch { /* đã đóng */ } this.dongPhu(); for (const v of this.hangP.splice(0)) v.ko(new Error('Hộp thư đã ngắt')); }
  ngat() { this.dungLai(); this.tuChoi = 0; this.luu(null); this.at = null; this.dat({ st: 'chua' }); }
  khoiDong() { if (this.cfg) this.chay(); }
}
