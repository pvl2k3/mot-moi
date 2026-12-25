// Nhãn dán tự vẽ để thử: Lottie nén của Telegram, webm nền trong, webp đứng yên, dải khung hình của Zalo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';

/** Hình tròn màu nhún lên xuống, dài giay giây */
export const tgs = (mau = [1, .7, .1], giay = 1) => { const op = Math.round(giay * 60), E = { i: { x: .5, y: 1 }, o: { x: .5, y: 0 } }; return gzipSync(JSON.stringify({ tgs: 1, v: '5.5.2', fr: 60, ip: 0, op, w: 512, h: 512, nm: 'm', ddd: 0, assets: [], layers: [{ ty: 4, nm: 'l', ip: 0, op, st: 0, ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 1, k: [{ t: 0, s: [256, 330, 0], ...E }, { t: op / 2, s: [256, 180, 0], ...E }, { t: op, s: [256, 330, 0] }] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } }, shapes: [{ ty: 'gr', it: [{ ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [260, 260] } }, { ty: 'fl', c: { a: 0, k: [...mau, 1] }, o: { a: 0, k: 100 } }, { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }] }] }] })); };
const mat = (g, x, y, r, mau, t) => { g.fillStyle = mau; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#222'; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * r * .35, y - r * .2, r * .12, 0, 7); g.fill(); } g.lineWidth = r * .1; g.strokeStyle = '#222'; g.beginPath(); g.arc(x, y + r * .1, r * .5, .3 + t * .3, 2.8 - t * .3); g.stroke(); };
export const webp = (mau = '#f59e0b', co = 512) => { const c = createCanvas(co, co); mat(c.getContext('2d'), co / 2, co / 2, co * .42, mau, 0); return c.toBuffer('image/webp', 90); };
/** Dải n khung, mỗi khung 130 x 130 */
export const dai = (n, mau = '#38bdf8') => { const c = createCanvas(130 * n, 130), g = c.getContext('2d'); for (let i = 0; i < n; i++) mat(g, 130 * i + 65, 65 + 8 * Math.sin(i / n * 6.28), 50, mau, Math.sin(i / n * 6.28)); return c.toBuffer('image/png'); };
export const webm = (mau, giay) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-webm-')); try { fs.writeFileSync(path.join(d, 'a'), tgs(mau, giay)); execFileSync(process.execPath, ['--no-warnings', path.join(path.dirname(fileURLToPath(import.meta.url)), '../lib/tho-dan.mjs'), JSON.stringify({ loai: 'a', vao: path.join(d, 'a'), ra: path.join(d, 'b'), dang: 'webm', co: 512 })]); return fs.readFileSync(path.join(d, 'b')); } finally { fs.rmSync(d, { recursive: true, force: true }); } };
/** Ảnh động webp, như Zalo trả cho vài bộ nhãn dán */
export const webpDong = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-webp-')); try { fs.writeFileSync(path.join(d, 'a'), tgs([.4, .3, 1], 1)); execFileSync(process.execPath, ['--no-warnings', path.join(path.dirname(fileURLToPath(import.meta.url)), '../lib/tho-dan.mjs'), JSON.stringify({ loai: 'a', vao: path.join(d, 'a'), ra: path.join(d, 'b'), dang: 'webp', co: 240 })]); return fs.readFileSync(path.join(d, 'b')); } finally { fs.rmSync(d, { recursive: true, force: true }); } };
/** Máy chủ hình của Zalo: số 38577 là ảnh động webp, số lẻ chạy động 6 khung, số chẵn đứng yên, số 404 không có */
export const fetchDan = async u => { const x = new URL(u), id = Number(x.searchParams.get('eid')), M = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc'][id % 5]; if (x.pathname === '/thu/bo.json') return new Response(JSON.stringify([{ id: 10, name: 'Mèo mập', totalImage: 2, iconUrl: 'http://zalo-api.zadn.vn/thu/bia-1.png' }, { id: 11, name: 'Gấu con', totalImage: 1, iconUrl: 'https://la.example/bia.png' }, { id: 12, name: 'Bộ ẩn', totalImage: 3, is_hidden: 1 }, { id: 99, name: 'Bộ loại', totalImage: 3 }])); if (/bia-1/.test(u)) return new Response(dai(1, '#fb7185')); if (!id || id === 404) return new Response('', { status: 404 }); if (id === 38577 && x.pathname.endsWith('/sprite')) return new Response(webpDong()); return new Response(x.pathname.endsWith('/sprite') ? dai(id % 2 ? 6 : 1, M) : dai(1, M), { headers: { 'content-type': 'image/png' } }); };
/** Số khung và cỡ của một ảnh động, đọc bằng ffprobe hoặc đếm thẳng trong tệp webp */
export const soKhung = b => (b.toString('latin1', 0, 3) === 'GIF' ? b.toString('latin1').split('\x21\xf9\x04').length - 1 : b.toString('latin1').split('ANMF').length - 1);
