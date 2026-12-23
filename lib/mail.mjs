// Nối một hộp mail qua IMAP. Google: mật khẩu ứng dụng. Microsoft 365: đăng nhập bằng mã thiết bị (OAuth).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import tls from 'node:tls';
import dnsP from 'node:dns/promises';
import { mimeOf } from './bot.mjs';

const NGU = ms => new Promise(r => setTimeout(r, ms)), MB = 1048576;
/** Thư nặng nhất lấy trọn vẹn, tính cả tệp đính kèm. Gmail và Outlook thường chặn ở mức 20 tới 35 MB. */
const TOI_DA = 100 * MB;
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
  constructor({ kho, khoa, acc, tep, log = console.log, bao = () => {}, fetchFn = fetch, tao = null }) { Object.assign(this, { kho, khoa, acc, tep, log, bao, fetchFn, tao }); this.tt = { st: 'chua' }; }
  dat(tt) { this.tt = { ...tt, luc: Date.now() }; this.bao(); }
  get cfg() { const r = this.kho.q('SELECT cfg FROM acc WHERE id=?').get(this.acc); try { return this.khoa.mo(r?.cfg); } catch { return null; } }
  luu(o) { this.kho.q('UPDATE acc SET cfg=?, src=?, who=? WHERE id=?').run(o ? this.khoa.goi(o) : '', o ? 'imap' : '', o?.user || '', this.acc); }

  async noi({ hang, user, pass, host, port, smtp, sport, thang = 12 }) {
    const h = HANG[hang] || {}, c = { hang, user: String(user || '').trim(), pass: hang === 'google' ? String(pass || '').replace(/\s+/g, '') : String(pass || ''), host: h.host || String(host || '').trim(), port: h.port || Number(port) || 993, smtp: h.smtp || String(smtp || '').trim(), sport: h.sport || Number(sport) || 465, thang: Math.min(120, Math.max(1, Number(thang) || 12)) };
    if (!c.user || !c.pass || !c.host) throw new Error('Thiếu địa chỉ mail, mật khẩu hoặc máy chủ');
    const x = await this.may(c); try { await x.logout(); } catch { x.close(); }
    this.luu(c); this.chay();
  }

  /* ---- Microsoft 365: mã thiết bị ---- */
  async ms({ client, tenant = 'organizations', user, thang = 12 }) {
    client = String(client || '').trim(); tenant = String(tenant || '').trim() || 'organizations'; user = String(user || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(client) || !/^[a-z0-9.-]+$/i.test(tenant) || !user.includes('@')) throw new Error('Cần địa chỉ mail và mã ứng dụng (Application ID) do người quản trị cấp');
    const u = `https://login.microsoftonline.com/${tenant}/oauth2/v2.0`, post = (p, b) => this.fetchFn(`${u}/${p}`, { method: 'POST', body: new URLSearchParams(b), signal: AbortSignal.timeout(20_000) }).then(r => r.json());
    const d = await post('devicecode', { client_id: client, scope: SCOPE }); if (!d.device_code) throw new Error(`Microsoft từ chối: ${d.error_description?.split('\r\n')[0] || d.error || 'không rõ'}`);
    this.dat({ st: 'ma', ma: d.user_code, url: d.verification_uri, het: Date.now() + d.expires_in * 1000 });
    const lan = this.lanMS = {}; let cho = d.interval || 5;
    (async () => {
      const het = Date.now() + d.expires_in * 1000;
      while (Date.now() < het && this.lanMS === lan) {
        await NGU(cho * 1000); const t = await post('token', { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: client, device_code: d.device_code });
        if (t.access_token) { this.luu({ ...HANG.microsoft, hang: 'microsoft', user, client, tenant, rt: t.refresh_token, thang }); this.at = { t: t.access_token, het: Date.now() + (t.expires_in - 120) * 1000 }; this.chay(); return; }
        if (t.error === 'slow_down') cho += 5; else if (t.error !== 'authorization_pending') { this.dat({ st: 'loi', loi: `Microsoft chưa cho phép: ${t.error_description?.split('\r\n')[0] || t.error}` }); return; }
      }
      if (this.lanMS === lan) this.dat({ st: 'loi', loi: 'Mã đã hết hạn, bấm Nối để lấy mã mới.' });
    })().catch(e => this.dat({ st: 'loi', loi: 'Không liên lạc được Microsoft.', ky: e.message }));
  }
  async token(c) {
    if (this.at && this.at.het > Date.now()) return this.at.t;
    const t = await this.fetchFn(`https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', client_id: c.client, refresh_token: c.rt, scope: SCOPE }), signal: AbortSignal.timeout(20_000) }).then(r => r.json());
    if (!t.access_token) throw Object.assign(new Error('Microsoft đã thu hồi quyền, cần nối lại'), { authenticationFailed: true });
    if (t.refresh_token && t.refresh_token !== c.rt) { c.rt = t.refresh_token; this.luu(c); }
    this.at = { t: t.access_token, het: Date.now() + (t.expires_in - 120) * 1000 }; return this.at.t;
  }

  async may(c) {
    const auth = c.rt ? { user: c.user, accessToken: await this.token(c) } : { user: c.user, pass: c.pass };
    if (this.tao) return this.tao(c, auth);
    const { ImapFlow } = await import('imapflow'), x = new ImapFlow({ host: c.host, port: c.port, secure: c.port === 993, auth, logger: false, clientInfo: { name: 'Mot Moi' }, maxIdleTime: 5 * 60_000 });
    x.on('error', () => {}); await x.connect(); return x;
  }

  chay() { this.tat = false; const lan = this.lan = {}; this.vong(lan).catch(e => this.log(`[${this.acc}] ${e.message}`)); }
  async vong(lan) {
    let nghi = 5;
    while (!this.tat && this.lan === lan) {
      const c = this.cfg; if (!c) return;
      let x; try {
        if (this.tt.st !== 'ok') this.dat({ st: 'noi' });
        x = this.x = await this.may(c); nghi = 5; this.dat({ st: 'ok', cu: this.tt.cu });
        const gui = (await x.list()).find(f => f.specialUse === '\\Sent')?.path;
        await this.moi(x, c, 'INBOX'); if (gui) await this.moi(x, c, gui);
        await this.cu(x, c, 'INBOX', lan); if (gui) await this.cu(x, c, gui, lan);
        await x.mailboxOpen('INBOX', { readOnly: true }); let goiDay = null; x.on('exists', () => goiDay?.());
        while (!this.tat && this.lan === lan && x.usable) {
          await this.moi(x, c, 'INBOX'); if (gui) { await this.moi(x, c, gui); } await x.mailboxOpen('INBOX', { readOnly: true });
          await new Promise(r => { const t = setTimeout(r, 60_000); goiDay = () => { clearTimeout(t); setTimeout(r, 400); }; x.once('close', () => { clearTimeout(t); r(); }); });
        }
      } catch (e) {
        if (e.authenticationFailed) { this.dat({ st: 'loi', loi: 'Máy chủ mail từ chối đăng nhập. Kiểm tra lại mật khẩu ứng dụng hoặc quyền.', ky: String(e.responseText || e.message).slice(0, 200) }); return; }
        if (!this.tat) this.dat({ st: 'dut', loi: 'Mất kết nối tới máy chủ mail, app tự nối lại.', ky: String(e.message).slice(0, 200) });
      } finally { try { x?.close(); } catch { /* đã đóng */ } }
      if (this.tat || this.lan !== lan) return; await NGU(nghi * 1000); nghi = Math.min(300, nghi * 2);
    }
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
    try { await this.nhan(m, c, live, m.size > m.source.length); } catch (e) { this.log(`[${this.acc}] thư ${uid}: ${e.message}`); }
  }
  /** cut: thư nặng quá mức nên chỉ lấy được phần đầu, tệp cuối cùng bị đứt giữa chừng */
  async nhan(m, c, live, cut = false) {
    const { simpleParser } = await import('mailparser'), p = await simpleParser(m.source, { skipImageLinks: true, skipTextToHtml: true, maxHtmlLengthToParse: 3 * MB }), { kho, acc } = this;
    const mid = p.messageId || `<${crypto.createHash('sha1').update(m.source).digest('hex')}@khong-ma>`, id = `${acc}:${mid}`; if (kho.q('SELECT 1 FROM msg WHERE id=?').get(id)) return;
    const refs = [].concat(p.references || [], p.inReplyTo || []).filter(Boolean), fr = p.from?.value?.[0] || {}, self = (fr.address || '').toLowerCase() === c.user.toLowerCase(), sub = p.subject?.trim() || '(không có tiêu đề)';
    let conv = null; for (const r of [...refs].reverse()) if ((conv = kho.q('SELECT conv FROM msg WHERE id=?').get(`${acc}:${r}`)?.conv)) break;
    if (!conv) { const root = refs[0] || mid, zid = crypto.createHash('sha1').update(root).digest('hex').slice(0, 20); conv = `${acc}:2:${zid}`; if (!kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) { kho.setConv({ acc, zid, type: 2, name: goc(sub) || sub }); if (p.headers.get('list') || p.headers.has('list-unsubscribe') || /^(no-?reply|noreply|donotreply|notification)/i.test(fr.address || '')) kho.q('UPDATE conv SET quiet=1 WHERE id=?').run(conv); } }
    const ats = (p.attachments || []).filter(a => !(a.related && a.contentDisposition !== 'attachment')), ad = l => (l ? [].concat(l) : []).flatMap(o => o.value || []).map(v => v.address).filter(Boolean).slice(0, 30);
    const text = String(p.text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 100_000), ts = +(m.internalDate || p.date || Date.now());
    const x = { sub, from: fr.address || '', to: ad(p.to), cc: ad(p.cc), rt: p.replyTo?.value?.[0]?.address || undefined, mid, refs: refs.slice(-20), files: ats.map(a => ({ name: a.filename || 'Tệp', size: a.size })) };
    const r = kho.add({ id, conv, ts, uid: fr.address || '', who: self ? '' : fr.name || fr.address || '', self, kind: 'mail', text, x }, live && !m.flags?.has('\\Seen'));
    if (r && live && m.flags?.has('\\Seen')) kho.tinhLai(acc);
    if (r) ats.forEach((a, i) => { const name = a.filename || 'Tệp'; if (!a.content || (cut && i === ats.length - 1)) return this.tep.ghi(r, i, { name, size: a.size, st: 'lon' }); const d = this.tep.duong(`${r}-${i}`, ts, name); fs.writeFileSync(d, a.content, { mode: 0o600 }); this.tep.ghi(r, i, { path: d, name, mime: mimeOf(name) !== 'application/octet-stream' ? mimeOf(name) : a.contentType, size: a.size, st: 'ok' }); });
  }

  async gui(conv, { text, tep = [] }) {
    const c = this.cfg; if (!c?.smtp) throw new Error('Hộp mail này chưa có máy chủ gửi');
    const m = this.kho.q("SELECT x,self,ts,who FROM msg WHERE conv=? AND kind='mail' ORDER BY ts DESC LIMIT 1").get(conv); if (!m) throw new Error('Không có thư để trả lời');
    const x = JSON.parse(m.x), nm = (await import('nodemailer')).default, auth = c.rt ? { type: 'OAuth2', user: c.user, accessToken: await this.token(c) } : { user: c.user, pass: c.pass };
    const t = nm.createTransport({ host: c.smtp, port: c.sport, secure: c.sport === 465, requireTLS: c.sport !== 465, auth });
    const to = m.self ? x.to : [x.rt || x.from], sub = /^re:/i.test(x.sub) ? x.sub : `Re: ${x.sub}`;
    await t.sendMail({ from: c.user, to, subject: sub, text, attachments: tep.map(t => ({ filename: t.name, path: t.path })), inReplyTo: x.mid, references: [...(x.refs || []), x.mid].join(' ') });
    if (this.x?.usable) setTimeout(() => this.x?.emit?.('exists'), 3000).unref?.();
  }
  dungLai() { this.tat = true; this.lan = null; this.lanMS = null; try { this.x?.close(); } catch { /* đã đóng */ } }
  ngat() { this.dungLai(); this.luu(null); this.at = null; this.dat({ st: 'chua' }); }
  khoiDong() { if (this.cfg) this.chay(); }
}
