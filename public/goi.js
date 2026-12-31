/* Gọi thoại Zalo ngay trong app: bảng cuộc gọi nổi, micro và loa. Tiếng đi: may-tieng.js (luồng âm thanh) ↔ goi-tho.js (đường nối) ↔ máy chủ ↔ Zalo.
   Trong app cài trên điện thoại (vo.js có VO) thì mã gốc của app giữ micro, loa và đường nối, vì khoá màn hình là trang bị ngưng. Trang chỉ hiện nút và làm theo trạng thái app báo. */
import { $, D, S, ST, acc, api, av, dlg, esc, hienTB, ic, nut, toast } from './chung.js';
import { banKhi } from './banmoi.js';
import { chuaKhoa } from './khoaman.js';

const VO = window.MotMoi;
/** C: cuộc gọi máy chủ đang báo. T: micro và đường tiếng của riêng cửa sổ này. */
let C = null, T = null, moc = 0, hen = 0, nho = false, xin = null, R = null, cuHtml = '';
const ngu = ms => new Promise(r => setTimeout(r, ms)), cuaToi = () => !!(T && (!T.so || T.so === C?.so)), dangGoi = () => !!C && C.st !== 'het'; for (const f of [banKhi, chuaKhoa]) f(() => dangGoi() || !!xin || !!T);
const dem = s => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, giay = () => Math.max(0, Math.floor((performance.now() - moc) / 1000));

