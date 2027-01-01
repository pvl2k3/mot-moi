/* Đồ dùng chung cho các bài thử tính năng nhỏ trên trình duyệt thật: dựng app với máy chủ Zalo giả rồi mở trang. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';
import { PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

export const HINH = process.env.HINH_NHO || ''; // thư mục chụp hình để xem bằng mắt, để trống thì thôi
export const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 6000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
export const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
/** Ảnh mặt giả, mỗi người một màu, để hình chụp nhìn ra ai với ai */
export const mat = u => { const f = HINH && path.join(HINH, 'mat', `${Number(String(u).match(/(\d+)\.jpg/)?.[1] || 0) % 8}.png`); return f && fs.existsSync(f) ? fs.readFileSync(f) : PNG; };
export const dungApp = async (gia, them = {}) => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-nho-')), z = await zaloGia(gia); them.truoc?.(z);
  const A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn: async u => new Response(mat(u), { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z), ...them.dung }), U = `http://127.0.0.1:${A.port}`, K = A.kho, T = { A, U, K, z, ck: '' }; const n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5; let i = 0;
  T.goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: T.ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
  T.tin = (conv, uid, chu, o = {}) => { const id = `z2:gia${++i}`; K.add({ id, conv, ts: Date.now() - 6e5 + i * 1000, uid, who: gia.nguoi[uid] || '', self: 0, kind: 'text', text: chu, x: {}, ...o }, true); return id; };
  T.ck = (await T.goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await T.goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && Object.keys(gia.nguoi).every(u => K.conv(`z2:0:${u}`)) && Object.keys(gia.nhom || {}).every(g => K.conv(`z2:1:${g}`))); await T.goi('set', { gui: true });
  T.mo = async (conv, w = 1366, toi = false) => {
    const dt = w < 900, c = await br.newContext({ viewport: dt ? { width: w, height: 844 } : { width: w, height: 768 }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', colorScheme: toi ? 'dark' : 'light', deviceScaleFactor: HINH ? 2 : 1, permissions: ['clipboard-read', 'clipboard-write'] }), [k, v] = T.ck.split('='); await c.addCookies([{ name: k, value: v, url: U }]); const p = await c.newPage(); p.loi = []; p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message)); p.on('console', m => { if (/Content.Security.Policy/i.test(m.text())) p.loi.push(m.text()); });
    await p.goto(`${U}/#hopthu`); await p.waitForSelector('#rows .it'); if (conv) { await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), conv); await p.waitForSelector('.ms .t, .ms .hethong, .ms [data-r]'); } await p.evaluate(() => document.fonts.ready); return p;
  };
  T.tat = async () => { await br?.close(); await A.tat(); fs.rmSync(data, { recursive: true, force: true }); }; return T;
};
export const lenh = (p, a, v) => p.evaluate(async ([a, v]) => (await import('/chung.js')).H.lenh(a, v), [a, v]), chup = async (p, ten) => { if (HINH) { await ngu(400); await p.screenshot({ path: path.join(HINH, `${ten}.png`) }); } }, het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
export const dongBang = p => doi(() => p.evaluate(() => !document.querySelector('dialog[open]')));
/** Không gì tràn ra ngoài bảng, không nút nào bị che */
export const gon = async (p, chon = 'dialog[open]') => assert.deepEqual(await p.evaluate(chon => { const d = [...document.querySelectorAll(chon)].at(-1), r = d.getBoundingClientRect(), L = []; if (d.scrollWidth > d.clientWidth + 1) L.push(`tràn ngang ${d.scrollWidth} trên ${d.clientWidth}`); if (r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < 0) L.push('bảng ra ngoài màn hình'); for (const b of d.querySelectorAll('.row .b')) { const q = b.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, t = document.elementFromPoint(x, y); if (q.height && y > r.top && y < r.bottom && !b.closest('.scroll') && !b.contains(t) && t !== b) L.push(`nút ${b.textContent || b.ariaLabel} bị che bởi ${t?.className || t?.tagName}`); } return L; }, chon), []);
