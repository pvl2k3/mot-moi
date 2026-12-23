/* Hiểu giờ giấc viết bằng tiếng Việt: "9h mai", "chiều thứ 6", "25/12 lúc 8h30", "2 tiếng nữa". Không đụng tới trang nên thử riêng được. */
const NGAY = 864e5, bo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const THU = { hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 }, BUOI = { sang: 8, trua: 11.5, chieu: 14, toi: 19, dem: 21 };
const dau0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; }, cong = (t, n) => { const d = dau0(t); d.setDate(d.getDate() + n); return d; };

/** Trả { at, tu, den } với at là thời điểm, tu và den là chỗ chữ đã hiểu trong câu. Không thấy giờ giấc nào thì trả null. */
export const docGio = (cau, luc = Date.now()) => {
  const goc = String(cau).normalize('NFC'), s = bo(goc).toLowerCase(), cho = []; if (s.length !== goc.length) return null; const nho = (m, k = 0) => cho.push([m.index + k, m.index + m[0].length]);
  let m = /(?:^|[^\d])((\d{1,3}|nua|mot|hai|ba|nam|muoi)\s*(phut|p|tieng|gio|h|ngay|tuan)(\s+ruoi)?\s+nua)(?![\p{L}])/u.exec(s);
  if (m) { const n = { nua: .5, mot: 1, hai: 2, ba: 3, nam: 5, muoi: 10 }[m[2]] ?? Number(m[2]), b = { phut: 6e4, p: 6e4, tieng: 36e5, gio: 36e5, h: 36e5, ngay: NGAY, tuan: 7 * NGAY }[m[3]], at = luc + (n + (m[4] ? .5 : 0)) * b, k = m[0].length - m[1].length; return { at: Math.ceil(at / 6e4) * 6e4, tu: m.index + k, den: m.index + m[0].length }; }

  /* ngày */
  let d = null, m1; const nay = dau0(luc), T = nay.getDay(), dat = (x, mm, k) => { if (!d) { d = x; nho(mm, k); } };
  if ((m1 = /(?<![\d/.,-])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?(?![\d/]|\s*(?:inch|in\b|"|mm|hp\b))/.exec(s))) { const ng = +m1[1], th = +m1[2], na = m1[3] ? +m1[3] + (m1[3].length === 2 ? 2000 : 0) : nay.getFullYear(), x = new Date(na, th - 1, ng); if (th >= 1 && th <= 12 && x.getDate() === ng && x.getMonth() === th - 1) { if (!m1[3] && x < nay && nay - x > 60 * NGAY) x.setFullYear(na + 1); const t = /(?:ngay|hom)\s+$/.exec(s.slice(0, m1.index)); dat(x, m1); if (t) cho.at(-1)[0] -= t[0].length; } }
  if (!d && (m1 = /\bngay\s+(\d{1,2})(?:\s+thang\s+(\d{1,2}))?(?!\s*(?:nua|cong|\/|\d))/.exec(s))) { const ng = +m1[1], th = m1[2] ? +m1[2] - 1 : nay.getMonth(), x = new Date(nay.getFullYear(), th, ng); if (x < nay) m1[2] ? x.setFullYear(x.getFullYear() + 1) : x.setMonth(th + 1, ng); if (x.getDate() === ng) dat(x, m1); }
  if (!d && (m1 = /\b(?:thu\s*(hai|ba|tu|nam|sau|bay|[2-7])|t([2-7])|(chu nhat|cn))\b(\s+tuan sau|\s+tuan toi)?/.exec(s))) {
    const w = m1[3] ? 0 : THU[m1[1]] ?? Number(m1[1] || m1[2]) - 1, thu2 = (T + 6) % 7, moc = (w + 6) % 7; let k = moc - thu2; if (m1[4]) k += 7; else if (k < 0) k += 7; dat(cong(nay, k), m1); if (k === 0) d.cungNgay = true;
  }
  // "Mai" viết hoa hoặc đứng sau chị, anh, em là tên người
  if (!d) for (const x of s.matchAll(/\b(hom nay|ngay mai|sang mai|trua mai|chieu mai|toi mai|mai|ngay mot|mot|ngay kia|sang nay|trua nay|chieu nay|toi nay|dem nay|tuan sau|tuan toi|cuoi tuan)\b/g)) {
    const w = x[1], tr = s.slice(0, x.index), g = goc.slice(x.index, x.index + w.length); if (w === 'mot' && !/^[mM]ốt$/.test(g)) continue; if (w === 'mai' && (!/^mai$/i.test(g) || (g[0] === 'M' && x.index > 0) || /\b(chi|anh|em|co|ba|ban|chu|bac)\s+$/.test(tr))) continue;
    const k = /mai$/.test(w) ? 1 : /^(ngay )?mot$|kia$/.test(w) ? 2 : /^tuan/.test(w) ? 7 - (T + 6) % 7 : w === 'cuoi tuan' ? (6 - T + 7) % 7 : 0; dat(cong(nay, k), x); break;
  }

  /* giờ và buổi */
  let h = null, ph = 0, b = '', doan = false; const mb = s.match(/(?:^|[^\p{L}])(sang|trua|chieu|toi|dem)(?=$|[^\p{L}])/gu)?.map(x => x.replace(/[^\p{L}]/gu, '')).find(w => { const i = s.indexOf(w); return !(w === 'sang' && /^(sang )(ten|nhuong|ben|cho|cty|cong ty)/.test(s.slice(i))) && !(w === 'toi' && /^[tT]ôi$|^[tT]ới$/.test(goc.slice(i, i + 3))); });
  if ((m = /(?<![\d/.,])(\d{1,2})\s*(?:h|gio|g|:)\s*([0-5]\d)?(?:\s*(?:p|phut)\b)?(\s*ruoi|\s*kem\s*(\d{1,2}))?(?![\d/])(?=$|[^\p{L}]|\s)/u.exec(s)) && +m[1] < 25) {
    h = +m[1] % 24; ph = m[2] ? +m[2] : /ruoi/.test(m[3] || '') ? 30 : 0; if (m[4]) { h -= 1; ph = 60 - +m[4]; } nho(m);
    const sau = /^\s*(sang|trua|chieu|toi|dem|am|pm)\b/.exec(s.slice(m.index + m[0].length)); if (sau) { b = sau[1]; cho.at(-1)[1] += sau[0].length; } else b = mb || '';
    if (h < 12 && (/^(chieu|toi|pm)$/.test(b) || (b === 'dem' && h >= 6) || (b === 'trua' && h < 4) || (!b && h >= 1 && h <= 6))) h += 12; else if (h === 12 && b === 'dem') { h = 0; if (d) d = cong(d, 1); }
  } else if (mb && (d || /\b(sang|trua|chieu|toi)\s+(nay|mai|som)/.test(s))) { doan = true; h = Math.floor(BUOI[mb]); ph = BUOI[mb] % 1 * 60; const i = s.search(new RegExp(`(?<![\\p{L}])${mb}(?![\\p{L}])`, 'u')); if (i >= 0) cho.push([i, i + mb.length]); }
  if (h === null && !d) return null; const chiNgay = h === null; if (chiNgay) h = 8;
  const at = new Date(d || nay); at.setHours(h, ph, 0, 0); if (at <= luc) { if (!d) at.setDate(at.getDate() + 1); else if (d.cungNgay) at.setDate(at.getDate() + 7); else if ((chiNgay || (doan && mb !== 'sang')) && +dau0(d) === +nay) { const x = new Date(luc + 36e5); x.setMinutes(0, 0, 0); at.setTime(+x); } else return null; }
  // Phần chữ đã hiểu: gộp những khúc nằm sát nhau để bỏ khỏi tên việc
  cho.sort((x, y) => x[0] - y[0]); let [tu, den] = cho[0]; for (const [x, y] of cho.slice(1)) if (/^[\s,]*(?:(?:luc|vao|ngay|hom|buoi)\s*)*$/.test(s.slice(den, x)) || x <= den) den = Math.max(den, y); return { at: +at, tu, den, chiNgay: chiNgay || undefined };
};

/** Bỏ phần giờ giấc khỏi câu, còn lại là việc cần làm */
export const boGio = (cau, g) => { if (!g) return cau.trim(); const s = String(cau).normalize('NFC'); return `${s.slice(0, g.tu).replace(/(?:^|\s)(?:lúc|vào|trước|ngày|hôm|đúng|khoảng)\s*$/i, ' ')} ${s.slice(g.den)}`.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '').trim(); };
/** Câu ra lệnh cho sổ nhắc: "nhắc tôi 9h mai gọi anh Tuấn" */
export const docViec = (cau, luc) => { const s = String(cau).normalize('NFC').replace(/^\s*(?:nhắc|nhac|nhớ|nho)\s+(?:(?:tôi|toi|anh|chị|chi|em|sếp|sep|mình|minh|tao)\s+)?/i, ''), g = docGio(s, luc), chu = boGio(s, g); return { at: g?.at || 0, chu: chu ? chu[0].toUpperCase() + chu.slice(1) : '' }; };
