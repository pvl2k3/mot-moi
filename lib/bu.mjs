// Không để sót tin khi mất kết nối. Zalo không tự gửi bù những tin tới trong lúc đứt, app phải hỏi.
// Ví dụ máy chủ đổi IP: đường nối cũ chết mà máy không biết, hơn chục phút sau mới báo đóng.

const NGU = ms => new Promise(r => setTimeout(r, ms));
const cuoiTrang = ms => ms.reduce((a, m) => ((Number(m.data?.ts) || 0) > (Number(a.data?.ts) || 0) ? m : a)), maTin = m => String(m.data?.msgId || '');
/** Hỏi từng trang tin sau một mã. mot(id): trang tin, null là Zalo không trả lời trong hạn.
 *  Câu trả lời của lần hỏi trước có khi tới muộn, rơi vào lần hỏi sau. Nhận nhầm thì tưởng đã hết tin, nên trang chỉ tới đúng tin đang hỏi mà còn câu chưa được đáp thì bỏ, đợi tiếp. */
const hoiTrang = (L, loai, han) => {
  let cho = null, no = 0; const H = { ky: '', thoi: () => { L.off('old_messages', nghe); L.off('error', hu); } }, hu = e => { if (cho) H.ky = String(e?.message || e || '').slice(0, 120); };
  const nghe = (ms, t) => { if (t !== undefined && t !== loai) return; const tre = no > 1; if (no) no--; if (cho && !(tre && ms?.length && maTin(cuoiTrang(ms)) === cho.id)) cho.xong(ms || []); }; L.on('old_messages', nghe); L.on('error', hu);
  H.mot = id => new Promise(ok => { const xong = v => { clearTimeout(h); cho = null; ok(v); }, h = setTimeout(() => xong(null), han); h.unref?.(); cho = { id, xong }; no++; try { L.requestOldMessages(loai, id); } catch { no--; xong(null); } }); return H;
};

/** Zalo lẳng lặng bỏ bớt lệnh khi nhiều lệnh tới dồn một lúc: ba lệnh cùng lúc thì có thể mất một, cách nhau hơn nửa giây thì đủ. Các lệnh hỏi đi qua một hàng, cách nhau `cach`.
 *  Lệnh khác (nhịp giữ đường nối, tin mã hoá đang gửi) thì đi thẳng, lệnh trong hàng tránh chúng ra. */
const XEP = new Set([510, 511, 515, 517, 563, 590, 591, 592, 610, 611]);
export function gianLenh(L, cach = 600) {
  if (!cach || typeof L.sendWs !== 'function' || L.daGian) return; const gui = L.sendWs, hang = []; let cuoi = -Infinity, hen = null; L.daGian = true;
  const day = () => { hen = null; while (hang.length) { const con = cuoi + cach - performance.now(); if (con > 0) { hen = setTimeout(day, con); return; } cuoi = performance.now(); try { gui.apply(L, hang.shift()); } catch { /* đường vừa đóng, bên hỏi tự hết giờ */ } } };
  L.sendWs = (...a) => { if (!XEP.has(a[0]?.cmd)) { cuoi = performance.now(); return gui.apply(L, a); } hang.push(a); if (!hen) day(); }; L.on('disconnected', () => { hang.length = 0; clearTimeout(hen); hen = null; });
}

/** Lật tới từ tin cuối đã có cho tới tin mới nhất, tin riêng trước rồi tới nhóm. moc: { 0: {id,ts}, 1: {id,ts} } lấy ngay lúc nối xong, trước khi tin mới kịp về; không có id thì hỏi đúng một trang tin gần đây. Zalo không trả lời thì hỏi lại, tối đa `lai` lần.
 *  den(loại, mốc): vừa nhận một trang, tới mốc này. xong(loại, số liệu): đã tới tin mới nhất. hong(loại, lý do, số liệu): chưa hết, lý do là im (Zalo không trả lời), nhieu (quá số trang) hoặc dut (con() trả false). */
