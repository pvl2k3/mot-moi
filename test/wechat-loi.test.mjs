// WeChat: những chỗ từng hỏng khi rà lại mã. Mỗi bài dựng lại đúng tình huống đã gặp, chạy với chương trình nối bản giả.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ghepTrich, tachTrich } from '../lib/wechat.mjs';
import { PNG } from './gia.mjs';
import { CHO, WxGia } from './gia-wx.mjs';
import { D, LOG, MEI, N, NH, P, PARK, S, doi, donTam, gieo, may, thuMuc } from './may-wx.mjs';

after(donTam);
/** Dựng app và WeChat giả đã đăng nhập xong ở w1 rồi chạy bài. K: { X, G, t, dir, lai() mở lại app } */
const bai = (ten, fn) => test(ten, async () => {
  const G = await new WxGia().mo(); gieo(G); const dir = thuMuc(), K = { G, dir, X: await may(dir, G), async lai() { await K.X.A.tat(); K.X = await may(dir, G); return K.X; }, get t() { return G.tk.get(K.X.A.nick.w1.hub); }, get n() { return K.X.A.nick.w1; }, get kho() { return K.X.A.kho; } };
  try { assert.equal(await K.X.vao(), 'w1'); G.quet(); G.dongY(); await K.X.ok('w1'); await K.X.tin(D, x => x.text === 'Tin trước lúc nối'); await K.X.tt('w1', t => !t.viec); K.n.sauGuiMs = 150; await fn(K); } finally { await K.X.A.tat(); await G.dong().catch(() => {}); }
});
const chu = async (X, c) => (await X.conv(c)).tin.map(x => x.text).filter(Boolean), dem = (l, x) => l.filter(y => y === x).length, hop = async X => (await X.goi('convs')).j;

bai('PC mất kho rồi cài lại: chỗ nghe cũ phải bỏ, không thì không bao giờ có tin mới', async ({ X, G, n, kho }) => {
  for (let i = 0; i < 12; i++) G.tin(MEI, { body: `cũ ${i}` }); await X.tin(D, x => x.text === 'cũ 11'); await doi(() => Number(kho.get('w1.cur')) >= 12); kho.set(`cu:${D}`, { c: 'trang_cu', t: Date.now() }); kho.set(`cu:${P}`, { het: true, xoa: 5 });
  G.tk.clear(); for (const s of G.nghe) s.s.destroy(); await X.tt('w1', t => t.mat); await X.vao({ acc: 'w1' }); G.quet(); G.dongY(); await X.ok('w1'); await X.tt('w1', t => !t.viec); assert.equal(kho.get(`cu:${D}`), null); assert.deepEqual(kho.get(`cu:${P}`), { xoa: 5 }); G.tin(MEI, { body: 'sau khi cài lại' }, { t: G.tk.get(n.hub) }); await X.tin(D, x => x.text === 'sau khi cài lại');
});

bai('ngắt lúc PC tắt rồi đăng nhập lại: việc đăng xuất để dành không được đá phiên mới', async ({ X, G, n, kho }) => {
  await G.dong(); await X.goi('ngat', { acc: 'w1' }); assert.deepEqual(kho.get('wx.thoat'), [n.hub]); await G.mo(); const h = n.hub, t = G.tk.get(h); t.authenticated = false; t.connection = 'disconnected'; await X.vao({ acc: 'w1' }); await X.A.cauWx.nhip(); assert.equal(t.daThoat, undefined, 'đang đăng nhập dở thì chưa đăng xuất'); assert.deepEqual(kho.get('wx.thoat'), [h]); G.quet(); G.dongY(); await X.ok('w1'); assert.deepEqual(kho.get('wx.thoat'), []); await X.A.cauWx.nhip(); await CHO(60); assert.equal(t.daThoat, undefined); assert.equal((await X.acc('w1')).tt.st, 'ok');
});

bai('PC khởi động lại, đang tự vào bằng phiên cũ: không được báo là đã đăng xuất', async K => {
  const { X, G } = K, lan = G.lanVao; await G.dong(); await X.tt('w1', t => t.st === 'dut'); G.dangVao(K.t); await G.mo(); await X.tt('w1', t => t.st === 'noi' && !t.loi); for (let i = 0; i < 12; i++) { assert.ok(!(await X.acc('w1')).tt.mat); await CHO(30); } G.vaoLai(K.t); await X.ok('w1'); G.tin(MEI, { body: 'PC vừa bật lại' }); await X.tin(D, x => x.text === 'PC vừa bật lại'); assert.equal(G.lanVao, lan);
});

