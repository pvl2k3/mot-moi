// Xoá một tài khoản không dùng nữa: cất đi mà giữ tin, đưa lại, xoá hẳn; và cảm xúc của cả cụm ảnh.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia, claudeGia, N, PNG } from './gia.mjs';

let A, B, U, ck, data, n = 0; const T = Date.now() - N, G = 'z2:1:88', R = 'z2:0:41', L = 'z1:0:51', r = {};
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: q.status, j: await q.json().catch(() => null) }; };
const doi = async f => { for (let i = 0; i < 200; i++) { const x = await f(); if (x) return x; await new Promise(s => setTimeout(s, 25)); } throw new Error('đợi mãi không thấy'); };
const tin = (conv, who, kind, text, x = {}) => A.kho.add({ id: `${conv.slice(0, 2)}:${70000 + ++n}`, conv, ts: T + n * 1000, uid: { An: '40004', Dung: '41', Lan: '51' }[who] || '7', who, self: !who, kind, text, x });
const moMay = async () => { A = await dung({ data, bot: B.dir, port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 100, nhip: 60, boAcc: { nghi: 1 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) } }); await A.xong; U = `http://127.0.0.1:${A.port}`; };
const tt = async () => (await goi('state')).j, ds = async (o = '') => (await goi(`convs?${o}`)).j.convs.map(c => c.id), dem = (b, w, ...a) => A.kho.db.prepare(`SELECT count(*) n FROM ${b} WHERE ${w}`).get(...a).n;
const nguyen = () => { A.kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')"); assert.equal(A.kho.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); };
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); await moMay();
  const q = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' }); ck = q.headers.get('set-cookie').split(';')[0];
  const c = A.kho.db.prepare('INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,?,?,?,?,?)'); c.run(G, 'z2', '88', 1, 'Nhóm Kho', ' nhom kho '); c.run(R, 'z2', '41', 0, 'Dung Kế Toán', ' dung ke toan '); c.run('z2:0:42', 'z2', '42', 0, 'Người Ẩn', ' nguoi an '); c.run(L, 'z1', '51', 0, 'Lan Thủ Kho', ' lan thu kho ');
  A.kho.db.exec("UPDATE acc SET who='Nick Phụ' WHERE id='z2'");
  r.a = tin(G, 'An', 'text', 'báo giá máng cáp gửi lại nhé'); r.p = tin(G, 'An', 'photo', '', { href: 'https://photo-stal-1.zdn.vn/a1.png' }); r.f = tin(G, 'An', 'file', 'Bản vẽ.pdf', { name: 'Bản vẽ.pdf', size: 90, href: 'https://photo-stal-1.zdn.vn/f1' }); r.d = tin(R, 'Dung', 'text', 'máng cáp tới chưa'); tin('z2:0:42', 'Ai', 'text', 'chuyện riêng máng cáp'); r.l = tin(L, 'Lan', 'text', 'máng cáp nhập kho rồi');
  A.kho.setCx(r.a, '40009', '/-heart', 'Hoà'); A.kho.set('tv:z2:1:88', { n: 3 }); A.kho.set('z2.ban', ['41']); A.kho.set('nhan.z2', { ds: [] }); A.kho.setTen('z2', '41', 'Dung Kế Toán'); A.kho.setAnh('z2', 'u', '41', 'https://photo-stal-1.zdn.vn/av.png'); A.kho.db.exec("UPDATE conv SET kin=1 WHERE id='z2:0:42'");
  A.kho.q("INSERT INTO viec(id,title,st,conv,created,updated) VALUES('tl:9','Gửi lại báo giá','mo',?,?,?)").run(G, T, T); A.kho.q("INSERT INTO viec(id,title,st,conv,created,updated) VALUES('bot:9','Việc trên Sheet','mo',?,?,?)").run(G, T, T); A.kho.q("INSERT INTO gui(conv,text,at,st) VALUES(?,'chào',?,'hen')").run(R, Date.now() + N); A.kho.q("INSERT INTO nv(chu,conv,r,ts) VALUES('nhớ hỏi',?,?,?)").run(R, r.d, T); A.kho.tinhLai('z2'); A.kho.tinhLai('z1');
  await A.tep.lay(r.f).catch(() => {});
});
after(async () => { await A.tat(); for (const d of [B.dir, data]) fs.rmSync(d, { recursive: true, force: true }); });

