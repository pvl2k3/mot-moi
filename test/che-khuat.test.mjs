// Không nút nào che nút nào: thanh nút lúc rê chuột vào tin, nút xuống cuối, câu báo nổi, soạn thư, cuộc gọi, thẻ nhắc, hộp thoại. Đo hình học trên app chạy thật bằng trình duyệt thật với dữ liệu giả, máy không có playwright thì bỏ qua.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z2:0:900', R = {}, NGAN = 'BG.xlsx', DAI = 'Hồ sơ thiết kế thi công hệ thống điện nhẹ khu nhà xưởng số 3 bản cập nhật lần 7 đã duyệt.pdf', LIEN = 'HoSoThietKe_ThiCong_HeThongDienNhe_NhaXuong03_Rev07_DaDuyet_ChinhThuc.dwg';
const CHU = 'Anh ơi, tủ điện tầng 3 bên em kiểm tra lại thấy thiếu hai aptomat 3 pha 100A, một khởi động từ và bộ đèn báo pha. Nhà cung cấp báo hàng có sẵn trong kho, giao trong ngày nếu mình chốt trước 15 giờ chiều nay.';
let so = 0; const tin = o => { const [acc, type, zid] = AN.split(':'); K.setConv({ acc, zid, type: Number(type), name: 'An Vật Tư' }); return K.add({ id: `z2:gia${++so}`, conv: AN, ts: Date.now() - 9e6 + so * 6e4, uid: zid, who: 'An Vật Tư', self: 0, kind: 'text', text: '', x: {}, ...o }, true); };
const anhGia = async (w, h) => { const { createCanvas } = await import('@napi-rs/canvas'), c = createCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#5b7fb5'; g.fillRect(0, 0, w, h); return c.toBuffer('image/png'); };
const tep = (r, ten, b = Buffer.from('ruột'), mime = '') => { const p = A.tep.duong(r, Date.now(), ten); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); A.tep.ghi(r, 0, { path: p, name: ten, mime, size: b.length, st: 'ok' }); return r; };
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-che-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 0 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0];
  K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run('z2', 'zalo', 'Zalo thử', 'gia'); A.nick.z2 = { tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }; K.set('gui', true); K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run('m1', 'mail', 'nam@congty.example', 'gia'); A.hop.m1 = { ...A.nick.z2, cfg: {} };
  const to = await anhGia(1600, 700), vuong = await anhGia(400, 400);
  for (const self of [0, 1]) { const p = self ? 'm_' : '', s = { self }, f = (k, ten, o = {}) => { R[p + k] = tep(tin({ ...s, kind: 'file', text: ten, x: { name: ten, size: 12_480_000 }, ...o }), ten); };
    R[`${p}chu`] = tin({ ...s, text: CHU }); f('ngan', NGAN); f('dai', DAI); f('lien', LIEN); f('kem', 'Bản vẽ.dwg', { text: 'Bản mới nhất, em đã cập nhật lại toàn bộ tuyến cáp trục đứng và vị trí tủ điện tầng 4 rồi nhé' });
    R[`${p}anh`] = tep(tin({ ...s, kind: 'photo', x: { w: 1600, h: 700 } }), 'photo.png', to, 'image/png'); const bo = `bo${self}`; R[`${p}bo`] = [0, 1, 2].map(() => tep(tin({ ...s, kind: 'photo', bo, x: { w: 400, h: 400, bo } }), 'photo.png', vuong, 'image/png'))[0]; R[`${p}link`] = tin({ ...s, text: `https://vidu.example/${'thu-muc-rat-dai/'.repeat(6)}tep.html` });
  }
  for (let i = 0; i < 12; i++) { const ten = i % 3 ? `Biên bản số ${i}.docx` : `${i} ${DAI}`; tep(tin({ self: i % 2, kind: 'file', text: ten, x: { name: ten, size: 5000 } }), ten); tin({ self: i % 2, text: CHU }); }
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