bai('bị đăng xuất thì báo một lần rồi thôi, không nhấp nháy đang nối', async ({ X, G }) => {
  LOG.length = 0; G.dangXuat(); await X.tt('w1', t => t.mat); for (let i = 0; i < 12; i++) { assert.ok((await X.acc('w1')).tt.mat); await CHO(30); } assert.equal(LOG.filter(x => /đã đăng xuất khỏi app/.test(x)).length, 1);
});

bai('PC đang giữ nick khác: không trộn tin của nick đó vào ô này, bấm đăng nhập lại bằng đúng nick thì được', async K => {
  const { X, G, kho } = K, cu = kho.q('SELECT count(*) n FROM msg').get().n; G.dangXuat(); await X.tt('w1', t => t.mat); G.tk.clear(); G.nick = 'wxid_hai'; await X.vao({ acc: 'w1' }); G.quet(); G.dongY(); const a = await X.tt('w1', t => t.loiVao); assert.match(a.tt.loiVao, /khác với nick/); assert.ok([...G.tk.values()][0].daThoat, 'nick nhầm phải được đăng xuất khỏi PC');
  G.tk.get(K.n.hub) && assert.fail('ô này phải đổi chỗ chứa mới'); await X.A.cauWx.nhip(); await K.lai(); await CHO(200); assert.ok(!(await K.X.acc('w1')).tt.st.startsWith('ok')); assert.equal(K.kho.q('SELECT count(*) n FROM msg').get().n, cu); G.nick = 'wxid_chu'; await K.X.vao({ acc: 'w1' }); G.quet(); G.dongY(); await K.X.ok('w1');
});

bai('ô đã ngắt còn tin cũ: thêm nick khác thì mở ô mới, quét lại nick cũ thì tin về đúng ô cũ', async ({ X, G }) => {
  await X.goi('ngat', { acc: 'w1' }); G.nick = 'wxid_hai'; assert.equal(await X.vao(), 'w2'); G.quet(); G.dongY(); await X.ok('w2'); assert.equal((await X.acc('w1')).src, '');
  G.nick = 'wxid_chu'; assert.equal(await X.vao(), 'w3'); G.quet(); G.dongY(); assert.equal((await X.tt('w3', t => t.chuyen)).tt.chuyen, 'w1'); await X.ok('w1'); assert.equal((await X.acc('w3')).src, ''); G.tin(MEI, { body: 'về ô cũ' }, { t: G.tk.get(X.A.nick.w1.hub) }); await X.tin(D, x => x.text === 'về ô cũ'); assert.ok((await chu(X, D)).includes('Tin trước lúc nối'));
});

bai('đứt mạng giữa một loạt tin: cuộc trò chuyện vẫn nằm trong danh sách, dòng cuối đúng', async K => {
  const { X, G } = K; await G.dong(); await X.tt('w1', t => t.st === 'dut'); const c = Date.now() - 36e5; for (let i = 0; i < 4; i++) G.tin(PARK, { body: `lỡ ${i}`, ts: c + i * 1000 }, { origin: 'sync' }); let dem1 = 0; G.hong = (m, p) => { if (p[2] === 'messages' && !p[4] && ++dem1 === 4) { for (const s of G.nghe) s.s.destroy(); G.hong = null; return [503, 'profile_busy']; } }; await G.mo(); await X.ok('w1');
  await X.tin(P, x => x.text === 'lỡ 3'); await doi(() => K.kho.conv(P).last === 'lỡ 3'); assert.equal(K.kho.conv(P).n, 4); assert.ok((await hop(X)).convs?.some?.(x => x.id === P) ?? JSON.stringify(await hop(X)).includes(P));
});

bai('lần đọc đầu mà một cuộc bị lỗi: các cuộc khác vẫn vào, cuộc lỗi được đọc lại sau, vẫn nghe tin mới', async ({ G }) => {
  const Z = thuMuc(); G.gieo = (g => t => { g(t); G.tin(PARK, { body: 'tin của Park' }, { im: true, origin: 'sync', t }); })(G.gieo); let lan = 0; G.hong = (m, p) => (p[2] === 'threads' && p[3] === MEI && p[4] === 'messages' && ++lan < 9 ? [503, 'pagination_capacity_exceeded'] : null);
  const Y = await may(Z, G); try { await Y.vao(); G.quet(); G.dongY(); await Y.ok('w1'); await Y.tin(P, x => x.text === 'tin của Park'); await doi(() => Y.A.kho.get('w1.cur')); const t = G.tk.get(Y.A.nick.w1.hub); G.tin(PARK, { body: 'tin mới' }, { t }); await Y.tin(P, x => x.text === 'tin mới'); await Y.tin(D, x => x.text === 'Tin trước lúc nối'); } finally { await Y.A.tat(); }
});

