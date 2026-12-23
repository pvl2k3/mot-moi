// Điện thoại giả cho việc lấy tin cũ: nhận lệnh 590, 591, 592 như máy chủ Zalo rồi đẩy tin lên như app Zalo trên điện thoại.
// Có thư mục MM_ZWEB (index.html, worker.js, z.wasm lấy từ chat.zalo.me) thì mã hoá bằng đúng bộ của Zalo, không có thì dùng bộ giả.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { dungMa } from '../lib/dongbo.mjs';

export const WEB = process.env.MM_ZWEB || '';
const doc = f => fs.readFileSync(path.join(WEB, f)), noi = (...l) => Buffer.concat(l.map(x => Buffer.from(x)));
/* bộ mã giả: khoá phiên trộn từ hai khoá, có mã kiểm để sửa một byte là hỏng */
const bam = (...l) => crypto.createHash('sha256').update(noi(...l)).digest(), dong = (b, k) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), d = noi(c.update(b), c.final()); return noi(iv, c.getAuthTag(), d); }, moK = (b, k) => { try { const c = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); c.setAuthTag(b.subarray(12, 28)); return new Uint8Array(noi(c.update(b.subarray(28)), c.final())); } catch { throw Object.assign(new Error('giải mã hỏng'), { code: 'ma' }); } };
export const maGia = () => ({ ten: 'giả', lai: maGia, capKhoa: () => { const r = crypto.randomBytes(32); return { rieng: new Uint8Array(r), chung: new Uint8Array(noi([5], r)) }; }, moDau: (b, ik, ek) => { const k = bam(ik.rieng, ek.rieng); return { chu: moK(b, k), phien: new Uint8Array(k) }; }, moTin: (b, k) => moK(b, k) });
const thatMa = () => { const Z = dungMa(doc('z.wasm')), ph = Z.capKhoa(); return (chu, ik, ek) => { const h = Z.chay(r => Z.w.zprotoSync2CreateMetadataCipher(r, ...Z.vao([chu, ph.chung, ph.rieng, ik, ek]), 0, 0)), dau = Z.doc('zprotosyncmetadataencrypted_ciphertext', h), k = Z.doc('zprotosyncmetadataencrypted_sessionRecord', h); return { dau, tin: b => Z.doc('zprotosyncmessageencrypted_ciphertext', Z.chay(r => Z.w.zprotoSync2EncryptMessage(r, ...Z.vao([b, k])))) }; }; };
const giaMa = () => (chu, ik, ek) => { const k = bam(ik.subarray(1), ek.subarray(1)); return { dau: dong(chu, k), tin: b => dong(b, k) }; };

/* protobuf, chỉ phần cần */
const vi = n => { let v = BigInt.asUintN(64, BigInt(n)); const l = []; do { l.push(Number(v & 127n) | (v > 127n ? 128 : 0)); v >>= 7n; } while (v); return Buffer.from(l); }, so = (f, n) => noi(vi(f * 8), vi(n)), chu = (f, b) => { const d = Buffer.from(b); return noi(vi(f * 8 + 2), vi(d.length), d); };
const goiTin = t => noi(chu(1, t.ai), so(2, t.cli || 1), so(3, 3), so(4, t.loai || 1), so(5, t.ts), so(6, t.id), chu(7, t.chu || ''), ...(t.anh || t.trich ? [chu(8, noi(...(t.anh ? [chu(1, noi(chu(5, t.anh.title || ''), chu(6, t.anh.href), chu(7, t.anh.thumb || ''), chu(4, t.anh.params || '{}'), so(9, 3)))] : []), ...(t.trich ? [chu(4, noi(chu(2, t.trich.ai), so(3, t.ts - 1000), chu(4, t.trich.ten), so(6, t.trich.id), chu(7, t.trich.chu)))] : [])))] : []), so(99, 7));
export const goiCuoc = l => noi(so(1, 1), ...l.map(c => chu(2, noi(chu(1, c.id), so(2, c.nhom ? 2 : 1), so(3, 1), so(4, c.tin.at(-1).ts), so(5, c.tin.at(-1).id), so(6, 1)))));
export const goiKhuc = l => noi(so(1, 1), ...l.map(c => chu(2, noi(chu(1, `${c.nhom ? 'group' : 'oneone'}/${c.id}`), ...c.tin.map(t => chu(2, goiTin(t)))))));

/**
 * cuoc: [{ id (mã che), nhom, tin: [{ id, ai, ts, chu, loai, anh, trich }] }]. that: { mã che: mã thật }.
 * kich(lệnh 590 thứ mấy, đẩy): chọn điện thoại làm gì; mặc định hỏi rồi đồng ý rồi gửi.
 */
