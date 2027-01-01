// Các bảng của những tính năng nhỏ ở cửa sổ thấp, màn hình điện thoại nằm ngang, bàn phím đang mở: nút nào cũng bấm được, hoặc cuộn tới được.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chup, doi, dungApp, het, lenh, ngu, skip } from './nho.mjs';

let T, z; const NHOM = 'z2:1:90001', NG = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [40001 + i, `Người Số ${i + 1}`]));
before(async () => {
  if (skip) return; const M = new Date(Date.now() + 7 * 36e5), hom = `${String(M.getUTCDate()).padStart(2, '0')}/${String(M.getUTCMonth() + 1).padStart(2, '0')}`;
  T = await dungApp({ nguoi: { ...NG }, nhom: { 90001: { ten: 'Dự án khu nhà xưởng Bình Dương giai đoạn hai', truong: '70000', pho: ['40002', '40003'], tv: ['70000', ...Object.keys(NG).slice(0, 30)], cai: {} } } }, { truoc: z => { const cu = z.S.D['/api/social/friend/getfriends']; z.S.D['/api/social/friend/getfriends'] = p => cu(p).map(u => ({ ...u, sdob: Number(u.userId) < 40010 ? `${hom}/1990` : '', dob: 0 })); Object.assign(z.S.nguoi, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [50001 + i, `Khách Lạ ${i + 1}`]))); } }); z = T.z;
  z.S.poll[801] = { creator: '40002', question: 'Ngày nào giao cốt pha cho tầng ba, nhà thầu phụ xác nhận giúp?', options: Array.from({ length: 14 }, (_, i) => ({ content: `Phương án ${i + 1}`, voters: i ? [] : ['40001'], votes: i ? 0 : 1, voted: false, option_id: 8010 + i })), joined: false, closed: false, poll_id: '801', allow_multi_choices: true, allow_add_new_option: true, is_anonymous: false, poll_type: 0, created_time: Date.now() - 36e5, updated_time: Date.now(), expired_time: 0, is_hide_vote_preview: false, num_vote: 1, grid: '90001' };
  (z.S.cho ??= {})[90001] = Array.from({ length: 12 }, (_, i) => String(50001 + i)); T.tin(NHOM, '40002', 'Ngày nào giao cốt pha?', { kind: 'poll', x: { pid: 801 } });
  for (let i = 1; i < 15; i++) { await T.goi('the', { ten: `Nhãn thứ ${i}`, mau: i % 8, acc: 'z2' }); await T.goi('mau', { tat: `mau${i}`, chu: `Nội dung tin nhanh thứ ${i}, viết dài cho giống thật một chút` }); }
});
after(async () => { await T?.tat(); });

/** Nút nào nằm trong màn hình mà bấm trúng thứ khác, nút nào lọt ra ngoài mà không cuộn tới được */
const soat = p => p.evaluate(async () => {
  const D = [...document.querySelectorAll('dialog[open]')].at(-1), L = [], nghi = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); if (!D) return ['không mở được bảng']; if (D.scrollWidth > D.clientWidth + 1) L.push('tràn ngang');
  const N = [...D.querySelectorAll('button,input,textarea,select,a[href]')].filter(b => b.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !b.disabled && !['file', 'hidden'].includes(b.type)), chia = N.length > 60 ? [...N.slice(0, 25), ...N.slice(-35)] : N;
  for (const b of chia) { const e = ['checkbox', 'radio'].includes(b.type) && b.closest('label') || b; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await nghi(); const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20), t = document.elementFromPoint(x, y), ten = `${b.dataset.a || b.id || b.name || b.tagName} ${(b.textContent || b.ariaLabel || '').slice(0, 24)}`; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) L.push(`${ten}: ngoài màn hình`); else if (!t || !(e.contains(t) || t.contains(e) && t.tagName === 'LABEL' || t.closest('label')?.contains(b))) L.push(`${ten}: dưới ${t?.className || t?.tagName}`); }
  return [...new Set(L)];
});
const BANG = [['xempoll', '801', '.plf .pl'], ['taopoll'], ['nhomcho', '', '#chods .cho1'], ['nhomvai', '', '.cho1, .ng'], ['nhompho', '', '#ctds .chon'], ['nhomxoa', '', '#ctds .chon'], ['nhomlink'], ['nhomchep', NHOM, '#ctds .chon'], ['nhomthem', '', '#ctds .chon'], ['taonhom', '', '#ctds .chon'], ['quetqr'], ['themban'], ['loimoi'], ['qlthe', '', '#nhql li'], ['qlmau', '', '#mauds .tnr'], ['mausua'], ['snxem', '', '.snd'], ['kinquen', 'z2'], ['tuxoa', ` ${NHOM}`]];

for (const [ten, w, h] of [['cửa sổ thấp', 1100, 480], ['điện thoại nằm ngang', 844, 390], ['điện thoại, bàn phím đang mở', 390, 420], ['điện thoại nhỏ', 340, 560]]) test(`${ten} ${w}×${h}: bảng nào cũng bấm được tới nút cuối`, { skip }, async () => {
  const p = await T.mo(NHOM, w); await p.setViewportSize({ width: w, height: h }); await ngu(200); const X = [];
  for (const [a, v = '', cho = ''] of BANG) { await lenh(p, a, v); await doi(() => p.evaluate(s => !!document.querySelector(`dialog[open] ${s || '*'}`), cho)).catch(() => X.push(`${a}: chờ mãi không thấy ${cho}`)); await ngu(200); if (['nhomchep', 'nhomcho', 'taonhom', 'snxem'].includes(a)) await chup(p, `thap-${a}-${w}`); for (const l of await soat(p)) X.push(`${a}: ${l}`); await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); await ngu(60); }
  assert.deepEqual(X, []); await het(p);
});