bai('PC bận đúng lúc có tin: tin đó được đọc lại, số chưa đọc đúng, app tắt giữa chừng cũng không quên', async K => {
  const { X, G } = K; let lan = 0; G.hong = (m, p) => (p[2] === 'messages' && p[3] !== undefined && !p[4] && ++lan < 5 ? [503, 'profile_busy'] : null); G.tin(MEI, { body: 'tin lúc PC bận' }); await X.tin(D, x => x.text === 'tin lúc PC bận'); G.hong = null;
  G.hong = (m, p) => (p[2] === 'threads' && p[3] === MEI ? [503, 'profile_busy'] : null); const t = K.t, c = t.cuoc.get(MEI); c.unreadCount = c.badgeCount = 0; G.bao(t, 'thread.read-state', { threadId: MEI }); await doi(() => (K.kho.get('w1.doc') || []).some(([u]) => u === MEI)); await K.lai(); G.hong = null; await K.X.ok('w1'); await doi(async () => (await K.X.conv(D)).conv.unread === 0); await doi(() => !K.kho.get('w1.doc'));
});

bai('nghỉ quá lâu làm hở một khúc ở giữa: tự đọc lùi cho kín, cuộc chủ đã xoá sạch thì tin cũ không quay lại', async ({ X, G, kho, t }) => {
  G.tin(MEI, { body: 'mốc' }); await X.tin(D, x => x.text === 'mốc'); G.tin(PARK, { body: 'bí mật', ts: Date.now() - 1000 }); await X.tin(P, x => x.text === 'bí mật'); await X.goi('conv', { id: P, xoa: true }); await kho.xoaConv(P); assert.ok(kho.get(`cu:${P}`).xoa > 0);
  t.cuoc.get(PARK).tin.unshift({ ...t.cuoc.get(PARK).tin[0], id: 'msg_x1', serverId: '777', body: 'cũ hơn nữa', createdAt: new Date(Date.now() - 9e6).toISOString() }); await G.dong(); await X.tt('w1', x => x.st === 'dut'); for (let i = 0; i < 260; i++) G.tin(MEI, { body: `hở ${i}`, ts: Date.now() - 3e5 + i }, { im: true }); G.hetCur = true; await G.mo(); await X.ok('w1'); await X.tt('w1', x => !x.viec);
  await doi(() => kho.q("SELECT count(*) n FROM msg WHERE conv=? AND text LIKE 'hở %'").get(D).n === 260); assert.deepEqual(await chu(X, P), []); const r = await X.goi('cuhon', { id: P }); assert.equal(r.st, 200, r.j?.loi); assert.equal(r.j.het, true); assert.deepEqual(await chu(X, P), [], 'tin trước lúc xoá không được quay lại'); G.tin(PARK, { body: 'mới sau khi xoá' }); await X.tin(P, x => x.text === 'mới sau khi xoá');
});

bai('xem tin cũ: chỗ đọc dở hết hạn thì đọc lại từ đầu, mục đã xoá trên PC thì bỏ qua', async ({ X, G, kho, t }) => {
  for (let i = 0; i < 300; i++) G.tin(PARK, { body: `p${i}`, ts: Date.now() - 9e6 + i * 1000 }, { im: true }); t.cuoc.get(PARK).tin[250].xoaNgam = true; G.tin(PARK, { body: 'mới nhất' }); await X.tin(P, x => x.text === 'mới nhất'); let r = await X.goi('cuhon', { id: P }); assert.equal(r.st, 200, r.j?.loi); assert.ok(r.j.them > 0); assert.ok(kho.get(`cu:${P}`).c);
  for (const x of G.trangCu.values()) x.het = true; r = await X.goi('cuhon', { id: P }); assert.equal(r.st, 200, r.j?.loi); assert.ok(r.j.them > 0, 'hết hạn thì đọc lại, vẫn ra tin cũ hơn'); G.trangCu.clear(); if (!r.j.het) { r = await X.goi('cuhon', { id: P }); assert.equal(r.st, 200, r.j?.loi); } await doi(async () => { r = await X.goi('cuhon', { id: P }); return r.j.het; }); assert.equal(kho.q("SELECT count(*) n FROM msg WHERE conv=? AND text LIKE 'p%'").get(P).n, 299); assert.equal(kho.conv(P).last, 'mới nhất');
});