/* ---------- bảng cuộc gọi: luôn nổi trên cùng, kể cả khi đang mở hộp thoại ---------- */
const P = document.createElement('section'); P.id = 'goiv'; P.popover = 'manual'; P.setAttribute('aria-label', 'Cuộc gọi'); document.body.append(P);
// Hộp thoại đang mở làm mọi thứ ngoài nó không bấm được, nên bảng phải nằm trong hộp thoại rồi về chỗ cũ khi hộp đóng.
const datCho = () => { const kh = $('#khoam'), n = kh?.open ? kh : D.open ? D : document.body; if (P.parentNode !== n) n.append(P); const hien = !!(C || xin); if (hien && !P.matches(':popover-open')) P.showPopover(); else if (!hien && P.matches(':popover-open')) P.hidePopover(); };
new MutationObserver(datCho).observe(D, { childList: true, attributes: true, attributeFilter: ['open'] }); addEventListener('khoaman', datCho);
const nutG = (a, i, chu, k = '', bam) => `<button type="button" class="b${k}" data-a="${a}"${bam === undefined ? '' : ` aria-pressed="${bam}"`}>${ic(i)}<span>${chu}</span></button>`;
const chuTT = c => ({ moi: 'Đang mở đường tiếng', goi: 'Đang nối', chuong: 'Đang đổ chuông', do: `Gọi tới ${esc(acc(c.acc).name)}`, nhan: 'Đang nối', noi: `<span class="goitg">${dem(giay())}</span>` }[c.st] || esc(c.ly || 'Cuộc gọi đã kết thúc'));
const canh = c => {
  if (!dangGoi()) return ''; if (T?.dut) return 'Mất kết nối tới máy chủ, đang nối lại tiếng.'; if (c.st === 'do') return c.video ? 'Họ gọi video. Nghe trong app thì chỉ có tiếng, không có hình.' : ''; if (c.st !== 'noi') return ''; if (c.roi) return cuaToi() ? 'Đang nối lại tiếng.' : 'Cửa sổ đang giữ cuộc gọi bị rớt tiếng.';
  if (c.im) return 'Không nhận được tiếng bên kia, mạng có thể đang yếu.'; if (T?.treo) return 'Trình duyệt đang tạm ngưng tiếng. Bấm vào bảng này để nói tiếp.'; if (T?.cam0 && !c.cam) return 'Micro không bắt được tiếng nào. Xem micro có đang tắt hay chưa cắm không.'; if (c.loiGhi) return esc(c.loiGhi); return c.kiaCam ? 'Bên kia đang tắt micro.' : '';
};
/** Bảng cuộc gọi luôn nằm ở mép trên, cả trang lẫn khung xem ảnh, PDF, soạn thư lùi xuống dưới nó (app.css, html.cogoi) nên không nút nào bị che, đang đổ chuông hay đang nói cũng vậy. Cao bao nhiêu thì đo, vì có lúc thêm một dòng cảnh báo. Hết cuộc gọi thì bung ra để câu lý do đủ chỗ. */
const doThanh = () => { const h = document.documentElement, co = !!(C || xin); h.classList.toggle('cogoi', co); h.classList.toggle('goinho', nho && !!C && !['do', 'het'].includes(C.st)); if (co) h.style.setProperty('--goi', `${Math.ceil(P.getBoundingClientRect().bottom)}px`); else h.style.removeProperty('--goi'); };
new ResizeObserver(doThanh).observe(P);
const ve = () => {
  datCho(); if (!C && !xin) { P.innerHTML = cuHtml = ''; return doThanh(); } const c = C || { ...xin, st: 'xin' }, m = cuaToi(), het = c.st === 'het', loi = canh(c);
  const nutM = c.st === 'xin' ? nutG('goithoi', 'x', 'Thôi') : het ? '' : c.st === 'do' ? nutG('goinghe', 'goi', 'Nghe', ' p') + nutG('goitat', 'cup', 'Từ chối', ' p do') : (m ? nutG('goimic', c.cam ? 'mictat' : 'mic', c.cam ? 'Bật micro' : 'Tắt micro', '', !!c.cam) + (T.vo ? nutG('goiloa', 'loa', 'Loa ngoài', '', !!T.loa) : '') : c.st === 'noi' ? nutG('goinghe', 'loa', 'Nói ở đây') : '') + (c.st === 'noi' ? nutG('goighi', 'ghiam', c.ghi === 'dang' ? 'Dừng ghi âm' : c.ghi ? 'Ghi âm tiếp' : 'Ghi âm', '', c.ghi === 'dang') : '') + nutG('goitat', 'cup', 'Kết thúc', ' p do');
  const h = `<div class="row goih">${av({ name: c.ten || '?', anh: c.anh, type: 0 })}<div class="grow"><h2>${esc(c.ten)}</h2><p class="sm dim" role="status">${c.st === 'xin' ? 'Đang mở micro. Trình duyệt hỏi thì bấm Cho phép.' : chuTT(c)}${c.st === 'noi' && c.ghi === 'dang' ? `<span class="goir">Đang ghi${nho ? '' : ' âm'}</span>` : ''}</p></div>${het ? nut('goidong', 'x', 'Đóng') : ''}${dangGoi() && c.st !== 'do' ? `<button type="button" class="ib" data-a="goinho" aria-expanded="${!nho}" aria-label="${nho ? 'Mở rộng' : 'Thu nhỏ'}" title="${nho ? 'Mở rộng' : 'Thu nhỏ'}">${ic(nho ? 'cvl' : 'cvx')}</button>` : ''}${nho && dangGoi() && c.st !== 'do' ? `<button type="button" class="ib p do" data-a="goitat" aria-label="Kết thúc" title="Kết thúc">${ic('cup')}</button>` : ''}</div>${loi ? `<p class="sm warn">${loi}</p>` : ''}${nutM && !(nho && dangGoi() && c.st !== 'do') ? `<div class="goin">${nutM}</div>` : ''}`;
  if (h === cuHtml) return doThanh(); const f = P.contains(document.activeElement) && document.activeElement.dataset.a; P.innerHTML = cuHtml = h; if (f) (P.querySelector(`[data-a=${f}]`) || P.querySelector('button'))?.focus(); doThanh();
};
setInterval(() => { if (T?.may) { const treo = T.ctx.state !== 'running'; if (treo) T.ctx.resume().catch(() => {}); T.lau = treo ? (T.lau || 0) + 1 : 0; if ((T.lau > 4) !== !!T.treo) { T.treo = T.lau > 4; ve(); } } if (C?.st !== 'noi') return; const e = $('.goitg', P); if (e) e.textContent = dem(giay()); }, 500);