/** Cầu nối giả của app máy tính. co: mọi tệp đều đã có trên máy */
const CAU = co => { window.MotMoiPC = { tep: async L => Object.fromEntries(co ? L.map(x => [x.k, 1]) : []), moThuMuc: async () => true, nghe() {}, luuO: async () => true, mo: async () => 'mo', taiMo() {} }; };
const mo = async ({ dt = false, k = dt ? [390, 844] : [1360, 860], co = true, cot = false } = {}) => {
  const c = await br.newContext({ viewport: { width: k[0], height: k[1] }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', reducedMotion: 'reduce' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); if (co !== null && !dt) await c.addInitScript(CAU, co); await c.addInitScript(x => { localStorage['mm.cot'] = x ? '1' : '0'; }, cot);
  const p = await c.newPage(); p.loi = []; p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message)); await p.goto(`${U}/#${encodeURIComponent(`tin-${AN}`)}`);
  await doi(() => p.evaluate(async id => { const { S } = await import('/chung.js'); return S.conv === id && S.c?.id === id && !S.tai && !!document.querySelector('.ms>li'); }, AN)); await p.evaluate(() => document.fonts.ready); await ngu(250); return p;
};
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
/** Rê chuột vào tin r rồi đo: thanh nút nằm đâu, đè lên gì, tin có đổi cỡ không */
const re = async (p, r, lan = 3) => {
  const cho = () => p.evaluate(r => { const h = [...document.querySelectorAll('#cuon .t[data-r]')].find(e => e.dataset.r.split(' ').includes(String(r))).querySelector('.hang'); h.scrollIntoView({ block: 'center' }); const b = h.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }, r);
  let b = await cho(); await doi(async () => { const c = b; await ngu(60); b = await cho(); return c.join() === b.join(); }); // ảnh vừa tới, tin cũ vừa thêm thì đợi đứng yên
  await p.mouse.move(2, 2); await p.mouse.move(b[0] + 16, b[1] + b[3] / 2); await ngu(30);
  const doThu = () => p.evaluate(([r, b]) => {
    const h = [...document.querySelectorAll('#cuon .t[data-r]')].find(e => e.dataset.r.split(' ').includes(String(r))).querySelector('.hang'), t = h.querySelector('.tb'), c = document.querySelector('#cuon'), k = c.getBoundingClientRect(); if (!t) return { co: false }; const B = t.getBoundingClientRect(), de = [], q = h.getBoundingClientRect();
    const giao = x => Math.min(B.right, x.right) - Math.max(B.left, x.left) > 1 && Math.min(B.bottom, x.bottom) - Math.max(B.top, x.top) > 1;
    for (const x of c.querySelectorAll('button,a,img')) if (!t.contains(x) && !(t.closest('.fm') && x.matches('.fm1')) && x.checkVisibility() && giao(x.getBoundingClientRect())) de.push(x.dataset.a || x.tagName);
    const w = document.createTreeWalker(c, 4), g = document.createRange(); while (w.nextNode()) { const n = w.currentNode; if (!n.data.trim() || t.contains(n) || !n.parentElement.checkVisibility()) continue; g.selectNodeContents(n); if ([...g.getClientRects()].some(giao)) de.push(n.data.trim().slice(0, 20)); }
    const trung = x => { const a = x.getBoundingClientRect(); return [.1, .5, .9].every(f => x.contains(document.elementFromPoint(a.x + a.width * f, a.y + a.height / 2))); };
    return { co: true, trong: !!t.closest('.fm'), de, nut: [...t.querySelectorAll('button')].filter(x => x.checkVisibility()).map(x => x.dataset.a), bam: [...t.querySelectorAll('button'), ...h.querySelectorAll('.ntp button')].filter(x => x.checkVisibility()).every(trung), lot: B.left >= k.left && B.right <= k.left + c.clientWidth, nhay: Math.abs(q.width - b[2]) + Math.abs(q.height - b[3]) > 1, cat: [...h.querySelectorAll('.pics.n1 img')].some(x => x.getBoundingClientRect().right > x.parentElement.getBoundingClientRect().right + 1) };
  }, [r, b]);
  let o = await doThu(); for (let i = 0; i < 6 && !(o.co && o.bam); i++) { await ngu(150); o = await doThu(); } return o.co || !lan ? o : re(p, r, lan - 1); // trang vừa mở còn đang tự cuộn xuống tin cuối thì tin trôi khỏi con trỏ, rê lại. Nút xuống cuối đợi cuộn xong chừng một phần tám giây mới nhích khỏi hàng nút
};
const TIN = ['chu', 'ngan', 'dai', 'lien', 'kem', 'anh', 'bo', 'link'].flatMap(k => [k, `m_${k}`]);

