/* Hiểu giờ giấc viết bằng tiếng Việt: "9h mai", "chiều thứ 6", "25/12 lúc 8h30", "2 tiếng nữa". Không đụng tới trang nên thử riêng được. */
const NGAY = 864e5, bo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const THU = { hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 }, BUOI = { sang: 8, trua: 11.5, chieu: 14, toi: 19, dem: 21 };
/** Chữ đứng ngay sau một con số. LAGIO: số đó là giờ, "8h", "8:30". LIEU: là số lần hay liều dùng trong ngày, "ngày 2 lần", "ngày 2 lần 8h", còn "ngày 28 lần 2" thì là ngày. CA: "ngày 2 ca", khác với "ngày 28 ca đêm". AMLICH: ngày âm, app không đổi được. */
const LAGIO = /^\s*(?:(?:h|giờ|gio|g)(?!\p{L})|:\s*[0-5]\d)/iu, LIEU = /^(?:\s*[-,]?\s*\d)?\s*(?:lần(?!\p{L}|\s*\d{1,2}(?!\d|\s*(?:h|giờ|g)(?!\p{L})|:\d))|(?:bữa|viên|cữ|liều|giọt|muỗng|phút|tiếng)(?!\p{L})|công(?=\s*(?:$|[,.;\d]|thợ|nhật)))/iu, LIEU0 = /^(?:\s*[-,]?\s*\d)?\s*(?:lan(?!\s+can|\s*\d{1,2}(?!\d|\s*(?:h|gio|g)(?![a-z])|:\d))|bua|vien|lieu|phut|tieng)(?![a-z])/, CA = /^\s*(?:ca|buổi)(?!\p{L}|\s*(?:\d|sáng|trưa|chiều|tối|đêm|đầu|cuối))/iu, AMLICH = /^\s*(?:(?:âm|tết|tet)(?!\p{L})|am lich|tháng\s+(?:giêng|chạp)|thang (?:gieng|chap))/iu;
/** Chữ "hàng" đứng sau mấy chữ này là hàng hoá: "giao hàng ngày 28" không phải nhắc hằng ngày. "Giao ban", "trực ban" thì không phải bán. */
const HANGHOA = /(?:^|\s)(?:giao|lấy|nhận|nhập|xuất|trả|đặt|mua|bán|chở|gửi|soạn|đơn|lô|đợt|bốc|dỡ|xếp|đóng|chuyển|chuyến|khách|cửa|nhà|ngân|mặt|lay|nhan|nhap|xuat|dat|(?<!(?:giao|trực|truc)\s+)ban|gui|soan|don|boc|xep|khach|ngan)\s+$/iu;
const DAU = { ngay: 'ngày', hom: 'hôm', sang: 'sáng', trua: 'trưa', chieu: 'chiều', toi: 'tối', dem: 'đêm', tuan: 'tuần', thang: 'tháng' }, THUX = '(?:thu\\s*(?:hai|ba|tu|nam|sau|bay|[2-7])|t[2-7]|chu nhat|cn)(?![\\p{L}\\d])';
const LAIDAI = new RegExp(`(?<![\\p{L}\\d])(?:(moi|hang)\\s+(?:buoi\\s+)?(${Object.keys(DAU).join('|')}|${THUX})|(?:buoi\\s+)?(${Object.keys(DAU).join('|')}|${THUX})\\s+nao\\s+cung)(?:\\s+(?:1|mot)\\s+lan)?(?!\\p{L})`, 'gu'), THUSAU = new RegExp(`^\\s+${THUX}`, 'u');
const dau0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; }, cong = (t, n) => { const d = dau0(t); d.setDate(d.getDate() + n); return d; };

