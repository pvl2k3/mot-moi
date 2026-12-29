// Thanh thư mục của Telegram: đúng thư mục, thứ tự, cách đếm và luật xếp cuộc trò chuyện như app gốc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { docThuMuc, thuoc } from '../lib/thu-muc.mjs';
import { soCua } from '../lib/tg.mjs';
import { claudeGia } from './gia.mjs';
import { B, MayTg, nguoi, nhomLon, nhomNho } from './gia-tg.mjs';

const doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 15)); } };
const ten = text => new Api.TextWithEntities({ text, entities: [] }), dc = z => (z.startsWith('-100') ? new Api.InputPeerChannel({ channelId: B(z.slice(4)), accessHash: B(1) }) : z.startsWith('-') ? new Api.InputPeerChat({ chatId: B(z.slice(1)) }) : new Api.InputPeerUser({ userId: B(z), accessHash: B(1) }));
const tm = (id, t, o = {}) => new Api.DialogFilter({ id, title: ten(t), pinnedPeers: [], includePeers: [], excludePeers: [], ...o });
const M = new MayTg(), S = {}, TAT = 2147483647; let A, U, ck = '', data;
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao') ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
const xem = async (tab, them = '') => (await goi(`convs?acc=t1&tab=${tab}${them}`)).j, tenTrong = async (tab, them) => (await xem(tab, them)).convs.map(c => c.name);
before(async () => {
  S.lan = M.them(nguoi('41', 'Lan', { contact: true }), { unread: 2 }); S.la = M.them(nguoi('42', 'Người lạ'), { unread: 0 }); S.bot = M.them(nguoi('501', 'Bot kho', { bot: true, username: 'kho_bot' }), { unread: 3, muteUntil: TAT }); S.bot2 = M.them(nguoi('502', 'Bot giao', { bot: true, username: 'giao_bot' }));
  S.nhom = M.them(nhomLon('555', 'Nhóm công trình'), { unread: 9, muteUntil: TAT }); S.nho = M.them(nhomNho('66', 'Nhóm nhà')); S.cat = M.them(nhomLon('556', 'Nhóm cất'), { unread: 1, folder: 1, muteUntil: TAT }); let n = 900; for (const z of [S.lan, S.la, S.bot, S.bot2, S.nhom, S.nho, S.cat]) M.bo(z, { message: `Tin của ${z}`, tu: z.startsWith('-') ? '42' : z, truoc: n -= 100 });
  M.thuMuc = [new Api.DialogFilterDefault(), tm(2, 'Riêng', { contacts: true, nonContacts: true }), tm(3, 'Chưa xem', { contacts: true, nonContacts: true, groups: true, broadcasts: true, bots: true, excludeRead: true }), tm(5, 'bot', { bots: true, pinnedPeers: [dc(S.bot2)] }), tm(4, 'nhóm', { groups: true, excludeArchived: true })];
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tm-')); A = await dung({ data, bot: '', port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhip: 60, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_BOT_ID: '88' } }, tep: { fetchFn: async () => new Response('', { status: 404 }) } }); await A.xong; U = `http://127.0.0.1:${A.port}`;
  await goi('vao', { mk: 'mat-khau-thu' }); await goi('tele/vao', {}); const tt = async () => (await goi('state')).j.accs.find(a => a.id === 't1')?.tt; await doi(async () => (await tt())?.st === 'qr'); M.quet(); await doi(async () => (await tt())?.st === 'ok'); await A.nick.t1.dangNap; A.nick.t1.nghiTM = 0;
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('đọc danh sách thư mục: tên kiểu cũ lẫn kiểu mới, địa chỉ của chính mình, mục Tất cả đứng đúng chỗ', () => {
  const so = p => (p.className === 'InputPeerSelf' ? '7000' : soCua(p)), l = docThuMuc({ filters: [tm(2, ' Việc ', { includePeers: [new Api.InputPeerSelf(), dc('41'), dc('-100555'), dc('-66')], excludePeers: [dc('42')] }), new Api.DialogFilterDefault(), new Api.DialogFilterChatlist({ id: 7, title: ten('Chung'), pinnedPeers: [dc('41')], includePeers: [dc('42')] })] }, so);
  assert.deepEqual(l, [{ id: 2, ten: 'Việc', co: [], ghim: [], gom: ['7000', '41', '-100555', '-66'], bo: ['42'] }, { id: 0 }, { id: 7, ten: 'Chung', co: [], ghim: ['41'], gom: ['42'], bo: [] }]);
  assert.deepEqual(docThuMuc([{ className: 'DialogFilter', id: 3, title: 'Tên thường', groups: true }], so).map(f => f.id), [0, 3]); assert.deepEqual(docThuMuc(true, so), []); assert.deepEqual(docThuMuc({ filters: [] }, so), []);
});

test('luật xếp cuộc vào thư mục', () => {
  const f = o => ({ id: 1, co: [], ghim: [], gom: [], bo: [], ...o }), c = o => ({ zid: '41', loai: 'contacts', chua: true, goi: false, tat: false, an: false, ...o });
  assert.equal(thuoc(f({ co: ['contacts'] }), c()), true); assert.equal(thuoc(f({ co: ['groups'] }), c()), false); assert.equal(thuoc(f({ co: ['contacts'], bo: ['41'] }), c()), false); assert.equal(thuoc(f({ gom: ['41'], bo: ['41'] }), c()), false);
  assert.equal(thuoc(f({ co: ['contacts', 'excludeMuted'] }), c({ tat: true })), false); assert.equal(thuoc(f({ co: ['contacts', 'excludeMuted'] }), c({ tat: true, goi: true })), true); assert.equal(thuoc(f({ co: ['contacts', 'excludeRead'] }), c({ chua: false })), false); assert.equal(thuoc(f({ co: ['contacts', 'excludeArchived'] }), c({ an: true })), false);
  assert.equal(thuoc(f({ co: ['excludeRead', 'excludeMuted'], gom: ['41'] }), c({ chua: false, tat: true, an: true })), true, 'thêm tay thì luôn nằm trong thư mục'); assert.equal(thuoc(f({ ghim: ['41'] }), c({ loai: 'bots' })), true);
});

test('thanh thư mục đúng thứ tự, số đếm là số cuộc chưa đọc, Tất cả chỉ đếm cuộc không tắt thông báo', async () => {
  const d = await xem('all'); assert.deepEqual(d.tm, [{ id: 0, n: 1 }, { id: 2, ten: 'Riêng', n: 1 }, { id: 3, ten: 'Chưa xem', n: 4 }, { id: 5, ten: 'bot', n: 1 }, { id: 4, ten: 'nhóm', n: 1 }]);
  assert.equal((await goi('convs?tab=all')).j.tm, undefined, 'xem chung mọi tài khoản thì không có thanh thư mục'); assert.equal((await xem('all', '&before=5')).tm, undefined);
});

test('mỗi thư mục ra đúng cuộc trò chuyện, cuộc ghim riêng của thư mục đứng đầu', async () => {
  assert.deepEqual(await tenTrong('tm:2'), ['Người lạ', 'Lan']); assert.deepEqual(await tenTrong('tm:3'), ['Nhóm cất', 'Nhóm công trình', 'Bot kho', 'Lan']); assert.deepEqual(await tenTrong('tm:4'), ['Nhóm nhà', 'Nhóm công trình'], 'cuộc đã lưu trữ không vào thư mục bỏ lưu trữ');
  const b = (await xem('tm:5')).convs; assert.deepEqual(b.map(c => [c.name, c.gt]), [['Bot giao', 1], ['Bot kho', 0]]); assert.equal((await xem('tm:3')).het, true);
});

test('vừa đọc xong thì cuộc đang mở vẫn nằm trong thư mục Chưa xem, số đếm thì giảm ngay', async () => {
  A.kho.q("UPDATE conv SET unread=0 WHERE id='t1:0:41'").run(); assert.ok(!(await tenTrong('tm:3')).includes('Lan')); const d = await xem('tm:3', '&mo=t1%3A0%3A41'); assert.ok(d.convs.some(c => c.name === 'Lan')); assert.equal(d.tm.find(f => f.id === 3).n, 3); A.kho.q("UPDATE conv SET unread=2 WHERE id='t1:0:41'").run();
});

test('đánh dấu đã đọc thì trả luôn số mới của từng thư mục, tài khoản khác thì không', async () => {
  const n = d => d.tm.find(f => f.id === 3).n, cu = n(await xem('all')), r = (await goi('conv', { id: 't1:0:41', doc: true, ds: 'acc=t1&the=' })).j; assert.equal(n(r), cu - 1); assert.deepEqual(r.tm, (await xem('all')).tm); assert.equal((await goi('conv', { id: 't1:0:41', doc: true, ds: 'acc=&the=' })).j.tm, undefined); A.kho.q("UPDATE conv SET unread=2 WHERE id='t1:0:41'").run();
});

test('kéo xuống lấy tiếp trong thư mục, lọc chung với nhãn, trò chuyện ẩn không lộ', async () => {
  const { kho } = A, goc = Date.now() - 9e6; kho.tx(() => { for (let i = 0; i < 130; i++) { const id = kho.setConv({ acc: 't1', zid: String(9000 + i), type: 0, name: `Khách ${i}` }); kho.q('UPDATE conv SET last_ts=? WHERE id=?').run(goc - i * 1000, id); } });
  const a = await xem('tm:2'); assert.equal(a.convs.length, 60); assert.equal(a.het, false); const b = await xem('tm:2', `&before=${a.convs.at(-1).last_ts}`), c = await xem('tm:2', `&before=${b.convs.at(-1).last_ts}`); assert.equal(c.het, true); assert.equal(new Set([...a.convs, ...b.convs, ...c.convs].map(x => x.id)).size, 132);
  const t = (await goi('the', { ten: 'Nhãn thử', hex: '#0068FF' })).j.id; await goi('the/gan', { id: 't1:0:41', the: t, on: true }); await goi('the/gan', { id: 't1:1:-100555', the: t, on: true }); const l = await xem('tm:3', `&the=${t}`); assert.deepEqual(l.convs.map(x => x.name).sort(), ['Lan', 'Nhóm công trình']); assert.equal(l.tm.find(f => f.id === 5).n, 0);
  kho.q("UPDATE conv SET kin=1 WHERE id='t1:0:41'").run(); assert.ok(!(await tenTrong('tm:2')).includes('Lan')); assert.equal((await xem('all')).tm.find(f => f.id === 2).n, 0); kho.q("UPDATE conv SET kin=0 WHERE id='t1:0:41'").run();
});

test('đổi thư mục trên điện thoại thì app đổi theo, thư mục đang xem bị xoá thì về Tất cả', async () => {
  M.thuMuc = [M.thuMuc[0], M.thuMuc[4], M.thuMuc[2]]; M.day('raw', new Api.UpdateDialogFilterOrder({ order: [4, 3] })); await doi(async () => (await xem('all')).tm.length === 3); assert.deepEqual((await xem('all')).tm.map(f => f.id), [0, 4, 3]);
  const d = await xem('tm:5'); assert.equal(d.tabLai, 'all'); assert.ok(d.convs.length > 3); assert.equal((await xem('all')).tabLai, undefined); assert.equal((await goi('convs?acc=z2&tab=tm:3')).j.tabLai, 'all');
  M.thuMuc = [new Api.DialogFilterDefault()]; M.day('raw', new Api.UpdateDialogFilters()); await doi(async () => !(await xem('all')).tm.length);
});

test('bạn mới trong danh bạ thì chuyển từ người lạ sang người quen', async () => {
  const n = A.nick.t1; assert.deepEqual(A.kho.get('t1.lh'), ['41']); n.napHoi(nguoi('42', 'Người lạ', { contact: true }), '42'); assert.deepEqual(A.kho.get('t1.lh'), ['41', '42']); n.napHoi(nguoi('41', 'Lan', { min: true }), '41'); assert.deepEqual(A.kho.get('t1.lh'), ['41', '42'], 'thông tin rút gọn thì không biết có phải bạn không, giữ nguyên'); n.napHoi(nguoi('41', 'Lan'), '41'); assert.deepEqual(A.kho.get('t1.lh'), ['42']);
});