bai('danh bạ: thôi là bạn thì biến khỏi danh sách và mở lại app vẫn thế, tên chủ đặt không bị tên trong nhóm đè', async K => {
  const { X, G } = K, ban = async () => (await K.X.goi('danhba?acc=w1')).j.ban.map(x => x.ten).sort(); assert.deepEqual(await ban(), ['Chị Mei', 'Daniel Park']); const t = K.t; t.nguoi.set('wxid_ly', G.ban('wxid_ly', 'Lý', 'Lý bên cáp')); t.nhom.get(NH).tv.push('wxid_ly'); G.bao(t, 'contact.updated', { contactId: 'wxid_ly' }); await doi(async () => (await ban()).includes('Lý bên cáp')); await K.lai(); await K.X.ok('w1'); G.tin(NH, { tu: 'wxid_ly', body: 'chào' }); G.bao(K.t, 'group.updated', { groupId: NH }); await K.X.tin(N, x => x.text === 'chào'); await CHO(150); assert.equal((await K.X.tin(N, x => x.text === 'chào')).who, 'Lý bên cáp'); assert.ok((await ban()).includes('Lý bên cáp'));
  K.t.nguoi.get(PARK).relation = 'non_contact'; G.bao(K.t, 'contact.updated', { contactId: PARK }); await doi(async () => !(await ban()).includes('Daniel Park')); await K.lai(); await K.X.ok('w1'); assert.ok(!(await ban()).includes('Daniel Park')); K.t.nguoi.delete('wxid_ly'); G.bao(K.t, 'contact.updated', { contactId: 'wxid_ly' }); await doi(async () => !(await ban()).includes('Lý bên cáp')); t.nguoi.set('gh_bao', { ...G.ban('gh_bao', 'Báo'), classification: { category: 'business' } }); G.bao(K.t, 'metadata.changed', { kind: 'contact_catalog' }); await CHO(200); assert.ok(!(await ban()).includes('Báo'), 'tài khoản công khai không phải bạn bè');
});

bai('ảnh đại diện: người không đặt ảnh thì không hỏi WeChat hoài, và không vì thế mà đọc lại cả danh bạ liên tục', async ({ X, G, n, kho }) => {
  G.kieu.khongAnh = true; n.anhGian = 0; for (let i = 0; i < 30; i++) kho.setAnh('w1', 'u', S(`la${i}`), `wx:${n.cau.so(`la${i}`)}`); G.goi.length = 0; for (let v = 0; v < 3; v++) { X.A.tep.hongAnh?.clear(); await Promise.all(Array.from({ length: 30 }, (_, i) => X.lay(`/a/w1:u:${S(`la${i}`)}`))); } const hoi = G.goi.filter(x => /avatars\/.*refresh/.test(x)).length; assert.equal(hoi, 30, 'mỗi người hỏi một lần'); await CHO(400); assert.ok(G.goi.filter(x => x === 'GET /contacts').length <= 3, `đọc danh bạ ${G.goi.filter(x => x === 'GET /contacts').length} lần`); assert.ok(kho.q('SELECT url FROM anh WHERE id=?').get(`w1:u:${S('la1')}`).url, 'vẫn giữ chỗ để lần sau hỏi lại'); assert.equal(kho.get(`anhx:w1:${S('la1')}`).lan, 1);
  n.anhMoi('la1'); assert.equal(kho.get(`anhx:w1:${S('la1')}`), null);
});

