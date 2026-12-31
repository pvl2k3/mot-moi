// Báo gọi, đổ chuông, nghe và tắt cuộc gọi thoại 1-1 của Zalo bằng phiên Zalo Web mà zca-js đang giữ. Phần tiếng nằm ở goi-noi.mjs.
// Đường gọi và tham số theo hai dự án mã mở zcall-web và zalo-for-linux (BSD-3), ghi trong tệp NOTICE. Zalo không công bố chuẩn này nên có thể đổi bất cứ lúc nào.
import { createDecipheriv, randomInt } from 'node:crypto';
import { EventEmitter } from 'node:events';

const J = JSON.stringify, noiBo = ten => import(new URL(ten, import.meta.resolve('zca-js')));
/** Tiếng Opus 16 kHz, khung 20 mili giây, kiểu ghi của chính Zalo */
export const TIENG = '[{"dynamicFptime":0,"frmPtime":20,"name":"opus/16000/1","payload":112}]\n', TRONG = '[]\n';
/** Zalo xếp tên theo thứ tự chữ cái và có dấu xuống dòng ở cuối */
const xepJ = o => { const x = v => (Array.isArray(v) ? v.map(x) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, x(v[k])])) : v); return `${J(x(o))}\n`; };
/** Phần mô tả khả năng của máy mình gửi cho bên kia */
export function khaNang(may, diaChi, { video = false, ...them } = {}) {
  const m = /^(\d+(?:\.\d+){3})\|(\d+)$/.exec(diaChi || ''); return xepJ({ callType: video ? 1 : 0, fecTP: 0, gccAudio: 1, gccEarlyCall: 0, gccMode: 1, gccSVLR: 1, maxFT: 60, newZrtc: 1, p2p: m ? [{ ip: m[1], port: Number(m[2]), type: 1 }] : [], packetMode: 2, platform: 2, sP2P: 0, serverAddr: [{ rtcp: may.rtcpaddr, rtcpIPv6: '', rtp: may.rtpaddr, rtpIPv6: '', tpType: 0 }], spTcp: 1, srtcp: 0, srtpMode: 1, supportCallBusy: 1, supportHevcDecode: 0, tpType: 0, video: { codec: [{ name: 'h264', payload: 97 }] }, ...them });
}
export const doc = v => { if (v && typeof v === 'object') return v; if (typeof v !== 'string' || !v.trim()) return {}; for (const s of [v, `{${v}}`]) try { const o = JSON.parse(s); if (o && typeof o === 'object') return o; } catch { /* thử cách sau */ } return {}; };
/** Khoá tiếng Zalo cấp riêng cho cuộc gọi, nếu có và đủ dài */
export const khoaRieng = z => { const k = doc(z).srtpKey; return typeof k === 'string' && k.length >= 30 && k.length <= 512 ? k : undefined; };

/** Gắn việc gọi vào đường nối của zca-js: api.mmGoi({ viec, p }) */
export function themGoi(api) {
  if (typeof api?.custom !== 'function' || typeof api.mmGoi === 'function') return api;
  api.custom('mmGoi', async ({ ctx, utils, props: { viec, p } }) => {
    const goc = api.zpwServiceMap?.voice_call?.[0] || 'https://voicecall-wpa.chat.zalo.me', params = utils.encodeAES(J(['answer', 'conf'].includes(viec) ? p : { ...p, imei: ctx.imei })); if (!params) throw new Error('Không mã hoá được yêu cầu gọi');
    const d = await utils.resolve(await utils.request(utils.makeURL(`${goc}/api/voicecall/${viec}`, { params }), { method: 'GET', signal: AbortSignal.timeout(15_000) })); if (typeof d !== 'string') return d ?? {}; const o = doc(d); if (Object.keys(o).length) return o;
    try { const k = Buffer.from(ctx.secretKey, 'base64'), c = createDecipheriv(`aes-${k.length * 8}-cbc`, k, Buffer.alloc(16)); return doc(Buffer.concat([c.update(decodeURIComponent(d), 'base64'), c.final()]).toString('utf8')); } catch { return {}; }
  }); return api;
}
/** Nghe sự kiện cuộc gọi. zca-js bỏ qua loại này nên app đọc thêm trên cùng đường nối. bao({ viec, so, d, p, ts }): d là phần chính, p là phần params đã mở. */
export function ngheGoi(api, bao, log = () => {}) {
  const L = api.listener, thay = new Set(), da = new WeakSet(); let mo = null; const nhan = async ev => {
    try {
      const b = ev.data; if (!Buffer.isBuffer(b) || b.length < 5 || b[0] !== 1 || b[3] !== 0) return; const lenh = b.readUInt16LE(1); if (lenh !== 601 && lenh !== 602) return; mo ??= (await noiBo('./utils.js')).decodeEventData;
      const v = (await mo(JSON.parse(b.toString('utf8', 4)), L.cipherKey))?.data, l = lenh === 601 ? (v?.controls || []).map(c => c?.content) : v?.actions || [];
      for (const c of l) {
        if (c?.act_type !== 'voip') continue; const d = doc(c.data), p = doc(d.params), so = String(d.callId ?? d.id ?? ''), t = Number(d.ts) || 0, ts = t && t < 1e11 ? t * 1000 : t, k = `${c.act}:${so}:${d.ts ?? ''}`; if (!/^\d{1,10}$/.test(so)) { log(`[gọi] sự kiện ${c.act} không có số cuộc gọi`); continue; }
        if (thay.has(k)) continue; thay.add(k); if (thay.size > 300) thay.delete(thay.values().next().value); if (ts && Date.now() - ts > 120_000) continue; log(`[gọi] Zalo báo ${String(c.act).slice(0, 40)}, cuộc ${so}, lệnh ${lenh}, mã ${Number(d.status ?? p.status ?? NaN)}, có ${[...Object.keys(d), ...Object.keys(p).map(k => `params.${k}`)].join(' ').slice(0, 400)}`); bao({ viec: String(c.act), so: Number(so), d, p, ts });
      }
    } catch (e) { log(`[gọi] đọc sự kiện: ${e.message}`); }
  }, gan = () => { const w = L.ws; if (typeof w?.addEventListener === 'function' && !da.has(w)) { da.add(w); w.addEventListener('message', nhan); } };
  L.on('connected', gan); gan(); return () => { L.off('connected', gan); L.ws?.removeEventListener?.('message', nhan); };
}