test('rê chuột vào tin: tệp tên ngắn thì thanh nút nằm ngoài khung, tên dài thì vào trong, không bao giờ đè lên nút Mở thư mục, Tải về hay chữ', { skip }, async () => {
  const p = await mo({ cot: true });
  for (const k of TIN) { const o = await re(p, R[k]), { trong, nut, ...con } = o; assert.deepEqual(con, { co: true, de: [], bam: true, lot: true, nhay: false, cat: false }, k); assert.equal(trong, /dai|lien|kem/.test(k), `${k} nằm ${trong ? 'trong' : 'ngoài'}`); assert.deepEqual(nut, ['tlnhanh', 'thacx', 'chuyentiep', 'menutin'], k); }
  await het(p);
});

test('cửa sổ rộng, hẹp, nhỏ hết cỡ, tệp chưa có trên máy, chữ to: vẫn không đè gì', { skip }, async () => {
  for (const o of [{ k: [1920, 1000] }, { k: [1000, 700] }, { k: [600, 760], co: false }, { k: [380, 560] }, { k: [1360, 860], cot: true, co: null }]) {
    const p = await mo(o); if (o.co === false) await p.evaluate(() => { document.documentElement.style.setProperty('--co', 1.3); dispatchEvent(new Event('resize')); }).then(() => ngu(120));
    for (const k of TIN) { const { trong, nut, ...con } = await re(p, R[k]); assert.deepEqual(con, { co: true, de: [], bam: true, lot: true, nhay: false, cat: false }, `${k} ở ${o.k}`); if (o.k[0] === 1920) assert.equal(trong, false, `rộng thì ${k} nằm ngoài`); assert.equal(nut.length, o.k[0] === 380 ? 2 : 4, `${k} ở ${o.k}: ${nut}`); }
    await het(p);
  }
});

test('nút xuống cuối không nằm đè lên nút Mở thư mục, Tải về của khung tệp nào', { skip }, async () => {
  for (const o of [{ cot: true }, { dt: true }]) {
    const p = await mo(o), T = await p.evaluate(() => { const c = document.querySelector('#cuon'); return c.scrollHeight - c.clientHeight; }); let hien = 0;
    for (let y = T; y >= 0 && hien < 25; y -= 61) { const L = await p.evaluate(async y => { const c = document.querySelector('#cuon'); c.scrollTop = y; await new Promise(k => setTimeout(k, 190)); const b = document.querySelector('.xuong'); if (b.hidden) return null; const q = b.getBoundingClientRect(); return [...c.querySelectorAll('.ntp button')].filter(x => { const r = x.getBoundingClientRect(); return Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 1; }).map(x => `${x.dataset.a} ở ${y}`); }, y); if (!L) continue; hien++; assert.deepEqual(L, []); }
    assert.ok(hien > 10, `nút xuống cuối chỉ hiện ${hien} lần`); await het(p);
  }
});

