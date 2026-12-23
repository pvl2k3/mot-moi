// Không để sót tin khi mất kết nối. Zalo không tự gửi bù những tin tới trong lúc đứt, app phải hỏi.
// Ví dụ VPS đổi IP: đường nối cũ chết mà máy không biết, hơn chục phút sau mới báo đóng.

const NGU = ms => new Promise(r => setTimeout(r, ms));
/** Một trang tin sau mã `id`. null là Zalo không trả lời. */
const trang = (L, loai, id, han) => new Promise(ok => {
  const nghe = (ms, t) => { if (t === undefined || t === loai) xong(ms || []); }, xong = v => { clearTimeout(h); L.off('old_messages', nghe); ok(v); }, h = setTimeout(() => xong(null), han);
  L.on('old_messages', nghe); try { L.requestOldMessages(loai, id); } catch { xong(null); }
});

/** Lật tới từ tin cuối đã có cho tới tin mới nhất. moc: { 0: {id,ts}, 1: {id,ts} } lấy ngay lúc nối xong, trước khi tin mới kịp về. */
export async function latToi(L, moc, { con = () => true, nghi = 1500, han = 15_000, toiDa = 60 } = {}) {
  let n = 0; const luc = Date.now();
  for (const loai of [0, 1]) for (let id = moc[loai]?.id, i = 0; id && i < toiDa && con(); i++) {
    const ms = await trang(L, loai, id, han); if (!ms?.length) break; n += ms.length;
    const c = ms.reduce((a, m) => (Number(m.data?.ts) > Number(a.data?.ts) ? m : a)), moi = String(c.data?.msgId || ''); if (!moi || moi === id || Number(c.data.ts) >= luc) break; id = moi; await NGU(nghi);
  }
  return n;
}

/** Đường nối chết ngầm thì hệ điều hành phải hơn 15 phút mới báo. App gọi thử đều đặn: máy chủ từng trả lời mà nay im quá lâu thì cắt để nối lại.
 *  Máy chủ chưa trả lời lần nào thì không kết luận gì, tránh cắt nhầm đường đang tốt. */
export function canhSong(L, { nhip = 60_000, im = 150_000, chet = () => {}, song = () => {} } = {}) {
  const ws = L.ws; if (typeof ws?.ping !== 'function' || typeof ws.on !== 'function') return () => {};
  let nghe = Date.now(), co = false; ws.on('pong', () => { nghe = Date.now(); if (!co) { co = true; song(); } }); ws.on('message', () => { nghe = Date.now(); });
  const h = setInterval(() => {
    if (L.ws !== ws || ws.readyState > 1) return clearInterval(h); if (ws.readyState !== 1) return;
    if (co && Date.now() - nghe > im) { clearInterval(h); chet(Date.now() - nghe); ws.terminate(); return; } try { ws.ping(); } catch { /* vừa đóng */ }
  }, nhip); h.unref?.(); return () => clearInterval(h);
}
