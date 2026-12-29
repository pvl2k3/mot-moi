// Gửi ảnh gốc cho nick có zCloud: điểm ảnh không đổi, đúng tin is_original, nhiều ảnh, chú thích, nhắc tên; Zalo không nhận thì tin vẫn đi ở dạng HD và không bị lặp. Chạy cả nick QR và nick do bot giữ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { dung } from '../server.mjs';
import { CHO_ANH, xemAnh } from '../lib/rieng-anh.mjs';
import { docTin } from '../lib/norm.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { anhBot, moCong, thuVienBot } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const H = { 'content-type': 'application/json', 'x-mm': '1' }; let A, B, C, U, ck, data, z1, z2; const nk = [], CHO = [CHO_ANH];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const len = async (ten, b) => { const r = await fetch(`${U}/api/tailen?ten=${encodeURIComponent(ten)}`, { method: 'POST', headers: { cookie: ck, 'x-mm': '1', 'content-type': 'application/octet-stream' }, body: b }); assert.equal(r.status, 200); return (await r.json()).id; };
const NICK = [['nick QR', () => z2, 'z2:0:40001', 'z2:1:88001', 'z2'], ['nick do bot giữ', () => z1, 'z1:0:900', 'z1:1:901', 'z1']];
const dem = (z, d) => z.lenh.filter(l => l[0].endsWith(d)).length, cuoiDong = conv => A.kho.q('SELECT kind,text,x FROM msg WHERE conv=? ORDER BY r DESC LIMIT 1').get(conv);
/** Gửi rồi đợi xong; trả về các ảnh tới nơi và các lệnh đã gọi */
const gui = async (z, conv, o) => { z.S.anhLen = []; const k = z.lenh.length, g = await goi('gui', { id: conv, ...o }); assert.equal(g.st, 200, JSON.stringify(g.j)); const st = await doi(() => { const s = A.kho.q('SELECT st,err FROM gui WHERE id=?').get(g.j.id); return ['xong', 'loi'].includes(s?.st) && s; }); assert.equal(st.st, 'xong', st.err); return { anh: z.S.anhLen, lenh: z.lenh.slice(k), duong: z.lenh.slice(k).map(l => l[0].split('/').slice(3).join('/')) }; };

/* ảnh thử: nhiều chi tiết để tệp to hơn một khúc 1 MB */
const ve = (w, h) => { const c = createCanvas(w, h), x = c.getContext('2d'), d = x.createImageData(w, h); crypto.randomFillSync(d.data); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; x.putImageData(d, 0, 0); x.fillStyle = '#c00'; x.fillRect(0, 0, w / 2, h / 4); return c; };
const jpeg = (w, h) => ve(w, h).toBuffer('image/jpeg', 92), png = (w, h) => ve(w, h).toBuffer('image/png');
/** Gắn Exif có chiều xoay và nơi chụp vào ảnh JPEG */
const coExif = (b, xoay, le = false) => { const u16 = n => { const x = Buffer.alloc(2); le ? x.writeUInt16LE(n) : x.writeUInt16BE(n); return x; }, u32 = n => { const x = Buffer.alloc(4); le ? x.writeUInt32LE(n) : x.writeUInt32BE(n); return x; }; const o = (t, k, n, v) => Buffer.concat([u16(t), u16(k), u32(n), v]), t = Buffer.concat([Buffer.from(le ? 'II' : 'MM'), u16(42), u32(8), u16(2), o(0x10f, 2, 9, u32(38)), o(0x112, 3, 1, Buffer.concat([u16(xoay), u16(0)])), u32(0), Buffer.from('GPS-10.77\0')]), e = Buffer.concat([Buffer.from('Exif\0\0'), t]), h = Buffer.alloc(4); h.writeUInt16BE(0xffe1); h.writeUInt16BE(e.length + 2, 2); return Buffer.concat([b.subarray(0, 2), h, e, b.subarray(2)]); };
const diem = async b => { const i = await loadImage(b), c = createCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); return crypto.createHash('md5').update(x.getImageData(0, 0, i.width, i.height).data).digest('hex') + `${i.width}x${i.height}`; };
const pngChu = b => { const d = Buffer.from('tEXtSoftware\0May anh cua toi'), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length - 4); c.writeUInt32BE(zlib.crc32(d)); return Buffer.concat([b.subarray(0, 33), n, d, c, b.subarray(33)]); };

