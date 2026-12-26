// Thử cả chương trình cầu với một Facebook giả (go build -tags gia). Chạy: CAU=./cau-gia node --test thu/
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Noi, dangChay } from './noi.mjs';

const BIN = path.resolve(process.env.CAU || './cau-gia');
const CK = { c_user: '900', xs: 'ok', datr: 'd', sb: 's' };
const thu = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mess-'));
const khoa = () => randomBytes(32).toString('hex');

async function mo(them = {}) {
  const dir = thu(), k = khoa();
  const n = new Noi(BIN); n.dir = dir; n.khoa = k;
  const r = await n.goi('mo', { dir, khoa: k });
  assert.deepEqual(r.ds, []);
  if (them.vao !== false) {
    const x = await n.goi('vao', { acc: 'f1', cookies: CK });
    assert.equal(x.buoc, 'xong'); assert.equal(x.uid, '900'); assert.equal(x.ten, 'Chủ Tài Khoản');
    await n.doi(s => s.viec === 'tt' && s.st === 'ok');
  }
  return n;
}
afterEach(() => { for (const p of dangChay) p.kill('SIGKILL'); });
const sach = s => { const { so, ...x } = s; return x; };

test('đăng nhập: thiếu cookie, bị đòi xác minh, hỏi PIN sai rồi đúng, trùng tài khoản', async () => {
  const n = await mo({ vao: false });
  let r = await n.tho('vao', { acc: 'f1', cookies: { c_user: 'abc' } });
  assert.match(r.loi, /[ạ-ỹ]/); console.log('   ', r.loi);
  r = await n.tho('vao', { acc: 'f1', cookies: { c_user: '900', xs: '', datr: 'x' } }); console.log('   ', r.loi); assert.ok(r.loi);
  r = await n.tho('vao', { acc: 'f1', cookies: { ...CK, xs: 'xacminh' } }); console.log('   ', r.loi); assert.match(r.loi, /xác minh|facebook\.com/i);
  r = await n.goi('vao', { acc: 'f1', cookies: { ...CK, xs: 'coma' } });
  assert.equal(r.buoc, 'hoi'); assert.deepEqual(r.o, ['pin']);
  r = await n.goi('buoc', { acc: 'f1', truong: { pin: '000000' } });
  assert.equal(r.buoc, 'hoi'); console.log('   ', r.nhac); assert.match(r.nhac, /4/);
  r = await n.goi('buoc', { acc: 'f1', truong: { pin: '123456' } });
  assert.equal(r.buoc, 'xong');
  r = await n.tho('buoc', { acc: 'f1', truong: { pin: '123456' } }); assert.match(r.loi, /quá hạn/);
  r = await n.tho('vao', { acc: 'f2', cookies: CK }); assert.match(r.loi, /chỗ khác/);
  r = await n.tho('vao', { acc: 'f1', cookies: { ...CK, c_user: '901' } }); assert.match(r.loi, /Ngắt/);
  r = await n.tho('vao', { acc: 'xx', cookies: CK }); assert.ok(r.loi);
  const ds = (await n.goi('ds')).ds; assert.equal(ds.length, 1); assert.equal(ds[0].acc, 'f1'); assert.equal(ds[0].tt?.st, 'ok');
  await n.dung();
});

test('cuộc mới, tin cũ, xin thêm tin cũ', async () => {
  const n = await mo();
  await n.gia('f1', { viec: 'cuoc', cuoc: '555', so: 45 });
  await n.doi(s => s.viec === 'tin' && s.chu === 'Tin cũ số 45');
  await n.yen();
  const phong = n.su.filter(s => s.viec === 'phong');
  assert.equal(phong.at(-1).ten, 'Gia đình'); assert.equal(phong.at(-1).nhom, true); assert.equal(phong.at(-1).conv, '555');
  let tin = n.su.filter(s => s.viec === 'tin');
  assert.equal(tin.length, 20, 'mỗi cuộc lấy 20 tin gần nhất');
  assert.ok(tin.every(t => t.cu || t.moi === undefined || !t.moi), 'tin cũ không được coi là tin mới');
  console.log('    mẫu tin cũ', JSON.stringify(sach(tin[0])));
  n.xoa();
  let r = await n.goi('cuhon', { acc: 'f1', conv: '555' });
  await n.yen();
  tin = n.su.filter(s => s.viec === 'tin'); assert.equal(tin.length, 25); assert.ok(tin.some(t => t.chu === 'Tin cũ số 1'));
  console.log('    lần 1', r);
  if (!r.het) { r = await n.goi('cuhon', { acc: 'f1', conv: '555' }); console.log('    lần 2', r); }
  assert.equal(r.het, true);
  r = await n.goi('tv', { acc: 'f1', conv: '555' });
  assert.deepEqual(r.ds.map(x => x.ten).sort(), ['Anh Hai', 'Bạn Cũ', 'Chủ Tài Khoản', 'Mẹ']);
  assert.equal(r.ds.filter(x => x.toi).length, 1);
  await n.dung();
});

