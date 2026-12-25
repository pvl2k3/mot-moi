// Nhận tin của các cuộc Zalo bật "mã hoá đầu cuối". Zalo không đẩy loại tin này theo đường thường (lệnh 501) mà theo lệnh 551, khoá riêng cho từng máy,
// nên nick nối kiểu Web mà không đăng ký bộ khoá thì mất tin mà không có báo lỗi nào. Ở đây lo phần khoá, phiên và đếm cuộc; phép tính nằm ở ma-kin.mjs.
// duong: { gui(cmd, data) gửi một khung, nhan(ds) báo đã nhận }. Mọi khung về đi vào khung(cmd, v). Zalo 2 nối thẳng, Zalo 1 đi qua bot.
import crypto from 'node:crypto';
import { LoiMa, LOI_MA, TEP_KIN, capKhoa, giaiMa, ky, maHoa, moPhien } from './ma-kin.mjs';

const WEB = 1, DT = 0, PC = 2, NGU = ms => new Promise(r => setTimeout(r, ms)), a64 = b => Buffer.from(b).toString('base64'), t64 = s => Buffer.from(s, 'base64');
const NOP = 540, LAY = 541, THEM = 542, MOI = 543, DAP = 544, XONG = 545, XOA = 548, XIN = 549, TAT = 580, BAT = 581, DS = 563, SO = 564, HANG_TIN = 515, HANG_PHIEN = 517, DOI_MAY = -5;
/** Các lệnh Zalo dùng cho mã hoá đầu cuối: 535 báo sót, 551 và 552 tin riêng và nhóm, 515 và 715 hàng đợi tin, 517 hàng đợi phiên */
export const LENH_KIN = new Set([HANG_TIN, 517, 535, NOP, LAY, THEM, MOI, DAP, XONG, 547, XOA, XIN, 550, 551, 552, DS, SO, 715, TAT, BAT]);
/** 0 không làm gì, 1 chỉ đếm cuộc nào bị thiếu, 2 đăng ký máy này và mở tin */
export const MUC = { KHONG: 0, DEM: 1, NHAN: 2 };

const LA_MA = /^A[Tz][M-P][A-Za-z0-9+/]{40,}={0,2}$/, moC = s => { if (!s.includes('%')) return s; try { return decodeURIComponent(s); } catch { return s; } };
/** Chỗ nào trong tin là mã thì mở chỗ đó, còn lại giữ nguyên. Mỗi ô (chữ, tên tệp, khoá của ảnh…) Zalo mã hoá riêng. */
export function moO(d, mo) {
  let so = 0; const nhan = d.msgType === 'chat.sticker', chu = (s, laSo) => {
    if (typeof s !== 'string' || s.length < 40) return s; const t = TEP_KIN.exec(s); if (t) { const k = t[1].split('&')[0], m = moC(k); if (!LA_MA.test(m)) return s; so++; return s.replace(k, () => mo(m).toString('utf8')); }
    const m = moC(s); if (LA_MA.test(m)) { so++; const b = mo(m); return laSo && b.length === 4 ? b.readUInt32LE(0) : b.toString('utf8'); } return s;
  }, dt = o => { if (!o || typeof o !== 'object') return o; const r = { ...o }; for (const k of ['href', 'id', 'title', 'catId', 'type', 'params', 'thumb', 'description', 'msg', 'fromD', 'attach', 'gOwnerId', 'gUid', 'data']) if (typeof r[k] === 'string') r[k] = chu(r[k], nhan && ['id', 'catId', 'type'].includes(k)); else if (k === 'msg' && r[k]) r[k] = dt(r[k]); return r; };
  const r = { ...d, content: typeof d.content === 'string' ? chu(d.content) : dt(d.content) }; if (d.quote) r.quote = dt(d.quote); if (Array.isArray(d.mentions)) r.mentions = d.mentions.map(dt); if (d.reference) r.reference = dt(d.reference);
  delete r.e2ee; return { d: r, so };
}
const den = (v, ...khoa) => { for (let i = 0; i < 4 && v && typeof v === 'object'; i++) { if (khoa.some(k => v[k] !== undefined)) return v; v = v.data; } return {}; };
const LOI_ZALO = { '-2': 'chưa có bộ khoá', '-3': 'máy kia không hỗ trợ', '-7': 'máy kia lâu không mở Zalo', '-8': 'bị chặn', '-9': 'máy khác của nick này chưa hỗ trợ' };

