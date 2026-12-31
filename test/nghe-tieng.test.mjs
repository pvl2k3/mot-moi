// Máy chép tin thoại thành chữ: chia câu, bỏ chữ đoán bừa, đổi sang máy dự phòng, và nghe lại một lần những tin máy cũ bỏ sót.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { setTimeout as ngu } from 'node:timers/promises';
import { choCat, HZ, NgheTieng, rutLang, TEP_NGHE, thanhCau } from '../lib/nghe-tieng.mjs';
import { May } from '../lib/may.mjs';
import { Soi } from '../lib/soi.mjs';
import { Kho } from '../lib/kho.mjs';
import { So } from '../lib/so.mjs';

const tam = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmnt-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const wav = (f, giay, to = 8000) => { const n = Math.round(giay * HZ), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(to * Math.sin(i / 6)), 44 + i * 2); fs.writeFileSync(f, b); return f; };

test('chia câu theo dấu chấm và chỗ nghỉ, đợt nói nào máy không chắc thì bỏ', () => {
  const T = [' Em', ' chào', ' anh', '.', ' Mai', ' em', ' qua'], G = [.2, .4, .6, .7, 1, 1.2, 1.4], L = T.map(() => -.2);
  assert.deepEqual(thanhCau(T, G, L, 10), [{ a: 10200, b: 11000, s: 'Em chào anh.' }, { a: 11000, b: 11700, s: 'Mai em qua' }]);
  assert.deepEqual(thanhCau([' Điều', ' kiện', '.'], [0, .3, .4], [-2.6, -1.2, -1]), [], 'tiếng ồn mà máy đoán bừa'); assert.deepEqual(thanhCau(['.'], [0], [-.1]), []); assert.deepEqual(thanhCau([], [], []), []);
  assert.deepEqual(thanhCau([...T, ' Ừ', ' ừ'], [...G, 5, 5.2], [...L, -1.6, -1.4]).map(c => c.s), ['Em chào anh.', 'Mai em qua'], 'có lời rồi tới tiếng ồn thì chỉ bỏ khúc ồn');
  assert.deepEqual(thanhCau([' Dạ', ' vâng'], [0, 2], [-.3, -.3]).map(c => c.s), ['Dạ', 'vâng']);
});
test('chữ đầu câu nói sau một quãng ồn hay lặng: máy ghi vào giây 0 và không chắc, vẫn phải giữ và đứng cùng câu sau', () => {
  const sau = [[' liệu', 3.2], [' cho', 3.4], [' thấy', 3.6]], thu = (dau, l, n = sau) => { const T = [...dau, ...n]; return thanhCau(T.map(x => x[0]), T.map(x => x[1]), T.map((_, i) => i < dau.length ? l : -.1)); };
  assert.deepEqual(thu([[' Dữ', 0]], -1.9), [{ a: 3000, b: 3900, s: 'Dữ liệu cho thấy' }]); assert.deepEqual(thu([[' Tuy', 0], [' nhiên', .2], [',', .3]], -1.5).map(c => [c.a, c.s]), [[2600, 'Tuy nhiên, liệu cho thấy']]); assert.deepEqual(thu([[' Và', 0]], -.2).map(c => [c.a, c.s]), [[3000, 'Và liệu cho thấy']], 'chắc mà ở đúng giây 0 thì cũng dời');
  assert.deepEqual(thu([[' Điều', 1], [' kiện', 1.2], ['.', 1.4]], -2.5).map(c => c.s), ['liệu cho thấy'], 'trọn câu mà không chắc là đoán bừa'); assert.deepEqual(thu([[' mơ', 1]], -2.6, [[' hồ', 3]]).map(c => c.s), ['hồ'], 'đợt sau chỉ một chữ thì chưa đủ tin'); assert.deepEqual(thu([[' một', 0], [' câu', .2], [' dài', .4], [' đoán', .6], [' bừa', .8]], -2).map(c => c.s), ['liệu cho thấy']);
  assert.deepEqual(thu([[' Alo', .6]], -.2).map(c => [c.a, c.s]), [[600, 'Alo'], [3200, 'liệu cho thấy']], 'chữ chắc và đúng giờ thì để riêng');
});
test('quãng lặng hẳn được rút ngắn trước khi nghe, giờ của lời nói vẫn đúng; tiếng nhỏ thì không bị cắt', () => {
  const am = (...l) => { const a = new Float32Array(l.reduce((s, [x]) => s + x * HZ, 0)); let p = 0; for (const [x, to] of l) { for (let i = 0; i < x * HZ; i++) a[p + i] = to * Math.sin(i / 5); p += x * HZ; } return a; }, dai = r => Math.round(r.b.length / HZ * 100) / 100, gan = (x, y) => assert.ok(Math.abs(x - y) < .11, `${x} ~ ${y}`);
  const r = rutLang(am([5, 0], [2, .1], [9, 0], [2, .1], [4, 0])); assert.ok(dai(r) < 6.2, String(dai(r))); gan(r.that(.4), 5); gan(r.that(2.3), 6.9); gan(r.that(3.2), 16.1); const im = rutLang(am([20, 0])); assert.equal(im.b.length, 0);
  const a = am([1, .1], [.7, 0], [1, .1]), k = rutLang(a); assert.equal(k.b, a, 'nghỉ ngắn thì giữ nguyên'); assert.equal(k.that(2), 2); const nho = am([1, .3], [5, .0005], [1, .3]); assert.equal(rutLang(nho).b, nho); assert.equal(rutLang(new Float32Array(100)).b.length, 100);
});
test('tin dài thì cắt ở chỗ im, không cắt ngang lời đang nói', () => {
  const a = new Float32Array(24 * HZ).fill(.3); for (let i = 18 * HZ; i < 18.5 * HZ; i++) a[i] = 0; for (let i = 3 * HZ; i < 4 * HZ; i++) a[i] = 0;
  const c = choCat(a) / HZ; assert.ok(c > 18 && c < 18.6, String(c)); const k = choCat(new Float32Array(24 * HZ).fill(.3)) / HZ; assert.ok(k > 14 && k <= 24, 'nói liền không nghỉ vẫn tiến được');
});

