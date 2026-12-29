// Lấy tin cũ từ điện thoại, giống nút Đồng bộ tin nhắn của Zalo Web. Giao thức viết theo zca-js 2.4 (giấy phép MIT) và bản web của Zalo.
// Không dùng api.syncMessages của zca-js: nó gắn cứng với một bản bộ mã hoá, Zalo ra bản web mới là hỏng.
// Ở đây tự nhận ra cách xếp hàm của bộ mã hoá, báo từng bước, và cất tin theo từng đợt nên đứt giữa chừng vẫn giữ được phần đã lấy.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';

const giaiNen = promisify(zlib.zstdDecompress), WEB = 'https://chat.zalo.me/', HET = 2147483647, PHUT = 60_000, NGU = ms => new Promise(r => setTimeout(r, ms));
export const LOI = (code, m) => Object.assign(new Error(m), { code });
/** Nghỉ một lúc, bấm Dừng thì thôi ngay */
export const nghi = (ms, tin) => new Promise((ok, ko) => { const x = () => { clearTimeout(h); ko(LOI('huy', 'người dùng thôi')); }, h = setTimeout(() => { tin?.removeEventListener('abort', x); ok(); }, ms); if (tin?.aborted) x(); else tin?.addEventListener('abort', x, { once: true }); });
const moi = m => LOI('moi', `bộ mã hoá đồng bộ của Zalo đã đổi: ${m}`);

