// Nhãn phân loại, đi hai chiều với Zalo. Zalo giữ nhãn trên máy chủ của họ thành MỘT danh sách cho cả nick: mỗi nhãn kèm mã các cuộc trò chuyện đang mang nó,
// mỗi cuộc chỉ mang một nhãn. Đọc bằng getLabels, ghi bằng updateLabels (ghi là thay cả danh sách, nên lúc nào cũng đọc lại ngay trước khi ghi).
//   Nhãn đọc từ Zalo về là bản đúng cho các cuộc của nick đó: gắn, bỏ, đổi tên, đổi màu, xoá trên điện thoại thì app theo.
//   Gắn trong app thì đổi trong app ngay rồi ghi lên Zalo. Đang mất kết nối hay đang tắt gửi thì xếp vào kv nhan.cho.<nick>, có lại thì ghi bù.
//   Hai nick có nhãn cùng tên thì trong app là một nhãn. Thư, Telegram, Messenger chỉ gắn trong app và gắn được nhiều nhãn.
// kv nhan.<nick> = { uid, ver, ds: [{ zid, the, ten, hex, tt }] } là lần đọc gần nhất; nhan.tt = { [mã nhãn]: { hex, tt, z } }, z = 1 khi nhãn sinh ra từ Zalo; nhan.goc.<nick> = danh sách trước lần app ghi đầu tiên trong ngày.
const LOI = (st, m) => Object.assign(new Error(m), { st }), S = JSON.stringify;
/** Hai tên có phải một nhãn không: không kể hoa thường, nhưng khác dấu là nhãn khác (Hàng và Hạng) */
const K = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(), cung = (a, b) => K(a) === K(b);
/** Tám màu của Zalo, đúng thứ tự trong bảng chọn của họ */
export const MAU_ZALO = ['#D91B1B', '#F31BC8', '#FF6905', '#FAC000', '#4BC377', '#2AC5BB', '#0068FF', '#6F3FCF'];
/** Màu của nhãn tạo trong app trước khi có bảng màu này, theo số màu 0 đến 7 */
export const MAU_CU = ['#d33a2c', '#dd7413', '#c99a00', '#2f9e55', '#12a097', '#2f6fe0', '#8a4fd6', '#7d8597'];
export const NHIEU_NHAT = 15, DAI_NHAT = 30;
const rgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); return m && [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); };
/** Số màu cũ gần nhất với một mã màu */
export const mauGan = h => { const c = rgb(h); if (!c) return 5; return MAU_CU.map((x, i) => [rgb(x).reduce((a, v, k) => a + (v - c[k]) ** 2, 0), i]).sort((a, b) => a[0] - b[0])[0][1]; };
const hexDung = h => (rgb(h) ? `#${String(h).replace('#', '').toUpperCase()}` : '');
/** Nhãn có sẵn của Zalo có khi chỉ ghi mã chữ */
const TEN_SAN = [[/CUSTOMER/, 'Khách hàng'], [/FAMILY/, 'Gia đình'], [/COLLEAGUE|COWORKER/, 'Đồng nghiệp'], [/WORK|JOB/, 'Công việc'], [/FRIEND/, 'Bạn bè'], [/LATER|REPLY/, 'Trả lời sau']];
const tenNhan = l => String(l.text || '').normalize('NFC').replace(/\s+/g, ' ').trim() || TEN_SAN.find(([r]) => r.test(l.textKey || ''))?.[1] || '';
const chuan = L => (Array.isArray(L) ? L : Object.values(L || {})).filter(Boolean).map((l, i) => ({ zid: Number(l.id ?? i + 1), ten: tenNhan(l).slice(0, 40), hex: hexDung(l.color) || MAU_ZALO[i % 8], tt: Number(l.offset ?? i) || 0, conv: (l.conversations || []).map(String) })).filter(l => l.ten).sort((a, b) => a.tt - b.tt);
/** Mã Zalo ghi trong nhãn: nhóm có chữ g đứng đầu, người thì chỉ có số */
const idConv = (acc, y) => { const m = /^([ug]?)(\d+)$/.exec(y); return m && `${acc}:${m[1] === 'g' ? 1 : 0}:${m[2]}`; };

