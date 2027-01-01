/* Quét mã QR ngay trên máy: từ ảnh trong tin, ảnh có sẵn, ảnh vừa chép, camera. Trình duyệt đọc được mã QR thì dùng của trình duyệt, không thì dùng jsQR (public/jsqr.js).
   Mã là chữ của người lạ nên app chỉ cho xem rồi để người dùng bấm, không bao giờ tự mở link. Cuối tệp là mã QR kết bạn của chính mình. */
import { $, D, H, acc, anToast, api, chep, dlg, esc, ic, lam, so, toast } from './chung.js';
import { coChuyen } from './chuyen.js';
import { anMenu } from './chuot.js';
import { linkZalo } from './doan.js';
import { layTep } from './xem.js';
import { luuTheNH } from './nganhang.js';
import { zaloDung } from './nhom.js';

const VO = () => !!window.MotMoi, TAY = matchMedia('(pointer:coarse)').matches, nghi = ms => new Promise(r => setTimeout(r, ms));

/* ---------- đọc mã ---------- */
let bo = null, may; const JSQR = () => (bo ??= import('./jsqr.js').then(() => window.jsQR, () => { bo = null; throw new Error('Chưa tải được phần đọc mã QR, thử lại khi có mạng.'); }));
const mayDoc = async () => { if (may === undefined) may = await (async () => ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code') ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null))().catch(() => null); return may; };
/** Một phần của ảnh, thu về cạnh dài nhất là to */
const cat = (g, x, y, w, h, to) => { const t = Math.min(1, to / Math.max(w, h)), k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w * t)); k.height = Math.max(1, Math.round(h * t)); const c = k.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.drawImage(g, x, y, w, h, 0, 0, k.width, k.height); return c.getImageData(0, 0, k.width, k.height); };
/** Mọi mã QR khác nhau trong một ảnh. Thử cả tấm ở vài cỡ, không ra thì soi từng góc, vì mã nhỏ trong ảnh chụp to hay lọt lưới. */
export const docAnh = async (g, w, h) => {
  const ra = new Set(); if (Math.min(w, h) < 21) return []; /* mã nhỏ nhất đã 21 ô mỗi cạnh */ const m = await mayDoc(); if (m) try { for (const x of await m.detect(g)) if (x.rawValue) ra.add(x.rawValue); } catch { /* ảnh dạng lạ thì để jsQR lo */ } if (ra.size) return [...ra];
  const doc = await JSQR(), thu = async (...o) => { await nghi(0); const d = cat(g, ...o), r = doc(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' }); if (r?.data) ra.add(r.data); };
  for (const to of [1000, 1800, 600]) { await thu(0, 0, w, h, to); if (ra.size) break; if (Math.max(w, h) <= 600) break; }
  if (Math.max(w, h) > 500) for (const [x, y] of [[0, 0], [0.4, 0], [0, 0.4], [0.4, 0.4], [0.2, 0.2]]) await thu(w * x, h * y, w * 0.6, h * 0.6, 1000); return [...ra];
};
const docTep = async b => { const g = await createImageBitmap(b).catch(() => { throw new Error('Không mở được ảnh này.'); }); try { return await docAnh(g, g.width, g.height); } finally { g.close(); } };

/* ---------- mã nói gì ---------- */
const tlv = s => { const o = {}; for (let i = 0; i + 4 <= s.length;) { const k = s.slice(i, i + 2), n = Number(s.slice(i + 2, i + 4)); if (!/^\d\d$/.test(k) || !Number.isInteger(n)) break; o[k] = s.slice(i + 4, i + 4 + n); i += 4 + n; } return o; };
/** Mã chuyển khoản VietQR (chuẩn EMV của NAPAS): ngân hàng, số tài khoản, số tiền, lời nhắn */
export const docVietQR = s => { if (!/^0002\d\d/.test(s)) return null; const o = tlv(s), m = tlv(o['38'] || ''), b = tlv(m['01'] || ''); return m['00'] === 'A000000727' && /^\d{6}$/.test(b['00'] || '') && /^[\dA-Za-z]{4,24}$/.test(b['01'] || '') ? { bin: b['00'], so: b['01'], tien: Number(o['54']) || 0, chu: tlv(o['62'] || '')['08'] || '', ten: o['59'] || '' } : null; };
const docWifi = s => { if (!/^WIFI:/i.test(s)) return null; const o = {}; for (const m of s.slice(5).matchAll(/([TSPH]):((?:\\.|[^;\\])*);/gi)) o[m[1].toUpperCase()] = m[2].replace(/\\(.)/g, '$1'); return o.S ? o : null; };
const dong = L => `<dl class="hsi">${L.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`, chepN = (v, t) => `<button class="b" data-a="qrchep" data-v="${esc(v)}">${ic('chep')}${t}</button>`;
let KQ = [];
const o1 = (s, i, NH) => {
  const z = linkZalo(s), nh = docVietQR(s), wf = docWifi(s), web = /^https?:\/\/[^\s]+$/i.test(s); if (z) return `<h3>${z.nhom ? 'Link mời vào nhóm Zalo' : `Số Zalo ${esc(z.so)}`}</h3><div class="row wrap"><button class="b p" data-a="qrzalo" data-v="${i}">${z.nhom ? 'Xem nhóm' : 'Tìm người này trên Zalo'}</button>${chepN(s, 'Sao chép link')}</div>`;
  if (nh) { const b = NH.find(b => Number(b.bin) === Number(nh.bin)); return `<h3>Mã chuyển khoản ngân hàng</h3>${dong([['Ngân hàng', b ? b.ten : `Mã ${nh.bin}`], ['Số tài khoản', nh.so], ['Chủ tài khoản', nh.ten], ['Số tiền', nh.tien ? `${so(nh.tien)} đồng` : ''], ['Nội dung', nh.chu]])}<div class="row wrap">${chepN(nh.so, 'Sao chép số tài khoản')}<button class="b" data-a="qrluu" data-v="${i}">${ic('dau')}Lưu vào danh sách</button></div>`; }
  if (wf) return `<h3>Mạng wifi</h3>${dong([['Tên mạng', wf.S], ['Mật khẩu', wf.P]])}${wf.P ? `<div class="row wrap">${chepN(wf.P, 'Sao chép mật khẩu')}</div>` : ''}`;
  if (web) { let h = ''; try { h = new URL(s).hostname; } catch { /* địa chỉ méo thì chỉ cho chép */ } const cuaZ = /(^|\.)(zalo\.me|zaloapp\.com)$/i.test(h); return `<h3>${cuaZ ? 'Mã của Zalo' : `Link tới ${esc(h || 'một trang web')}`}</h3><p class="code nho">${esc(s)}</p>${cuaZ ? '<p class="sm dim">Mã kết bạn, mã đăng nhập kiểu này chỉ Zalo đọc được. Mở bằng trình duyệt, hoặc quét bằng Zalo trên điện thoại.</p>' : '<p class="sm dim">Xem kỹ địa chỉ trước khi mở, nhất là khi mã do người lạ gửi.</p>'}<div class="row wrap">${h ? `<a class="b" href="${esc(s)}" target="_blank" rel="noopener noreferrer">Mở link</a>` : ''}${chepN(s, 'Sao chép link')}</div>`; }
  return `<h3>Nội dung trong mã</h3><p class="pre code nho">${esc(s.slice(0, 3000))}</p><div class="row wrap">${chepN(s, 'Sao chép')}</div>`;
};
const hien = async L => { tat(); KQ = L; const NH = L.some(docVietQR) ? (await api('nganhang').catch(() => ({}))).ds || [] : []; if (KQ !== L) return; dlg(L.length > 1 ? `Có ${L.length} mã QR` : 'Mã QR', `<div class="scroll2 qrk">${L.map((s, i) => `<section>${o1(s, i, NH)}</section>`).join('')}</div>`, 'qrd'); };
const KHONG = 'Không thấy mã QR nào trong ảnh này. Thử ảnh rõ hơn, hoặc cắt sát vào mã.';
/** Trong lúc đọc thì báo đang làm. Đọc xong mà người dùng đã sang chỗ khác thì thôi. */
let lan = 0; const xuLy = async lay => {
  const t = ++lan; let bao1 = false, L; const h = setTimeout(() => { bao1 = true; toast('Đang đọc mã QR.', null, 60_000); }, 400), xong = () => { clearTimeout(h); if (bao1 && t === lan) anToast(); };
  try { L = await lay(); } catch (e) { xong(); if (t === lan) throw e; return; } xong(); if (t === lan) return L.length ? hien(L) : bao(KHONG);
};
const bao = t => { const e = $('.qrb', D); if (e) { e.hidden = false; e.textContent = t; } else toast(t, null, 6000); };
/** x: "số tin/thứ tự" hay "k…/0" của một ảnh đang có trong app */
export const quetTin = x => { anMenu(); const k = x.includes('/') ? x : `${x}/0`; return xuLy(async () => { await layTep(k); const r = await fetch(`/f/${k}`); if (!r.ok) throw new Error('Chưa lấy được ảnh này.'); return docTep(await r.blob()); }); };

/* ---------- bảng quét ---------- */
let CAM = null; const tat = () => { const c = CAM; CAM = null; if (c) { c.het = true; for (const t of c.st?.getTracks() || []) t.stop(); } };
for (const k of ['close', 'thaybang']) D.addEventListener(k, tat);
export const moQuet = () => { anMenu(); const cam = !VO() && !window.MotMoiPC && navigator.mediaDevices?.getUserMedia; /* app cài trên máy tính, điện thoại không mở camera cho trang */ dlg('Quét mã QR', `<div class="qrv" hidden><video playsinline muted></video></div><p class="sm dim">Mã vào nhóm Zalo, số điện thoại Zalo, mã chuyển khoản, link, wifi đều đọc được.${TAY ? '' : ' Dán ảnh bằng Ctrl V cũng được.'}</p><p class="warn qrb" role="alert" hidden></p><div class="row wrap">${cam ? `<button class="b p" data-a="qrcam">${ic('chup')}Dùng camera</button>` : ''}${VO() ? `<button class="b p" data-a="qrchon" data-v="1">${ic('chup')}Chụp mã QR</button>` : ''}<button class="b" data-a="qrchon">${ic('anh')}Chọn ảnh có mã</button><button class="b" data-a="qrtoi">Mã QR của tôi</button></div>`, 'qrd'); };
const moCam = async e => {
  tat(); const c = CAM = {}, v = $('.qrv video', D); e.disabled = true; $('.qrb', D).hidden = true;
  try { c.st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); } catch (x) { e.disabled = false; if (CAM === c) CAM = null; return bao(x.name === 'NotFoundError' ? 'Máy này không có camera. Chọn một ảnh có mã.' : x.name === 'NotAllowedError' ? 'Trình duyệt chưa được phép dùng camera. Cho phép ở biểu tượng ổ khoá cạnh địa chỉ, hoặc chọn một ảnh có mã.' : 'Không mở được camera. Có thể app khác đang dùng. Chọn một ảnh có mã.'); }
  if (c.het || !v.isConnected) { for (const t of c.st.getTracks()) t.stop(); return; } v.srcObject = c.st; v.parentElement.hidden = false; e.hidden = true; await v.play().catch(() => {}); const m = await mayDoc(), doc = m ? null : await JSQR();
  while (CAM === c && v.isConnected) { await nghi(180); if (CAM !== c || !v.videoWidth) continue; let s = ''; try { if (m) s = (await m.detect(v))[0]?.rawValue || ''; else { const d = cat(v, 0, 0, v.videoWidth, v.videoHeight, 640); s = doc(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' })?.data || ''; } } catch { /* khung hình chưa sẵn */ } if (s && CAM === c) { navigator.vibrate?.(40); return hien([s]); } }
};
D.addEventListener('paste', e => { if (!D.classList.contains('qrd')) return; const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/')); if (!f) return; e.preventDefault(); e.stopPropagation(); lam(xuLy)(() => docTep(f)); });
D.addEventListener('dragover', e => { if (D.classList.contains('qrd')) e.preventDefault(); }); D.addEventListener('drop', e => { if (!D.classList.contains('qrd')) return; e.preventDefault(); e.stopPropagation(); const f = [...e.dataTransfer?.files || []].find(f => f.type.startsWith('image/')); if (f) lam(xuLy)(() => docTep(f)); });

/* ---------- mã QR kết bạn của mình ---------- */
let TOI = null; const nickQR = () => zaloDung()?.id;
export const qrToi = async a => { anMenu(); const { anh } = await api(`hoso/qr?acc=${a}`), { k } = await api(`nguoi/anhto?id=${encodeURIComponent(anh.split('?')[0])}`).catch(() => ({})); TOI = k && `k${k}/0`; const co = navigator.clipboard?.write && window.ClipboardItem; dlg('Mã QR kết bạn', `<p>Người khác quét mã này bằng Zalo để kết bạn với ${esc(acc(a).who || acc(a).name)}.</p><img class="dbqr" src="/a/${esc(anh)}" alt="Mã QR kết bạn">${TOI ? `<div class="row wrap">${coChuyen() ? `<button class="b p" data-a="chuyentiep" data-v="${TOI}">${ic('chuyen')}Gửi cho người khác</button>` : ''}<button class="b" data-a="tai1" data-v="${TOI}">${ic('tai')}Lưu ảnh</button>${co ? `<button class="b" data-a="chepanh" data-v="${TOI}">${ic('chep')}Sao chép ảnh</button>` : ''}</div>` : ''}`); };

export const AQR = {
  qrtoi: x => { const a = x || nickQR(); if (!a) throw new Error('Cần một Zalo đang nối để lấy mã QR.'); return qrToi(a); },
  quetqr: x => (x ? quetTin(x) : moQuet()), qrcam: (x, e) => moCam(e), qrchon: x => { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; if (x) f.capture = 'environment'; f.addEventListener('change', () => { if (f.files[0]) lam(xuLy)(() => docTep(f.files[0])); }); f.click(); },
  qrchep: async x => { await chep(x); toast('Đã sao chép.'); }, qrzalo: x => H.lenh('zlink', '', { getAttribute: () => KQ[Number(x)] }), qrluu: x => { const n = docVietQR(KQ[Number(x)]); return n && luuTheNH({ bin: n.bin, stk: n.so, chu: n.ten }); },
};