/* ---------- bộ mã hoá của Zalo (libzproto, WebAssembly) ---------- */
const CAN = ['memory', '__wbindgen_add_to_stack_pointer', 'zprotoEd25519GenerateKeyPair', 'zprotoed25519keypair_publicKey', 'zprotoed25519keypair_privateKey', 'zprotoSync2DecryptMetadata', 'zprotosyncmetadatadecrypted_plaintext', 'zprotosyncmetadatadecrypted_sessionRecord', 'zprotoSync2DecryptMessage', 'zprotosyncmessagedecrypted_plaintext'];
/** Dựng bộ mã hoá. keo: mã JS đi kèm của Zalo, chỉ đọc như chữ để biết mấy hàm trùng tên làm gì, không bao giờ chạy. */
export function dungMa(bytes, keo = '') {
  let w; const o = new Array(128).fill(undefined); o.push(undefined, null, true, false); let trong = o.length;
  const lay = i => o[i], them = x => { if (trong === o.length) o.push(o.length + 1); const i = trong; trong = o[i]; o[i] = x; return i; }, bo = i => { const x = o[i]; if (i >= 132) { o[i] = trong; trong = i; } return x; };
  const giai = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true }), u8 = () => new Uint8Array(w.memory.buffer), so = () => new DataView(w.memory.buffer), chu = (p, n) => giai.decode(u8().subarray(p >>> 0, (p >>> 0) + n));
  let H, dai = 0; const dua = b => { const p = H.cap(b.length, 1) >>> 0; u8().set(b, p); dai = b.length; return p; }, bat = f => (...a) => { try { return f(...a); } catch (e) { H.nem(them(e)); return undefined; } };
  // bộ mã hoá chỉ cần nguồn số ngẫu nhiên, nên cho nó đúng thứ đó chứ không cho thấy phần còn lại của máy chủ
  const TG = { crypto: { getRandomValues: b => crypto.webcrypto.getRandomValues(b) } }, goi = bat((f, t, ...a) => them(Reflect.apply(lay(f), lay(t), a.map(lay)))), KHOI = { Object: () => them({}), Array: () => them([]), Error: () => them(new Error()), Uint8Array: a => them(new Uint8Array(lay(a))) }, datMot = (a, b, c) => { lay(a)[bo(b)] = bo(c); }, datMang = (a, b, c) => { lay(a).set(lay(b), c >>> 0); };
  const DUNG = { __wbg_new_405e22f390576ce2: KHOI.Object, __wbg_new_78feb108b6472713: KHOI.Array, __wbg_new_8a6f238a6ece86ea: KHOI.Error, __wbg_new_a12002a7f91c75be: KHOI.Uint8Array, __wbg_set_3f1d0b984ed272ed: datMot, __wbg_set_65595bdd868b3009: datMang };
  const TEN = {
    __wbg_call: goi, __wbg_apply: bat((f, t, a) => them(Reflect.apply(lay(f), lay(t), lay(a)))), __wbg_buffer: a => them(lay(a).buffer), __wbg_crypto: a => them(lay(a).crypto), __wbg_msCrypto: a => them(lay(a).msCrypto), __wbg_process: a => them(lay(a).process), __wbg_versions: a => them(lay(a).versions), __wbg_node: a => them(lay(a).node), __wbg_length: a => lay(a).length,
    __wbg_require: bat(() => { throw new Error('không có'); }), __wbg_getRandomValues: bat((a, b) => { lay(a).getRandomValues(lay(b)); }), __wbg_randomFillSync: bat((a, b) => { crypto.webcrypto.getRandomValues(bo(b)); }), __wbg_newnoargs: () => them(() => TG), __wbg_newwithbyteoffsetandlength: (a, b, c) => them(new Uint8Array(lay(a), b >>> 0, c >>> 0)), __wbg_newwithlength: a => them(new Uint8Array(a >>> 0)), __wbg_subarray: (a, b, c) => them(lay(a).subarray(b >>> 0, c >>> 0)), __wbg_push: (a, b) => lay(a).push(lay(b)),
    __wbg_error: (p, n) => { try { hoang = chu(p, n); } finally { H.tha(p, n, 1); } }, __wbg_stack: (r, a) => { const p = dua(new TextEncoder().encode(String(lay(a).stack))); so().setInt32(r + 4, dai, true); so().setInt32(r, p, true); },
    __wbg_static_accessor_GLOBAL: () => 0, __wbg_static_accessor_GLOBAL_THIS: () => them(TG), __wbg_static_accessor_SELF: () => 0, __wbg_static_accessor_WINDOW: () => 0,
    __wbindgen_is_function: a => typeof lay(a) === 'function', __wbindgen_is_object: a => typeof lay(a) === 'object' && lay(a) !== null, __wbindgen_is_string: a => typeof lay(a) === 'string', __wbindgen_is_undefined: a => lay(a) === undefined, __wbindgen_memory: () => them(w.memory), __wbindgen_number_new: a => them(a), __wbindgen_object_clone_ref: a => them(lay(a)), __wbindgen_object_drop_ref: a => { bo(a); }, __wbindgen_string_new: (p, n) => them(chu(p, n)), __wbindgen_error_new: (p, n) => them(new Error(chu(p, n))), __wbindgen_throw: (p, n) => { throw new Error(chu(p, n)); },
  };
  // Hai cặp hàm trùng tên chỉ khác nhau ở phần băm sau tên. Băm lạ thì xem chính mã đi kèm của Zalo viết gì.
  const doan = n => { const i = keo.indexOf(`${n}=function`); if (i < 0) return null; const s = keo.slice(i, i + 160); return n.startsWith('__wbg_new_') ? KHOI[/new (Object|Array|Error|Uint8Array)\b/.exec(s)?.[1]] : n.startsWith('__wbg_set_') ? (/\)\.set\(/.test(s) ? datMang : /\)\[\w+\(\w+\)\]=/.test(s) ? datMot : null) : null; };
  let hoang = '', m; try { m = new WebAssembly.Module(bytes); } catch { throw moi('tệp không đọc được'); } const nhap = {};
  for (const e of WebAssembly.Module.imports(m)) { const f = e.kind === 'function' && (DUNG[e.name] ?? TEN[e.name] ?? TEN[e.name.replace(/_[0-9a-f]{16}$/, '')] ?? doan(e.name)); if (!f) throw moi(`cần thêm ${e.name}`); (nhap[e.module] ??= {})[e.name] = f; }
  w = new WebAssembly.Instance(m, nhap).exports; for (const n of CAN) if (!(n in w)) throw moi(`thiếu ${n}`);
  // Mấy hàm cấp phát bị đánh số lại sau mỗi bản, nhưng số tham số thì cố định: ném lỗi 1, cấp 2, thả 3
  const pho = Object.keys(w).filter(n => /^__wbindgen_(export_?\d+|malloc|free|realloc|exn_store)$/.test(n)), tim = n => { const l = pho.filter(x => w[x].length === n); if (l.length !== 1) throw moi('không nhận ra hàm cấp phát'); return w[l[0]]; }; H = { nem: tim(1), cap: tim(2), tha: tim(3) };
  const chay = f => {
    const r = w.__wbindgen_add_to_stack_pointer(-16);
    try { try { f(r); } catch (e) { throw LOI('ma', `bộ mã hoá ngưng: ${hoang || e.message}`); } const v = so(), kq = v.getInt32(r, true); if (v.getInt32(r + 8, true)) { const e = bo(v.getInt32(r + 4, true)); throw LOI('ma', `giải mã hỏng: ${e?.message || JSON.stringify(e) || e}`); } return kq >>> 0; } finally { w.__wbindgen_add_to_stack_pointer(16); }
  }, doc = (n, p) => bo(w[n](p)).slice(), voi = (p, xoa, f) => { try { return f(p); } finally { w[xoa]?.(p, 0); } }, vao = l => l.flatMap(b => { const p = dua(b); return [p, dai]; });
  return {
    capKhoa: () => voi(chay(r => w.zprotoEd25519GenerateKeyPair(r)), '__wbg_zprotoed25519keypair_free', p => ({ chung: doc('zprotoed25519keypair_publicKey', p), rieng: doc('zprotoed25519keypair_privateKey', p) })),
    moDau: (b, ik, ek) => voi(chay(r => w.zprotoSync2DecryptMetadata(r, ...vao([b, ik.chung, ik.rieng, ek.rieng]), 0, 0, 0, 0)), '__wbg_zprotosyncmetadatadecrypted_free', p => ({ chu: doc('zprotosyncmetadatadecrypted_plaintext', p), phien: doc('zprotosyncmetadatadecrypted_sessionRecord', p) })),
    moTin: (b, phien) => voi(chay(r => w.zprotoSync2DecryptMessage(r, ...vao([b, phien]))), '__wbg_zprotosyncmessagedecrypted_free', p => doc('zprotosyncmessagedecrypted_plaintext', p)), w, vao, chay, doc,
  };
}
/** Lấy bộ mã hoá đang dùng từ chat.zalo.me, là chỗ duy nhất Zalo phát ra nó. Mỗi lần đồng bộ lấy lại để luôn khớp bản hiện hành. */
export async function napMa(fetchFn = fetch, ua = '') {
  const lay = async u => { let r; for (let i = 0; ; i++) { try { r = await fetchFn(u, { headers: ua ? { 'user-agent': ua } : {}, signal: AbortSignal.timeout(30_000) }); if (r.ok) return r; if (r.status === 404) throw moi(`không còn ${new URL(u).pathname}`); throw new Error(`mã ${r.status}`); } catch (e) { if (e.code === 'moi') throw e; if (i >= 2) throw LOI('mang', `không tải được bộ mã hoá từ chat.zalo.me: ${e.message}`); await NGU(800 * (i + 1)); } } };
  const h = await (await lay(WEB)).text(), a = /sync-v2-worker\.[0-9a-f]+\.js/.exec(h)?.[0]; if (!a) throw moi('không thấy tệp đồng bộ trên trang'); const keo = await (await lay(WEB + a)).text(), b = /libs\/libzproto_wasm_bg\.[0-9a-f]+\.wasm/.exec(keo)?.[0]; if (!b) throw moi('không thấy tệp mã hoá');
  const wasm = new Uint8Array(await (await lay(WEB + b)).arrayBuffer()), dung = () => Object.assign(dungMa(wasm, keo), { ten: b.slice(5), lai: dung }); return dung();
}