/* ---------- các chỗ khác trong app: câu báo, soạn thư, danh sách, cột phải, cuộc gọi, thẻ nhắc, hộp thoại, xem ảnh ---------- */
const den = async (p, h) => { await p.evaluate(async h => (await import('/chung.js')).H.go(h), h); await ngu(500); }, lenh = (p, a, v = '') => p.evaluate(async ([a, v]) => { (await import('/chung.js')).H.lenh(a, v, document.body); }, [a, v]).then(() => ngu(450));
const bao = (p, chu, lui = true) => p.evaluate(async ([c, u]) => { const { toast } = await import('/chung.js'); toast(c, u ? () => {} : null, 9000); }, [chu, lui]), cuocGoi = (p, o) => p.evaluate(async o => (await import('/goi.js')).nhanGoi(o && { so: 7, st: 'noi', acc: 'z2', giay: 65, ten: 'Công ty Lan Thiết Kế Nội Thất Miền Nam', ...o }), o).then(() => ngu(250));
/** Nút, ô nhập trong khung sel mà bấm vào giữa lại trúng thứ khác, hoặc thò ra ngoài cửa sổ. Thứ nằm trong khung cuộn được thì bỏ qua phần đang cuộn khuất. */
const khuat = (p, sel) => p.evaluate(sel => {
  const L = []; for (const b of document.querySelectorAll(sel.split(',').map(s => `${s} :is(button,input,textarea,select,a[href],[contenteditable=true])`).join(','))) {
    if (!b.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || b.disabled || b.type === 'file' || b.type === 'hidden') continue; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width < 2 || r.height < 2) continue;
    let cuon = false; for (let e = b.parentElement; e && e !== document.body; e = e.parentElement) { const k = getComputedStyle(e); if (/auto|scroll/.test(k.overflowY + k.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) { const q = e.getBoundingClientRect(); if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) cuon = true; } } if (cuon) continue;
    const t = document.elementFromPoint(x, y), ten = `${b.dataset.a || b.id || b.name || b.tagName}`; if (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1) L.push(`${ten} ngoài cửa sổ`); else if (!t || !(b.contains(t) || t.closest('label')?.contains(b))) L.push(`${ten} dưới ${t?.closest('[id]')?.id || t?.className}`);
  } return L;
}, sel);
const khong = async (p, sel, ghi) => assert.deepEqual(await khuat(p, sel), [], ghi);

test('câu báo nổi không nằm lên ô soạn, nút Gửi, thanh chọn nhiều hay nút của khung soạn thư', { skip }, async () => {
  for (const o of [{ k: [1360, 860] }, { k: [900, 560] }, { k: [380, 560] }, { dt: true }]) {
    const p = await mo(o), dai = 'Tin này vào app từ trước nên thiếu mã của Zalo, chưa thu hồi được. Lấy lại tin cũ từ điện thoại một lần là được.', xet = async (h, sel) => { for (const c of ['Đã lưu trữ.', dai]) { await bao(p, c); await ngu(60); await khong(p, sel, `${h} ở ${o.k || 'điện thoại'}`); const r = await p.evaluate(sel => { const b = document.querySelector('#toast').getBoundingClientRect(); return { trong: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, cham: [...document.querySelectorAll(sel.split(',').map(s => `${s} :is(button,input,textarea)`).join(','))].filter(x => x.checkVisibility({ visibilityProperty: true }) && x.type !== 'file').filter(x => { const q = x.getBoundingClientRect(); return Math.min(q.right, b.right) - Math.max(q.left, b.left) > 3 && Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > 3; }).map(x => x.dataset.a || x.id || x.name) }; }, sel); assert.deepEqual(r, { trong: true, cham: [] }, `câu báo ở ${h}, ${o.k || 'điện thoại'}`); } };
    await xet('khung chat', '#detail .soan,#detail .dh'); await den(p, 'homnay'); await xet('Hôm nay', '.hnh'); await den(p, 'kho'); await lenh(p, 'suuchon'); await xet('Kho, đang chọn nhiều', '.skn'); await den(p, 'hopthu'); await lenh(p, 'thumoi'); assert.ok(await p.locator('#soanthu footer').isVisible()); await xet('soạn thư', '#soanthu footer'); await het(p);
  }
});