export class Nhan {
  constructor({ kho, so, nick, bao = () => {}, log = () => {} }) { Object.assign(this, { kho, so, nick, bao, log }); this.luc = new Map(); this.day1 = new Map(); this.rong = new Map(); this.keu = new Set(); this.sua = 0; }
  tt(acc) { const t = this.kho.get(`nhan.${acc}`) || { ver: 0, ds: [] }, uid = this.kho.get(`${acc}.uid`) || ''; return t.uid && uid && t.uid !== uid ? { ver: 0, ds: t.ds.map(x => ({ ...x, zid: 0 })) } : t; }
  /** Các nick Zalo đang có nhãn này */
  accCo(the) { return this.kho.q("SELECT substr(k,6) a FROM kv WHERE k GLOB 'nhan.z[0-9]*'").all().map(x => x.a).filter(a => this.nick[a] && this.tt(a).ds.some(x => x.the === Number(the))).sort(); }
  la(acc) { return typeof this.nick[acc]?.layNhan === 'function'; }
  /** Đang ghi lên Zalo được không */
  noi(acc) { const n = this.nick[acc]; return !!(this.la(acc) && n.api && n.tt?.st === 'ok'); }
  hangCho(acc) { return this.kho.get(`nhan.cho.${acc}`) || []; }
  datCho(acc, l) { this.kho.set(`nhan.cho.${acc}`, l); }
  /** Mỗi nick một việc một lúc, để hai lần ghi không đè nhau */
  xep(acc, f) { const p = (this.day1.get(acc) || Promise.resolve()).then(f, f); this.day1.set(acc, p.catch(() => {})); return p; }