/* ---------- tiếng chuông, tạo tại chỗ, không cần tệp ---------- */
/** nhip: [tần số, bắt đầu, dài] tính bằng giây trong một vòng dài d giây */
const vong = (ctx, d, nhip, to) => {
  const sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.round(sr * d), sr), x = b.getChannelData(0); for (const [hz, t, l] of nhip) for (let i = 0, a = Math.round(t * sr), n = Math.round(l * sr); i < n; i++) x[a + i] += to * Math.sin(2 * Math.PI * hz * i / sr) * Math.min(1, i / 200, (n - i) / 200);
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(ctx.destination); s.start(); return s;
};
const reng = () => {
  const goi = cuaToi() && T.ctx && !T.vo && C?.st === 'chuong'; if (goi && !T.tut) T.tut = vong(T.ctx, 5, [[425, 0, 1]], 0.12); else if (!goi && T?.tut) { T.tut.stop(); T.tut = null; }
  const toi = C?.st === 'do' && !T && !VO; if (toi && !R) {
    const r = R = {}; const keu = () => new Promise(xong => { if (R !== r) return xong(); r.xong = xong; try { r.ctx = new AudioContext(); r.ctx.resume().catch(() => {}); vong(r.ctx, 3, [[659, 0, 0.35], [784, 0.2, 0.35], [988, 0.4, 0.5], [659, 1, 0.35], [784, 1.2, 0.35], [988, 1.4, 0.5]], 0.16); } catch { /* trình duyệt chặn tiếng thì vẫn còn bảng */ } });
    if (navigator.locks) navigator.locks.request('mm-chuong', { ifAvailable: true }, k => k && keu()).catch(() => {}); else keu(); // mở nhiều cửa sổ thì chỉ một cửa sổ đổ chuông
  } else if (!toi && R) { R.ctx?.close().catch(() => {}); R.xong?.(); R = null; }
};

