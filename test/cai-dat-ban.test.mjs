// Mục Phiên bản trong Cài đặt: máy không có lịch tự cập nhật thì không hiện, có thì đủ nút, tìm ra được, bấm là gửi đúng lời nhờ. Số bản đều bịa.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const doi = async (f, ms = 6000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 25)); } };
let A, U, ck, data;
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cdb-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' })).headers.get('set-cookie').split(';')[0];
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });
const F = x => path.join(data, `cap-nhat.${x}`), lich = o => fs.writeFileSync(F('json'), JSON.stringify({ luc: Date.now(), kq: 'moi-nhat', ...o }));
const mo = async (hash, w = 1280, h = 800) => {
  const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, serviceWorkers: 'block' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]);
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); await p.goto(`${U}/#${hash}`); await p.waitForSelector('#app:not([hidden]) #nav button'); return p;
};
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };

test('máy không có lịch tự cập nhật: không có mục Phiên bản, không có nút bản mới', { skip }, async () => {
  fs.rmSync(F('json'), { force: true }); const p = await mo('caidat-phienban'); await p.waitForSelector('#cdl [data-v=may]'); assert.equal(await p.locator('#cdl [data-v=phienban]').count(), 0); assert.equal(await p.locator('.cdh h1').innerText(), 'Tài khoản'); assert.equal(await p.locator('.banmoi').count(), 0); await het(p);
});

test('có lịch: mục hiện đủ, tắt bật được, tìm ra bằng chữ khác', { skip }, async () => {
  lich({}); for (const [w, h] of [[1280, 800], [390, 700]]) {
    const p = await mo('caidat', w, h); await p.locator('#cdl [data-v=phienban]').click(); await p.waitForSelector('#cdv [data-c=tucapnhat]'); assert.equal(await p.locator('.cdh h1').innerText(), 'Phiên bản'); assert.match(await p.locator('#cdv').innerText(), /Đang chạy bản [^]*Chưa có bản nào mới hơn/); assert.equal(await p.locator('#cdv [data-a=capnhat]').count(), 0);
    const o = p.locator('#cdv [data-c=tucapnhat]'); assert.equal(await o.isChecked(), true); await o.click(); await doi(() => fs.existsSync(F('tat'))); await o.click(); await doi(() => !fs.existsSync(F('tat')));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'không tràn ngang'); await het(p);
  }
  const p = await mo('caidat'); await p.fill('#cdq', 'update'); await p.waitForSelector('#cdv [data-c=tucapnhat]'); await het(p);
});

test('có bản mới: danh sách báo, bấm Cập nhật ngay thì ghi lời nhờ', { skip }, async () => {
  lich({ moi: { ban: '9999.1.1', so: 9999010101, ghi: 'Thử một dòng.' } }); const p = await mo('caidat-phienban', 390, 700); await p.waitForSelector('#cdv [data-a=capnhat]'); assert.match(await p.locator('#cdv').innerText(), /Có bản mới 9999\.1\.1\. Thử một dòng\./);
  await p.click('.cdh [data-a=cdlui]'); assert.match(await p.locator('#cdl [data-v=phienban]').innerText(), /Có bản mới 9999\.1\.1[^]*!/); await p.click('#cdl [data-v=phienban]'); await p.click('#cdv [data-a=capnhat]'); await p.click('#dlg [data-a=capnhatngay]'); await doi(() => fs.existsSync(F('ngay'))); await doi(async () => /Đang cập nhật/.test(await p.locator('#cdv').innerText())); await het(p);
});