export function dienThoai({ cuoc, that, kich, moiGoi = 40 }) {
  const L = new EventEmitter(), tep = new Map(), lenh = [], khoa = (WEB ? thatMa : giaMa)(), NG = ms => new Promise(r => setTimeout(r, ms)); let stt = 0, soTep = 0;
  const cat = l => noi(...l.map(b => { const n = Buffer.alloc(4); n.writeUInt32LE(b.length); return noi(n, b); })), treo = b => { const u = `https://dongbo.zalo.test/${++soTep}.bin`; tep.set(u, b); return u; };
  const D = { L, tep, lenh, treo, hoi: 0,
    day: (syncId, act, data) => L.emit('sync_event', { act, data: { syncId, ...data } }), tt: (o, s) => D.day(o.syncId, 'transfer_status', { status: s }),
    /** Đẩy các gói của một yêu cầu. hong(số gói) trả 'loi' thì báo hỏng, 'ma' thì sửa một byte. */
    async gui(o, { hong = () => '', ngung = Infinity } = {}) {
      const ik = new Uint8Array(Buffer.from(o.ik, 'base64')), ek = new Uint8Array(Buffer.from(o.ek, 'base64')), nen = b => zlib.zstdCompressSync(b), tu = o.req.queries, l = [];
      if (o.req.type === 'conversation') for (let i = 0; i < cuoc.length; i += moiGoi) l.push(goiCuoc(cuoc.slice(i, i + moiGoi).filter(c => c.tin.at(-1).ts >= tu[0].from)));
      else for (const q of tu) { const c = cuoc.find(c => `${c.nhom ? 'group' : 'oneone'}/${c.id}` === q.partition), t = c.tin.filter(t => t.ts >= q.from && t.ts <= q.to); for (let i = 0; i < t.length; i += moiGoi) l.push(goiKhuc([{ ...c, tin: t.slice(i, i + moiGoi) }])); }
      const K = khoa(nen(l[0] || Buffer.alloc(0)), ik, ek), goi = [{ batchType: 2, b: cat([K.dau]) }, ...l.slice(1).map(x => ({ batchType: 1, b: cat([K.tin(nen(x))]) }))];
      // cố ý gửi lộn thứ tự: gói đầu mang khoá có thể tới sau
      const thu = goi.map((g, idx) => ({ ...g, idx })).sort((a, b) => (a.idx % 2) - (b.idx % 2) || b.idx - a.idx); let n = 0;
      for (const g of thu) { if (n++ >= ngung) return; const h = hong(g.idx, o); if (h === 'loi') D.day(o.syncId, 'transfer_error', { idx: g.idx, isLast: g.idx === goi.length - 1, batchType: g.batchType, errorCode: 701 }); else { if (h === 'ma') g.b[60] ^= 1; D.day(o.syncId, 'upload_batch', { idx: g.idx, isLast: g.idx === goi.length - 1, batchType: g.batchType, err: 0, msgUrl: treo(g.b) }); } await NG(1); }
    },
  };
  L.sendRequest = async (cmd, sub, data) => {
    lenh.push([cmd, structuredClone(data)]); await NG(1); if (D.dut) throw new Error('Listener is not connected'); if (cmd === 590) { if (D.ma) return { code: D.ma, message: 'x', data: {} }; const n = stt++; setTimeout(async () => { if (kich) return kich(n, data, D); D.tt(data, 1); if (!n) { D.tt(data, 3); await NG(5); } D.tt(data, n ? 5 : 4); await D.gui(data); }, 2); } if (cmd === 592) D.goi?.(data); return { code: 0, message: '', data: {} };
  };
  D.api = { listener: L, decryptGlobalID: async l => { D.hoi++; if (l.length > 50) throw new Error('quá 50 mã'); return { data: Object.fromEntries(l.filter(x => that[x]).map(x => [x, that[x]])) }; } };
  D.fetchFn = async u => { u = String(u); const T = { 'https://chat.zalo.me/': 'index.html' }; if (tep.has(u)) return new Response(tep.get(u)); if (WEB && u.startsWith('https://chat.zalo.me/')) return new Response(doc(T[u] || (u.endsWith('.wasm') ? 'z.wasm' : 'worker.js'))); return new Response('', { status: 404 }); };
  D.tuy = { fetchFn: D.fetchFn, ...(WEB ? {} : { ma: maGia() }) }; return D;
}
