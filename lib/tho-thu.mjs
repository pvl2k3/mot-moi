// Đọc thư ở luồng riêng: tách thư thô thành từng phần, lọc trang HTML. Thư lạ cố ý viết cho nặng thì chỉ luồng này chậm, app vẫn chạy.
// Quá giờ hay sập thì bỏ luồng đó, thư vẫn được ghi lại bằng phần đầu thư. Thư nhỏ đọc luôn tại chỗ cho nhẹ máy.
import { createHash } from 'node:crypto';
import v8 from 'node:v8';
import { parentPort, Worker, workerData } from 'node:worker_threads';
import { chuThu, locThu } from './loc-thu.mjs';

const MB = 1048576, NHO = 65_536, NHO_LOC = 200_000;
/** Ghi thay cho nội dung khi không đọc nổi một thư */
export const KHONG_DOC = 'Không đọc được nội dung thư này. Thư vẫn còn nguyên trong hộp mail gốc.';
const DAU = /^(from|to|cc|subject|date|message-id|mime-version|content-[a-z-]+|received|return-path|reply-to|references|in-reply-to|delivered-to|x-[\w-]+)[ \t]*:/i, LA = /^(?![\x21-\x39\x3b-\x7e]*[ \t]*:|From )/;
/** Dòng lạc giữa đầu thư (tiêu đề bẻ dòng sai, dấu ">From" của hộp thư cũ): mailparser từ bản 3.15.10 coi đó là hết đầu thư, cả thư lẫn tệp kèm thành một đống chữ thô.
    Dưới nó mà còn dòng đầu thư thật thì gắn tên cho nó để đọc tiếp được như trước. */