/* ---------- khuôn dữ liệu điện thoại gửi (protobuf) ---------- */
// Mỗi ô: [tên, kiểu]. Kiểu là s chữ, n số, b đúng sai, u và i số 64 bit giữ dạng chữ, hoặc một khuôn con. Dấu * là nhiều ô.
const CUOC = { 1: ['convId', 's'], 2: ['convType', 'n'], 3: ['respondedByMe', 'b'], 4: ['lastTs', 'n'], 5: ['lastGlobalId', 'u'], 6: ['lastClientId', 'u'] };
const DINH = Object.fromEntries(['type', 'extInfo', 'action', 'params', 'title', 'href', 'thumb', 'description', 'catId', 'id', 'childNumber', 'remains', 'zinstantData', 'zinstantMsg'].map((t, i) => [i + 1, [t, i > 7 && i < 11 ? 'n' : 's']])), NHAC = { 1: ['uid', 's'], 2: ['pos', 'n'], 3: ['len', 'n'], 4: ['type', 'n'] };
const TRICH = { 1: ['attach', 's'], 2: ['ownerId', 's'], 3: ['ts', 'n'], 4: ['fromD', 's'], 5: ['cliMsgId', 'u'], 6: ['globalMsgId', 'u'], 7: ['msg', 's'], 8: ['cliMsgType', 'n'], 9: ['ttl', 'n'], 10: ['partialQuote', 's'] };
const TIN = { 1: ['senderId', 's'], 2: ['clientId', 'u'], 3: ['msgStatus', 'n'], 4: ['msgType', 'n'], 5: ['timestamp', 'n'], 6: ['globalId', 'i'], 7: ['content', 's'], 8: ['meta', { 1: ['attachs*', DINH], 2: ['mentions*', NHAC], 4: ['quote', TRICH], 6: ['ttl', 'n'] }] };
const GOI_CUOC = { 2: ['conversations*', CUOC] }, GOI_TIN = { 2: ['partitions*', { 1: ['id', 's'], 2: ['messages*', TIN] }] };
const mo = (K, b) => {
  const ra = {}; let i = 0; for (const [t, k] of Object.values(K)) if (t.endsWith('*')) ra[t.slice(0, -1)] = []; else if (typeof k === 'string' && K !== DINH) ra[t] = { s: '', n: 0, b: false, u: '0', i: '0' }[k];
  const so = () => { let r = 0n, d = 0n; for (;;) { if (i >= b.length || d > 63n) throw LOI('ma', 'dữ liệu bị cụt'); const x = b[i++]; r |= BigInt(x & 127) << d; if (x < 128) return r; d += 7n; } }, khuc = () => { const n = Number(so()); if (i + n > b.length) throw LOI('ma', 'dữ liệu bị cụt'); return b.subarray(i, i += n); };
  while (i < b.length) {
    const the = Number(so()), kieu = the & 7, o = K[the >>> 3]; let v; if (kieu === 0) v = so(); else if (kieu === 2) v = khuc(); else if (kieu === 1 || kieu === 5) { i += kieu === 1 ? 8 : 4; continue; } else throw LOI('ma', `dữ liệu lạ, kiểu ${kieu}`);
    if (!o) continue; const [t, k] = o, chu = typeof k !== 'string' || k === 's'; if (chu !== (kieu === 2)) continue; const g = typeof k !== 'string' ? mo(k, v) : k === 's' ? Buffer.from(v).toString('utf8') : k === 'b' ? v !== 0n : k === 'u' ? String(v) : k === 'i' ? String(BigInt.asIntN(64, v)) : Number(BigInt.asIntN(64, v)); if (t.endsWith('*')) ra[t.slice(0, -1)].push(g); else ra[t] = g;
  }
  return ra;
};