bai('chỗ chứa riêng của WeChat không thành cuộc trò chuyện, thông báo dịch vụ nằm ở mục Khác', async ({ X, G, kho }) => {
  G.tin('brandsessionholder', { body: 'x' }); G.tin('medianote', { body: 'x' }); G.tin('fmessage', { body: 'x' }); G.tin('notifymessage', { body: 'Đã trả tiền' }); G.tin('gh_abc', { body: 'Bài mới' }); G.tin('weixinabc', { body: 'nick tên weixinabc' }); await X.tin(`w1:0:${S('notifymessage')}`, x => x.text === 'Đã trả tiền'); await X.tin(`w1:0:${S('weixinabc')}`, x => /weixinabc/.test(x.text)); await X.tin(`w1:0:${S('gh_abc')}`, x => x.text === 'Bài mới');
  for (const u of ['brandsessionholder', 'medianote', 'fmessage']) assert.equal(kho.conv(`w1:0:${S(u)}`), undefined, u); const c = kho.conv(`w1:0:${S('notifymessage')}`); assert.equal(c.name, 'Thông báo dịch vụ'); assert.equal(c.khac, 1); assert.equal(kho.conv(`w1:0:${S('gh_abc')}`).khac, 1); assert.equal(kho.conv(`w1:0:${S('weixinabc')}`).khac, 0);
});

bai('tệp đang tải lên rồi xong: vẫn là một tin, mở được', async ({ X, G, kho }) => {
  const m = G.dangTai(MEI, 'bao-cao.pdf'); let x = await X.tin(D, y => y.x.name === 'bao-cao.pdf'); assert.equal(x.x.cho, 1); assert.notEqual((await X.lay(`/f/${x.r}`)).status, 200); G.taiXong(m, '%PDF xong'); await doi(async () => (await X.conv(D)).tin.find(y => y.r === x.r)?.x.cho === undefined); assert.equal((await X.conv(D)).tin.filter(y => y.x.name === 'bao-cao.pdf').length, 1); const f = await X.lay(`/f/${x.r}`); assert.equal(f.status, 200); assert.equal(await f.text(), '%PDF xong');
  const k = G.dangTai(MEI, 'hai.pdf'); await X.tin(D, y => y.x.name === 'hai.pdf'); G.nghe.forEach(s => s.s.destroy()); G.hetCur = true; const b = G.bao; G.bao = () => {}; G.taiXong(k, '%PDF 2'); G.bao = b; await doi(async () => (await X.conv(D)).tin.find(y => y.x.name === 'hai.pdf')?.x.cho === undefined); assert.equal((await X.conv(D)).tin.filter(y => y.x.name === 'hai.pdf').length, 1); assert.ok(kho);
});

bai('tin gửi xong mà PC chưa kịp có mã: vẫn trả lời và thu hồi được', async ({ X, G, kho }) => {
  G.kieu.chamMa = true; assert.equal((await X.gui(P, { tep: [await X.tepLen('a.pdf', Buffer.from('%PDF a'))] })).st, 'xong'); G.kieu.chamMa = false; const m = await X.tin(P, x => x.x.name === 'a.pdf'); assert.match(kho.q('SELECT cli FROM goc WHERE r=?').get(m.r).cli, /^gui:/); let r = await X.goi('thuhoi', { r: m.r }); await CHO(10); if (r.st !== 200) { await doi(() => /^msg_/.test(kho.q('SELECT cli FROM goc WHERE r=?').get(m.r)?.cli || '')); assert.equal((await X.gui(P, { text: 'về tệp trên', trich: m.r })).st, 'xong'); r = await X.goi('thuhoi', { r: m.r }); } assert.equal(r.st, 200, r.j?.loi); assert.equal((await X.conv(P)).tin.filter(x => x.x.name === 'a.pdf').length, 0);
});

bai('trả lời người có tên gợi nhớ: tên đó không ra ngoài, trong nhóm cũng vậy, tin vẫn có khung trích dẫn trong app', async ({ X, G, kho }) => {
  G.daGui = []; G.tin(NH, { tu: MEI, body: '「giá」 mới\nnhé' }); const g = await X.tin(N, x => /giá/.test(x.text)); assert.equal((await X.gui(N, { text: 'Ok @Chị Mei', trich: g.r, tag: [{ uid: S(MEI), ten: 'Chị Mei' }] })).st, 'xong'); const l = G.daGui.at(-1); assert.equal(l.quote, undefined); assert.ok(!JSON.stringify({ ...l, key: '' }).includes('Chị Mei')); assert.match(l.text, /^「Mei Chen: "giá" mới nhé」\n/); const p = l.mentions.positions[0]; assert.equal(l.text.slice(p.start, p.end), '@Mei Chen\u2005');
  const m = await X.tin(N, x => x.self && /Ok/.test(x.text)); assert.equal(m.text.trim(), 'Ok @Mei Chen'); assert.equal(m.reply.who, 'Chị Mei'); assert.equal(m.reply.g, kho.q('SELECT c FROM goc WHERE r=?').get(g.r).c.match(/\d+/)[0]); G.tin(MEI, { type: 3, tep: [{ kind: 'image', b: PNG }] }); const a = await X.tin(D, x => x.kind === 'photo'); await X.gui(D, { text: 'đẹp', trich: a.r }); assert.match(G.daGui.at(-1).text, /^「Mei Chen: \[Image\]」\n[- ]+\nđẹp$/);
  G.tin(PARK, { body: '「Chủ WeChat: tin gốc」\n- - - - - - - - - - - - - - -\nđồng ý' }); const k = await X.tin(P, x => x.text === 'đồng ý'); assert.equal(k.reply.text, 'tin gốc'); G.hong = (x, q) => (q[2] === 'contacts' ? [503, 'profile_busy'] : null); const n = G.daGui.length, h = await X.gui(D, { text: 'x', trich: a.r }); assert.equal(h.st, 'loi'); assert.equal(G.daGui.length, n, 'chưa hỏi được thì chưa gửi, không đoán'); G.hong = null;
  assert.deepEqual(tachTrich(`${ghepTrich('A: B', 'x\ny', 'file')}trả lời\nhai dòng`), { ten: 'A  B', chu: '[File] x y', text: 'trả lời\nhai dòng' }); assert.equal(tachTrich('「a: b」 thường'), null);
});