  /* ---- đọc từ Zalo ---- */
  async keo(acc, nghi = 20_000) {
    if (!this.noi(acc) || this.sua || Date.now() - (this.luc.get(acc) || 0) < nghi) return 0; this.luc.set(acc, Date.now());
    return this.xep(acc, async () => { if (this.sua) return 0; if (this.kho.get('gui', false) && this.hangCho(acc).length) await this.xa(acc).catch(e => this.log(`[nhãn] ${acc} ghi bù: ${e.message}`)); return this.nhap(acc, await this.nick[acc].layNhan()); });
  }
  async nhip(nghi = 280_000) { for (const a of Object.keys(this.nick)) if (this.la(a)) await this.keo(a, nghi).then(() => this.keu.delete(a), e => { if (!this.keu.has(a)) { this.keu.add(a); this.log(`[nhãn] ${a} chưa đọc được nhãn từ Zalo: ${e.message}`); } }); }
  /** Đưa danh sách nhãn của một nick vào kho. Trả số chỗ đã đổi. */
  nhap(acc, r) {
    const { kho } = this, cu = this.tt(acc), L = chuan(r?.labelData), q = (s, ...a) => kho.q(s).all(...a);
    if (!L.length && cu.ds.length) { const n = (this.rong.get(acc) || 0) + 1; this.rong.set(acc, n); if (n < 2) return 0; } else this.rong.delete(acc); // Zalo trả danh sách trống một lần thì chưa vội tin là đã xoá hết
    let doi = 0; kho.tx(() => {
      const M = kho.get('nhan.tt') || {}, M0 = S(M), tat = q('SELECT id,ten FROM the'), ds = [], bo = new Set(), khac = the => this.accCo(the).filter(a => a !== acc);
      for (const l of L) {
        const c = cu.ds.find(x => x.zid && x.zid === l.zid); let t = c && tat.find(x => x.id === c.the);
        // Tên đã khác: nhãn trong app đang thuộc về một nhãn Zalo khác (kho cũ từng gộp hai nhãn chỉ khác dấu) thì tách ra, không thì là vừa đổi tên
        if (t && !cung(t.ten, l.ten)) { const k = tat.find(x => cung(x.ten, l.ten)); if (k || khac(t.id).length || ds.some(x => x.the === t.id) || L.some(y => cung(y.ten, t.ten))) t = k; else { kho.q('UPDATE the SET ten=? WHERE id=?').run(l.ten, t.id); t.ten = l.ten; doi++; } } else if (t && t.ten !== l.ten && !khac(t.id).length) { kho.q('UPDATE the SET ten=? WHERE id=?').run(l.ten, t.id); t.ten = l.ten; doi++; }
        t ||= tat.find(x => cung(x.ten, l.ten)); if (!t) { t = { id: Number(kho.q('INSERT INTO the(ten,mau) VALUES(?,?)').run(l.ten, mauGan(l.hex)).lastInsertRowid), ten: l.ten }; tat.push(t); M[t.id] = { z: 1 }; doi++; }
        if (!khac(t.id).some(a => a < acc) && (M[t.id]?.hex !== l.hex || M[t.id]?.tt !== l.tt)) { M[t.id] = { ...M[t.id], hex: l.hex, tt: l.tt }; kho.q('UPDATE the SET mau=? WHERE id=?').run(mauGan(l.hex), t.id); doi++; }
        ds.push({ zid: l.zid, the: t.id, ten: l.ten, hex: l.hex, tt: l.tt });
      }
      for (const c of cu.ds) if (!ds.some(x => x.the === c.the)) bo.add(c.the);
      const muon = new Map(); L.forEach((l, i) => { for (const y of l.conv) { const id = idConv(acc, y); if (id) muon.set(id, ds[i].the); } });
      const cho = new Set(this.hangCho(acc).map(x => x.conv)), co = new Set();
      for (const x of q('SELECT the,conv FROM thec WHERE the IN (SELECT value FROM json_each(?)) AND conv>=? AND conv<?', S([...ds.map(x => x.the), ...bo]), `${acc}:`, `${acc};`)) { if (cho.has(x.conv) || muon.get(x.conv) === x.the) co.add(x.conv); else { kho.q('DELETE FROM thec WHERE the=? AND conv=?').run(x.the, x.conv); doi++; } }
      for (const [conv, the] of muon) if (!co.has(conv) && !cho.has(conv) && kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) { kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(the, conv); doi++; }
      for (const the of bo) if (M[the]?.z && !khac(the).length && !kho.q('SELECT 1 FROM thec WHERE the=?').get(the)) { kho.q('DELETE FROM the WHERE id=?').run(the); delete M[the]; doi++; }
      // Thứ tự bên Zalo vừa khác đi mà không phải do app ghi, cũng không phải Zalo trả lại thứ tự trước lúc app ghi: chủ vừa xếp lại trên điện thoại, nên theo bên đó
      if (!this.sua && kho.get('nhan.thutu')) { const chung = (x, y) => S(x.filter(i => y.includes(i))), n1 = ds.map(x => x.the), n0 = cu.ds.map(x => x.the), n00 = kho.get('nhan.thutu0')?.[acc] || []; if (chung(n1, n0) !== chung(n0, n1) && chung(n1, n00) !== chung(n00, n1)) { kho.set('nhan.thutu', null); doi++; } }
      if (S(M) !== M0) kho.set('nhan.tt', M); const moi = { uid: kho.get(`${acc}.uid`) || '', ver: r?.version || 0, ds }; if (S(moi) !== S(kho.get(`nhan.${acc}`))) kho.set(`nhan.${acc}`, moi);
    });
    if (doi) this.bao('nap', { nhan: 1 }); return doi;
  }

