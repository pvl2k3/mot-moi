/* Nút kết bạn theo đúng quan hệ thật trên Zalo, và ảnh đại diện mở được bản to để tải về, sao chép */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { dung } from '../server.mjs';
import { AnhTo, vua240 } from '../lib/anhto.mjs';
import { Kem } from '../lib/kem.mjs';
import { quanHeZ } from '../lib/zalo-nhom.mjs';
import { botGia, claudeGia } from './gia.mjs';
import { moCong } from './gia-cong.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const hinh = async (w, h = w) => { const c = createCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2); return c.encode('jpeg', 90); };
const NHO = 'https://s120-ava-talk.zadn.vn/9/40050.jpg?key=k1&time=1', VUA = NHO.replace('s120', 's240'), GOC = 'https://ava-full.zadn.vn/40050-goc.jpg', AVA = '/api/social/profile/avatar', TT = '/api/social/friend/getprofiles/v2', QHE = '/api/friend/reqstatus';
/** WEB: địa chỉ → ảnh, để trống là không có. DA: những địa chỉ đã tải */
const WEB = {}, DA = [], fetchFn = async u => { DA.push(String(u)); const b = WEB[u]; return b ? new Response(b, { headers: { 'content-type': 'image/jpeg' } }) : new Response('không có', { status: 404 }); };
let A, U, ck, data, z, n; const log = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; }, lan = k => z.lenh.filter(l => l[0] === k).length, them = u => goi(`nguoi/them?acc=z2&uid=${u}`).then(r => r.j), to = id => goi(`nguoi/anhto?id=${encodeURIComponent(id)}`);

