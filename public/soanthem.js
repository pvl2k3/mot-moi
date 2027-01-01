/* Phần thêm của ô soạn tin: biểu cảm vừa dùng và ô tìm, khung xem trước link, gửi cả thư mục, gửi vị trí, phím tắt mở ảnh và tệp. */
import { $, D, H, S, ST, acc, anToast, api, dlg, esc, flat, ic, lam, mb, nut, toast } from './chung.js';
import { HINH } from './bieu.js';
import { anMenu, bang } from './chuot.js';
import { N, chen, day, duocGui, taiLen } from './chat.js';
import { TEN } from './tenhinh.js';

/** Đang ở một cuộc Zalo gửi được */
export const laZ = (c = S.c) => !!c && c.type !== 2 && !c.tg && !c.ms && !c.wx;

/* ---------- vừa dùng ---------- */
const GAN = { hinh: 'mm.hinh', dan: 'mm.dan' }, doc = k => { try { return JSON.parse(localStorage[GAN[k]] || '[]'); } catch { return []; } }, khoa = x => (typeof x === 'string' ? x : x.id); let lucGan = 0;
/** Biểu cảm, nhãn dán vừa dùng ở máy khác thì máy này cũng thấy. Máy chủ giữ bản chung, ở đây chỉ là bản đệm để bảng mở ra là có ngay. */
export const napGan = async () => { if (Date.now() - lucGan < 60_000) return; lucGan = Date.now(); try { const r = await api('ganday'); for (const k in GAN) { const co = new Set(r[k].map(khoa)); localStorage[GAN[k]] = JSON.stringify([...r[k], ...doc(k).filter(x => !co.has(khoa(x)))].slice(0, 24)); } } catch { lucGan = 0; } };
let hGan = 0; const nhoHinh = h => { const L = [h, ...doc('hinh').filter(x => x !== h)].slice(0, 24); localStorage[GAN.hinh] = JSON.stringify(L); clearTimeout(hGan); hGan = setTimeout(() => api('ganday', { hinh: L }).catch(() => {}), 1500); };

