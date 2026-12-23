/* Giữ đường nối tiếng của cuộc gọi với máy chủ, chạy ngoài trang để trang bận (đang vẽ nhiều tin) thì tiếng vẫn đều. */
let w = null, cong = null, cuoi = 0; const bao = v => postMessage(v);
const mo = url => {
  bo(); const s = w = new WebSocket(url); s.binaryType = 'arraybuffer'; cuoi = performance.now(); s.onopen = () => { cuoi = performance.now(); if (w === s) bao({ t: 'mo' }); };
  s.onmessage = e => { if (w !== s) return; cuoi = performance.now(); if (typeof e.data !== 'string') return cong?.postMessage(e.data, [e.data]); try { const v = JSON.parse(e.data); if (v.t !== 'o') bao(v); } catch { /* tin lạ */ } };
  s.onclose = e => { if (w !== s) return; w = null; bao({ t: 'dong', ma: e.code }); };
};
const bo = () => { const s = w; w = null; s?.close(); };
onmessage = ({ data: d }) => { if (d.cong) { cong = d.cong; cong.onmessage = e => { if (w?.readyState === 1 && w.bufferedAmount < 16000) w.send(e.data); }; } if (d.url) mo(d.url); if (d.thoi) { bo(); close(); } };
// Hỏi máy chủ mỗi 1,5 giây. Quá 5 giây không thấy gì thì coi như mạng đã rớt, dù trình duyệt chưa biết.
setInterval(() => { if (!w) return; if (performance.now() - cuoi > 5000) { bo(); return bao({ t: 'dong', ma: 0 }); } if (w.readyState === 1) w.send('o'); }, 1500);
