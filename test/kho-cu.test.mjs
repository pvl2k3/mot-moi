// Kho Telegram còn mã hoá từ bản trước: chưa hỏi thì không gửi gì dạng đọc được, không chuyển, không xoá; chọn rồi mới làm. Kho đọc được và kho mới thì không đổi gì.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { claudeGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg } from './gia-tg.mjs';

const MK = 'mat-khau-thu', M = new MayTg(), doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 10)); } };
let A, U, ck = '', kho, D, z, so = 0; const K = crypto.randomBytes(32), SCR = { N: 2 ** 17, r: 8, p: 1, maxmem: 192 * 1048576 };
const goi = async (k, b, u = U) => { const q = await fetch(`${u}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
const TG = { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } }, O = d => ({ data: d, bot: '', port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhipLuu: 3e6, nhipDoc: 3e6, choTep: 40, zalo: vaoGia(z), kin: { nghi: 5, cho: 500 }, doc: { nghi: 0 }, luu: { nhipNk: 1e9, nghiGoi: 0 }, tg: TG, tep: { choPhepFn: () => false } });
const mo = async () => { A = await dung(O(D)); await A.xong; kho = A.kho; A.tep.trong = () => 1e12; U = `http://127.0.0.1:${A.port}`; }, tt = async () => (await goi('state')).j.luu, yen = () => doi(() => !A.luu.dangTep && !A.luu.dangNhip && !A.luu.dangAnh);
const noi = async () => { await doi(async () => (await tt())?.st === 'ok'); await yen(); }, nhip = async () => { A.luu.doi = A.luu.doiTep = 0; await A.luu.nhip(true); await yen(); A.luu.gomNk(0); A.doc.doi = 0; await A.doc.nhip(); };
const tin = (text, x = {}) => kho.add({ id: `z2:${++so}`, conv: kho.setConv({ acc: 'z2', zid: '801', type: 0, name: 'An' }), ts: Date.now() + so, uid: '801', who: 'An', kind: 'text', text, ...x });
const tep = (ten, b) => { const r = tin('', { kind: 'file', x: { name: ten } }), p = A.tep.duong(r, Date.now(), ten); fs.writeFileSync(p, b); A.tep.ghi(r, 0, { path: p, name: ten, mime: '', size: b.length, st: 'ok' }); return { r, b, p }; };
const dem = () => [...M.tin].filter(([k]) => k.startsWith('-100')).map(([k, l]) => `${k}:${l.length}:${l.at(-1)?.id}`).join(' '), nhan = (k, n = 2) => M.tin.get(k).map(m => m.message.split(/[ \n]/).slice(0, n).join(' ')), mo1 = async r => Buffer.from(await (await fetch(`${U}/f/${r}`, { headers: { cookie: ck } })).arrayBuffer());
const khoa = (aad, b) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', K, iv); c.setAAD(Buffer.from(aad)); return Buffer.concat([iv, c.update(b), c.final(), c.getAuthTag()]); };
/** Đổi kho đang có thành đúng dạng bản trước để lại: bản chụp, nhật ký và một tệp đều mã hoá, khoá bọc bằng mật khẩu nằm ở tin ghim */
const thanhCu = t => {
  const k = kho.get('luu.kenh'), m16 = crypto.randomBytes(16), boc = (mk, d) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', crypto.scryptSync(mk, Buffer.concat([m16, Buffer.from(d)]), 32, SCR), iv), x = Buffer.concat([c.update(K), c.final()]); return Buffer.concat([iv, c.getAuthTag(), x]).toString('base64'); }, dau = { v: 1, m: m16.toString('base64'), p: boc(MK, 'p'), r: boc('MAKHOIPHUC', 'r'), t: 1 };
  for (const m of M.tin.get(k)) if (/^mm2 (db|nk)/.test(m.message)) { m.message = m.message.split('\n')[0].replace('mm2', 'mm1'); const b = khoa(m.message, M.tepB.get(`${k}/${m.id}`)); M.tepB.set(`${k}/${m.id}`, b); m.media = MayTg.tep(b, 'goi.bin', 'application/octet-stream'); }
  M.tin.set(k, M.tin.get(k).filter(m => !m.message.startsWith('mm2 kho'))); const e = khoa(`mm1 tep ${t.r}:0`, t.b), g = M.bo(k, { out: true, message: 'mm1 tep cu 1', media: MayTg.tep(e, 'goi.bin', 'application/octet-stream') }, e).id, id = M.bo(k, { out: true, message: `mm1 khoa ${JSON.stringify(dau)}` }).id; M.dsGhim.clear(); M.dsGhim.add(`${k}/${id}`);
  kho.q('INSERT OR REPLACE INTO luu(r,i,k,tg,off,len,sha,ts,chac,ro) VALUES(?,0,?,?,0,?,?,1,1,0)').run(t.r, k, g, e.length, crypto.createHash('sha256').update(t.b).digest('hex')); fs.rmSync(t.p, { force: true }); kho.q('UPDATE tep SET path=NULL WHERE r=?').run(t.r);
  for (const [a, v] of Object.entries({ k: A.luu.khoa.goi({ k: K.toString('base64') }), goi: { ...dau, id }, ro: null, dau: null, tep: null, mkb: kho.get('mk') })) kho.set(`luu.${a}`, v);
};
let cu, moi, doiNk;
before(async () => {
  D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-khocu-')); z = await zaloGia({ toi: '70000', ten: 'Nick Phụ', nguoi: { 801: 'An' } }); await mo(); await goi('vao', { mk: MK });
});
after(async () => { await A.tat(); fs.rmSync(D, { recursive: true, force: true }); });

test('kho mới và kho đang ở dạng đọc được: không hỏi gì, tắt mở lại vẫn gửi nốt phần đang đợi', async () => {
  await goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await tt()).timXong); await goi('luu/tao', {}); await doi(async () => { const l = await tt(); return l.st === 'ok' && l.anh && !l.hang; }); await yen(); const k = kho.get('luu.kenh');
  assert.equal(kho.get('luu.ro'), true); assert.equal((await tt()).ma, undefined); assert.deepEqual(nhan(k).slice(-2), ['mm2 kho', 'mm2 db']); cu = tep('cu.bin', crypto.randomBytes(5000)); await nhip(); assert.equal(kho.q('SELECT ro FROM luu WHERE r=?').get(cu.r).ro, 1); assert.ok(kho.get('luu.tep'));
  tin('chữ ghi trước lúc tắt'); const n = M.tin.get(k).length; A.luu.mang = null; await A.tat(); assert.equal(fs.readdirSync(path.join(D, 'luu')).filter(f => f.endsWith('.nk')).length, 1); await mo(); await noi(); await doi(() => !fs.readdirSync(path.join(D, 'luu')).some(f => f.endsWith('.nk')));
  assert.deepEqual(nhan(k).slice(n), ['mm2 nk'], 'gửi nốt nhật ký, không chụp lại'); assert.equal((await tt()).ma, undefined); assert.equal(kho.get('luu.ro'), true);
});
test('kho còn mã hoá mà chưa hỏi: không gửi, không chuyển, không tạo nhóm đọc lại, không xoá gì; tệp cũ vẫn mở được', async () => {
  await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2?.tt.st === 'ok'); await goi('doc', { acc: 'z2', bat: false }); kho.q('DELETE FROM luu').run(); thanhCu(cu); await A.tat(); doiNk = path.join(D, 'luu', '000000999.nk'); fs.writeFileSync(doiNk, 'nhật ký còn mã hoá'); await mo(); await goi('doc', { acc: 'z2', bat: true }); await noi(); const d0 = dem();
  moi = tep('moi.bin', crypto.randomBytes(7000)); tin('tin riêng chưa cho gửi'); for (let i = 0; i < 3; i++) await nhip(); A.luu.giu = 0; await A.luu.chayTep(); A.luu.giu = 72e5; assert.equal(dem(), d0, 'không có gì mới trên Telegram');
  assert.ok(fs.existsSync(doiNk)); assert.ok(fs.existsSync(moi.p)); assert.ok(!kho.get('luu.ro')); const l = await tt(); assert.deepEqual([l.st, l.ma, l.con, l.conCu], ['ok', 'hoi', 1, 1]); assert.equal((await goi('luu/ngay', {})).st, 409); assert.equal(dem(), d0); assert.ok(cu.b.equals(await mo1(cu.r)), 'tệp mã hoá cũ vẫn mở được');
});
test('chọn giữ mã hoá: vẫn tạm dừng, nhớ sau khi khởi động lại; đổi mật khẩu thì khoá của kho đổi theo', async () => {
  assert.equal((await goi('luu/dang', {})).st, 400); assert.equal((await goi('luu/dang', { doc: false })).j.ma, 'giu'); const d0 = dem(), k = kho.get('luu.kenh'); await A.tat(); await mo(); await noi(); tin('thêm một tin'); await nhip(); assert.equal(dem(), d0); assert.equal((await tt()).ma, 'giu'); assert.ok(fs.existsSync(doiNk));
  kho.q('UPDATE luu SET ro=1').run(); A.luu.dem(); /* cả kho chỉ có bản chụp mã hoá thì cũng phải đổi khoá */ assert.equal((await goi('matkhau', { cu: MK, moi: 'mat-khau-hai' })).st, 200); await doi(() => kho.get('luu.mkb') === kho.get('mk') && !kho.get('luu.goi').cho); await doi(() => nhan(k).filter(x => x === 'mm1 khoa').length === 1); await yen(); kho.q('UPDATE luu SET ro=0').run(); A.luu.dem();
  assert.equal(nhan(k).filter(x => x === 'mm1 khoa').length, 1); assert.ok(!nhan(k).includes('mm2 kho')); assert.ok(nhan(k).every(x => !/^mm2/.test(x)), 'trên kênh không có gì đọc được');
});
test('dựng lại kho mã hoá trên máy mới: cũng phải hỏi trước khi chuyển', async () => {
  const D2 = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-khocu2-')), giu = [A, U, ck, kho, D]; ck = ''; D = D2; try {
    await mo(); await goi('vao', { mk: 'may-chu-moi' }); M.quet = null; await goi('tele/vao', {}); await doi(() => M.quet); M.quet(); assert.equal((await doi(async () => { const l = await tt(); return l.st === 'cokho' && l; })).cu.mo, false); await A.nick.t1.dangNap;
    assert.equal((await goi('luu/dung', { mk: 'may-chu-moi', chu: 'mat-khau-hai' })).st, 200); await doi(() => !kho.get('luu.goi').cho); await nhip(); const k = kho.get('luu.kenh'); assert.equal((await tt()).ma, 'hoi'); assert.ok(nhan(k).every(x => !/^mm2/.test(x))); assert.ok(kho.q("SELECT 1 FROM msg WHERE text='chữ ghi trước lúc tắt'").get());
  } finally { await A.tat(); [A, U, ck, kho, D] = giu; fs.rmSync(D2, { recursive: true, force: true }); }
});
test('chọn dạng đọc được: chụp lại cả kho, bỏ gói mã hoá đang đợi, gửi tệp mới, chuyển tệp cũ', async () => {
  const k = kho.get('luu.kenh'), n = M.tin.get(k).length; assert.equal((await goi('luu/dang', { doc: true })).st, 200); await yen(); await nhip(); await nhip(); const l = await tt(); assert.deepEqual([l.ma, l.con, l.conCu, l.loi], [undefined, 0, undefined, undefined]); assert.equal(fs.existsSync(doiNk), false); assert.equal(kho.get('luu.ro'), true); assert.equal(kho.get('luu.giu'), null);
  assert.ok(nhan(k).slice(n - 1).includes('mm2 db')); assert.ok(!nhan(k, 3).includes('mm1 tep cu'), 'gói cũ chuyển xong thì bỏ'); for (const t of [cu, moi]) { const d = kho.q('SELECT * FROM luu WHERE r=?').get(t.r); assert.equal(d.ro, 1); assert.ok(t.b.equals(M.tepB.get(`${d.k}/${d.tg}`))); } await A.doc.nhip(); assert.ok(kho.get('doc.z2')?.id, 'nhóm đọc lại chạy tiếp'); assert.equal((await goi('luu/dang', { doc: false })).st, 409, 'đã chuyển thì thôi');
});
