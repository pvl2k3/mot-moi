/* Cầu nối với app Một mối cài trên điện thoại. App để sẵn MotMoiMay (Android) hoặc webkit.messageHandlers.motmoi (iPhone) trước khi trang chạy.
   Mở bằng trình duyệt thì cả hai đều không có và tệp này không làm gì. Lời gọi đi: { v: việc, ... }. App trả lời bằng MotMoi.nhan({ t: loại, ... }). */
(() => {
  const A = window.MotMoiMay, I = window.webkit?.messageHandlers?.motmoi; if (!A && !I) return;
  const gui = o => { if (A) A.gui(JSON.stringify(o)); else I.postMessage(o); }, cho = new Map(); let n = 0, f = null, cuoi;
  /** Hỏi app rồi đợi trả lời */
  const hoi = o => new Promise((ok, ko) => { const i = ++n; cho.set(i, [ok, ko]); gui({ ...o, i }); });
  window.MotMoi = {
    may: A ? 'android' : 'iphone', mic: () => hoi({ v: 'mic' }), noi: o => gui({ ...o, v: 'noi' }), cam: cam => gui({ v: 'cam', cam }), loa: bat => gui({ v: 'loa', bat }), thoi: () => gui({ v: 'thoi' }),
    /** Trạng thái cuộc gọi trang đang biết, để app cập nhật màn hình khoá mà không phải hỏi máy chủ */
    cuoc: c => gui({ v: 'cuoc', c: c && { so: c.so, st: c.st, ten: c.ten, anh: typeof c.anh === 'string' ? c.anh : '', di: !!c.di, video: !!c.video, giay: c.giay || 0, cam: !!c.cam, ghi: c.ghi || '', ly: c.ly || '' } }),
    get nghe() { return f; }, set nghe(g) { f = g; if (cuoi !== undefined) g(cuoi); },
    nhan(d) {
      if (d.t === 'tra') { const c = cho.get(d.i); cho.delete(d.i); if (d.loi) c?.[1](new Error(d.loi)); else c?.[0](); } else if (d.t === 'goi') { cuoi = d.goi || null; f?.(cuoi); } else if (d.t === 'mo') location.hash = d.u;
    },
  };
  gui({ v: 'san' });
})();