export async function latToi(L, moc, { con = () => true, nghi = 1500, han = 8000, toiDa = 60, lai = 3, den = () => {}, xong = () => {}, hong = () => {} } = {}) {
  let n = 0; const luc = Date.now();
  for (const loai of [0, 1]) {
    let toi = moc[loai], ly = '', id = toi?.id ?? null; if (!toi || !con()) continue; const H = hoiTrang(L, loai, han), so = { hoi: 0, trang: 0, tin: 0, ky: '' };
    try { for (;;) {
      if (so.trang >= toiDa) { ly = 'nhieu'; break; } let ms = null; for (let k = 0; k < lai && !ms && con(); k++) { so.hoi++; ms = await H.mot(id); } if (!con()) { ly = 'dut'; break; } if (!ms) { ly = 'im'; so.ky = H.ky; break; }
      so.trang++; so.tin += ms.length; n += ms.length; if (!ms.length || id === null) break; const c = cuoiTrang(ms), moi = maTin(c), ts = Number(c.data.ts); if (!moi || moi === id || ts < (toi.ts || 0)) break; toi = { id: id = moi, ts }; den(loai, toi); if (ts >= luc) break; await NGU(nghi);
    } } finally { H.thoi(); } if (ly) hong(loai, ly, so); else xong(loai, so);
  } return n;
}

/** Đường nối đã bỏ thì không được sống lại, cũng không được báo gì nữa. zca-js tự hẹn mở lại sau khi đứt mà stop() không huỷ hẹn đó, nên chặn ngay ở cửa mở và cửa báo. con(): đường này còn là đường đang dùng. */
export function giuDuong(L, con) { for (const k of ['start', 'emit']) { const g = L[k]; L[k] = (...a) => (con() ? g.apply(L, a) : false); } }

/** Đường nối chết ngầm thì hệ điều hành phải hơn 15 phút mới báo. App gọi thử đều đặn: máy chủ từng trả lời mà nay im quá lâu thì cắt để nối lại.
 *  Máy chủ chưa trả lời lần nào thì không kết luận gì, tránh cắt nhầm đường đang tốt.
 *  Có khi đường nối vẫn đáp lại nhịp gọi thử mà máy chủ thôi trả lời mọi lệnh, để vậy thì tin mới có thể không về. Nên khi im lặng quá `imKhung` thì gọi `hoi` gửi một lệnh thật.
 *  hoi(dau): hứa hẹn xong khi Zalo trả lời, hỏng khi không trả lời; trả về null là chưa đủ căn cứ để kết luận (dau: lúc đường này nối xong). */
export function canhSong(L, { nhip = 60_000, im = 150_000, imKhung = 300_000, nghi = 3000, hoi = () => null, chet = () => {}, song = () => {} } = {}) {
  const ws = L.ws; if (typeof ws?.ping !== 'function' || typeof ws.on !== 'function') return () => {};
  const dau = Date.now(); let nghe = dau, khung = dau, co = false, dangHoi = false; ws.on('pong', () => { nghe = Date.now(); if (!co) { co = true; song(); } }); ws.on('message', () => { nghe = khung = Date.now(); });
  const cat = ly => { clearInterval(h); chet(Date.now() - (ly ? khung : nghe), ly, Date.now() - dau); ws.terminate(); }, thu = async () => {
    const moc = khung; for (let i = 0; i < 2; i++) { const p = hoi(dau); if (!p) return; try { await p; khung = Math.max(khung, Date.now()); return; } catch { await NGU(nghi); } }
    if (khung === moc && L.ws === ws && ws.readyState === 1) cat('lenh');
  };
  const h = setInterval(() => {
    if (L.ws !== ws || ws.readyState > 1) return clearInterval(h); if (ws.readyState !== 1) return;
    if (co && Date.now() - nghe > im) return cat(''); try { ws.ping(); } catch { /* vừa đóng */ }
    if (!dangHoi && Date.now() - khung > imKhung) { dangHoi = true; thu().finally(() => { dangHoi = false; }); }
  }, nhip); h.unref?.(); return () => clearInterval(h);
}
