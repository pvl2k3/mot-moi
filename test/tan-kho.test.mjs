// Tin Telegram hẹn giờ tự xoá không bao giờ để chữ lại trong kho; tin đã thu hồi thì chỉ bỏ khỏi kho khi người dùng bật mục đó.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { claudeGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg, nguoi } from './gia-tg.mjs';

const MK = 'mat-khau-thu', M = new MayTg(), D = [], doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 10)); } };
const may = async zalo => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tan-')); D.push(d); const LOG = [], A = await dung({ data: d, bot: '', port: 0, claude: claudeGia, log: s => LOG.push(s), nen: false, hoan: 0, nhipLuu: 3e6, nhipDoc: 3e6, choTep: 40, ...(zalo ? { zalo: vaoGia(zalo), kin: { nghi: 5, cho: 500 } } : {}), doc: { nghi: 0 }, luu: { nhipNk: 1e9, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) } });
  await A.xong; A.tep.trong = () => 1e12; let ck = ''; const goi = async (k, b) => { const q = await fetch(`http://127.0.0.1:${A.port}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  await goi('vao', { mk: MK }); return { A, goi, LOG, d };
};
let X, A, kho, z, LAN; const T0 = Date.UTC(2026, 11, 20, 2, 5);
/** Mọi thứ đã đưa lên kênh dữ liệu, đã giải nén: nhật ký thì mở từng bảng, bản chụp thì nguyên tệp */
const tren = tu => { const k = kho.get('luu.kenh'); return M.tin.get(k).filter(m => m.media && m.id > tu).map(m => { const b = zlib.gunzipSync(M.tepB.get(`${k}/${m.id}`)); if (/^mm2 db/.test(m.message)) return { loai: 'db', b }; const j = JSON.parse(b); return { loai: 'nk', b: Buffer.concat([Buffer.from(JSON.stringify([j.kv, j.acc])), ...Object.values(j.cs).map(s => Buffer.from(s, 'base64'))]) }; }); };
const co = (chu, tu = 0) => tren(tu).filter(x => x.b.includes(chu)).map(x => x.loai).join(), dinh = () => M.tin.get(kho.get('luu.kenh')).at(-1).id;
const nk = async () => { A.luu.doi = A.luu.doiTep = 0; await A.luu.nhip(true); await doi(() => !A.luu.dangTep); assert.equal(A.luu.loi, ''); }, chup = async () => { A.luu.canAnh = true; await nk(); };
before(async () => {
  LAN = M.them(nguoi('41', 'Lan')); M.bo(LAN, { message: 'chào anh', tu: '41', truoc: 900 }); z = await zaloGia({ toi: '70000', ten: 'Nick Phụ', nguoi: { 801: 'An' } }); X = await may(z); ({ A } = X); kho = A.kho;
  await X.goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2?.tt.st === 'ok'); await X.goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await X.goi('state')).j.luu.timXong); await A.nick.t1.dangNap; assert.equal((await X.goi('luu/tao', {})).st, 200); await doi(async () => { const l = (await X.goi('state')).j.luu; return l.st === 'ok' && l.anh && !l.hang; }); await doi(() => !A.luu.dangTep && !A.luu.dangNhip);
});
after(async () => { await A.tat(); for (const d of D) fs.rmSync(d, { recursive: true, force: true }); });
const rCua = id => doi(() => kho.q('SELECT r FROM msg WHERE id=?').get(id)?.r);

test('tin hẹn giờ tự xoá: chữ không lên nhật ký, không lên bản chụp, lúc xoá cũng không lên lại chữ cũ', async () => {
  const BM = 'mật khẩu két là hoa sen', conv = `t1:0:${LAN}`, m = M.toi(LAN, { message: BM, tu: '41', ttlPeriod: 86400 }), r = await rCua(`t1:${m.id}`), p = M.toi(LAN, { message: 'dạ em nhớ rồi', tu: '41', replyTo: new Api.MessageReplyHeader({ replyToMsgId: m.id }) }), rp = await rCua(`t1:${p.id}`);
  assert.match(kho.q('SELECT reply FROM msg WHERE r=?').get(rp).reply, /hoa sen/, 'trong app thì khung trả lời vẫn có chữ'); const cuoi = M.toi(LAN, { message: `${BM}, đừng nói ai`, tu: '41', ttlPeriod: 86400 }), r2 = await rCua(`t1:${cuoi.id}`); assert.match(kho.conv(conv).last, /hoa sen/);
  // chữ đó còn nằm ở việc trợ lý ghi, khung trích trong khung hỏi trợ lý, bản nhắc, sổ gửi, bản nháp, bản dịch nhớ tạm
  const v = A.viec.them({ title: 'Việc thử', src: [{ r, conv, ts: 1 }] }); assert.match(kho.q('SELECT quote FROM viec WHERE id=?').get(v.id).quote, /hoa sen/); kho.q("INSERT INTO chat(ts,role,text,src) VALUES(1,'a','trả lời',?)").run(JSON.stringify([{ i: 1, r, x: BM }, { i: 2, r: rp, x: 'dạ em nhớ rồi' }])); kho.set('nhac', { quyet: [{ id: v.id, viec: 'a', src: [{ r, x: BM }] }] });
  kho.q("INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,1,'xong',?)").run(conv, BM, JSON.stringify({ trich: r, trichChu: `Lan: ${BM}` })); kho.q('INSERT INTO nhapd(conv,x,ts) VALUES(?,?,1)').run(conv, JSON.stringify({ chu: 'đang soạn', trich: { r, ai: 'Lan', chu: BM } })); kho.q("INSERT INTO dich(k,kq,ts) VALUES('k1','safe code hoa sen',1)").run(); kho.tx(() => kho.addChu(r, `chữ bóc ra: ${BM}`));
  const tu = dinh(); await nk(); assert.equal(co('hoa sen', tu), ''); assert.match(co('dạ em nhớ rồi', tu), /nk/, 'tin thường vẫn lên đủ'); assert.match(co('Việc thử', tu), /nk/); await chup(); assert.equal(co('hoa sen', tu), ''); assert.match(co('dạ em nhớ rồi', tu), /db/);
  // tới giờ, hoặc bên kia xoá: dòng cũ trong nhật ký cũng không có chữ
  const tu2 = dinh(); M.day('raw', new Api.UpdateDeleteMessages({ messages: [m.id], pts: 1, ptsCount: 1 })); await doi(() => kho.q('SELECT kind FROM msg WHERE r=?').get(r).kind === 'undo'); kho.q('UPDATE tan SET at=1 WHERE r=?').run(r2); A.nick.t1.donTan(); assert.equal(kho.q('SELECT text FROM msg WHERE r=?').get(r2).text, ''); assert.equal(kho.conv(conv).last, 'dạ em nhớ rồi');
  await nk(); assert.equal(co('hoa sen', tu2), ''); await chup(); assert.equal(co('hoa sen', tu2), ''); kho.q('UPDATE chat SET ts=2').run(); kho.q('UPDATE viec SET quote=quote||? WHERE id=?').run(' ', v.id); await nk(); assert.equal(co('hoa sen', tu2), '', 'tin đã tự xoá từ lâu mà chỗ khác còn trích thì vẫn che'); assert.equal(X.LOG.filter(l => /lọc chuyện riêng/.test(l)).length, 0);
});
test('tin còn hẹn giờ mà dựng lại ở máy mới: các tin khác đủ, dòng cuối đúng, không có dòng lạ', async () => {
  const m = M.toi(LAN, { message: 'câu thường cuối', tu: '41' }); await rCua(`t1:${m.id}`); await chup(); const t = M.toi(LAN, { message: 'bí mật ngày mai', tu: '41', ttlPeriod: 86400 }), rt = await rCua(`t1:${t.id}`); await nk(); assert.match(kho.conv(`t1:0:${LAN}`).last, /bí mật ngày mai/); await A.luu.ngot(); A.luu.dung = false;
  const Y = await may(); try {
    Y.A.luu.nhip = async () => {}; M.quet = null; await Y.goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await Y.goi('state')).j.luu.st === 'cokho'); await Y.A.nick.t1.dangNap; const xem = Y.A.kho; xem.q('DELETE FROM msg').run(); assert.equal((await Y.goi('luu/dung', { mk: MK })).st, 200);
    const c = xem.conv(`t1:0:${LAN}`), L = xem.q('SELECT r,text,kind FROM msg WHERE conv=? ORDER BY ts').all(c.id); assert.equal(c.last, 'câu thường cuối'); assert.ok(L.some(x => x.text === 'dạ em nhớ rồi')); assert.ok(!L.some(x => /bí mật/.test(x.text))); assert.equal(xem.q('SELECT count(*) n FROM tan').get().n, 0); assert.equal(xem.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); assert.ok(rt);
  } finally { await Y.A.tat(); }
});

/* ---- tin đã thu hồi ---- */
let so = 0; const them = (ten, l, zid = '801') => { const conv = kho.setConv({ acc: 'z2', zid, type: 0, name: ten }); return l.map(([who, text, phut = 0, o = {}]) => kho.add({ id: `z2:${9000 + ++so}`, conv, ts: T0 + (so + phut) * 6e4, uid: who ? '801' : '70000', self: who ? 0 : 1, who, kind: 'text', text, ...o })); }, ma = r => kho.q('SELECT id FROM msg WHERE r=?').get(r).id;
const chep = async () => { A.doc.doi = 0; await A.doc.nhip(); assert.equal(A.doc.loi, ''); }, nhom = () => kho.get('doc.z2').id, gui = () => M.tin.get(nhom()).filter(m => m.message || m.media), tgCua = r => kho.q('SELECT tg FROM docm WHERE r=?').get(r)?.tg, tinTg = r => M.tin.get(nhom()).find(m => m.id === tgCua(r)), thuHoi = r => { const id = ma(r); z.L.emit('undo', { data: { content: { globalMsgId: id.slice(3) } } }); assert.equal(kho.q('SELECT del FROM msg WHERE r=?').get(r).del, 1); };

test('chưa bật thì thu hồi không đụng gì tới kho: bản chép, tệp và bản chụp giữ nguyên như trước', async () => {
  const [a, b, c] = them('An', [['An', 'câu một để nguyên'], ['An', 'câu hai lỡ gửi'], ['An', '', 0, { kind: 'photo', x: { href: 'https://photo.zdn.vn/a.png' } }]]); await A.tep.lay(c); await chep(); await nk(); assert.equal(tgCua(a), tgCua(b)); const s = tinTg(b).message, n = gui().length, l = kho.q('SELECT * FROM luu WHERE r=?').get(c); assert.ok(l.chac > 0);
  assert.equal((await X.goi('state')).j.luu.xoa, false); thuHoi(b); thuHoi(c); M.xoa = null; await chep(); const tu = dinh(); await nk(); await chup(); assert.equal(M.xoa, null, 'không xoá gì trên Telegram'); assert.equal(gui().length, n); assert.equal(tinTg(b).message, s); assert.ok(M.tin.get(l.k).some(m => m.id === l.tg)); assert.match(co('câu hai lỡ gửi', tu), /db/); assert.equal(kho.q('SELECT count(*) n FROM xoak').get().n, 0);
});
test('bật rồi thì tin thu hồi từ đó mất khỏi bản chép, kênh tệp, nhật ký và bản chụp; trong app vẫn như cũ', async () => {
  assert.equal((await X.goi('set', { xoakho: true })).j.luu.xoa, true); const g = r => tinTg(r)?.message;
  const [a, b, c, d, e, f] = them('Bình', [['Lan', 'giữ câu này'], ['An', 'câu lỡ lời thứ nhất'], ['An', 'giữ câu sau'], ['An', '', 0, { kind: 'photo', x: { href: 'https://photo.zdn.vn/b.png' } }], ['An', 'câu lỡ lời thứ hai', 60], ['An', 'câu lỡ lời thứ hai bị trả lời', 0]], '802'); const id = ma(f).slice(3), [h] = them('Bình', [['', 'ừ anh biết rồi', 0, { reply: { who: 'An', text: 'câu lỡ lời thứ hai bị trả lời', g: id } }]], '802');
  await A.tep.lay(d); await chep(); await nk(); assert.equal(tgCua(a), tgCua(b)); assert.equal(tgCua(b), tgCua(c)); assert.equal(tgCua(e), tgCua(h)); assert.match(g(h), /\[Trả lời An: câu lỡ lời thứ hai bị trả lời\]/); const ld = kho.q('SELECT * FROM luu WHERE r=?').get(d), td = tgCua(d); assert.ok(ld.chac > 0);
  for (const r of [b, d, e, f]) thuHoi(r); await chep(); assert.equal(g(a), '20/12/2026\nAn  09:15\ngiữ câu này\ngiữ câu sau'.replace('09:15', g(a).match(/\d\d:\d\d/)[0])); assert.equal(tgCua(a), tgCua(c)); assert.equal(tgCua(b), 0); assert.equal(M.tin.get(nhom()).some(m => m.id === td), false); assert.ok(!gui().some(m => /lỡ lời/.test(m.message))); assert.match(g(h), /\[Trả lời An: tin đã thu hồi\]\nừ anh biết rồi/);
  const tu = dinh(); await nk(); assert.equal(co('lỡ lời', tu), ''); await chup(); assert.equal(co('lỡ lời', tu), ''); assert.match(co('giữ câu sau', tu), /db/); assert.equal(kho.q('SELECT 1 FROM luu WHERE r=?').get(d), undefined); assert.equal(M.tin.get(ld.k).some(m => m.id === ld.tg), false); await nk(); assert.equal(kho.q('SELECT 1 FROM luu WHERE r=?').get(d), undefined, 'không gửi lại tệp đã bỏ');
  assert.equal(kho.q('SELECT text FROM msg WHERE r=?').get(b).text, 'câu lỡ lời thứ nhất', 'trong app vẫn như trước'); assert.equal(kho.q('SELECT count(*) n FROM xoak WHERE st<>3').get().n, 0); assert.match(co('câu hai lỡ gửi', tu), /db/, 'tin thu hồi từ trước khi bật thì vẫn như cũ');
});
test('tin thường của Telegram bị bên kia xoá: chữ và tệp cũng mất khỏi kho khi đang bật', async () => {
  const m = M.toi(LAN, { message: 'phiếu tạm ứng gửi nhầm', tu: '41', media: MayTg.tep(PNG, 'phiếu.pdf') }, PNG), r = await rCua(`t1:${m.id}`); await A.tep.lay(r); await nk(); const l = kho.q('SELECT * FROM luu WHERE r=?').get(r); assert.ok(l.chac > 0); await chup();
  const tu = dinh(); M.day('raw', new Api.UpdateDeleteMessages({ messages: [m.id], pts: 1, ptsCount: 1 })); await doi(() => kho.q('SELECT kind FROM msg WHERE r=?').get(r).kind === 'undo'); await nk(); assert.equal(co('gửi nhầm', tu), '', 'giá trị cũ trong nhật ký cũng không có chữ'); await chup(); assert.equal(co('gửi nhầm', tu), ''); assert.equal(M.tin.get(l.k).some(x => x.id === l.tg), false); assert.equal(kho.q('SELECT 1 FROM luu WHERE r=?').get(r), undefined);
  // tin khác cùng tệp đó đã hết hạn link, chỉ trông vào bản này: chuyển cho tin kia dù chữ của tin bị xoá đã mất trong app
  const t = [1, 2].map(() => M.toi(LAN, { message: '', tu: '41', media: MayTg.tep(PNG, 'biên bản.pdf') }, PNG)), [r1, r2] = [await rCua(`t1:${t[0].id}`), await rCua(`t1:${t[1].id}`)]; await A.tep.lay(r1); await nk(); A.tep.ghi(r2, 0, { name: 'biên bản.pdf', size: PNG.length, st: 'het' }); const l1 = kho.q('SELECT * FROM luu WHERE r=?').get(r1); M.day('raw', new Api.UpdateDeleteMessages({ messages: [t[0].id], pts: 1, ptsCount: 1 })); await doi(() => kho.q('SELECT kind FROM msg WHERE r=?').get(r1).kind === 'undo'); await nk(); assert.ok(M.tin.get(l1.k).some(x => x.id === l1.tg)); assert.equal(kho.q('SELECT tg FROM luu WHERE r=?').get(r2).tg, l1.tg);
});
test('chữ đã lên nhật ký trước rồi mới thu hồi: dựng lại thì tin đó thành dòng đã thu hồi, chữ không quay lại', async () => {
  const [a, b] = them('Cường', [['An', 'câu còn'], ['An', 'câu rút lại sau']], '803'); await nk(); await chup(); const [c, d] = them('Cường', [['An', 'câu đã lên nhật ký'], ['', 'câu mình nhắn']], '803'); kho.q("INSERT INTO gui(conv,text,at,st) VALUES('z2:0:803','câu mình nhắn',1,'xong')").run(); await nk(); for (const r of [b, c, d]) thuHoi(r); const tu = dinh(); await nk(); for (const s of ['câu rút lại sau', 'câu đã lên nhật ký', 'câu mình nhắn']) assert.equal(co(s, tu), '', s); await A.luu.ngot(); A.luu.dung = false;
  const Y = await may(); try {
    Y.A.luu.nhip = async () => {}; M.quet = null; await Y.goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await Y.goi('state')).j.luu.st === 'cokho'); await Y.A.nick.t1.dangNap; assert.equal((await Y.goi('luu/dung', { mk: MK })).st, 200);
    const L = Y.A.kho.q('SELECT r,kind,text,del FROM msg WHERE conv=? ORDER BY ts').all('z2:0:803').map(x => [x.r, x.kind, x.text, x.del]); assert.deepEqual(L, [[a, 'text', 'câu còn', 0], [b, 'undo', '', 1], [c, 'undo', '', 1], [d, 'undo', '', 1]]); assert.equal(Y.A.kho.q("SELECT text FROM gui WHERE conv='z2:0:803'").get().text, ''); assert.equal((await Y.goi('state')).j.luu.xoa, true, 'lựa chọn đi theo kho');
  } finally { await Y.A.tat(); }
});
test('quá hạn sửa của Telegram thì gửi lại phần còn rồi xoá tin cũ; tin dài bị cắt thì xoá đủ các khúc', async () => {
  const dai = `đầu ${'đoạn dài lỡ gửi '.repeat(600)}cuối`, [a, b, c, d] = them('Dũng', [['An', 'câu trước còn'], ['An', 'câu lỡ quá hạn'], ['An', dai, 30], ['An', 'câu theo sau tin dài', 30]], '804'); await chep(); assert.equal(tgCua(a), tgCua(b)); assert.equal(tgCua(c), tgCua(d)); const cu = tgCua(a); assert.ok(gui().filter(m => /đoạn dài lỡ gửi/.test(m.message)).length >= 3); tinTg(a).date -= 3 * 86400;
  thuHoi(b); await chep(); assert.ok(tgCua(a) > cu); assert.match(tinTg(a).message, /An {2}\d\d:\d\d\ncâu trước còn$/); assert.equal(M.tin.get(nhom()).some(m => m.id === cu), false); thuHoi(c); await chep(); assert.ok(!gui().some(m => /đoạn dài lỡ gửi/.test(m.message))); assert.match(tinTg(d).message, /câu theo sau tin dài$/); assert.ok(!/đoạn dài/.test(tinTg(d).message)); assert.equal(gui().filter(m => /câu theo sau tin dài/.test(m.message)).length, 1);
});
test('tin thu hồi mà dòng đã bị xoá hẳn (xoá tài khoản, gộp tin) thì không chặn việc bỏ tệp của các tin sau', async () => {
  const [a, b] = them('Giang', [['An', '', 0, { kind: 'photo', x: { href: 'https://photo.zdn.vn/e.png' } }], ['An', '', 1, { kind: 'photo', x: { href: 'https://photo.zdn.vn/f.png' } }]], '806'); await A.tep.lay(b); await nk(); const l = kho.q('SELECT * FROM luu WHERE r=?').get(b); assert.ok(l); thuHoi(a); thuHoi(b); kho.q('DELETE FROM msg WHERE r=?').run(a);
  await nk(); assert.equal(X.LOG.filter(s => /xoá tệp của tin thu hồi/.test(s)).length, 0); assert.equal(M.tin.get(l.k).some(m => m.id === l.tg), false);
});
test('tệp còn tin khác dựa vào thì giữ lại cho tin đó; tắt thì thôi, tin chưa đụng tới coi như chưa bật', async () => {
  const x = { name: 'bản vẽ.pdf', size: PNG.length, href: 'https://file.zdn.vn/c' }, [a, b, c] = them('Em', [['An', 'bản vẽ.pdf', 0, { kind: 'file', x }], ['An', 'bản vẽ.pdf', 1, { kind: 'file', x }], ['An', 'bản vẽ.pdf', 2, { kind: 'file', x }]], '805'); await A.tep.lay(a); await nk(); const l = kho.q('SELECT * FROM luu WHERE r=?').get(a); assert.ok(l); A.tep.ghi(b, 0, { name: x.name, size: x.size, st: 'het' }); A.tep.ghi(c, 0, { name: x.name, size: x.size, st: 'het' }); thuHoi(c); // c cũng thu hồi rồi thì không tính là đang dùng
  thuHoi(a); await nk(); assert.ok(M.tin.get(l.k).some(m => m.id === l.tg), 'tin kia còn dùng thì tệp còn'); assert.equal(kho.q('SELECT tg FROM luu WHERE r=?').get(b).tg, l.tg); assert.equal(kho.q('SELECT 1 FROM luu WHERE r=?').get(a), undefined); const f = await A.tep.lay(b); assert.ok(PNG.equals(fs.readFileSync(f.path)));
  thuHoi(b); await nk(); assert.equal(M.tin.get(l.k).some(m => m.id === l.tg), false, 'không còn ai dùng thì xoá');
  const [d] = them('Em', [['An', 'câu vừa thu hồi thì tắt']], '805'); await chep(); await nk(); thuHoi(d); assert.equal((await X.goi('set', { xoakho: false })).j.luu.xoa, false); const s = tinTg(d).message; await chep(); assert.equal(tinTg(d).message, s); const tu = dinh(); await chup(); assert.match(co('câu vừa thu hồi thì tắt', tu), /db/); assert.equal(co('lỡ lời thứ nhất', tu), '', 'cái đã xoá thì không đưa lên lại');
});
