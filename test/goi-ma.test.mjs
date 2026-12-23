// Đối chiếu từng byte với bộ mẫu của dự án zcall-web (BSD-3, xem NOTICE)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as G from '../lib/goi-ma.mjs';

const M = JSON.parse(fs.readFileSync(new URL('./goi/mau-zcall.json', import.meta.url))), h = b => Buffer.from(b).toString('hex'), x = k => Buffer.from(M[k], 'hex');
test('khoá của cuộc gọi', () => { const k = G.taoKhoa(M.sessId); assert.equal(h(k.ma), M.enc); assert.equal(h(k.tem), M.auth); assert.equal(h(k.muoi), M.salt); assert.equal(G.taoKhoa('ngắn'), null); });
test('đầu gói tiếng', () => { assert.equal(h(G.dauRtp(65534, 123456, 111111111, 42)), M.rtpHeader); assert.equal(h(G.dauRtp(1, 0, 7, 0)), M.rtpHeaderRoc1); });
test('khoá và mở gói tiếng', () => {
  const k = G.taoKhoa(M.sessId), p = G.dongTieng(k, x('rtpHeader'), x('opus'), 65534, 111111111, 0); assert.equal(h(p), M.protected); assert.equal(h(G.dongTieng(k, x('rtpHeaderRoc1'), x('opus'), 1, 7, 1)), M.protectedRoc1);
  const u = G.moTieng(k, p, 0); assert.equal(h(u.than), M.opus); assert.deepEqual([u.seq, u.ssrc, u.pt], [65534, 111111111, 112]); assert.equal(G.moTieng(k, x('protectedRoc1'), 0), null); const xau = Buffer.from(p); xau[xau.length - 1] ^= 1; assert.equal(G.moTieng(k, xau, 0), null); assert.equal(G.moTieng(k, p.subarray(0, 25), 0), null);
});
test('gói điều khiển', () => {
  const phien = M.sessId; assert.equal(h(G.goiXin({ goi: true, minh: 111111111, ho: 222222222, so: 1789515753, phien })), M.initCaller); assert.equal(h(G.goiXin({ goi: false, minh: 222222222, ho: 111111111, so: 846700124, phien })), M.initCallee);
  assert.equal(h(G.goiPing(111111111, 0xdeadbeef, phien)), M.ping); assert.equal(h(G.goiHet(111111111, 0x01020304, 1789515753)), M.endCall); assert.equal(h(G.goiChuyen(5, 6, 7, 10, G.thanNhan(49))), M.reqFwdStatus); assert.equal(h(G.goiChuyen(5, 6, 0, 8, G.THAN_DAU)), M.reqFwd8); assert.equal(h(G.goiMedia(3, 0xa1b2c3d4, Buffer.from([1, 2]))), M.media);
});
test('đọc câu trả lời của máy chủ', () => { const p = M.initReplyParsed, r = G.docGoi(x('initReply')); assert.deepEqual(r, { k: 'vao', loi: 0, so: p.callId, ve: p.serverToken, diaChi: p.publicAddr }); const b = x('initReply'); b.writeUInt32LE(9, 21); assert.equal(G.docGoi(b).loi, 9); for (let n = 0; n < 40; n++) G.docGoi(x('initReply').subarray(0, n)); assert.equal(G.docGoi(Buffer.alloc(0)), null); });
test('gói báo chất lượng', () => {
  const den = new Map([[1000, 40000], [1001, 40020], [1003, 40100], [1004, 40101], [1010, 45000], [1011, 30000]]); assert.equal(h(G.goiGioToi(111, 222, 1000, 1011, den, 7)), M.twcc);
  assert.equal(h(G.goiRR(111, [{ ssrc: 222, phan: 12, mat: -3, cao: 70000, rung: 55, lsr: 0x12345678, dlsr: 99 }])), M.rr); assert.equal(h(G.goiSDES(111)), M.sdes); assert.equal(h(G.goiSR(111, 1796143029992, 5, 6, 7)), M.srNoNtp); assert.equal(G.soChung(x('rtpHeader')), M.twSeq);
});
test('theo dõi gói tới: mất gói, quay vòng, báo giờ tới', () => {
  const T = new G.TheoDoi(5), goi = i => G.dauRtp((65500 + i) & 0xffff, i * 320, 9, (65530 + i) & 0xffff); let t = 1e12; for (let i = 0; i < 100; i++) { t += 20; if (i % 10 !== 3) T.tieng(goi(i), t); } const [k] = T.khoi(t);
  assert.equal(k.ssrc, 9); assert.equal(k.mat, 10); assert.equal(k.cao, 65500 + 99); assert.equal(k.phan, Math.floor(10 * 256 / 100)); assert.equal(k.rung, 0); const [g, ...du] = T.gioToi(); assert.equal(du.length, 0); assert.equal(g.readUInt16BE(12), 65530); assert.equal(g.readUInt16BE(14), 100); assert.deepEqual(T.gioToi(), []);
  T.bao(G.goiSR(9, t, 0, 0, 0), t); assert.equal(T.khoi(t + 500)[0].dlsr, 32768); assert.equal(T.baoCao(t, 1, 2, 3).length, 28 + 24 + 12); T.bao(Buffer.from([0x80, 200]), t); T.bao(Buffer.from([0x80, 200, 0, 0]), t);
});
test('số vòng của số thứ tự', () => { const v = new G.Vong(); v.nhan(65535, 0); assert.equal(v.doan(0), 1); v.nhan(0, 1); assert.equal(v.doan(65535), 0); v.nhan(65535, 0); assert.equal(v.roc, 1); });