const vaDau = b => {
  const la = []; let cho = []; for (let a = 0, z; a < Math.min(b.length, MB); a = z + 1) { z = b.indexOf(10, a); if (z < 0) z = b.length; const e = b[z - 1] === 13 ? z - 1 : z; if (e <= a) break; if (b[a] === 32 || b[a] === 9) continue; const s = b.latin1Slice(a, Math.min(e, a + 200)); if (DAU.test(s)) { la.push(...cho); cho = []; } else if (LA.test(s)) cho.push(a); }
  return la.length ? Buffer.concat([b.subarray(0, la[0]), ...la.flatMap((a, i) => [Buffer.from('x-dong-lac: '), b.subarray(a, la[i + 1])])]) : b;
};
const phan = async b => (await import('mailparser')).simpleParser(vaDau(b), { skipImageLinks: true, skipTextToHtml: true, skipHtmlToText: true, maxHtmlLengthToParse: 3 * MB });
const cat = (s, n) => (typeof s === 'string' && s.length > n ? s.slice(0, n) : s), ten = s => (s?.length > 500 ? `${s.slice(0, 400)}${s.slice(-60)}` /* đuôi tệp nằm ở cuối */ : s);
/** Tên viết sai khuôn (có @ mà không đặt trong ngoặc kép, có chữ sau địa chỉ) thì thư viện bản mới để địa chỉ nằm lẫn trong tên. Không lấy ra thì thư không có người gửi, không trả lời được. */
const moDc = v => { const m = !v.address && /^([^<>]*)<\s*(?:mailto:)?([^<>\s@]+@[^<>\s@]+)>([^<>]*)$/i.exec(v.name || ''); return m ? { name: `${m[1]} ${m[3]}`.replace(/"/g, '').replace(/\s+/g, ' ').trim(), address: m[2] } : v; };
/** Chỉ giữ những phần app dùng tới, và chặn bề dài: đầu thư có thể ghi cả trăm nghìn người nhận hay mã thư */
const gon = (p, b, html = String(p.html || '')) => {
  const H = p.headers, dc = l => l && { value: [].concat(l).flatMap(o => o.value || []).map(moDc).filter(v => v.address).slice(0, 30).map(v => ({ address: cat(v.address, 1000) })) }, mot = l => l && { value: (l.value || []).slice(0, 1).map(moDc).map(v => ({ name: cat(v.name, 300), address: cat(v.address, 1000) })) };
  const ma = p.messageId && p.messageId.length <= 1000 ? p.messageId : `<${createHash('sha1').update(b).digest('hex')}@khong-ma>`, R = [].concat(p.references || []).filter(r => r.length <= 1000), list = !!H.get('list') || H.has('list-unsubscribe');
  return {
    messageId: ma, references: R.length > 200 ? [R[0], ...R.slice(-199)] : R, inReplyTo: p.inReplyTo?.length <= 1000 ? p.inReplyTo : undefined, from: mot(p.from), to: dc(p.to), cc: dc(p.cc), bcc: dc(p.bcc), replyTo: mot(p.replyTo), subject: cat(p.subject, 2000), date: p.date,
    headers: new Map([['x-mot-moi', cat(H.get('x-mot-moi'), 1000)], ['list', list]]), chu: chuThu(p.text, html), html: html.slice(0, 3 * MB),
    // that: tệp đính kèm thật. Hình nằm lẫn trong bố cục thư (chữ ký, ảnh chụp dán vào) thì không tính, nó hiện ngay trong thư.
    attachments: (p.attachments || []).map(a => ({ filename: ten(a.filename), contentType: cat(a.contentType, 200), size: a.size, cid: cat(a.cid, 1000), content: a.content, that: !(a.related && a.contentDisposition !== 'attachment' && (!a.cid || html.includes(a.cid))) })),
  };
};
const tach = async b => gon(await phan(b), b);
const CAN = /^(from|to|cc|bcc|reply-to|subject|date|message-id|references|in-reply-to|list-[a-z-]+|x-mot-moi)[ \t]*:/i;
/** Thư không đọc nổi: chỉ nhặt mấy dòng cần ở đầu thư, cắt dòng quá dài, để thư vẫn có người gửi, tiêu đề, ngày và đúng mã của nó */
const dauThu = async b => {
  const L = [], het = Math.min(b.length, 4 * MB); let co = false, n = 0;
  for (let a = 0, z; a < het && L.length < 2000; a = z + 1) {
    z = b.indexOf(10, a); if (z < 0 || z > het) z = het; const e = b[z - 1] === 13 ? z - 1 : z; if (e <= a) { if (L.length) break; continue; } // dòng trống là hết đầu thư
    if (b[a] === 32 || b[a] === 9) { if (co && (n += e - a) < 20_000) L.push(b.latin1Slice(a, e)); continue; } if ((co = CAN.test(b.latin1Slice(a, Math.min(e, a + 40))))) { L.push(b.latin1Slice(a, Math.min(e, a + 20_000))); n = e - a; }
  }
  const p = await phan(Buffer.from(`${L.join('\r\n')}\r\n\r\n`, 'latin1')).catch(() => ({ headers: new Map() })); return { ...gon(p, b), chu: KHONG_DOC, html: '', attachments: [], hong: true };
};

if (workerData?.docThu && parentPort) {
  const no = () => v8.getHeapStatistics().total_heap_size > 150 * MB; // vừa làm một thư quá nặng: luồng này ôm nhiều bộ nhớ, trả lại ngay thì hơn
  parentPort.on('message', async ({ v, d, o }) => {
    try {
      if (v === 'loc') return parentPort.postMessage({ ra: locThu(d, o), no: no() }); const ra = await tach(Buffer.from(d.buffer, d.byteOffset, d.length)), chuyen = [];
      for (const a of ra.attachments) if (a.content) { const c = a.content; a.content = c.byteLength === c.buffer.byteLength ? new Uint8Array(c.buffer) : new Uint8Array(c); chuyen.push(a.content.buffer); } parentPort.postMessage({ ra, no: no() }, [...new Set(chuyen)]);
    } catch (e) { parentPort.postMessage({ loi: String(e?.message || e).slice(0, 300) }); }
  }); parentPort.postMessage({ san: 1 });
}

/** Một luồng làm lần lượt từng việc, thư đang mở xem được làm trước. Bộ nhớ có mức, rảnh một phút hoặc vừa gặp thư quá nặng thì tắt cho nhẹ máy. */
const tho = new class {
  hang = []; dang = false; l = null;
  mo() {
    const w = new Worker(new URL(import.meta.url), { workerData: { docThu: 1 }, execArgv: ['--no-warnings'], resourceLimits: { maxOldGenerationSizeMb: 512 } }), hong = new Promise((_, ko) => { w.once('error', ko); w.once('exit', () => ko(new Error('luồng đọc thư dừng giữa chừng'))); }), l = { w, hong };
    hong.catch(() => { if (this.l === l) this.l = null; }); return l;
  }
  tat() { const l = this.l; this.l = null; l?.w.terminate(); }
  lam(d, han, chuyen = []) { return new Promise((ok, ko) => { this.hang[d.v === 'loc' ? 'unshift' : 'push']({ d, han, chuyen, ok, ko }); this.chay(); }); }
  async chay() {
    if (this.dang) return; this.dang = true; clearTimeout(this.nghi);
    while (this.hang.length) {
      const c = this.hang.shift(); let han, l = this.l, san = !!l; const cho = ms => Promise.race([l.hong, new Promise(ok => l.w.once('message', ok)), new Promise((_, ko) => { han = setTimeout(() => ko(new Error(`quá ${Math.round(ms / 1000)} giây chưa đọc xong`)), ms); })]).finally(() => clearTimeout(han));
      try { if (!l) { l = this.l = this.mo(); await cho(60_000); san = true; } l.w.ref(); l.w.postMessage(c.d, c.chuyen); const k = await cho(c.han); if (k.no) this.tat(); if (k.loi) c.ko(new Error(k.loi)); else c.ok(k.ra); } catch (e) { this.l = null; l?.w.terminate(); c.ko(Object.assign(e, san ? { sap: true } : { khongMo: true })); }
    }
    this.dang = false; this.l?.w.unref(); this.nghi = setTimeout(() => this.tat(), 60_000); this.nghi.unref();
  }
}();

/** Đọc một thư thô. Không bao giờ ném lỗi: đọc không nổi thì trả phần đầu thư, có hong và vi (lý do). */
export async function docThu(b, { han = 20_000 + b.length / 1000, nho = NHO } = {}) {
  let vi; for (let lan = 0; lan < 2; lan++) try {
    if (b.length <= nho) return await tach(b); const d = new Uint8Array(b), p = await tho.lam({ v: 'doc', d }, han, [d.buffer]); for (const a of p.attachments) if (a.content) a.content = Buffer.from(a.content.buffer, a.content.byteOffset, a.content.length); return p;
  } catch (e) { vi = e; if (e.khongMo) nho = Infinity; else if (!e.sap) break; } // máy không cho mở luồng thì đọc tại chỗ; luồng sập thì thử thêm đúng một lần, phòng lúc máy đang quá tải
  return Object.assign(await dauThu(b), { vi: String(vi?.message || vi) });
}
/** Lọc trang của một thư. Trang to thì làm ở luồng riêng. */
export async function trangThu(html, o, { han = 30_000, nho = NHO_LOC } = {}) { if (html.length > nho) try { return await tho.lam({ v: 'loc', d: html, o }, han); } catch (e) { if (!e.khongMo) throw e; } return locThu(html, o); }