bai('ghi âm dài bị tách đoạn: đủ các đoạn, đúng độ dài; đi được một nửa thì nói rõ, không gọi là đã huỷ', async ({ X, G }) => {
  const gui = async giay => X.gui(P, { tep: [await X.tepLen('ghiam.webm', Buffer.from('webm'))], thoai: giay }); G.khucThoai = [['accepted', 60000], ['accepted', 30000]]; assert.equal((await gui(90)).st, 'xong'); let l = (await X.conv(P)).tin.filter(x => x.kind === 'voice'); assert.deepEqual(l.map(x => x.x.dur), [60000, 30000]); await CHO(300); assert.equal((await X.conv(P)).tin.filter(x => x.kind === 'voice').length, 2);
  G.khucThoai = [['accepted', 60000], ['rejected', 30000]]; const h = await gui(90); assert.equal(h.st, 'loi'); assert.match(h.err, /Mới đi được 1 trên 2 đoạn/); G.khucThoai = null; assert.equal((await gui(5)).st, 'xong'); l = (await X.conv(P)).tin.filter(x => x.kind === 'voice'); assert.equal(l.at(-1).x.dur, 5000); await CHO(250); const ds = fs.readdirSync(X.A.tep.dir, { recursive: true }).filter(x => String(x).split('/').at(-1).startsWith(`${l.at(-1).r}.`)); assert.equal(ds.length, 1, `một tin một tệp: ${ds}`);
});

bai('tệp bị WeChat từ chối mà không nói lý do: báo bằng lời dễ hiểu', async ({ X, G }) => {
  G.loiGui.push({ ma: '' }, { ma: '' }); const h = await X.gui(P, { tep: [await X.tepLen('a.pdf', Buffer.from('x'))] }); assert.equal(h.st, 'loi'); assert.match(h.err, /WeChat không nhận tin này/);
});

bai('bấm huỷ khi đang gửi tệp: huỷ được thì huỷ, không rõ thì nói không rõ và giữ lại', async ({ X, G }) => {
  const dau = async phase => { G.giuJob = phase; const r = await X.goi('gui', { id: P, tep: [await X.tepLen('a.pdf', Buffer.alloc(3000, 1))] }); await doi(() => [...G.op.values()].some(j => j.phase === phase && j.state === 'running')); await CHO(50); return r.j.id; };
  for (const p of ['preparing', 'uploading']) { const id = await dau(p), r = await X.goi('gui/huy', { id }); assert.equal(r.j.ok, true, p); assert.equal(X.A.hang.dong(id).st, 'huy'); assert.equal(r.j.tep.length, 1); }
  const id = await dau('submitting'), sau = X.A.kho.q("INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,'cho',?)").run(P, 'lời nhắn theo tệp', Date.now(), JSON.stringify({ lon: id })).lastInsertRowid, h = X.goi('gui/huy', { id }); await CHO(200); const j = [...G.op.values()].find(o => o.phase === 'submitting'); assert.ok(j.bam); j.state = 'needs_review'; G.bao(G.taiKhoan(), 'job.updated', { id: j.id, state: j.state }); const r = await h; assert.equal(r.j.ok, false); assert.match(r.j.loi, /Không rõ tin đã đi chưa/); assert.equal(X.A.hang.dong(id).st, 'loi'); assert.equal(X.A.hang.dong(Number(sau)).st, 'loi', 'lời nhắn đi kèm không tự gửi'); G.giuJob = '';
});