test('nick do bot giữ thì không xoá được; tài khoản lạ thì báo lỗi', async () => {
  assert.equal((await goi('acc/bo', { acc: 'z1', kieu: 'cat' })).st, 400); assert.equal((await goi('acc/bo', { acc: 'z9', kieu: 'cat' })).st, 400); assert.equal((await goi('acc/bo', { acc: 'z2' })).st, 400, 'còn tin mà không nói rõ giữ hay xoá thì không làm gì'); assert.ok((await tt()).accs.some(a => a.id === 'z2'));
});
test('cất: tài khoản và mọi cuộc của nó không còn hiện ở đâu, tin vẫn còn', async () => {
  assert.deepEqual((await goi('acc/xem?acc=z2')).j, { cuoc: 3, tin: 5, hen: 1, viec: 2 }); assert.equal((await goi('acc/bo', { acc: 'z2', kieu: 'cat' })).st, 200);
  const s = await tt(); assert.ok(!s.accs.some(a => a.id === 'z2')); assert.deepEqual(s.cat.map(a => [a.id, a.kind, a.ten, a.n]), [['z2', 'zalo', 'Zalo Nick Phụ', 5]]); assert.ok(!(await ds()).some(x => x.startsWith('z2:'))); assert.ok((await ds()).includes(L)); assert.ok(!(await ds('q=kho')).includes(G));
  const t = (await goi(`search?q=${encodeURIComponent('máng cáp')}`)).j.tin; assert.deepEqual([...new Set(t.map(m => m.conv))], [L]); assert.ok(!(await goi('suu?loai=tep')).j.ds.some(m => m.conv.startsWith('z2:'))); assert.equal((await goi(`conv?id=${encodeURIComponent(G)}`)).st, 403); assert.ok(!A.viec.mo().some(v => v.conv === G)); assert.equal(dem('gui', "st='hen'"), 0);
  assert.equal(dem('msg', "conv LIKE 'z2:%' AND kind<>'undo'"), 5); assert.equal((await goi('acc/bo', { acc: 'z2', kieu: 'cat' })).st, 200, 'bấm hai lần không sao'); assert.equal((await tt()).cat.length, 1);
});
test('mở lại app thì vẫn đang cất; đưa lại thì về đúng như cũ, cuộc ẩn bằng mã vẫn ẩn', async () => {
  await A.tat(); await moMay(); assert.ok(!(await tt()).accs.some(a => a.id === 'z2')); assert.equal((await goi('acc/dua', { acc: 'z2' })).st, 200); const s = await tt(); assert.ok(s.accs.some(a => a.id === 'z2')); assert.deepEqual(s.cat, []); const l = await ds(); assert.ok(l.includes(G) && l.includes(R) && !l.includes('z2:0:42')); assert.equal(A.kho.conv('z2:0:42').kin, 1); assert.equal((await goi(`conv?id=${encodeURIComponent(G)}`)).j.tin.length, 3); assert.ok(A.viec.mo().some(v => v.id === 'tl:9'));
});
test('đang cất mà nối lại đúng tài khoản đó thì tự hiện ra', async () => {
  await goi('acc/bo', { acc: 'z2', kieu: 'cat' }); A.kho.q("UPDATE acc SET src='qr' WHERE id='z2'").run(); A.boAcc.soat(); assert.ok((await tt()).accs.some(a => a.id === 'z2')); assert.equal(A.kho.conv(G).kin, 0); A.kho.q("UPDATE acc SET src='' WHERE id='z2'").run();
});
test('đang nối thì app ngắt trước rồi mới cất; ngắt không được thì thôi', async () => {
  let ngat = 0; const n2 = A.nick.z2, cu = n2.ngat; A.kho.q("UPDATE acc SET src='qr' WHERE id='z2'").run(); n2.ngat = async () => { ngat++; }; const x = await goi('acc/bo', { acc: 'z2', kieu: 'cat' }); assert.equal(x.st, 502); assert.equal((await tt()).cat.length, 0); n2.ngat = async () => { ngat++; A.kho.q("UPDATE acc SET src='' WHERE id='z2'").run(); }; assert.equal((await goi('acc/bo', { acc: 'z2', kieu: 'cat' })).st, 200); assert.equal(ngat, 2); assert.equal((await tt()).cat.length, 1); n2.ngat = cu;
});
test('xoá hẳn: tin, tệp, tên, ảnh, việc của trợ lý mất sạch; tài khoản khác còn nguyên; ô có sẵn không tự mở lại', async () => {
  A.kho.q("INSERT OR IGNORE INTO viec(id,title,st,conv,created,updated) VALUES('bot:9','Việc trên Sheet','mo',?,?,?)").run(G, T, T); const tep = A.kho.db.prepare('SELECT path FROM tep WHERE r=? AND path IS NOT NULL').get(r.f)?.path; assert.ok(tep && fs.existsSync(tep)); const luu = path.join(data, 'truoc-gop'); fs.mkdirSync(luu, { recursive: true }); for (const f of ['z2-20260101.jsonl.gz', 'z1-20260101.jsonl.gz', 'z20-1.jsonl.gz']) fs.writeFileSync(path.join(luu, f), 'x'); assert.equal((await goi('acc/bo', { acc: 'z2', kieu: 'xoa' })).st, 200); await doi(async () => !(await tt()).cat.length);
  A.suu.muc.kip(); for (const [b, w] of [['msg', "conv LIKE 'z2:%'"], ['conv', "acc='z2'"], ['acc', "id='z2'"], ['ten', "acc='z2'"], ['anh', "id LIKE 'z2:%'"], ['kv', "k LIKE '%z2%' AND k NOT LIKE 'acc.%'"], ['viec', "id='tl:9'"], ['gui', "conv LIKE 'z2:%'"], ['cx', `r=${r.a}`], ['tep', `r=${r.f}`], ['timmon', "conv LIKE 'z2:%'"]]) assert.equal(dem(b, w), 0, b);
  assert.ok(!fs.existsSync(tep)); assert.deepEqual(fs.readdirSync(luu).sort(), ['z1-20260101.jsonl.gz', 'z20-1.jsonl.gz'], 'bản lưu tin đã gộp của tài khoản này cũng mất'); assert.equal(dem('viec', "id='bot:9'"), 1, 'việc trên Sheet của chủ thì không đụng'); assert.equal(dem('nv', "chu='nhớ hỏi' AND conv IS NULL"), 1, 'ghi chú tự viết còn'); assert.equal((await goi(`conv?id=${encodeURIComponent(L)}`)).j.tin.at(-1).text, 'máng cáp nhập kho rồi'); assert.equal((await goi(`search?q=${encodeURIComponent('máng cáp')}`)).j.tin.length, 1); nguyen();
  await A.tat(); await moMay(); assert.ok(!(await tt()).accs.some(a => a.id === 'z2')); assert.equal(dem('acc', "id='z2'"), 0);
});
test('nối thêm thì dùng lại ô vừa trống, và lần sau mở app ô đó còn', async () => {
  assert.equal((await goi('acc', { kind: 'zalo' })).j.id, 'z2'); await A.tat(); await moMay(); assert.ok((await tt()).accs.some(a => a.id === 'z2')); assert.ok(A.nick.z2);
});
test('tắt app giữa lúc đang xoá thì lần sau xoá tiếp, không đưa lại được nữa', async () => {
  const c = A.kho.db.prepare('INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,?,?,?,?,?)'); for (let i = 0; i < 6; i++) { c.run(`z2:0:9${i}00`, 'z2', `9${i}00`, 0, `Người ${i}`, ` nguoi ${i} `); for (let k = 0; k < 30; k++) tin(`z2:0:9${i}00`, 'Dung', 'text', `tin số ${k}`); } tin(L, 'Lan', 'text', 'tin cuối bảng'); A.kho.tinhLai('z2');
  A.boAcc.nghi = 40; await goi('acc/bo', { acc: 'z2', kieu: 'xoa' }); await doi(() => dem('conv', "acc='z2'") < 6); assert.ok(dem('conv', "acc='z2'") > 0); assert.equal((await goi('acc/dua', { acc: 'z2' })).st, 400); assert.equal((await tt()).cat[0].xoa, true); await A.tat(); await moMay(); assert.equal((await tt()).cat.length, 1); await A.boAcc.chay(); assert.equal(dem('msg', "conv LIKE 'z2:%'"), 0); assert.equal((await tt()).cat.length, 0); nguyen();
});
test('ô trống bỏ được ngay; cất đủ 5 ô thì nói rõ vì sao không thêm được', async () => {
  assert.equal((await goi('acc/bo', { acc: 'm2' })).st, 200); assert.ok(!(await tt()).accs.some(a => a.id === 'm2')); assert.equal((await goi('acc', { kind: 'mail' })).j.id, 'm2');
  for (const i of [2, 3, 4, 5]) { assert.equal((await goi('acc', { kind: 'zalo' })).j.id, `z${i}`); A.kho.db.prepare('INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,?,?,0,?,?)').run(`z${i}:0:41`, `z${i}`, '41', 'Dung', ' dung '); tin(`z${i}:0:41`, 'Dung', 'text', 'x'); A.kho.tinhLai(`z${i}`); await goi('acc/bo', { acc: `z${i}`, kieu: 'cat' }); }
  const x = await goi('acc', { kind: 'zalo' }); assert.equal(x.st, 400); assert.match(x.j.loi, /tính cả 4 tài khoản/);
});
test('cảm xúc của cụm ảnh: mỗi người tính một lần cho mỗi hình, biết ai chỉ thả vào ảnh nào', async () => {
  const a = [1, 2, 3].map(() => tin(L, 'Lan', 'photo', '', { href: 'https://photo-stal-1.zdn.vn/x.png' })), gui = async rs => (await goi(`cx?r=${rs.join(',')}`)).j; A.kho.set('z1.uid', '7'); for (const x of a) for (const [u, w] of [['61', 'Hoà'], ['62', 'Mai'], ['7', '']]) A.kho.setCx(x, u, '/-heart', w, T); A.kho.setCx(a[1], '61', '/-strong', 'Hoà', T + 5);
  const d = await gui(a); assert.deepEqual(d.hinh.map(h => [h.n, h.an]), [[3, 0], [1, 0]]); assert.deepEqual(d.ng.map(p => p.ten || 'mình'), ['mình', 'Hoà', 'Mai']); assert.equal(d.ng[0].me, 1); assert.deepEqual(d.ng[1].cx.map(c => c.r.length).sort(), [1, 3]); assert.deepEqual(d.ng[1].cx.find(c => c.r.length === 1).r, [a[1]]);
  const m = (await goi(`conv?id=${encodeURIComponent(L)}`)).j.tin.find(m => m.r === a[1]); assert.equal(m.cx[0].u.length, m.cx[0].ai.length); assert.equal(m.cx[0].ai[0], 'Bạn'); assert.equal(m.cx[0].u[0], '7');
  A.kho.setCx(a[0], '~3', 'e:🔥'); A.kho.setCx(a[0], '~4', 'e:🔥'); const k = (await gui([a[0]])).hinh.find(h => h.i === '🔥'); assert.deepEqual([k.n, k.an], [2, 2]); assert.equal((await goi('cx?r=999999')).st, 404); assert.equal((await goi(`cx?r=${a[0]},${dem('msg', '1') + 1e6}`)).st, 200);
});
test('xoá tài khoản nhiều bạn bè thì chỉ báo cho trang thưa thưa, không báo từng cuộc', async () => {
  await goi('acc/dua', { acc: 'z2' }); const c = A.kho.db.prepare('INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,?,?,0,?,?)'); A.kho.tx(() => { for (let i = 0; i < 400; i++) c.run(`z2:0:8${1000 + i}`, 'z2', `8${1000 + i}`, `Bạn ${i}`, ` ban ${i} `); }); let n = 0; const cu = A.boAcc.bao; A.boAcc.bao = () => { n++; cu(); }; const t = Date.now();
  await goi('acc/bo', { acc: 'z2', kieu: 'xoa' }); await A.boAcc.chay(); A.boAcc.bao = cu; assert.ok(n <= 4 + (Date.now() - t) / A.boAcc.thua, `báo ${n} lần`); assert.equal(dem('conv', "acc='z2'"), 0); nguyen();
});
test('ô chỉ còn dấu của tin đã xoá thì bỏ được ngay, không bắt giữ lại', async () => {
  await goi('acc/dua', { acc: 'z3' }); assert.equal((await goi('acc/bo', { acc: 'z3' })).st, 400); await A.kho.xoaConv('z3:0:41'); assert.ok(dem('msg', "conv='z3:0:41'")); assert.equal((await goi('acc/xem?acc=z3')).j.tin, 0); assert.equal((await goi('acc/bo', { acc: 'z3' })).st, 200); await A.boAcc.chay(); const s = await tt(); assert.ok(!s.accs.some(a => a.id === 'z3') && !s.cat.some(a => a.id === 'z3')); assert.equal(dem('msg', "conv LIKE 'z3:%'"), 0); nguyen();
});
test('tài khoản đã xoá khỏi danh sách: việc tự ghi vẫn nhắc mà không lộ tên người, câu tin; người trong thư, thư nháp cũng ẩn', async () => {
  await goi('acc/dua', { acc: 'z4' }); const m = tin('z4:0:41', 'Dung', 'text', 'chuyện của Dung'), so = async () => (await goi('nv')).j.ds.find(v => v.chu === 'Gọi lại'); assert.deepEqual(await goi('nv', { chu: 'Gọi lại', conv: 'z4:0:41', r: m }).then(x => [x.st, x.j.loi]), [200, undefined]); let v = await so(); assert.equal(v.ten, 'Dung'); assert.match(v.tin, /chuyện của Dung/); assert.equal(A.tro.viec().find(x => x.title === 'Gọi lại').convname, 'Dung');
  await goi('acc/bo', { acc: 'z4', kieu: 'cat' }); v = await so(); assert.ok(v); assert.ok(!/Dung|z4/.test(JSON.stringify(v))); const t = A.tro.viec().find(x => x.title === 'Gọi lại'); assert.equal(t.convname, null); assert.equal(t.conv, null); assert.equal((await goi('nv', { id: v.id, chu: 'Gọi lại chiều' })).st, 200); await goi('acc/dua', { acc: 'z4' }); assert.equal((await goi('nv')).j.ds.find(v => v.chu === 'Gọi lại chiều').ten, 'Dung', 'đưa lại thì vẫn gắn đúng cuộc cũ');
  const thu = (a, dc, ten, i) => A.kho.add({ id: `${a}:<${i}@x>`, conv: A.kho.setConv({ acc: a, zid: `t${i}`, type: 2, name: `Thư ${i}` }), ts: T + i, uid: dc, who: ten, self: false, kind: 'mail', text: 'nội dung', x: { sub: 'S', from: dc, to: [] } }); thu('m2', 'phuong@rieng.example', 'Phương Riêng', 1); thu('m1', 'phuong@chung.example', 'Phương Chung', 2); thu('m2', 'phuong@chung.example', 'Phương Chung', 3); A.kho.q("INSERT INTO thunhap(id,acc,luc,x) VALUES('n1','m2',1,?)").run(JSON.stringify({ toi: [], sub: 'nháp riêng', html: '', tep: [] }));
  const goiY = async () => (await goi('thu/goiy?q=phuong')).j.ds.map(x => x.dc).sort(), tim = async () => (await goi('tim?muc=nguoi&q=phuong')).j, hai = ['phuong@chung.example', 'phuong@rieng.example']; assert.deepEqual(await goiY(), hai); assert.match(JSON.stringify(await tim()), /rieng\.example/); assert.equal((await goi('thu')).j.ds.length, 1);
  await goi('acc/bo', { acc: 'm2', kieu: 'cat' }); assert.deepEqual(await goiY(), [hai[0]]); const k = JSON.stringify(await tim()); assert.ok(!/rieng\.example/.test(k)); assert.match(k, /chung\.example/); assert.ok(!/"acc":"m2"/.test(k)); assert.equal((await goi('thu')).j.ds.length, 0); assert.equal((await tt()).thu.m2, undefined);
  await goi('acc/bo', { acc: 'm2', kieu: 'xoa' }); await doi(async () => !(await tt()).cat.some(a => a.id === 'm2')); assert.deepEqual(await goiY(), [hai[0]]);
});