/* ---------- nói chuyện với điện thoại ---------- */
export const DT = { SAN: 1, NGU: 2, HOI: 3, DONG_Y: 4, KHOI_HOI: 5, TU_CHOI: 6, HUY: 7, BAN: 8, DAY: 9, THOAT: 10 };
const TENDT = ['', 'sẵn sàng', 'đang chạy ngầm', 'đang hỏi', 'đã đồng ý', 'khỏi hỏi lại', 'từ chối', 'huỷ', 'đang bận', 'đầy bộ nhớ', 'đã đăng xuất'];
const cat = f => { const v = new DataView(f.buffer, f.byteOffset, f.byteLength), l = []; let i = 0; while (i + 4 <= f.byteLength) { const n = v.getUint32(i, true); i += 4; if (i + n > f.byteLength) throw LOI('ma', 'gói tin bị cụt'); l.push(f.subarray(i, i + n)); i += n; } return l; };
const phanNhom = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

/**
 * Xin tin cũ. bao(bước, số liệu): goi, im, ngam, hoi, dongy, nhan, xong từng đợt. nhan(cuộc trò chuyện kèm tin): cất một đợt.
 * noiLai(lỗi vừa gặp, nếu có): đường nối với Zalo đang thông thì trả null; đang đứt thì đợi tới khi có lại rồi trả api đang dùng, không đợi được thì ném lỗi.
 * Trả { cuoc, tin, hong }. Lỗi có code: moi, mang, im, ngu, lau, dut, ma, huy, gianh (do noiLai ném), hoặc số trạng thái điện thoại 6 tới 10, hoặc 'z' + mã Zalo.
 */