/* ---------- micro, loa, đường nối ---------- */
const LMIC = { NotAllowedError: 'Trình duyệt đang chặn micro. Bấm biểu tượng bên trái địa chỉ trang, cho phép Micro, rồi gọi lại.', NotFoundError: 'Máy này không thấy micro nào. Cắm tai nghe hay micro rồi gọi lại.', NotReadableError: 'Micro đang bị chương trình khác giữ. Tắt chương trình đó rồi gọi lại.' };
const layMic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
/** Micro và loa do app cài giữ. Giả làm máy tiếng của trang để các chỗ khác không phải biết. */
const tVo = so => ({ vo: true, so, thu: 0, ctx: { state: 'running', resume: async () => {}, close: async () => {} }, may: { port: { postMessage: d => { if ('cam' in d) VO.cam(!!d.cam); } } }, tho: { postMessage: d => { if (d.thoi) VO.thoi(); } } });
const moVo = async () => { const t = T = tVo(0); try { await VO.mic(); } catch (e) { const thoi = t.het; if (T === t) dongTieng(); throw new Error(thoi ? '' : e.message); } if (t.het) throw new Error(''); return t; };
/** App báo: đang giữ tiếng của cuộc nào, có rớt không. Bấm Nghe ngoài màn hình khoá thì trang biết nhờ chỗ này. null là không giữ cuộc nào. */
if (VO) VO.nghe = s => { if (s && C?.st === 'het' && C.so === s.so) return; if (!s) { if (T?.vo && T.so) T = null; /* trang đang ẩn thì đường báo tin đã đóng: hỏi thẳng xem cuộc gọi còn không, kẻo trang tưởng mình vẫn đang gọi */ if (document.hidden && dangGoi()) api('cuocgoi').then(r => nhanGoi(r.c)).catch(() => {}); } else { if (!T?.vo) T = tVo(s.so); Object.assign(T, { so: s.so, dut: !!s.dut, cam0: !!s.cam0, loa: !!s.loa }); } ve(); reng(); };
const moMic = async () => {
  if (VO) return moVo();
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw new Error('Trình duyệt này không mở được micro. Dùng Edge, Chrome hoặc Safari bản mới, và mở app bằng địa chỉ https.');
  const t = T = { so: 0, thu: 0, ctx: new AudioContext({ latencyHint: 'interactive' }) }; t.ctx.resume().catch(() => {});
  try {
    const mic = layMic().then(m => { t.mic = m; if (t.het) m.getTracks().forEach(x => x.stop()); });
    await Promise.all([mic, t.ctx.audioWorklet.addModule('may-tieng.js'), fetch('tieng/ghi-am.wav').then(r => r.arrayBuffer()).then(b => t.ctx.decodeAudioData(b)).then(b => { t.bao = b; })]); if (t.het) throw new Error('');
  } catch (e) { const thoi = t.het; if (T === t) dongTieng(); mic0(t); throw new Error(thoi ? '' : LMIC[e.name] ?? `Không mở được micro: ${e.message}`); }
  const n = t.may = new AudioWorkletNode(t.ctx, 'tieng', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' }), k = new MessageChannel(), w = t.tho = new Worker('goi-tho.js');
  noiMic(t); n.connect(t.ctx.destination); n.port.postMessage({ cong: k.port1 }, [k.port1]); w.postMessage({ cong: k.port2 }, [k.port2]);
  let im = 0; n.port.onmessage = ({ data: d }) => { t.do = d; im = d.mic > 0.00005 ? 0 : im + 1; const c = im >= 8; if (c !== !!t.cam0) { t.cam0 = c; ve(); }  };
  w.onmessage = ({ data: d }) => { if (T !== t) return; if (d.t === 'mo') { t.dut = false; t.thu = 0; ve(); } if (d.t === 'bao' && t.bao) { const s = t.ctx.createBufferSource(); s.buffer = t.bao; s.connect(t.ctx.destination); s.start(); } if (d.t === 'dong') { if (d.ma === 4001) { dongTieng(); ve(); toast('Tiếng cuộc gọi đã chuyển sang cửa sổ khác.'); } else if (d.ma !== 1000) noiLai(t); } };
  w.onerror = () => { if (T === t) { dongTieng(); ve(); toast('Phần tiếng của trang bị hỏng, tải lại trang rồi bấm Nói ở đây.'); } };
  navigator.wakeLock?.request('screen').then(k => { t.sang = k; if (t.het) k.release(); }).catch(() => {}); return t;
};
/** Cắm micro vào máy tiếng. Đang gọi mà rút tai nghe thì tự lấy micro khác của máy. */
const noiMic = t => { t.nguon?.disconnect(); t.nguon = t.ctx.createMediaStreamSource(t.mic); t.nguon.connect(t.may); const k = t.mic.getAudioTracks()[0]; if (k) k.onended = async () => { if (t.het) return; try { t.mic = await layMic(); if (t.het) return mic0(t); noiMic(t); } catch { t.cam0 = true; ve(); } }; };
const mic0 = t => { t.het = true; t.mic?.getTracks().forEach(x => x.stop()); };
const dongTieng = () => { const t = T; T = null; if (!t) return; mic0(t); t.may?.port.postMessage({ thoi: true }); t.tho?.postMessage({ thoi: true }); t.ctx.close().catch(() => {}); t.sang?.release().catch(() => {}); };
const noi = (t, r) => { t.so = r.so; if (t.vo) return VO.noi({ so: r.so, ma: r.ma, cam: !!C?.cam }); t.may.port.postMessage({ cam: !!C?.cam }); t.tho.postMessage({ url: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/tieng?ma=${r.ma}` }); };
/** Rớt mạng thì tự nối lại cuộc đang gọi, máy chủ đợi 20 giây */
const noiLai = async t => {
  t.dut = true; ve(); await ngu(Math.min(250 * 2 ** t.thu++, 2000)); if (T !== t) return; if (!dangGoi() || t.thu > 15) { dongTieng(); return ve(); }
  try { const r = await api('cuocgoi/vao', { so: t.so }); if (T === t) noi(t, r); } catch (e) { if (T !== t) return; if (e.st) { dongTieng(); if (e.st === 410) nhanGoi(null); else ve(); } else noiLai(t); }
};
addEventListener('beforeunload', e => { if (T && !T.vo) e.preventDefault(); });

/* ---------- máy chủ báo ---------- */
const an = () => { clearTimeout(hen); C = null; ve(); }, boTB = async () => { const r = await navigator.serviceWorker?.getRegistration().catch(() => null); for (const n of await r?.getNotifications?.({ tag: 'cuocgoi' }).catch(() => []) || []) n.close(); };
/** may(): có được hiện thông báo của máy không */
export const nhanGoi = (c, may) => {
  const cu = C; if (!c) { if (!dangGoi()) return; c = { ...cu, st: 'het', ly: 'Cuộc gọi đã kết thúc' }; } if (c.st === 'het' && (cu?.st === 'het' || (!cu && !xin))) return;
  if (cu?.so !== c.so) nho = false; clearTimeout(hen); C = c; xin = null; if (cuaToi()) T.may?.port.postMessage({ cam: !!c.cam }); if (c.st === 'noi') moc = performance.now() - (c.giay || 0) * 1000; if (c.st === 'het') { const lau = cu?.st === 'noi'; if (lau) C.ly = `${c.ly || 'Cuộc gọi đã kết thúc'}, ${dem(giay())}`; dongTieng(); hen = setTimeout(an, lau ? 4000 : 9000); boTB(); }
  if (c.st === 'do' && cu?.so !== c.so && may?.() && (document.hidden || !document.hasFocus())) hienTB(`${c.ten} đang gọi Zalo`, { body: 'Bấm để mở app và nghe.', tag: 'cuocgoi', requireInteraction: true }, c.conv ? `tin-${c.conv}` : 'hopthu').catch(() => {}); if (c.st !== 'do' && cu?.st === 'do') boTB();
  reng(); ve(); VO?.cuoc(C);
};
/** Hết phiên đăng nhập: thả micro, cất bảng */
export const boGoi = () => { dongTieng(); xin = null; an(); reng(); };

/* ---------- nút bấm ---------- */
const goi = async (x, ten, anh) => {
  if (dangGoi() || xin) throw new Error('Đang có một cuộc gọi, tắt cuộc đó trước.'); an(); xin = { ten, anh }; ve();
  try { const t = await moMic(); if (T !== t) return; const r = await api('cuocgoi/di', { conv: x }); if (T !== t) return void api('cuocgoi/tat', { so: r.so }).catch(() => {}); if (C?.so !== r.so) nhanGoi(r.c); noi(t, r); } catch (e) { if (!e.message) return; dongTieng(); throw e; } finally { xin = null; ve(); reng(); }
};
const nghe = async () => { const so = C?.so; if (!so || T) return; try { const p = moMic(); reng(); const t = await p, r = await api('cuocgoi/vao', { so }); if (T === t) noi(t, r); } catch (e) { if (!e.message) return; dongTieng(); if (e.st === 410) nhanGoi(null); throw e; } finally { ve(); reng(); } };
export const AGOI = {
  goidien: (x, e) => { const ten = e?.dataset.n || S.c?.name || '', anh = e?.dataset.n ? e.dataset.anh || '' : S.c?.anh; if (!ST.set.gui) throw Object.assign(new Error('Đang tắt gửi tin. Bật trong Cài đặt nếu muốn gọi từ app.'), { st: 403 }); if (localStorage['mm.goi']) return goi(x, ten, anh); dlg(`Gọi ${esc(ten)}?`, `<p>Gọi trong app đi bằng nick ${esc(acc(x.split(':')[0]).name)} mà app đang giữ. Đọc ba điều này trước lần đầu:</p><ul class="ddau"><li>Zalo không có đường chính thức cho việc này. Nick này có thể bị Zalo hạn chế hoặc khoá.</li><li>${ST.ghi?.app ? 'Nối máy là app ghi âm và đọc nhỏ câu “Cuộc gọi này được ghi âm” cho cả hai bên nghe. Muốn không ghi thì tắt trong Cài đặt.' : 'Cuộc gọi không được ghi âm. Cần ghi thì bấm Ghi âm trong lúc gọi, app sẽ đọc nhỏ câu “Cuộc gọi này được ghi âm” cho cả hai bên nghe.'}</li><li>Tiếng đi qua máy chủ của app tới Zalo. Zalo mã hoá đường truyền, nhưng không phải kiểu chỉ hai bên giải được.</li></ul><div class="row"><button class="b p" data-a="goidien2" data-v="${esc(x)}">Tôi hiểu, gọi</button><button class="b" data-a="dong">Thôi</button></div>`); },
  goidien2: x => { localStorage['mm.goi'] = '1'; D.close(); return goi(x, S.c?.name, S.c?.anh); }, goinghe: nghe, goidong: an, goithoi: () => boGoi(), goinho: () => { nho = !nho; ve(); },
  goitat: async () => { const so = C?.so; if (!so) return; if (cuaToi()) T.may?.port.postMessage({ cam: true }); try { await api('cuocgoi/tat', { so }); } catch (e) { if (e.st === 410) nhanGoi(null); else throw e; } },
  goiloa: () => { if (!T?.vo) return; T.loa = !T.loa; VO.loa(T.loa); ve(); },
  goimic: async () => { const c = C; if (!c) return; const tat = !c.cam; T?.may?.port.postMessage({ cam: tat }); c.cam = tat || undefined; ve(); await api('cuocgoi/mic', { so: c.so, tat }); }, goighi: async () => { if (C) await api('cuocgoi/ghi', { so: C.so, bat: C.ghi !== 'dang' }); },
};
/** Để bài thử trên trình duyệt đọc được */
export const soGoi = () => ({ c: C, t: T && { so: T.so, dut: !!T.dut, do: T.do, st: T.ctx?.state } });