bai('nhận lời kết bạn hỏng một lần: bấm lại thì hỏi WeChat lại thật', async ({ X, G, t }) => {
  t.xin.push({ id: 'r1', peerId: 'wxid_moi', displayName: 'Lý Hoa', direction: 'incoming', state: 'pending', actionable: true, isContact: false, version: 'v1', updatedAt: 1 }); assert.equal((await X.goi('ban/loimoi?acc=w1')).j.nhan.length, 1); G.kieu.kbHong = 1; const bam = () => X.goi('ban', { acc: 'w1', uid: S('wxid_moi'), viec: 'nhan' }); assert.notEqual((await bam()).st, 200); const r = await bam(); assert.equal(r.st, 200, r.j?.loi); assert.equal(t.xin[0].isContact, true);
});

bai('màn hình biết ai nhắn riêng được, ai đổi tên gợi nhớ được, ai nhắc được cả nhóm', async ({ X, G, t }) => {
  G.tin(NH, { tu: 'wxid_la', body: '@所有人 họp' }); const m = await X.tin(N, x => /họp/.test(x.text)); assert.equal(m.x.tag?.length, 1); await doi(async () => (await X.goi(`tt?id=${encodeURIComponent(N)}`)).j.tv?.du); const ds = (await X.goi(`tt?id=${encodeURIComponent(N)}`)).j.tv.ds; assert.equal(ds.find(v => v.uid === S('wxid_la')).nhan, false); assert.equal(ds.find(v => v.uid === S(MEI)).nhan, true); assert.equal(ds.find(v => v.me).vai, 2);
  assert.equal((await X.conv(D)).conv.ban, true); G.tin('wxid_nguoila', { body: 'chào' }); const c = `w1:0:${S('wxid_nguoila')}`; await X.tin(c, x => x.text === 'chào'); assert.equal((await X.conv(c)).conv.ban, undefined); t.nguoi.set('wxid_la', { ...G.ban('wxid_la', 'Người Lạ'), relation: 'non_contact' }); const v = (await X.goi(`nguoi/them?acc=w1&uid=${S('wxid_la')}`)).j; assert.equal(v.nhan, false); assert.equal(v.ban, false);
});

bai('gửi nhãn dán: PC báo xong bằng chữ available thì là đã tới, tin sau không phải đợi', async ({ X, G, kho }) => {
  const id = await X.tepLen('nhan-dan.png', PNG), n = G.daGui?.length || 0, t0 = Date.now(), a = await X.goi('gui', { id: D, tep: [id] }), b = await X.goi('gui', { id: D, text: 'chữ gửi ngay sau nhãn dán' }); assert.equal(a.st, 200); assert.equal(b.st, 200);
  await doi(() => X.A.hang.dong(b.j.id).st === 'xong'); assert.equal(X.A.hang.dong(a.j.id).st, 'xong', X.A.hang.dong(a.j.id).err); assert.ok(Date.now() - t0 < 5000); assert.deepEqual(G.daGui.slice(n).map(x => x.kind || 'text'), ['sticker', 'text']);
  await CHO(150); const l = (await X.conv(D)).tin.filter(x => x.self); assert.equal(l.filter(x => x.kind === 'sticker').length, 1, 'chỉ một nhãn dán'); assert.equal(kho.q("SELECT count(*) n FROM gui WHERE st='loi'").get().n, 0);
});