test('khung soạn thư: hàng nút dưới đủ nút ở mọi cỡ, thu nhỏ thì không đè lên ô soạn và cột phải', { skip }, async () => {
  for (const o of [{ k: [1360, 860], cot: true }, { k: [900, 560] }, { k: [1000, 600] }, { k: [600, 700] }, { k: [380, 560] }, { dt: true }, { dt: true, k: [375, 407] }]) {
    const p = await mo(o); await lenh(p, 'thumoi'); await p.evaluate(() => { const b = document.querySelector('[data-a=thcc]'); if (b && !b.hidden) b.click(); }); for (const k of ['toi', 'cc']) for (let i = 1; i < 10; i++) await p.fill(`#th${k}`, `nguoi.nhan.so.${i}@congty.example,`);
    await khong(p, '#soanthu footer', `chân khung ở ${o.k || 'điện thoại'}`); assert.ok(await p.evaluate(() => document.querySelector('.th2').getBoundingClientRect().height) >= 44, `ô viết thư còn thấy ở ${o.k || 'điện thoại'}`); if ((o.k?.[0] || 0) >= 900) { await lenh(p, 'thnho'); await khong(p, '#detail,#cot,#nav', `thu nhỏ ở ${o.k}`); } await het(p);
  }
});

test('danh sách: rê chuột vào dòng thì nút ba chấm không đè lên chữ; dải tài khoản thấp vẫn thấy tài khoản đang chọn', { skip }, async () => {
  for (const k of [[1360, 860], [1000, 640]]) {
    const p = await mo({ k, cot: false }); await p.locator('.itw').first().hover(); await ngu(200);
    const de = await p.evaluate(() => { const h = document.querySelector('.itw'), n = h.querySelector('.itm').getBoundingClientRect(), L = [], w = document.createTreeWalker(h, 4), g = document.createRange(); while (w.nextNode()) { const c = w.currentNode; if (!c.data.trim() || h.querySelector('.itm').contains(c) || !c.parentElement.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; g.selectNodeContents(c); const q = c.parentElement.getBoundingClientRect(); for (const r of g.getClientRects()) if (Math.min(r.right, q.right, n.right) - Math.max(r.left, n.left) > 1 && Math.min(r.bottom, n.bottom) - Math.max(r.top, n.top) > 1) L.push(c.data.trim()); } return L; }); assert.deepEqual(de, [], `${k}`); await het(p);
  }
});

test('cửa sổ 900 tới 1239 mở cột phải: cột không đè lên khung chat, đóng lại thì danh sách về như cũ', { skip }, async () => {
  for (const k of [[900, 560], [1100, 700], [1239, 800]]) { const p = await mo({ k }); await p.click('[data-a=cot]'); await ngu(400); await khong(p, '#detail .soan,#detail .dh,#cot', `${k}`); assert.ok(await p.evaluate(() => { const d = document.querySelector('#detail').getBoundingClientRect(), c = document.querySelector('#cot').getBoundingClientRect(); return d.right <= c.left + 1 && d.width > 300; }), `${k}`); await p.keyboard.press('Escape'); await p.evaluate(() => { const b = document.querySelector('#inbox.cotmo') && document.querySelector('[data-a=cot]'); b?.click(); }); await ngu(300); assert.ok(await p.locator('#list').isVisible()); await het(p); }
});

test('đang gọi: bảng cuộc gọi ở trạng thái nào cũng không che nút nào của trang, của khung soạn thư và hộp thoại', { skip }, async () => {
  for (const o of [{ k: [1360, 860] }, { k: [900, 560] }, { k: [380, 560] }, { dt: true }]) {
    const p = await mo(o); for (const st of ['do', 'noi', 'het']) { await cuocGoi(p, { st, ly: st === 'het' ? 'Đã kết thúc' : '' }); const w = `${st} ở ${o.k || 'điện thoại'}`; await khong(p, '#goiv', `bảng gọi, ${w}`); await khong(p, '#detail .dh,#detail .soan', `khung chat, ${w}`); await lenh(p, 'taonhom'); await khong(p, '#dlg', `hộp thoại, ${w}`); await p.evaluate(() => document.querySelector('#dlg').close()); await ngu(80); await lenh(p, 'thumoi'); await khong(p, '#soanthu', `soạn thư, ${w}`); await lenh(p, 'thbo'); await ngu(80); }
    await cuocGoi(p, null); await het(p);
  }
});

test('thẻ nhắc việc nhiều quá thì cuộn được tới nút cuối', { skip }, async () => {
  for (const o of [{ k: [900, 560] }, { k: [380, 560] }, { dt: true, k: [360, 640] }]) {
    const p = await mo(o); await p.evaluate(async () => (await import('/nhac.js')).denGio(Array.from({ length: 5 }, (_, i) => ({ id: 900 + i, at: Date.now() - 6e4, chu: `Gọi lại nhà cung cấp số ${i + 1} hỏi giá aptomat và thời gian giao hàng tới công trình`, ghi: 'Hỏi thêm bên kho còn bao nhiêu cuộn cáp, nếu thiếu thì đặt thêm trong hôm nay', conv: '', ten: '' })))); await ngu(200);
    const r = await p.evaluate(() => { const B = document.querySelector('#baov'); B.scrollTop = 1e5; const b = [...B.querySelectorAll('button')].at(-1).getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; }); assert.ok(r, `${o.k}`); await het(p);
  }
});

test('khung thấp: đang trả lời, có tệp chờ gửi thì nút Gửi và đầu khung chat vẫn bấm được', { skip }, async () => {
  for (const o of [{ k: [380, 560] }, { dt: true, k: [390, 330] }, { dt: true, k: [844, 390] }, { dt: true, k: [320, 568] }]) {
    const p = await mo(o); await lenh(p, 'traloi', String(R.chu)); await p.fill('#draft', Array(9).fill('Dòng chữ đang soạn').join('\n')); await ngu(200);
    await p.evaluate(() => { const d = new DataTransfer(); for (let i = 0; i < 4; i++) d.items.add(new File(['a'], `Bản vẽ mặt bằng cấp điện tầng ${i + 1}.pdf`)); const e = new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }); document.querySelector('#draft').dispatchEvent(e); }); await ngu(500);
    const r = await p.evaluate(() => { const g = document.querySelector('#detail .soan [data-a=gui],#detail .soan button[type=submit],#detail .soan .gui'), b = g?.getBoundingClientRect(); return { co: !!g, trong: !!b && b.top >= 0 && b.bottom <= innerHeight && g.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) }; }); assert.deepEqual(r, { co: true, trong: true }, `${o.k}`); await khong(p, '#detail .dh', `${o.k}`); await het(p);
  }
});

