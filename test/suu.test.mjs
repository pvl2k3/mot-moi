// Kho ảnh, tệp, link; việc và bản nhắc; nối thêm tài khoản.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { docTin } from '../lib/norm.mjs';
import { linkTrong } from '../lib/suu.mjs';
import { chuTep, hinhTep, nhomTep } from '../public/loaitep.js';
import { maViec } from '../lib/viec.mjs';
import { botGia, claudeGia, N, PNG } from './gia.mjs';

let A, B, U, ck, data; const T = new Date().setHours(12, 0, 0, 0), G = 'z2:1:88', R = 'z2:0:41', r = {};
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: q.status, j: await q.json().catch(() => null), r: q }; };
const suu = async o => (await goi(`suu?${new URLSearchParams(o)}`)).j, loc = async (can, o) => (await goi(`suu/loc?${new URLSearchParams({ ...o, can })}`)).j.ds;
let n = 0; const tin = (conv, ngayTruoc, who, kind, text, x = {}) => A.kho.add({ id: `z2:t${++n}`, conv, ts: T - ngayTruoc * N - n * 1000, uid: { An: '40004', Bình: '40005', Dung: '41' }[who] || '7', who: who || '', self: !who, kind, text, x });
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  A = await dung({ data, bot: B.dir, port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 100, nhip: 60, tep: { fetchFn: async u => (/het/.test(u) ? new Response('', { status: 404 }) : new Response(PNG, { headers: { 'content-type': 'image/png' } })) } }); await A.xong; U = `http://127.0.0.1:${A.port}`;
  const q = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' }); ck = q.headers.get('set-cookie').split(';')[0];
  const c = A.kho.db.prepare('INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,?,?,?,?,?)'); c.run(G, 'z2', '88', 1, 'Nhóm Kho', ' nhom kho '); c.run(R, 'z2', '41', 0, 'Dung Kế Toán', ' dung ke toan ');
  const h = 'https://photo-stal-1.zdn.vn/'; r.a1 = tin(G, 0, 'An', 'photo', '', { href: `${h}a1.png` }); r.a2 = tin(G, 1, 'An', 'photo', 'Tủ điện', { href: `${h}a2.png` }); r.a3 = tin(G, 1, '', 'photo', '', { href: `${h}het3.png`, thumb: `${h}het3t.png` }); r.v = tin(G, 3, 'Bình', 'video', '', { href: `${h}v.mp4`, thumb: `${h}v.png`, dur: 12000 }); r.a4 = tin(R, 2, 'Dung', 'photo', '', { href: `${h}a4.png` });
  r.f1 = tin(G, 5, 'An', 'file', 'Khối lượng.xlsx', { name: 'Khối lượng.xlsx', size: 900, href: `${h}f1` }); r.f2 = tin(G, 1, 'Bình', 'file', 'Khối lượng.xlsx', { name: 'Khối lượng.xlsx', size: 1200, href: `${h}f2` }); r.f3 = tin(G, 2, 'An', 'file', 'Ánh sáng.dwg', { name: 'Ánh sáng.dwg', size: 5000, href: `${h}f3` });
  r.l1 = tin(G, 1, 'An', 'link', 'Bảng giá', { url: 'https://www.cadivi.vn/gia', name: 'Bảng giá', mota: 'Từ 01/12', hinh: `${h}l.png` }); r.l2 = tin(G, 2, '', 'text', 'Xem https://a.vn/x, và https://cadivi.vn/b.'); r.goi = tin(R, 0, 'Dung', 'call', 'Cuộc gọi nhỡ', { nho: 1 }); A.kho.tinhLai('z2');
});
after(async () => { await A.tat(); for (const d of [B.dir, data]) fs.rmSync(d, { recursive: true, force: true }); });

