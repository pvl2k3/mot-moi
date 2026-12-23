import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { Kho } from '../lib/kho.mjs';
import { So } from '../lib/so.mjs';
import { NhanTin, catTin } from '../lib/nhantin.mjs';
import { dung } from '../server.mjs';

const MA = '123456:AA-bi_mat'; let tam, bot, kho, so, n, mo = 0, tra, gui = [], log = [];
const chuBot = (o = {}) => { fs.writeFileSync(path.join(bot, '.env'), `TG_GROUP_ID=-1001\nTG_TOKEN=${o.token ?? MA}\n`); fs.writeFileSync(path.join(bot, 'data', 'todos.json'), JSON.stringify({ ownerChatId: 'chat' in o ? o.chat : 987654, todos: [] })); };
const goi = async (u, o) => { gui.push([u, JSON.parse(o.body)]); if (tra instanceof Error) throw tra; return { json: async () => tra || { ok: true } }; };
const viec = (chu, at, o = {}) => Number(kho.q('INSERT INTO nv(chu,at,bao,ghi,cho,ts) VALUES(?,?,?,?,?,1)').run(chu, at, o.bao ?? Date.now(), o.ghi || '', o.cho || 0).lastInsertRowid);
const chu = () => gui.splice(0).map(g => g[1].text);