/** Trả { at, tu, den, o, lap } với at là thời điểm, tu và den là chỗ chữ đã hiểu trong câu (o là mọi chỗ, vì giờ có khi nằm xa ngày), lap là kiểu lặp nếu câu có ghi. Không thấy giờ giấc nào thì trả null. */
export const docGio = (cau, luc = Date.now()) => {
  const goc = String(cau).normalize('NFC'), s = bo(goc).toLowerCase(), cho = []; if (s.length !== goc.length) return null; const nho = (m, k = 0) => cho.push([m.index + k, m.index + m[0].length]);
  // Bỏ dấu rồi thì "mỗi tối" thành giống "mới tới", "sau" giống "sáu", nên mấy chữ dễ lẫn phải soi lại bản có dấu. Cả câu gõ không dấu thì đành tin chữ trơn.
  const tran = bo(goc) === goc, la = (i, ...ds) => ds.some(w => { const x = goc.slice(i, i + w.length).toLowerCase(); return x === w || (tran && x === bo(w)); }), sau = m => goc.slice(m.index + m[0].length), lieu = (r, n = 9) => LIEU.test(r) || (tran && LIEU0.test(r.toLowerCase())) || (n < 5 && CA.test(r));
  let m; const SO = { nua: .5, mot: 1, hai: 2, ba: 3, nam: 5, muoi: 10 }, so = x => SO[x] ?? Number(x), DV = { phut: 6e4, p: 6e4, tieng: 36e5, gio: 36e5, h: 36e5, ngay: NGAY, tuan: 7 * NGAY };
  // "30 phút nữa", "1 tiếng 30 phút nữa", "sau 30 phút". "Sau 8h" thì vẫn là 8 giờ.
  for (const x of s.matchAll(/(?:(?<![\p{L}\d])(sau)\s+)?(?<!\d)(?:(\d{1,2}|mot|hai|ba|nam)\s*(tieng|gio|h)\s*(\d{1,2})(?:\s*(?:phut|p)(?!\p{L})|(?=\s+nua))|(\d{1,3}|nua|mot|hai|ba|nam|muoi)\s*(phut|p|tieng|gio|h|ngay|tuan)(\s+ruoi)?)(\s+nua)?(?!\p{L})/gu)) {
    const sa = x[1] && la(x.index, 'sau') && !/(?:thu|tuan|thang|lan|hom|ngay)\s+$/.test(s.slice(0, x.index)); if (!x[8] && !(sa && /^(?:phut|p|tieng)$/.test(x[3] || x[6]))) continue;
    const at = luc + (x[3] ? so(x[2]) * 36e5 + so(x[4]) * 6e4 : (so(x[5]) + (x[7] ? .5 : 0)) * DV[x[6]]), tu = x.index + (x[1] && !sa ? /^sau\s+/.exec(x[0])[0].length : 0), den = x.index + x[0].length; return { at: Math.ceil(at / 6e4) * 6e4, tu, den, o: [[tu, den]] };
  }

  /* lặp lại: "mỗi ngày", "hằng tuần", "mỗi thứ 2", "tối nào cũng" */
  let lap = '', oLap = null, buoiLap = false; for (const x of s.matchAll(LAIDAI)) {
    const u = x[2] || x[3], i = x.index + x[0].indexOf(u, x[1]?.length), r = sau(x), n = /^\s+\d{1,2}(?!\d)/.exec(r), n1 = n && r.slice(n[0].length), khac = n && !LAGIO.test(n1), truoc = goc.slice(0, x.index);
    if (DAU[u] ? !la(i, DAU[u]) : u.startsWith('thu') && !la(i, 'thứ')) continue; if (x[1] === 'moi' && !la(x.index, 'mỗi', 'mổi', ...(/^(?:ngay|hom)$/.test(u) ? ['mọi'] : []))) continue;
    if (/^(?:tuan|thang)$/.test(u) && (khac || /^\s+(?:này|nay|sau|tới|qua|trước(?!\s+(?:\d{1,2}(?:\s*(?:h|giờ|g)(?!\p{L})|:\d)|(?:ngày|mùng|mồng|thứ)\s)))(?!\p{L})/iu.test(r))) continue; // "hàng tháng 3 về", "hàng tuần trước", "mỗi tuần 2 lần". "Hằng tháng trước 9h" thì vẫn là lặp.
    if (x[1] === 'hang') {
      const g = goc.slice(x.index, x.index + 4), rieng = /\p{L}\s+$/u.test(truoc) && /^H\p{Ll}/u.test(g); if (!/^(?:ngay|dem|tuan|thang)$/.test(u) || !la(x.index, 'hằng', 'hàng') || rieng /* chị Hằng */) continue;
      if (u === 'ngay' && (/^\s+(?:mai|mốt|kia|nay|hôm|hom|mùng|mồng|mung)(?!\p{L})/iu.test(r) || (khac && !/^hằng$/i.test(g) && !lieu(n1, +n[0])))) continue; if (!/^hằng$/i.test(g) && HANGHOA.test(truoc)) continue;
    }
    lap = u === 'thang' ? u : u === 'tuan' || !DAU[u] || THUSAU.test(s.slice(x.index + x[0].length)) ? 'tuan' : 'ngay'; buoiLap = /^(?:sang|trua|chieu|toi|dem)$/.test(u);
    oLap = DAU[u] ? [x.index, x.index + x[0].length] : x[1] ? [x.index, x.index + x[1].length] : [x.index + u.length, x.index + x[0].length]; cho.push(oLap); break;
  }
  const trongLap = i => oLap && i >= oLap[0] && i < oLap[1];

  /* ngày */
  let d = null, m1; const nay = dau0(luc), T = nay.getDay(), dat = (x, mm, k) => { if (!d) { d = x; nho(mm, k); } };
  if ((m1 = /(?<![\d/.,-])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?(?![\d/]|\s*(?:inch|in\b|"|mm|hp\b))/.exec(s)) && !lieu(sau(m1))) { const ng = +m1[1], th = +m1[2], na = m1[3] ? +m1[3] + (m1[3].length === 2 ? 2000 : 0) : nay.getFullYear(), x = new Date(na, th - 1, ng); if (th >= 1 && th <= 12 && x.getDate() === ng && x.getMonth() === th - 1) { if (!m1[3] && x < nay && nay - x > 60 * NGAY) x.setFullYear(na + 1); const t = /(?:ngay|hom)\s+$/.exec(s.slice(0, m1.index)); dat(x, m1); if (t) cho.at(-1)[0] -= t[0].length; if (AMLICH.test(sau(m1))) return null; } }
  // "ngày 28", "mùng 5", "ngày 5 tháng 3". Còn "ngày 8h" là giờ, "ngày 2 lần" là số lần, "mỗi ngày 5 người" là chuyện hằng ngày.
  if (!d) for (const x of s.matchAll(/(?<![\p{L}\d])(?:(?:ngay\s+)?(mung|mong)|ngay)\s+(\d{1,2})(?!\d)(?:\s+thang\s+(?:(\d{1,2})(?!\d)(?:\s+nam\s+(\d{4}))?|(nay|sau|toi)(?!\p{L})))?/gu)) {
    const r = sau(x), ng = +x[2], i = x.index + x[0].indexOf(x[1]), na = nay.getFullYear(), th = nay.getMonth(), hop = (y, t) => { const z = new Date(y, t, ng); return z.getDate() === ng ? z : null; };
    if (ng < 1 || ng > 31 || (x[1] && !(x[1] === 'mung' ? la(i, 'mùng') : /^mồng$/i.test(goc.slice(i, i + 4)))) || (!x[1] && x.index && !la(x.index, 'ngày')) /* giao ngay 5 cuộn */ || trongLap(x.index) || LAGIO.test(r) || lieu(r, ng) || /^(?:\s*(?:nữa|nua|\/)|[.,]\d{3}|\s\d{3}(?!\d))/i.test(r)) continue;
    let c = null; if (x[3]) { c = +x[3] >= 1 && +x[3] <= 12 ? hop(+x[4] || na, x[3] - 1) : null; if (c && !x[4] && nay - c > 60 * NGAY) c = hop(na + 1, x[3] - 1); } else if (x[5]) c = hop(na, th + (x[5] === 'nay' ? 0 : 1)); else for (let k = 0; !c || c < nay; k++) c = hop(na, th + k);
    if (!c || AMLICH.test(r)) return null; dat(c, x); break; // ngày không có thật thì thà nói chưa hiểu còn hơn nhắc sai ngày
  }
  if (!d && (m1 = [...s.matchAll(/(?<!\btru\s+(?:ngay\s+)?)\b(?:thu\s*(hai|ba|tu|nam|sau|bay|[2-7])|t([2-7])|(chu nhat|cn))\b(\s+tuan sau|\s+tuan toi)?/g)].find(x => !x[1] || (/^th[ứu]/i.test(goc.slice(x.index)) && !/^\s*(?:trieu|tr|ty|nghin|ngan|k)(?![a-z])/.test(s.slice(x.index + x[0].length)))))) {
    const w = m1[3] ? 0 : THU[m1[1]] ?? Number(m1[1] || m1[2]) - 1, thu2 = (T + 6) % 7, moc = (w + 6) % 7; let k = moc - thu2; if (m1[4]) k += 7; else if (k < 0) k += 7; dat(cong(nay, k), m1); if (k === 0) d.cungNgay = true;
  } // "hằng ngày 8h trừ chủ nhật", "thu 5 triệu", "tuân thủ 2 điều" thì không phải ngày hẹn
  // "Mai" viết hoa hoặc đứng sau chị, anh, em là tên người
  if (!d) for (const x of s.matchAll(/\b(hom nay|ngay mai|sang mai|trua mai|chieu mai|toi mai|mai|ngay mot|mot|ngay kia|sang nay|trua nay|chieu nay|toi nay|dem nay|tuan sau|tuan toi|cuoi tuan)\b/g)) {
    if (trongLap(x.index)) continue; const w = x[1], tr = s.slice(0, x.index), g = goc.slice(x.index, x.index + w.length); if (w === 'mot' && !/^[mM]ốt$/.test(g)) continue; if (/ mai$/.test(w) && !/mai$/i.test(g)) continue; /* chiếu sáng mái tôn */ if (w === 'mai' && (!/^mai$/i.test(g) || (g[0] === 'M' && x.index > 0) || /\b(chi|anh|em|co|ba|ban|chu|bac)\s+$/.test(tr))) continue;
    const k = /mai$/.test(w) ? 1 : /^(ngay )?mot$|kia$/.test(w) ? 2 : /^tuan/.test(w) ? 7 - (T + 6) % 7 : w === 'cuoi tuan' ? (6 - T + 7) % 7 : 0; dat(cong(nay, k), x); break;
  }

  /* giờ và buổi */
  // "9h tới kho", "9h đem hồ sơ", "đèn chiếu sáng": bỏ dấu thì giống tối, đêm, chiều
  const laBuoi = (i, w) => [DAU[w], w].includes(goc.slice(i, i + w.length).toLowerCase()); let h = null, ph = 0, b = '', doan = false, buoi = null;
  const mb = [...s.matchAll(/(?<!\p{L})(?:sang|trua|chieu|toi|dem)(?!\p{L})/gu)].find(x => laBuoi(x.index, x[0]) && !/^sang (?:ten|nhuong|ben|cho|cty|cong ty)/.test(s.slice(x.index))), omb = mb && [mb.index, mb.index + mb[0].length];
  if ((m = /(?<![\d/.,])(\d{1,2})\s*(?:h|gio|g|:(?=\s*[0-5]\d))\s*([0-5]\d)?(?:\s*(?:p|phut)\b)?(\s*ruoi|\s*kem\s*(\d{1,2}))?(?![\d/])(?=$|[^\p{L}]|\s)/u.exec(s)) && +m[1] < 25) {
    h = +m[1] % 24; ph = m[2] ? +m[2] : /ruoi/.test(m[3] || '') ? 30 : 0; if (m[4]) { h -= 1; ph = 60 - +m[4]; } nho(m);
    const cuoi = m.index + m[0].length, ke = /^\s*(sang|trua|chieu|toi|dem|am|pm)\b/.exec(s.slice(cuoi)), sau = ke && (!DAU[ke[1]] || laBuoi(cuoi + ke[0].length - ke[1].length, ke[1])) && ke; if (sau) { b = sau[1]; cho.at(-1)[1] += sau[0].length; } else b = mb?.[0] || '';
    const them = b => h < 12 && (/^(chieu|toi|pm)$/.test(b) || (b === 'dem' && h >= 6) || (b === 'trua' && h < 4) || (!b && h >= 1 && h <= 6)); if (!sau && them(b) !== them('')) buoi = omb; // buổi nằm xa giờ: "9h họp tối"
    if (them(b)) h += 12; else if (h === 12 && b === 'dem') { h = 0; if (d) d = cong(d, 1); }
  } else if (mb && (d || buoiLap || (lap && /\bbuoi\s+(sang|trua|chieu|toi)/.test(s)) || /\b(sang|trua|chieu|toi)\s+(nay|som)/.test(s))) { doan = true; h = Math.floor(BUOI[mb[0]]); ph = BUOI[mb[0]] % 1 * 60; cho.push(omb); }
  if (h === null && !d) return null; const chiNgay = h === null; if (chiNgay) h = 8;
  const at = new Date(d || nay); at.setHours(h, ph, 0, 0); if (at <= luc && lap && d) { // lượt này qua rồi thì tính lượt kế
    if (lap === 'thang') { const ng = at.getDate(), y = at.getFullYear(), th = at.getMonth(); for (let k = 1; at <= luc; k++) { const c = new Date(y, th + k, ng, h, ph); if (c.getDate() === ng) at.setTime(+c); } } else while (at <= luc) at.setDate(at.getDate() + (lap === 'tuan' ? 7 : 1));
  } else if (at <= luc) { if (!d) at.setDate(at.getDate() + 1); else if (d.cungNgay) at.setDate(at.getDate() + 7); else if ((chiNgay || (doan && mb[0] !== 'sang')) && +dau0(d) === +nay) { const x = new Date(luc + 36e5); x.setMinutes(0, 0, 0); at.setTime(+x); } else return null; }
  // Phần chữ đã hiểu: gộp những khúc nằm sát nhau để bỏ khỏi tên việc
  cho.sort((x, y) => x[0] - y[0]); const o = []; for (const [x, y] of cho) { const t = o.at(-1); if (t && (x <= t[1] || /^[\s,]*(?:(?:luc|vao|ngay|hom|buoi)\s*)*$/.test(s.slice(t[1], x)))) t[1] = Math.max(t[1], y); else o.push([x, y]); }
  return { at: +at, tu: o[0][0], den: o[0][1], o, buoi, chiNgay: chiNgay || undefined, doan: doan || undefined, lap: lap || undefined };
};

/** Bỏ phần giờ giấc khỏi câu, còn lại là việc cần làm */
export const boGio = (cau, g) => { if (!g) return cau.trim(); const s = String(cau).normalize('NFC'); let ra = '', i = 0; for (const [x, y] of g.lap ? g.o : [[g.tu, g.den]]) { ra += `${s.slice(i, x).replace(/(?:(?:^|\s)(?:lúc|vào|trước|ngày|hôm|đúng|khoảng|từ))+\s*$/i, ' ')} `; i = y; } return (ra + s.slice(i)).replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '').trim(); };
/** Câu ra lệnh cho sổ nhắc: "nhắc tôi 9h mai gọi anh Tuấn", "mỗi ngày 8h uống thuốc" */
export const docViec = (cau, luc) => { const s = String(cau).normalize('NFC').replace(/^\s*(?:nhắc|nhac|nhớ|nho)\s+(?:(?:tôi|toi|anh|chị|chi|em|sếp|sep|mình|minh|tao)\s+)?/i, ''), g = docGio(s, luc), chu = boGio(s, g); return { at: g?.at || 0, lap: g?.lap || '', chu: chu ? chu[0].toUpperCase() + chu.slice(1) : '' }; };
/** Mấy chữ chỉ giờ mà docGio thấy trong câu, bỏ dấu cách và chữ đệm: để biết hai câu có cùng nói một giờ không */
const choGio = g => (g ? [...g.o, ...(g.buoi ? [g.buoi] : [])] : []), chuGio = (s, luc) => { s = String(s).normalize('NFC'); return choGio(docGio(s, luc)).map(([x, y]) => s.slice(x, y)).join(' ').toLowerCase().replace(/(?<!\p{L})(?:lúc|vào|ngày|hôm|buổi)(?!\p{L})|[\s,]+/gu, ''); };
/** Tên việc vừa đổi từ `cu` sang `moi`: người dùng có gõ giờ mới vào không. Có thì trả giờ đó, tính từ lúc gõ. Chỉ sửa chữ khác hay xoá bớt thì trả null, để giờ đang đặt đứng yên. */
export const gioMoi = (cu, moi, luc) => {
  cu = String(cu).normalize('NFC'); moi = String(moi).normalize('NFC'); let p = 0, q = 0; const n = Math.min(cu.length, moi.length); while (p < n && cu[p] === moi[p]) p++; while (q < n - p && cu.at(-1 - q) === moi.at(-1 - q)) q++;
  const den = moi.length - q, g = den > p ? docGio(moi, luc) : null, G = choGio(g); if (G.every(([x, y]) => y <= p || x >= den)) return null; if (G.every(([x, y]) => x >= p && y <= den)) return g; // cả câu giờ vừa gõ hay vừa dán vào
  return chuGio(cu, luc) === chuGio(moi, luc) ? null : g;
};
/** Theo ô tên việc trong lúc gõ. `chu`, `at`: tên việc và giờ lúc mở hộp. Mỗi lần gõ trả giờ cần đặt, 0 là đứng yên. Bộ gõ đi qua chữ dở dang ("toi" rồi mới thành "tới", "mai" rồi mới thành "mái"), nên chữ giờ vừa hiện ra lại mất thì giờ cũng quay về như trước đó. */
export const theoGio = (chu, at) => {
  const nho = new Map([[chuGio(chu), at]]); return (moi, luc) => { const g = gioMoi(chu, moi, luc), k = chuGio(moi, luc), doi = k !== chuGio(chu, luc); chu = moi; if (g) nho.set(k, g.at); return g ? g.at : (doi && nho.get(k)) || 0; };
};

/** "Trước 17:00 hôm nay" viết ngày 26/12 thành "Trước 17:00 ngày 26/12", để hôm sau đọc lại không bị nói sai ngày. moc: lúc câu được viết, tính theo giờ Việt Nam. Câu lạ thì để nguyên.
    "mai" đứng một mình có khi là tên người nên chỉ đổi khi đi sau chữ ngày, buổi, hay sau giờ. Trong câu ghi sẵn ngày kế bên thì giữ ngày đó. */
export const ngayThat = (s, moc) => {
  if (!s || !(moc > 0)) return s || ''; const BUOI = 'sáng sớm|sáng|trưa|chiều tối|chiều|tối|đêm|khuya', ng = n => { const d = new Date(moc + 7 * 36e5 + n * 864e5); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; }, sau = '(?:\\s*[,(]?\\s*(?:ngày\\s+)?(\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?)\\)?)?(?![\\p{L}\\d])', dau = '(^|[^\\p{L}\\d])', hoa = (cu, t) => (/^\p{Lu}/u.test(cu) ? t[0].toUpperCase() + t.slice(1) : t);
  const thay = (t, mau, f) => t.replace(new RegExp(dau + mau + sau, 'giu'), (m, tr, ...a) => { const x = f(m, ...a); return x === null ? m : tr + hoa(m.slice(tr.length), x); }), N = { nay: 0, mai: 1, mốt: 2, kia: 2, qua: -1 };
  let t = s.normalize('NFC'); t = thay(t, `(?:(${BUOI})\\s+)?(?:ngày\\s+)?hôm\\s+(nay|qua)`, (m, b, h, d) => `${b ? `${b.toLowerCase()} ` : 'ngày '}${d || ng(N[h.toLowerCase()])}`);
  t = thay(t, `(?:(${BUOI})\\s+)?ngày\\s+(mai|mốt|kia)`, (m, b, h, d) => `${b ? `${b.toLowerCase()} ` : 'ngày '}${d || ng(N[h.toLowerCase()])}`);
  return thay(t, `((?:${BUOI})|\\d{1,2}\\s*(?:h|giờ|:)\\s*\\d{0,2})\\s+(nay|mai)`, (m, b, h, d) => (h !== h.toLowerCase() || (/\d/.test(b) && h !== 'mai') ? null : `${b.toLowerCase()} ${/\d/.test(b) ? 'ngày ' : ''}${d || ng(N[h])}`));
};