  /* ---- ghi lên Zalo ---- */
  /** sua(l) đổi thẳng trên danh sách, trả số cuộc trò chuyện được phép mất nhãn. Gọi bên trong xep(). */
  async day(acc, sua) {
    const n = this.nick[acc], k0 = `nhan.goc.${acc}`, ngay = new Date(Date.now() + 252e5).toISOString().slice(0, 10), dem = l => l.reduce((a, x) => a + x.conversations.length, 0);
    for (let lan = 0; ; lan++) {
      const r = await n.layNhan(), goc = Array.isArray(r?.labelData) ? r.labelData : []; if (!goc.length && this.tt(acc).ds.length) throw new Error('Zalo trả về danh sách nhãn trống, để lúc khác ghi');
      const l = structuredClone(goc).map(x => ({ ...x, conversations: (x.conversations || []).map(String) })), n0 = dem(l), cu = S(l), mat = sua(l) || 0; if (S(l) === cu) return r;
      if (dem(l) < n0 - mat) throw new Error('Danh sách nhãn sắp ghi bị hụt, dừng lại'); if (this.kho.get(k0)?.ngay !== ngay) this.kho.set(k0, { ngay, ver: r.version, l: goc });
      try { const k = await n.datNhan(l, r.version); return { labelData: Array.isArray(k?.labelData) && k.labelData.length ? k.labelData : l, version: k?.version || r.version }; }
      catch (e) { if (Number(e.code) === 230 && lan < 1) continue; throw e; } // 230: vừa có máy khác đổi nhãn, đọc lại rồi ghi trên bản mới
    }
  }
  /** Mã Zalo của một nhãn. Kho cũ có khi còn hai mã chung một nhãn (hai tên chỉ khác dấu) cho tới lần đọc kế, nên lấy mã đúng tên trước. */
  zid(acc, t) { const l = this.tt(acc).ds.filter(x => x.the === t.id); return (l.find(x => cung(x.ten, t.ten)) || l[0])?.zid; }
  /** Đặt nhãn cho một cuộc trong danh sách của Zalo. the = 0: bỏ nhãn */
  datMot(acc, l, { conv, the }) {
    const c = this.kho.conv(conv); if (!c) return; const ma = c.type ? `g${c.zid}` : String(c.zid), kia = c.type ? '' : `u${c.zid}`; let x = null;
    if (the) {
      const t = this.kho.q('SELECT id,ten,mau FROM the WHERE id=?').get(the); if (!t) return; const zid = this.zid(acc, t); x = l.find(y => zid && Number(y.id) === zid && cung(tenNhan(y), t.ten)) || l.find(y => cung(tenNhan(y), t.ten));
      if (!x) { if (l.length >= NHIEU_NHAT) throw LOI(409, `Zalo chỉ cho tối đa ${NHIEU_NHAT} nhãn, phải xoá bớt một nhãn mới thêm được “${t.ten}”.`); x = { id: l.reduce((a, y) => Math.max(a, Number(y.id) || 0), 0) + 1, text: t.ten.slice(0, DAI_NHAT), textKey: '', conversations: [], color: this.hex(t), offset: l.length, emoji: '', createTime: Date.now() }; l.push(x); }
    }
    for (const y of l) if (y !== x) y.conversations = y.conversations.filter(z => z !== ma && z !== kia); if (x && !x.conversations.includes(ma)) x.conversations = [...x.conversations.filter(z => z !== kia), ma];
  }
  /** Ghi các lần gắn đang chờ. Gọi bên trong xep(). */
  async xa(acc) {
    const L = this.hangCho(acc); if (!L.length) return true; const bo = f => this.datCho(acc, this.hangCho(acc).filter(x => !L.some(y => y.conv === x.conv && y.luc === x.luc) || f(x)));
    try { const r = await this.day(acc, l => { for (const v of L) this.datMot(acc, l, v); return L.length; }); bo(() => false); this.nhap(acc, r); return true; }
    catch (e) { if (e.st) bo(() => false); else { const M = this.hangCho(acc).map(x => (L.some(y => y.conv === x.conv && y.luc === x.luc) ? { ...x, lan: (x.lan || 0) + 1 } : x)); this.datCho(acc, M.filter(x => (x.lan || 0) < 20)); } throw e; }
  }

