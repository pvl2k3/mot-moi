// Đánh thức app qua Google thật, cho máy chủ giả: Web Push (RFC 8291, RFC 8292) với một cặp khoá tạo mới mỗi lần chạy. Máy ảo có dịch vụ Google Play thì nhận được, không cần tài khoản nào.
import crypto from 'node:crypto';

const un = s => Buffer.from(String(s || ''), 'base64url'), ma = o => Buffer.from(JSON.stringify(o)).toString('base64url'), rut = (muoi, goc, tin, n) => Buffer.from(crypto.hkdfSync('sha256', goc, muoi, tin, n));
const KHOA = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), J = KHOA.publicKey.export({ format: 'jwk' });
/** Khoá công khai của máy chủ giả, app đưa cho Google lúc xin địa chỉ */
export const CONG = Buffer.concat([Buffer.from([4]), un(J.x), un(J.y)]).toString('base64url');

/** Mã hoá một tin cho một máy, kiểu aes128gcm, một khúc */
export const kin = (chu, { p256dh, auth }) => {
  const e = crypto.createECDH('prime256v1'); e.generateKeys(); const minh = e.getPublicKey(), kia = un(p256dh), muoi = crypto.randomBytes(16), goc = rut(un(auth), e.computeSecret(kia), Buffer.concat([Buffer.from('WebPush: info\0'), kia, minh]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', rut(muoi, goc, 'Content-Encoding: aes128gcm\0', 16), rut(muoi, goc, 'Content-Encoding: nonce\0', 12)), dau = Buffer.alloc(5); dau.writeUInt32BE(4096); dau[4] = 65;
  return Buffer.concat([muoi, dau, minh, c.update(chu), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
};
/** Đưa Google chuyển một tin. Trả về mã HTTP, 0 là không nối được. */
export async function gui(may, tin, { song = 30, gap = 'high' } = {}) {
  const t = `${ma({ typ: 'JWT', alg: 'ES256' })}.${ma({ aud: new URL(may.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'mailto:thu@example.com' })}`, ky = crypto.sign('sha256', Buffer.from(t), { key: KHOA.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  try { const r = await fetch(may.endpoint, { method: 'POST', headers: { authorization: `vapid t=${t}.${ky}, k=${CONG}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(song), urgency: gap }, body: kin(JSON.stringify(tin), may.keys), signal: AbortSignal.timeout(15_000) }); await r.arrayBuffer(); return r.status; } catch { return 0; }
}