test('nhận đủ loại tin', async () => {
  const n = await mo();
  const nhan = async v => { await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', ...v }); return n.doi(s => s.viec === 'tin' && s.mid === v.mid); };
  let t = await nhan({ mid: 'fb:mid.$a1', chu: 'Con ăn cơm chưa?' });
  assert.equal(t.loai, 'text'); assert.equal(t.chu, 'Con ăn cơm chưa?'); assert.equal(t.ai, 'Mẹ'); assert.equal(t.toi, false); assert.equal(t.conv, '901'); assert.equal(t.nhom, false);
  const p = n.su.filter(s => s.viec === 'phong').at(-1); assert.equal(p.ten, 'Mẹ'); assert.ok(p.anh);
  console.log('    tin', JSON.stringify(sach(t)), '\n    phòng', JSON.stringify(sach(p)));
  t = await nhan({ mid: 'fb:mid.$a2', uid: '900', chu: 'Rồi mẹ' }); assert.equal(t.toi, true);
  t = await nhan({ mid: 'fb:mid.$a3', loai: 'photo', chu: 'Ảnh nhà' });
  assert.equal(t.loai, 'photo'); assert.equal(t.chu, 'Ảnh nhà'); assert.equal(t.tep.ten, 'anh.png'); assert.equal(t.tep.w, 320); assert.ok(t.tep.id);
  const dich = path.join(n.dir, 'tai.png');
  let r = await n.goi('taive', { acc: 'f1', media: t.tep.id, dich, max: 1e6 }); assert.equal(r.mime, 'image/png'); assert.equal(fs.statSync(dich).size, r.size);
  fs.rmSync(dich);
  r = await n.goi('taive', { acc: 'f1', media: t.tep.id, dich, max: 10 }); assert.equal(r.lon, true); assert.ok(!fs.existsSync(dich));
  r = await n.tho('taive', { acc: 'f1', media: 'bay/../../x', dich, max: 10 }); assert.ok(r.loi); assert.ok(!fs.existsSync(dich));
  r = await n.goi('taive', { acc: 'f1', media: p.anh, dich }); assert.equal(r.mime, 'image/png');
  t = await nhan({ mid: 'fb:mid.$a4', loai: 'photo' }); assert.equal(t.chu, '');
  t = await nhan({ mid: 'fb:mid.$a5', loai: 'video' }); assert.equal(t.loai, 'video');
  t = await nhan({ mid: 'fb:mid.$a6', loai: 'gif' }); assert.equal(t.loai, 'gif');
  t = await nhan({ mid: 'fb:mid.$a7', loai: 'voice' }); assert.equal(t.loai, 'voice'); assert.equal(t.tep.dai, 5000);
  t = await nhan({ mid: 'fb:mid.$a8', loai: 'file' }); assert.equal(t.loai, 'file'); assert.equal(t.tep.ten, 'Hop dong.pdf');
  t = await nhan({ mid: 'fb:mid.$a9', loai: 'sticker' }); assert.equal(t.loai, 'sticker');
  t = await nhan({ mid: 'fb:mid.$b1', loai: 'loc', chu: 'Nhà mình' }); assert.equal(t.loai, 'loc'); assert.equal(t.geo.lat, 10.776889);
  t = await nhan({ mid: 'fb:mid.$b2', loai: 'call', chu: 'Missed video call' }); assert.equal(t.loai, 'call'); assert.deepEqual(t.goi, { video: true, nho: true });
  t = await nhan({ mid: 'fb:mid.$b3', loai: 'link', chu: 'https://example.com/bai' }); assert.equal(t.link.ten, 'Tiêu đề bài');
  t = await nhan({ mid: 'fb:mid.$b4', loai: 'note', chu: 'Took a screenshot' }); assert.equal(t.loai, 'note'); assert.equal(t.chu, 'Đã chụp màn hình cuộc trò chuyện.');
  t = await nhan({ mid: 'fb:mid.$b5', chu: 'Trả lời', tl: 'fb:mid.$a1' }); assert.equal(t.tl, 'fb:mid.$a1');
  t = await nhan({ mid: 'fb:mid.$b6', cuoc: '555', chu: '@Chủ ơi', nhac: true }); assert.equal(t.nhac, true); assert.equal(t.nhom, true);
  // tin mã hoá tới lại, lần sau mở được
  t = await nhan({ mid: 'fb:mid.$b7', loai: 'mahoa' }); assert.equal(t.cho, true); assert.match(t.chu, /chưa mở được/);
  await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', mid: 'fb:mid.$b7', loai: 'nangcap', chu: 'Mở được rồi' });
  t = await n.doi(s => s.viec === 'sua' && s.mid === 'fb:mid.$b7'); assert.equal(t.chu, 'Mở được rồi'); assert.equal(t.loai, 'text');
  // trùng: cùng một tin tới hai lần chỉ báo một lần
  await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', mid: 'fb:mid.$a1', chu: 'Con ăn cơm chưa?' }); await n.yen();
  assert.equal(n.su.filter(s => s.viec === 'tin' && s.mid === 'fb:mid.$a1').length, 1);
  await n.dung();
});

test('sửa, thu hồi, cảm xúc, đã xem, đã nhận, đang gõ, tắt báo, đổi tên', async () => {
  const n = await mo();
  await n.gia('f1', { viec: 'tin', cuoc: '555', uid: '901', mid: 'fb:1', chu: 'Chào cả nhà' });
  await n.doi(s => s.mid === 'fb:1');
  await n.gia('f1', { viec: 'sua', cuoc: '555', uid: '901', mid: 'fb:1', chu: 'Chào cả nhà nha' });
  let t = await n.doi(s => s.viec === 'sua'); assert.equal(t.chu, 'Chào cả nhà nha');
  await n.gia('f1', { viec: 'cx', cuoc: '555', uid: '902', mid: 'fb:1', icon: '❤️' });
  t = await n.doi(s => s.viec === 'cx'); assert.equal(t.uid, '902'); assert.equal(t.icon, '❤️'); assert.equal(t.ai, 'Anh Hai'); assert.equal(t.mid, 'fb:1');
  await n.gia('f1', { viec: 'cx', cuoc: '555', uid: '902', mid: 'fb:1', icon: '😆' });
  await n.doi(s => s.viec === 'cx' && s.icon === '😆'); await n.yen(); assert.equal(n.su.filter(s => s.viec === 'cx').at(-1).icon, '😆');
  console.log('    đổi cảm xúc:', JSON.stringify(n.su.filter(s => s.viec === 'cx').map(s => [s.uid, s.icon])));
  await n.gia('f1', { viec: 'cx', cuoc: '555', uid: '902', mid: 'fb:1' });
  await n.yen(400);
  assert.equal(n.su.filter(s => s.viec === 'cx').at(-1).icon, '');
  await n.gia('f1', { viec: 'xem', cuoc: '555', uid: '902', mid: 'fb:1' });
  t = await n.doi(s => s.viec === 'xem'); assert.equal(t.uid, '902'); assert.ok(t.den > 1e12);
  await n.gia('f1', { viec: 'xem', cuoc: '555', uid: '900', mid: 'fb:1' });
  t = await n.doi(s => s.viec === 'docroi'); assert.ok(t.den > 1e12);
  await n.gia('f1', { viec: 'chuadoc', cuoc: '555', uid: '900' });
  t = await n.doi(s => s.viec === 'chuadoc'); assert.equal(t.co, true);
  await n.gia('f1', { viec: 'go', cuoc: '555', uid: '903' });
  t = await n.doi(s => s.viec === 'go'); assert.equal(t.uid, '903'); assert.equal(t.conv, '555');
  await n.gia('f1', { viec: 'tatcuoc', cuoc: '555', uid: '900', ts: 1000 }); await n.yen();
  await n.gia('f1', { viec: 'tatcuoc', cuoc: '555', uid: '900' });
  t = await n.doi(s => s.viec === 'tat'); assert.equal(t.den, -1);
  await n.gia('f1', { viec: 'tenphong', cuoc: '555', uid: '901', chu: 'Nhà mình' });
  t = await n.doi(s => s.viec === 'phong' && s.ten === 'Nhà mình');
  await n.gia('f1', { viec: 'xoa', cuoc: '555', uid: '901', mid: 'fb:1' });
  t = await n.doi(s => s.viec === 'xoa'); assert.equal(t.mid, 'fb:1'); assert.ok(!t.het);
  await n.dung();
});

test('gửi: chữ, trả lời, nhắc tên, ảnh kèm chữ, cuộc mã hoá tách chữ, lỗi chắc và không chắc', async () => {
  const n = await mo();
  for (const c of ['901', '555', '903']) { await n.gia('f1', { viec: 'tin', cuoc: c, uid: c[0] === '9' ? c : '901', mid: 'fb:x' + c, chu: 'Alo ' + c }); await n.doi(s => s.mid === 'fb:x' + c); }
  await n.goi('gialay');
  let r = await n.goi('gui', { acc: 'f1', conv: '901', chu: 'Dạ con nghe\ndòng 2 <b>', txn: '7100000000000000001' });
  assert.equal(r.mid, 'fb:gui1'); assert.ok(r.ts > 1e12);
  let g = (await n.goi('gialay')).ds; console.log('   ', g); assert.match(g.find(x => x.startsWith('gui')), /txn=7100000000000000001/); assert.ok(!g.find(x => x.startsWith('gui')).includes('html='));
  // gửi lại cùng số: không đi lần hai
  let r2 = await n.goi('gui', { acc: 'f1', conv: '901', chu: 'Dạ con nghe\ndòng 2 <b>', txn: '7100000000000000001' });
  assert.equal(r2.mid, r.mid); assert.equal((await n.goi('gialay')).ds.filter(x => x.startsWith('gui')).length, 0);
  r = await n.goi('gui', { acc: 'f1', conv: '901', chu: 'Trả lời nè', tl: 'fb:x901', txn: '7100000000000000002' });
  g = (await n.goi('gialay')).ds; assert.match(g.find(x => x.startsWith('gui')), /tl=fb:x901/);
  r = await n.goi('gui', { acc: 'f1', conv: '555', chu: '😀 @Mẹ ơi & cả nhà', nhac: [{ uid: '901', vt: 3, dai: 3 }], txn: '7100000000000000003' });
  g = (await n.goi('gialay')).ds; console.log('   ', g); assert.match(g.find(x => x.startsWith('gui')), /html=😀 <a href="[^"]*">@Mẹ<\/a> ơi &amp; cả nhà/);
  const anh = path.join(n.dir, 'gui.png');
  await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', mid: 'fb:anh', loai: 'photo' });
  const ta = await n.doi(s => s.mid === 'fb:anh'); await n.goi('taive', { acc: 'f1', media: ta.tep.id, dich: anh });
  const co = fs.statSync(anh).size;
  r = await n.goi('gui', { acc: 'f1', conv: '901', chu: 'Hình nè', tep: { path: anh, ten: 'ảnh nhà.png', mime: 'image/png' }, txn: '7100000000000000011' });
  assert.ok(!r.chu); g = (await n.goi('gialay')).ds; console.log('   ', g);
  assert.ok(g.some(x => x.includes(`"Hình nè"`) && x.includes(`tep=m.image:ảnh nhà.png:${co}:320x200`)));
  r = await n.goi('gui', { acc: 'f1', conv: '903', chu: 'Hình nè', tep: { path: anh, ten: 'a.png', mime: 'image/png' }, txn: '7100000000000000021' });
  assert.ok(r.chu.mid && r.chu.mid !== r.mid); g = (await n.goi('gialay')).ds.filter(x => x.startsWith('gui')); assert.equal(g.length, 2); assert.match(g[1], /txn=7100000000000000022/);
  // lỗi
  await n.gia('f1', { viec: 'hong', cuoc: '901', loai: 'chac' });
  r = await n.tho('gui', { acc: 'f1', conv: '901', chu: 'x', txn: '7100000000000000031' }); console.log('   ', r); assert.ok(r.loi && !r.khongchac);
  await n.gia('f1', { viec: 'hong', cuoc: '901', loai: 'khongro' });
  r = await n.tho('gui', { acc: 'f1', conv: '901', chu: 'x', txn: '7100000000000000032' }); console.log('   ', r); assert.equal(r.khongchac, true);
  r = await n.tho('gui', { acc: 'f1', conv: '999', chu: 'x', txn: '5' }); assert.match(r.loi, /không còn/);
  r = await n.tho('gui', { acc: 'f3', conv: '901', chu: 'x', txn: '5' }); assert.ok(r.loi); console.log('   ', r.loi);
  r = await n.tho('gui', { acc: 'f1', conv: '901', chu: '  ', txn: '5' }); assert.match(r.loi, /không có nội dung/);
  fs.truncateSync(anh, 26e6);
  r = await n.tho('gui', { acc: 'f1', conv: '901', tep: { path: anh, ten: 'a.png', mime: 'image/png' }, txn: '6' }); assert.match(r.loi, /25 MB/);
  r = await n.tho('gui', { acc: 'f1', conv: '901', tep: { path: '/khong/co', ten: 'a.png', mime: 'image/png' }, txn: '6' }); assert.ok(r.loi);
  r = await n.tho('gui', { acc: 'f1', conv: '901', chu: 'a'.repeat(20001), txn: '6' }); assert.match(r.loi, /20\.000/);
  await n.dung();
});

test('thu hồi, thả rồi bỏ cảm xúc, đã xem, đang gõ, nhắn riêng', async () => {
  const n = await mo();
  await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', mid: 'fb:1', chu: 'Alo' }); await n.doi(s => s.mid === 'fb:1');
  const m = await n.goi('gui', { acc: 'f1', conv: '901', chu: 'nhầm', txn: '7100000000000000001' });
  await n.goi('gialay');
  await n.goi('camxuc', { acc: 'f1', conv: '901', mid: 'fb:1', icon: '👍' });
  await n.goi('camxuc', { acc: 'f1', conv: '901', mid: 'fb:1', icon: '❤️' });
  await n.goi('camxuc', { acc: 'f1', conv: '901', mid: 'fb:1', icon: '' });
  let g = (await n.goi('gialay')).ds; console.log('   ', g); assert.deepEqual(g.filter(x => /cx/.test(x)), ['cx fb:1 👍', 'cx fb:1 ❤️', 'bocx fb:1']);
  await n.yen(); { const ds = n.su.filter(s => s.viec === 'cx').map(s => s.icon); console.log('   ', ds); assert.deepEqual([ds[0], ds.at(-1)], ['👍', '']); assert.ok(ds.indexOf('❤️') > 0); }
  assert.ok(n.su.filter(s => s.viec === 'cx').every(s => s.toi && s.uid === '900'));
  await n.goi('thuhoi', { acc: 'f1', conv: '901', mid: m.mid });
  await n.doi(s => s.viec === 'xoa' && s.mid === m.mid); g = (await n.goi('gialay')).ds; assert.ok(g.includes('xoa ' + m.mid));
  await n.goi('daxem', { acc: 'f1', conv: '901', mid: 'fb:1' }); await n.yen(); g = (await n.goi('gialay')).ds; console.log('   ', g); assert.ok(g.some(x => x.startsWith('xem 901 fb:1')));
  await n.goi('go', { acc: 'f1', conv: '901', co: true }); await n.goi('go', { acc: 'f1', conv: '901', co: false }); await n.yen(); g = (await n.goi('gialay')).ds; assert.deepEqual(g.filter(x => x.startsWith('go')).sort(), ['go 901 false', 'go 901 true']);
  let r = await n.goi('morieng', { acc: 'f1', uid: '902' }); assert.equal(r.conv, '902'); await n.doi(s => s.viec === 'phong' && s.conv === '902');
  r = await n.tho('morieng', { acc: 'f1', uid: '12345' }); console.log('   ', r); assert.ok(r.loi);
  r = await n.goi('nguoi', { acc: 'f1', uids: ['903', '77', 'x'] }); assert.deepEqual(Object.keys(r.ds), ['903']);
  await n.gia('f1', { viec: 'nhan', cuoc: '901', uid: '901', mid: m.mid });
  await n.dung();
});

test('tắt đột ngột: việc chưa nhận thì lần sau đưa lại, mở lại vẫn còn đăng nhập, sai khoá không mở', async () => {
  const n = await mo();
  n.tuNhan = false; n.xoa();
  await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', mid: 'fb:1', chu: 'Một' }); await n.doi(s => s.mid === 'fb:1');
  await n.gia('f1', { viec: 'tin', cuoc: '901', uid: '901', mid: 'fb:2', chu: 'Chuyện riêng trong nhà' }); const hai = await n.doi(s => s.mid === 'fb:2');
  await n.goi('nhan', { so: hai.so - 1 });
  n.p.kill('SIGKILL'); await n.thoat;
  assert.equal(fs.statSync(path.join(n.dir, 'mess.db')).mode & 0o777, 0o600);
  for (const f of fs.readdirSync(n.dir)) if (f.startsWith('mess.db')) { const b = fs.readFileSync(path.join(n.dir, f)); assert.ok(!b.includes('riêng trong nhà') && !b.includes('Chủ Tài Khoản') && !b.includes('SQLite format'), f + ' lộ chữ'); }
  const sai = new Noi(BIN); const rs = await sai.tho('mo', { dir: n.dir, khoa: khoa() }); assert.ok(rs.loi); console.log('   ', rs.loi); assert.equal((await sai.thoat).m, 2);
  const m = new Noi(BIN); const r = await m.goi('mo', { dir: n.dir, khoa: n.khoa });
  assert.equal(r.ds[0].acc, 'f1'); assert.equal(r.ds[0].ten, 'Chủ Tài Khoản');
  await m.doi(s => s.mid === 'fb:2'); await m.yen(300); assert.ok(!m.su.some(s => s.mid === 'fb:1'));
  await m.doi(s => s.viec === 'tt' && s.st === 'ok');
  const hai2 = new Noi(BIN); const rh = await hai2.tho('mo', { dir: n.dir, khoa: n.khoa }); console.log('   ', rh.loi); assert.match(rh.loi, /chương trình khác/);
  const g = await m.goi('gui', { acc: 'f1', conv: '901', chu: 'còn gửi được', txn: '7100000000000000009' }); assert.ok(g.mid);
  // hai lần mở cùng một kho: cấm
  assert.equal((await m.dung()).m, 0);
});

test('báo trạng thái: mất phiên, đứt mạng, đòi xác minh', async () => {
  const n = await mo();
  for (const [st, loai] of [['TRANSIENT_DISCONNECT', 'meta-transient-disconnect'], ['BAD_CREDENTIALS', 'meta-cookie-removed'], ['BAD_CREDENTIALS', 'meta-challenge-required'], ['UNKNOWN_ERROR', 'gi-do-la'], ['CONNECTED', '']]) {
    n.xoa(); await n.gia('f1', { viec: 'tt', st, loai }); const t = await n.doi(s => s.viec === 'tt'); console.log('   ', st, loai, JSON.stringify(t)); assert.ok(['noi', 'dut', 'mat', 'ok'].includes(t.st));
    if (t.st !== 'ok') assert.match(t.loi || 'ạ', /[à-ỹ]/i);
  }
  await n.dung();
});

test('hai tài khoản cùng ở một nhóm, ngắt một bên không đụng bên kia', async () => {
  const n = await mo();
  await n.goi('vao', { acc: 'f2', cookies: { ...CK, c_user: '902' } });
  for (const a of ['f1', 'f2']) { await n.gia(a, { viec: 'tin', cuoc: '555', uid: '901', mid: 'fb:chung', chu: 'Cả nhà ơi' }); await n.doi(s => s.mid === 'fb:chung' && s.acc === a && s.viec === 'tin'); }
  await n.gia('f1', { viec: 'tin', cuoc: '555', uid: '902', mid: 'fb:c2', chu: 'Dạ' }); let t = await n.doi(s => s.mid === 'fb:c2' && s.acc === 'f1'); assert.equal(t.toi, false); assert.equal(t.uid, '902');
  await n.gia('f2', { viec: 'tin', cuoc: '555', uid: '902', mid: 'fb:c2', chu: 'Dạ' }); t = await n.doi(s => s.mid === 'fb:c2' && s.acc === 'f2'); assert.equal(t.toi, true);
  n.xoa(); let r = await n.goi('thoat', { acc: 'f2' }); assert.equal(r.con, 1); await n.yen(400);
  console.log('    sau khi ngắt:', JSON.stringify(n.su.concat(n.nhanh)));
  assert.ok(!n.su.some(s => s.acc === 'f1'));
  const g = await n.goi('gui', { acc: 'f1', conv: '555', chu: 'còn', txn: '7100000000000000001' }); assert.ok(g.mid);
  r = await n.tho('gui', { acc: 'f2', conv: '555', chu: 'x', txn: '7100000000000000002' }); assert.ok(r.loi);
  assert.ok((await n.goi('gialay')).ds.includes('thoat 902'));
  r = await n.goi('thoat', { acc: 'f1' }); assert.equal(r.con, 0);
  r = await n.goi('vao', { acc: 'f1', cookies: CK }); assert.equal(r.buoc, 'xong');
  n.xoa(); await n.gia('f1', { viec: 'tin', cuoc: '555', uid: '901', mid: 'fb:chung', chu: 'Cả nhà ơi' }); await n.doi(s => s.mid === 'fb:chung' && s.viec === 'tin');
  await n.dung();
});

const AI = '156025504001094', KIEU = (mention_types, mention_ids, mention_offsets = '0', mention_lengths = '8') => ({ mention_types, mention_ids, mention_offsets, mention_lengths });

test('câu trả lời của Meta AI chỉ thành một tin, tin của người khác không bị gộp nhầm', async () => {
  const n = await mo(); let so = 0;
  const nhan = async (v, mid = `fb:mid.$ai${++so}`) => { await n.gia('f1', { viec: 'tin', loai: 'that', cuoc: '555', uid: AI, mid, ...v }); await n.doi(s => s.viec === 'tin' && s.mid.split('|')[0] === mid); await n.yen(120); return n.su.filter(s => s.viec === 'tin' && s.mid.split('|')[0] === mid); };
  const dai = 'Trời hôm nay nắng.\n\n* Sáng: 25 độ\n* Chiều: 31 độ 😀';
  let l = await nhan({ chu: dai, tieu: dai }); assert.equal(l.length, 1, JSON.stringify(l)); assert.equal(l[0].chu, dai); assert.equal(l[0].loai, 'text'); assert.equal(l[0].uid, AI); assert.equal(l[0].ai, 'Meta AI');
  l = await nhan({ chu: dai, tieu: dai.replace(/\s+/g, ' ') }); assert.equal(l.length, 1); assert.equal(l[0].chu, dai); // khác nhau mỗi chỗ xuống dòng
  l = await nhan({ chu: dai, tieu: dai.slice(0, 20) }); assert.equal(l.length, 1); assert.equal(l[0].chu, dai); // một bên mới có nửa câu thì giữ bên đủ
  l = await nhan({ chu: dai.slice(0, 20), tieu: dai }); assert.equal(l.length, 1); assert.equal(l[0].chu, dai);
  l = await nhan({ chu: '', tieu: dai }); assert.equal(l.length, 1); assert.equal(l[0].chu, dai); // chỉ có phần kèm thì không được mất
  l = await nhan({ chu: dai, nguon: 'https://www.example.com/tim?q=1' }); assert.equal(l.length, 1); assert.equal(l[0].loai, 'text'); assert.equal(l[0].chu, dai); assert.equal(l[0].mo, 'https://www.example.com/tim?q=1');
  // mã của câu có một nguồn giữ như trước, để tin cũ kéo về lại không thành tin thứ hai
  assert.ok(l[0].mid.endsWith('|xma_attachment_0'), l[0].mid);
  l = await nhan({ chu: dai, nguon: 'https://a.example/1 https://b.example/2 https://c.example/3' }); assert.equal(l.length, 1); assert.equal(l[0].mo, 'https://a.example/1'); assert.equal(l[0].chu, `${dai}\nhttps://b.example/2\nhttps://c.example/3`);
  l = await nhan({ chu: 'Tranh đây', anh: 'xma', nguon: 'https://b.example/2' }); assert.equal(l.length, 1); assert.equal(l[0].loai, 'photo'); assert.equal(l[0].chu, 'Tranh đây'); assert.equal(l[0].mo, 'https://b.example/2');
  l = await nhan({ chu: 'Tranh đây', anh: 'hong' }); assert.ok(l.some(s => s.loai === 'note' && /tệp/.test(s.chu)), JSON.stringify(l)); // ảnh không lấy được thì phải nói
  // người thường: hai phần khác chữ nhau thì vẫn đủ hai phần, dù phần này là đầu của phần kia
  l = await nhan({ uid: '901', chu: 'Xem bài này', tieu: 'Xem bài này hay lắm' }); assert.deepEqual(l.map(s => s.chu).sort(), ['Xem bài này', 'Xem bài này hay lắm']);
  l = await nhan({ uid: '901', chu: 'Giống nhau', tieu: 'Giống nhau' }); assert.equal(l.length, 1);
  l = await nhan({ uid: '901', chu: 'Missed video call', tieu: 'Missed video call', cta: 'xma_rtc_missed_video' }); assert.ok(l.some(s => s.loai === 'call' && s.goi.nho && s.goi.video), JSON.stringify(l)); // cuộc gọi vẫn là cuộc gọi
  // hai tin khác nhau cùng một câu vẫn là hai tin
  await nhan({ uid: '901', chu: 'Ok' }, 'fb:mid.$k1'); await nhan({ uid: '901', chu: 'Ok' }, 'fb:mid.$k2'); assert.equal(n.su.filter(s => s.viec === 'tin' && s.chu === 'Ok').length, 2);
  await n.dung();
});

test('gọi cả nhóm, gửi không báo, hỏi Meta AI', async () => {
  let n = await mo(); await n.gia('f1', { viec: 'cuoc', cuoc: '555' }); await n.gia('f1', { viec: 'cuoc', cuoc: '855' }); await n.gia('f1', { viec: 'cuoc', cuoc: '903' });
  await n.doi(s => s.viec === 'phong' && s.conv === '855'); await n.doi(s => s.viec === 'phong' && s.conv === '903'); await n.yen(200); let t = 0;
  const gui = async (conv, chu, nhac) => { await n.goi('gialay'); await n.goi('gui', { acc: 'f1', conv, chu, nhac, txn: String(7200000000000000000n + BigInt(++t)) }); const g = (await n.goi('gialay')).ds.find(x => x.startsWith('gui')); console.log('   ', g); return g; };
  let g = await gui('555', '😀 @mọi người họp nhé @Mẹ', [{ loai: 't', vt: 3, dai: 10 }, { uid: '901', vt: 22, dai: 3 }]);
  assert.ok(g.endsWith('that="😀 @mọi người họp nhé @Mẹ" nhac=t,p|555,901|3,22|10,3'), g);
  g = await gui('555', '@im lặng để mai xem', [{ loai: 's', vt: 0, dai: 8 }]); assert.ok(g.endsWith('that="@im lặng để mai xem" nhac=s|555|0|8'), g);
  g = await gui('555', '@Meta AI <b>1 & 2</b>\nxuống dòng', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.endsWith(`that="@Meta AI <b>1 & 2</b>\\nxuống dòng" nhac=ai|${AI}|0|8`), g);
  g = await gui('555', '@Meta AI  hai  cách\n  thụt lề\n\n* gạch *đậm* _x_ [a](b)', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.includes('that="@Meta AI  hai  cách\\n  thụt lề\\n\\n* gạch *đậm* _x_ [a](b)"'), g); // chữ đi đúng như đã gõ
  g = await gui('555', 'không nhắc ai @mọi người', undefined); assert.ok(!g.includes('nhac=') && !g.includes('html='), g);
  g = await gui('555', '@bậy bạ', [{ loai: 'x', vt: 0, dai: 7 }, { loai: 't', vt: 3, dai: 90 }]); assert.ok(!g.includes('nhac='), g);
  g = await gui('555', '@Meta AI\r\nmột\thai', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.includes('that="@Meta AI\\nmột\\thai"'), g);
  // cuộc mã hoá đi đường khác
  g = await gui('855', '😀 @mọi người ơi', [{ loai: 't', vt: 3, dai: 10 }]); assert.ok(g.endsWith('that="😀 @mọi người ơi" lenh=EVERYONE,3,10'), g);
  g = await gui('903', '@im lặng ngủ đi', [{ loai: 's', vt: 0, dai: 8 }]); assert.ok(g.endsWith('that="@im lặng ngủ đi" lenh=SILENT,0,8'), g);
  // có nhắc ai mà kèm tệp thì chữ đi thành tin riêng, để chỗ nhắc không mất
  { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cau-nhac-')), anh = path.join(d, 'a.png'); fs.writeFileSync(anh, 'xxxxxx'); await n.goi('gialay'); const r = await n.goi('gui', { acc: 'f1', conv: '555', chu: '@Meta AI ảnh gì đây', nhac: [{ loai: 'ai', vt: 0, dai: 8 }], tep: { path: anh, ten: 'a.png', mime: 'image/png' }, txn: String(7300000000000000001n) }); assert.ok(r.chu.mid); const [x, y] = (await n.goi('gialay')).ds.filter(x => x.startsWith('gui')); assert.ok(/^gui 555 "" .*tep=m\.image/.test(x), x); assert.ok(y.endsWith(`nhac=ai|${AI}|0|8`), y); fs.rmSync(d, { recursive: true }); }
  g = await gui('855', '@Meta AI ơi', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.endsWith('that="@Meta AI ơi"'), g);
  for (const [c, kin] of [['555', false], ['855', true], ['903', true]]) assert.equal((await n.goi('tv', { acc: 'f1', conv: c })).kin, kin, c);
  // máy của người khác gửi kiểu nào thì từ đó theo kiểu ấy, và nhớ qua lần mở sau
  const nhan = async (mid, uid, chu, kieu) => { await n.gia('f1', { viec: 'tin', loai: 'that', cuoc: '555', uid, mid, chu, kieu }); return n.doi(s => s.viec === 'tin' && s.mid === mid); };
  let s = await nhan('fb:n1', '901', '@Meta AI chào', KIEU('p', AI)); assert.ok(!s.nhac);
  g = await gui('555', '@Meta AI chào', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.endsWith(`nhac=p|${AI}|0|8`), g);
  s = await nhan('fb:n2', '901', '@mọi người ơi', KIEU('t', '555', '0', '10')); assert.equal(s.nhac, true); assert.ok(!s.im);
  s = await nhan('fb:n3', '901', '@im lặng ơi', KIEU('s', '901')); assert.equal(s.im, true); assert.ok(!s.nhac);
  g = await gui('555', '@im lặng ơi', [{ loai: 's', vt: 0, dai: 8 }]); assert.ok(g.endsWith('nhac=s|900|0|8'), g); // kiểu kèm mã người gửi thì mình gửi mã của mình
  // một với một thì mã cuộc cũng là mã người gửi, không đủ để đổi điều đã biết
  await n.gia('f1', { viec: 'tin', loai: 'that', cuoc: '901', uid: '901', mid: 'fb:n5', chu: '@im lặng ơi', kieu: KIEU('s', '901') }); await n.doi(s => s.mid === 'fb:n5'); g = await gui('555', '@im lặng ơi', [{ loai: 's', vt: 0, dai: 8 }]); assert.ok(g.endsWith('nhac=s|900|0|8'), g);
  await nhan('fb:n6', '901', '@Meta AI chào', KIEU('', AI)); g = await gui('555', '@Meta AI chào', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.endsWith(`nhac=p|${AI}|0|8`), g); // kiểu để trống thì không học theo
  // im lặng mà có nhắc tên mình thì vẫn là nhắc mình, ảnh gửi im lặng thì cả tin là im lặng
  s = await nhan('fb:n7', '901', '@im lặng @Tôi mai nhé', { mention_ids: '901,900', mention_types: 's,p', mention_offsets: '0,9', mention_lengths: '8,4' }); assert.equal(s.im, true); assert.equal(s.nhac, true);
  await n.gia('f1', { viec: 'tin', loai: 'that', cuoc: '555', uid: '901', mid: 'fb:n8', chu: '@im lặng xem ảnh', anh: 'kem', kieu: KIEU('s', '901') }); s = await n.doi(s => s.viec === 'tin' && s.mid?.startsWith('fb:n8')); assert.equal(s.loai, 'photo'); assert.equal(s.im, true);
  s = await nhan('fb:n4', '901', '@gì đó', KIEU('t', '123456', '0', '6')); // mã lạ thì chỉ ghi nhật ký, không theo
  g = await gui('555', '@mọi người', [{ loai: 't', vt: 0, dai: 10 }]); assert.ok(g.endsWith('nhac=t|555|0|10'), g);
  const { dir, khoa: k } = n; await n.dung(); n = new Noi(BIN); await n.goi('mo', { dir, khoa: k }); await n.doi(s => s.viec === 'tt' && s.st === 'ok');
  g = await gui('555', '@Meta AI chào', [{ loai: 'ai', vt: 0, dai: 8 }]); assert.ok(g.endsWith(`nhac=p|${AI}|0|8`), g);
  await n.dung();
});
