// App cài trên điện thoại: đường chờ chạy nền (nen=1) và cầu nối public/vo.js với public/goi.js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { dung } from '../server.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moTieng, tongDai } from './goi/tong-dai.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(15); } }; let A, U, ck, data, z, T;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const nghe = async q => { const c = new AbortController(), r = await fetch(`${U}/api/nghe${q}`, { headers: { cookie: ck }, signal: c.signal }), ds = []; (async () => { const d = r.body.pipeThrough(new TextDecoderStream()).getReader(); let b = ''; for (;;) { const { value, done } = await d.read(); if (done) break; b += value; let i; while ((i = b.indexOf('\n\n')) >= 0) { const m = /^event: (\w+)$/m.exec(b.slice(0, i)); b = b.slice(i + 2); if (m) ds.push(m[1]); } } ds.xong = true; })().catch(() => {}); return { ds, tat: () => c.abort() }; };
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: {} }); A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, ghi: { tai: () => 0 }, cuoc: { moTieng, moc: { dong: 300 }, mocZalo: { doChuong: 700, chuong: 900, tiengTruoc: 150 } }, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2.tt.st === 'ok'); T = await tongDai(z);
});
after(async () => { T?.dong(); await A?.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('đường chạy nền: chỉ nhận cuộc gọi và giờ nhắc, không bị coi là có người đang xem, vẫn tính là có máy đổ chuông', async () => {
  const phien = A.kho.q('SELECT id FROM phien').get().id; assert.equal(A.cuoc.coNguoi(), 0); const n = await nghe('?nen=1'); await doi(() => A.cuoc.coNguoi() === 1); assert.equal(A.day.dangMo(phien), false, 'đường nền không được làm tắt thông báo đẩy'); const m = await nghe(''); await doi(() => A.day.dangMo(phien)); assert.equal(A.cuoc.coNguoi(), 2); m.tat(); await doi(() => A.cuoc.coNguoi() === 1);
  z.tin('40001', 'chào anh', {}); T.goiToi(880001); await doi(() => n.ds.includes('cuocgoi')); await ngu(400); assert.deepEqual([...new Set(n.ds)].filter(x => !['cuocgoi', 'nhacviec'].includes(x)), []); assert.equal(A.cuoc.tt()?.st, 'do'); T.kia(880001, 'end_call'); await doi(() => A.cuoc.tt()?.st !== 'do'); n.tat(); await doi(() => A.cuoc.coNguoi() === 0);
});
test('chưa đăng nhập thì không nghe được đường chạy nền', async () => { assert.equal((await fetch(`${U}/api/nghe?nen=1`)).status, 401); });

const maVo = fs.readFileSync(new URL('../public/vo.js', import.meta.url), 'utf8');
const vo = (cua, ua = '') => { const w = { dispatchEvent: () => true, CustomEvent: class { constructor(k, o) { Object.assign(this, { k, ...o }); } }, ...cua, location: {}, navigator: { userAgent: ua } }; w.window = w; vm.runInNewContext(maVo, w); return w; };
test('vo.js: trình duyệt thường thì không có gì, app thì gửi đúng lời và nhận trả lời', async () => {
  assert.equal(vo({}).MotMoi, undefined); const ra = [], w = vo({ MotMoiMay: { gui: s => ra.push(JSON.parse(s)) } }), M = w.MotMoi; assert.equal(M.may, 'android'); assert.deepEqual(ra, [{ v: 'san' }]);
  const p = M.mic(); M.nhan({ t: 'tra', i: ra.at(-1).i }); await p; const p2 = M.mic(); M.nhan({ t: 'tra', i: ra.at(-1).i, loi: 'Chưa cho phép micro' }); await assert.rejects(p2, /Chưa cho phép micro/); M.noi({ so: 5, ma: 'x', cam: false }); assert.deepEqual(ra.at(-1), { so: 5, ma: 'x', cam: false, v: 'noi' }); M.cuoc(null); assert.deepEqual(ra.at(-1), { v: 'cuoc', c: null });
  const l = []; M.nhan({ t: 'goi', goi: { so: 5 } }); M.nghe = s => l.push(s); assert.deepEqual(l, [{ so: 5 }], 'gắn sau vẫn biết trạng thái trước đó'); M.nhan({ t: 'goi', goi: null }); assert.deepEqual(l, [{ so: 5 }, null]); M.nhan({ t: 'mo', u: 'viec' }); assert.equal(w.location.hash, 'viec'); const da = []; w.dispatchEvent = e => { da.push([e.k, e.detail]); return false; }; M.nhan({ t: 'mo', u: 'tin-z2:0:40001~7' }); assert.deepEqual(da, [['mobao', 'tin-z2:0:40001~7']]); assert.equal(w.location.hash, 'viec', 'trang đã tự lo thì thôi');
  const i = [], k = vo({ webkit: { messageHandlers: { motmoi: { postMessage: o => i.push(o) } } } }); assert.equal(k.MotMoi.may, 'iphone'); assert.equal(i[0].v, 'san');
});
test('vo.js: app điện thoại từ 1.0.1 mới có nút mở thư mục, và chỉ gửi mã tệp chứ không gửi đường dẫn', async () => {
  const ra = [], may = { MotMoiMay: { gui: s => ra.push(JSON.parse(s)) } }; for (const ua of ['', 'Mozilla/5.0 MotMoi/1.0.0', 'MotMoi/0.9.9']) assert.equal(vo(may, ua).MotMoiPC, undefined, ua);
  const w = vo(may, 'Mozilla/5.0 (Linux; Android 15) MotMoi/1.0.1'), P = w.MotMoiPC, p = P.tep(['12/0']); assert.deepEqual(ra.at(-1), { v: 'tepCo', ds: ['12/0'], i: 1 }); w.MotMoi.nhan({ t: 'tra', i: 1, kq: { '12/0': true } }); assert.deepEqual(await p, { '12/0': true });
  const m = P.moThuMuc('12/0', 'a.pdf'); assert.deepEqual(ra.at(-1), { v: 'tepMo', k: '12/0', ten: 'a.pdf', i: 2 }); w.MotMoi.nhan({ t: 'tra', i: 2, loi: 'Tệp đã bị xoá' }); await assert.rejects(m, /đã bị xoá/); const l = []; P.nghe(d => l.push(d)); w.MotMoi.nhan({ t: 'tep', d: { k: '12/0' } }); assert.deepEqual(l, [{ k: '12/0' }]);
});