/** Tiến trình nghe giả: tra(tu, lần) trả chữ, hoặc { s, toi } là còn khúc sau, hoặc { s, ram }; ném lỗi thì báo lỗi, 'chet' thì sập, 'treo' thì im luôn */
const thoGia = (tra, dem) => () => { dem.mo++; const p = new EventEmitter(); p.kill = () => { if (!p.het) { p.het = true; dem.tat++; setImmediate(() => p.emit('exit', null)); } }; p.send = ({ id, tu }, cb) => { if (p.het) return cb(new Error('đường đã đóng')); dem.nghe++; setTimeout(() => { if (p.het) return; let k; try { k = tra(tu, dem.nghe); } catch (e) { return p.emit('message', { id, loi: e.message, tep: e.tep, ram: 1 }); } if (k === 'chet') return p.kill(); if (k === 'treo') return; const { s, toi = 0, ram = 1 } = typeof k === 'string' ? { s: k } : k; p.emit('message', { id, kq: { cau: [{ a: tu, b: tu + 900, s }], toi: toi || 1e9, het: !toi }, ram }); }, 5); }; dem.p = p; return p; };
const dungMay = (t, tra, o = {}) => { const d = tam(t), dem = { mo: 0, tat: 0, nghe: 0 }; fs.mkdirSync(path.join(d, 'mau', 'nghe'), { recursive: true }); if (o.mau !== false) for (const f of TEP_NGHE) fs.writeFileSync(path.join(d, 'mau', 'nghe', f), 'x'); const w = path.join(d, 'whisper');
  if (o.whisper) { fs.mkdirSync(path.join(w, 'bin'), { recursive: true }); fs.writeFileSync(path.join(w, 'ggml-small.bin'), 'x'); fs.writeFileSync(path.join(w, 'ggml-silero-v5.1.2.bin'), 'x'); fs.writeFileSync(path.join(w, 'bin', 'whisper-cli'), `#!/bin/bash\necho "$*" >> "${d}/lenh.txt"\nof=""; vad=0; while [ $# -gt 0 ]; do [ "$1" = -of ] && of=$2; [ "$1" = --vad ] && vad=1; shift; done\n${o.whisper}\n`, { mode: 0o755 }); }
  const log = [], may = new May({ mau: path.join(d, 'mau'), whisper: o.whisper ? w : '', log: s => log.push(s), nghi: o.nghi ?? 5000, moNghe: thoGia(tra, dem), ...(o.ffmpeg && { ffmpeg: o.ffmpeg }) }); t.after(() => may.dong()); return { d, dem, may, log, lenh: () => { try { return fs.readFileSync(path.join(d, 'lenh.txt'), 'utf8').trim().split('\n'); } catch { return []; } }, f: wav(path.join(d, 'a.wav'), o.giay ?? 1, o.to) }; };
const cho = async f => { for (let i = 0; !f(); i++) { assert.ok(i < 400, 'đợi quá lâu'); await ngu(5); } };