before(async () => {
  const b = await anhBot(); if (b.CHO_ANH !== CHO_ANH) CHO.push(b.CHO_ANH); for (const c of CHO) Object.assign(c, { link: [30, 30, 40], lai: 5, xem: [0, 15, 20, 25] });
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z1 = await zaloGia({ zcloud: 0, toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '555', tv: ['555', '900'], cai: {} } }, ...(thuVienBot ? { thuVien: thuVienBot } : {}) }); z2 = await zaloGia({ zcloud: 0, nguoi: { 40001: 'An Vật Tư' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: x => nk.push(x), hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true });
  await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.nick.z1?.muc?.mb === 1024 && A.nick.z2.muc?.mb === 1024);
});
after(async () => { await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('đọc cỡ ảnh: bỏ nơi chụp, giữ chiều xoay, điểm ảnh không đổi', async () => {
  const j = jpeg(300, 200); assert.deepEqual([xemAnh(j).w, xemAnh(j).h], [300, 200]); assert.ok(xemAnh(j).b.equals(j));
  for (const le of [true, false]) for (const x of [1, 3, 6, 8]) { const c = coExif(j, x, le), r = xemAnh(c); assert.equal(r.b.indexOf('GPS-10.77'), -1); assert.deepEqual([r.w, r.h], x > 4 ? [200, 300] : [300, 200]); assert.equal(await diem(r.b), await diem(c)); assert.ok(r.b.subarray(-5000).equals(j.subarray(-5000))); if (x === 1) assert.ok(r.b.equals(j)); }
  const p = png(120, 90), t = pngChu(p); assert.deepEqual([xemAnh(t).w, xemAnh(t).h], [120, 90]); assert.ok(t.includes('May anh')); assert.ok(xemAnh(t).b.equals(p)); const w = ve(77, 55).toBuffer('image/webp', 90); assert.deepEqual([xemAnh(w).w, xemAnh(w).h], [77, 55]); assert.ok(xemAnh(w).b.equals(w));
  assert.equal(xemAnh(Buffer.from('không phải ảnh, chỉ là chữ thôi mà')), null); assert.equal(xemAnh(j.subarray(0, 60)), null); assert.equal(xemAnh(Buffer.alloc(3)), null); for (let i = 0; i < 400; i++) { const h = Buffer.from(coExif(j, 6)).subarray(0, 900); h[crypto.randomInt(2, h.length)] = crypto.randomInt(256); xemAnh(h); }
});
for (const [ten, z, nguoi, nhom, acc] of NICK) test(`${ten}: một ảnh có chú thích và nhắc tên đi bằng cổng ảnh gốc, nguyên từng byte`, async () => {
  assert.ok(nk.some(x => x.startsWith(`[${acc}] gửi ảnh gốc: được (gói zCloud 0`)), nk.join('\n')); const b = jpeg(1500, 1100); assert.ok(b.length > 2 ** 20, String(b.length)); const uid = nhom.startsWith('z1') ? '900' : '40001', T = nhom.startsWith('z1') ? 'Hoà' : 'An Vật Tư';
  const r = await gui(z(), nhom, { text: `Xem @${T} nhé`, tag: [{ uid, ten: T }], tep: [await len('Tủ điện.jpg', b)] }); assert.equal(r.anh.length, 1); const { p, b: toi, ten: tt } = r.anh[0]; assert.ok(toi.equals(b)); assert.match(tt, /Tủ điện\.jpg$/); assert.equal(p.jcp, '{"is_original":1}'); assert.equal(p.desc, `Xem @${T} nhé`); assert.equal(p.grid, nhom.split(':')[2]); assert.deepEqual([p.width, p.height], [1500, 1100]); assert.deepEqual(JSON.parse(p.mentionInfo), [{ pos: 4, uid, len: T.length + 1, type: 0 }]); assert.equal(p.hdSize, undefined); assert.match(p.oriUrl, /\/goc\//);
  assert.ok(!r.duong.some(d => /photo_original\/upload|sendmsg|sms/.test(d))); assert.ok(r.duong.filter(d => d === 'zcloud-upload/photo').length > 1); const m = cuoiDong(nhom); assert.equal(m.kind, 'photo'); assert.equal(JSON.parse(m.x).goc, 1); assert.ok(nk.some(x => x.startsWith(`[${acc}] đã gửi 1 ảnh gốc, đợi ảnh `)));
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: ảnh PNG gửi riêng một người, không chữ`, async () => {
  const b = png(700, 500), r = await gui(z(), nguoi, { tep: [await len('chụp màn hình.png', b)] }); assert.ok(r.anh[0].b.equals(b)); const p = r.anh[0].p; assert.equal(p.toid, nguoi.split(':')[2]); assert.equal(p.desc, ''); assert.match(p.normalUrl, /\/goc\//); assert.equal(p.isGroupLayout, undefined); assert.equal(p.jcp, '{"is_original":1}'); const l = r.lenh.find(x => /zcloud-upload/.test(x[0]))[1]; assert.equal(l.totalSize, b.length); assert.equal(l.toid, p.toid); assert.ok(l.imei);
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: nhiều ảnh kèm chữ và tệp thì chữ đi trước, ảnh chung một bộ đúng thứ tự, tệp đi sau`, async () => {
  const bs = [jpeg(400, 300), png(200, 210), jpeg(320, 330)], tep = []; for (const [i, b] of bs.entries()) tep.push(await len(`a${i}.${i === 1 ? 'png' : 'jpg'}`, b)); z().S.im = false;
  const r = await gui(z(), nhom, { text: 'Hình hiện trường', tep }); assert.equal(r.duong[0], 'sendmsg'); assert.equal(r.anh.length, 3); const s = r.anh.toSorted((a, b) => a.p.idInGroup - b.p.idInGroup); s.forEach((x, i) => { assert.ok(x.b.equals(bs[i])); assert.equal(x.p.idInGroup, i); assert.equal(x.p.totalItemInGroup, 3); assert.equal(x.p.isGroupLayout, 1); assert.equal(x.p.groupLayoutId, s[0].p.groupLayoutId); assert.equal(x.p.desc, ''); assert.equal(JSON.parse(x.p.extMsgProp).groupMediaMsg.groupLayoutId, x.p.groupLayoutId); }); assert.equal(new Set(s.map(x => x.p.clientId)).size, 3);
  const d = A.kho.q("SELECT kind,text,x FROM msg WHERE conv=? ORDER BY r DESC LIMIT 4").all(nhom).reverse(); assert.deepEqual(d.map(x => x.kind), ['text', 'photo', 'photo', 'photo']); assert.deepEqual(d.slice(1).map(x => JSON.parse(x.x).w), [400, 200, 320]); assert.ok(d.slice(1).every(x => JSON.parse(x.x).goc === 1));
});
for (const [ten, z, nguoi, nhom, acc] of NICK) test(`${ten}: Zalo trả link ảnh sau: báo qua đường nhận tin, hỏi lại mới có; không có link thì gửi HD`, async () => {
  const S = z().S, b = jpeg(300, 300); S.anhGoc.link = 'bao'; let r = await gui(z(), nguoi, { tep: [await len('x.jpg', b)] }); assert.equal(r.anh[0].p.jcp, '{"is_original":1}'); assert.match(r.anh[0].p.rawUrl, /\/goc\//); assert.ok(nk.some(x => x.startsWith(`[${acc}] đã gửi 1 ảnh gốc, link ảnh: báo sau, đợi ảnh `))); assert.equal(r.duong.filter(d => /zcloud/.test(d)).length, 1);
  S.anhGoc.link = 'hoi'; r = await gui(z(), nhom, { tep: [await len('x.jpg', b)] }); assert.equal(r.anh.length, 1); assert.ok(r.anh[0].b.equals(b)); assert.match(r.anh[0].p.oriUrl, /\/goc\//); assert.ok(nk.some(x => x.startsWith(`[${acc}] đã gửi 1 ảnh gốc, link ảnh: hỏi lại, đợi ảnh `)));
  S.anhGoc.link = 'im'; r = await gui(z(), nhom, { text: 'Kèm chữ', tep: [await len('x.jpg', b)] }); S.anhGoc.link = 'ngay'; assert.equal(r.anh.length, 1); assert.doesNotMatch(r.anh[0].p.jcp, /is_original/); assert.equal(r.anh[0].p.desc, 'Kèm chữ'); assert.ok(nk.some(x => x.startsWith(`[${acc}] ảnh đi ở dạng HD: ảnh gốc không tải lên được: Zalo nhận đủ ảnh nhưng không trả link`))); assert.equal(JSON.parse(cuoiDong(nhom).x).goc, undefined);
});
for (const [ten, z, nguoi, nhom, acc] of NICK) test(`${ten}: máy chủ ảnh báo 409 thì đợi xem được mới gửi tin; đợi mãi không được thì tin vẫn đi`, async () => {
  const S = z().S, b = jpeg(300, 300), n0 = nk.length; S.anhGoc.chuaXem = 2; let r = await gui(z(), nguoi, { tep: [await len('d.jpg', b)] }); const d = r.lenh.map(l => l[0].split('/').at(-1)); assert.equal(r.anh.length, 1); assert.deepEqual(d.filter(x => ['xemAnh', 'send'].includes(x)), ['xemAnh', 'xemAnh', 'xemAnh', 'send']); assert.equal(r.lenh.find(l => l[0] === 'xemAnh')[1].range, 'bytes=0-0'); assert.match(nk.slice(n0).find(x => x.includes('đã gửi 1 ảnh gốc')), new RegExp(`^\\[${acc}\\] đã gửi 1 ảnh gốc, đợi ảnh \\d+ ms$`));
  S.anhGoc.chuaXem = 99; const n1 = nk.length; r = await gui(z(), nhom, { tep: [await len('d1.jpg', b), await len('d2.jpg', b)] }); S.anhGoc.chuaXem = 0; assert.equal(r.anh.length, 2); assert.ok(r.anh.every(x => x.b.equals(b))); assert.match(nk.slice(n1).find(x => x.includes('đã gửi 2 ảnh gốc')), /máy chủ ảnh chưa cho xem lúc gửi/);
});
for (const [ten, z, nguoi, nhom, acc] of NICK) test(`${ten}: rớt mạng thì gửi lại khúc đó; Zalo từ chối thì đi HD, không mất và không lặp tin; từ chối 3 lần liền thì nghỉ`, async () => {
  const S = z().S, b = jpeg(1500, 1100); S.anhGoc.hong = (k, l) => (k === 2 && l < 3 ? 'mang' : undefined); let r = await gui(z(), nhom, { tep: [await len('r.jpg', b)] }); assert.ok(r.anh[0].b.equals(b)); assert.equal(r.anh[0].p.jcp, '{"is_original":1}');
  S.anhGoc.hong = null; S.anhGoc.tinHong = true; r = await gui(z(), nhom, { text: 'Hai tấm', tep: [await len('1.jpg', b), await len('2.jpg', jpeg(200, 200))] }); assert.equal(r.duong.filter(d => d === 'sendmsg').length, 1); assert.equal(r.anh.length, 2); assert.ok(r.anh.every(x => !/is_original/.test(x.p.jcp))); r = await gui(z(), nhom, { text: 'Một tấm', tep: [await len('1.jpg', b)] }); S.anhGoc.tinHong = false; assert.equal(r.anh.length, 1); assert.equal(r.anh[0].p.desc, 'Một tấm'); assert.ok(nk.some(x => x.startsWith(`[${acc}] ảnh đi ở dạng HD: Zalo từ chối tin ảnh gốc`)));
  r = await gui(z(), nguoi, { tep: [await len('ok.jpg', b)] }); assert.equal(r.anh[0].p.jcp, '{"is_original":1}'); // đi được một lần thì đếm lại từ đầu
  S.anhGoc.hong = () => 221; for (let i = 0; i < 3; i++) { r = await gui(z(), nguoi, { tep: [await len('t.jpg', b)] }); assert.equal(r.anh.length, 1); assert.ok(r.duong.some(d => /zcloud/.test(d))); assert.ok(!/is_original/.test(r.anh[0].p.jcp)); } S.anhGoc.hong = null; assert.ok(nk.some(x => /Zalo từ chối ảnh gốc: .*mã 221/.test(x)));
  r = await gui(z(), nguoi, { tep: [await len('t.jpg', b)] }); assert.equal(r.anh.length, 1); assert.ok(!r.duong.some(d => /zcloud/.test(d))); assert.ok(nk.some(x => x.startsWith(`[${acc}] ảnh đi ở dạng HD: Zalo vừa từ chối ảnh gốc 3 lần`))); assert.ok(dem(z(), 'hoiGoi') >= 3);
});
for (const [ten, z, nguoi, nhom, acc] of NICK) test(`${ten}: ảnh nặng quá mức Zalo cho gửi thì đi ở dạng tệp, ảnh nhẹ vẫn là ảnh`, async () => {
  const S = z().S, to = jpeg(1500, 1100), nho = jpeg(200, 200), tepMoi = k => [...S.tepLen.values()].slice(k), dongCuoi = (conv, n) => A.kho.q('SELECT kind,text FROM msg WHERE conv=? ORDER BY r DESC LIMIT ?').all(conv, n).reverse().map(m => [m.kind, m.text]); assert.ok(to.length > 1e6 && nho.length < 1e6); S.nangAnh = 1;
  try {
    for (const [conv, tag] of [[nguoi], [nhom]]) {
      let k = S.tepLen.size, r = await gui(z(), conv, { text: 'Kèm chữ', tep: [await len('to.jpg', to)] }); assert.equal(r.anh.length, 0); assert.deepEqual(tepMoi(k).map(f => [f.p.fileName, f.p.totalSize]), [['to.jpg', to.length]]); assert.deepEqual(dongCuoi(conv, 2), [['text', 'Kèm chữ'], ['file', 'to.jpg']]); assert.equal(r.duong.filter(d => /^(sendmsg|sms)$/.test(d)).length, 1);
      k = S.tepLen.size; r = await gui(z(), conv, { text: 'Ba thứ', tep: [await len('nhe.jpg', nho), await len('nang.jpg', to), await len('bang.zip', Buffer.from('zip'))] }); assert.deepEqual(r.anh.map(a => a.ten), ['nhe.jpg']); assert.deepEqual(tepMoi(k).map(f => f.p.fileName), ['nang.jpg', 'bang.zip']); assert.deepEqual(dongCuoi(conv, 4), [['text', 'Ba thứ'], ['photo', ''], ['file', 'nang.jpg'], ['file', 'bang.zip']]);
      k = S.tepLen.size; const n = (S.gifLen || []).length; r = await gui(z(), conv, { tep: [await len('dong.gif', Buffer.concat([Buffer.from('GIF89a'), Buffer.from([4, 0, 3, 0]), crypto.randomBytes(1.2e6)]))] }); assert.equal((S.gifLen || []).length, n); assert.deepEqual(tepMoi(k).map(f => f.p.fileName), ['dong.gif']); assert.deepEqual(dongCuoi(conv, 1), [['file', 'dong.gif']]);
    }
    assert.ok(nk.some(x => x.startsWith(`[${acc}] 1 ảnh nặng quá mức Zalo cho gửi (`)));
  } finally { S.nangAnh = 0; const { batDauAnh } = z() === z1 ? await anhBot() : await import('../lib/rieng-anh.mjs'); batDauAnh(z().api); }
});
for (const [ten, z, nguoi, nhom, acc] of NICK) test(`${ten}: tin Zalo dội về quyết định nhãn ảnh gốc`, async () => {
  const conv = A.kho.conv(nhom); for (const [goc, mong] of [[1, 1], [undefined, undefined]]) { const id = String(80000 + (goc || 0)); A.nick[acc].ghi(nhom, id, { kind: 'photo', text: `nhãn ${goc}`, x: { w: 5, h: 5, goc: 1 } }); const t = docTin({ title: `nhãn ${goc}`, href: 'https://photo-stal-9.zdn.vn/a.jpg', params: JSON.stringify({ width: 5, height: 5, ...(goc ? { is_original: goc } : {}) }) }, 'chat.photo'); A.nick[acc].khopTam(`${acc}:${id}`, nhom, t, Date.now()); assert.equal(JSON.parse(cuoiDong(conv.id).x).goc, mong); }
});
test('nick không có zCloud thì gửi HD như cũ, không thử ảnh gốc; mua gói rồi thì tự nhận ra; không hỏi được gói thì gửi HD', async () => {
  const z = await zaloGia({ zcloud: -1, nguoi: { 1: 'A' } }), { themRieng } = await import('../lib/rieng.mjs'); themRieng(z.api); const f = path.join(data, 'mot.jpg'), b = jpeg(300, 200); fs.writeFileSync(f, b); const tin = { msg: 'chữ', attachments: [f] }, cu = CHO_ANH.hoi, gui = () => z.api.mmGuiAnh({ tin, id: '1', nhom: false });
  assert.deepEqual(await z.api.mmMucAnh(), { goc: false, goi: -1, bat: 1, may: true, mb: 100 }); let r = await gui(); assert.equal(r.goc, false); assert.equal(r.ly, undefined); assert.ok(r.attachment[0].msgId); assert.equal(dem(z, 'zcloud-upload/photo'), 0); assert.equal(dem(z, 'hoiGoi'), 1); assert.match(z.S.anhLen[0].p.jcp, /convertible/);
  z.S.goi = 0; r = await gui(); assert.equal(r.goc, false); CHO_ANH.hoi = 0; try { r = await gui(); } finally { CHO_ANH.hoi = cu; } assert.equal(r.goc, true); assert.equal((await z.api.mmMucAnh()).goi, 0); assert.ok(z.S.anhLen.at(-1).b.equals(b)); assert.equal(dem(z, 'hoiGoi'), 2);
  for (const g of [69, 100]) { const y = await zaloGia({ zcloud: g, nguoi: { 1: 'A' } }); themRieng(y.api); assert.equal((await y.api.mmMucAnh()).goc, false); }
  const h = await zaloGia({ zcloud: 0, nguoi: { 1: 'A' } }); themRieng(h.api); h.S.anhGoc.hongGoi = true; const m = await h.api.mmMucAnh(); assert.equal(m.goc, false); assert.equal(m.goi, null); assert.match(m.loi, /mã -205/); r = await h.api.mmGuiAnh({ tin, id: '1', nhom: false }); assert.equal(r.goc, false); assert.match(r.ly, /chưa biết nick có gói/); assert.equal(h.S.anhLen.length, 1); assert.equal(dem(h, 'hoiGoi'), 1);
});
for (const [ten, z, , nhom] of NICK) test(`${ten}: gọi thẳng như bot Telegram: trích dẫn, bộ có cả video, tin không có ảnh, ảnh không đọc được`, async () => {
  const api = z().api, S = z().S, id = nhom.split(':')[2], f = path.join(data, 'q.jpg'), v = path.join(data, 'v.txt'), hong = path.join(data, 'h.jpg'), b = jpeg(300, 200); if (!api.mmGuiAnh) return; fs.writeFileSync(f, b); fs.writeFileSync(v, 'nội dung'); fs.writeFileSync(hong, 'không phải ảnh nhưng đuôi là jpg thôi');
  { const { batDauAnh } = z() === z1 ? await anhBot() : await import('../lib/rieng-anh.mjs'); batDauAnh(api); } S.anhLen = []; S.im = true; S.ghepLau = 1;
  const quote = { content: 'tin cũ', msgType: 'webchat', uidFrom: '900', msgId: '1', cliMsgId: '2', ts: '3', ttl: 0 }; let k = z().lenh.length, r = await api.mmGuiAnh({ tin: { msg: 'trả lời', attachments: [f], quote }, id, nhom: true }); assert.equal(r.goc, true); assert.ok(r.message.msgId && r.attachment[0].msgId); assert.deepEqual(z().lenh.slice(k).map(l => l[0].split('/').at(-1)), ['getCloudViewerKey', 'hoiGoi', 'photo', 'xemAnh', 'quote', 'send']); assert.equal(S.anhLen[0].p.desc, '');
  k = z().lenh.length; r = await api.mmGuiAnh({ tin: { msg: 'không ảnh' }, id, nhom: true }); assert.ok(r.message.msgId); assert.equal(z().lenh.length, k + 1);
  S.im = false; const hen = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...a) => { const t = hen(f, ms, ...a); if (ms > 6e4) t.unref(); return t; }; /* zca-js để lại hẹn giờ 5 phút sau mỗi tệp */ try { r = await api.mmGuiAnh({ tin: { msg: '', attachments: [v, f] }, id, nhom: true }); } finally { globalThis.setTimeout = hen; } assert.equal(r.attachment.length, 2); assert.ok(r.attachment.every(x => x?.msgId), JSON.stringify(r)); assert.ok(r.attachment[0].msgId > r.attachment[1].msgId); assert.equal(r.goc, true);
  S.anhLen = []; await assert.rejects(async () => { const x = await api.mmGuiAnh({ tin: { msg: '', attachments: [path.join(data, 'khongco.jpg')] }, id, nhom: true }); return x; });
});
