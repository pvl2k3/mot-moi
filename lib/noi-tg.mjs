// Giữ cho đường tải và gửi tệp của Telegram không bị treo.
// Thư viện teleproto nối từng đường một, đường trước xong mới tới đường sau, mà không đặt giờ chờ. Chỉ cần một lần nối bị treo là
// mọi lần tải, gửi sau đó đứng theo cho tới khi khởi động lại app.
const GIO = m => Object.assign(new Error(m), { errorMessage: 'TIMEOUT' });

/** Đặt giờ chờ cho từng lần nối. noi có sẵn là đường chính lúc đăng nhập, thư viện tự lo phần đó. */
export const chongTreo = (c, ms = 12_000) => {
  if (typeof c._connectSender !== 'function') return c; const goc = c._connectSender.bind(c);
  c._connectSender = (sender, dc, noi, media) => {
    const p = goc(sender, dc, noi, media); if (noi) return p; p.catch(() => {}); let h;
    return Promise.race([p, new Promise((_, ko) => { h = setTimeout(() => { ko(GIO('Nối tới Telegram quá lâu')); Promise.resolve().then(() => sender.disconnect()).catch(() => {}); }, ms); })]).finally(() => clearTimeout(h));
  };
  return c;
};
/** Bỏ mọi đường tải đang có để lần sau nối lại từ đầu. Nhiều chỗ cùng gọi thì chỉ làm một lần trong 10 giây. */
export const noiLai = async c => { if (!c?._network?.purge || c.lucNoiLai > Date.now() - 10_000) return false; c.lucNoiLai = Date.now(); try { await c._media?.purge?.(); await c._network.purge(); } catch { /* lần sau thử tiếp */ } return true; };
export const quaGio = e => /TIMEOUT|deadline exceeded|slot removed/i.test(`${e?.errorMessage || ''} ${e?.message || ''}`);
/** Chạy việc dài: chừng nào còn nhúc nhích thì còn đợi, đứng yên quá ms thì bỏ. f nhận cham() để báo là còn chạy, và tín hiệu dừng. */
export const conChay = (f, ms, loi = 'TIMEOUT') => new Promise((ok, ko) => {
  const A = new AbortController(); let h; const het = () => { ko(loi === 'TIMEOUT' ? GIO('Telegram đứng quá lâu') : new Error(loi)); A.abort(); }, cham = () => { clearTimeout(h); if (!A.signal.aborted) h = setTimeout(het, ms); };
  cham(); Promise.resolve().then(() => f(cham, A.signal)).then(ok, ko).finally(() => { clearTimeout(h); h = null; });
});