  /* ---- việc của người dùng ---- */
  hex(t) { return this.kho.get('nhan.tt')?.[t.id]?.hex || MAU_CU[t.mau] || MAU_CU[5]; }
  /** Mọi nhãn. acc: chỉ đếm các cuộc của tài khoản này. */
  ds(acc = '') { const M = this.kho.get('nhan.tt') || {}, T = this.kho.get('nhan.thutu') || [], vt = t => { const i = T.indexOf(t.id); return i < 0 ? T.length : i; }, A = Object.keys(this.nick).filter(a => this.la(a)).map(a => [a, new Set(this.tt(a).ds.map(x => x.the))]); return this.so.the(acc).map(t => ({ ...t, hex: M[t.id]?.hex || MAU_CU[t.mau], tt: M[t.id]?.tt ?? 99, acc: A.filter(([, s]) => s.has(t.id)).map(([a]) => a) })).sort((a, b) => a.tt - b.tt || a.id - b.id).sort((a, b) => vt(a) - vt(b)); }
  /** Gắn hay bỏ. Trả { ds: nhãn của cuộc đó, zalo: Zalo đã nhận, cho: đang đợi ghi bù } */
  async gan(id, the, on) {
    const { kho } = this, c = kho.conv(id); the = Number(the); if (!c || !kho.q('SELECT 1 FROM the WHERE id=?').get(the)) throw LOI(404, 'Không có nhãn này'); if (!(this.la(c.acc) && c.type < 2)) { const r = this.so.ganThe(id, the, on); this.bao('nap', { nhan: 1 }); return r; }
    const cu = this.so.theCua(id), dat = l => kho.tx(() => { kho.q('DELETE FROM thec WHERE conv=?').run(id); for (const t of l) kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(t, id); }), moi = on ? [the] : cu.filter(x => x !== the);
    dat(moi); this.datCho(c.acc, [...this.hangCho(c.acc).filter(x => x.conv !== id), { conv: id, the: moi[0] || 0, luc: Date.now() }]); this.bao('nap', { nhan: 1 }); let zalo = false;
    if (this.noi(c.acc) && kho.get('gui', false)) try { zalo = await this.xep(c.acc, () => this.xa(c.acc)); } catch (e) { this.log(`[nhãn] ${c.acc}: ${e.message}`); if (e.st) { dat(cu); this.bao('nap', { nhan: 1 }); throw e; } }
    return { ds: this.so.theCua(id), zalo, cho: !zalo };
  }
  /** Gắn hay bỏ một nhãn cho nhiều cuộc một lượt. Mỗi nick Zalo chỉ ghi lên Zalo một lần. Trả { n: số cuộc đã đổi, cho: đang đợi ghi bù } */
  async ganNhieu(ids, the, on) {
    const { kho } = this; the = Number(the); if (!kho.q('SELECT 1 FROM the WHERE id=?').get(the)) throw LOI(404, 'Không có nhãn này'); const L = [...new Set(ids)].map(id => kho.conv(id)).filter(Boolean), A = new Map(); let n = 0, cho = false;
    kho.tx(() => { for (const c of L) {
      const cu = this.so.theCua(c.id); if (cu.includes(the) === !!on) continue; n++; if (!(this.la(c.acc) && c.type < 2)) { this.so.ganThe(c.id, the, on); continue; } // mỗi cuộc Zalo chỉ mang một nhãn: gắn nhãn mới là bỏ nhãn cũ
      const moi = on ? [the] : cu.filter(x => x !== the); kho.q('DELETE FROM thec WHERE conv=?').run(c.id); for (const t of moi) kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(t, c.id); if (!A.has(c.acc)) A.set(c.acc, []); A.get(c.acc).push([c.id, cu, moi[0] || 0]);
    } for (const [a, l] of A) { const s = new Set(l.map(x => x[0])); this.datCho(a, [...this.hangCho(a).filter(x => !s.has(x.conv)), ...l.map(([conv, , t]) => ({ conv, the: t, luc: Date.now() }))]); } });
    if (n) this.bao('nap', { nhan: 1 });
    for (const [a, l] of A) { if (!this.noi(a) || !kho.get('gui', false)) { cho = true; continue; } try { await this.xep(a, () => this.xa(a)); } catch (e) { this.log(`[nhãn] ${a}: ${e.message}`); if (!e.st) { cho = true; continue; } kho.tx(() => { for (const [id, cu] of l) { kho.q('DELETE FROM thec WHERE conv=?').run(id); for (const t of cu) kho.q('INSERT OR IGNORE INTO thec(the,conv) VALUES(?,?)').run(t, id); } }); this.bao('nap', { nhan: 1 }); throw e; } }
    return { n, cho };
  }
  /** Đổi thứ tự các nhãn. App nhớ thứ tự riêng (kv nhan.thutu) nên đổi được cả nhãn chỉ có trong app; nhãn có trên Zalo thì ghi thêm số thứ tự lên đó. */
  async thuTu(ids) {
    const { kho } = this, co = this.ds().map(t => t.id), L = [...new Set((ids || []).map(Number))].filter(i => co.includes(i)); L.push(...co.filter(i => !L.includes(i))); if (S(L) === S(co)) return { ds: this.ds() }; kho.set('nhan.thutu', L); kho.set('nhan.thutu0', Object.fromEntries(Object.keys(this.nick).filter(a => this.la(a)).map(a => [a, this.tt(a).ds.map(x => x.the)]))); this.bao('nap', { nhan: 1 });
    if (kho.get('gui', false)) for (const a of Object.keys(this.nick)) {
      if (!this.la(a) || !this.noi(a) || !this.tt(a).ds.length) continue; this.sua++;
      try { await this.xep(a, async () => { const M = new Map(this.tt(a).ds.map(x => [x.zid, L.indexOf(x.the)])), r = await this.day(a, l => { const X = [...l].sort((p, q) => (M.get(Number(p.id)) ?? 999) - (M.get(Number(q.id)) ?? 999)); X.forEach((x, i) => { x.offset = i; }); return 0; }); this.nhap(a, r); }); } catch (e) { this.log(`[nhãn] ${a} ghi thứ tự: ${e.message}`); /* app vẫn giữ thứ tự mới */ } finally { this.sua--; }
    }
    return { ds: this.ds() };
  }
  /** Các nick phải ghi được thì mới đổi, kẻo app một đằng Zalo một nẻo */
  ghiDuoc(A) { if (!A.length) return; if (!this.kho.get('gui', false)) throw LOI(403, 'Nhãn này đang có trên Zalo. Bật Gửi tin từ app trong Cài đặt rồi mới đổi được.'); const x = A.find(a => !this.noi(a)); if (x) throw LOI(409, `Nhãn này đang có trên Zalo, mà ${this.kho.accs().find(a => a.id === x)?.name || 'nick Zalo đó'} đang mất kết nối. Đợi nối lại rồi đổi.`); }
  async luu(b) {
    const ten = String(b.ten || '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, DAI_NHAT), hex = hexDung(b.hex) || MAU_CU[Number(b.mau)] || MAU_ZALO[6], id = Number(b.id) || 0; if (!ten) throw LOI(400, 'Chưa đặt tên nhãn');
    const trung = this.so.the().find(t => t.id !== id && cung(t.ten, ten)); if (trung) throw LOI(409, `Đã có nhãn ${trung.ten}`); const cu = id && this.kho.q('SELECT id,ten,mau FROM the WHERE id=?').get(id); if (id && !cu) throw LOI(404, 'Không có nhãn này');
    const dat = (t, m, h) => { this.so.luuThe({ id: id || undefined, ten: t, mau: m }); const i = id || this.kho.q('SELECT id FROM the WHERE ten=?').get(t).id, M = this.kho.get('nhan.tt') || {}; M[i] = { ...M[i], hex: h }; this.kho.set('nhan.tt', M); return i; };
    if (!id) { const i = dat(ten, mauGan(hex), hex); this.bao('nap', { nhan: 1 }); return { id: i, ds: this.ds() }; }
    const A = this.accCo(id), hex0 = this.hex(cu); this.ghiDuoc(A); this.sua++;
    try { dat(ten, mauGan(hex), hex); for (const a of A) await this.xep(a, async () => { const z = this.zid(a, cu); this.nhap(a, await this.day(a, l => { const x = l.find(y => Number(y.id) === z); if (x) { x.text = ten; x.textKey = ''; x.color = hex; } return 0; })); }); }
    catch (e) { dat(cu.ten, cu.mau, hex0); throw e; } finally { this.sua--; this.bao('nap', { nhan: 1 }); }
    return { id, ds: this.ds() };
  }
  async xoa(id) {
    id = Number(id); const cu = this.kho.q('SELECT id,ten FROM the WHERE id=?').get(id) || { id }, A = this.accCo(id); this.ghiDuoc(A); this.sua++;
    try { for (const a of A) await this.xep(a, async () => { if (this.tt(a).ds.filter(x => x.the === id).length > 1) this.nhap(a, await this.nick[a].layNhan()); /* còn gộp thì tách trước, kẻo xoá lây */ const z = this.zid(a, cu); const r = await this.day(a, l => { const i = l.findIndex(y => Number(y.id) === z); return i < 0 ? 0 : l.splice(i, 1)[0].conversations.length; }); this.rong.set(a, 9); this.nhap(a, r); }); } finally { this.sua--; }
    this.so.xoaThe(id); const M = this.kho.get('nhan.tt') || {}; if (M[id]) { delete M[id]; this.kho.set('nhan.tt', M); } this.bao('nap', { nhan: 1 }); return { ds: this.ds() };
  }
}