test('nghe bằng máy tiếng Việt: mở một lần cho nhiều tin, để yên thì tự tắt, không để lại tệp tạm', async t => {
  const { d, dem, may, f } = dungMay(t, () => 'Em chào anh.', { nghi: 400 }), T = path.join(d, 'tam'), ct = {}; assert.equal(may.coTieng, true); assert.equal(may.coNghe, true); assert.equal(may.coWhisper, false);
  assert.deepEqual(await Promise.all([may.nghe(f, T, true, ct), may.nghe(f, T, false)]), ['Em chào anh.', 'Em chào anh.']); assert.equal(ct.moi, true); assert.deepEqual(await may.cau(f, T), [{ a: 0, b: 900, s: 'Em chào anh.' }]); assert.equal(dem.mo, 1); assert.deepEqual(fs.readdirSync(T), []); await cho(() => dem.tat === 1); assert.equal(may.thoN, null);
  assert.equal(await may.nghe(f, T), 'Em chào anh.'); assert.equal(dem.mo, 2);
});
test('máy nghe chết lúc rảnh hay giữa chừng thì mở cái mới nghe tiếp, người dùng không thấy gì', async t => {
  const { d, dem, may, f, log } = dungMay(t, (_, n) => { if (n === 2) return 'chet'; if (n === 4) throw new Error('hỏng'); return 'tốt'; }, { whisper: 'echo " chữ của Whisper" > "$of.txt"' });
  assert.equal(await may.nghe(f, d), 'tốt'); dem.p.kill(); await ngu(20); assert.equal(may.thoN, null); assert.equal(await may.nghe(f, d), 'tốt'); assert.equal(await may.nghe(f, d), 'tốt'); assert.deepEqual(log, []); assert.equal(may.coNghe, true); assert.equal(dem.nghe, 5);
});
test('máy nghe hỏng hẳn thì dùng Whisper và cho nó nghỉ, hết giờ nghỉ mới thử lại; chạy được là thôi nghỉ', async t => {
  let hong = true; const { d, dem, may, f, log } = dungMay(t, () => { if (hong) throw new Error('hỏng'); return 'tốt'; }, { whisper: 'echo " chữ của Whisper" > "$of.txt"' }), ct = {};
  assert.equal(await may.nghe(f, d, true, ct), 'chữ của Whisper'); assert.equal(ct.hongMoi, true); assert.ok(!ct.moi); assert.equal(dem.nghe, 2); assert.equal(log.length, 1); assert.equal(may.coNghe, false); assert.equal(may.coTieng, true); assert.equal(may.nghiTieng, false); const nghi1 = may.nghiToi - Date.now(); assert.ok(nghi1 > 5e5 && nghi1 <= 6e5);
  const ct2 = {}; assert.equal(await may.nghe(f, d, true, ct2), 'chữ của Whisper'); assert.equal(dem.nghe, 2, 'đang nghỉ thì không thử'); assert.ok(!ct2.hongMoi && !ct2.moi); may.nghiToi = 0; await may.nghe(f, d); assert.ok(may.nghiToi - Date.now() > 11e5, 'hỏng tiếp thì nghỉ lâu gấp đôi');
  hong = false; may.nghiToi = 0; assert.equal(await may.nghe(f, d), 'tốt'); assert.equal(may.lanHong, 0); assert.equal(may.coNghe, true);
});
test('máy nghe hỏng mà không có Whisper thì báo lỗi, việc nền đợi, người bấm vẫn được thử lại ngay', async t => {
  const { d, may, f } = dungMay(t, (_, n) => { if (n < 3) throw new Error('hỏng'); return 'tốt'; }); await assert.rejects(may.nghe(f, d), /hỏng/); assert.equal(may.nghiTieng, true); assert.equal(may.coTieng, true); assert.equal(await may.nghe(f, d), 'tốt'); assert.equal(may.nghiTieng, false);
});
test('máy nghe treo thì không đợi mãi, không thử lại lần nữa', async t => {
  const { d, dem, may, f } = dungMay(t, () => 'treo', { whisper: 'echo " chữ của Whisper" > "$of.txt"' }); may.hanKhuc = -44_900; assert.equal(await may.nghe(f, d), 'chữ của Whisper'); assert.equal(dem.nghe, 1); assert.equal(may.thoN, null);
});
test('tệp tiếng hỏng: báo lỗi ngay, không bắt Whisper nghe, không tính là máy nghe hỏng', async t => {
  const { d, dem, may, lenh } = dungMay(t, () => 'tốt', { whisper: 'echo " chữ của Whisper" > "$of.txt"' }), x = path.join(d, 'x.aac'); fs.writeFileSync(x, '<html>404</html>'); await assert.rejects(may.nghe(x, d), e => e.hong === true && !e.st); assert.deepEqual(lenh(), []); assert.equal(dem.mo, 0); assert.equal(may.coNghe, true);
  await assert.rejects(may.nghe(path.join(d, 'khong-co.aac'), d), e => e.tam === true && !e.hong);
});
test('máy chủ không có ffmpeg thì coi như chưa có máy nghe', t => { const { may } = dungMay(t, () => 'tốt', { ffmpeg: 'mm-khong-co-lenh-nay' }); assert.equal(may.coMau, true); assert.equal(may.coTieng, false); });
test('bản dài nghe từng khúc: người bấm được chen vào giữa hai khúc, phần đã nghe không mất; giữ nhiều RAM quá thì mở máy mới', async t => {
  let giua; const { d, dem, may, f } = dungMay(t, (tu, n) => { if (giua) return 'tin đang đợi'; return n < 4 ? { s: `khúc ${n}`, toi: n * 1000, ram: n === 1 ? 700 * 1048576 : 1 } : 'hết'; }), a = may.cau(f, d), thu = []; a.then(() => thu.push('dài')); await cho(() => dem.nghe === 2); assert.equal(dem.mo, 2, 'khúc trước giữ 700 MB'); assert.equal(dem.tat, 1);
  const b = may.nghe(f, d).then(x => { thu.push('bấm'); giua = false; return x; }); await cho(() => dem.nghe === 3 || (giua = may.choT.length === 0 && dem.nghe === 2)); assert.equal(await b, 'tin đang đợi'); assert.deepEqual((await a).map(c => c.s), ['khúc 1', 'khúc 2', 'hết']); await ngu(5); assert.deepEqual(thu, ['bấm', 'dài']); assert.equal(may.dangT, null);
});
test('máy mới chết ngay khúc đầu của việc nền, phải nhờ Whisper: ai đang đợi thì được nghe trước', async t => {
  const { d, dem, may, f, lenh } = dungMay(t, () => 'chet', { whisper: 'echo "Whisper $(wc -l < "$(dirname "$0")/../../lenh.txt")" > "$of.txt"' }), thu = [], nen = may.nghe(f, d, false).then(x => thu.push(['nền', x])); await cho(() => dem.nghe === 1); const bam = may.nghe(f, d).then(x => thu.push(['bấm', x])); await Promise.all([nen, bam]);
  assert.deepEqual(thu, [['bấm', 'Whisper 1'], ['nền', 'Whisper 2']]); assert.equal(lenh().length, 2);
});
/** Giả số RAM còn trống, tính bằng MB */
const ramGia = (t, mb) => { const goc = fs.readFileSync, o = { mb }; t.mock.method(fs, 'readFileSync', (f, ...a) => f === '/proc/meminfo' ? `MemAvailable: ${o.mb * 1024} kB` : goc(f, ...a)); return o; };
test('đang nghe dở bản dài mà máy chủ chật RAM: đợi có chỗ rồi nghe tiếp, không bỏ phần đã nghe; mới bắt đầu thì báo bận ngay', { skip: process.platform !== 'linux' }, async t => {
  const R = ramGia(t, 2000), { d, dem, may, f } = dungMay(t, (_, n) => { if (n === 1) R.mb = 300; return n === 1 ? { s: 'đầu', toi: 5000, ram: 700 * 1048576 } : 'cuối'; }); may.nhipRam = 20; const a = may.nghe(f, d); await cho(() => dem.tat === 1); await ngu(60); assert.equal(dem.mo, 1); R.mb = 900; assert.equal(await a, 'đầu cuối'); assert.equal(dem.mo, 2);
  may.dongNghe(); R.mb = 300; await assert.rejects(may.nghe(f, d), e => e.st === 503); assert.equal(may.coNghe, true);
});
test('tệp tạm biến mất giữa chừng thì không phải máy nghe hỏng: không thử lại, không cho máy nghỉ', async t => {
  const { d, dem, may, f, log } = dungMay(t, () => { throw Object.assign(new Error('ENOENT'), { tep: true }); }, { whisper: 'echo x > "$of.txt"' }); await assert.rejects(may.nghe(f, d), e => e.tam === true); assert.equal(dem.nghe, 1); assert.equal(may.coNghe, true); assert.deepEqual(log, []); assert.equal(dem.tat, 0);
});
test('ffmpeg bị tắt ngang hay không có quyền đọc thì để lần sau, chỉ tệp hỏng thật mới thôi', { skip: process.platform === 'win32' }, async t => {
  const { d, may, f } = dungMay(t, () => 'tốt'), gia = s => { const p = path.join(d, 'ff'); fs.writeFileSync(p, `#!/bin/bash\n${s}\n`, { mode: 0o755 }); may.ffmpeg = p; may.ffOk = true; return may.nghe(f, d).catch(e => (e.tam ? 'tạm' : e.hong ? 'hỏng' : 'khác')); };
  assert.equal(await gia('kill -TERM $$'), 'tạm'); assert.equal(await gia('exit 255'), 'tạm'); assert.equal(await gia('echo "a.aac: Permission denied" >&2; exit 243'), 'tạm'); assert.equal(await gia('echo "x: Input/output error" >&2; exit 1'), 'tạm'); assert.equal(await gia('echo "Invalid data found when processing input" >&2; exit 183'), 'hỏng'); assert.equal(await gia('echo "Output file does not contain any stream" >&2; exit 1'), 'hỏng');
});
test('hai ảnh tới gần như cùng lúc khi phải tắt máy nghe lấy chỗ: cả hai đều đọc được; tắt app thì ảnh đang đọc cũng được báo', { skip: process.platform !== 'linux' }, async t => {
  const R = ramGia(t, 2000), { d, dem, may, f } = dungMay(t, () => 'tốt'); let im = false; may.moTho = () => { const p = new EventEmitter(); p.kill = () => setImmediate(() => p.emit('exit', 0)); p.send = ({ id, f: x }) => { if (!im) setTimeout(() => p.emit('message', { id, kq: `chữ ${x}`, ram: 1 }), 5); }; return p; };
  await may.nghe(f, d); await ngu(5); R.mb = 450; dem.p.once('exit', () => { R.mb = 900; }); assert.deepEqual(await Promise.all([may.doc('a', true), may.doc('b', true)]), ['chữ a', 'chữ b']); im = true; const c = may.doc('c', true); await ngu(5); may.dong(); await assert.rejects(c, e => e.st === 503);
});
test('tắt app giữa chừng: báo đang tắt chứ không báo tin hỏng, không để tiến trình sót lại', async t => {
  const { d, dem, may, f } = dungMay(t, () => 'treo'), a = may.nghe(f, d, false), b = may.nghe(f, d, false); a.catch(() => {}); b.catch(() => {}); await cho(() => dem.nghe === 1); may.dong(); for (const p of [a, b]) await assert.rejects(p, e => e.st === 503); assert.equal(dem.tat, 1); assert.equal(dem.mo, 1);
});
test('chỉ có Whisper: bộ lọc tiếng bỏ cả tin mà tiếng vẫn to thì nghe lại không qua bộ lọc', async t => {
  const W = 'if [ $vad = 1 ]; then : > "$of.txt"; else echo " trong sáng mai" > "$of.txt"; fi', to = dungMay(t, null, { mau: false, whisper: W }); assert.equal(to.may.coNghe, false); assert.equal(to.may.coTieng, true);
  assert.equal(await to.may.nghe(to.f, to.d), 'trong sáng mai'); assert.equal(to.lenh().length, 2); assert.deepEqual(to.lenh().map(l => [/ --vad /.test(l), / -ac /.test(l)]), [[true, true], [false, false]], 'lượt đầu cắt ngắn khung cho nhanh, lượt nghe lại thì đủ khung');
  const im = dungMay(t, null, { mau: false, whisper: W, to: 100 }); assert.equal(await im.may.nghe(im.f, im.d), ''); assert.equal(im.lenh().length, 1);
  await assert.rejects(to.may.nghe(to.f, to.d, true, { chamToi: .5 }), e => e.st === 400); assert.equal(to.lenh().length, 2, 'tin quá dài thì không bắt Whisper nghe');
  const bia = dungMay(t, null, { mau: false, whisper: 'if [ $vad = 1 ]; then : > "$of.txt"; else echo "Hãy đăng ký kênh để ủng hộ" > "$of.txt"; fi' }); assert.equal(await bia.may.nghe(bia.f, bia.d), '');
});

