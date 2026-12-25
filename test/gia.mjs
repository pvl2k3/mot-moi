// Kho giả của bot zalo-tg, Telegram giả và Claude giả để thử app mà không đụng dữ liệu thật.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const T0 = Date.now(), PH = 6e4, H = 36e5, N = 864e5;
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
const D = ms => new Date(ms).toLocaleDateString('sv');
export function botGia() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-')), d = path.join(dir, 'data'); for (const x of ['todo-media', 'todo-files']) fs.mkdirSync(path.join(d, x), { recursive: true });
  fs.writeFileSync(path.join(dir, '.env'), 'TG_TOKEN=bi-mat\nTG_GROUP_ID=-1001234567890\nTG_API_ID=1\nTG_API_HASH=x\nTG_SESSION=y\n');
  fs.writeFileSync(path.join(d, 'topics.json'), JSON.stringify({ topics: { 11: { topicId: 11, zaloId: '900', type: 0, name: 'Hoà Điện Lạnh' }, 12: { topicId: 12, zaloId: '901', type: 1, name: 'Sông Xanh, Đội thi công' }, 13: { topicId: 13, zaloId: '902', type: 0, name: 'Vy Kế Toán' }, 14: { topicId: 14, zaloId: '903', type: 1, name: 'Nhóm bị tắt' } } }));
  fs.writeFileSync(path.join(d, 'zalo-names.json'), JSON.stringify({ updatedAt: 1, self: { uid: '555', name: 'Chủ Nick Thử' }, names: { 900: 'Hoà Điện Lạnh', 777: 'Tâm Đội Trưởng' } }));
  const db = new DatabaseSync(path.join(d, 'messages.db')); db.exec('PRAGMA journal_mode=WAL; CREATE TABLE msg_key(zalo_msg_id TEXT PRIMARY KEY,tg_msg_id INTEGER NOT NULL,created_at INTEGER NOT NULL); CREATE TABLE quote(tg_msg_id INTEGER PRIMARY KEY,data TEXT NOT NULL,created_at INTEGER NOT NULL); CREATE INDEX i ON quote(created_at);');
  let tg = 1000, id = 5000; const B = { dir, d, db };
  B.quote = o => { const m = { msgId: String(++id), uidFrom: '900', ts: String(T0), msgType: 'webchat', content: 'x', zaloId: '900', threadType: 0, ...o }; db.prepare('INSERT INTO quote VALUES(?,?,?)').run(o.tg ?? ++tg, JSON.stringify(m), o.luc ?? Date.now()); return m; };
  B.dong = (f, o) => { const m = { ts: T0, savedAt: Date.now(), msgId: String(++id), zaloId: '900', type: 0, uidFrom: '900', dName: 'Hoà Điện Lạnh', isSelf: false, msgType: 'webchat', content: 'x', via: 'live', ...o }; fs.appendFileSync(path.join(d, f), JSON.stringify(m) + '\n'); return m; };
  B.quote({ ts: String(T0 - 40 * N), content: 'Anh gửi em bản vẽ tủ điện tầng 3 nhé', luc: T0 - 40 * N });
  B.quote({ ts: String(T0 - 40 * N + PH), uidFrom: '555', content: 'Tôi gửi chiều nay', luc: T0 - 40 * N + PH });
  B.anhCu = B.quote({ ts: String(T0 - 39 * N), msgType: 'chat.photo', content: { title: '', href: 'https://photo-stal-9.zdn.vn/het.jpg', thumb: '', params: '{"width":10,"height":10}' }, luc: T0 - 39 * N, tg: 1500 });
  B.anhSan = B.quote({ ts: String(T0 - 2 * H), msgType: 'chat.photo', content: { title: '', href: 'https://photo-stal-9.zdn.vn/con.jpg', params: '{}' }, luc: T0 - 2 * H }); fs.writeFileSync(path.join(d, 'todo-media', B.anhSan.msgId + '.jpg'), PNG);
  B.tep = B.quote({ ts: String(T0 - 90 * PH), msgType: 'share.file', content: { title: 'Báo giá cáp đợt 2.pdf', href: 'https://file-stal-1.dlfl.vn/x', params: '{"fileSize":"2048"}' }, luc: T0 - 90 * PH }); fs.writeFileSync(path.join(d, 'todo-files', B.tep.msgId + '.pdf'), '%PDF-1.4 thử'); fs.writeFileSync(path.join(d, 'todo-files', B.tep.msgId + '.txt'), 'Cáp Cadivi CXV 4x120 đơn giá 1.250.000 đồng một mét');
  B.quote({ ts: String(T0 - 30 * PH), content: 'Anh duyệt giúp em báo giá cáp trước 16:00 nha, https://example.com/a?b=1&c=2.', luc: T0 - 30 * PH });
  B.quote({ zaloId: '901', threadType: 1, uidFrom: '777', ts: String(T0 - 20 * PH), content: 'Đã kéo xong cáp trục <b>đứng</b> tầng 3', luc: T0 - 20 * PH });
  // album 3 ảnh: bot chỉ ghi số Telegram cho ảnh đầu
  B.album = [0, 1, 2].map(i => B.dong('todo-inbound.jsonl', { ts: T0 - 38 * N + i, msgType: 'chat.photo', content: { title: '', href: `https://photo-stal-9.zdn.vn/al${i}.jpg`, params: '{}' } })); B.quote({ ts: String(B.album[0].ts), msgId: B.album[0].msgId, msgType: 'chat.photo', content: B.album[0].content, luc: B.album[0].ts, tg: 1510 });
  B.dong('hoi-luu-tru.jsonl', { zaloId: '902', uidFrom: '902', dName: 'Vy Kế Toán', ts: T0 - 5 * H, content: 'Hoá đơn 186.400.000 đ anh ký giúp em', reply: { uid: '555', name: 'Chủ Nick Thử', msg: 'Gửi hoá đơn cho tôi' } });
  B.dong('todo-inbound.jsonl', { zaloId: '902', uidFrom: '555', isSelf: true, ts: T0 - 4 * H, content: 'Để tôi ký chiều nay' });
  for (let i = 0; i < 8; i++) B.dong('todo-inbound.jsonl', { zaloId: '903', type: 1, uidFrom: '66' + i, dName: 'Người ' + i, ts: T0 - N + i * PH, content: 'tin nhóm tắt số ' + i });
  fs.writeFileSync(path.join(d, 'todo-outgoing.jsonl'), JSON.stringify({ ts: T0 - 3 * N, zaloId: '902', type: 0, conv: 'Vy Kế Toán', fromTg: 1, isOwner: true, name: 'x', text: 'Tin gõ từ Telegram' }) + '\n');
  B.viec = [{ id: 1, title: 'Thanh toán cho NCC cáp', due: D(T0 - 2 * N), dueNote: 'hẹn tuần trước', from: 'Vy', conv: '[RIÊNG] Vy Kế Toán', quote: 'ký giúp', source: 'ai', status: 'open', createdAt: T0, updatedAt: T0 }, { id: 2, title: 'Mua aptomat tầng 3', due: D(T0 + 2 * N), from: 'Hoà', conv: '[RIÊNG] Hoà Điện Lạnh', quote: '', source: 'ai', status: 'open', createdAt: T0, updatedAt: T0 }, { id: 3, title: 'Việc xong', due: null, status: 'done', createdAt: T0, updatedAt: T0 }, { id: 4, title: 'Gọi điện lực', due: null, status: 'open', createdAt: T0, updatedAt: T0 }];
  B.ghiViec = () => fs.writeFileSync(path.join(d, 'todos.json'), JSON.stringify({ items: B.viec })); B.ghiViec();
  fs.writeFileSync(path.join(d, 'todo-config.json'), JSON.stringify({ tuKhoaThanhToan: ['thanh toán'], tuKhoaMuaHang: ['mua'] }));
  B.dau = () => { const o = {}; for (const f of fs.readdirSync(d, { recursive: true })) { const p = path.join(d, f), s = fs.statSync(p); if (s.isFile() && !/-(shm|wal)$/.test(f)) o[f] = `${s.size}:${s.mtimeMs}`; } return o; };
  return B;
}
const bold = (t, o = 0) => [{ className: 'MessageEntityBold', offset: o, length: t.length }];
export function teleGia() {
  const g = (id, o) => ({ id, className: 'Message', date: Math.round((T0 - 120 * N) / 1000) + id * 60, message: '', entities: [], replyTo: { replyToTopId: 11, replyToMsgId: 11 }, ...o }), L = [
    g(1500, { message: 'Hoà Điện Lạnh', entities: bold('Hoà Điện Lạnh'), media: { className: 'MessageMediaPhoto' }, date: Math.round((T0 - 39 * N) / 1000) }),
    g(900, { message: 'Hoà Điện Lạnh:\nTin tháng 6 chỉ còn trên Telegram', entities: bold('Hoà Điện Lạnh:') }), g(899, { message: '👍 Hoà Điện Lạnh', entities: bold('Hoà Điện Lạnh', 3) }), g(898, { className: 'MessageService' }),
    g(897, { message: 'Chủ Nick Thử:\nTin của mình', entities: bold('Chủ Nick Thử:') }), g(896, { message: '', media: { className: 'MessageMediaPhoto' }, groupedId: 5, replyTo: { replyToTopId: 12 } }), g(895, { message: 'Tâm Đội Trưởng', entities: bold('Tâm Đội Trưởng'), media: { className: 'MessageMediaPhoto' }, groupedId: 5, replyTo: { replyToTopId: 12 } }),
    g(894, { out: true, message: 'gõ thẳng trong Telegram' }), g(893, { out: true, message: '/hoi gì đó' }), g(892, { message: '🗑 (tin bị thu hồi)' }), g(891, { message: 'Hoà Điện Lạnh\nxem file', entities: bold('Hoà Điện Lạnh'), media: { className: 'MessageMediaDocument', document: { size: 9, mimeType: 'application/pdf', attributes: [{ className: 'DocumentAttributeFilename', fileName: 'Biên bản.pdf' }] } } }), g(890, { message: 'x', replyTo: { replyToTopId: 999 } }),
  ];
  // bot đăng lại lần hai một tin đã có, và một ảnh chủ gửi từ Telegram
  L.unshift(g(1600, { message: 'Hoà Điện Lạnh:\nAnh duyệt giúp em báo giá cáp trước 16:00 nha, https://example.com/a?b=1&c=2.', entities: bold('Hoà Điện Lạnh:'), date: Math.round(T0 / 1000) }));
  L.unshift(...[1512, 1511, 1510].map(i => g(i, { groupedId: 9, message: i === 1510 ? 'Hoà Điện Lạnh' : '', entities: i === 1510 ? bold('Hoà Điện Lạnh') : [], media: { className: 'MessageMediaPhoto' }, date: Math.round((T0 - 38 * N) / 1000) + 3 })));
  const goi = { nhom: new Set(), ham: new Set() }; const c = { connect: async () => {}, disconnect: async () => {}, isUserAuthorized: async () => true, getMessages: async (n, o) => { goi.nhom.add(n); goi.ham.add('getMessages'); if (o.ids) return L.filter(x => o.ids.includes(x.id)); const l = L.filter(x => (!o.offsetId || x.id < o.offsetId) && x.id > (o.minId || 0)).sort((a, b) => (o.minId ? b.id - a.id : 0)).slice(0, 5); l.total = L.length; return l; }, downloadMedia: async (m, o) => { goi.ham.add('downloadMedia'); fs.writeFileSync(o.outputFile, PNG); return o.outputFile; } };
  return { goi, L, tao: async () => c };
}
export const claudeGia = { co: true, lan: [], async hoi({ system, prompt, model, moiChu = () => {}, khoi = [] }) {
  this.lan.push({ system, prompt, model, khoi }); const cho = t => new Promise(r => setTimeout(r, t)); if (this.hong) throw Object.assign(new Error("You've hit your limit"), { han: true });
  if (/lập kế hoạch tìm/.test(system)) { await cho(60); const cau = prompt.split('Câu hỏi mới:')[1].split('\n')[0]; if (/\|tep"/.test(prompt)) return { text: JSON.stringify(/lần trước|đã báo/.test(cau) ? { loai: 'tim', tu_khoa: ['cáp cadivi', 'báo giá cáp'], hoi_thoai: [], tep_cu: /cái đó/.test(cau) } : { loai: 'tep', tu_khoa: [], tep_cu: !/Tệp gửi kèm câu hỏi mới/.test(prompt) }) }; return { text: '```json\n' + JSON.stringify(/chờ/.test(cau) ? { loai: 'cho_tra_loi', tu_khoa: [] } : /không có đâu/.test(cau) ? { loai: 'tim', tu_khoa: ['zzzz'] } : { loai: 'tim', tu_khoa: ['cáp cadivi', 'báo giá cáp'], hoi_thoai: [] }) + '\n```' }; }
  if (/bản nhắc việc/.test(system)) { const n = Number(/\[(\d+)\][^\n]*Anh duyệt giúp em/.exec(prompt)?.[1]); await cho(100); return { text: JSON.stringify({ tom: 'Có một báo giá cần duyệt.', quyet: [{ viec: 'Duyệt báo giá cáp cho Hoà', han: 'Trước 16:00 hôm nay', vi: 'Hoà nhắn cần duyệt trước 16:00', nen: 'Xem đơn giá rồi trả lời', so: [n, 9999] }], biet: [{ y: 'Đội đã kéo xong cáp trục đứng tầng 3', so: [] }] }) }; }
  if (/zzzz/.test(prompt) || /không có đâu/.test(prompt)) { const t = this.themLan ? 'Em không tìm thấy trong kho tin.' : 'TIM: abc xyz'; this.themLan = true; for (const c of t.match(/.{1,4}/gs)) { moiChu(c); await cho(2); } return { text: t }; }
  if (khoi.length && !/TIN TÌM ĐƯỢC \([1-9]/.test(prompt)) { const t = this.tepNoi || `Trong ${khoi.filter(k => k.type === 'text').length} tệp vừa gửi có:\n- Cáp CXV 4x120, 150 mét, đơn giá 1.250.000 đ.\n- Tổng cộng 187.500.000 đ, chưa gồm VAT.`; for (const c of t.match(/[^]{1,9}/g)) { moiChu(c); await cho(8); } return { text: t }; }
  const n = /\[(\d+)\][^\n]*Báo giá cáp đợt 2/.exec(prompt)?.[1] || 1, t = `Cáp CXV 4x120 giá 1.250.000 đ một mét, theo báo giá Hoà gửi hôm nay [${n}].\n- Chưa thấy ai duyệt [${n}, 9999].`; for (const c of t.match(/.{1,9}/gs)) { moiChu(c); await cho(8); } return { text: t };
} };