before(async () => {
  WEB[NHO] = await hinh(120); WEB[VUA] = await hinh(240); WEB[GOC] = await hinh(1080, 900); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '70000', tv: ['40001', '40050', '70000'], cai: {} } } }); Object.assign(z.S.nguoi, { 40050: 'Dũng Thầu Phụ' }); z.S.trang[40050] = { zaloName: 'Dũng', avatar: NHO, sdob: '12/05/1988' };
  A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: s => log.push(s), hoan: 0, nhip: 40, tep: { fetchFn }, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`; n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv('z2:1:88001')); await goi('set', { gui: true });
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('hai dấu của Zalo: is_requested là mình đã mời, is_requesting là họ đang mời; Zalo không trả lời thì không nói bừa', () => {
  // Hai dòng đầu chép đúng trả lời của Zalo thật ngày 29/12/2026 cho người trong danh sách "đã gửi" và danh sách "gửi tới mình"
  assert.deepEqual(quanHeZ({ addFriendPrivacy: 0, is_friend: 0, is_requested: 1, is_requesting: 0 }), { ban: false, daGui: true, moi: false });
  assert.deepEqual(quanHeZ({ addFriendPrivacy: 0, is_friend: 0, is_requested: 0, is_requesting: 1 }), { ban: false, daGui: false, moi: true });
  assert.deepEqual(quanHeZ({ is_friend: 1, is_requested: 0, is_requesting: 0 }), { ban: true, daGui: false, moi: false }); assert.equal(quanHeZ(null).chuaRo, true); assert.deepEqual(quanHeZ(null, true), { ban: true, daGui: false, moi: false });
});
test('gửi lời mời cho người lạ rồi mở lại bảng: thấy là mình đã mời; huỷ thì về chưa kết bạn; họ mời thì mới là đồng ý', async () => {
  let d = await them('40050'); assert.deepEqual([d.ban, d.daGui, d.moi], [false, false, false]); assert.equal((await goi('ban', { acc: 'z2', uid: '40050', viec: 'gui', loi: 'Chào' })).st, 200);
  d = await them('40050'); assert.deepEqual([d.ban, d.daGui, d.moi], [false, true, false]); d = (await goi('ban/nguoi', { acc: 'z2', uid: '40050' })).j; assert.deepEqual([d.daGui, d.moi], [true, false]);
  await goi('ban', { acc: 'z2', uid: '40050', viec: 'rut' }); d = await them('40050'); assert.deepEqual([d.ban, d.daGui, d.moi], [false, false, false]); z.S.xin[40050] = 'moi'; d = await them('40050'); assert.deepEqual([d.daGui, d.moi], [false, true]); delete z.S.xin[40050];
});
test('Zalo chặn vì hỏi nhiều: nói là chưa hỏi được, không báo thành "người này không cho xem"', async () => {
  z.S.xin[40050] = 'gui'; z.S.loi[TT] = { m: 'Vượt quá số request cho phép', ma: 221 }; let d = await them('40050'); assert.equal(d.thieu, 'nhieu'); assert.equal(d.daGui, true, 'quan hệ hỏi bằng đường khác nên vẫn đúng');
  delete z.S.loi[TT]; d = await them('40050'); assert.equal(d.thieu, undefined); assert.equal(d.sinh, '12/05/1988'); z.S.loi[QHE] = { m: 'lỗi', ma: 1 }; d = await them('40050'); assert.equal(d.chuaRo, true); assert.equal(d.daGui, false); delete z.S.loi[QHE]; delete z.S.xin[40050];
});

test('ảnh đại diện: Zalo chưa đưa bản gốc thì dùng bản 240, lần sau hỏi được thì đổi sang bản gốc', async () => {
  let r = await to('z2:u:40050'); assert.equal(r.st, 200, JSON.stringify(r.j)); assert.deepEqual([r.j.rong, r.j.cao, r.j.nho], [240, 240, true]); assert.equal(r.j.ten, 'Ảnh đại diện Dũng.jpg', 'tên Zalo thật, không phải tên gợi nhớ'); const k1 = r.j.k;
  z.S.anhTo = { 40050: GOC }; const l = lan(AVA); r = await to('z2:u:40050'); assert.equal(r.j.k, k1, 'vừa hỏi không được thì nghỉ một phút'); assert.equal(lan(AVA), l);
});
test('ảnh đại diện: có bản gốc thì mở, tải về, đọc lại đúng từng byte, và không hỏi Zalo lần hai', async () => {
  A.kho.setAnh('z2', 'u', '40050', NHO.replace('/9/', '/10/')); WEB[NHO.replace('/9/', '/10/')] = WEB[NHO]; const nay = Date.now; Date.now = () => nay() + 7e4; let r; try { r = await to('z2:u:40050'); } finally { Date.now = nay; }
  assert.deepEqual([r.j.rong, r.j.cao, r.j.nho], [1080, 900, undefined]); const { k } = r.j, l = lan(AVA), t = DA.length; assert.deepEqual(z.cuoi(AVA).fid, '40050');
  const f = await fetch(`${U}/f/k${k}/0?dl`, { headers: { cookie: ck } }); assert.equal(f.status, 200); assert.match(f.headers.get('content-disposition'), /^attachment; .*\.jpg/); assert.match(decodeURIComponent(f.headers.get('content-disposition')), /Ảnh đại diện Dũng\.jpg/); assert.ok(Buffer.from(await f.arrayBuffer()).equals(WEB[GOC]));
  assert.deepEqual((await (await fetch(`${U}/f/k${k}/0?co`, { headers: { cookie: ck } })).json()).xem, 'image'); assert.equal((await fetch(`${U}/v/k${k}`, { headers: { cookie: ck } })).headers.get('content-type'), 'image/jpeg'); assert.equal((await fetch(`${U}/f/k${k}/0`)).status, 401);
  assert.equal((await to('z2:u:40050')).j.k, k); assert.equal(lan(AVA), l); assert.equal(DA.length, t); assert.ok(log.some(s => /ảnh đại diện to: bản gốc 1080 x 900/.test(s)));
});
test('ảnh đại diện: mã sai, người chưa đặt ảnh, nhóm', async () => {
  for (const x of ['', 'z2:u:abc', '../../x', 'z2:x:1']) assert.equal((await to(x)).st, 400, x); assert.equal((await to('z2:u:40099')).st, 404); assert.equal((await fetch(`${U}/api/nguoi/anhto?id=z2:u:40050`)).status, 401);
  A.kho.setAnh('z2', 'g', '88001', 'https://ava-grp-talk.zadn.vn/a/360/n.jpg'); WEB['https://ava-grp-talk.zadn.vn/a/360/n.jpg'] = await hinh(1254); const r = await to('z2:g:88001'); assert.deepEqual([r.j.rong, r.j.nho, r.j.ten], [1254, undefined, 'Ảnh đại diện Nhóm Kho.jpg']);
});

test('AnhTo: tên tệp mang tên thật chứ không mang tên gợi nhớ; địa chỉ lạ, trang chữ thì bỏ; mọi đường hỏng thì báo thử lại', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), kem = new Kem({ dir: path.join(d, 'hoi'), log: () => {} }), goiL = [], P = { 'z1:u:1': NHO, 't1:u:2': 'tg:99', 'f1:u:3': 'me:5' }, W = { [NHO]: await hinh(120), [VUA]: await hinh(160) }, nhoTep = path.join(d, 'nho.jpg'); fs.writeFileSync(nhoTep, await hinh(150)); let full = async () => ({ full_avatar: 'https://xau.example.com/a.jpg', bk_full_avatar: '' }), tai = true;
  const kho = { q: () => ({ get: id => (P[id] ? { url: P[id] } : undefined) }), conv: () => null, ng: { tenThat: (a, u) => ({ 1: 'Lê Thật', 2: 'Tê Lê' }[u] || '') } }, tep = { choPhepFn: u => /zadn\.vn/.test(u), fetchFn: async u => { goiL.push(u); return W[u] ? new Response(W[u]) : new Response('x', { status: 404 }); }, layAnh: async () => (tai ? { path: nhoTep } : null) };
  const nick = { z1: { tt: { st: 'ok' }, api: { getFullAvatar: u => full(u) } }, t1: { taiAnh: async (id, u, lon) => hinh(lon ? 640 : 160) } }, X = new AnhTo({ kho, tep, kem, nick, log: () => {} });
  let r = await X.lay('z1:u:1'); assert.deepEqual([r.rong, r.nho, r.ten], [160, true, 'Ảnh đại diện Lê Thật.jpg']); assert.ok(!goiL.some(u => u.includes('xau.example')), 'không tải từ máy chủ lạ');
  X.nghi.clear(); full = async () => ({ full_avatar: 'http://ava-full.zadn.vn/x.jpg' }); W['https://ava-full.zadn.vn/x.jpg'] = Buffer.from('<html>lỗi</html>'); assert.equal((await X.lay('z1:u:1')).rong, 160); X.nghi.clear(); W['https://ava-full.zadn.vn/x.jpg'] = await hinh(700); assert.equal((await X.lay('z1:u:1')).rong, 700);
  P['z1:u:1'] = NHO.replace('/9/', '/11/'); X.nghi.clear(); let h = 0; full = async () => { h++; throw Object.assign(new Error('Vượt quá số request cho phép'), { code: 221 }); }; assert.equal((await X.lay('z1:u:1')).rong, 150, 'máy 240 không có thì dùng ảnh đang giữ'); P['z1:u:4'] = NHO.replace('/9/', '/12/'); await X.lay('z1:u:4'); assert.equal(h, 1, 'Zalo kêu hỏi nhiều thì cả nick nghỉ');
  P['z1:u:6'] = NHO.replace('/9/', '/14/'); X.nghi.clear(); full = async () => ({ full_avatar: 'https://ava-full.zadn.vn/y.jxl', bk_full_avatar: 'https://ava-full.zadn.vn/y.jpg' }); W['https://ava-full.zadn.vn/y.jxl'] = Buffer.from('ff0aa09701001308009994e93e000054', 'hex'); W['https://ava-full.zadn.vn/y.jpg'] = await hinh(500);
  r = await X.lay('z1:u:6'); assert.deepEqual([r.rong, r.nho], [500, undefined], 'bản gốc là .jxl thì lấy bản .jpg đi kèm'); full = async () => ({});
  P['z1:u:5'] = NHO.replace('/9/', '/13/'); tai = false; await assert.rejects(X.lay('z1:u:5'), e => e.st === 503); tai = true;
  r = await X.lay('t1:u:2'); assert.deepEqual([r.rong, r.nho], [640, undefined]); r = await X.lay('f1:u:3'); assert.deepEqual([r.rong, r.nho, r.ten], [150, undefined, 'Ảnh đại diện.jpg']);
  const [a, b] = await Promise.all([X.lay('t1:u:2'), X.lay('t1:u:2')]); assert.equal(a, b, 'bấm hai lần liền thì chung một lượt'); assert.equal(vua240('https://s120-26-ava-talk.zadn.vn/a.jpg'), 'https://s240-26-ava-talk.zadn.vn/a.jpg'); assert.equal(vua240('https://ava-grp-talk.zadn.vn/a.jpg'), ''); fs.rmSync(d, { recursive: true, force: true });
});
test('Zalo do bot giữ: bot bản cũ chưa có đường hỏi ảnh gốc thì vẫn mở được bản nhỏ hơn; bot bản mới thì có bản gốc', async () => {
  for (const co of [[], ['getFullAvatar']]) {
    const B = botGia(), zz = await zaloGia({ toi: '555', ten: 'Nam', nguoi: { 900: 'An Vật Tư' } }); zz.S.anhTo = { 900: GOC }; zz.S.xin[40901] = 'gui'; const cg = await moCong(B.dir, zz, co), goc = cg.that ? (await import(pathToFileURL(process.env.MM_CONGBOT))).VIEC.has('getFullAvatar') : !!co.length /* cổng thật thì tuỳ bản bot */, d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), A1 = await dung({ data: d, bot: B.dir, port: 0, tele: null, claude: claudeGia, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn } });
    try { const U1 = `http://127.0.0.1:${A1.port}`, v = await fetch(`${U1}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }), c = v.headers.get('set-cookie').split(';')[0], g = async k => (await fetch(`${U1}/api/${k}`, { headers: { cookie: c } })).json(); await doi(() => A1.nick.z1?.tt.st === 'ok');
      A1.kho.setAnh('z1', 'u', '900', NHO); const j = await g('nguoi/anhto?id=z1:u:900'); assert.equal(j.rong, goc ? 1080 : 240, JSON.stringify(j)); assert.equal(!!j.nho, !goc); const q = await g('nguoi/them?acc=z1&uid=40901'); assert.deepEqual([q.daGui, q.moi], [true, false]);
    } finally { await A1.tat(); await cg.tat(); fs.rmSync(d, { recursive: true, force: true }); }
  }
});
test('đóng ảnh lúc máy chủ còn đang thu nhỏ: không để quên tệp đang mở, không ghi lỗi vào nhật ký, mở lại vẫn được', { skip: process.platform !== 'linux' }, async () => {
  const kem = new Kem({ dir: path.join(data, 'hoi'), log: () => {} }), b = await hinh(3600, 2700), K = Array.from({ length: 6 }, (_, i) => `${i}`.repeat(24)), cu = log.length; for (const k of K) kem.cat(k, 'to.jpg', b);
  const dem = () => fs.readdirSync('/proc/self/fd').filter(f => { try { return fs.readlinkSync(`/proc/self/fd/${f}`).startsWith(path.join(data, 'hoi')); } catch { return false; } }).length;
  await Promise.all(K.map(k => new Promise(ok => { const c = net.connect(A.port, '127.0.0.1'); c.on('error', () => {}).on('close', ok); c.write(`GET /v/k${k} HTTP/1.1\r\nHost: 127.0.0.1:${A.port}\r\nCookie: ${ck}\r\n\r\n`); setTimeout(() => c.destroy(), 15); })));
  const xong = k => fs.readdirSync(path.join(data, 'hoi', k)).some(f => f.startsWith('.mm-') && !f.endsWith('.tam')); await doi(() => K.every(xong), 20000); await ngu(200);
  assert.equal(dem(), 0, 'còn tệp đang mở'); assert.deepEqual(log.slice(cu).filter(x => /\[lỗi\]/.test(x)), []); const r = await fetch(`${U}/v/k${K[0]}`, { headers: { cookie: ck } }); assert.equal(r.status, 200); assert.ok((await r.arrayBuffer()).byteLength > 1000);
});
