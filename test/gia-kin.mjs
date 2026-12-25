// Máy chủ Zalo giả cho tin mã hoá đầu cuối: phát khoá, chuyển phiên, có điện thoại giả của người kia và của chính mình. Dùng cùng phép tính trong lib/ma-kin.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { capKhoa, giaiMa, ky, maHoa, moPhien } from '../lib/ma-kin.mjs';

export const TOI = '111', AN = '222', BINH = '333', a64 = b => Buffer.from(b).toString('base64'), t64 = s => Buffer.from(s, 'base64');
/** Một máy Zalo: có khoá riêng, biết mở phiên, mã hoá và mở tin */
export class May {
  constructor(uid, so) { Object.assign(this, { uid, so }); this.ik = capKhoa(crypto.createHash('sha256').update(`${uid}:${so}`).digest()); this.id = 100 + so; this.spk = capKhoa(); this.opk = {}; for (let i = 0; i < 5; i++) this.opk[200 + i] = capKhoa(); this.ph = {}; }
  bo() { const i = Object.keys(this.opk)[0]; return { deviceId: this.so, preKey: { iKey: { id: this.id, key: a64(this.ik.c) }, signature: a64(ky(this.ik.r, this.spk.c)), spKey: { id: this.id + 1, key: a64(this.spk.c) } }, opKeys: i ? [{ id: Number(i), key: a64(this.opk[i].c) }] : [] }; }
  ho(k) { return this.ph[k] ??= { ph: [] }; }
  mo(k, s) { return giaiMa(this.ho(k), { toi: this.ik, spk: () => this.spk, opk: i => this.opk[i], xoaOpk: i => { delete this.opk[i]; } }, s).toString('utf8'); }
  noi(k, b) { moPhien(this.ho(k), this.ik, { id: b.preKey.iKey.id, ik: t64(b.preKey.iKey.key), spk: { id: b.preKey.spKey.id, k: t64(b.preKey.spKey.key), ky: t64(b.preKey.signature) }, ...(b.opKeys?.[0] ? { opk: { id: b.opKeys[0].id, k: t64(b.opKeys[0].key) } } : {}) }); }
  ma(k, s) { return maHoa(this.ho(k), this.ik, this.id, s); }
}
/** Máy chủ giả: chỉ những lệnh app dùng */
export class ZaloKin {
  constructor({ toi = TOI, an = AN, binh = BINH } = {}) { this.toi = toi; this.may = { [`${an}.0`]: new May(an, 0), [`${binh}.0`]: new May(binh, 0), [`${binh}.2`]: new May(binh, 2), [`${toi}.0`]: new May(toi, 0) }; this.ds = [an, binh]; this.web = null; this.log = []; this.nhan = []; this.hang = { 515: [], 517: [] }; this.so = 9000; }
  /** Bộ khoá của app như Zalo phát cho máy khác: mỗi khoá dùng một lần chỉ phát một lần */
  phat() { return { ...this.web, opKeys: this.web.opKeys.splice(0, 1) }; }
  gui(kin, cmd, data) {
    this.log.push([cmd, data]); const tra = v => queueMicrotask(() => kin.khung(cmd, { data: { reqId: data.reqId, data: v } })), d = data.data;
    if (cmd === 564) tra({ err: 0, keyId: this.web?.preKey.iKey.id || 0 }); else if (cmd === 540) { this.web = { ...d.key, opKeys: [...d.key.opKeys] }; tra({ err: 0 }); } else if (cmd === 542) { this.web.opKeys.push(...d.opKeys); tra({ err: 0 }); }
    else if (cmd === 563) { const i = d.lastId ? 1 : 0; tra({ ts: 1, threads: i || !this.ds.length ? [] : [{ uid: this.ds[0], devices: [{ di: 0 }] }], uids: i ? this.ds.slice(1) : [], waitUids: [], pendingUids: [], hasMore: i ? 0 : 1, lastId: i ? '' : 'x' }); }
    else if (cmd === 541) { const l = d.uids.map(({ uid, deviceId }) => ({ uid, keys: Object.values(this.may).filter(m => m.uid === uid && (deviceId === -1 || m.so === deviceId)).map(m => m.bo()) })); if (!l.some(x => x.keys.length)) tra({ err: -2 }); else tra({ err: 0, keys: l }); }
    else if (cmd === 543) { for (const x of d.data) { const m = this.may[`${d.uidTo}.${x.deviceId}`]; m.nhanDuoc = m.mo('web', x.data); m.coWeb = true; queueMicrotask(() => kin.khung(544, { data: { eesession: [{ cmd: 544, msgId: String(++this.so), sessionData: { uidFrom: m.uid, uidTo: this.toi, deviceId: m.so, type: 1, ts: 1, data: m.ma('web', '{"subDevice":[]}') } }] } })); } tra({ err: 0 }); }
    else if (cmd === 580) { this.tatTin = d; if (this.camTat) tra({ err: -8 }); else { if (!this.liTat) this.ds = this.ds.filter(u => u !== d.destId); tra({ err: 0 }); } }
    else if (cmd === 544) { this.dap = d; tra({ err: 0 }); } else if (cmd === 545) { (this.xong ??= []).push(d.info[0]); tra({ err: 0 }); }
    else if (cmd === 515 || cmd === 517) { const l = this.hang[cmd]; this.hang[cmd] = []; const nua = Math.ceil(l.length / 2), k = cmd === 515 ? 'msgs' : 'eesession'; queueMicrotask(() => { kin.khung(cmd, { data: { [k]: l.slice(0, nua), more: l.length > nua ? 1 : 0, lastActionId: 'a1' } }); }); if (l.length > nua) this.hang[cmd] = l.slice(nua); }
    else throw new Error(`lệnh lạ ${cmd}`);
  }
}
/** Gắn máy chủ giả vào đường nối của zca-js giả: khung đi qua sendWs, khung về là gói nhị phân như Zalo thật. O.dt = điện thoại giả của test/gia-dt.mjs, trả lời lệnh lấy tin cũ. */
export function ganKin(L, z, O = {}) {
  const ws = new EventEmitter(); ws.addEventListener = (k, f) => ws.on(k, f); ws.removeEventListener = (k, f) => ws.off(k, f); ws.readyState = 1; L.ws = ws;
  const day = (cmd, v) => { const h = Buffer.alloc(4); h[0] = 1; h.writeUInt16LE(cmd, 1); ws.emit('message', { data: Buffer.concat([h, Buffer.from(JSON.stringify({ encrypt: 0, data: JSON.stringify(v) }))]) }); };
  L.sendWs = p => { if (p.cmd < 590 || p.cmd > 592) return z.gui({ khung: day }, p.cmd, p.data); O.dt?.L.sendRequest(p.cmd, 0, p.data.data).then(r => day(p.cmd, { ...r, reqId: p.data.reqId })); };
  return { day, ws, noiDt: D => { O.dt = D; D.L.on('sync_event', e => day(601, { data: { controls: [{ content: { act_type: 'transfer_sync2', act: e.act, data: JSON.stringify(e.data) } }] } })); } };
}
let dem = 0;
export const tinMa = (m, them) => ({ msgId: String(500000 + ++dem), cliMsgId: String(dem), uidFrom: m.uid, idTo: TOI, ts: String(Date.now() + 1000), msgType: 'webchat', paramsExt: { platformType: m.so }, e2ee: '{"version":1,"compat_version":1,"iid":1,"retry":0}', ...them });