export class Kin {
  /** tin(d): tin đã mở, trả về Promise thì đợi xong mới bỏ bản tạm. hong(d, ly): tin không mở được. co(id): app đã có tin này chưa. thay(): số liệu đổi. */
  constructor({ kho, khoa, acc, uid, duong, tin, hong = () => {}, co = () => false, thay = () => {}, log = () => {}, muc = MUC.DEM, nghi = 1500, cho = 12_000 }) {
    Object.assign(this, { kho, khoa, acc, uid: String(uid), duong, tin, hong, co, thay, log, muc, nghi, cho }); this.so = 0; this.dau = `signal_req_${crypto.randomBytes(4).toString('hex')}_`; this.doi = new Map(); this.hang = Promise.resolve(); this.nho = new Map(); this.bien = []; this.dem = { mo: 0, hong: 0 }; this.daMo = new Set();
  }
  /* ---- cất giữ: mọi thứ mã hoá bằng khoa.bin ---- */
  doc(k) { if (!this.nho.has(k)) { const r = this.kho.q('SELECT v FROM kin WHERE k=?').get(`${this.acc}:${k}`); this.nho.set(k, r ? this.khoa.mo(r.v) : null); } return this.nho.get(k); }
  ghi(k, v) { this.nho.set(k, v); if (v == null) this.kho.q('DELETE FROM kin WHERE k=?').run(`${this.acc}:${k}`); else this.kho.q('INSERT INTO kin(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(`${this.acc}:${k}`, this.khoa.goi(v)); }
  tim(dau) { const p = `${this.acc}:${dau}`; return this.kho.q('SELECT k FROM kin WHERE k>=? AND k<?').all(p, `${p}\uffff`).map(x => x.k.slice(this.acc.length + 1)); }
  get ds() { return this.kho.get(`kin.ds.${this.acc}`) || { ts: 0, l: {} }; }
  set ds(v) { this.kho.set(`kin.ds.${this.acc}`, v); this.thay(); }
  coKin(uid) { return Object.hasOwn(this.ds.l, String(uid)); }
  /** Tắt mã hoá đầu cuối với một người, đúng lệnh mà nút tắt của Zalo Web gửi: báo cho mọi máy của người đó và các máy khác của nick này. Người kia có thể thấy dòng báo.
      Trả về true khi hỏi lại Zalo thì cuộc đó không còn trong danh sách mã hoá. */
  async tatCuoc(uid) {
    uid = String(uid); if (!/^\d+$/.test(uid) || uid === this.uid) throw new Error('Không rõ người này'); const co = this.tim(`p:${uid}.`).map(k => Number(k.slice(k.lastIndexOf('.') + 1))), may = [...new Set([...co, ...(this.mayKia?.get(uid) || [])])].map(deviceId => ({ uid, deviceId }));
    this.baoLoi(await this.xin(TAT, { destId: uid, subDevices: [DT, PC], id: this.toi?.id || 0, reason: 0, deviceUids: may, forward: may.length ? 0 : 1 })); this.kho.set(`kin.tat.${this.acc}`, { ...this.daTat, [uid]: Date.now() });
    for (const m of co) this.ghi(`p:${uid}.${m}`, null); await NGU(this.nghi); await this.napDS(); const xong = !this.coKin(uid); this.log(`[${this.acc}] gửi lệnh tắt mã hoá một cuộc: ${xong ? 'Zalo đã tắt' : 'Zalo vẫn ghi là đang mã hoá'}`); return xong;
  }
  /** Lần gần nhất đã gửi lệnh tắt cho từng người */
  get daTat() { return this.kho.get(`kin.tat.${this.acc}`) || {}; }
  /** Người kia vừa gửi một tin thường, nghĩa là máy họ không còn mã hoá cuộc này nữa */
  tinThuongVe(uid, ts) { if (this.coKin(uid) && Number(ts) > this.ds.l[uid]) this.datKin(String(uid), false); }
  datKin(uid, bat, ts) { const d = this.ds; if (!/^\d+$/.test(uid) || uid === this.uid || Object.hasOwn(d.l, uid) === bat) return; if (bat) d.l[uid] = ts || Date.now(); else delete d.l[uid]; this.ds = d; this.log(`[${this.acc}] một cuộc vừa ${bat ? 'bật' : 'tắt'} mã hoá đầu cuối, đang có ${Object.keys(d.l).length} cuộc`); }

  /* ---- hỏi và đáp ---- */
  xin(cmd, data) {
    return new Promise((xong, ko) => { const reqId = this.dau + ++this.so, hen = setTimeout(() => { this.doi.delete(reqId); ko(new Error(`Zalo không trả lời lệnh ${cmd}`)); }, this.cho); this.doi.set(reqId, { cmd, xong: v => { clearTimeout(hen); xong(v); } });
      Promise.resolve().then(() => this.duong.gui(cmd, { reqId, data })).catch(e => { clearTimeout(hen); this.doi.delete(reqId); ko(e); }); });
  }
  baoLoi(r) { const e = Number(den(r, 'err').err) || 0; if (e) throw Object.assign(new Error(LOI_ZALO[Math.trunc(e)] || `Zalo báo lỗi ${e}`), { ma: e }); return r; }
  /** Mọi khung loại này đều qua đây, cả câu trả lời lẫn tin đẩy. Xử lý lần lượt vì khoá mở tin phụ thuộc thứ tự. */
  khung(cmd, v) {
    const id = [v?.reqId, v?.data?.reqId, v?.data?.data?.reqId].find(x => typeof x === 'string'), p = id && this.doi.get(id); if (p && p.cmd === cmd) { this.doi.delete(id); this.dapLuc = Date.now(); p.xong(v); return this.hang; }
    if (this.muc < MUC.DEM) return this.hang; return this.hang = this.hang.then(() => this.xuLy(cmd, v)).catch(e => this.log(`[${this.acc}] mã hoá đầu cuối, lệnh ${cmd}: ${e.message}`));
  }
  async xuLy(cmd, v) {
    if (cmd === 535) { this.hoiHang(); return; } const d = den(v, 'msgs', 'eesession'), hangDoi = cmd === HANG_TIN || cmd === HANG_PHIEN || cmd === 715;
    if (hangDoi) (this.boHang ??= {})[cmd] = [...(this.boHang[cmd] || []), ...(d.eesession || []), ...(d.msgs || [])]; if (hangDoi && d.lastActionId) this.kho.set(`kin.moc.${this.acc}.${cmd}`, String(d.lastActionId));
    if (hangDoi && d.more && (this.trang = (this.trang || 0) + 1) < 200) { this.xinHang(cmd); return; } const l = hangDoi ? this.boHang[cmd] : [...(d.eesession || []), ...(d.msgs || [])]; if (hangDoi) { this.boHang[cmd] = []; this.trang = 0; }
    if (cmd === HANG_PHIEN) this.locTat(l); for (const x of l) { if (x?.sessionData) await this.phien(x, hangDoi); else if (x?.msgId) await this.motTin(x, cmd === 552 || cmd === 715); }
  }
  /** Trong hàng đợi, lệnh tắt rồi lại bật thì lấy cái sau cùng */
  locTat(l) { const cuoi = new Map(), ai = x => String(x.cmd === TAT ? x.sessionData?.threadId : x.cmd === BAT ? x.sessionData?.data : x.cmd === MOI ? x.sessionData?.uidFrom : '' || ''); l.forEach((x, i) => { if (ai(x)) cuoi.set(ai(x), i); }); l.forEach((x, i) => { if (x.cmd === TAT && cuoi.get(ai(x)) > i) x.boQua = true; }); }
  xinHang(cmd) { return Promise.resolve(this.duong.gui(cmd, { first: true, reqId: this.dau + ++this.so, lastId: this.kho.get(`kin.moc.${this.acc}.${cmd}`) || null, preIds: [] })).catch(e => this.log(`[${this.acc}] xin tin mã hoá: ${e.message}`)); }
  async hoiHang() { if (this.muc < MUC.NHAN) return; await this.xinHang(HANG_PHIEN); await NGU(this.nghi); await this.xinHang(HANG_TIN); }

  /* ---- khoá của máy này ---- */
  get toi() { return this.doc('toi'); }
  /** Khoá định danh tính từ số của nick và số máy, giống hệt Zalo Web, để máy của người kia không thấy "đổi khoá" */
  ikToi() { return this.ik ??= capKhoa(crypto.createHash('sha256').update(`${this.uid}:${WEB}`).digest()); }
  taoOpk(t, n = 20) { const r = []; for (let i = 0; i < n; i++) { const k = capKhoa(), id = t.tiep++; t.opk[id] = a64(k.r); r.push({ id, key: a64(k.c) }); } for (const x of Object.keys(t.opk).slice(0, -200)) delete t.opk[x]; return r; }
  bo() { const t = this.toi, K = s => capKhoa(t64(s)); return { toi: this.ikToi(), spk: id => (id === t.spk.id ? K(t.spk.r) : null), opk: id => (t.opk[id] ? K(t.opk[id]) : null), xoaOpk: id => { (this.opkDung ??= new Set()).add(id); } }; }
  async nop() {
    const id = crypto.randomInt(1, 16383), s = capKhoa(), t = { uid: this.uid, id, spk: { id: id + 1, r: a64(s.r) }, opk: {}, tiep: id + 3, ts: Date.now() }, opKeys = this.taoOpk(t), ik = this.ikToi();
    this.kho.tx(() => { for (const k of this.tim('p:')) this.ghi(k, null); this.ghi('toi', { ...t, dang: 1 }); });
    this.baoLoi(await this.xin(NOP, { delSS: 1, key: { deviceId: WEB, preKey: { iKey: { id, key: a64(ik.c) }, signature: a64(ky(ik.r, s.c)), spKey: { id: t.spk.id, key: a64(s.c) } }, opKeys } })); this.ghi('toi', t); this.log(`[${this.acc}] đã đăng ký nhận tin mã hoá đầu cuối`);
  }
  /** Gọi mỗi lần nối được với Zalo */
  mo() { return this.dangMo ??= this.moThat().catch(e => { this.loi = e.message; this.log(`[${this.acc}] mã hoá đầu cuối: ${e.message}`); }).finally(() => { this.dangMo = null; this.thay(); }); }
  async moThat() {
    if (this.muc < MUC.DEM) return; await this.napDS(); this.loi = ''; if (this.muc < MUC.NHAN) return;
    const r = den(await this.xin(SO, { platformType: WEB }), 'keyId', 'err'), t = this.toi, moi = !t || t.dang || t.uid !== this.uid || Number(r.keyId) !== t.id; if (moi) { await this.nop(); await this.napDS(); }
    for (const m of [DT, PC]) if (moi || !this.doc(`p:${this.uid}.${m}`)) await this.khoiTao(this.uid, [m]).catch(e => { if (!e.ma) throw e; });
    await this.traLai(); await this.hoiHang(); await this.chaoHet();
  }
  /** Gửi một câu hỏi nhẹ để biết máy chủ còn nghe lệnh không. Đường này (nối xong lúc `dau`) chưa từng được trả lời thì trả null: có thể Zalo đổi lệnh chứ không phải đường chết. */
  thuSong(dau) { return this.dapLuc > dau ? this.xin(DS, { reqIid: 1 }) : null; }
  /** Hỏi Zalo cuộc nào đang mã hoá đầu cuối. Chỉ đọc, không đổi gì. */
  async napDS() {
    const l = {}, cu = this.ds.l, may = this.mayKia = new Map(); let cuoi, r, cho = 0; for (let i = 0; i < 40; i++) { r = den(this.baoLoi(await this.xin(DS, { reqIid: 1, ...(cuoi ? { lastId: cuoi } : {}) })), 'threads', 'uids', 'hasMore'); for (const x of r.threads || []) if (x?.uid) may.set(String(x.uid), (x.devices || []).map(d => Number(d.di)).filter(Number.isInteger)); for (const u of [...(r.threads || []).map(x => x?.uid), ...(r.uids || [])]) if (/^\d+$/.test(u ?? '') && String(u) !== this.uid) l[u] = cu[u] || Date.now(); cho += (r.pendingUids || []).length; if (!r.hasMore || !r.lastId || r.lastId === cuoi) break; cuoi = r.lastId; }
    this.ds = { ts: Date.now(), l }; this.log(`[${this.acc}] ${Object.keys(l).length} cuộc đang mã hoá đầu cuối${cho ? `, ${cho} máy bên kia chưa mở được khoá` : ''}`); return l;
  }
  /** Báo cho các máy của người kia biết máy này, để từ nay họ mã hoá thêm một bản cho mình. Ai có phiên rồi thì thôi. */
  async chaoHet() {
    for (const u of Object.keys(this.ds.l)) { if (this.tatHan) return; if (this.tim(`p:${u}.`).length) continue; const lo = this.doc(`l:${u}`); if (lo && Date.now() - lo.ts < 864e5) continue; await NGU(this.nghi); try { await this.khoiTao(u, [-1]); if (lo) this.ghi(`l:${u}`, null); } catch (e) { this.ghi(`l:${u}`, { ts: Date.now(), ly: e.message }); if (!e.ma) throw e; } }
  }
  async khoiTao(uid, may) {
    const r = this.baoLoi(await this.xin(LAY, { uids: may.map(deviceId => ({ uid, deviceId })), isReInit: 1, msgInfoNoti: 0, isAutoUpgrade: 0 })), ks = (den(r, 'keys').keys || []).filter(x => String(x.uid) === uid).flatMap(x => x.keys || []), data = [], luu = [];
    for (const k of ks) { const p = k.preKey, m = Number(k.deviceId); if (!p?.iKey?.key || !p.spKey?.key || (uid === this.uid && m === WEB)) continue; const ho = structuredClone(this.doc(`p:${uid}.${m}`) || { ph: [] }), o = k.opKeys?.[0]; moPhien(ho, this.ikToi(), { id: p.iKey.id, ik: t64(p.iKey.key), spk: { id: p.spKey.id, k: t64(p.spKey.key), ky: t64(p.signature) }, ...(o?.key ? { opk: { id: o.id, k: t64(o.key) } } : {}) }); data.push({ deviceId: m, data: maHoa(ho, this.ikToi(), this.toi.id, JSON.stringify({ subDevice: [] })) }); luu.push([`p:${uid}.${m}`, ho]); }
    if (!data.length) return 0; this.kho.tx(() => { for (const [k, v] of luu) this.ghi(k, v); }); this.baoLoi(await this.xin(MOI, { type: 1, uidTo: uid, data })); return data.length;
  }

  /* ---- lệnh về phiên ---- */
  async phien(x, tuHang) {
    const s = x.sessionData, tu = String(s.uidFrom || ''), may = Number(s.deviceId), ts = Number(s.reqServerTs || s.ts) || 0;
    if (x.cmd === TAT && !x.boQua) this.datKin(String(s.threadId || ''), false); else if (x.cmd === BAT) this.datKin(String(s.data || ''), true, ts); else if (x.cmd === MOI && tu !== this.uid && !s.processOnly) this.datKin(tu, true, ts); if (this.muc < MUC.NHAN || !this.toi) return;
    try {
      if (x.cmd === MOI) await this.nhanMoi(s, tu, may, ts); else if (x.cmd === DAP) { if (Number(s.type) !== 0 && s.data) this.moVoi(tu, may, m => m(s.data)); }
      else if (x.cmd === XOA) { if (Number(s.deleteType) === 3) await this.khoiTao(tu, [may]); else this.ghi(`p:${tu}.${may}`, null); }
      else if (x.cmd === XIN) { if (Number(s.type) === 2) { if (!tuHang) await this.nop(); } else { const t = structuredClone(this.toi), opKeys = this.taoOpk(t); this.ghi('toi', t); this.baoLoi(await this.xin(THEM, { deviceId: WEB, id: t.id, opKeys })); } }
    } catch (e) { this.log(`[${this.acc}] phiên mã hoá, lệnh ${x.cmd}, máy ${may}: ${e.message}`); }
    finally { this.xin(XONG, { queueName: '', info: [{ gid: x.msgId, cmd: x.cmd === XOA ? 547 : x.cmd, subCmd: 0, sid: s.uidFrom, deviceId: s.deviceId }] }).catch(() => {}); }
  }
  async nhanMoi(s, tu, may, ts) {
    if (tu === this.uid && may === WEB) return; let sub = [];
    try { this.moVoi(tu, may, m => { try { sub = JSON.parse(m(s.data).toString('utf8'))?.subDevice || []; } catch (e) { if (e instanceof LoiMa) throw e; } }); }
    catch (e) { await this.xin(DAP, { type: 0, uidTo: tu, data: [{ deviceId: may, ts, iid: this.toi.id }] }).catch(() => {}); throw e; }
    const khac = sub.map(Number).filter(m => [DT, WEB, PC].includes(m) && m !== may && !(tu === this.uid && m === WEB)); if (khac.length) await this.khoiTao(tu, khac).catch(e => this.log(`[${this.acc}] máy phụ của người kia: ${e.message}`));
    const k = `p:${tu}.${may}`, ho = structuredClone(this.doc(k)), data = maHoa(ho, this.ikToi(), this.toi.id, JSON.stringify({ subDevice: [DT, PC].filter(m => this.doc(`p:${this.uid}.${m}`)) })); this.ghi(k, ho); await this.xin(DAP, { type: 1, uidTo: tu, data: [{ deviceId: may, ts, data }] });
  }
  /** Mở bằng phiên với một máy. Mở được hết mới cất trạng thái mới, hỏng giữa chừng thì như chưa mở. them: việc phải ghi cùng lúc với trạng thái. */
  moVoi(uid, may, f, them) {
    const k = `p:${uid}.${may}`, ho = structuredClone(this.doc(k) || { ph: [] }), bo = this.bo(); this.opkDung = new Set(); const r = f(c => giaiMa(ho, bo, c));
    this.kho.tx(() => { this.ghi(k, ho); if (this.opkDung.size) { const t = structuredClone(this.toi); for (const i of this.opkDung) delete t.opk[i]; this.ghi('toi', t); } them?.(r); }); return r;
  }

  /* ---- tin nhắn ---- */
  async motTin(d, nhom) {
    const uid0 = String(d.uidFrom ?? ''), tu = uid0 === '0' ? this.uid : uid0, may = Number(d.paramsExt?.platformType ?? -1), id = String(d.msgId); if (!/^\d+$/.test(id) || (tu === this.uid && may === WEB)) return;
    const kia = tu === this.uid ? String(d.idTo || '') : tu; if (!nhom && d.e2ee) this.datKin(kia, true, Number(d.ts)); let ex = {}; try { ex = (typeof d.e2ee === 'string' ? JSON.parse(d.e2ee) : d.e2ee) || {}; } catch { /* dạng lạ */ }
    if (this.co(id) || this.daMo.has(id) || this.doc(`t:${id}`)) return this.daNhan(d, { retry: ex.retry || 0 }); if (this.muc < MUC.NHAN || !this.toi) return this.hong(d, 'Cuộc này bật mã hoá đầu cuối');
    try {
      if (nhom) throw new LoiMa(LOI_MA.PHIEN, 'nhóm mã hoá đầu cuối'); const r = this.moVoi(tu, may, m => moO(d, m).d, x => this.ghi(`t:${id}`, x));
      this.dem.mo++; this.daMo.add(id); if (this.daMo.size > 500) this.daMo.delete(this.daMo.values().next().value); this.daNhan(d, { retry: ex.retry || 0 }); await this.giao(id, r);
    } catch (e) {
      const cu = Number(d.ts) < (this.toi?.ts || 0), ma = cu ? DOI_MAY : e instanceof LoiMa ? e.ma : -1; this.dem.hong++; this.log(`[${this.acc}] không mở được một tin mã hoá, từ máy ${may}: ${e.message}${cu ? ', tin trước lúc đăng ký' : ''}`);
      if (!nhom) this.daNhan(d, { err: -1, errC: ma, retry: ex.retry || 0 }); await this.hong(d, cu ? 'Tin này gửi trước khi app nhận được tin mã hoá' : 'Không mở được khoá của tin này');
    } finally { this.thay(); }
  }
  async giao(id, r) { try { await this.tin(r); this.ghi(`t:${id}`, null); } catch (e) { this.log(`[${this.acc}] chưa đưa được tin đã mở vào app: ${e.message}`); } }
  /** Tin đã mở mà lần trước chưa kịp đưa vào app */
  async traLai() { for (const k of this.tim('t:')) { const v = this.doc(k); if (v) await this.giao(k.slice(2), v); } }
  /** Báo cho Zalo biết đã nhận, hoặc không mở được để máy bên kia tự gửi lại */
  daNhan(d, them) {
    this.bien.push({ cmi: d.cliMsgId, gmi: d.msgId, si: d.uidFrom, di: d.idTo, mt: d.msgType, st: d.st ?? -1, at: d.at ?? -1, cmd: d.cmd ?? -1, ts: d.ts ?? -1, fDI: d.paramsExt?.platformType, rGmi: d.realMsgId, ...them }); if (this.henBien) return;
    this.henBien = setTimeout(async () => { this.henBien = null; const l = this.bien; this.bien = []; for (let i = 0; i < l.length; i += 50) await Promise.resolve(this.duong.nhan(l.slice(i, i + 50))).catch(e => this.log(`[${this.acc}] báo đã nhận: ${e.message}`)); }, Math.min(300, this.nghi)); this.henBien.unref?.();
  }
  tat() { this.tatHan = true; clearTimeout(this.henBien); }
  tt() { const d = this.ds; return { muc: this.muc, cuoc: Object.keys(d.l).length, ts: d.ts, ...(this.loi ? { loi: this.loi } : {}), ...(this.muc >= MUC.NHAN ? { xong: !!this.toi && !this.toi.dang, ...this.dem } : {}) }; }
}

/** Nghe thẳng trên đường nối của zca-js và trả về cách gửi khung. bao(cmd, v): v là phần đã mở lớp mã hoá của đường nối. */
export function ngheKin(api, bao, log = () => {}) {
  const L = api.listener, da = new WeakSet(); let mo = null, hang = Promise.resolve(); const nhan = ev => {
    const b = ev.data; if (!Buffer.isBuffer(b) || b.length < 5 || b[0] !== 1 || !LENH_KIN.has(b.readUInt16LE(1))) return; const cmd = b.readUInt16LE(1), khoa = L.cipherKey;
    hang = hang.then(async () => { mo ??= (await import(new URL('./utils.js', import.meta.resolve('zca-js')).href)).decodeEventData; const o = JSON.parse(b.toString('utf8', 4)); bao(cmd, typeof o.data === 'string' && typeof o.encrypt === 'number' ? await mo(o, khoa) : o); }).catch(e => log(`đọc khung ${cmd}: ${e.message}`));
  }, gan = () => { const w = L.ws; if (typeof w?.addEventListener === 'function' && !da.has(w)) { da.add(w); w.addEventListener('message', nhan); } };
  L.on('connected', gan); gan(); return { gui: (cmd, data) => { if (L.ws?.readyState !== 1) throw new Error('Chưa nối với Zalo'); L.sendWs({ version: 1, cmd, subCmd: 0, data }, false); }, nhan: ds => api.mmKinNhan({ ds }), thoi: () => { L.off('connected', gan); L.ws?.removeEventListener?.('message', nhan); } };
}
