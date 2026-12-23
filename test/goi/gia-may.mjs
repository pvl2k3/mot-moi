// Máy chủ chuyển tiếng giả của Zalo và điện thoại giả ở đầu bên kia, dùng để thử cuộc gọi mà không đụng tới người thật
import dgram from 'node:dgram';
import { createDecoder, createEncoder } from 'libopus-wasm';
import { TheoDoi, dauRtp, dongTieng, goiSR, goiSDES, moTieng, taoKhoa } from '../../lib/goi-ma.mjs';

export const HZ = 16000, KHUNG = 320;
/** Độ to của một nốt trong đoạn tiếng (Goertzel), 0 tới khoảng 1 */
export const not = (p, hz, tu = 0, den = p.length) => { const w = 2 * Math.PI * hz / HZ, c = 2 * Math.cos(w); let a = 0, b = 0; for (let i = tu; i < den; i++) { const x = p[i] / 32768 + c * a - b; b = a; a = x; } return 2 * Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) / (den - tu); };
export const song = (hz, i, to = 0.4) => { const p = new Int16Array(KHUNG); for (let k = 0; k < KHUNG; k++) p[k] = Math.round(to * 32767 * Math.sin(2 * Math.PI * hz * (i * KHUNG + k) / HZ)); return p; };

/** im: không trả lời. tuChoi: trả mã lỗi. tre: mili giây trước khi trả lời. chiaKia: khoá mà điện thoại bên kia dùng (mặc định là mã phiên). mat(i): gói thứ i của bên kia có mất không. */
export async function mayGia({ phien, uidKia, ve = 0x1234, im = false, tuChoi = 0, tre = 0, chiaKia = phien, mat = () => false, dao = false } = {}) {
  const s = dgram.createSocket('udp4'), M = { xin: [], ping: 0, het: [], chuyen: [], bao: [], nghe: [], la: 0, tieng: 0 }; await new Promise(r => s.bind(0, '127.0.0.1', r)); const khoa = taoKhoa(chiaKia), khoaMinh = taoKhoa(phien); let khach = null, giai = await createDecoder({ sampleRate: HZ, channels: 1 }), ma = await createEncoder({ sampleRate: HZ, channels: 1, bitrate: 32000, fec: true, packetLossPercent: 20 }); M.doiKhoa = null;
  s.on('message', (b, r) => {
    khach = r; const gui = x => s.send(x, r.port, r.address);
    if (b[0] === 1) {
      const lenh = b.readUInt16LE(18), n = b.readUInt32LE(10); if (lenh === 11 || lenh === 12) { M.xin.push({ lenh, uid: n, so: b.readUInt32LE(21), ho: b.readUInt32LE(25), phien: b.toString('utf8', 31) }); if (im) return; const d = Buffer.from(`${r.address}|${r.port}`), h = Buffer.concat([b.subarray(0, 21), Buffer.alloc(14), d]); h[0] = 2; h.writeUInt32LE(tuChoi, 21); h.writeUInt32LE(b.readUInt32LE(21), 25); h.writeUInt32LE(ve, 29); h.writeUInt16LE(d.length, 33); setTimeout(gui, tre, tuChoi ? h.subarray(0, 25) : h); return; }
      if (b.readUInt32LE(14) !== ve) { M.la++; return; } if (lenh === 2) M.ping++; else if (lenh === 3) M.het.push(b.readUInt32LE(21)); else if (lenh === 32) M.chuyen.push([b[20], b.subarray(21)]); return;
    }
    if (b.length > 5 && b.readUInt32LE(1) !== ve) { M.la++; return; } if (b[0] === 5) { M.bao.push(b.subarray(5)); return; } if (b[0] !== 3) return;
    let roc = M.roc || 0; const seq = b.readUInt16BE(7); if (M.cuoi > 0xf000 && seq < 0x1000) roc = M.roc = roc + 1; const p = moTieng(M.khoaNghe || khoaMinh, b.subarray(5), roc); if (!p) { M.la++; return; } M.cuoi = seq; M.tieng++; M.nghe.push(...giai.decode(p.than)); if (M.nghe.length > HZ * 60) M.nghe.splice(0, HZ * 10);
  });
  let seq = 65500, roc = 0, ts = 7, tw = 65400, i = 0, hen = null; const doi = [], T = new TheoDoi(uidKia);
  M.gui = pcm => { if (!khach) return; const o = Buffer.from(ma.encode(pcm)), b = Buffer.concat([Buffer.from([4]), dongTieng(khoa, dauRtp(seq, ts, uidKia, tw), o, seq, uidKia, roc)]); const k = i++; seq = (seq + 1) & 0xffff; if (!seq) roc++; ts += KHUNG; tw = (tw + 1) & 0xffff; if (mat(k)) return; if (dao && k % 7 === 3) { doi.push(b); return; } s.send(b, khach.port, khach.address); while (doi.length) s.send(doi.pop(), khach.port, khach.address); };
  /** Điện thoại bên kia nói một nốt liên tục. ghi: 'off' để im */
  M.noi = (hz, to) => { clearInterval(hen); let t0 = performance.now(), n = 0; hen = setInterval(() => { for (const can = Math.floor((performance.now() - t0) / 20); n < can; n++) { M.gui(song(hz, n, to)); if (n % 50 === 49) s.send(Buffer.concat([Buffer.from([5, 0, 0, 0, 0]), goiSR(uidKia, Date.now(), ts, i, 0), goiSDES(uidKia)]), khach.port, khach.address); } }, 5); };
  M.thoi = () => clearInterval(hen); M.dc = `127.0.0.1:${s.address().port}`; M.guiThang = b => s.send(b, khach.port, khach.address); M.T = T; M.dong = () => { clearInterval(hen); ma.free(); giai.free(); s.close(); }; return M;
}