export async function keo({ api, ngay, bao = () => {}, nhan, log = () => {}, tinHieu, noiLai = () => null, ma, fetchFn = fetch, ua = '', may = 'Mot Moi', cho = {} }) {
  const C = { im: 25_000, tra: 100_000, hoi: 3 * PHUT, goi: 2 * PHUT, lai: 8000, nghi: 200, dap: 15_000, co: 30, byte: 3500, ...cho }, tu = Date.now() - ngay * 864e5, thoi = () => { if (tinHieu?.aborted) throw LOI('huy', 'người dùng thôi'); };
  let Z = ma || await napMa(fetchFn, ua); thoi(); log(`bộ mã hoá ${Z.ten || 'thử'} dùng được`); const ik = Z.capKhoa(), that = new Map(); let thu = 0, dongY = false, hong = 0, treo = ''; const b64 = b => Buffer.from(b).toString('base64');

  const taiVe = async u => { for (let i = 0; ; i++) { try { const r = await fetchFn(u, { signal: AbortSignal.timeout(2 * PHUT) }); if (!r.ok) throw new Error(`mã ${r.status}`); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i >= 2) throw e; await NGU(1000 * (i + 1)); } } };
  /** Một yêu cầu: gửi, đợi điện thoại đẩy đủ các gói lên, tải về, giải mã. Trả các khúc protobuf. */
  const phien = async (type, priority, queries) => {
    const syncId = crypto.randomBytes(24).toString('base64url').replace(/[-_]/g, 'x').slice(0, 32), ek = Z.capKhoa(), goi = new Map(), id = thu++, L = api.listener; let loi, tong = -1, xong, ko, hen, henIm, danhThuc = false, traLoi = false, ly = 2, maDut; const doi = new Promise((a, b) => { xong = a; ko = e => { loi ??= e; b(e); }; }); doi.catch(() => {});
    if (treo) { L.sendRequest(591, 0, { syncId: treo, toDevice: 0, reason: 2 }, 3000).catch(() => {}); treo = ''; } // lượt trước đứt nối nên chưa báo được cho điện thoại là thôi
    const dat = (ms, e) => { clearTimeout(hen); hen = setTimeout(() => ko(e), ms); }, goiDay = () => { if (danhThuc) return; danhThuc = true; L.sendRequest(592, 0, { syncId, toDevice: 0 }, 3000).then(r => log(`đánh thức điện thoại: mã ${r.code}`), () => {}); };
    const nghe = ({ act, data: d }) => {
      if (String(d?.syncId) !== syncId) return;
      if (act === 'transfer_status') {
        const s = Number(d.status); clearTimeout(henIm); if (!traLoi || s !== DT.SAN) log(`điện thoại: ${TENDT[s] || 'trạng thái ' + s}`); traLoi = true;
        if (s >= DT.TU_CHOI && s <= DT.THOAT) return ko(LOI(s, `điện thoại: ${TENDT[s]}`));
        if (s === DT.NGU) { dat(C.hoi, LOI('ngu', 'điện thoại chạy ngầm quá lâu')); goiDay(); bao('ngam'); } else if (s === DT.HOI) { dat(C.hoi, LOI('lau', 'chưa ai bấm đồng ý trên điện thoại')); bao('hoi'); } else { if (s === DT.DONG_Y || s === DT.KHOI_HOI) { if (!dongY) bao('dongy'); dongY = true; } dat(C.goi, LOI('dut', 'điện thoại ngừng gửi giữa chừng')); }
        return;
      }
      if ((act !== 'upload_batch' && act !== 'transfer_error') || typeof d.idx !== 'number' || goi.has(d.idx)) return; clearTimeout(henIm); traLoi = true;
      const err = act === 'transfer_error' ? Number(d.errorCode ?? d.err ?? -1) : Number(d.err) || 0, g = { ...d, err }; if (!err && d.msgUrl) { g.tep = taiVe(d.msgUrl); g.tep.catch(() => {}); } goi.set(d.idx, g); if (d.isLast) tong = d.idx + 1; bao('nhan', { goi: goi.size, tong }); if (goi.size === tong) xong(); else dat(C.goi, LOI('dut', 'điện thoại ngừng gửi giữa chừng'));
    };
    const dut = ma => { maDut = Number(ma) || 0; ko(Object.assign(LOI('mang', `mất kết nối với Zalo giữa chừng${maDut ? `, mã ${maDut}` : ''}`), { maDut })); }, huy = () => ko(LOI('huy', 'người dùng thôi')); L.on('sync_event', nghe); L.on('closed', dut); L.on('disconnected', dut); tinHieu?.addEventListener('abort', huy, { once: true });
    try {
      let r; try { r = await Promise.race([L.sendRequest(590, 0, { syncId, syncType: 0, ek: b64(ek.chung), ik: b64(ik.chung), toDevice: 0, tempKey: '', deviceName: may, req: { type, priority, queries, batchSize: 2000 }, ver: 1, ussidx: id }, C.dap), doi.then(() => ({}))]); } catch (e) { throw loi || Object.assign(LOI('mang', `Zalo không nhận yêu cầu: ${e.message}`), { maDut: 0 }); }
      const c = Number(r.code || r.data?.err || 0); if (type === 'conversation' || c) log(`gửi yêu cầu sang điện thoại: mã ${c}${r.message ? ` ${r.message}` : ''}`); if (c) throw LOI(`z${c}`, `Zalo từ chối yêu cầu: ${r.message || c}`);
      if (!traLoi && !goi.size) { if (type === 'conversation') bao('goi'); dat(C.tra, LOI('im', 'điện thoại không trả lời')); henIm = setTimeout(() => { log('điện thoại chưa trả lời, đánh thức'); bao('im'); goiDay(); }, C.im); } await doi; ly = 1;
    } catch (e) { if (e.code === 'huy') ly = 0; if (e.maDut !== undefined) treo = syncId; throw e; } finally { clearTimeout(hen); clearTimeout(henIm); L.off('sync_event', nghe); L.off('closed', dut); L.off('disconnected', dut); tinHieu?.removeEventListener('abort', huy); L.sendRequest(591, 0, { syncId, toDevice: 0, reason: ly }, 3000).catch(() => {}); }
    const l = [...goi.values()].sort((a, b) => a.idx - b.idx), ra = []; let khoa = null, loiCuoi = null; for (const g of l) if (!g.tep) { hong++; log(`gói ${g.idx} điện thoại báo hỏng, mã ${g.err}`); }
    for (const g of [...l.filter(g => g.batchType === 2), ...l.filter(g => g.batchType !== 2)]) if (g.tep) try {
      for (const k of cat(await g.tep)) { let b; if (g.batchType === 2) { const m = Z.moDau(k, ik, ek); khoa = m.phien; b = m.chu; } else { if (!khoa) throw LOI('ma', 'thiếu khoá của phiên'); b = Z.moTin(k, khoa); } if (b.length) ra.push(await giaiNen(b)); await NGU(0); }
    } catch (e) { hong++; loiCuoi = e; log(`gói ${g.idx} hỏng: ${e.message}`); } if (loiCuoi && !ra.length) throw loiCuoi; return ra;
  };
  /** Mã người và nhóm trong gói là mã che, phải hỏi Zalo ra mã thật */
  const doiMa = async l => { for (const n of phanNhom([...new Set(l)].filter(x => x && x !== '-1' && !that.has(x)), 50)) { let r; for (let i = 0; ; i++) try { r = await api.decryptGlobalID(n); break; } catch (e) { if (i >= 2) throw LOI('mang', `không đổi được mã người gửi: ${e.message}`); await nghi(1500, tinHieu); } for (const [a, b] of Object.entries(r?.data ?? {})) if (b) that.set(a, String(b)); await NGU(C.nghi); } };

  /** Đứt đường nối thì đợi có lại đường rồi đi tiếp trong cùng lượt này, không phải hỏi lại những đợt đã xong. Đăng nhập lại thì api là cái mới. */
  const coLai = async e => { const a = await noiLai(e); if (a) api = a; return !!a; };

  let dau; for (;;) { thoi(); await coLai(); try { dau = await phien('conversation', 0, [{ partition: '', from: tu, to: Number.MAX_SAFE_INTEGER, limit: HET }]); break; } catch (e) { if (e.code !== 'mang' || !await coLai(e)) throw e; } }
  const cuoc = new Map(); for (const k of dau) for (const c of mo(GOI_CUOC, k).conversations) if (c.convId) cuoc.set(`${c.convType === 2 ? 'group' : 'oneone'}/${c.convId}`, c);
  await doiMa([...cuoc.values()].map(c => c.convId)); const ds = [...cuoc].filter(([, c]) => that.has(c.convId)).sort((a, b) => b[1].lastTs - a[1].lastTs); let tin = 0, qua = 0; log(`${cuoc.size} cuộc trò chuyện, đổi được mã ${ds.length}`); bao('cuoc', { tong: ds.length });
  // Zalo Web không bao giờ hỏi quá 30 cuộc một lần. Lệnh dài quá chừng 4 nghìn byte thì Zalo cắt luôn đường nối (mã 1009), nên mỗi đợt có trần cả về số cuộc lẫn số byte.
  const cauHoi = ([p, c]) => ({ partition: p, from: tu, to: c.lastTs, limit: HET }), dot = (i, co) => { let k = 0, b = 2; while (k < co && i + k < ds.length) { b += Buffer.byteLength(JSON.stringify(cauHoi(ds[i + k]))) + 1; if (k && b > C.byte) break; k++; } return ds.slice(i, i + k); };
  let co = C.co; for (let i = 0; i < ds.length;) {
    let n = dot(i, co), nho = 0, vuaNoi = false;
    // Đứt giữa chừng thì xin lại đúng đợt đó, thêm hai lần. Các đợt trước đã cất rồi nên không mất.
    for (let lan = 0; ;) { thoi(); await coLai(); try {
      const M = new Map(n.map(([k]) => [k, new Map()])); for (const k of await phien('message', 2, n.map(cauHoi))) for (const p of mo(GOI_TIN, k).partitions) { const m = M.get(p.id); if (m) for (const t of p.messages) m.set(t.globalId !== '0' ? t.globalId : `c${t.clientId}`, t); }
      await doiMa([...M.values()].flatMap(m => [...m.values()].flatMap(t => [t.senderId, t.meta?.quote?.ownerId])));
      const ra = n.map(([p, c]) => ({ threadId: that.get(c.convId), type: c.convType === 2 ? 1 : 0, messages: [...M.get(p).values()].sort((a, b) => a.timestamp - b.timestamp).map(t => ({ msgId: t.globalId, cliMsgId: t.clientId, uidFrom: that.get(t.senderId) || '', ts: t.timestamp, msgType: t.msgType, content: t.content, meta: t.meta, chuTrich: that.get(t.meta?.quote?.ownerId) || '' })) }));
      await nhan(ra); tin += ra.reduce((s, c) => s + c.messages.length, 0); break;
    } catch (e) {
      // Vừa nối lại thì điện thoại có khi còn tưởng đang gửi lượt cũ nên báo bận, đợi một chút là được
      if (!['mang', 'dut', 'ma'].includes(e.code) && !(vuaNoi && e.code === DT.BAN)) throw e; log(`đợt ${n.length} cuộc từ cuộc ${qua + 1} hỏng, xin lại: ${e.message}`);
      // Hỏi mà bị cắt đường nối hay không được nhận thì lần sau hỏi ít đi một nửa. Zalo nói thẳng là lệnh quá dài, hoặc bị hai lần liền, thì các đợt sau cũng giữ cỡ nhỏ đó.
      if (e.maDut !== undefined && n.length > 1) { n = n.slice(0, n.length >> 1); if (nho++ || e.maDut === 1009) co = n.length; }
      if (e.code === 'mang' && await coLai(e)) { vuaNoi = true; continue; } // đợi nối lại không tính là một lần thử
      if (lan++ >= 2) throw e; if (e.code === 'ma' && Z.lai) Z = Z.lai(); await nghi(e.code === 'mang' ? C.lai * lan : C.lai, tinHieu); } }
    qua += n.length; i += n.length; bao('tin', { tin, qua, tong: ds.length }); await NGU(C.nghi);
  }
  return { cuoc: ds.length, tin, hong };
}