/** Mã trạng thái ghi vào dòng cuộc gọi trong khung trò chuyện */
const DA_NOI = 50, KHONG_NOI = 103, TU_CHOI = 160;
export const MOC = { doChuong: 30_000, chuong: 45_000, tiengTruoc: 1200, doiAck: 1500 };
/**
 * Một cuộc gọi thoại. st: moi (chưa gọi) → goi (đang nối) → chuong (bên kia đổ chuông) → noi → het; gọi tới: do (đang đổ chuông ở mình) → nhan → noi → het.
 * Phát ra 'st' mỗi lần đổi, và 'het' đúng một lần.
 */
export class CuocZalo extends EventEmitter {
  constructor({ api, ho, toi = null, log = () => {}, moc = {} }) {
    super(); Object.assign(this, { api, ho: String(ho), toi, log, moc: { ...MOC, ...moc }, goi: !toi, st: toi ? 'do' : 'moi', so: toi ? toi.so : randomInt(1_000_000_000, 2 ** 31), hen: new Set(), luc: 0 });
    if (toi) { this.phien = String(toi.d.session || toi.p.sessId || ''); this.video = Number(doc(toi.p.extendData).callType) === 1; }
  }
  z(viec, p) { return this.api.mmGoi({ viec, p }); }
  /** Việc báo cho Zalo mà hỏng cũng không dừng cuộc gọi */
  bao(viec, p) { return this.z(viec, p).then(() => true, e => { this.log(`[gọi] ${viec}: ${e.message}`); return false; }); }
  sau(ms, f) { const t = setTimeout(() => { this.hen.delete(t); f(); }, ms); this.hen.add(t); }
  dat(st) { this.st = st; this.emit('st', st); }
  get xong() { return this.st === 'het'; }
  /** Nối tới máy chuyển tiếng của Zalo. Bên kia có tiếng mà chưa thấy báo nghe máy thì coi như đã nghe. */
  async moTieng(o) {
    this.t.on('dau', may => { if (this.goi && ['goi', 'chuong'].includes(this.st)) this.sau(this.moc.tiengTruoc, () => { if (['goi', 'chuong'].includes(this.st)) this.batDau(may); }); }); return this.t.mo(o);
  }
  /** Nhận đường tiếng (DuongRieng). Từ đây tắt cuộc gọi là đóng luôn đường tiếng. */
  lapTieng(t) { this.t = t; t.on('chet', () => this.tat('Phần tiếng của app bị dừng', { minh: true })); }
  /** Gọi đi. Gọi khi trình duyệt đã có micro. */
  async goiDi() {
    if (this.st !== 'moi') return; this.dat('goi');
    try {
      const r = await this.z('requestcall', { calleeId: this.ho, callId: this.so, codec: TRONG, typeRequest: 1 }); const l = Array.isArray(r.servers) ? r.servers.filter(s => s?.rtpaddr) : []; if (this.xong) { if (r.sessId) this.bao('cancel', this.pHuy); return; }
      if (Number(r.status) || !l.length || !r.sessId) return void this.tat(`Zalo không cho gọi người này${Number(r.status) ? ` (mã ${r.status})` : ''}`); this.phien = String(r.sessId); this.daXin = true; this.log(`[gọi] Zalo cho ${l.length} máy chuyển tiếng (${l.map(s => s.rtpaddr).join(', ')}), mã phiên ${this.phien.length} ký tự, ${khoaRieng(r.zrtc_config) ? 'có' : 'không có'} khoá riêng`);
      const m = await this.moTieng({ goi: true, so: this.so, minh: Number(r.fromId), ho: Number(r.toId), phien: this.phien, chia: khoaRieng(r.zrtc_config), may: l.map(s => s.rtpaddr) }); if (this.xong) return; if (!m.may) return void this.tat('Máy chủ của app không tới được máy chuyển tiếng của Zalo (cổng UDP có thể bị chặn)', { minh: true }); this.log(`[gọi] đường tiếng ${m.ms} ms, ${m.duoc}/${l.length} máy trả lời`);
      const s = l.find(x => x.rtpaddr === m.may) || l[0]; await this.z('request', { calleeId: this.ho, rtcpAddress: s.rtcpaddr, rtpAddress: s.rtpaddr, codec: TIENG, session: this.phien, callId: this.so, extendData: khaNang(s, m.diaChi), subCommand: 3 });
      this.sau(this.moc.doChuong, () => { if (this.st === 'goi') this.tat('Không liên lạc được', { minh: true }); });
    } catch (e) { if (!this.xong) { this.log(`[gọi] gọi đi: ${e.message}`); this.tat(e.name === 'ZcaApiError' ? `Zalo không cho gọi: ${e.message}` : 'Không gọi được, thử lại sau', { minh: this.daXin }); } }
  }
  async batDau(may) {
    if (!['goi', 'chuong'].includes(this.st)) return; this.st = 'dang'; this.daNghe = true; try { const m = await this.t.chay(may); this.log(`[gọi] nói qua ${m === may ? 'máy bên kia chọn' : 'máy nhanh nhất'}`); } catch (e) { return void this.tat(e.message, { minh: true }); } if (this.xong) return; this.bao('answerack', { calleeId: this.ho, callId: this.so, status: 0 }); this.noi();
  }
  noi() { this.luc = Date.now(); this.dat('noi'); }
  /** Gọi tới. bao: có cửa sổ app đang mở nên báo cho bên kia là máy này đang đổ chuông. */
  doChuong(bao = true) { if (bao) this.bao('ringring', { callerId: this.ho, callId: this.so, status: 0 }); this.sau(this.moc.chuong, () => { if (this.st === 'do') this.tat('Cuộc gọi nhỡ'); }); }
  traLoi(status, them = {}) { return { callerId: this.ho, callId: this.so, status, session_id: this.phien, codec: TRONG, extendData: '{}\n', rtcpAddress: '', rtpAddress: '', ...them }; }
  /** Nghe máy. Gọi khi trình duyệt đã có micro. */
  async nghe() {
    if (this.st !== 'do') return; this.dat('nhan'); const { d, p } = this.toi, may = String(d.rtpAddress || ''), s = { rtpaddr: may, rtcpaddr: String(d.rtcpAddress || '') };
    try {
      const m = await this.moTieng({ goi: false, so: this.so, minh: Number(d.uidTo), ho: Number(d.uidFrom), phien: this.phien, chia: khoaRieng(p.zrtc_config ?? d.zrtc_config), may: [may] }); if (this.xong) return; if (!m.may) { await this.bao('answer', this.traLoi(3)); return void this.tat('Máy chủ của app không tới được máy chuyển tiếng của Zalo (cổng UDP có thể bị chặn)', { ghi: TU_CHOI }); }
      await this.z('answer', this.traLoi(0, { codec: TIENG, rtcpAddress: s.rtcpaddr, rtpAddress: s.rtpaddr, subCommand: 3, extendData: khaNang(s, m.diaChi, { video: this.video, numServers: 0, select2side: 1, supportCallBusy: 0 }) })); this.daNghe = true; if (this.xong) { this.bao('endcall', this.pHet); return; }
      await this.t.chay(may); if (this.xong) return; this.noi(); if (this.video) this.bao('conf', { calleeId: this.ho, callId: this.so, isOnCam: 0, isOnMic: -1, data: '' });
    } catch (e) { if (!this.xong) { this.log(`[gọi] nghe: ${e.message}`); this.tat(e.name === 'ZcaApiError' ? `Zalo báo lỗi: ${e.message}` : 'Không nối được cuộc gọi', { minh: this.daNghe }); } }
  }
  get pHuy() { return { callerId: this.ho, callId: this.so, callType: 0, status: 0 }; }
  get pHet() { return { uidTo: this.ho, callId: this.so, status: 3 }; }
  /** Người dùng bấm tắt hay từ chối */
  dung() { if (this.xong) return; if (this.st === 'do') { this.bao('answer', this.traLoi(3)); return this.tat('Đã từ chối', { ghi: TU_CHOI }); } this.tat(this.st === 'noi' ? 'Đã kết thúc' : 'Đã huỷ', { minh: true }); }
  /** Bên kia im gói quá lâu, hoặc trình duyệt mất hẳn */
  dut(ly) { this.tat(ly, { minh: true }); }
  camMic(c) { this.t?.camMic(c).catch(() => {}); if (this.st === 'noi') this.bao('conf', { calleeId: this.ho, callId: this.so, isOnCam: -1, isOnMic: c ? 1 : 0, data: '' }); }
  /** Sự kiện Zalo gửi về cho đúng cuộc gọi này */
  tin({ viec, d, p }) {
    if (this.xong) return; if (['end_call', 'cancel', 'reject', 'busy'].includes(viec)) return this.tat(viec === 'busy' ? 'Máy bận' : viec === 'reject' ? 'Bên kia từ chối' : this.st === 'do' ? 'Cuộc gọi nhỡ' : this.goi && this.st !== 'noi' ? 'Bên kia không nghe' : 'Bên kia đã kết thúc');
    if (viec === 'mute_audio') { const v = Number(p.type ?? p.status); this.kiaCam = v === 1; this.emit('st', this.st); return; } if (!this.goi) { if (this.st === 'do') this.mayKhac(viec, d, p); return; }
    if (viec === 'ring_ring' && this.st === 'goi') { this.dat('chuong'); this.sau(this.moc.chuong, () => { if (this.st === 'chuong') this.tat('Không trả lời', { minh: true }); }); } else if (viec === 'answer') { const s = Number(d.status || p.status || 0); if (s) this.tat(s === 3 ? 'Bên kia từ chối' : 'Bên kia không nghe được', { ghi: TU_CHOI }); else this.batDau(p.rtpSerIp || null); }
  }
  /** Đang đổ chuông thì Zalo báo máy khác của cùng nick đã trả lời. Mã 3 là bấm từ chối. Mã 0 là nghe, và lần nghe thật nào Zalo cũng báo thêm answer_ack ngay sau đó, đo thấy cách dưới 40 ms. Có lần chỉ có answer mà không có answer_ack, Zalo ghi là nhỡ: chỉ có answer thì coi là nhỡ để điện thoại còn báo. */
  mayKhac(viec, d, p) {
    if (viec === 'answer_ack') return void this.tat('Đã nghe trên máy khác'); if (viec !== 'answer') return; const s = Number(d.status || p.status || 0); if (s === 3) return void this.tat('Đã từ chối trên máy khác'); if (s) return void this.tat('Cuộc gọi nhỡ');
    this.sau(this.moc.doiAck, () => { if (this.st === 'do') this.tat('Cuộc gọi nhỡ'); });
  }
  /** Kết thúc. minh: mình là bên tắt nên phải báo cho Zalo. ghi: mã ghi vào khung trò chuyện, trống thì tự chọn. */
  async tat(ly, { minh = false, ghi } = {}) {
    if (this.xong) return; const cu = this.st, noi = cu === 'noi', giay = noi ? Math.round((Date.now() - this.luc) / 1000) : 0; this.ly = ly; this.giay = giay; for (const t of this.hen) clearTimeout(t); this.hen.clear(); this.st = 'het'; if (minh && (this.daXin || !this.goi)) this.bao(...(noi || this.daNghe ? ['endcall', this.pHet] : ['cancel', this.pHuy]));
    this.log(`[gọi] hết: ${ly}, ${noi ? `${giay} giây` : `lúc ${cu}`}`); this.emit('st', 'het'); const tk = await this.t?.dong().catch(() => null); this.emit('het', { ly, giay, noi, tk }); const ma = ghi ?? (noi ? DA_NOI : this.daXin ? KHONG_NOI : null); if (ma === null) return;
    const p = { call_id: this.so, partner_id: this.ho, status: ma, duration: giay, role: this.goi, logdata: J({ Codec: ['opus/16000/1', '20'], NewZRTC: 1, RxTotalPkt: tk?.nhan || 0, SrtpMode: 1, TxTotalPkt: tk?.gui || 0, sysInfo: 'zalo-web-call' }) }; for (const cho of [0, 1000, 2000, 3000]) { if (cho) await new Promise(r => setTimeout(r, cho)); if (await this.bao('logendcall', p)) return; }
  }
}
