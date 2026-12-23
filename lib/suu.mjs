// Kho ảnh, tệp, link, tin thoại: lọc, đếm, ảnh thu nhỏ và gói nhiều tệp thành một file zip.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { crc32 } from 'node:zlib';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Kho } from './kho.mjs';
import { flat, ngay } from './norm.mjs';

const MB = 1048576, LOI = (st, m) => Object.assign(new Error(m), { st });
/** Nhóm loại tệp theo đuôi */
const NHOM = {
  pdf: 'pdf', word: 'doc docx docm rtf odt pages', excel: 'xls xlsx xlsm xlsb csv ods numbers', ppt: 'ppt pptx ppsx pps key odp', cad: 'dwg dxf dwf dwfx dwt bak rvt rfa rte skp ifc nwd nwc nwf 3dm step stp stl dgn',
  nen: 'zip rar 7z tar gz', anh: 'jpg jpeg png gif webp bmp heic heif tif tiff svg psd ai', phim: 'mp4 mov avi mkv m4v webm 3gp mp3 m4a wav aac ogg',
};
const DUOI = new Map(Object.entries(NHOM).flatMap(([k, v]) => v.split(' ').map(x => [x, k])));
export const nhomTep = ten => DUOI.get(/\.([a-z0-9]{1,5})\s*$/i.exec(ten || '')?.[1].toLowerCase()) || 'khac';
const LINK = /https?:\/\/[^\s<>"]+/g, gon = u => u.replace(/[.,;:!?)\]}'’”]+$/, '');
/** Mọi link trong một tin, bỏ trùng */
export const linkTrong = (text, url = '') => [...new Set([/^https?:\/\//i.test(url || '') ? url : '', ...(String(text || '').match(LINK) || []).map(gon)].filter(Boolean))];
const tenMien = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const noi = (text, url) => { for (const u of linkTrong(text, url)) { const h = tenMien(u); if (h) return h; } return ''; };
const COT = "m.r r,%i i,m.conv conv,m.ts ts,m.who who,m.uid uid,m.self self,m.kind kind,m.text text,m.x x";
export const LOAI = ['anh', 'tep', 'link', 'thoai'];

export class Suu {
  constructor({ kho, tep, dir, log = console.log }) {
    Object.assign(this, { kho, tep, dir, log }); this.dang = new Map(); this.hong = new Map(); this.cho = []; this.chay = 0;
    const f = (n, g) => kho.db.function(n, { deterministic: true }, g); f('mm_nhom', nhomTep); f('mm_noi', noi); f('mm_phang', s => flat(String(s ?? '')));
  }

  /** Điều kiện chung trên bảng msg m. bo: bỏ qua phần lọc này, dùng khi đếm các lựa chọn của chính nó */
  dk(o, bo = '') {
    const w = ['m.del=0'], a = []; if (!o.conv || bo === 'conv') w.push('m.conv NOT IN (SELECT id FROM conv WHERE kin=1)');
    if (o.conv && bo !== 'conv') { w.push('m.conv=?'); a.push(o.conv); } else if (/^[zmt]$/.test(o.acc || '')) { w.push('m.conv>=? AND m.conv<?'); a.push(o.acc, String.fromCharCode(o.acc.charCodeAt(0) + 1)); } else if (o.acc) { w.push('m.conv>=? AND m.conv<?'); a.push(`${o.acc}:`, `${o.acc};`); }
    if (o.nguoi && bo !== 'nguoi') { if (o.nguoi === '~') w.push('m.self=1'); else { w.push('m.self=0 AND m.who=?'); a.push(o.nguoi === '?' ? '' : o.nguoi); } }
    if (bo !== 'ngay') { if (o.tu) { w.push('m.ts>=?'); a.push(o.tu); } if (o.den) { w.push('m.ts<?'); a.push(o.den); } }
    const q = o.q && Kho.cau(o.q); if (q) { w.push('m.r IN (SELECT rowid FROM tim WHERE tim MATCH ?)'); a.push(q); }
    if (o.truoc) { const m = this.kho.q('SELECT ts,r FROM msg WHERE r=?').get(o.truoc); if (m) { w.push('(m.ts<? OR (m.ts=? AND m.r<?))'); a.push(m.ts, m.ts, m.r); } }
    return { w: w.join(' AND '), a };
  }
  /** Câu lấy từng món: mỗi ảnh, mỗi tệp (kể cả tệp đính kèm trong thư), mỗi tin có link là một dòng */
  nguon(o, loai, bo) {
    const { w, a } = this.dk(o, bo), cot = i => COT.replace('%i', i), t = 'LEFT JOIN tep t ON t.r=m.r AND t.i=0', mail = o.conv && bo !== 'conv' ? /^m\d:/.test(o.conv) : o.acc ? o.acc[0] === 'm' : null;
    if (loai === 'anh' || loai === 'thoai') return { s: `SELECT ${cot('0')},'' ten,COALESCE(t.size,json_extract(m.x,'$.size'),0) nang,t.st st,CASE WHEN m.kind='video' AND json_extract(m.x,'$.gif') THEN 'gif' ELSE m.kind END kieu FROM msg m ${t} WHERE m.kind IN (${loai === 'anh' ? "'photo','video'" : "'voice'"}) AND ${w}`, a };
    if (loai === 'link') return { s: `SELECT ${cot('0')},'' ten,0 nang,'' st,mm_noi(m.text,json_extract(m.x,'$.url')) kieu FROM msg m WHERE (m.kind='link' OR (m.kind='text' AND m.text LIKE '%http%')) AND ${w}`, a, loc: "kieu<>''" };
    if (loai === 'tin') return { s: `SELECT ${cot('0')},'' ten,0 nang,'' st,m.kind kieu FROM msg m WHERE m.kind<>'undo' AND ${w}`, a };
    if (loai !== 'tep') throw LOI(400, 'Không có loại này');
    const A = `SELECT ${cot('0')},COALESCE(json_extract(m.x,'$.name'),m.text) ten,COALESCE(t.size,json_extract(m.x,'$.size'),0) nang,t.st st,mm_nhom(COALESCE(json_extract(m.x,'$.name'),m.text)) kieu FROM msg m ${t} WHERE m.kind='file' AND ${w}`;
    const B = `SELECT ${cot('f.key')},COALESCE(json_extract(f.value,'$.name'),'') ten,COALESCE(t.size,json_extract(f.value,'$.size'),0) nang,t.st st,mm_nhom(json_extract(f.value,'$.name')) kieu FROM msg m JOIN json_each(m.x,'$.files') f LEFT JOIN tep t ON t.r=m.r AND t.i=f.key WHERE m.kind='mail' AND ${w}`;
    return mail === true ? { s: B, a } : mail === false ? { s: A, a } : { s: `${A} UNION ALL ${B}`, a: [...a, ...a] };
  }
  hoi(o, loai, bo, chon, duoi = '', them = [], w2 = []) {
    const { s, a, loc } = this.nguon(o, loai, bo), w = [loc, ...w2].filter(Boolean), b = [...a]; if (bo !== 'kieu') { if (o.kieu) { w.push('kieu=?'); b.push(o.kieu); } else if (loai === 'anh') w.push("kieu<>'gif'"); } // ảnh động để riêng, không lẫn vào ảnh thường
    return this.kho.db.prepare(`SELECT ${chon} FROM (${s})${w.length ? ` WHERE ${w.join(' AND ')}` : ''} ${duoi}`).all(...b, ...them);
  }
  /** Số món của từng loại, theo bộ lọc đang chọn */
  dem(o) { const p = { ...o, kieu: '', truoc: 0 }; return Object.fromEntries(LOAI.map(l => [l, this.hoi(p, l, '', 'count(*) n')[0].n])); }
  ds(o, { off = 0, limit = 60 } = {}) {
    const { kho } = this, sap = { cu: 'ts,r,i', ten: 'mm_phang(ten),ts DESC,r DESC,i', nang: 'nang DESC,ts DESC,r DESC,i' }[o.sap] || 'ts DESC,r DESC,i', l = this.hoi(o, o.loai, '', '*', `ORDER BY ${sap} LIMIT ? OFFSET ?`, [limit, off]), ten = new Map(), dau = l.map(() => '?').join(',');
    const sao = new Set(l.length ? kho.db.prepare(`SELECT r FROM sao WHERE r IN (${dau})`).all(...l.map(m => m.r)).map(m => m.r) : []), chu = new Map(l.length && (o.q || o.loai === 'thoai') ? kho.db.prepare(`SELECT r,substr(text,1,200000) t FROM chu WHERE r IN (${dau})`).all(...l.map(m => m.r)).map(m => [m.r, m.t]) : []);
    const ban = o.loai === 'tep' && l.length ? this.banCungTen(l) : null;
    return l.map(m => {
      const x = JSON.parse(m.x), c = ten.get(m.conv) || ten.set(m.conv, kho.q('SELECT name,type,acc FROM conv WHERE id=?').get(m.conv) || { name: '' }).get(m.conv);
      const d = { r: m.r, i: m.i || undefined, conv: m.conv, cn: c.name, ct: c.type, ts: m.ts, who: m.who, self: m.self, kind: m.kind, st: m.st || undefined, size: m.nang || undefined, sao: sao.has(m.r) ? 1 : undefined, dl: x.dur || undefined };
      if (o.loai === 'tep') Object.assign(d, { ten: m.ten || 'Tệp', nhom: m.kieu, ban: ban.get(`${m.conv}|${m.ten}`)?.(m.r) }); if (m.kind === 'photo' && m.text) d.text = m.text.slice(0, 300);
      if (o.loai === 'link') { const u = linkTrong(m.text, x.url); Object.assign(d, { link: u.slice(0, 8).map(h => ({ u: h, h: tenMien(h) })), ten: m.kind === 'link' && m.text !== x.url ? m.text.slice(0, 200) : '', mota: m.kind === 'link' ? x.mota || '' : m.text.replace(LINK, ' ').replace(/\s+/g, ' ').trim().slice(0, 200), hinh: x.hinh ? 1 : undefined }); }
      if (o.loai === 'thoai') d.chu = chu.get(m.r)?.slice(0, 400); else if (o.q && chu.has(m.r)) d.chu = doan(chu.get(m.r), o.q); return d;
    });
  }
  /** Tệp gửi nhiều lần cùng tên trong một cuộc trò chuyện: có mấy bản, bản đang xem có phải mới nhất không */
  banCungTen(l) {
    const by = new Map(), t = this.kho.q("SELECT r FROM msg WHERE conv=? AND kind='file' AND del=0 AND json_extract(x,'$.name')=? ORDER BY ts DESC,r DESC LIMIT 50");
    for (const m of l) { const k = `${m.conv}|${m.ten}`; if (m.kind !== 'file' || by.has(k)) continue; const rs = t.all(m.conv, m.ten).map(x => x.r); by.set(k, r => (rs.length > 1 ? { n: rs.length, moi: rs[0] === r ? 1 : 0 } : undefined)); } return by;
  }
  /** Các lựa chọn của một bộ lọc, kèm số món nếu chọn nó */
  loc(o, can) {
    const { kho } = this;
    if (can === 'kieu') return this.hoi(o, o.loai, 'kieu', 'kieu k,count(*) n', 'GROUP BY kieu ORDER BY n DESC LIMIT 40');
    if (can === 'nguoi') return this.hoi(o, o.loai, 'nguoi', "CASE WHEN self=1 THEN '~' WHEN who='' THEN '?' ELSE who END k,count(*) n,max(uid) uid,max(conv) conv", 'GROUP BY k ORDER BY n DESC LIMIT 300').map(({ uid, conv, ...x }) => ({ ...x, anh: x.k === '~' || !uid ? '' : kho.anh(conv.split(':')[0], 'u', uid) }));
    if (can === 'ngay') return Object.fromEntries(this.hoi(o, o.loai, 'ngay', '(ts+25200000)/86400000 k,count(*) n', 'GROUP BY k').map(x => [new Date(x.k * 864e5).toISOString().slice(0, 10), x.n]));
    if (can === 'conv') return this.hoi(o, o.loai, 'conv', 'conv k,count(*) n', 'GROUP BY k ORDER BY n DESC LIMIT 400').map(x => { const c = kho.q('SELECT name,type,acc,zid FROM conv WHERE id=?').get(x.k); return { ...x, ten: c?.name || '', type: c?.type, acc: c?.acc, anh: c && c.type !== 2 ? kho.anh(c.acc, c.type ? 'g' : 'u', c.zid) : '' }; });
    throw LOI(400, 'Không có bộ lọc này');
  }

  /* ---------- ảnh thu nhỏ ---------- */
  /** Đường dẫn ảnh vuông 360 điểm của một ảnh, video hoặc link; null nếu không còn lấy được ở đâu */
  async nho(r) {
    const f = path.join(this.dir, String(r % 64), `${r}.jpg`); if (fs.existsSync(f)) return f; if (this.hong.get(r) > Date.now()) return null; if (this.dang.has(r)) return this.dang.get(r);
    const p = this.luot(() => this.taoNho(r, f)).catch(e => { this.log(`[ảnh nhỏ] ${r}: ${e.message}`); return null; }).then(v => { if (!v) { if (this.hong.size > 5000) this.hong.clear(); this.hong.set(r, Date.now() + 36e5); } return v; }).finally(() => this.dang.delete(r)); this.dang.set(r, p); return p;
  }
  /** Ảnh cỡ vừa để xem trong khung chat, cạnh dài 720 điểm. Bản gốc nằm trên Telegram, bấm vào ảnh mới lấy. Ảnh động trả null để dùng bản gốc. */
  async vua(r) {
    const f = path.join(this.dir, String(r % 64), `${r}v.jpg`); if (fs.existsSync(f)) return f; const k = `v${r}`; if (this.hong.get(k) > Date.now()) return null; if (this.dang.has(k)) return this.dang.get(k);
    const p = (async () => {
      const m = this.kho.q('SELECT kind FROM msg WHERE r=?').get(r); if (m?.kind !== 'photo') return null; let t = this.tep.dong(r, 0); if (!t?.path || t.st !== 'ok' || !fs.existsSync(t.path)) t = await this.tep.lay(r, 0, 60 * MB); if (!t || t.mime === 'image/gif') return null;
      return this.luot(async () => { const im = await loadImage(await fs.promises.readFile(t.path)).catch(() => null); if (!im?.width) return null; const z = Math.min(1, 720 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * z)), h = Math.max(1, Math.round(im.height * z)), c = createCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); return this.ghiAnh(f, await c.encode('jpeg', 80)); });
    })().then(v => { if (!v) this.hong.set(k, Date.now() + 36e5); return v; }).finally(() => this.dang.delete(k)); this.dang.set(k, p); return p;
  }
  async ghiAnh(f, b) { fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); await fs.promises.writeFile(`${f}.part`, b, { mode: 0o600 }); await fs.promises.rename(`${f}.part`, f); return f; }
  /** Trước khi xoá bản tạm: làm sẵn ảnh nhỏ và ảnh cỡ vừa, vì sau đó phải lấy từ Telegram về mới làm được */
  async truocXoa(r, kind) { await this.nho(r).catch(() => null); if (kind === 'photo') await this.vua(r).catch(() => null); }
  /** Chỉ làm hai tấm một lúc để máy chủ còn sức cho việc khác */
  luot(f) { return new Promise((ok, ko) => { this.cho.push(() => f().then(ok, ko).finally(() => { this.chay--; this.day(); })); this.day(); }); }
  day() { while (this.chay < 2 && this.cho.length) { this.chay++; this.cho.shift()(); } }
  async taoNho(r, f) {
    const { kho, tep } = this, m = kho.q('SELECT kind,x,text FROM msg WHERE r=?').get(r); if (!m) return null; const x = JSON.parse(m.x), t = kho.q("SELECT path FROM tep WHERE r=? AND i=0 AND st IN ('ok','bot')").get(r), co = t?.path && fs.existsSync(t.path) ? t.path : ''; let b = null;
    if (m.kind === 'photo') b = co ? await fs.promises.readFile(co) : await this.taiHinh(x.thumb) || await tep.lay(r).then(v => v && fs.promises.readFile(v.path));
    else if (m.kind === 'video') b = await this.taiHinh(x.thumb) || (co && await khungHinh(co));
    else if (m.kind === 'link') b = await this.taiHinh(x.hinh);
    else if (m.kind === 'file' && co && nhomTep(x.name || m.text) === 'anh' && fs.statSync(co).size < 40 * MB) b = await fs.promises.readFile(co);
    if (!b?.length) return null;
    const im = await loadImage(b).catch(() => null); if (!im?.width) return null; const s = Math.min(im.width, im.height), n = Math.min(360, s), c = createCanvas(n, n), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'medium'; g.drawImage(im, (im.width - s) / 2, m.kind === 'link' || im.height < im.width * 2 ? (im.height - s) / 2 : 0, s, s, 0, 0, n, n);
    return this.ghiAnh(f, await c.encode('jpeg', 78));
  }
  async taiHinh(u) {
    if (!u || !this.tep.choPhepFn(u)) return null;
    try { const r = await this.tep.fetchFn(u, { signal: AbortSignal.timeout(12_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } }); if (!r.ok || (r.url && !this.tep.choPhepFn(r.url)) || Number(r.headers.get('content-length')) > 8 * MB) { await r.body?.cancel(); return null; } const b = Buffer.from(await r.arrayBuffer()); return b.length > 8 * MB ? null : b; } catch { return null; }
  }
  /** Làm sẵn ảnh nhỏ cho ảnh đã có trên máy chủ, mới trước cũ sau, để mở kho ra là thấy ngay */
  async nen({ ngayGan = 90, nghi = 250, max = 400 } = {}) {
    if (this.dangNen || this.tep.trong() < 6 * 1024 * MB) return 0; this.dangNen = true; let n = 0;
    try {
      const co = new Set(); for (let i = 0; i < 64; i++) try { for (const f of await fs.promises.readdir(path.join(this.dir, String(i)))) co.add(f); } catch { /* chưa có thư mục này */ }
      const l = this.kho.q("SELECT m.r FROM msg m JOIN tep t ON t.r=m.r AND t.i=0 WHERE m.kind='photo' AND m.ts>? AND t.st='ok' ORDER BY m.ts DESC").all(Date.now() - ngayGan * 864e5).filter(x => !co.has(`${x.r}.jpg`) && !this.hong.has(x.r)).slice(0, max);
      for (const { r } of l) { if (this.dung) return n; if (await this.nho(r)) n++; if (nghi) await new Promise(s => setTimeout(s, nghi)); }
    } finally { this.dangNen = false; } return n;
  }

  /** Vì sao một tệp không lấy được, nói đúng theo nguồn của nó */
  lyDo(r, i = 0) {
    const t = this.kho.q('SELECT st,size FROM tep WHERE r=? AND i=?').get(r, i), a = this.kho.q('SELECT conv FROM msg WHERE r=?').get(r)?.conv?.[0], o = { z: 'Zalo', m: 'hộp thư', t: 'Telegram' }[a] || 'nơi gửi';
    if (t?.st === 'lon') return t.size > 1900 * MB ? `Tệp này nặng hơn 1,9 GB nên app không lấy về được, mở trong ${o} để tải.` : a === 'm' ? 'Thư này nặng hơn 100 MB nên app chưa lấy tệp về, mở trong hộp thư để tải.' : 'Tệp này chưa tải về xong. Thử lại sau ít phút.'; if (t?.st === 'loi') return 'Chưa lấy được tệp này vì mạng trục trặc. Thử lại sau ít phút.';
    return a === 'z' ? 'Link của Zalo đã hết hạn trước khi app kịp lưu, và trong Telegram cũng không có bản nào.' : `Tệp này không còn trong ${o}.`;
  }
  /* ---------- tải nhiều tệp ---------- */
  /** Tìm đủ các tệp đã chọn, tải về nếu chưa có. ks: các mã r hoặc r.i */
  async gom(ks) {
    ks = [...new Set([].concat(ks || []).map(String))].filter(k => /^\d+(\.\d+)?$/.test(k)); if (!ks.length) throw LOI(400, 'Chưa chọn tệp nào'); if (ks.length > 200) throw LOI(400, 'Mỗi lần tải tối đa 200 tệp');
    const F = [], thieu = [], dung = new Set(); let tong = 0;
    for (const k of ks) {
      const [r, i = 0] = k.split('.').map(Number), m = this.kho.q('SELECT ts,who,self,kind,text,x FROM msg WHERE r=?').get(r); if (!m) continue; let ly = ''; const f = await this.tep.lay(r, i).catch(e => { ly = e.message; return null; }), x = JSON.parse(m.x), goc = x.files?.[i]?.name || x.name || (m.kind === 'file' ? m.text : '');
      if (!f || !fs.existsSync(f.path)) { thieu.push(`${goc || { photo: 'Ảnh', video: 'Video', voice: 'Tin thoại' }[m.kind] || 'Tệp'}, ${m.self ? 'Bạn' : m.who || 'chưa rõ người'} gửi ${gioVN(m.ts)}: ${ly || this.lyDo(r, i)}`); continue; }
      let n = sach(goc || `${gioVN(m.ts).replace(/[: ]/g, '-')} ${m.self ? 'Bạn' : m.who || ''}`.trim() + (path.extname(f.path) || path.extname(f.name || '') || '.jpg')); const e = path.extname(n), g = n.slice(0, n.length - e.length); for (let j = 2; dung.has(n.toLowerCase()); j++) n = `${g} (${j})${e}`; dung.add(n.toLowerCase());
      const c = fs.statSync(f.path).size; tong += c; if (tong > 2048 * MB) throw LOI(400, 'Các tệp đã chọn nặng hơn 2 GB, chia làm nhiều lần tải'); F.push({ n: Buffer.from(n), path: f.path, size: c, ts: m.ts });
    }
    if (!F.length) throw LOI(404, 'Không còn lấy được tệp nào trong số đã chọn'); return { F, thieu, tong };
  }
  /** Ghi thẳng ra luồng s một file zip không nén, vì ảnh và PDF vốn đã nén rồi */
  async goi(ks, s, ten = 'mot-moi.zip') {
    const { F, thieu } = await this.gom(ks); if (s.destroyed) return; if (thieu.length) { const b = Buffer.from(`\ufeffNhững tệp dưới đây không lấy được, lý do ghi sau tên tệp:\r\n\r\n${thieu.join('\r\n')}\r\n`); F.push({ n: Buffer.from('Tệp không lấy được.txt'), b, size: b.length, ts: Date.now() }); }
    s.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="mot-moi.zip"; filename*=UTF-8''${encodeURIComponent(sach(ten))}`, 'cache-control': 'no-store' });
    const ghi = b => new Promise((ok, ko) => { if (s.destroyed) return ko(new Error('đã ngắt')); if (s.write(b)) ok(); else { const x = () => { s.off('close', y); ok(); }, y = () => { s.off('drain', x); ko(new Error('đã ngắt')); }; s.once('drain', x); s.once('close', y); } }), dau = []; let vi = 0;
    try {
      for (const f of F) {
        let c = 0; if (f.b) c = crc32(f.b); else for await (const d of fs.createReadStream(f.path, { highWaterMark: MB })) c = crc32(d, c);
        const t = new Date(f.ts + 7 * 36e5), gi = (t.getUTCHours() << 11) | (t.getUTCMinutes() << 5) | (t.getUTCSeconds() >> 1), ng = ((t.getUTCFullYear() - 1980) << 9) | ((t.getUTCMonth() + 1) << 5) | t.getUTCDate(), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(gi, 10); h.writeUInt16LE(ng, 12); h.writeUInt32LE(c, 14); h.writeUInt32LE(f.size, 18); h.writeUInt32LE(f.size, 22); h.writeUInt16LE(f.n.length, 26);
        const d = Buffer.alloc(46); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); h.copy(d, 6, 4, 30); d.writeUInt32LE(vi, 42); dau.push(d, f.n);
        await ghi(h); await ghi(f.n); let n = 0; if (f.b) await ghi(f.b); else for await (const p of fs.createReadStream(f.path, { highWaterMark: MB })) { n += p.length; await ghi(p); } if (!f.b && n !== f.size) throw new Error('tệp đổi giữa chừng'); vi += 30 + f.n.length + f.size;
      }
      const D = Buffer.concat(dau), z = Buffer.alloc(22); z.writeUInt32LE(0x06054b50, 0); z.writeUInt16LE(F.length, 8); z.writeUInt16LE(F.length, 10); z.writeUInt32LE(D.length, 12); z.writeUInt32LE(vi, 16); await ghi(D); s.end(z);
    } catch (e) { if (e.message !== 'đã ngắt') this.log(`[zip] ${e.message}`); s.destroy(); }
  }
}
const gioVN = ts => { const t = new Date(ts + 7 * 36e5).toISOString(); return `${ngay(ts)} ${t.slice(11, 16)}`; };
const sach = s => String(s).normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').slice(0, 150) || 'tep';
/** Đoạn chữ quanh chỗ khớp, lấy từ chữ trong tệp hoặc trong ảnh */
export const doan = (t, q) => { if (!t) return ''; const w = Kho.cau(q).match(/"([^"]+)"/)?.[1] || '', f = t.normalize('NFC'), i = f.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').indexOf(w); if (i < 0) return ''; return f.slice(Math.max(0, i - 60), Math.max(0, i - 60) + 200).replace(/\s+/g, ' '); };
/** Lấy một khung hình của video bằng ffmpeg */
const khungHinh = p => new Promise(ok => { const c = [], t = spawn('ffmpeg', ['-v', 'error', '-ss', '0.5', '-i', p, '-frames:v', '1', '-vf', 'scale=640:-2', '-f', 'mjpeg', '-'], { stdio: ['ignore', 'pipe', 'ignore'] }), h = setTimeout(() => t.kill('SIGKILL'), 20_000); t.stdout.on('data', d => c.push(d)); t.on('error', () => { clearTimeout(h); ok(null); }); t.on('close', () => { clearTimeout(h); ok(c.length ? Buffer.concat(c) : null); }); });
