// Thông báo đẩy: báo lên máy tính hay điện thoại cả khi đã đóng app. Nội dung mã hoá riêng cho từng máy (RFC 8291),
// Google, Apple, Mozilla, Microsoft chỉ chuyển hộ chứ không đọc được. Máy nào tự bật thì máy đó mới nhận.
import crypto from 'node:crypto';

const LOI = (st, m) => Object.assign(new Error(m), { st });
const un = s => Buffer.from(String(s || ''), 'base64url'), hkdf = (muoi, goc, tin, n) => Buffer.from(crypto.hkdfSync('sha256', goc, muoi, tin, n));
/** Chỉ nhận địa chỉ của mấy dịch vụ đẩy có thật, để không ai mượn máy chủ gọi tới chỗ khác */
const NOI = /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)\/[\x21-\x7e]+$/;

/** Mã hoá một tin cho một máy, kiểu aes128gcm. o chỉ dùng để kiểm bằng ví dụ có sẵn trong RFC. */
export const goiKin = (chu, { p256dh, auth }, o = {}) => {
  const e = crypto.createECDH('prime256v1'); if (o.rieng) e.setPrivateKey(o.rieng); else e.generateKeys(); const minh = e.getPublicKey(), kia = un(p256dh), muoi = o.muoi || crypto.randomBytes(16);
  const goc = hkdf(un(auth), e.computeSecret(kia), Buffer.concat([Buffer.from('WebPush: info\0'), kia, minh]), 32), c = crypto.createCipheriv('aes-128-gcm', hkdf(muoi, goc, 'Content-Encoding: aes128gcm\0', 16), hkdf(muoi, goc, 'Content-Encoding: nonce\0', 12));
  const dau = Buffer.alloc(21); muoi.copy(dau); dau.writeUInt32BE(4096, 16); dau[20] = minh.length; return Buffer.concat([dau, minh, c.update(chu), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
};

/** Việc gắn với một trò chuyện đang ẩn: báo ra ngoài app thì không nói tên ai, không chép lời trong tin */
export const giauKin = (kho, v) => (v.conv && kho.q('SELECT kin FROM conv WHERE id=?').get(v.conv)?.kin ? { ...v, chu: v.r ? 'nhắc hẹn trong một trò chuyện đã ẩn' : v.chu, ten: undefined, tin: undefined, conv: '', r: 0 } : v);
export class Day {
  /** dangMo(phien): máy đó đang mở app thì trang tự báo, khỏi đẩy. che(phien, tin): máy đó đang khoá thì bớt nội dung đi. lienHe: địa chỉ liên hệ mà dịch vụ đẩy đòi phải có. */
  constructor({ kho, khoa, dangMo = () => false, che = (p, tin) => tin, log = console.log, goi = (u, o) => fetch(u, o), nghi = [5000, 30_000], lienHe = 'mailto:mot-moi@example.com' }) { Object.assign(this, { kho, khoa, dangMo, che, log, goi, nghi, lienHe }); }
  /** Cặp khoá của máy chủ, tạo một lần. Khoá riêng cất như mã đăng nhập Zalo. */
  cap() {
    if (this.k) return this.k; const c = this.kho.get('day.khoa'); let j = c && this.khoa.mo(c); if (!j) { j = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ format: 'jwk' }); this.kho.set('day.khoa', this.khoa.goi(j)); }
    return this.k = { rieng: crypto.createPrivateKey({ key: j, format: 'jwk' }), cong: Buffer.concat([Buffer.from([4]), un(j.x), un(j.y)]).toString('base64url') };
  }
  ve(ep) { const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), k = this.cap(), t = `${b({ typ: 'JWT', alg: 'ES256' })}.${b({ aud: new URL(ep).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: typeof this.lienHe === 'function' ? this.lienHe() : this.lienHe })}`; return `vapid t=${t}.${crypto.sign('sha256', Buffer.from(t), { key: k.rieng, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${k.cong}`; }
  /** Một máy bật thông báo. Gửi thử ngay, dịch vụ đẩy nhận mới tính là bật. thu=false: máy đã bật từ trước, chỉ ghi lại phiên mới. */
  async dang(phien, b, thu = true) {
    const ep = String(b?.endpoint || ''), p = String(b?.keys?.p256dh || ''), a = String(b?.keys?.auth || ''); if (ep.length > 1000 || !NOI.test(ep) || un(p).length !== 65 || un(p)[0] !== 4 || un(a).length !== 16) throw LOI(400, 'Trình duyệt này không nhận thông báo đẩy được');
    if (thu) { const r = await this.mot({ ep, p, a }, { t: 'Đã bật thông báo', b: 'Đóng app thì tới giờ nhắc việc vẫn hiện ở đây.', u: 'viec', k: 'thu' }); if (r !== 'ok') throw LOI(502, 'Dịch vụ thông báo của trình duyệt chưa nhận, thử lại sau.'); }
    this.kho.q('INSERT INTO day(ep,phien,p,a,ts) VALUES(?,?,?,?,?) ON CONFLICT(ep) DO UPDATE SET phien=excluded.phien,p=excluded.p,a=excluded.a').run(ep, phien, p, a, Date.now()); return { ok: true };
  }
  bo(ep) { this.kho.q('DELETE FROM day WHERE ep=?').run(String(ep || '')); return { ok: true }; }
  /** Trả về ok, het (máy đó đã gỡ), sai (dịch vụ chê, gửi lại cũng vậy) hoặc hong (thử lại được). gap: high là đánh thức máy đang ngủ. doi: đợi dịch vụ đẩy trả lời tối đa chừng này mili giây. */
  async mot(d, tin, song = 43200, gap = 'high', doi = 20_000) {
    let r; try { r = await this.goi(d.ep, { method: 'POST', headers: { authorization: this.ve(d.ep), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(song), urgency: gap }, body: goiKin(JSON.stringify(tin), { p256dh: d.p, auth: d.a }), signal: AbortSignal.timeout(doi) }); } catch (e) { this.log(`[đẩy] ${new URL(d.ep).host}: ${e.cause?.code || e.name}`); return 'hong'; }
    if (r.ok) return 'ok'; this.log(`[đẩy] ${new URL(d.ep).host}: ${r.status}`); return [404, 410].includes(r.status) ? 'het' : r.status >= 400 && r.status < 429 ? 'sai' : 'hong';
  }
  /** Chỉ cho trình duyệt. App Android nhận bằng đường riêng, xem day-app.mjs.
   *  tin = { t: tiêu đề, b: nội dung, u: chỗ mở ra, k: thẻ để tin sau thay tin trước, nv: mã việc }. Máy đã đăng xuất thì không gửi. song: dịch vụ đẩy giữ hộ bao nhiêu giây khi máy đang tắt. con(): còn đáng gửi nữa không, hỏi trước mỗi lần thử lại. */
  async gui(tin, { song, con = () => true, loc = null, rieng = null } = {}) { // loc(địa chỉ): chỉ gửi cho những máy này. rieng(máy): nội dung riêng của từng máy
    const { kho } = this; tin = { ...tin, t: String(tin.t).slice(0, 200), b: String(tin.b || '').slice(0, 900) }; kho.q('DELETE FROM day WHERE phien NOT IN (SELECT id FROM phien)').run(); let n = 0;
    await Promise.all(kho.q("SELECT ep,phien,p,a FROM day WHERE app=''").all().filter(d => !this.dangMo(d.phien) && (!loc || loc(d.ep))).map(async d => { const tn = rieng ? rieng(d) : tin; tn.t = String(tn.t).slice(0, 200); tn.b = String(tn.b || '').slice(0, 900); for (let i = 0; !this.dung && con(); i++) { const r = await this.mot(d, this.che(d.phien, tn), song); if (r === 'ok') { n++; return; } if (this.dung) return; if (r === 'het') return void kho.q('DELETE FROM day WHERE ep=?').run(d.ep); if (r === 'sai' || i >= this.nghi.length) return; await new Promise(ok => setTimeout(ok, this.nghi[i]).unref?.()); } })); return n;
  }
  viec(v) { v = giauKin(this.kho, v); return this.gui({ t: `Tới giờ: ${v.chu}`, b: [v.ghi, v.ten && `Từ ${v.ten}${v.tin ? `: ${v.tin}` : ''}`].filter(Boolean).join('\n'), u: v.conv ? `tin-${v.conv}${v.r ? `~${v.r}` : ''}` : 'viec', k: `nv${v.id}`, nv: v.id }); }
}
