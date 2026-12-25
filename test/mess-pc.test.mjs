// Messenger đi ra mạng từ máy tính của chủ tài khoản: khai đúng trình duyệt, máy tắt thì dừng và báo rõ, không bao giờ tự quay về đi thẳng.
// Máy tính ở đây là một cổng SOCKS giả, Facebook là chương trình nối bản giả như mess.test.mjs.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { docCookie, docMay, soiDuong } from '../lib/mess.mjs';
import { claudeGia } from './gia.mjs';

const BIN = process.env.MM_MESS_GIA || path.join(import.meta.dirname, '..', 'mess', 'cau-gia'), BO = fs.existsSync(BIN) ? false : 'chưa dựng chương trình nối bản giả';
const NGU = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 20000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await NGU(15); } };
const tam = [], thuMuc = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-pc-')); tam.push(d); return d; }; after(() => { for (const d of tam) fs.rmSync(d, { recursive: true, force: true }); });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', CH = '"Not)A;Brand";v="8", "Chromium";v="157", "Google Chrome";v="157"', DAY = '"Not)A;Brand";v="8.0.0.0", "Chromium";v="157.0.8103.78", "Google Chrome";v="157.0.8103.78"', CK = 'sb=s; datr=d; c_user=900; xs=ok';
const DAU = [['accept', '*/*'], ['sec-ch-ua', CH], ['sec-ch-ua-full-version-list', DAY], ['sec-ch-ua-mobile', '?0'], ['sec-ch-ua-model', '""'], ['sec-ch-ua-platform', '"Windows"'], ['sec-ch-ua-platform-version', '"19.0.0"'], ['user-agent', UA]], MAY = { ua: UA, ch: CH, day: DAY, os: '"Windows"', osban: '"19.0.0"' };
const bash = `curl 'https://www.facebook.com/api/graphql/' \\\n${DAU.map(([k, v]) => `  -H '${k}: ${v}' \\\n`).join('')}  -b '${CK}' \\\n  --data-raw 'av=900'`;
// như Chrome chép cho cửa sổ lệnh Windows: mọi ký tự lạ có dấu ^ đằng trước, dấu nháy trong nội dung thành ^\^"
const c1 = v => `^"${v.replace(/"/g, '\u0001').replace(/[^\w\s:/.,;=\u0001-]/g, '^$&').replace(/\u0001/g, '^\\^"')}^"`, cmd = `curl ${c1('https://www.facebook.com/api/graphql/')} ^\r\n${DAU.map(([k, v]) => `  -H ${c1(`${k}: ${v}`)} ^\r\n`).join('')}  -b ${c1(CK)} ^\r\n  --data-raw ${c1('av=900')}`;
const ps = `$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession\n$session.UserAgent = "${UA}"\n${CK.split('; ').map(x => `$session.Cookies.Add((New-Object System.Net.Cookie("${x.split('=')[0]}", "${x.split('=')[1]}", "/", ".facebook.com")))`).join('\n')}\nInvoke-WebRequest -UseBasicParsing -Uri "https://www.facebook.com/" -Headers @{\n${DAU.filter(([k]) => k !== 'user-agent').map(([k, v]) => `  "${k}"="${v.replace(/"/g, '`"')}"`).join('\n')}\n}`;

