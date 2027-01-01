// Chuyển tiếp phải giữ đúng loại của tin gốc: ghi âm vẫn là ghi âm, video vẫn là video, danh thiếp vẫn bấm được. Chạy cả hai đường: nick QR và nick do bot giữ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { docTin } from '../lib/norm.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong, thuVienBot } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const H = { 'content-type': 'application/json', 'x-mm': '1' }, chet = new Set(), GH = 'https://f2-voice-aac-dl.zdn.vn/1/2/ghi.aac', PH = 'https://video-stal-9.dlmd.me/3/4/phim', HINH = 'https://photo-stal-7.zdn.vn/5/6/hinh.jpg'; let A, B, C, U, ck, data, z1, z2, AAC, MP4, JPG, so = 0, hoiDau = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const NICK = [['nick QR', () => z2, 'z2:0:40001', 'z2:1:88001'], ['nick do bot giữ', () => z1, 'z1:0:900', 'z1:1:901']], TIEP = /\/(message|group)\/forward$/, tiep = (z, tu) => z.lenh.slice(tu).filter(l => TIEP.test(l[0])).map(([k, p]) => ({ k, loai: p.msgType, toi: p.toId || p.grid, ...JSON.parse(p.msgInfo) }));
const them = (conv, m) => A.kho.add({ id: `${conv.slice(0, 2)}:77${++so}`, conv, ts: Date.now(), uid: conv.split(':')[2], who: 'An', text: '', ...m }), dinh = () => A.kho.q('SELECT COALESCE(max(id),0) n FROM gui').get().n, xong = async (k, n) => { await doi(() => A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st IN ('xong','loi')").get(k).n === n); assert.deepEqual(A.kho.q("SELECT err FROM gui WHERE id>? AND st='loi'").all(k), []); };
const cuoi = conv => { const m = A.kho.q('SELECT r,kind,text,x,self FROM msg WHERE conv=? ORDER BY r DESC LIMIT 1').get(conv); return { ...m, x: JSON.parse(m.x) }; };

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); const f = t => path.join(data, t), ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
  ff('-f', 'lavfi', '-i', 'sine=f=440:d=2.3', '-c:a', 'aac', '-b:a', '32k', f('a.aac')); ff('-f', 'lavfi', '-i', 'testsrc=s=90x160:d=1', '-pix_fmt', 'yuv420p', f('v.mp4')); ff('-f', 'lavfi', '-i', 'testsrc=s=90x160', '-frames:v', '1', f('h.jpg')); AAC = fs.readFileSync(f('a.aac')); MP4 = fs.readFileSync(f('v.mp4')); JPG = fs.readFileSync(f('h.jpg'));
  z1 = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '555', tv: ['555', '900'], cai: {} } }, ...(thuVienBot ? { thuVien: thuVienBot } : {}) }); z2 = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } });
  const fetchFn = async (u, o = {}) => { if (o.method === 'HEAD') { hoiDau.push(u); if (chet.has(u)) return new Response(null, { status: 404 }); } const b = u.startsWith(GH) ? AAC : u.startsWith(PH) ? MP4 : u.startsWith(HINH) ? Buffer.concat([JPG, Buffer.alloc(Number(u.split('?')[1]) || 0)]) : PNG, k = b === AAC ? 'audio/aac' : b === MP4 ? 'video/mp4' : u.startsWith(HINH) ? 'image/jpeg' : 'image/png'; return new Response(o.method === 'HEAD' ? null : b, { headers: { 'content-type': k, 'content-length': String(b.length) } }); };
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true });
  await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.nick.z1?.muc?.mb === 1024 && A.nick.z2.muc?.mb === 1024);
});
after(async () => { await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: chuyển tiếp ghi âm thì vẫn là ghi âm, cho người và cho nhóm, đúng link gốc và đúng độ dài`, async () => {
  const goc = them(nguoi, { kind: 'voice', x: { href: `${GH}?${ten.length}`, dur: 46208 } }), k = dinh(), n = z().lenh.length; assert.deepEqual((await goi('chuyen', { r: [goc], toi: [nhom, nguoi], chu: 'Anh nghe giúp em' })).j, { ok: true, n: 4 }); await xong(k, 4);
  const l = tiep(z(), n); assert.deepEqual(l.map(x => [x.k.includes('/group/'), x.loai, String(x.toi), x.voiceUrl, x.m4aUrl]), [[true, 3, nhom.split(':')[2], `${GH}?${ten.length}`, `${GH}?${ten.length}`], [false, 3, nguoi.split(':')[2], `${GH}?${ten.length}`, `${GH}?${ten.length}`]]);
  assert.ok(!z().lenh.slice(n).some(x => /asyncfile/.test(x[0])), 'không tải tệp lên'); for (const c of [nhom, nguoi]) { const m = A.kho.q("SELECT r,x FROM msg WHERE conv=? AND self=1 AND kind='voice' ORDER BY r DESC LIMIT 1").get(c); assert.equal(JSON.parse(m.x).dur, 46208); const q = await fetch(`${U}/f/${m.r}`, { headers: { cookie: ck } }); assert.equal(q.status, 200); assert.ok(Buffer.from(await q.arrayBuffer()).equals(AAC)); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE conv=? AND self=1 AND kind='file'").get(c).n, 0); }
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: link gốc đã hết hạn hoặc Zalo không cho dùng lại thì tải lên lại, vẫn là ghi âm`, async () => {
  for (const [duoi, lam] of [['het', u => chet.add(u)], ['chan', () => { z().S.chan1 = 114; }]]) {
    const u = `${GH}?${duoi}${ten.length}`, goc = them(nguoi, { kind: 'voice', x: { href: u, dur: 2300 } }); lam(u); const k = dinh(), n = z().lenh.length; assert.equal((await goi('chuyen', { r: [goc], toi: [nhom] })).st, 200); await xong(k, 1); const l = tiep(z(), n).at(-1);
    assert.equal(l.loai, 3); assert.match(l.voiceUrl, /^https:\/\/f1\.dlfl\.vn\/.*thoai\.m4a$/); const m = cuoi(nhom); assert.equal(m.kind, 'voice'); assert.equal(m.x.dur, 2300); assert.equal((await fetch(`${U}/f/${m.r}`, { headers: { cookie: ck } })).headers.get('content-type'), 'audio/mp4');
  }
});
test('mất mạng giữa chừng thì báo lỗi chứ không tự gửi thêm bản nữa; bấm Gửi lại thì đi', async () => {
  const goc = them('z2:0:40001', { kind: 'voice', x: { href: `${GH}?mang`, dur: 2300 } }), a = A.nick.z2.api, cu = a.sendVoice; let n = 0; a.sendVoice = async () => { n++; throw new TypeError('fetch failed'); }; const k = dinh(); try { await goi('chuyen', { r: [goc], toi: ['z2:1:88001'] }); await doi(() => A.hang.dong(k + 1).st === 'loi'); } finally { a.sendVoice = cu; }
  assert.equal(n, 1); const i = z2.lenh.length; assert.equal((await goi('gui/lai', { id: k + 1 })).st, 200); await doi(() => A.hang.dong(k + 1).st === 'xong'); assert.deepEqual(tiep(z2, i).map(x => [x.loai, x.voiceUrl]), [[3, `${GH}?mang`]]);
});
test('ghi âm từ nick này sang nick kia, và từ tin không phải của Zalo', async () => {
  const goc = them('z1:0:900', { kind: 'voice', x: { href: `${GH}?cheo`, dur: 5000 } }); let k = dinh(), n = z2.lenh.length; await goi('chuyen', { r: [goc], toi: ['z2:0:40001'] }); await xong(k, 1); assert.deepEqual(tiep(z2, n).map(x => [x.loai, x.voiceUrl]), [[3, `${GH}?cheo`]]);
  A.kho.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('t1','tele','Telegram 1')").run(); const c = A.kho.setConv({ acc: 't1', zid: '7', type: 0, name: 'Bạn Tele' }), r = A.kho.add({ id: 't1:7:1', conv: c, ts: Date.now(), kind: 'voice', text: 'Lời dặn', who: 'Bạn', x: { dur: 7000 } }), p = path.join(data, 'tele.ogg'); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=f=300:d=1', '-c:a', 'libopus', p]); A.tep.nhanSan(r, { name: 'voice.ogg', path: p, size: fs.statSync(p).size });
  k = dinh(); n = z1.lenh.length; assert.deepEqual((await goi('chuyen', { r: [r], toi: ['z1:1:901'] })).j, { ok: true, n: 2 }); await xong(k, 2); assert.match(tiep(z1, n)[0].voiceUrl, /thoai\.m4a$/); assert.equal(cuoi('z1:1:901').text, 'Lời dặn');
});
test('video: Zalo 2 gửi lại đúng video kèm lời ghi; nick do bot giữ chưa có đường thì đi dạng tệp', async () => {
  const x = { href: `${PH}?1`, thumb: HINH, size: MP4.length, dur: 1000 }, goc = them('z2:0:40001', { kind: 'video', text: 'Thử máy phát', x }); let k = dinh(), n = z2.lenh.length; await goi('chuyen', { r: [goc], toi: ['z2:1:88001'] }); await xong(k, 1);
  assert.deepEqual(tiep(z2, n).map(l => [l.loai, l.videoUrl, l.thumbUrl, l.width, l.height, l.duration, l.title]), [[5, `${PH}?1`, HINH, 90, 160, 1000, 'Thử máy phát']]); let m = cuoi('z2:1:88001'); assert.equal(m.kind, 'video'); assert.equal(m.text, 'Thử máy phát');
  // Zalo dội tin về thì vẫn là video, không thành tệp
  const id = A.kho.q('SELECT id FROM msg WHERE r=?').get(m.r).id.split(':')[1]; z2.tin('70000', { title: 'Thử máy phát', href: x.href, thumb: HINH, params: JSON.stringify({ duration: 1000, fileSize: MP4.length }) }, { nhom: '88001', k: 'chat.video.msg', id }); await doi(() => !cuoi('z2:1:88001').x.tam); m = cuoi('z2:1:88001'); assert.equal(m.kind, 'video');
  // bot đời cũ chưa mở việc gửi video cho app thì đi dạng tệp; bot đời mới thì như Zalo 2
  k = dinh(); n = z1.lenh.length; const co = A.nick.z1.viecCo.has('sendVideo'); await goi('chuyen', { r: [goc], toi: ['z1:1:901'] }); await xong(k, 1); assert.deepEqual(tiep(z1, n).map(l => [l.loai, l.videoUrl]), co ? [[5, `${PH}?1`]] : []); assert.equal(z1.lenh.slice(n).some(l => /asyncfile\/msg$/.test(l[0])), !co); assert.equal(cuoi('z1:1:901').kind, co ? 'video' : 'file');
  // ảnh xem trước không còn thì app tải video lên lại kèm ảnh xem trước mới, bên nhận vẫn thấy là video
  const mat = them('z2:0:40001', { kind: 'video', x: { href: `${PH}?2`, size: MP4.length, dur: 1000 } }); k = dinh(); await goi('chuyen', { r: [mat], toi: ['z2:1:88001'] }); await xong(k, 1); assert.equal(cuoi('z2:1:88001').kind, 'video');
});
test('danh thiếp giữ dạng danh thiếp trong cùng nick, sang nick khác thì đi bằng tên và số; chữ đậm nghiêng còn nguyên', async () => {
  const the = them('z2:0:40001', { kind: 'card', text: 'Chị Kho', x: { uid: '40001', phone: '0900000001' } }); let k = dinh(), n = z2.lenh.length; await goi('chuyen', { r: [the], toi: ['z2:1:88001'] }); await xong(k, 1); assert.deepEqual(tiep(z2, n).map(l => [l.loai, l.contactUid, l.phone]), [[6, '40001', '0900000001']]);
  k = dinh(); n = z1.lenh.length; await goi('chuyen', { r: [the], toi: ['z1:0:900'] }); await xong(k, 1); assert.equal(tiep(z1, n).length, 0); assert.equal(cuoi('z1:0:900').text, 'Chị Kho\n0900000001');
  const dam = them('z2:0:40001', { kind: 'text', text: 'Giao trước 8h sáng', x: { st: [[5, 8, 'b']] } }); k = dinh(); await goi('chuyen', { r: [dam], toi: ['z2:1:88001'] }); await xong(k, 1); assert.deepEqual(cuoi('z2:1:88001').x.st, [[5, 8, 'b']]);
});
/* ---- cụm ảnh ---- mỗi ảnh thử có số riêng nằm ở độ dài tệp, để biết đúng tấm nào đã tới và ở chỗ thứ mấy */
let soAnh = 0; const anhMoi = (conv, x = {}, m = {}) => { const n = ++soAnh; return [them(conv, { kind: 'photo', ts: 1766650000000 + n * 1000, x: { href: `${HINH}?${n}`, w: 90, h: 160, ...x }, ...m }), n]; }, cumMoi = (conv, so, m) => { const bo = `bo${soAnh}`; return Array.from({ length: so }, (_, i) => anhMoi(conv, { bo }, m?.(i))); };
/** Các ảnh đã tới máy chủ Zalo, gom theo cụm: [[số của ảnh theo đúng chỗ trong cụm], ...] */
const daToi = (z, tu) => { const G = new Map(); for (const { p, b } of (z.S.anhLen || []).slice(tu)) { const k = p.groupLayoutId ? `c${p.groupLayoutId}` : `l${p.photoId}`; (G.get(k) || G.set(k, []).get(k))[p.idInGroup || 0] = b.length - JPG.length; if (p.groupLayoutId) G.get(k).tong = p.totalItemInGroup; } return [...G.values()]; };
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: chuyển tiếp một cụm ảnh thì đủ mọi tấm, đúng thứ tự, bên nhận vẫn là một cụm`, async () => {
  const L = cumMoi(nguoi, 5), le = anhMoi(nguoi, { bo: 0 }), k = dinh(), n = z().S.anhLen?.length || 0, j = (await goi('chuyen', { r: [...L, le].map(x => x[0]), toi: [nhom, nguoi], chu: 'Anh xem giúp em' })).j; assert.deepEqual(j, { ok: true, n: 6 }, 'cụm 5 tấm là một lượt, ảnh lẻ một lượt, lời nhắn một lượt, tới hai nơi'); await xong(k, 6);
  const g = daToi(z(), n); assert.deepEqual(g.map(x => [...x]), [L.map(x => x[1]), L.map(x => x[1]), [le[1]], [le[1]]]); assert.deepEqual(g.map(x => x.tong), [5, 5, undefined, undefined]);
  for (const c of [nhom, nguoi]) { const T = A.kho.tin(c, {}).filter(m => m.self && m.kind === 'photo').slice(-6); assert.equal(new Set(T.slice(0, 5).map(m => m.bo)).size, 1); assert.ok(T[0].bo); assert.equal(T[5].bo, 0, 'ảnh lẻ không bị nhập vào cụm'); assert.equal(cuoi(c).text, 'Anh xem giúp em'); }
});
test('cụm ảnh có lời nhắn chung thì lời nhắn đi một lần; mỗi ảnh một câu riêng thì để riêng từng ảnh', async () => {
  const L = cumMoi('z2:0:40001', 3, i => (i === 1 ? { text: 'Tủ tầng 2' } : {})), k = dinh(), n = z2.S.anhLen.length; assert.equal((await goi('chuyen', { r: L.map(x => x[0]), toi: ['z2:1:88001'] })).j.n, 1); await xong(k, 1); assert.deepEqual(daToi(z2, n).map(x => [...x]), [L.map(x => x[1])]);
  const T = A.kho.tin('z2:1:88001', {}).filter(m => m.self).slice(-4); assert.deepEqual(T.map(m => [m.kind, m.text]), [['text', 'Tủ tầng 2'], ['photo', ''], ['photo', ''], ['photo', '']]);
  const R = cumMoi('z2:0:40001', 2, i => ({ text: `Ảnh số ${i}` })), k2 = dinh(); assert.equal((await goi('chuyen', { r: R.map(x => x[0]), toi: ['z2:1:88001'] })).j.n, 2); await xong(k2, 2); assert.deepEqual(A.kho.tin('z2:1:88001', {}).filter(m => m.self).slice(-2).map(m => m.text), ['Ảnh số 0', 'Ảnh số 1']);
});
test('ảnh tới lệch thứ tự và có tin khác chen giữa: vẫn là một cụm, xếp đúng như người gửi đã xếp', async () => {
  const L = [2, 0, 3, 1].map(cho => { const [r, n] = anhMoi('z2:0:40001'); A.kho.q('INSERT INTO goc(r,cli,type,c) VALUES(?,?,?,?)').run(r, String(r), 'chat.photo', JSON.stringify({ params: JSON.stringify({ group_layout_id: '555001', id_in_group: cho, total_item_in_group: 4, is_group_layout: 1 }) })); return { r, n, cho }; }), xen = them('z2:0:40001', { kind: 'text', text: 'Hình đây anh', ts: 1766650000000 }), k = dinh(), n = z2.S.anhLen.length;
  assert.deepEqual(A.kho.tinR('z2:0:40001', L.map(x => x.r)).map(m => [m.bo, m.bt]), L.map(x => ['555001', x.cho])); assert.equal((await goi('chuyen', { r: [L[0].r, L[1].r, xen, L[2].r, L[3].r], toi: ['z2:1:88001'] })).j.n, 2); await xong(k, 2);
  assert.deepEqual(daToi(z2, n).map(x => [...x]), [[...L].sort((a, b) => a.cho - b.cho).map(x => x.n)]);
});
test('cụm 45 ảnh đi đủ 45 tấm, chọn quá 100 tin thì báo chứ không lặng lẽ bỏ bớt', async () => {
  const L = cumMoi('z2:0:40001', 45, () => ({ text: 'Biên bản' })), k = dinh(), n = z2.S.anhLen.length; assert.equal((await goi('chuyen', { r: L.map(x => x[0]), toi: ['z2:1:88001'] })).j.n, 3); await xong(k, 3);
  assert.deepEqual(daToi(z2, n).flatMap(x => [...x]), L.map(x => x[1])); assert.equal(A.kho.tin('z2:1:88001', { n: 60 }).filter(m => m.self && m.text === 'Biên bản').length, 1, 'lời nhắn chung chỉ đi một lần');
  const q = await goi('chuyen', { r: Array.from({ length: 101 }, () => L[0][0]), toi: ['z2:1:88001'] }); assert.equal(q.st, 400); assert.match(q.j.loi, /tối đa 100 tin/); const th = await goi('keptu', { r: L.slice(0, 21).map(x => x[0]) }); assert.equal(th.st, 400); assert.match(th.j.loi, /tối đa 20 tệp, đang chọn 21/);
});
test('một ảnh trong cụm đã bị thu hồi: báo rõ là tấm thứ mấy và chưa gửi gì', async () => {
  const L = cumMoi('z2:0:40001', 3); A.kho.q('UPDATE msg SET del=1 WHERE r=?').run(L[1][0]); const k = dinh(), q = await goi('chuyen', { r: L.map(x => x[0]), toi: ['z2:1:88001'] }); assert.equal(q.st, 400); assert.equal(q.j.loi, 'Mục thứ 2 trong 3: Tin này đã bị thu hồi'); assert.equal(dinh(), k);
});
test('ảnh liền nhau nhưng của hai người, hai cụm hay không rõ cụm mà gửi cách xa nhau thì không nhập làm một', async () => {
  const a = cumMoi('z2:1:88001', 2), b = cumMoi('z2:1:88001', 2), c = anhMoi('z2:1:88001', {}, { ts: 1766660000000 }), d = anhMoi('z2:1:88001', {}, { ts: 1766660060000 }), e = anhMoi('z2:1:88001', {}, { ts: 1766660600000 }), f = anhMoi('z2:1:88001', {}, { ts: 1766660601000, uid: '70000' }), k = dinh(), n = z2.S.anhLen.length;
  assert.equal((await goi('chuyen', { r: [...a, ...b, c, d, e, f].map(x => x[0]), toi: ['z2:0:40001'] })).j.n, 5); await xong(k, 5); assert.deepEqual(daToi(z2, n).map(x => [...x]), [a.map(x => x[1]), b.map(x => x[1]), [c[1], d[1]], [e[1]], [f[1]]]);
});
test('thu hồi cả cụm ảnh: lần lượt từng tấm, dở chừng thì nói đã xong mấy tấm', async () => {
  const L = cumMoi('z2:0:40001', 3), k = dinh(); await goi('chuyen', { r: L.map(x => x[0]), toi: ['z2:1:88001'] }); await xong(k, 1); const T = A.kho.tin('z2:1:88001', {}).filter(m => m.self && m.kind === 'photo').slice(-3).map(m => m.r), a = A.nick.z2.api, cu = a.undo, da = []; for (const r of T) z2.tin('70000', { title: '', href: HINH, thumb: HINH }, { nhom: '88001', k: 'chat.photo', id: A.kho.q('SELECT id FROM msg WHERE r=?').get(r).id.split(':')[1] }); await doi(() => T.every(r => A.kho.q('SELECT 1 n FROM goc WHERE r=?').get(r)));
  try { a.undo = async x => { if (da.length === 2) throw new Error('quá giờ thu hồi'); da.push(x.msgId); return {}; }; const q = await goi('thuhoi', { r: T }); assert.equal(da.length, 2); assert.equal(q.st, 502); assert.match(q.j.loi, /^Mới xong 2 trong 3 tin\. /); a.undo = async x => { da.push(x.msgId); return {}; }; assert.deepEqual((await goi('thuhoi', { r: T })).j, { ok: true, n: 3 }); assert.equal(da.length, 5); assert.equal((await goi('thuhoi', { r: T[0] })).st, 200, 'một số lẻ vẫn nhận'); } finally { a.undo = cu; }
});
test('trình duyệt không tự đặt được tin gốc', async () => {
  const goc = them('z2:0:40001', { kind: 'voice', x: { href: `${GH}?lau`, dur: 9000 } }), k = dinh(); await goi('gui', { id: 'z2:1:88001', text: 'thử', tu: goc }); await xong(k, 1); assert.equal(A.hang.dong(k + 1).x.tu, undefined);
});
test('nhãn dán chuyển sang Telegram cùng lúc với chữ được, không còn bị chặn', async () => {
  A.kho.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('t1','tele','Telegram 1')").run(); const c = A.kho.setConv({ acc: 't1', zid: '7', type: 0, name: 'Bạn Tele' }), chu = them('z2:0:40001', { kind: 'text', text: 'chữ', x: {} }), dan = them('z2:0:40001', { kind: 'sticker', x: { sid: 1, cat: 1, st: 7 } }), k = dinh(); A.nick.t1 = { acc: 't1', muc: { mb: 100, cam: [] }, async gui() {}, async tat() {}, tt: { st: 'ok' } }; A.hang.hoan = 400; // đi chậm lại để kịp soi hàng gửi
  try { const r = await goi('chuyen', { r: [chu, dan], toi: ['z2:1:88001', c] }); assert.deepEqual(r.j, { ok: true, n: 4 }); assert.equal(dinh(), k + 4); await doi(() => A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st IN ('xong','loi')").get(k).n === 4); assert.equal(A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st='xong'").get(k).n, 4, 'chữ và nhãn dán tới cả hai nơi'); } finally { A.hang.hoan = 0; delete A.nick.t1; }
});
test('tệp trong thư chuyển được sang Zalo, cả lá thư thì không', async () => {
  A.kho.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('m1','mail','Mail 1')").run(); const c = A.kho.setConv({ acc: 'm1', zid: 'thu1', type: 2, name: 'Báo giá' }), r = them(c, { kind: 'mail', text: 'Gửi anh báo giá', x: { files: [{ name: 'bìa.png', size: 3 }, { name: 'Báo giá đợt 2.xlsx', size: 9 }] } }), f = path.join(data, 'bao-gia.xlsx'); fs.writeFileSync(f, 'bang tinh'); A.tep.ghi(r, 1, { path: f, name: 'Báo giá đợt 2.xlsx', mime: 'application/vnd.ms-excel', size: 9, st: 'ok' });
  let k = dinh(); assert.deepEqual((await goi('chuyen', { r: [`${r}/1`], toi: ['z2:1:88001'], chu: 'Anh xem giúp em' })).j, { ok: true, n: 2 }); await xong(k, 2); const l = A.kho.q('SELECT kind,text,x FROM msg WHERE conv=? ORDER BY r DESC LIMIT 2').all('z2:1:88001'); assert.deepEqual(l.map(m => m.kind).sort(), ['file', 'text']); assert.equal(JSON.parse(l.find(m => m.kind === 'file').x).name, 'Báo giá đợt 2.xlsx');
  k = dinh(); for (const sai of [r, `${r}/7`, `${r}/x`]) { const j = await goi('chuyen', { r: [sai], toi: ['z2:1:88001'] }); assert.equal(j.st, 400); assert.match(j.j.loi, /chỉ chuyển được tệp đính kèm/); } const thieu = await goi('chuyen', { r: [`${r}/0`], toi: ['z2:1:88001'] }); assert.equal(thieu.st, 400); assert.match(thieu.j.loi, /Chưa lấy được tệp này/); assert.equal(dinh(), k);
});
test('tin thoại cũ lấy từ điện thoại: nhận đúng là ghi âm, tin đã lỡ ghi thành video thì sửa lại', () => {
  const p = JSON.stringify({ duration: 4352, fileSize: 35293 }); assert.deepEqual(docTin({ params: p, href: GH, childNumber: 0 }, ''), { kind: 'voice', text: '', x: { href: GH, dur: 4352 } }); assert.equal(docTin({ params: p, href: PH, thumb: HINH }, '').kind, 'video');
  const r = them('z1:0:900', { kind: 'video', x: { href: GH, size: 35293, dur: 4352 } }), v = them('z1:0:900', { kind: 'video', x: { href: PH, thumb: HINH, dur: 1 } }); A.kho.set('va.thoai', null); assert.equal(A.kho.vaThoai(), 1); assert.equal(A.kho.q('SELECT kind FROM msg WHERE r=?').get(r).kind, 'voice'); assert.equal(A.kho.q('SELECT kind FROM msg WHERE r=?').get(v).kind, 'video'); assert.equal(A.kho.vaThoai(), 0);
});