/* ---------- bảng biểu cảm ---------- */
const o1 = l => `<div class="hinh">${l.map(i => `<button data-a="chenhinh" data-v="${i}" title="${esc((TEN.get(i) || '').split(' ').slice(0, 4).join(' '))}">${i}</button>`).join('')}</div>`, khoi = (t, l) => (l.length ? `<h3 class="sm dim">${t}</h3>${o1(l)}` : '');
const caBang = () => khoi('Vừa dùng', doc('hinh').slice(0, 16)) + HINH.map(([t, l]) => khoi(t, l)).join('');
const veHinh = q => { const e = $('#hinhds'), k = flat(q.trim()); if (!e) return; if (!k) { e.innerHTML = caBang(); return; } const L = HINH.flatMap(([, l]) => l).filter(i => ` ${flat(TEN.get(i) || '')}`.includes(` ${k}`)); e.innerHTML = L.length ? o1(L) : '<p class="dim">Không có biểu cảm nào khớp.</p>'; };
document.addEventListener('input', e => { if (e.target.id === 'hinhq') veHinh(e.target.value); });
document.addEventListener('keydown', e => { if (e.target.id === 'hinhq' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#hinhds button')?.click(); } });

/* ---------- khung xem trước link ---------- */
/** Địa chỉ web đầu tiên trong chữ, bỏ dấu câu dính ở cuối */
export const linkDau = t => { let u = /https?:\/\/[^\s<>"]+/i.exec(t || '')?.[0] || ''; while (/[.,;:!?)\]}'’”]$/.test(u) && !(u.endsWith(')') && u.includes('('))) u = u.slice(0, -1); return /^https?:\/\/[^/]+\.[^/]{2,}/i.test(u) ? u : ''; };
/** Địa chỉ sẽ gửi kèm khung xem trước, rỗng là không. Zalo không cho khung này đi chung với chữ đậm, tên nhắc, trích dẫn hay tệp. */
export const lkGui = (n, t = n.chu) => { if (!laZ() || !duocGui() || n.sua || n.trich || n.khan || n.tep.length || n.st.length || n.tag.some(x => t.includes(`@${x.ten}`))) return ''; const u = linkDau(t); return u && n.lkBo !== u ? u : ''; };
const NHO = new Map(); let hLk = 0;
export const veLk = () => { const e = $('#lkx'); if (!e) return; const u = lkGui(N()), x = u && NHO.get(`${S.c.acc} ${u}`); if (!x) { if (e.innerHTML) e.replaceChildren(); return; } let noi = ''; try { noi = new URL(x.href).hostname.replace(/^www\./, ''); } catch { /* địa chỉ lạ thì khỏi ghi tên trang */ } const h = `<div class="tl lkx">${x.hinh ? `<img src="${esc(x.hinh)}" alt="" referrerpolicy="no-referrer">` : ic('lien')}<span class="grow"><b class="mot">${esc(x.ten || noi)}</b><span class="mot">${esc(x.mota || noi)}</span></span>${nut('lkbo', 'x', 'Gửi link không kèm khung xem trước', u)}</div>`; if (e.lk !== h) { e.innerHTML = h; e.lk = h; } else if (!e.innerHTML) e.innerHTML = h; };
/** Gọi sau mỗi lần chữ trong ô soạn đổi: ngừng gõ nửa giây thì hỏi Zalo xem trang đó có gì */
export const goLk = () => { clearTimeout(hLk); veLk(); const u = lkGui(N()), id = S.conv, k = `${S.c.acc} ${u}`; if (!u || NHO.has(k)) return; hLk = setTimeout(async () => { try { const { xem } = await api(`linkxem?id=${encodeURIComponent(id)}&u=${encodeURIComponent(u)}`); NHO.set(k, xem); if (NHO.size > 100) NHO.delete(NHO.keys().next().value); } catch { return; } if (S.conv === id) veLk(); }, 500); };

/* ---------- gửi cả thư mục ---------- */
const BANG = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const maCrc = async f => { let c = 0xffffffff; const r = f.stream().getReader(); for (;;) { const { done, value } = await r.read(); if (done) return (c ^ 0xffffffff) >>> 0; for (let i = 0; i < value.length; i++) c = BANG[(c ^ value[i]) & 255] ^ (c >>> 8); } };
const RAC = /^(\.DS_Store|Thumbs\.db|desktop\.ini|~\$.*)$/i;
/** Gom nhiều tệp thành một tệp .zip ngay trong trình duyệt. Không nén, chỉ xếp chung, nên nhanh và không tốn bộ nhớ. L: [{ ten: đường dẫn trong thư mục, f: File }] */
export const gomZip = async (L, tenZip) => {
  const P = [], D1 = []; let vi = 0; for (const { ten, f } of L) {
    const n = new TextEncoder().encode(ten.normalize('NFC')), t = new Date(f.lastModified || Date.now()), c = await maCrc(f), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(10, (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), true); h.setUint16(12, (Math.max(0, t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate(), true); h.setUint32(14, c, true); h.setUint32(18, f.size, true); h.setUint32(22, f.size, true); h.setUint16(26, n.length, true);
    const d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); new Uint8Array(d.buffer).set(new Uint8Array(h.buffer, 4, 26), 6); d.setUint32(42, vi, true); P.push(h, n, f); D1.push(d, n); vi += 30 + n.length + f.size;
  }
  const dai = D1.reduce((a, x) => a + x.byteLength, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, L.length, true); z.setUint16(10, L.length, true); z.setUint32(12, dai, true); z.setUint32(16, vi, true); return new File([...P, ...D1, z], tenZip, { type: 'application/zip' });
};
/** c: cuộc nhận, chụp lúc bắt đầu vì gom lâu, tới lúc xong chủ có khi đang mở cuộc khác */
const guiThuMuc = async (ten, L, c) => {
  L = L.filter(x => !RAC.test(x.ten.split('/').at(-1))); if (!L.length) return toast(`Thư mục ${ten} không có tệp nào.`); const tong = L.reduce((a, x) => a + x.f.size, 0), muc = acc(c.acc).muc?.mb || 100; if (L.length > 60_000 || tong > muc * 1048576) return toast(`Thư mục ${ten} nặng ${mb(tong)}, chỗ này chỉ gửi được tới ${mb(muc * 1048576)}. Chia nhỏ ra rồi gửi.`, null, 9000);
  if (tong > 30 * 1048576) toast(`Đang gom thư mục ${ten}, ${L.length} tệp`, null, 60_000); const f = await gomZip(L, `${ten.replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || 'thu-muc'}.zip`); if (!duocGui(c)) return toast(`Chưa đính kèm được thư mục ${ten}: cuộc trò chuyện này đang không gửi được.`, null, 9000);
  if (taiLen([f], c.id, false, c)) toast(`Đã gom ${L.length} tệp trong thư mục ${ten} thành một tệp nén${c.id === S.conv ? '' : `, nằm trong ô soạn ${c.kin ? 'của cuộc lúc nãy' : `gửi ${c.name}`}`}.`, null, c.id === S.conv ? undefined : 9000);
};
/** Đọc hết một thư mục được kéo vào, kể cả thư mục con */
const docThu = async (e, duong = '') => { if (e.isFile) return [{ ten: duong + e.name, f: await new Promise((ok, ko) => e.file(ok, ko)) }]; const r = e.createReader(), ra = []; for (;;) { const l = await new Promise((ok, ko) => r.readEntries(ok, ko)); if (!l.length) return ra; for (const x of l) ra.push(...await docThu(x, `${duong}${e.name}/`)); } };
/** Kéo thả: tệp lẻ thì trả về để gửi như thường, thư mục thì gom lại thành tệp nén. Phải gọi ngay trong lúc thả, trễ một nhịp là trình duyệt quên mất các món đang kéo. */
export const layKeo = dt => { const thu = [], tep = []; for (const i of dt.items || []) { if (i.kind !== 'file') continue; const e = i.webkitGetAsEntry?.(); if (e?.isDirectory) thu.push(e); else { const f = i.getAsFile(); if (f) tep.push(f); } } const c = S.c; if (thu.length) lam(async () => { for (const e of thu) await guiThuMuc(e.name, await docThu(e), c); })(); return thu.length ? tep : [...dt.files]; };
export const coThuMuc = 'webkitdirectory' in HTMLInputElement.prototype && matchMedia('(pointer:fine)').matches;
const chonThuMuc = () => { anMenu(); const c = S.c, f = document.createElement('input'); f.type = 'file'; f.webkitdirectory = true; f.addEventListener('change', lam(async () => { const L = [...f.files]; if (L.length) await guiThuMuc(L[0].webkitRelativePath.split('/')[0] || 'thu-muc', L.map(x => ({ ten: x.webkitRelativePath || x.name, f: x })), c); })); f.click(); };

/* ---------- gửi vị trí ---------- */
const viTri = async () => {
  anMenu(); const id = S.conv; if (!navigator.geolocation) throw new Error('Máy này không cho biết vị trí.'); toast('Đang lấy vị trí', null, 20_000);
  const p = await new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, e => ko(new Error(e.code === 1 ? 'Máy đang chặn app xem vị trí. Cho phép trong phần quyền của trình duyệt hoặc của app rồi bấm lại.' : 'Chưa lấy được vị trí. Ra chỗ thoáng hoặc bật định vị rồi bấm lại.')), { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }));
  anToast(); if (S.conv !== id) return; const { latitude: a, longitude: b, accuracy: s } = p.coords, u = `https://maps.google.com/?q=${a.toFixed(6)},${b.toFixed(6)}`;
  dlg('Gửi vị trí của tôi', `<p>Đang ở <a href="${u}" target="_blank" rel="noopener noreferrer">${a.toFixed(5)}, ${b.toFixed(5)}</a>, sai số chừng ${s < 1000 ? `${Math.round(s)} m` : `${(s / 1000).toFixed(1)} km`}.</p><p class="sm dim">${esc(S.c.name)} nhận một link, bấm vào là mở bản đồ.${s > 200 ? ' Sai số đang lớn vì máy này không có định vị GPS, gửi từ điện thoại sẽ đúng hơn.' : ''}</p><div class="row"><button class="b p" data-a="vitri2" data-v="${u}">Gửi</button><button class="b" data-a="dong">Thôi</button></div>`);
};

/* ---------- phím tắt ---------- */
document.addEventListener('keydown', e => {
  if (!ST || $('#app').hidden || D.open || e.isComposing) return; if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^Digit[123]$/.test(e.code)) { e.preventDefault(); return e.code === 'Digit1' ? H.go('hopthu') : H.lenh('dbmuc', e.code === 'Digit2' ? 'ban' : 'nhom'); }
  if (e.altKey || !(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(), thu = $('#soanthu');
  if (k === 'o' && thu?.checkVisibility() && (thu.contains(e.target) || (e.target === document.body && !thu.classList.contains('nho')))) { e.preventDefault(); H.lenh('thkep', ''); } /* đang viết thư thì tệp vào thư, không vào cuộc đang mở phía sau */ else if (k === 'o' && S.conv && $('#draft') && duocGui()) { e.preventDefault(); H.lenh(e.shiftKey || S.c.type === 2 ? 'chontep' : 'chonanh', ''); } else if (k === 'f' && e.shiftKey) { const q = $('#q'); if (q) { e.preventDefault(); q.focus(); q.select(); } }
});

export const AST = {
  banghinh: (x, e) => { const r = e.getBoundingClientRect(); bang(`<div class="find">${ic('tim')}<input id="hinhq" type="search" autocomplete="off" aria-label="Tìm biểu cảm" placeholder="Tìm biểu cảm, ví dụ cảm ơn"></div><div id="hinhds">${caBang()}</div>`, r.left, r.top, 'hinhs', true); if (matchMedia('(pointer:fine)').matches) $('#hinhq').focus({ preventScroll: true }); napGan().then(() => { if ($('#hinhq')?.value === '') veHinh(''); }); },
  chenhinh: x => { nhoHinh(x); chen(x); }, lkbo: u => { N().lkBo = u; veLk(); $('#draft')?.focus({ preventScroll: true }); }, chonthumuc: () => chonThuMuc(), vitri: () => viTri(),
  vitri2: async u => { D.close(); await day({ text: u, lk: laZ() ? u : undefined }); },
};