/** Máy tính giả: che là 'mo', 'treo' (nhận nối mà không đáp, như lúc máy ngủ) hoặc 'tat' */
const mayGia = async () => {
  const m = { kieu: 'mo', n: 0, cong: 0 }, S = new Set(); let sv = null; const nghe = () => new Promise(ok => { sv = net.createServer(s => { S.add(s); s.on('close', () => S.delete(s)); s.on('error', () => {}); s.on('data', () => { m.n++; if (m.kieu === 'mo') s.write(Buffer.from([5, 0])); }); }); sv.listen(m.cong, '127.0.0.1', () => { m.cong = sv.address().port; ok(); }); });
  await nghe(); m.dat = async k => { m.kieu = k; if (k === 'tat') { for (const s of S) s.destroy(); await new Promise(r => sv.close(r)); sv = null; } else if (!sv) await nghe(); }; m.tra = () => { for (const s of S) s.write(Buffer.from([5, 0])); }; m.het = () => { for (const s of S) s.destroy(); sv?.close(); }; return m;
};
const may = async (data, them = {}) => {
  const LOG = [], A = await dung({ data, bot: '', port: 0, claude: claudeGia, log: (...a) => LOG.push(a.join(' ')), nen: false, hoan: 0, nhip: 60, nhipLuu: 3e6, mess: { bin: BIN, nghi: [60, 60], nghiTen: 0, nhipPC: 40, hanPC: 400, choPC: 1000, ...them }, tep: { fetchFn: async () => new Response('', { status: 404 }) } }); await A.xong; const U = `http://127.0.0.1:${A.port}`; let ck = '';
  const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao' && q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  const X = { A, LOG, goi, st: async () => (await goi('state')).j, acc: async id => (await goi('state')).j.accs.find(a => a.id === id), lay: async () => (await A.cauMess.hoi('gialay')).ds, vao: (chu = bash) => goi('mess/vao', { hieu: true, chu }) }; X.ok = id => doi(async () => (await X.acc(id))?.tt.st === 'ok');
  await goi('vao', { mk: 'mat-khau-thu' }); await goi('set', { gui: true }); return X;
};
const cauHinh = (data, j) => { const f = path.join(data, 'mess-pc.json'); fs.writeFileSync(`${f}.moi`, typeof j === 'string' ? j : JSON.stringify(j)); fs.renameSync(`${f}.moi`, f); fs.utimesSync(f, new Date(), new Date(Date.now() + Math.random() * 1e6)); };

