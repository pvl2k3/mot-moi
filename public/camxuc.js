/* Cảm xúc dưới tin: một viên gọn, bấm vào ra bảng ai thả hình gì, xếp theo từng hình như Zalo. */
import { $, D, api, av, dlg, esc, so } from './chung.js';

/** Gộp cảm xúc của cả cụm. Thả một lần lên bộ ảnh thì Zalo ghi cho từng ảnh trong bộ, nên mỗi người chỉ tính một lần cho mỗi hình. Hình nhiều người thả nhất đứng đầu. */
export const gopCx = g => {
  const M = new Map(); for (const m of g) for (const c of m.cx || []) { const o = M.get(c.i) || M.set(c.i, { me: 0, ng: new Map() }).get(c.i); o.me ||= c.me; if (c.kn) o.kn = (o.kn || 0) + c.kn; c.ai.forEach((ten, k) => o.ng.set(c.u?.[k] ?? `${m.r}/${k}`, ten)); }
  return [...M].map(([i, o]) => ({ i, n: o.kn || o.ng.size, me: o.me, ai: [...o.ng.values()] })).sort((a, b) => b.n - a.n);
};
export const chipCx = g => {
  const l = gopCx(g); if (!l.length) return ''; const n = l.reduce((a, c) => a + c.n, 0);
  return `<button class="cx${l.some(c => c.me) ? ' me' : ''}" data-a="aicx" data-v="${g.map(m => m.r).join(' ')}" aria-label="${n} cảm xúc, bấm để xem" title="${esc(l.map(c => c.ai.length < 1 ? `${c.i} ${so(c.n)}` : `${c.i} ${c.ai.slice(0, 8).join(', ')}${c.n > 8 ? ` và ${c.n - 8} người khác` : ''}`).join('\n'))}">${l.slice(0, 3).map(c => `<i>${esc(c.i)}</i>`).join('')}${n > 1 ? `<span>${so(n)}</span>` : ''}</button>`;
};

/** B: bảng đang mở. i: hình đang chọn, trống là tất cả */
let B = null;
const dong = p => {
  const cx = p.cx.filter(c => !B.i || c.i === B.i), mot = B.rs.length > 1 ? [...new Set(cx.filter(c => c.r.length < B.rs.length).flatMap(c => c.r))] : [], ten = p.me ? 'Bạn' : p.ten || 'Chưa rõ tên';
  const h = `${av({ name: p.ten || '?', anh: p.anh }, ' m')}<span class="grow"><span class="cxt">${esc(ten)}</span>${mot.length ? `<span class="cxa" title="Chỉ thả vào ${mot.length === 1 ? 'ảnh này' : 'các ảnh này'}">${mot.slice(0, 6).map(r => `<img loading="lazy" decoding="async" src="/v/${r}" alt="Ảnh được thả">`).join('')}</span>` : ''}</span><span class="cxi">${esc([...new Set(cx.map(c => c.i))].join(' '))}</span>`;
  return p.uid && !p.me ? `<button class="ng" data-a="xemng" data-v="${esc(p.uid)}" data-n="${esc(p.ten || '')}">${h}</button>` : `<div class="ng">${h}</div>`;
};
const ve = () => {
  const l = B.ng.filter(p => !B.i || p.cx.some(c => c.i === B.i)), an = B.hinh.filter(h => !B.i || h.i === B.i).reduce((a, h) => a + h.an, 0);
  $('#cxds', D).innerHTML = `${l.map(dong).join('')}${an ? `<p class="sm dim">${l.length ? 'Và ' : ''}${so(an)} lượt nữa không rõ của ai.</p>` : ''}`; $('#cxds', D).scrollTop = 0;
  for (const e of D.querySelectorAll('[data-a=cxloc]')) e.setAttribute('aria-pressed', e.dataset.v === B.i);
};
export const ACX = {
  aicx: async x => {
    const rs = String(x).split(' ').map(Number), d = await api(`cx?r=${rs.join(',')}`); if (!d.hinh.length) return; if (d.kenh) return dlg('Cảm xúc', `<div class="cxk">${d.hinh.map(h => `<span><i>${esc(h.i)}</i>${so(h.n)}</span>`).join('')}</div><p class="sm dim">Kênh Telegram chỉ cho biết số lượt, không cho xem ai đã thả.</p>`); B = { ...d, rs, i: '' };
    const tat = d.hinh.reduce((a, h) => a + h.n, 0); dlg('Cảm xúc', `<div class="cxtab" role="group" aria-label="Lọc theo hình"><button data-a="cxloc" data-v="">Tất cả <span>${so(tat)}</span></button>${d.hinh.length > 1 ? d.hinh.map(h => `<button data-a="cxloc" data-v="${esc(h.i)}">${esc(h.i)} <span>${so(h.n)}</span></button>`).join('') : ''}</div><div id="cxds"></div>`, 'dcx'); ve();
  },
  cxloc: x => { if (B) { B.i = x; ve(); } },
};
