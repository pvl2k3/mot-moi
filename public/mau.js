/* Chạy trước khi vẽ để trang không nháy sai màu. Mỗi máy nhớ lựa chọn riêng; không chọn thì theo máy. */
try { const m = localStorage['mm.mau']; if (m === 'light' || m === 'dark') document.documentElement.dataset.theme = m; const c = Number(localStorage['mm.co']); if (c > 0.8 && c < 1.5) document.documentElement.style.setProperty('--co', c); } catch { /* trình duyệt chặn bộ nhớ thì theo máy */ }
