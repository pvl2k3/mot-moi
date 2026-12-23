// Tổng đài giả: ráp Zalo giả (test/gia-zalo.mjs) với máy chủ chuyển tiếng giả thành một cuộc gọi trọn vẹn, có điện thoại giả ở đầu bên kia
import { mayGia } from './gia-may.mjs';
import { DuongRieng } from '../../lib/goi-noi.mjs';

export const PHIEN = 'phien-gia-cua-tong-dai-0123456789-ABCDEFGHIJ', TOI = 111000111, KIA = 222000222;
/** Đường tiếng thật nhưng cho phép máy chủ ở 127.0.0.1 */
export const moTieng = o => { const t = new DuongRieng(o), mo = t.mo.bind(t); t.mo = x => mo({ ...x, noiBo: true, moc: { thuLai: 200, doiThem: 80 } }); return t; };
/** kieu: cách bên kia cư xử khi có cuộc gọi: 'nghe' | 'tuchoi' | 'ban' | 'khongnghe' | 'tatmay' | 'nghethang' (có tiếng mà không báo) | 'chan'. sauChuong: mili giây từ lúc đổ chuông tới lúc nghe. */
export async function tongDai(z, { kieu = 'nghe', sauChuong = 150, chia, im = false } = {}) {
  const M = await mayGia({ phien: chia || PHIEN, uidKia: KIA, ve: 4242, im }), M2 = await mayGia({ phien: PHIEN, uidKia: KIA, ve: 4343, tre: 60, im }), T = { kieu, M, M2, viec: [], dem: v => T.viec.filter(x => x[0] === v).length, p: v => T.viec.findLast(x => x[0] === v)?.[1], sauChuong };
  const W = z.L.ws, kia = (so, act, them = {}) => W.goi(act, { callId: String(so), ts: String(Date.now()), ...them });
  z.S.tongDai = (v, p) => {
    T.viec.push([v, p]); if (T.loi?.[v]) throw Object.assign(new Error(T.loi[v]), { ma: 114, v: null });
    if (v === 'requestcall') return T.kieu === 'chan' ? { status: 5 } : { status: 0, sessId: PHIEN, fromId: TOI, toId: KIA, servers: [{ rtpaddr: M2.dc, rtcpaddr: M2.dc }, { rtpaddr: M.dc, rtcpaddr: M.dc }], zrtc_config: chia ? JSON.stringify({ srtpKey: chia }) : '{}' };
    if (v === 'request') { if (T.kieu === 'tatmay') return ''; setTimeout(() => { if (T.kieu === 'ban') return kia(p.callId, 'busy'); kia(p.callId, 'ring_ring'); kia(p.callId, 'ring_ring'); if (T.kieu === 'khongnghe') return; setTimeout(() => { if (T.kieu === 'tuchoi') return kia(p.callId, 'answer', { status: 3, params: '{}' }); if (T.kieu !== 'nghethang') kia(p.callId, 'answer', { status: 0, params: JSON.stringify({ rtpSerIp: M2.dc, extendData: '{}' }) }); (T.kieu === 'nghethang' ? M : M2).noi(440, 0.3); }, T.sauChuong); }, 30); }
    return '';
  };
  /** Người kia gọi tới mình */
  T.goiToi = (so, { uid = '40001', video = false, them = {}, ts = Date.now() } = {}) => W.goi('request', { callId: so, uidN: uid, uidFrom: KIA, uidTo: TOI, session: PHIEN, rtpAddress: M.dc, rtcpAddress: M.dc, ts, params: JSON.stringify({ Dname: 'Người Kia', avatar: '', extendData: JSON.stringify({ callType: video ? 1 : 0 }), zrtc_config: chia ? { srtpKey: chia } : {} }), ...them });
  T.kia = kia; T.dong = () => { M.dong(); M2.dong(); }; return T;
}