test('hộp thoại dài ở cửa sổ thấp: nút chính luôn nằm trong hộp và bấm được', { skip }, async () => {
  for (const o of [{ k: [1360, 640] }, { k: [900, 560] }, { k: [380, 560] }, { dt: true, k: [390, 420] }, { dt: true, k: [844, 390] }]) {
    const p = await mo(o); for (const [a, v] of [['taonhom'], ['chuyentiep', String(R.anh)], ['chuyentiep', String(R.dai)]]) { await lenh(p, a, v); await p.locator('#ctds .chon input').first().check({ force: true, timeout: 1500 }).catch(() => {}); await ngu(120); const r = await p.evaluate(() => { const D = document.querySelector('#dlg'), d = D.getBoundingClientRect(), n = [...D.querySelectorAll('.row .b.p')].at(-1), b = n.getBoundingClientRect(); return { mo: D.open, trong: b.top >= d.top && b.bottom <= d.bottom + 1 && b.bottom <= innerHeight, bam: n.disabled || n.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) }; }); assert.deepEqual(r, { mo: true, trong: true, bam: true }, `${a} ở ${o.k}`); await p.evaluate(() => document.querySelector('#dlg').close()); await ngu(80); }
    await het(p);
  }
});

test('xem ảnh, xem phim: phim có khung hình trên máy tính; cửa sổ hẹp dùng chuột thì ảnh đứng không chui dưới hai thanh nút', { skip }, async () => {
  const phim = tep(tin({ kind: 'video', x: { w: 640, h: 360, dur: 2000 } }), 'phim.mp4', Buffer.from('phim'), 'video/mp4'), dung = tep(tin({ kind: 'photo', x: { w: 900, h: 1200 } }), 'photo.png', await anhGia(900, 1200), 'image/png');
  for (const k of [[1360, 860], [900, 560]]) { const p = await mo({ k }); await lenh(p, 'pic', String(phim)); assert.ok(await p.evaluate(() => document.querySelector('#dlg .xk').getBoundingClientRect().height) > 300, `khung phim ở ${k}`); await het(p); }
  for (const k of [[800, 600], [600, 760], [380, 560]]) { const p = await mo({ k }); await lenh(p, 'pic', String(dung)); await doi(() => p.evaluate(() => document.querySelector('#dlg .xb img')?.complete && document.querySelector('#dlg .xb').getBoundingClientRect().height > 50)); const r = await p.evaluate(() => { const b = s => document.querySelector(`#dlg ${s}`).getBoundingClientRect(), a = b('.xb'); return a.top >= b('.xd').bottom - 1 && a.bottom <= b('.xt').top + 1; }); assert.ok(r, `ảnh đứng ở ${k}`); await khong(p, '#dlg', `${k}`); await het(p); }
});

