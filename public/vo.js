/* Cầu nối với app Một mối cài trên điện thoại. App để sẵn MotMoiMay (Android) hoặc webkit.messageHandlers.motmoi (iPhone) trước khi trang chạy.
   Mở bằng trình duyệt thì cả hai đều không có và tệp này không làm gì. Lời gọi đi: { v: việc, ... }. App trả lời bằng MotMoi.nhan({ t: loại, ... }). */
/* Trang nằm trong cửa sổ rời xem ảnh, PDF của app máy tính, xem cuaxem.js. Đánh dấu sớm để không kịp hiện ra khung của trang chính. */
if (window.MotMoiPC?.anh && /[?&]xem=1\b/.test(location.search)) document.documentElement.classList.add('cuaxem');
(() => {
  const A = window.MotMoiMay, I = window.webkit?.messageHandlers?.motmoi; if (!A && !I) return;
  const gui = o => { if (A) A.gui(JSON.stringify(o)); else I.postMessage(o); }, cho = new Map(); let n = 0, f = null, cuoi, ngheTep = null, vao = null, ngheVao = null, ban1, ngheBan = null;
  /** Hỏi app rồi đợi trả lời */
  const hoi = o => new Promise((ok, ko) => { const i = ++n; cho.set(i, [ok, ko]); gui({ ...o, i }); });
  window.MotMoi = {
    may: A ? 'android' : 'iphone', mic: () => hoi({ v: 'mic' }), noi: o => gui({ ...o, v: 'noi' }), cam: cam => gui({ v: 'cam', cam }), loa: bat => gui({ v: 'loa', bat }), thoi: () => gui({ v: 'thoi' }),
    /** Trạng thái cuộc gọi trang đang biết, để app cập nhật màn hình khoá mà không phải hỏi máy chủ */
    cuoc: c => gui({ v: 'cuoc', c: c && { so: c.so, st: c.st, ten: c.ten, anh: typeof c.anh === 'string' ? c.anh : '', di: !!c.di, video: !!c.video, giay: c.giay || 0, cam: !!c.cam, ghi: c.ghi || '', ly: c.ly || '' } }),
    get nghe() { return f; }, set nghe(g) { f = g; if (cuoi !== undefined) g(cuoi); },
    nhan(d) {
      if (d.t === 'tra') { const c = cho.get(d.i); cho.delete(d.i); if (d.loi) c?.[1](new Error(d.loi)); else c?.[0](d.kq); } else if (d.t === 'goi') { cuoi = d.goi || null; f?.(cuoi); } else if (d.t === 'mo') { if (dispatchEvent(new CustomEvent('mobao', { detail: d.u, cancelable: true }))) location.hash = encodeURIComponent(d.u); } else if (d.t === 'tep') ngheTep?.(d.d); else if (d.t === 'vao') { vao = d.d; ngheVao?.(vao); } else if (d.t === 'capnhat') { ban1 = d.d; ngheBan?.(ban1); } else if (d.t === 'ds') window.MotMoi.bong?.bam?.(); else if (d.t === 'dau') window.MotMoi.bong?.dau?.(d.ds);
    },
  };
  /* Đồ chia sẻ từ app khác vào Một mối (app từ bản 1.0.2). App báo { ma, tep: [{ ten, size, kieu }], chu } mỗi lần trang mở, cho tới khi trang nói xong.
     Trang chưa đăng nhập xong thì vao nằm đợi ở đây. doc trả { b: khúc base64 đọc từ chỗ tu, het: đã hết tệp chưa }. */
  window.MotMoi.vao = { set nghe(g) { ngheVao = g; if (vao) g(vao); }, doc: (ma, n, tu) => hoi({ v: 'vaoDoc', ma, n, tu }), xong: ma => { if (vao?.ma === ma) vao = null; gui({ v: 'vaoXong', ma }); } };
  /* App từ bản 1.0.1 nhớ tệp đã tải và mở được thư mục, nên dựng đúng ba hàm app PC có (xem public/taive.js). Bản cũ thì để trống, trang chỉ hiện mũi tên tải về. */
  const b = /\bMotMoi\/(\d+)\.(\d+)\.(\d+)/.exec(navigator.userAgent), ban = b ? b[1] * 1e6 + b[2] * 1e3 + Number(b[3]) : 0; if (A && b) window.MotMoi.ban = b.slice(1).join('.'); if (ban < 1_000_001) return void gui({ v: 'san' });
  window.MotMoiPC = { tep: ds => hoi({ v: 'tepCo', ds }), moThuMuc: (k, ten = '') => hoi({ v: 'tepMo', k, ten }), nghe: g => { ngheTep = g; gui({ v: 'tepNghe', co: !!g }); } };
  /* App từ bản 1.0.2 mở được tệp bằng app khác trên máy và đưa tệp sang app khác. Tải trên điện thoại thì không hỏi chỗ lưu, giống Zalo trên điện thoại. lam: việc phải làm ngay khi tải xong. */
  const tai = (k, lam) => { gui({ v: 'tepLam', k, lam }); const a = document.createElement('a'); a.href = `/f/${k}?dl`; a.download = ''; (document.querySelector('dialog[open]') || document.body).append(a); a.click(); a.remove(); };
  if (ban >= 1_000_002) Object.assign(window.MotMoiPC, { luuO: async () => true, mo: (k, ten = '') => hoi({ v: 'tepXem', k, ten }), taiMo: async k => tai(k, 'mo'), chia: (k, ten = '') => hoi({ v: 'tepChia', k, ten }), taiChia: async k => tai(k, 'chia') });
  /* App Android từ bản 1.0.3: bong bóng chat, tự cập nhật, chụm hai ngón phóng thư.
     bong chỉ có khi trang chạy trong khung nhỏ của bong bóng (mở với ?bong=1): chỉ còn phần chat và danh sách, chỗ khác thì giao cho app mở ở màn hình chính.
     Từ bản 1.0.5 cạnh hàng ảnh có nút mở danh sách: trang báo danh sách đang mở hay đóng kèm số cuộc chưa đọc (ds), cuộc vừa chọn để app thêm ảnh lên hàng (them), ai đang hoạt động (hd). App báo lại: ds là chủ vừa bấm nút đó, dau là những cuộc đang có ảnh trên hàng. */
  if (A && ban >= 1_000_003) {
    Object.assign(window.MotMoi, { bongCai: () => gui({ v: 'bongCai' }), quyen: () => gui({ v: 'quyen' }), phong: co => gui({ v: 'phong', co }), capNhat: { xem: () => gui({ v: 'capNhat', lam: 'xem' }), cai: () => gui({ v: 'capNhat', lam: 'cai' }), nghe: g => { ngheBan = g; if (ban1) g(ban1); } } });
    if (/[?&]bong=1\b/.test(location.search)) { document.documentElement.classList.add('bong'); window.MotMoi.bong = { ra: u => gui({ v: 'bongRa', u }), o: conv => gui({ v: 'bongO', conv }), dong: conv => gui({ v: 'bongDong', conv }), doc: conv => gui({ v: 'bongDoc', conv }), ...(ban >= 1_000_005 ? { ds: (mo, n, moi) => gui({ v: 'bongDs', mo, n, moi }), them: d => gui({ v: 'bongThem', d }), hd: ds => gui({ v: 'bongHD', ds }) } : {}) }; }
    /* Từ bản 1.0.4 trang tự mở được bong bóng cho một cuộc. d là câu trả lời của /api/bong/mo. Máy chưa cho phép thì app tự dẫn tới chỗ cho phép. */
    else if (ban >= 1_000_004) window.MotMoi.bongMo = d => gui({ v: 'bongMo', d });
  }
  gui({ v: 'san' });
})();