before(() => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-nhan-')); bot = path.join(tam, 'bot'); fs.mkdirSync(path.join(bot, 'data'), { recursive: true }); chuBot(); kho = new Kho(path.join(tam, 'd')); so = new So({ kho }); n = new NhanTin({ kho, so, dir: bot, mo: () => mo, goi, log: s => log.push(s), doi: 6e4 }); });
after(() => { kho.close(); fs.rmSync(tam, { recursive: true, force: true }); });

test('tắt sẵn: tới giờ cũng không gửi gì ra ngoài', async () => { viec('Việc cũ', Date.now() - 5e3); assert.equal(await n.nhip(), 0); assert.equal(gui.length, 0); assert.deepEqual(n.tt(), { co: true, viec: false, sang: false, loi: '' }); });
test('chỉ gửi vào khung chat riêng của chủ, không bao giờ vào nhóm', async () => {
  for (const o of [{ chat: -1001234 }, { chat: null }, { chat: 'x' }, { token: 'hỏng' }]) { chuBot(o); assert.equal(n.dich(), null, JSON.stringify(o)); await assert.rejects(n.bat('viec', true), /Chưa tìm thấy bot/); } assert.equal(gui.length, 0); assert.equal(n.tt().viec, false); chuBot(); await assert.rejects(n.bat('bậy', true));
});
test('bật thì gửi thử, gửi không được thì vẫn tắt và không lộ mã của bot', async () => {
  tra = new Error(`fetch failed https://api.telegram.org/bot${MA}/sendMessage`); await assert.rejects(n.bat('viec', true), e => e.message === 'Không nối được tới Telegram'); assert.equal(n.tt().viec, false); tra = { ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }; await assert.rejects(n.bat('viec', true), /chặn bot/); tra = null; gui = [];
  assert.equal((await n.bat('viec', true)).viec, true); assert.equal(gui[0][0], `https://api.telegram.org/bot${MA}/sendMessage`); assert.equal(gui[0][1].chat_id, 987654); assert.match(chu()[0], /Đã bật nhắc việc/); assert.equal(await n.nhip(), 0, 'việc quá giờ từ trước lúc bật thì không nhắn dồn');
});
test('không mở app thì nhắn ngay một lần; hoãn hay lặp lại thì lần sau nhắn tiếp', async () => {
  kho.set('nhan.tu', Date.now() - 36e5); kho.q('DELETE FROM nv').run(); const id = viec('Duyệt bảng Kho Cáp', Date.now() - 2e3, { ghi: 'Kèm hoá đơn đợt 2' }); viec('Chưa tới giờ', Date.now() + 9e5, { bao: 0 }); assert.equal(await n.nhip(), 1); const [c] = chu(); assert.match(c, /^⏰ Tới giờ: Duyệt bảng Kho Cáp\nHẹn lúc \d\d:\d\d hôm (nay|qua)\nGhi chú: Kèm hoá đơn đợt 2$/); assert.equal(await n.nhip(), 0);
  kho.q('UPDATE nv SET at=?,bao=? WHERE id=?').run(Date.now() - 1e3, Date.now(), id); assert.equal(await n.nhip(), 1); chu(); so.xong(id);
});
test('đang mở app thì đợi, đã bấm Xong thì thôi', async () => {
  mo = 1; const a = viec('Gọi A', Date.now() - 7e4, { bao: Date.now() - 1e3 }), b = viec('Gọi B', Date.now() - 7e4, { bao: Date.now() - 1e3 }); assert.equal(await n.nhip(), 0); so.xong(a); kho.q('UPDATE nv SET bao=? WHERE id=?').run(Date.now() - 65e3, b); assert.equal(await n.nhip(), 1); assert.match(chu()[0], /Gọi B/); mo = 0; so.xong(b);
});
test('gửi hỏng thì giữ lại, báo trong Cài đặt, lần sau gửi tiếp', async () => {
  viec('Đóng tiền', Date.now() - 1e3); tra = new Error('mạng'); assert.equal(await n.nhip(), 0); assert.equal(n.tt().loi, 'Không nối được tới Telegram'); tra = null; gui = []; assert.equal(await n.nhip(), 0, 'chưa tới lượt thử lại'); n.nghi = 0; assert.equal(await n.nhip(), 1); assert.match(chu()[0], /Đóng tiền/); assert.equal(n.tt().loi, ''); assert.ok(!log.join().includes(MA));
});
test('tin gửi đi bị lỗi thì báo một lần', async () => { kho.q("INSERT INTO gui(conv,text,at,st,err) VALUES('z2:0:1','Chiều em qua',?,'loi','Mất kết nối')").run(Date.now() - 1e3); assert.equal(await n.nhip(), 1); assert.match(chu()[0], /chưa đi được\nNội dung: Chiều em qua\nLý do: Mất kết nối/); assert.equal(await n.nhip(), 0); });
test('bản nhắc hằng ngày: chỉ gửi khi đã bật, dài thì cắt làm nhiều tin', async () => {
  kho.set('nhac', { ts: Date.now(), tom: 'Có 2 việc gấp.', quyet: [{ viec: 'Ký hoá đơn', han: 'hôm nay', vi: 'Vy cần gửi ngân hàng' }], biet: [{ y: 'Kho nghỉ thứ Sáu' }] }); n.hangSang(); assert.equal(await n.nhip(), 0); await n.bat('sang', true); chu(); n.hangSang(); assert.equal(await n.nhip(), 1); const [c] = chu(); assert.match(c, /Có 2 việc gấp\.\n\nVIỆC CẦN LÀM\n1\. Ký hoá đơn \(hạn: hôm nay\)\n {4}Vy cần gửi ngân hàng\n\nNÊN BIẾT\n• Kho nghỉ thứ Sáu/); assert.equal(await n.nhip(), 0);
  const d = catTin(`${'a'.repeat(3000)}\n${'b'.repeat(3000)}\n${'c'.repeat(9000)}`); assert.ok(d.every(x => x.length <= 3900)); assert.equal(d.join('').replace(/\n/g, '').length, 15000);
});
test('đợi đủ lâu khi nối tới máy chủ ở xa', () => { assert.ok(net.getDefaultAutoSelectFamilyAttemptTimeout() >= 3000); });
test('bật từ app: cần đăng nhập, gửi thử được mới bật', async () => {
  const A = await dung({ data: path.join(tam, 'app'), bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false, nhip: 40, nhan: { dir: bot, goi } }), U = `http://127.0.0.1:${A.port}/api/`, h = { 'content-type': 'application/json', 'x-mm': '1' }, P = (k, b, x = {}) => fetch(U + k, { method: 'POST', headers: { ...h, ...x }, body: JSON.stringify(b) });
  try {
    assert.equal((await P('nhan', { k: 'viec', on: true })).status, 401); const ck = { cookie: (await P('vao', { mk: 'mat-khau-thu' })).headers.get('set-cookie').split(';')[0] }; assert.equal((await (await fetch(`${U}state`, { headers: ck })).json()).nhan.co, true); gui = []; assert.equal((await P('nhan', { k: 'viec', on: true }, ck)).status, 200); assert.equal(chu().length, 1);
    await P('nv', { chu: 'Gọi Tuấn', at: Date.now() + 150 }, ck); const t = Date.now(); while (!gui.length && Date.now() - t < 4000) await new Promise(r => setTimeout(r, 20)); assert.match(chu()[0], /Gọi Tuấn/); assert.equal((await (await P('nhan', { k: 'viec', on: false }, ck)).json()).viec, false);
  } finally { await A.tat(); }
});
