// Bóc chữ từ PDF, Excel, Word, PowerPoint. Chạy trong tiến trình con riêng, có giới hạn bộ nhớ và thời gian,
// vì tệp do người ngoài gửi tới: tệp hỏng hay cố tình quá nặng cũng không làm app chết theo.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LON = 60 * 1048576, TOI = 200_000, FILE = fileURLToPath(import.meta.url);
export const bocDuoc = ten => /\.(pdf|xlsx|xlsm|docx|pptx|txt|csv)$/i.test(ten || '');

/** Đọc các phần trong file zip (định dạng của Office) mà không cần thư viện */
export function moZip(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('không phải zip');
  const n = b.readUInt16LE(e + 10), o = new Map(); let p = b.readUInt32LE(e + 16);
  for (let i = 0; i < n && b.readUInt32LE(p) === 0x02014b50; i++) {
    const kieu = b.readUInt16LE(p + 10), nen = b.readUInt32LE(p + 20), l = b.readUInt16LE(p + 28), h = b.readUInt32LE(p + 42), ten = b.toString('utf8', p + 46, p + 46 + l);
    o.set(ten, () => { const d = h + 30 + b.readUInt16LE(h + 26) + b.readUInt16LE(h + 28), z = b.subarray(d, d + nen); return (kieu ? zlib.inflateRawSync(z, { maxOutputLength: LON }) : z).toString('utf8'); });
    p += 46 + l + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return o;
}
const xml = s => s.replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (a, k) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[k.toLowerCase()] ?? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1)))));
const so = t => Number(/(\d+)\.xml$/.exec(t)?.[1] || 0);
function office(b, ext) {
  const z = moZip(b), lay = re => [...z.keys()].filter(k => re.test(k)).sort((a, c) => so(a) - so(c));
  if (ext === '.docx') return xml(z.get('word/document.xml')().replace(/<\/w:p>\s*<\/w:tc>/g, ' | ').replace(/<\/w:(p|tr)>/g, '\n'));
  if (ext === '.pptx') return lay(/^ppt\/slides\/slide\d+\.xml$/).map(k => xml(z.get(k)().replace(/<\/a:p>/g, '\n'))).join('\n');
  // <rPh> là phiên âm, bỏ đi để không lẫn vào chữ trong ô
  const ss = z.has('xl/sharedStrings.xml') ? [...z.get('xl/sharedStrings.xml')().matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => xml(m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, ''))) : [], ten = z.has('xl/workbook.xml') ? [...z.get('xl/workbook.xml')().matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g)].map(m => xml(m[1])) : [];
  const out = []; let dai = 0;
  for (const [i, k] of lay(/^xl\/worksheets\/sheet\d+\.xml$/).entries()) {
    out.push(`[Sheet ${ten[i] || i + 1}]`);
    for (const [, r] of z.get(k)().matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const o = []; for (const [, a, t] of r.replace(/<c\b[^>]*\/>/g, '').matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) { const v = /<v>([\s\S]*?)<\/v>/.exec(t)?.[1]; const x = /t="s"/.test(a) ? ss[Number(v)] : v !== undefined ? xml(v) : xml(/<is>([\s\S]*?)<\/is>/.exec(t)?.[1] || ''); if (x?.trim()) o.push(x.trim()); }
      if (o.length) { const l = o.join(' | '); out.push(l); dai += l.length; if (dai > TOI) return out.join('\n'); }
    }
  }
  return out.join('\n');
}
async function boc(f) {
  const ext = path.extname(f).toLowerCase(), b = fs.readFileSync(f);
  if (ext === '.pdf') { const { extractText, getDocumentProxy } = await import('unpdf'), d = await getDocumentProxy(new Uint8Array(b)), t = await extractText(d, { mergePages: false }); return t.text.map((s, i) => (t.text.length > 1 ? `[Trang ${i + 1}] ` : '') + s).join('\n'); }
  if (ext === '.txt' || ext === '.csv') return b.toString('utf8');
  return office(b, ext === '.xlsm' ? '.xlsx' : ext);
}
export const gonChu = s => s.normalize('NFC').replace(/\u0000/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim().slice(0, TOI);

/** Trả chữ trong tệp, hoặc '' nếu không có chữ (bản scan), hoặc null nếu không đọc được */
export const bocChu = (f, han = 45_000) => new Promise(ok => {
  const p = spawn(process.execPath, ['--no-warnings', '--max-old-space-size=400', FILE, f], { env: { PATH: process.env.PATH }, stdio: ['ignore', 'pipe', 'ignore'] }), o = []; const t = setTimeout(() => p.kill('SIGKILL'), han);
  p.stdout.on('data', d => o.push(d)); p.on('error', () => { clearTimeout(t); ok(null); }); p.on('close', c => { clearTimeout(t); ok(c === 0 ? Buffer.concat(o).toString('utf8') : null); });
});
if (process.argv[1] && fs.realpathSync(process.argv[1]) === FILE) boc(process.argv[2]).then(s => { process.stdout.write(gonChu(s)); }, () => { process.exitCode = 1; });