test('đếm từng loại, xếp mới trước, tin gọi không lẫn vào link', async () => {
  const d = await suu({ id: G, loai: 'anh' }); assert.deepEqual(d.dem, { anh: 4, tep: 3, link: 2, thoai: 0 }); assert.deepEqual(d.ds.map(m => m.r), [r.a1, r.a2, r.a3, r.v]); assert.equal(d.ds[3].dl, 12000); assert.deepEqual(d.kieu, [{ k: 'photo', n: 3 }, { k: 'video', n: 1 }]); assert.equal(d.het, true);
  assert.equal((await suu({ loai: 'anh', acc: 'z2' })).dem.anh, 5); assert.equal((await goi('suu?loai=sai')).st, 400); assert.equal((await goi('suu?loai=tin')).st, 400);
});
test('lọc theo loại tệp, người gửi, ngày, chữ; đếm lựa chọn đi theo lọc khác', async () => {
  const f = await suu({ id: G, loai: 'tep', sap: 'ten' }); assert.deepEqual(f.ds.map(m => m.ten), ['Ánh sáng.dwg', 'Khối lượng.xlsx', 'Khối lượng.xlsx']); assert.deepEqual(f.ds.slice(1).map(m => m.ban), [{ n: 2, moi: 1 }, { n: 2, moi: 0 }]); assert.deepEqual((await suu({ id: G, loai: 'tep', sap: 'nang' })).ds.map(m => m.r), [r.f3, r.f2, r.f1]);
  assert.deepEqual((await suu({ id: G, loai: 'tep', kieu: 'cad' })).ds.map(m => m.r), [r.f3]); assert.deepEqual((await suu({ id: G, loai: 'tep', q: 'khoi luong' })).ds.map(m => m.r), [r.f2, r.f1]); assert.deepEqual((await suu({ id: G, loai: 'anh', nguoi: '~' })).ds.map(m => m.r), [r.a3]);
  const mot = new Date(T - N).setHours(0, 0, 0, 0); assert.deepEqual((await suu({ id: G, loai: 'anh', tu: mot, den: mot + N })).ds.map(m => m.r), [r.a2, r.a3]);
  const ng = Object.fromEntries((await loc('nguoi', { id: G, loai: 'anh', nguoi: '40004' })).map(x => [`${x.k} ${x.ten}`, x.n])); assert.deepEqual(ng, { '40004 An': 2, '~ ': 1, '40005 Bình': 1 }); assert.equal(Object.values(await loc('ngay', { id: G, loai: 'anh' })).reduce((a, b) => a + b, 0), 4); assert.deepEqual((await loc('conv', { loai: 'anh', acc: 'z2' })).map(x => [x.ten, x.n]), [['Nhóm Kho', 4], ['Dung Kế Toán', 1]]);
  assert.deepEqual((await suu({ id: G, loai: 'anh', truoc: r.a2 })).ds.map(m => m.r), [r.a3, r.v]);
  const sau = await suu({ id: G, loai: 'anh', sap: 'cu', sau: r.a3 }); assert.deepEqual(sau.ds.map(m => m.r), [r.a2, r.a1]); assert.equal(sau.dem, undefined); assert.deepEqual((await suu({ id: G, loai: 'anh', sap: 'cu', sau: r.a1 })).ds, []);
});
test('đi tới ngày: tin đầu tiên của ngày đó, ngày trống thì tới ngày kế tiếp, sau tin cuối thì về tin cuối', async () => {
  const toi = async t => (await goi(`toingay?id=${encodeURIComponent(G)}&t=${t}`)).j, D = A.kho.q('SELECT r,ts FROM msg WHERE conv=? ORDER BY ts,r').all(G); assert.equal((await toi(0)).r, D[0].r); assert.equal((await toi(D[1].ts)).ts, D[1].ts); assert.equal((await toi(D[1].ts + 1)).r, D.find(x => x.ts > D[1].ts).r); assert.equal((await toi(D.at(-1).ts + 9e9)).r, D.at(-1).r); assert.deepEqual((await goi('toingay?id=z2:1:khongco&t=1')).j, {});
});
test('link: tách nhiều link trong một tin, gom theo trang', async () => {
  const d = await suu({ id: G, loai: 'link' }); assert.deepEqual(d.ds[1].link, [{ u: 'https://a.vn/x', h: 'a.vn' }, { u: 'https://cadivi.vn/b', h: 'cadivi.vn' }]); assert.deepEqual([d.ds[0].ten, d.ds[0].mota, d.ds[0].hinh], ['Bảng giá', 'Từ 01/12', 1]); assert.deepEqual(d.kieu.map(x => x.k).sort(), ['a.vn', 'cadivi.vn']);
  assert.deepEqual(linkTrong('(https://a.vn/b).'), ['https://a.vn/b']); assert.deepEqual(['a.PDF', 'b.dwg', 'c.rar', 'd', 'e.docx'].map(nhomTep), ['pdf', 'cad', 'nen', 'khac', 'word']); assert.deepEqual(['a.PDF', 'b.dwg', 'x.xlsm', 'd', 'e.docx', 'f.pptx', 'g.jpeg', 'h.<b>'].map(chuTep), ['PDF', 'DWG', 'X', '?', 'W', 'P', 'JPEG', '?']); assert.equal(hinhTep('a"><b>.xlsx'), '<i class="ft excel mot1" aria-hidden="true">X</i>');
  assert.deepEqual(docTin({ action: 'recommened.calltime', title: '', href: '', params: '{"duration":138,"isCaller":1}' }, 'chat.recommended').kind, 'call');
});
test('tìm tin trong cuộc trò chuyện theo loại, người, ngày mà không cần gõ chữ', async () => {
  const t = async o => (await goi(`search?${new URLSearchParams(o)}`)).j.tin.map(m => m.r); assert.deepEqual(await t({ conv: G, loai: 'tep', nguoi: '40004' }), [r.f3, r.f1]); assert.deepEqual(await t({ conv: G, q: 'khoi luong', nguoi: '40005' }), [r.f2]); assert.deepEqual(await t({ conv: G }), []); assert.deepEqual(await t({ loai: 'tep' }), []);
});
test('ảnh nhỏ: vuông, lưu lại; ảnh đã mất thì báo 404', async () => {
  const a = await fetch(`${U}/t/${r.a1}`, { headers: { cookie: ck } }); assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'image/jpeg'); assert.equal(Buffer.from(await a.arrayBuffer()).readUInt16BE(0), 0xffd8); assert.ok(fs.existsSync(path.join(data, 'nho', String(r.a1 % 64), `${r.a1}.jpg`)));
  assert.equal((await fetch(`${U}/t/${r.a3}`, { headers: { cookie: ck } })).status, 404); assert.equal((await fetch(`${U}/t/${r.a1}`)).status, 401);
});
test('tải nhiều tệp thành một zip mở được, ghi tên tệp đã mất', async () => {
  const rs = [r.a1, r.a2, r.a3, r.f1, r.f2].map(String), g = (await goi('goi', { r: rs })).j; assert.equal(g.n, 4); assert.equal(g.thieu.length, 1); const z = await fetch(`${U}/api/goi?r=${rs.join(',')}&ten=${encodeURIComponent('Kho ảnh.zip')}`, { headers: { cookie: ck } }); assert.equal(z.status, 200); const f = path.join(data, 'x.zip'); fs.writeFileSync(f, Buffer.from(await z.arrayBuffer()));
  const l = JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps(z.namelist()))', f], { encoding: 'utf8' })); assert.ok(l.includes('Khối lượng.xlsx') && l.includes('Khối lượng (2).xlsx') && l.includes('Tệp không lấy được.txt')); assert.equal(l.length, 5); assert.equal((await goi('goi', { r: [] })).st, 400);
});
test('việc: Xong và Bỏ chỉ ghi trong app, sống qua lần bot ghi lại, bot tự đóng thì nhường bot', async () => {
  const f = path.join(B.d, 'todos.json'), cu = fs.readFileSync(f, 'utf8'); let v = (await goi('viec')).j; assert.deepEqual(v.dem, { mo: 3, tre: 1, cho: 0, dong: 1 }); assert.equal(v.ds[0].ma, '1'); assert.equal(v.ds[0].nhom, 'tien');
  assert.equal((await goi('viec', { id: 'bot:1', st: 'xong' })).j.dem.mo, 2); assert.equal((await goi('viec', { id: 'bot:2', st: 'bo' })).j.v.st, 'bo'); assert.equal(fs.readFileSync(f, 'utf8'), cu); assert.equal((await goi('viec', { id: 'bot:3', st: 'mo' })).st, 400); assert.equal((await goi('viec', { id: 'bot:99', st: 'xong' })).st, 404); assert.equal((await goi('viec', { id: 'bot:1', st: 'x' })).st, 400);
  B.ghiViec(); fs.utimesSync(f, new Date(), new Date(Date.now() + 5000)); assert.equal(A.bot.napViec(), true); v = (await goi('viec')).j; assert.equal(v.dem.mo, 1); assert.deepEqual((await goi('viec?dong')).j.ds.filter(x => x.dongboi === 'app').map(x => x.id).sort(), ['bot:1', 'bot:2']); assert.equal((await goi('viec?dong&q=aptomat')).j.ds.length, 1);
  await goi('viec', { id: 'bot:1', st: 'mo' }); assert.equal((await goi('viec')).j.dem.mo, 2); B.viec[1].status = 'done'; B.viec[1].closedBy = 'sheet'; B.ghiViec(); fs.utimesSync(f, new Date(), new Date(Date.now() + 9000)); A.bot.napViec(); assert.equal(A.viec.mot('bot:2').dongboi, 'sheet'); assert.equal(A.kho.q('SELECT count(*) n FROM viecd').get().n, 0);
});
test('dời hạn: chỉ đổi trong app, sống qua lần bot ghi lại, hoàn tác được, bot đổi hạn thì theo bot', async () => {
  const f = path.join(B.d, 'todos.json'), cu = fs.readFileSync(f, 'utf8'), goc = B.viec[0].due, n = () => A.kho.q('SELECT count(*) n FROM viech').get().n; let luc = 20_000; const nap = () => { B.ghiViec(); fs.utimesSync(f, new Date(), new Date(Date.now() + (luc += 5000))); assert.equal(A.bot.napViec(), true); };
  let r = await goi('viec/han', { ds: [{ id: 'bot:1', due: '2030-01-05' }] }); assert.deepEqual(r.j.cu, [{ id: 'bot:1', due: goc }]); assert.equal(fs.readFileSync(f, 'utf8'), cu); let v = A.viec.mot('bot:1'); assert.equal(v.due, '2030-01-05'); assert.ok(v.doi > 0); assert.equal((await goi('viec')).j.dem.tre, 0);
  nap(); assert.equal(A.viec.mot('bot:1').due, '2030-01-05'); assert.ok(A.viec.mot('bot:1').doi > 0);
  assert.equal((await goi('viec/han', { ds: r.j.cu })).st, 200); v = A.viec.mot('bot:1'); assert.equal(v.due, goc); assert.equal(v.doi, 0); assert.equal(n(), 0);
  await goi('viec/han', { ds: [{ id: 'bot:1', due: '' }] }); assert.ok(!A.viec.mot('bot:1').due); nap(); assert.ok(!A.viec.mot('bot:1').due); B.viec[0].due = '2030-02-01'; nap(); assert.equal(A.viec.mot('bot:1').due, '2030-02-01'); assert.equal(n(), 0); B.viec[0].due = goc; nap();
  for (const [ds, st] of [[[], 400], [[{ id: 'bot:1', due: '2030-02-31' }], 400], [[{ id: 'bot:1', due: 'mai' }], 400], [[{ id: 'bot:99', due: '2030-01-05' }], 404], [[{ id: 'bot:1', due: '2030-01-05' }, { id: 'bot:2', due: '2030-01-05' }], 400]]) assert.equal((await goi('viec/han', { ds })).st, st); assert.equal(A.viec.mot('bot:1').due, goc);
  assert.ok((await goi('home')).j.xong.some(v => v.id === 'bot:2'));
});
test('trích tin: theo số tin và tin mới nhất của một cuộc trò chuyện', async () => {
  const c = A.kho.q('SELECT conv, count(*) n FROM msg GROUP BY conv ORDER BY n DESC').get().conv, l = (await goi(`trich?conv=${encodeURIComponent(c)}`)).j.ds; assert.ok(l.length > 0 && l.length <= 10); assert.ok(l.every((m, i) => m.conv === c && (!i || m.ts >= l[i - 1].ts))); assert.equal(l.at(-1).ts, A.kho.q("SELECT max(ts) t FROM msg WHERE conv=? AND kind<>'undo'").get(c).t);
  const d = (await goi(`trich?r=${l[0].r},999999,abc`)).j.ds; assert.deepEqual(d.map(m => m.r), [l[0].r]); assert.deepEqual((await goi('trich')).j.ds, []); assert.equal((await fetch(`${U}/api/trich?r=${l[0].r}`)).status, 401);
});
test('bản nhắc: mỗi mục có một việc bấm được, soạn lại không đẻ thêm việc trùng', async () => {
  assert.equal((await goi('nhac', {})).st, 200); let k; for (let i = 0; i < 80 && !(k = (await goi('home')).j.nhac); i++) await new Promise(s => setTimeout(s, 50)); const q = k.quyet[0]; assert.match(q.id, /^tl:\d+$/); assert.equal(q.v.st, 'mo'); assert.equal(q.v.ma, maViec(q.id)); assert.ok(q.v.quote.includes('duyệt giúp em')); assert.equal(q.v.convname, 'Hoà Điện Lạnh');
  await goi('nhac', {}); for (let i = 0; i < 80 && (await goi('home')).j.nhac.ts === k.ts; i++) await new Promise(s => setTimeout(s, 50)); assert.equal((await goi('home')).j.nhac.quyet[0].id, q.id); assert.equal(A.viec.mo().filter(v => v.id.startsWith('tl:')).length, 1);
  await goi('viec', { id: q.id, st: 'xong' }); assert.equal((await goi('home')).j.nhac.quyet[0].v.st, 'xong');
});
test('nối thêm tài khoản: tối đa 5 mỗi loại, bỏ được ô trống, không nối trùng hộp thư', async () => {
  const them = async k => (await goi('acc', { kind: k })).j.id; assert.deepEqual([await them('zalo'), await them('zalo'), await them('zalo')], ['z3', 'z4', 'z5']); assert.equal((await goi('acc', { kind: 'zalo' })).st, 400); assert.equal(await them('mail'), 'm3'); assert.equal((await goi('acc', { kind: 'wechat' })).st, 400); const s = (await goi('state')).j; assert.equal(s.toida, 5); assert.deepEqual(s.accs.map(a => a.id), ['z1', 'z2', 'z3', 'z4', 'z5', 'm1', 'm2', 'm3']); assert.ok(A.nick.z5 && A.hop.m3);
  assert.equal((await goi('acc/bo', { acc: 'z2' })).st, 400); assert.equal((await goi('acc/bo', { acc: 'z4' })).st, 200); assert.equal(A.nick.z4, undefined); assert.equal(await them('zalo'), 'z4'); A.kho.q("UPDATE acc SET src='imap', who='A@b.vn' WHERE id='m1'").run(); const x = await goi('mail', { acc: 'm3', hang: 'google', user: 'a@B.vn', pass: 'x' }); assert.equal(x.st, 400); assert.match(x.j.loi, /đang nối trong app rồi/); assert.equal((await goi('acc/bo', { acc: 'm1' })).st, 400);
});