const NG = 864e5, DA = '{"n":1}', THOI = '{"n":1,"h":1}', kho1 = t => { const kho = new Kho(tam(t)); t.after(() => kho.close()); kho.q("INSERT INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); const conv = kho.setConv({ acc: 'z1', zid: '70001', type: 0, name: 'An' }); let n = 0, luc = Date.now();
  return { kho, conv, tin: ({ st, chu, ts = luc -= 1000, dur = 7000, kq = st === 'ok' ? '""' : null }) => { const r = kho.add({ id: `z1:${++n}`, conv, ts, uid: '70001', who: 'An', self: 0, kind: 'voice', text: '', x: { dur } }); kho.q("INSERT INTO tep(r,i,path,st,ts) VALUES(?,0,'a','ok',1)").run(r); if (st) kho.q('INSERT INTO ocr(r,i,st,kq,ts) VALUES(?,0,?,?,1)').run(r, st, kq); if (chu) kho.addChu(r, chu); return r; }, chu: r => kho.q('SELECT text FROM chu WHERE r=?').get(r)?.text, st: r => kho.q('SELECT st FROM ocr WHERE r=?').get(r)?.st, kq: r => kho.q('SELECT kq FROM ocr WHERE r=?').get(r)?.kq }; };
/** nghe(r, ct) trả chữ. may.coNghe đổi được giữa chừng. */
const dungSoi = (kho, nghe, coNghe = true, lay = async r => ({ path: String(r) })) => { const may = { coAnh: false, coTieng: true, coNghe, coWhisper: true, nghe: async (f, _, __, ct) => { if (may.coNghe) ct.moi = true; return nghe(Number(f), ct); } }; return new Soi({ kho, log() {}, tai: () => 0, tep: { lay }, may }); };
test('tin từng bị báo không có lời: có máy mới thì bấm là nghe lại, vẫn không có lời thì thôi', async t => {
  const { kho, tin, st, kq } = kho1(t), a = tin({ st: 'khong' }), b = tin({ st: 'khong' }); let lan = 0; const cu = dungSoi(kho, () => { lan++; return ''; }, false); assert.equal(await cu.tieng(a), ''); assert.equal(await cu.tieng(a), ''); assert.equal(lan, 1, 'bản cũ báo sai vì bộ lọc nên Whisper cũng được nghe lại một lần'); assert.notEqual(kq(a), DA);
  const s = dungSoi(kho, r => { lan++; return r === a ? 'Trong sáng mai giao hàng.' : ''; }); assert.equal(await s.tieng(a), 'Trong sáng mai giao hàng.'); assert.equal(st(a), 'ok'); assert.equal(await s.tieng(b), ''); assert.equal(await s.tieng(b), ''); assert.equal(lan, 3); assert.equal(st(b), 'khong');
});
test('việc nền: tin mới trước, rồi nghe lại một lần các tin của máy cũ; nghe không ra thì giữ chữ cũ', async t => {
  const { kho, tin, chu, st } = kho1(t), nay = Date.now(), moi = tin({}), sot = tin({ st: 'khong', ts: nay - 2 * NG }), lap = tin({ st: 'ok', chu: 'Hết chuyện. Hết chuyện.', ts: nay - 3 * NG }), giu = tin({ st: 'ok', chu: 'chữ cũ', ts: nay - 4 * NG }), dai = tin({ st: 'dai', dur: 139_000, ts: nay - 5 * NG }), xua = tin({ st: 'khong', ts: nay - 60 * NG }), tay = tin({ chu: 'chữ của bot', ts: nay - 6 * NG }), tay2 = tin({ st: 'dai', chu: 'bot chép tin dài', ts: nay - 7 * NG }), N = [];
  const s = dungSoi(kho, r => { N.push(r); return { [moi]: 'mới', [sot]: 'từng sót', [lap]: 'Hết chuyện.', [dai]: 'tin dài' }[r] || ''; }); assert.equal(await s.nen(), 1); assert.deepEqual(N, [moi]); assert.equal(await s.nen(), 4); assert.deepEqual(N, [moi, sot, lap, giu, dai]);
  assert.equal(chu(sot), 'từng sót'); assert.equal(chu(lap), 'Hết chuyện.'); assert.equal(chu(giu), 'chữ cũ'); assert.equal(st(giu), 'ok'); assert.equal(chu(dai), 'tin dài'); assert.equal(chu(tay), 'chữ của bot'); assert.equal(chu(tay2), 'bot chép tin dài'); assert.equal(st(xua), 'khong'); assert.equal(await s.nen(), 0); assert.equal(await dungSoi(kho, () => assert.fail('nghe thừa')).nen(), 0, 'mở lại app cũng không nghe lại lần nữa');
  assert.equal(kho.q("SELECT count(*) n FROM tim WHERE tim MATCH 'tung AND sot'").get().n, 1); assert.equal(kho.q("SELECT count(*) n FROM tim WHERE tim MATCH 'chuyen'").get().n, 1);
});
test('chưa có máy mới thì việc nền y như trước: chỉ tin chưa nghe, bỏ tin trên một phút; có máy mới rồi thì nghe bù', async t => {
  const { kho, tin, st, chu } = kho1(t), a = tin({}), b = tin({ dur: 90_000 }), c = tin({ st: 'khong' }), N = []; const s = dungSoi(kho, r => { N.push(r); return `chữ ${N.length}`; }, false); await s.nen(); await s.nen(); assert.deepEqual(N, [a]); assert.equal(st(b), 'dai'); assert.equal(st(c), 'khong');
  s.may.coNghe = true; await s.nen(); assert.deepEqual(N, [a, a, b, c]); assert.equal(chu(a), 'chữ 2'); assert.equal(st(b), 'ok'); await s.nen(); assert.equal(N.length, 4); s.may.coNghe = false; const d = tin({}); await s.nen(); s.may.coNghe = true; await s.nen(); await s.nen(); assert.deepEqual(N.slice(4), [d, d], 'máy mới nghỉ một lúc, Whisper nghe thay, rồi máy mới nghe lại');
});
test('một tin không lấy được tệp thì để lại, các tin khác vẫn được nghe, không hỏi dồn', async t => {
  const { kho, tin, chu, st } = kho1(t), a = tin({ st: 'khong' }), b = tin({ st: 'khong' }), c = tin({}), d = tin({}); let hoi = 0, hong = true; const s = dungSoi(kho, r => `chữ ${r}`, true, async r => { if (hong && (r === a || r === c)) { hoi++; throw Object.assign(new Error('kho đang đứt'), r === a ? { st: 503 } : {}); } return { path: String(r) }; });
  for (let i = 0; i < 6; i++) await s.nen(); assert.equal(chu(d), `chữ ${d}`); assert.equal(chu(b), `chữ ${b}`); assert.equal(hoi, 2); assert.equal(st(a), 'khong'); assert.equal(st(c), undefined); hong = false; await assert.rejects(dungSoi(kho, () => 'x', true, async () => { throw Object.assign(new Error('đứt'), { st: 502 }); }).tieng(a), e => e.st === 502, 'người bấm thì thấy đúng lỗi');
  for (const x of s.hoan.values()) x.den = 0; await s.nen(); await s.nen(); assert.equal(chu(a), `chữ ${a}`); assert.equal(chu(c), `chữ ${c}`); assert.equal(s.hoan.size, 0);
});
test('tin làm máy mới hỏng: lần đầu để dành, lần hai thì thôi; tệp hỏng thì thôi ngay; máy chủ bận thì đợi', async t => {
  const { kho, tin, st, kq, chu } = kho1(t), doc = tin({ st: 'ok', chu: 'chữ Whisper' }), thuong = tin({ st: 'khong' }); let che = 0; const s = dungSoi(kho, (r, ct) => { if (r === doc) { che++; ct.moi = false; ct.hongMoi = true; s.may.coNghe = false; return 'Whisper nghe lại'; } return 'tốt'; });
  await s.nen(); assert.equal(chu(doc), 'Whisper nghe lại'); assert.notEqual(kq(doc), DA); assert.equal(st(thuong), 'khong', 'máy mới đang nghỉ thì không bắt Whisper nghe lại tin cũ'); await s.nen(); assert.equal(che, 1); s.may.coNghe = true; await s.nen(); assert.equal(kq(doc), THOI); s.may.coNghe = true; await s.nen(); assert.equal(che, 2); assert.equal(chu(thuong), 'tốt');
  const x = tin({}), y = tin({ st: 'ok', chu: 'giữ nguyên' }); let e = Object.assign(new Error('tệp hỏng'), { hong: true }), lan = 0; const z = dungSoi(kho, () => { lan++; throw e; }); await z.nen(); await z.nen(); await z.nen(); assert.equal(lan, 2); assert.equal(st(x), 'loi'); assert.equal(st(y), 'ok'); assert.equal(chu(y), 'giữ nguyên');
  const v = tin({}), w = tin({}); lan = 0; e = Object.assign(new Error('bận'), { st: 503 }); await z.nen(); assert.equal(lan, 1); assert.equal(st(v), undefined); e = Object.assign(new Error('hết chỗ'), { tam: true }); await z.nen(); await z.nen(); assert.equal(lan, 3, 'mỗi tin thử một lần rồi để đó'); assert.equal(st(w), undefined);
});

test('máy mới chết hai lần ở một tin mà Whisper cũng không nghe ra: việc nền thôi, người bấm vẫn được máy mới nghe', async t => {
  const { kho, tin, st, kq } = kho1(t), a = tin({}); let chet = true, lan = 0; const f = (r, ct) => { lan++; if (chet) { ct.moi = false; ct.hongMoi = true; return ''; } return 'nghe được rồi'; }, s = dungSoi(kho, f);
  await s.nen(); await s.nen(); await s.nen(); assert.equal(lan, 2); assert.equal(st(a), 'khong'); assert.equal(kq(a), THOI); const s2 = dungSoi(kho, f); assert.equal(await s2.tieng(a), ''); assert.equal(lan, 3); assert.equal(kq(a), THOI, 'mở lại app, bấm mà máy vẫn chết thì việc nền vẫn thôi'); assert.equal(await s2.nen(), 0); chet = false; assert.equal(await s2.tieng(a), 'nghe được rồi'); assert.equal(kq(a), DA);
});
test('tin không ghi độ dài mà thật ra rất dài: đánh dấu rồi đi tiếp, không chặn các tin sau', async t => {
  const { kho, tin, st, kq, chu } = kho1(t), a = tin({ dur: undefined }), b = tin({}); let lan = 0; const e = Object.assign(new Error('dài quá'), { st: 503, dai: true }), s = dungSoi(kho, r => { if (r === a) { lan++; if (!s.may.coNghe) throw e; return 'tin dài'; } return 'ngắn'; }, false);
  await s.nen(); assert.equal(chu(b), 'ngắn'); assert.equal(st(a), 'dai'); assert.equal(kq(a), null); await s.nen(); assert.equal(lan, 1); s.may.coNghe = true; await s.nen(); assert.equal(chu(a), 'tin dài');
  const may = dungMay(t, null, { mau: false, whisper: 'echo x > "$of.txt"', giay: 2 }); await assert.rejects(may.may.nghe(may.f, may.d, false, { chamToi: 1 }), x => x.dai === true && x.st === 400);
});
test('đang nghe mà tin bị xoá hẳn, tự huỷ hoặc bot vừa chép xong: không ghi lại chữ của tin đã xoá, không đè chữ của bot', async t => {
  const { kho, tin, chu, st } = kho1(t), a = tin({}), b = tin({ st: 'khong' }), c = tin({}), s = dungSoi(kho, async r => { if (r === c) kho.addChu(c, 'bot chép'); else { kho.q("UPDATE msg SET kind='undo',x='{}' WHERE r=?").run(r); kho.q('DELETE FROM ocr WHERE r=?').run(r); if (r === b) throw new Error('hỏng'); } return 'mật khẩu két'; });
  await assert.rejects(s.tieng(a), e => e.st === 404); await assert.rejects(s.tieng(b, false), e => e.st === 404); for (const r of [a, b]) { assert.equal(chu(r), undefined); assert.equal(st(r), undefined); } assert.equal(kho.q("SELECT count(*) n FROM tim WHERE tim MATCH 'mat AND khau'").get().n, 0);
  assert.equal(await s.tieng(c, false), 'bot chép'); assert.equal(chu(c), 'bot chép'); assert.equal(st(c), undefined); assert.equal(await s.nen(), 0);
});
test('máy mới đang nghỉ thì tin 10 phút vẫn không bị báo là quá dài', async t => {
  const { kho, tin } = kho1(t), a = tin({ dur: 6e5 }), b = tin({ dur: 19e5 }), s = dungSoi(kho, () => 'nghe được', false); await assert.rejects(s.tieng(a), /quá 5 phút/); s.may.coMau = true; assert.equal(await s.tieng(a), 'nghe được'); await assert.rejects(s.tieng(b), /quá 30 phút/);
});
test('dựng lại kho từ Telegram khi app đang chạy thì nghe lại các tin cũ vừa về; thiếu RAM cho máy đọc ảnh thì vẫn nghe tin thoại', async t => {
  const { kho, tin, chu } = kho1(t), s = dungSoi(kho, () => 'tốt'); await s.nen(); assert.equal(s.hetThoai, true); const a = tin({ st: 'khong' }); assert.equal(await s.nen(), 0); await kho.dungTim(); assert.equal(await s.nen(), 1); assert.equal(chu(a), 'tốt');
  const b = tin({}), p = kho.add({ id: 'z1:anh1', conv: 'z1:0:70001', ts: Date.now(), uid: '70001', who: 'An', self: 0, kind: 'photo', text: '' }); kho.q("INSERT INTO tep(r,i,path,mime,st,ts) VALUES(?,0,'a.jpg','image/jpeg','ok',1)").run(p); let doc = 0; Object.assign(s.may, { coAnh: true, doc: async () => { doc++; throw Object.assign(new Error('bận'), { st: 503 }); } }); s.tep.lay = async r => ({ path: String(r), mime: 'image/jpeg' }); await s.nen(); assert.equal(doc, 1); assert.equal(chu(b), 'tốt');
});
test('ảnh đang chờ cả loạt thì tin thoại vẫn được nghe trước, tin tới giữa chừng cũng không phải đợi hết loạt; chỉ có Whisper thì ảnh trước', async t => {
  const { kho, tin } = kho1(t), N = [], anh = n => { for (let i = 0; i < n; i++) { const r = kho.add({ id: `z1:p${++dem}`, conv: 'z1:0:70001', ts: Date.now(), uid: '70001', who: 'An', self: 0, kind: 'photo', text: '' }); kho.q("INSERT INTO tep(r,i,path,mime,st,ts) VALUES(?,0,'a.jpg','image/jpeg','ok',1)").run(r); } }; let dem = 0, sau = 0;
  const s = dungSoi(kho, () => { N.push('t'); return 'tốt'; }); Object.assign(s.may, { coAnh: true, doc: async () => { N.push('a'); if (sau && N.filter(x => x === 'a').length === sau) tin({}); return { w: 1, h: 1, dong: [] }; } }); s.tep.lay = async r => ({ path: String(r), mime: 'image/jpeg' });
  anh(12); tin({}); sau = 3; assert.equal(await s.nen(), 14); assert.equal(N.join(''), 'taaaaataaaaaaa'); sau = 0; N.length = 0; anh(2); tin({}); s.may.coNghe = false; assert.equal(await s.nen(), 3); assert.equal(N.join(''), 'aat');
  N.length = 0; anh(7); tin({}); s.may.coNghe = true; s.may.nghe = async () => { N.push('t'); throw Object.assign(new Error('bận'), { st: 503 }); }; assert.equal(await s.nen(), 7); assert.equal(N.join(''), 'taaaaataa', 'thiếu RAM cho máy nghe thì ảnh vẫn đọc tiếp'); s.tai = () => 2; N.length = 0; anh(1); assert.equal(await s.nen(), 0); assert.equal(N.length, 0);
});

test('tin thoại vừa tới thì nghe ngay, không đợi việc nền; đang tải lên thì đợi có tệp; tắt trong Cài đặt hay chỉ có Whisper thì thôi', async t => {
  const { kho, chu, st } = kho1(t), N = [], L = [], s = dungSoi(kho, r => { N.push(r); return r % 2 ? `chữ ${r}` : ''; }, true, async r => { L.push(r); return { path: String(r) }; }); s.nghiVua = 1; s.may.coMau = true; kho.on('tin', e => s.vua(e.r)); kho.on('sua', e => s.vua(e.r));
  const moi = (id, x = {}, kind = 'voice') => kho.add({ id: `z1:m${id}`, conv: 'z1:0:70001', ts: Date.now(), uid: '70001', who: 'An', self: id % 2, kind, text: '', x: { dur: 4000, ...x } }, true);
  const a = moi(1), b = moi(2), anh = moi(3, {}, 'photo'), wx = moi(4, { cho: 1 }), dai = moi(5, { dur: 19e5 }), lau = moi(6, { dur: 17e5 }); await cho(() => N.length === 3 && !s.soVua); assert.deepEqual(N, [a, b, lau]); assert.deepEqual(L, N); for (const r of [a, b, lau]) assert.equal(st(r), r % 2 ? 'ok' : 'khong'); assert.equal(chu([a, b].find(r => r % 2)), `chữ ${[a, b].find(r => r % 2)}`); for (const r of [anh, wx, dai]) assert.equal(st(r), undefined);
  kho.q("UPDATE msg SET x='{}' WHERE r=?").run(wx); kho.emit('sua', { conv: 'z1:0:70001', r: wx }); await cho(() => st(wx)); assert.equal(N.length, 4); kho.emit('sua', { conv: 'z1:0:70001', r: a }); kho.emit('sua', { conv: 'z1:0:70001', r: b }); await ngu(20); assert.equal(N.length, 4, 'nghe rồi thì có sửa gì cũng không nghe lại');
  kho.set('docthoai', false); assert.equal(s.vua(moi(7)), false); kho.set('docthoai', true); s.may.coNghe = false; assert.equal(s.vua(moi(8)), false); s.may.coNghe = true; s.dung = true; assert.equal(s.vua(moi(9)), false); await ngu(20); assert.equal(N.length, 4);
});
test('tin vừa tới mà chưa lấy được tệp: thử thêm hai lần rồi để việc nền; hai tin một lúc, một tin kẹt không chặn tin khác', async t => {
  const { kho, chu } = kho1(t), D = new Map(); let hong = 1, tha; const giu = new Promise(r => { tha = r; }), s = dungSoi(kho, r => `chữ ${r}`, true, async r => { D.set(r, (D.get(r) || 0) + 1); if (r === a && D.get(r) <= hong) throw Object.assign(new Error('mạng'), { st: 503 }); if (r === c) await giu; return { path: String(r) }; }); Object.assign(s, { nghiVua: 1, henVua: [5, 5] });
  const moi = id => kho.add({ id: `z1:m${id}`, conv: 'z1:0:70001', ts: Date.now(), uid: '70001', who: 'An', self: 0, kind: 'voice', text: '', x: { dur: 4000 } }, true), a = moi(1), c = moi(2), d = moi(3), e = moi(4); for (const r of [c, a, d, e]) assert.equal(s.vua(r), true); assert.equal(s.vua(c), false, 'đang xếp hàng rồi');
  await cho(() => chu(a) && chu(d) && chu(e)); assert.equal(D.get(a), 2); assert.equal(chu(c), undefined); assert.equal(s.vua(c), false); tha(); await cho(() => chu(c)); assert.equal(D.get(c), 1);
  hong = 99; kho.q('DELETE FROM chu WHERE r=?').run(a); kho.q('DELETE FROM ocr WHERE r=?').run(a); D.clear(); s.vua(a); await ngu(80); assert.equal(D.get(a), 3); assert.equal(chu(a), undefined); assert.equal(s.hangVua.size + s.dangVua.size + s.soVua, 0);
});
test('app tự hỏi thì tin đã biết là chịu không bị đưa vào máy nghe lại, người bấm vẫn được thử', async t => {
  const { kho, tin, chu } = kho1(t); let lan = 0; const s = dungSoi(kho, r => { lan++; return `chữ ${r}`; }), mat = tin({ st: 'mat' }), het = tin({}), chet = tin({ st: 'loi', kq: THOI }), hong = tin({ st: 'loi' }), im = tin({ st: 'khong', kq: DA }), dai = tin({ st: 'dai' }), cu = tin({ chu: 'có sẵn' }), moi = tin({}); kho.q("UPDATE tep SET st='het' WHERE r=?").run(het);
  for (const [r, st] of [[mat, 404], [het, 404], [chet, 500], [hong, 500], [999, 404]]) await assert.rejects(s.tu(r), e => e.st === st); s.hongMay.set(moi, 1); await assert.rejects(s.tu(moi), e => e.st === 503); s.hongMay.clear(); s.may.coNghe = false; await assert.rejects(s.tu(moi), e => e.st === 503); s.may.coNghe = true; assert.equal(await s.tu(im), ''); assert.equal(await s.tu(cu), 'có sẵn'); assert.equal(lan, 0);
  assert.equal(await s.tu(moi), `chữ ${moi}`); assert.equal(await s.tu(dai), `chữ ${dai}`, 'lúc trước bị coi là dài quá'); assert.equal(await s.tieng(chet), `chữ ${chet}`); assert.equal(lan, 3); assert.equal(chu(chet), `chữ ${chet}`); kho.q("UPDATE msg SET x='{\"cho\":1}' WHERE r=?").run(hong); await assert.rejects(s.tieng(hong), /chưa gửi xong/); await assert.rejects(s.tu(hong), e => e.st >= 500); assert.equal(lan, 3);
});
test('danh sách trò chuyện: tin cuối là tin thoại đã có chữ thì hiện luôn lời nói', t => {
  const { kho, conv, tin } = kho1(t), cuoi = () => kho.convs({ id: conv })[0].last, r = kho.add({ id: 'z1:cuoi', conv, ts: Date.now(), uid: '70001', who: 'An', self: 0, kind: 'voice', text: '', x: { dur: 4000 } }, true); assert.equal(cuoi(), '[Tin thoại]'); tin({ chu: 'tin cũ hơn' }); assert.equal(cuoi(), '[Tin thoại]'); kho.datChu(r, 'Mai anh\nqua kho nhé.'); assert.equal(cuoi(), '[Tin thoại] Mai anh qua kho nhé.');
  kho.add({ id: 'z1:sau', conv, ts: Date.now() + 5, uid: '70001', who: 'An', self: 0, kind: 'text', text: 'Dạ vâng', x: {} }, true); assert.equal(cuoi(), 'Dạ vâng');
});
test('danh sách và tin đánh dấu: tin thoại gửi từ app thì Zalo báo về giờ khác một chút, lời nói vẫn hiện', t => {
  const { kho, conv } = kho1(t), T0 = Date.now(), r = kho.add({ id: 'z1:tam', conv, ts: T0, uid: '0', who: 'Mình', self: 1, kind: 'voice', text: '', x: { dur: 4000 } }, true), cuoi = () => kho.convs({ id: conv })[0].last; kho.datChu(r, 'Mai anh\nghé.'); assert.equal(cuoi(), '[Tin thoại] Mai anh ghé.'); kho.thay(r, { id: 'z1:that', ts: T0 + 37, kind: 'voice', text: '', x: { dur: 4000 } }); assert.equal(cuoi(), '[Tin thoại] Mai anh ghé.');
  const so = new So({ kho, log() {} }), b = kho.add({ id: 'z1:b', conv, ts: T0 - 9, uid: '1', who: 'An', self: 0, kind: 'voice', text: '', x: { dur: 900 } }, true), c = kho.add({ id: 'z1:c', conv, ts: T0 - 8, uid: '1', who: 'An', self: 0, kind: 'photo', text: '', x: {} }, true); kho.datChu(c, 'chữ trong ảnh'); so.sao([r, b, c], true); const D = new Map(so.dsSao({ conv }).map(m => [m.r, m])); assert.equal(D.get(r).text, '[Tin thoại] Mai anh ghé.'); assert.equal(D.get(b).text, '[Tin thoại]'); assert.doesNotMatch(D.get(c).text, /chữ trong ảnh/); assert.equal('chu' in D.get(r), false);
});
test('tin cũ làm máy nghe chết thì ghi lại ngay, app khởi động lại cũng không đưa vào máy nghe nữa; tin mới thì để việc nền thử lại', async t => {
  const { kho, tin, chu, st } = kho1(t); let lan = 0; const nghe = (_, ct) => { lan++; ct.moi = false; ct.hongMoi = true; throw Object.assign(new Error('chết'), { st: 503 }); }, cu = tin({ ts: Date.now() - 60 * NG }), moi = tin({}), s = dungSoi(kho, nghe); await assert.rejects(s.tu(cu), e => e.st === 503); assert.deepEqual({ ...kho.q('SELECT st,kq FROM ocr WHERE r=?').get(cu) }, { st: 'loi', kq: THOI }); await assert.rejects(s.tu(moi), e => e.st === 503); assert.equal(st(moi), undefined); assert.equal(lan, 2);
  const thu = tin({}), im = tin({ ts: Date.now() - 60 * NG }); kho.q('UPDATE msg SET del=1 WHERE r=?').run(thu); await assert.rejects(s.tu(thu)); assert.equal(st(thu), 'loi', 'tin đã thu hồi cũng vậy'); const sw = dungSoi(kho, (_, ct) => { lan++; ct.moi = false; ct.hongMoi = true; return ''; }); assert.equal(await sw.tu(im), ''); assert.deepEqual({ ...kho.q('SELECT st,kq FROM ocr WHERE r=?').get(im) }, { st: 'khong', kq: THOI }, 'Whisper nghe thay mà không ra lời'); await assert.rejects(dungSoi(kho, () => { lan++; return 'x'; }).tu(im), e => e.st === 500); assert.equal(lan, 4); lan = 2;
  const s2 = dungSoi(kho, r => { lan++; return `chữ ${r}`; }); await assert.rejects(s2.tu(cu), e => e.st === 500); assert.equal(lan, 2); assert.equal(await s2.tieng(cu), `chữ ${cu}`, 'người bấm thì vẫn thử'); assert.equal(chu(cu), `chữ ${cu}`);
});
test('đang nghe theo yêu cầu thì việc nền không nghe thêm lượt nữa', async t => {
  const { kho, tin, chu } = kho1(t), N = []; let xong; const doi = new Promise(r => { xong = r; }), r = tin({ x: { dur: 17e5 } }), r2 = tin({}), s = dungSoi(kho, async a => { N.push(a); if (a === r) await doi; return `chữ ${a}`; }), p = s.tu(r); await cho(() => N.length === 1); await s.nen(); assert.deepEqual(N, [r, r2]); xong(); await p; assert.equal(chu(r), `chữ ${r}`); await s.nen(); assert.deepEqual(N, [r, r2]);
});
test('hai tin lấy mãi chưa về thì các tin sau vẫn được nghe ngay', async t => {
  const { kho, tin, chu } = kho1(t); let xong; const doi = new Promise(r => { xong = r; }), a = tin({}), b = tin({}), c = tin({}), s = dungSoi(kho, r => `chữ ${r}`, true, async r => { if (r !== c) await doi; return { path: String(r) }; }); s.nghiVua = 1; s.lauVua = 60; for (const r of [a, b, c]) assert.equal(s.vua(r), true); await cho(() => chu(c)); assert.equal(chu(a), undefined); assert.equal(s.vua(a), false, 'đang làm dở thì không xếp thêm'); xong(); await cho(() => chu(a) && chu(b)); await cho(() => !s.soVua && !s.hangVua.size && !s.dangVua.size);
});
test('app đang thôi tự tải thì tin mới cũng không tự tải; tệp có sẵn hay có người mở ra thì vẫn nghe', async t => {
  const { kho, tin, chu } = kho1(t), a = tin({}), b = tin({}), s = dungSoi(kho, r => `chữ ${r}`); s.nghiVua = 1; s.tep.thoiTu = c => c === 'z1:0:70001'; kho.q('DELETE FROM tep WHERE r=?').run(a); kho.q("UPDATE tep SET st='ok' WHERE r=?").run(b); assert.equal(s.vua(a), false); assert.equal(s.vua(b), true); await cho(() => chu(b)); assert.equal(await s.tu(a), `chữ ${a}`);
});
test('mỗi khúc đưa vào máy có thêm khoảng lặng ở đuôi, phần tiếng giữ nguyên', () => {
  let b; const n = new NgheTieng({ dir: '' }); n.may = { createStream: () => ({ acceptWaveform: x => { b = x; } }), decode() {}, getResult: () => ({}) }; n.khuc(new Float32Array(16000).fill(.5)); assert.equal(b.samples.length, 25600); assert.ok(b.samples.subarray(0, 16000).every(x => x === .5) && b.samples.subarray(16000).every(x => x === 0));
});

const MAU = process.env.MM_THU_MAU; // thư mục mô hình thật, có tệp nghe/encoder.int8.onnx
test('máy thật: chép đúng câu báo ghi âm của app, khoảng lặng thì để trống', { skip: MAU ? false : 'cần MM_THU_MAU' }, async t => {
  const d = tam(t), may = new May({ mau: MAU, log() {} }); t.after(() => may.dong()); assert.match(await may.nghe(path.join(import.meta.dirname, '../public/tieng/ghi-am.wav'), d), /ghi âm/i); assert.equal(await may.nghe(wav(path.join(d, 'im.wav'), 3, 0), d), ''); for (const g of [0, .001, .08, .19]) assert.equal(await may.nghe(wav(path.join(d, 'ngan.wav'), g), d), '', `${g} giây`); assert.equal(may.lanHong, 0); await assert.rejects(may.hoiNghe(path.join(d, 'khong-co.pcm'), 0), e => e.tam === true);
  const g = path.join(d, 'g.wav'); execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(import.meta.dirname, '../public/tieng/ghi-am.wav'), '-af', 'adelay=4000:all=1', '-ar', '16000', '-ac', '1', g]); const lui = await may.cau(g, d), thuong = await may.nghe(path.join(import.meta.dirname, '../public/tieng/ghi-am.wav'), d); assert.equal(lui.map(x => x.s).join(' '), thuong, 'im 4 giây rồi mới nói thì không mất chữ đầu'); assert.ok(lui[0].a >= 3500, String(lui[0].a)); const c = await may.cau(path.join(import.meta.dirname, '../public/tieng/ghi-am.wav'), d); assert.ok(c.length && c.every(x => x.b > x.a && x.s), JSON.stringify(c));
});