test('đọc trình duyệt từ phần chép: cURL bash, cURL cmd, PowerShell; không phải Chrome trên máy tính thì bỏ', () => {
  assert.deepEqual(docMay(bash), MAY); assert.deepEqual(docMay(cmd), MAY); assert.deepEqual(docMay(ps), MAY); for (const s of [bash, cmd, ps]) assert.deepEqual(docCookie(s), { sb: 's', datr: 'd', c_user: '900', xs: 'ok' });
  assert.deepEqual(docMay(bash.replace(`'sec-ch-ua: "Not)A`, () => `$'sec-ch-ua: "Not\\u0021A`)).ch, CH.replace(')', '!')); assert.deepEqual(docMay(`curl "https://x" -H "user-agent: ${UA}" -H "sec-ch-ua: ${CH.replace(/"/g, '\\"')}" -H "sec-ch-ua-platform: \\"Windows\\""`), { ua: UA, ch: CH, os: '"Windows"' });
  for (const s of [CK, `curl 'https://x' -b '${CK}'`, bash.replace(/Chrome\/157/g, 'Firefox/157'), bash.replace(/ -H 'sec-ch-ua: [^\n]*\n/, '\n'), bash.replace('Safari/', 'Mobile Safari/'), bash.replace('Safari/537.36', 'Safari/537.36 OPR/141.0.0.0'), bash.replace('KHTML', 'coc_coc_browser KHTML'), bash.replace('"Chromium";v="157"', '"Chromium";v="140"'), null, {}, '']) assert.equal(docMay(s), null);
});

test('hỏi thử đường qua máy tính: thông, treo, đóng', async () => {
  const m = await mayGia(); assert.equal(await soiDuong(m.cong, 300), true); await m.dat('treo'); assert.equal(await soiDuong(m.cong, 100), false); await m.dat('tat'); assert.equal(await soiDuong(m.cong, 300), false); m.het();
});

test('qua máy tính: đăng nhập, máy tắt thì dừng và báo, bật lại thì tự nối, app mở lại lúc máy tắt cũng không đi thẳng', { skip: BO }, async () => {
  const m = await mayGia(), data = thuMuc(); cauHinh(data, `\uFEFF${JSON.stringify({ cong: m.cong, may: 'PC-NHA<b>' })}`); let X = await may(data); assert.deepEqual((await X.st()).mess, { may: 'PC-NHAb' });
  const t = await X.vao(`curl 'https://www.facebook.com/' -b '${CK}'`); assert.equal(t.st, 400); assert.match(t.j.loi, /không có thông tin trình duyệt/); assert.equal(await X.acc('f1'), undefined);
  assert.equal((await X.vao()).st, 200); await X.ok('f1'); const d = await X.lay(); assert.ok(d.includes(`đường 127.0.0.1:${m.cong}`), d.join()); assert.ok(d.includes('trình duyệt Chrome trên Windows'), d.join());
  // chập chờn một chút thì để yên
  const p = X.A.cauMess.p; await m.dat('treo'); await doi(async () => (await X.st()).mess.tat); await NGU(100); await m.dat('mo'); await doi(async () => !(await X.st()).mess.tat); await NGU(300); assert.equal(X.A.cauMess.p, p, 'đứt ngắn thì không mở lại chương trình');
  // tắt lâu
  await m.dat('tat'); await doi(async () => (await X.acc('f1')).tt.st === 'dut'); await doi(() => !X.A.cauMess.p); assert.equal(p.exitCode, 0, 'dừng gọn, không giết ngang'); let a = await X.acc('f1'); assert.equal(a.tt.loi, 'Máy PC-NHAb đang tắt, ngủ, mất mạng hoặc chưa đăng nhập Windows. Messenger tự nối lại khi máy đó sẵn sàng.'); assert.equal(a.src, 'qr'); await NGU(400); assert.equal(X.A.cauMess.p, null, 'máy còn tắt thì không mở');
  const dong = X.LOG.length; await NGU(400); assert.ok(X.LOG.length - dong <= 2, `máy tắt thì không ghi nhật ký liên tục: ${X.LOG.slice(dong).join(' | ')}`); assert.ok(X.LOG.some(l => /tạm dừng/.test(l))); await assert.rejects(X.A.nick.f1.gui('f1:0:901', { text: 'a' }), /đang tắt, ngủ, mất mạng/);
  assert.equal((await X.vao(bash.replace(/900/g, '902'))).st, 200); await doi(async () => /^Chưa đăng nhập được vì máy PC-NHAb đang tắt/.test((await X.acc('f2'))?.tt.loiVao || '')); assert.equal(X.A.cauMess.p, null);
  await m.dat('mo'); await X.ok('f1'); assert.ok((await X.lay()).includes(`đường 127.0.0.1:${m.cong}`)); await X.A.tat();
  // app mở lại trong lúc máy tắt
  await m.dat('tat'); X = await may(data); await doi(async () => /đang tắt/.test((await X.acc('f1')).tt.loi || '')); await NGU(300); assert.equal(X.A.cauMess.p, null); await m.dat('mo'); await X.ok('f1'); await X.A.tat(); m.het();
});

test('tệp cấu hình mất, hỏng, đổi cổng, bỏ hẳn', { skip: BO }, async () => {
  const m = await mayGia(), m2 = await mayGia(), data = thuMuc(), f = path.join(data, 'mess-pc.json'); let X = await may(data); assert.equal((await X.st()).mess, true); assert.equal((await X.vao(`curl 'https://www.facebook.com/' -b '${CK}'`)).st, 200, 'đi thẳng thì không đòi'); await X.ok('f1'); assert.ok(!(await X.lay()).some(x => /đường|trình duyệt/.test(x)));
  const mo = async c => { await doi(async () => X.A.cauMess.san && X.A.cauMess.congDang === c); await X.ok('f1'); return (await X.lay()).filter(x => x.startsWith('đường')); };
  cauHinh(data, { cong: m.cong, may: 'A' }); assert.deepEqual(await mo(m.cong), [`đường 127.0.0.1:${m.cong}`], 'có đường mới thì đổi ngay'); cauHinh(data, { cong: m2.cong, may: 'B' }); assert.deepEqual(await mo(m2.cong), [`đường 127.0.0.1:${m2.cong}`]);
  const p = X.A.cauMess.p; fs.rmSync(f); await NGU(200); assert.equal(X.A.cauMess.p, p); assert.deepEqual((await X.st()).mess, { may: 'B' }, 'mất tệp thì nhớ trong kho'); await X.A.tat(); X = await may(data); assert.deepEqual(await mo(m2.cong), [`đường 127.0.0.1:${m2.cong}`]); cauHinh(data, '{hỏng'); await NGU(200); assert.equal(X.A.cauMess.congDang, m2.cong);
  await m2.dat('tat'); cauHinh(data, { cong: 0 }); assert.deepEqual(await mo(0), [], 'ghi số 0 mới quay về đi thẳng'); assert.equal((await X.st()).mess, true); await X.A.tat();
  const moi = thuMuc(); cauHinh(moi, '{hỏng'); X = await may(moi); assert.equal((await X.vao()).st, 200); await doi(async () => /mess-pc\.json hỏng/.test((await X.acc('f1')).tt.loiVao || '')); assert.equal(X.A.cauMess.p, null); await X.A.tat(); m.het(); m2.het();
});

test('chương trình nối bản cũ không biết đi qua máy tính thì không được giao phiên', { skip: BO }, async () => {
  const m = await mayGia(), data = thuMuc(), cu = path.join(thuMuc(), 'cau-cu'), dau = `${cu}.dau`; fs.writeFileSync(cu, `#!/bin/sh\nif [ "$1" = -phienban ]; then echo 1; exit 0; fi\ntouch '${dau}'\ncat > /dev/null\n`, { mode: 0o755 }); cauHinh(data, { cong: m.cong, may: 'A' });
  const X = await may(data, { bin: cu }); assert.equal((await X.vao()).st, 200); await doi(async () => /bản cũ/.test((await X.acc('f1')).tt.loiVao || '')); await NGU(200); assert.equal(fs.existsSync(dau), false); await X.A.tat(); m.het();
});

test('vừa đổi đường là không giao gì cho chương trình đang chạy đường cũ, không đợi tới nhịp xem đường', { skip: BO }, async () => {
  const m = await mayGia(), data = thuMuc(), cham = path.join(thuMuc(), 'cau-cham'); fs.writeFileSync(cham, `#!/bin/sh\n[ "$1" = -phienban ] || sleep 0.6\nexec '${path.resolve(BIN)}' "$@"\n`, { mode: 0o755 }); let X = await may(data, { nhipPC: 1e7 }); const C = X.A.cauMess, coDuong = async () => (await X.lay()).filter(x => x.startsWith('đường'));
  await X.vao(); await X.ok('f1'); const p = C.p; assert.deepEqual(await coDuong(), []); cauHinh(data, { cong: m.cong, may: 'A' }); assert.equal(C.san, false); await assert.rejects(X.A.nick.f1.gui('f1:0:901', { text: 'a' })); assert.equal(C.p, p);
  assert.equal((await X.vao(bash.replace(/900/g, '902'))).st, 200); await X.ok('f2'); assert.notEqual(C.p, p); assert.deepEqual(await coDuong(), [`đường 127.0.0.1:${m.cong}`]); await X.ok('f1'); await X.A.tat();
  // phiên đã bị Facebook kết thúc mà chương trình còn chạy đường cũ, rồi đăng nhập lại
  const d2 = thuMuc(); X = await may(d2, { nhipPC: 1e7 }); await X.vao(); await X.ok('f1'); X.A.nick.f1.nhanTT({ st: 'mat', loi: 'x' }); cauHinh(d2, { cong: m.cong, may: 'A' }); await X.vao(); await X.ok('f1'); assert.ok((await X.lay()).includes(`đường 127.0.0.1:${m.cong}`)); await X.A.tat();
  // đang mở dở theo đường cũ thì đổi
  const d3 = thuMuc(); X = await may(d3, { nhipPC: 1e7, bin: cham }); await X.vao(); await doi(() => X.A.cauMess.dangMo && X.A.cauMess.p); cauHinh(d3, { cong: m.cong, may: 'A' }); await X.ok('f1'); assert.ok((await X.lay()).includes(`đường 127.0.0.1:${m.cong}`)); await X.A.tat();
  // đang đi thẳng mà tệp mới ghi bị hỏng: không rõ phải đi qua máy nào thì dừng
  const d4 = thuMuc(); X = await may(d4); await X.vao(`curl 'https://www.facebook.com/' -b '${CK}'`); await X.ok('f1'); cauHinh(d4, '{hỏng'); await doi(() => !X.A.cauMess.p); await NGU(300); assert.equal(X.A.cauMess.p, null); await X.A.tat(); m.het();
});

test('máy tắt giữa chừng: không che lời báo bị đăng xuất, bước PIN và lời báo cũ không nằm lại', { skip: BO }, async () => {
  const m = await mayGia(), data = thuMuc(); cauHinh(data, { cong: m.cong, may: 'A' }); const X = await may(data, { choPC: 200 }), C = X.A.cauMess, tt = async id => (await X.acc(id)).tt; await X.vao(); await X.ok('f1');
  await X.vao(bash.replace(/900/g, '903').replace('xs=ok', 'xs=coma')); await doi(async () => (await tt('f2'))?.hoi); X.A.nick.f1.nhanTT({ st: 'mat', loi: 'Facebook đã kết thúc phiên này.' }); await m.dat('tat'); await doi(() => !C.p); await NGU(150); assert.equal((await tt('f2')).hoi, undefined, 'bước PIN mất theo chương trình'); assert.equal((await X.acc('f1')).mat, true); assert.match((await tt('f1')).loi, /kết thúc phiên/);
  await X.vao(); await doi(async () => /^Chưa đăng nhập được/.test((await tt('f1')).loiVao || '')); assert.equal((await X.acc('f1')).mat, true); await m.dat('mo'); await X.ok('f1'); assert.equal((await tt('f1')).loiVao, undefined, 'nối được thì bỏ lời báo cũ'); await X.ok('f2'); await X.A.tat(); m.het();
});

test('bỏ đăng nhập lúc đang hỏi đường, ngắt lúc máy tắt rồi nối tài khoản khác, dán cả danh sách dài', { skip: BO }, async () => {
  const m = await mayGia(), data = thuMuc(); cauHinh(data, { cong: m.cong, may: 'A' }); const X = await may(data, { nhipPC: 1e7, hanPC: 3000 }), C = X.A.cauMess;
  await m.dat('treo'); const n = m.n; await X.vao(); await doi(() => m.n > n); await X.goi('mess/huy', { acc: 'f1' }); m.kieu = 'mo'; m.tra(); await NGU(500); assert.equal(C.p, null, 'đã bỏ thì không mở chương trình'); assert.equal((await X.acc('f1')).tt.st, 'chua');
  const dai = `curl 'https://www.facebook.com/ajax/' \\\n  -H 'user-agent: ${UA}' ;\n`.repeat(1500) + bash; assert.ok(dai.length > 2e5); assert.equal((await X.vao(dai)).st, 200); await X.ok('f1');
  await X.vao(bash.replace(/900/g, '902')); await X.ok('f2'); await m.dat('tat'); await C.dung(); await X.goi('ngat', { acc: 'f1' }); assert.equal((await X.acc('f1')).src, ''); await m.dat('mo'); await X.vao(bash.replace(/900/g, '903')); await X.ok('f1'); await X.ok('f2'); assert.equal((await X.acc('f1')).tt.loiVao, undefined);
  await X.A.tat(); m.het();
});
