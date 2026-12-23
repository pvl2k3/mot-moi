/* Đưa tệp từ máy này lên máy chủ. Tệp nhỏ gửi một lần; tệp lớn cắt khúc, rớt mạng thì nối tiếp từ chỗ đang dở chứ không làm lại từ đầu. */
const MB = 1048576, KHUC = 8 * MB, LIEN = 32 * MB, DUNG = 60_000, NGU = (ms, t) => new Promise(ok => { const h = setTimeout(ok, ms); t.tinh = () => { clearTimeout(h); ok(); }; });
const LOI = (m, st) => Object.assign(new Error(m), { st });

/** Một lần gửi. Một phút không nhích thì coi là đứt để gửi lại. t.x là đường đang gửi, để bấm bỏ thì ngắt được. */
const mot = (t, duong, than, tien) => new Promise((ok, ko) => {
  const x = t.x = new XMLHttpRequest(); let h; const cham = () => { clearTimeout(h); h = setTimeout(() => x.abort(), DUNG); }, xong = f => { clearTimeout(h); t.x = null; f(); };
  x.open('POST', `/api/${duong}`); x.setRequestHeader('content-type', 'application/octet-stream'); x.setRequestHeader('x-mm', '1'); x.upload.onprogress = e => { cham(); tien(e.loaded); };
  x.onload = () => xong(() => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* máy chủ đang khởi động lại, cổng vào trả trang khác */ } if ([502, 503, 504].includes(x.status) || (x.status === 200 && !j.id)) ko(LOI('máy chủ chưa trả lời')); else ok({ st: x.status, j }); });
  x.onerror = x.onabort = () => xong(() => ko(LOI('mất kết nối khi tải lên'))); cham(); x.send(than);
});
/** t = { name }. tien(số byte đã lên, đang thử lại không). Trả { id, name, size, anh, w, h }. Bấm bỏ thì gọi thoi(t), lời hứa hỏng với e.bo. */
export async function dayLen(f, t, tien = () => {}) {
  const lon = f.size > LIEN, lan = lon ? 40 : 4; let id = '', tu = 0, hong = 0;
  for (;;) {
    const dau = lon && !id, duong = !lon ? `tailen?ten=${encodeURIComponent(t.name)}` : dau ? `tailen?ten=${encodeURIComponent(t.name)}&tong=${f.size}` : `tailen?id=${id}&tu=${tu}`; let r;
    try { if (t.bo) throw LOI(''); r = await mot(t, duong, !lon ? f : dau ? new Blob([]) : f.slice(tu, tu + KHUC), n => tien(Math.min(f.size, tu + n), false)); } catch (e) { if (t.bo) { if (id) fetch('/api/tailen/bo', { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ id }) }).catch(() => {}); throw Object.assign(e, { bo: true }); } if (++hong > lan) throw e; tien(tu, true); await NGU(Math.min(15_000, 800 * 2 ** (hong - 1)), t); continue; }
    if (r.st === 409 && id) { if (++hong > lan) throw LOI(r.j.loi, 409); tu = Number(/(\d+)$/.exec(r.j.loi || '')?.[1]) || 0; continue; }
    if (r.st === 410 && id) { if (++hong > lan) throw LOI(r.j.loi, 410); id = ''; tu = 0; continue; }
    if (r.st !== 200) throw LOI(r.j.loi || 'không tải lên được', r.st);
    hong = 0; if (r.j.co === undefined) return r.j; id = r.j.id; tu = r.j.co; tien(tu, false);
  }
}
export const thoi = t => { t.bo = true; t.x?.abort(); t.tinh?.(); };