test('khung ảnh ôm vừa ảnh ở mọi cỡ cửa sổ: không thừa một mảng trống, không cắt ảnh', { skip }, async () => {
  for (const o of [{ k: [1920, 1040] }, { k: [1360, 860], cot: true }, { k: [900, 700] }, { k: [380, 560] }, { dt: true }]) {
    const p = await mo(o); const L = await p.evaluate(async D => { const L = {}; for (const r of D) { const t = document.querySelector(`#cuon .t[data-r~="${r}"]`), i = t.querySelector('.pics.n1 img'); i.scrollIntoView({ block: 'center' }); if (!i.complete) await new Promise(x => { i.onload = x; }); const a = i.getBoundingClientRect(), b = i.closest('.pics').getBoundingClientRect(), h = t.querySelector('.hang').getBoundingClientRect(); L[r] = [Math.abs(a.left - b.left), Math.abs(a.right - b.right), Math.abs(b.width - h.width)].map(Math.round); } return L; }, [R.anh, R.m_anh]);
    for (const [r, x] of Object.entries(L)) assert.ok(x.every(n => n <= 1), `tin ${r} ở ${o.k || 'điện thoại'}: lệch ${x}`); await het(p);
  }
});

test('đang gọi mà mở hồ sơ hay danh sách người thả cảm xúc: cuộn được tới dòng cuối', { skip }, async () => {
  K.q("INSERT OR IGNORE INTO cx(r,uid,icon,who,ts) SELECT ?,'b'||value,'❤️','Người '||value,1 FROM json_each('[1,2,3,4,5,6,7,8,9]')").run(R.chu);
  for (const o of [{ k: [380, 560] }, { dt: true }]) for (const [a, v] of [['xemng', '900'], ['aicx', String(R.chu)]]) {
    const p = await mo(o); await p.route('**/api/nguoi/them**', r => r.fulfill({ json: { ten: 'An Vật Tư', zalo: 'an', sdt: '0903000111', gioi: 0, sinh: '12/05/1985', chu: 'Chuyên cung cấp thiết bị điện', ban: false } })); await p.route('**/api/cxds?**', r => r.fulfill({ json: {} }));
    await cuocGoi(p, { st: 'noi', im: true }); await lenh(p, a, v); await ngu(300);
    const r = await p.evaluate(() => { const D = document.querySelector('#dlg'), k = D.querySelector('.hsc,#cxds'); if (!D.open || !k) return 'chưa mở'; k.scrollTop = 1e6; const e = [...k.querySelectorAll('button')].filter(e => e.checkVisibility()).sort((a, b) => a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom).at(-1).getBoundingClientRect(), d = D.getBoundingClientRect(); return e.bottom <= d.bottom + 1 && e.top >= d.top && d.bottom <= innerHeight; }); assert.equal(r, true, `${a} ở ${o.k || 'điện thoại'}`); await het(p);
  }
});
