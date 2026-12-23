/* Chạy trước khi vẽ để trang không nháy sai màu. Mỗi máy nhớ lựa chọn riêng; không chọn thì theo máy. */
try { const m = localStorage['mm.mau']; if (m === 'light' || m === 'dark') document.documentElement.dataset.theme = m; } catch { /* trình duyệt chặn bộ nhớ thì theo máy */ }