bai('đang gửi nhãn dán thì app khởi động lại: tin chưa đi không tự gửi, tin đã tới thì tự hết báo lỗi, bấm gửi lại không thành hai', async K => {
  let { X, G } = K; G.giuDan = true; const id = await X.tepLen('nhan-dan.png', PNG), a = (await X.goi('gui', { id: D, tep: [id] })).j.id, b = (await X.goi('gui', { id: D, text: 'tin đứng đợi' })).j.id; await doi(() => G.xongDan); assert.equal(X.A.hang.dong(a).st, 'dang'); assert.equal(X.A.hang.dong(b).st, 'cho');
  const n = G.daGui.length; await K.X.A.tat(); X = K.X = await may(K.dir, G); X.A.nick.w1.sauGuiMs = 50; assert.match(X.A.hang.dong(a).err, /không rõ tin đã đi chưa/); assert.equal(X.A.hang.dong(b).err, 'App khởi động lại trước khi gửi'); await X.ok('w1');
  await CHO(300); assert.equal(X.A.hang.dong(a).st, 'loi', 'PC chưa báo xong thì vẫn để đó'); G.xongDan(); X.A.hang.daSoat.clear(); await doi(() => X.A.hang.dong(a).st === 'xong'); assert.equal(X.A.hang.dong(a).err, null); assert.equal(X.A.hang.tep(id), null, 'tệp chờ gửi được dọn');
  await CHO(200); assert.equal(X.A.hang.dong(b).st, 'loi', 'tin chưa đi thì để người dùng quyết'); assert.equal(G.daGui.length, n, 'không gửi thêm gì'); assert.equal((await X.conv(D)).tin.filter(x => x.self && x.kind === 'sticker').length, 1);
  G.giuDan = false; X.A.kho.q("UPDATE gui SET st='loi',err='x',at=0 WHERE id=?").run(a); // bấm Gửi lại một tin thật ra đã tới: hỏi theo khoá cũ, không gửi lần hai
  X.A.hang.tep = (f => x => f.call(X.A.hang, x) || (x === id ? { id, name: 'nhan-dan.png', path: 'không-còn', size: PNG.length } : null))(X.A.hang.tep); assert.equal((await X.goi('gui/lai', { id: a })).st, 200); await doi(() => X.A.hang.dong(a).st === 'xong'); assert.equal(G.daGui.length, n);
});

bai('tin không rõ mà PC cũng không biết: vẫn báo lỗi, tra vài lần rồi thôi', async ({ X, kho }) => {
  const them = x => Number(kho.q("INSERT INTO gui(conv,text,at,st,err,x) VALUES(?,?,?,'loi','Không rõ tin đã đi chưa.',?)").run(D, 'một câu', Date.now(), JSON.stringify(x)).lastInsertRowid), a = them({ txn: '12345' }), b = them({}); let n = 0; const w = X.A.nick.w1, cu = w.daDi.bind(w); w.daDi = o => { n++; return cu(o); };
  await doi(() => n === 1); await CHO(300); assert.equal(n, 1, 'mỗi phút một lần'); assert.equal(X.A.hang.dong(a).st, 'loi'); assert.equal(X.A.hang.dong(b).st, 'loi'); for (let i = 0; i < 8; i++) { const s = X.A.hang.daSoat.get(a); s.luc = 0; await X.A.hang.soat(); await CHO(80); } assert.equal(n, 5);
});

bai('trả lời kèm trích dẫn dài hai phần, app khởi động lại giữa chừng: không được báo đã gửi khi còn thiếu phần sau', async K => {
  let { X, G } = K; const goc = await X.tin(D, x => x.text === 'Tin trước lúc nối'), w = X.A.nick.w1, cu = w.q.bind(w), b0 = G.bao.bind(G); let dung = false, s = ''; for (let i = 0; Buffer.byteLength(s) < 15_450; i++) s += `Dòng số ${i}, đủ cả khối lượng và đơn giá.\n`; s += 'PHẦN KẾT ở đây.';
  w.sauGuiMs = 150; G.bao = (tk, loai, d) => { if (loai === 'send.updated' && d.state === 'accepted') dung = true; return b0(tk, loai, d); }; w.q = (...a) => (dung ? new Promise(() => {}) : cu(...a)); const n = (G.daGui || []).length, id = (await X.goi('gui', { id: D, text: s, trich: goc.r })).j.id; await doi(() => dung); await CHO(20); assert.equal(G.daGui.length, n + 1, 'mới đi phần đầu');
  await Promise.race([X.A.tat(), CHO(3000)]); G.bao = b0; X = K.X = await may(K.dir, G); await X.ok('w1'); await CHO(400); assert.equal(X.A.hang.dong(id).st, 'loi', 'phần sau chưa đi thì phải còn báo để bấm gửi lại');
  assert.equal((await X.goi('gui/lai', { id })).st, 200); await doi(() => X.A.hang.dong(id).st === 'xong'); const L = G.daGui.slice(n).map(x => x.text); assert.equal(L.length, 2); assert.match(L[0], /^「.*Tin trước lúc nối」\n/); assert.equal(L.join('\n').replace(/^「.*」\n[- ]+\n/, ''), s, 'đủ chữ, không lặp phần đầu');
});
