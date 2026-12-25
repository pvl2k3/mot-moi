import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { docAnh, gheHuong } from '../lib/anhlon.mjs';
import { huongAnh, coAnh } from '../lib/norm.mjs';
import { ramRieng } from '../lib/may.mjs';

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-anhlon-')); test.after(() => fs.rmSync(T, { recursive: true, force: true }));
/** Bốn góc bốn màu để biết ảnh có bị xoay hay lật không */
const ve = async (w, h, kieu = 'jpeg') => { const c = createCanvas(w, h), x = c.getContext('2d'); [['#e00', 0, 0], ['#0a0', 1, 0], ['#00e', 0, 1], ['#ee0', 1, 1]].forEach(([m, a, b]) => { x.fillStyle = m; x.fillRect(a * w / 2, b * h / 2, w / 2, h / 2); }); return c.encode(kieu, 90); };
const goc = async b => { const i = await loadImage(b), c = createCanvas(4, 4), x = c.getContext('2d'); x.drawImage(i, 0, 0, 4, 4); return { ngang: i.width > i.height, dai: Math.max(i.width, i.height), mau: [[0, 0], [3, 0], [0, 3], [3, 3]].map(([a, b]) => [...x.getImageData(a, b, 1, 1).data.slice(0, 3)].map(v => Math.round(v / 90)).join('')).join(' ') }; };

test('ảnh rất lớn được thu lại, vẫn đúng chiều ở mọi hướng máy ảnh', async () => {
  const b = await ve(7200, 4800);
  for (const h of [1, 2, 3, 4, 5, 6, 7, 8]) { const f = path.join(T, `${h}.jpg`), g = gheHuong(b, h); assert.equal(huongAnh(g), h); assert.equal(coAnh(g).width, h >= 5 ? 4800 : 7200); fs.writeFileSync(f, g); const nho = await docAnh(f), a = await goc(g), c = await goc(nho); assert.equal(a.dai, 7200); assert.equal(c.dai, 5000, `hướng ${h}`); assert.deepEqual([c.ngang, c.mau], [a.ngang, a.mau], `hướng ${h}`); }
});
test('ảnh thường và tệp lạ thì đưa nguyên tệp; PNG rất lớn cũng thu được', async () => {
  const b = await ve(3000, 2000), f = path.join(T, 'thuong.jpg'); fs.writeFileSync(f, b); assert.ok((await docAnh(f)).equals(b));
  const la = path.join(T, 'la.bin'); fs.writeFileSync(la, 'không phải ảnh'); assert.equal(String(await docAnh(la)), 'không phải ảnh'); fs.writeFileSync(la, ''); assert.equal((await docAnh(la)).length, 0); await assert.rejects(docAnh(path.join(T, 'khong-co')));
  const p = path.join(T, 'to.png'); fs.writeFileSync(p, await ve(6400, 6400, 'png')); assert.deepEqual(await goc(await docAnh(p)), { ...(await goc(fs.readFileSync(p))), dai: 5000 });
  const hong = path.join(T, 'hong.jpg'); fs.writeFileSync(hong, (await ve(7200, 4800)).subarray(0, 700)); assert.ok(await docAnh(hong)); // đầu tệp ghi rất lớn mà ruột bị cụt
});
test('biết phần bộ nhớ riêng của app còn trống, không tính phần nhớ đệm tệp', () => {
  const d = path.join(T, 'cg', 'a.slice', 'mm.service'), cua = path.join(T, 'cgroup'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(cua, '0::/a.slice/mm.service\n'); const g = (max, cur) => { fs.writeFileSync(path.join(d, 'memory.max'), `${max}\n`); fs.writeFileSync(path.join(d, 'memory.current'), `${cur}\n`); fs.writeFileSync(path.join(d, 'memory.stat'), 'anon 700\nfile 260\ninactive_file 200\nactive_file 50\n'); return ramRieng(path.join(T, 'cg'), cua); };
  assert.equal(g(2200, 1000), 1450); assert.equal(g('max', 1000), Infinity); assert.equal(ramRieng('/khong/co', cua), Infinity); assert.equal(ramRieng(T, '/khong/co'), Infinity);
});
