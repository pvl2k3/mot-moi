// Tắt "Cho phép gửi" thì app chỉ đọc: không lối gọi nào được đổi gì trên tài khoản thật. Zalo ở đây là máy chủ giả, đếm được từng lệnh app gửi đi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { Kho } from '../lib/kho.mjs';
import { PNG } from './gia.mjs';
import { zaloGia, vaoGia } from './gia-zalo.mjs';

const AN = 'z2:0:40001', NHOM = 'z2:1:88001', ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(15); } };
let A, U, ck, z, tam, r, log = [], xem = [], goiDien = [];
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: q.status, j: await q.json().catch(() => null), q }; };
before(async () => {
  tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-chidoc-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '70000', pho: [], tv: ['40001', '40002', '70000'], cai: {} } } }); z.api.sendSeenEvent = async l => { xem.push(l.length); return ''; }; z.S.tongDai = v => { goiDien.push(v); return ''; };
  A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: t => log.push(String(t)), hoan: 0, nhip: 40, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).q.headers.get('set-cookie').split(';')[0]; const n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv(AN) && A.kho.conv(NHOM));
  const id = z.tin('40001', 'Chào anh'); r = (await doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`))).r; await ngu(600);
});
after(async () => { await A?.tat(); fs.rmSync(tam, { recursive: true, force: true }); });
/** Những lệnh Zalo chỉ để đọc. Lệnh nào không nằm ở đây mà app gửi lúc tắt gửi là sai. */
const DOC = /getmsg|\/get|get[A-Z]|list|info|search|profile|status|fetch|setting\/me|lastonline|sticker|zcloud|login|convs?|alias|cloud|ping/i, GHI = /update|setmute|add-remove|unreadmark|UnreadMark|reaction|sms|sendmsg|delete|leave|disperse|create|sendreq|accept|remove|block|report|undo|forward|quote|mention|invite|voicecall|pinv2|admins|seen|typing/i;
const lenhGhi = async f => { const i = z.lenh.length; await f(); await ngu(60); return z.lenh.slice(i).map(l => l[0]).filter(l => (GHI.test(l) && !/\/blocklist/.test(l)) || !DOC.test(l)); };

/** Lối gọi làm đổi tài khoản thật: tắt gửi thì phải trả 403 */
const CHAN = () => [['conv', { id: AN, ghim: true }], ['conv', { id: AN, ghim: false }], ['conv', { id: AN, tat: 3600 }], ['conv', { id: AN, tat: -1 }], ['conv', { id: AN, ten: 'Tên khác' }], ['khac', { id: AN, on: true }], ['khac', { id: AN, on: false }], ['an', { id: AN, on: true, ma: '1234' }], ['an', { id: AN, on: false }], ['kin/ma', { acc: 'z2', cu: '', moi: '4321' }], ['e2e/tat', { acc: 'z2', ds: ['40001'] }], ['cuocgoi/di', { conv: AN }],
  ['maildoi', { id: AN, toi: 'rac' }], ['gui', { id: AN, text: 'thử' }], ['chuyen', { toi: [AN], r: [r] }], ['keptu', { r: [r] }], ['cx', { r, icon: '/-heart' }], ['suatin', { r, text: 'a' }], ['thuhoi', { r }], ['tele/vaonhom', { acc: 't1', ten: 'a' }], ['tele/bokenh', { id: 't1:1:-1001' }], ['bot/batdau', { id: 't1:0:1' }], ['bot/bam', { r }], ['bot/so', { id: 't1:0:1' }], ['thu/gui', {}],
  ['xoaminh', { r: [r] }], ['xoachung', { r: [r] }], ['poll', { id: NHOM, hoi: 'a', lua: ['a', 'b'] }], ['poll/bo', { id: NHOM, p: 1, lua: [1] }], ['poll/them', { id: NHOM, p: 1, chu: 'a' }], ['poll/dong', { id: NHOM, p: 1 }], ['poll/chia', { id: NHOM, p: 1 }], ['ghichu', { id: NHOM, chu: 'a' }], ['ghichu/sua', { id: NHOM, m: '1', chu: 'a' }], ['bang/xoa', { id: NHOM, m: '1' }], ['bang/ghim', { id: NHOM, m: '1' }], ['henzalo', { id: NHOM, chu: 'a' }], ['henzalo/sua', { id: NHOM }], ['henzalo/xoa', { id: NHOM, h: '1' }], ['ghimtin', { r }], ['ghimtin/bo', { id: NHOM, m: '1' }], ['ghimtin/thay', { id: NHOM, m: '1', r }],
  ['nhom', { acc: 'z2', ten: 'a', uids: ['40001'] }], ['nhom/them', { id: NHOM, uids: ['40001'] }], ['nhom/xoa', { id: NHOM, uid: '40001' }], ['nhom/pho', { id: NHOM, uid: '40001', on: true }], ['nhom/truong', { id: NHOM, uid: '40001' }], ['nhom/ten', { id: NHOM, ten: 'a' }], ['nhom/anh', { id: NHOM, tep: 'a' }], ['nhom/link', { id: NHOM, on: true }], ['nhom/duyet', { id: NHOM, uids: ['1'], on: true }], ['nhom/roi', { id: NHOM }], ['nhom/giaitan', { id: NHOM }], ['nhom/moi', { acc: 'z2', uid: '40001', gids: ['88001'] }], ['nhom/cai', { id: NHOM, k: 'a', on: true }], ['nhom/nangcong', { id: NHOM }], ['nhom/chan', { id: NHOM, uids: ['40001'], on: true }], ['nhom/vao', { acc: 'z2', link: 'https://zalo.me/g/abc' }], ['moinhom', { acc: 'z2', g: '1', on: true }],
  ['tuxoa', { id: AN, ngay: 1 }], ['xoachat', { id: AN }], ['baoxau', { id: AN, ly: 1 }], ['hoso', { acc: 'z2', ten: 'a' }], ['hoso/anh', { acc: 'z2', tep: 'a' }], ['quyen', { acc: 'z2', k: 'a', v: 1 }], ['nganhang', { id: AN }], ['nganhang', { id: AN, tk: [1] }], ['mau', { tat: 'thu', chu: 'a', zalo: ['z2'] }], ['ban', { acc: 'z2', uid: '40001', viec: 'gui' }], ['ban/goiy/bo', { acc: 'z2', uid: '1' }], ['nguoi/ten', { acc: 'z2', uid: '40002', ten: 'a' }],
  ['conv/nhieu', { ids: [AN], viec: 'ghim' }], ['nguoi/boten', { acc: 'z2', uid: '40002' }], ['hoso/anhcu', { acc: 'z2', id: '1' }], ['kin/quen', { acc: 'z2', chu: 'XOÁ' }]];
/** Lối gọi không đụng gì tới người khác hay tài khoản thật. Thêm lối gọi mới thì phải nghĩ xem nó nằm bên nào. */
const KHONG = `nhom/hoi ban/timgan/xoa kin/mo kin/khoa viec/han viec/chua viec nhac chat/xoa chat/dung set day day/bo phien/bo lop2/tao lop2/bat lop2/tat matkhau ra acc acc/bo acc/dua nv nv/xong nv/hoan nv/xoa nv/lai nhan mau mau/xoa mau/dung sao nhap luutru docanh thoai/chu dich dich/tin dich/soan dich/nho doc
  ghi/ghep ghi/go ghi/chu ghi/xoa ghi/may ghi/may/bo ghi/set thu/moi thu/goc thu/luu thu/bo thu/cai thu/anh tailen/bo tailen/them gui/huy gui/bo gui/co goi luu/tao luu/dang luu/dung luu/ngay luu/tim
  zalo/qr zalo/huy zalo/khac zalo/lai zalo/cu tele/vao tele/ma tele/huy mess/vao mess/buoc mess/huy mess/lichsu wx/vao wx/huy mail mail/do ngat e2e
  mcp/bat mcp/tat mcp/nguon mcp/noi mcp/ma mcp/bo clvps/bat clvps/ma khoaman khoaman/ma khoaman/song khoaman/khoa khoaman/mo gchu vietlai nguoi/so bong/mo
  truycap cuhon tele/mo mau/zalo the/zalo nhom/xemlink ban/ten ban/tim ban/nguoi ban/mo ban/the
  cuocgoi/vao cuocgoi/tat cuocgoi/mic cuocgoi/ghi cuocgoi/reo day/nhan day/thugoi
  nganhang/dung nganhang/zalo nganhang/md
  soangiong ganday day/tin
  go capnhat dochet the the/xoa the/gan the/nhieu the/thutu gui/lai hen/doi nganhang/luu nganhang/xoa`.split(/\s+/); // hàng cuối tự lo lấy: im lặng bỏ qua, chỉ đổi trong app, hoặc tự chặn (thử ở dưới)

test('mọi lối gọi đổi dữ liệu đều đã được xếp: chặn khi tắt gửi, hoặc không đụng tới tài khoản thật', () => {
  const co = ['server.mjs', 'lib/them.mjs', 'lib/them-ds.mjs'].flatMap(f => [...fs.readFileSync(path.join(import.meta.dirname, '..', f), 'utf8').matchAll(/'POST ([\w/]+)':/g)].map(m => m[1])), xep = new Set([...CHAN().map(c => c[0]), ...KHONG]); assert.deepEqual(co.filter(k => !xep.has(k)), [], 'lối gọi mới chưa xếp'); assert.deepEqual([...xep].filter(k => !co.includes(k)), [], 'lối gọi không còn');
});
test('tắt gửi: mọi việc đổi tài khoản thật đều bị từ chối bằng cùng một câu, không lệnh nào tới Zalo, app không đổi gì', async () => {
  assert.equal(A.kho.get('gui', false), false); const chup = () => JSON.stringify([A.kho.conv(AN), A.kho.conv(NHOM), A.kho.tenOf('z2', '40002')]), cu = chup();
  const ghi = await lenhGhi(async () => { for (const [k, b] of CHAN()) { const a = await goi(k, b); if (['thuhoi', 'xoachung'].includes(k)) { assert.match(JSON.stringify(a.j), /Đang tắt gửi tin/, k); continue; } assert.equal(a.st, 403, `${k} ${JSON.stringify(b)} → ${a.st} ${JSON.stringify(a.j)}`); assert.match(a.j.loi, /^Đang tắt gửi tin\. Bật trong Cài đặt/, k); } }); assert.deepEqual(ghi, []); assert.deepEqual(goiDien, []); assert.equal(chup(), cu);
});
test('tắt gửi: mở ra đọc thì app hết chưa đọc mà không báo đã xem, không báo lỗi; việc riêng của app vẫn làm được', async () => {
  await goi('set', { baoxem: true }); assert.ok(A.kho.conv(AN).unread > 0); const n = log.length;
  const ghi = await lenhGhi(async () => { const a = await goi('conv', { id: AN, doc: true }); assert.equal(a.st, 200); assert.equal(A.kho.conv(AN).unread, 0); assert.equal((await goi('conv', { id: AN, chuadoc: true })).st, 200); assert.equal(A.kho.conv(AN).unread, 1); assert.equal((await goi('dochet', { acc: 'z2' })).st, 200); assert.equal(A.kho.conv(AN).unread, 0);
    for (const [k, b] of [['conv', { id: AN, xong: true }], ['conv', { id: AN, ai: true }], ['luutru', { id: AN, on: true }], ['luutru', { id: AN, on: false }], ['sao', { r: [r], on: true }], ['nv', { conv: AN, chu: 'Gọi lại', at: Date.now() + 9e6 }], ['go', { id: AN }], ['the', { ten: 'Riêng', hex: '#D91B1B' }]]) { const a = await goi(k, b); assert.equal(a.st, 200, `${k} ${JSON.stringify(a.j)}`); } assert.equal((await goi(`conv?id=${encodeURIComponent(AN)}`)).st, 200); });
  assert.deepEqual(ghi, []); assert.deepEqual(xem, []); assert.deepEqual(log.slice(n).filter(x => /tắt gửi|lỗi/i.test(x)), [], 'nhật ký không bị xả lỗi');
});
test('Messenger ghim và tắt báo chỉ nằm trong app nên tắt gửi vẫn làm được; ô chưa nối cũng vậy', async () => {
  const { id } = (await goi('acc', { kind: 'mess' })).j; A.kho.q("UPDATE acc SET src='qr' WHERE id=?").run(id); const c = A.kho.setConv({ acc: id, zid: '71', type: 0, name: 'Chi Mess' }), m = A.kho.setConv({ acc: 'm1', zid: 'aa11', type: 2, name: 'Thư thử' });
  for (const x of [c, m]) { assert.equal((await goi('conv', { id: x, ghim: true })).st, 200, x); assert.ok(A.kho.conv(x).ghim); assert.equal((await goi('conv', { id: x, tat: -1 })).st, 200); assert.equal(A.kho.conv(x).tat, -1); }
});
test('người trông máy chủ nhờ tắt mã hoá bằng tệp thì lúc tắt gửi cũng không làm, chỉ ghi một dòng', async () => { const f = path.join(tam, 'tat-ma-hoa.txt'); fs.writeFileSync(f, 'z2 het\n'); await doi(() => log.some(x => /đang tắt Cho phép gửi nên không tắt mã hoá/.test(x))); assert.equal(fs.existsSync(f), false); });
test('bật lại thì mọi thứ làm được như cũ', async () => {
  await goi('set', { gui: true }); assert.equal((await goi('conv', { id: AN, ghim: true })).st, 200); assert.ok(A.kho.conv(AN).ghim); assert.equal((await goi('conv', { id: AN, ten: 'An Vật Tư 2' })).st, 200); assert.equal(A.kho.conv(AN).name, 'An Vật Tư 2'); assert.equal((await goi('khac', { id: AN, on: true })).st, 200);
  z.tin('40001', 'Tin nữa'); await doi(() => A.kho.conv(AN).unread > 0); await goi('conv', { id: AN, doc: true }); await doi(() => xem.length === 1); assert.equal((await goi('an', { id: AN, on: true, ma: '1234' })).st, 200);
});
test('tắt gửi lúc tin còn đang đợi thì tin đó không đi nữa, bật lại bấm gửi lại thì đi', async () => {
  const dem = () => z.lenh.filter(l => JSON.stringify(l[1] ?? '').includes('Còn đang đợi')).length, st = id => A.kho.q('SELECT st,err FROM gui WHERE id=?').get(id); A.hang.hoan = 300;
  try { const { id } = (await goi('gui', { id: 'z2:0:40002', text: 'Còn đang đợi' })).j; await goi('set', { gui: false }); await doi(() => !['cho', 'dang'].includes(st(id).st)); assert.deepEqual({ ...st(id) }, { st: 'loi', err: 'Đang tắt gửi tin nên chưa gửi' }); assert.equal(dem(), 0); assert.equal((await goi('gui/lai', { id })).st, 403); await goi('set', { gui: true }); assert.equal((await goi('gui/lai', { id })).st, 200); await doi(() => st(id).st === 'xong'); assert.equal(dem(), 1); } finally { A.hang.hoan = 0; }
});
test('số chưa đọc bên tài khoản thật không bật lại cuộc đã đọc trong app lúc tắt gửi', () => {
  const k = new Kho(fs.mkdtempSync(path.join(tam, 'k-'))), c = k.setConv({ acc: 'z2', zid: '1', type: 0, name: 'An' }), T = Date.now() - 1e5, them = (i, self = 0) => k.add({ id: `z2:${i}`, conv: c, uid: '1', who: 'An', self, kind: 'text', text: `tin ${i}`, ts: T + i * 1000 }); for (let i = 1; i <= 5; i++) them(i);
  assert.equal(k.conChuaDoc(c, 5), 5, 'chưa đọc trong app thì theo bên kia'); k.docRieng(c); assert.equal(k.conChuaDoc(c, 5), 0); them(6); them(7, 1); assert.equal(k.conChuaDoc(c, 6), 1, 'chỉ tính tin tới sau lúc đọc'); assert.equal(k.conChuaDoc(c, undefined), undefined); assert.equal(k.conChuaDoc(c, 0), 0, 'đã đọc trên điện thoại thì quên mốc'); assert.equal(k.conChuaDoc(c, 3), 3);
  k.docRieng(c); k.docRieng(c, false); assert.equal(k.conChuaDoc(c, 2), 2, 'tự đánh dấu chưa đọc thì theo lại bên kia'); k.db.close();
});
