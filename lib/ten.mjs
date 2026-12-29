// Tên người trong app. Một người chỉ mang một tên ở mọi chỗ: tên chủ đặt trên Zalo (tên gợi nhớ), chưa đặt thì tên người đó tự đặt.
// Nhận ra một người bằng mã tài khoản, không bao giờ gộp hai mã lại vì tên giống nhau.
// Tên chủ đặt là chuyện riêng của chủ: chữ nào gửi ra ngoài thì phải mang tên gốc, xem gocCua và raNgoai.
import { words } from './norm.mjs';
import { viTri } from '../public/tach.js';

const GON = s => String(s ?? '').trim(), CHU = /[\p{L}\p{N}\p{M}]/u, ZALO = /^[zw]\d+$/ /* Zalo và WeChat: chủ đặt tên riêng cho từng người được */, NHOM = /^[zw]\d+:1:/, NGHI = ms => new Promise(r => setTimeout(r, ms));
export const taiKhoan = conv => conv.slice(0, conv.indexOf(':'));
/** Mã người gửi dùng cho các bộ lọc: mã tài khoản, "=tên" khi tin chỉ còn tên, rỗng khi không rõ ai. Thư thì theo tên, vì một địa chỉ tự động gửi thay cho nhiều người. Viết hai lần cho hai nơi: câu SQL trên bảng msg, và một dòng tin. */
export const KHOA = "CASE WHEN who='' THEN '' WHEN uid<>'' AND instr(uid,'@')=0 THEN uid ELSE '='||who END";
export const khoaNg = m => (!m.who ? '' : m.uid && !String(m.uid).includes('@') ? String(m.uid) : `=${m.who}`);
/** Điều kiện lọc theo mã người gửi trên bảng msg: ~ là mình, ? là chưa rõ ai */
export const dkNguoi = (k, b = '') => (k === '~' ? [`${b}self=1`, []] : k === '?' ? [`${b}self=0 AND ${b}who='' AND ${b}kind NOT IN ('other','note')`, []] : k[0] === '=' ? [`${b}self=0 AND (${b}uid='' OR instr(${b}uid,'@')>0) AND ${b}who=?`, [k.slice(1)]] : [`${b}self=0 AND ${b}uid=? AND ${b}uid<>'' AND ${b}who<>''`, [k]]);

export class Ten {
  constructor(kho) { this.kho = kho; this.nho = new Map(); this.nhom = new Map(); this.doiLan = 0; this.chac = new Map(); }

  /* ---------- tên gốc ---------- */
  /** { mã người: { z: tên Zalo khi khác tên đang hiện, d: 1 nếu tên đang hiện là do chủ đặt, c: [tên Zalo cũ], r: [tên chủ từng đặt rồi bỏ] } }. Có d mà không có z: chưa biết tên thật. Chỉ giữ những người có điều cần nhớ, nên bảng nhỏ. */
  goc(acc) { const n = this.nho.get(acc); if (this.loat?.has(acc)) return n.b; const v = this.kho.q('SELECT v FROM kv WHERE k=?').get(`${acc}.goc`)?.v || '{}'; this.loat?.add(acc); if (n?.v === v) return n.b; const b = JSON.parse(v); this.nho.set(acc, { v, b }); return b; }
  luu(acc) { const n = this.nho.get(acc), v = n && JSON.stringify(n.b); if (!n || v === n.v) return; this.kho.set(`${acc}.goc`, n.b); n.v = v; this.doiLan++; }
  /** Làm một loạt nhiều người liền một mạch: bảng tên gốc chỉ đọc từ kho một lần. f phải chạy xong ngay, không đợi gì. */
  gop(f) { if (this.loat) return f(); this.loat = new Set(); try { return f(); } finally { this.loat = null; } }
  /** Tên người khác vẫn thấy: tên người đó tự đặt */
  gocCua(acc, uid) { return this.goc(acc)[uid]?.z || this.kho.tenOf(acc, uid); }
  /** Danh sách tên gợi nhớ đọc riêng từ Zalo (kv <nick>.goinho): { mã người: tên }. Chưa đọc được lần nào, hoặc là của nick khác từng nối ở đây, thì trả null. */
  goiNho(acc) { const k = `${acc}.goinho`, v = this.kho.q('SELECT v FROM kv WHERE k=?').get(k)?.v; if (!v) return null; let n = this.nho.get(k); if (n?.v !== v) this.nho.set(k, n = { v, b: JSON.parse(v) }); const u = this.kho.get(`${acc}.uid`); return n.b?.ds && (!n.b.uid || !u || n.b.uid === String(u)) ? n.b.ds : null; }
  /** Zalo vừa cho biết tên người đó tự đặt */
  biet(acc, uid, z) { z = GON(z); if (z) this.chac.set(`${acc}:${uid}`, z); }
  /** Chưa chắc tên thật: app chỉ biết tên chủ đặt, hoặc người này có tên gợi nhớ mà không rõ tên đang giữ từ đâu ra, hoặc danh bạ Zalo chỉ đưa một tên (kv <nick>.motten) mà app chưa có danh sách tên gợi nhớ để đối chiếu. Người không có tên gợi nhớ thì không tính. */
  ngo(acc, uid) { uid = String(uid ?? ''); if (this.chac.has(`${acc}:${uid}`)) return false; const o = this.goc(acc)[uid] || {}, gn = this.goiNho(acc); if (o.z) return o.z === gn?.[uid]; return !!(o.d || gn?.[uid]) || (!Object.keys(gn || {}).length && this.motTen(acc, uid)); }
  /** Danh bạ Zalo chỉ đưa một tên cho người này, và Zalo chưa xác nhận đó là tên thật */
  motTen(acc, uid) { return !this.chac.has(`${acc}:${uid}`) && (this.kho.get(`${acc}.motten`) || []).includes(String(uid)); }
  /** Tên thật, để đưa ra ngoài. Chưa chắc thì trả rỗng. */
  tenThat(acc, uid) { uid = String(uid ?? ''); return this.ngo(acc, uid) ? '' : this.goc(acc)[uid]?.z || this.chac.get(`${acc}:${uid}`) || this.kho.tenOf(acc, uid) || ''; }
  /** Cách gọi tên trong câu thông báo của Zalo: chính chủ là "Bạn", người khác theo tên chủ đặt. minh: tin này do chính chủ gây ra. */
  ngu(acc, uid = '', minh = false, dName = '') { const { kho } = this; return { minh, ai: minh ? '' : kho.tenOf(acc, uid) || dName, get tenMinh() { return kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who || ''; }, ten: (u, d) => (u && u === String(kho.get(`${acc}.uid`) || '') ? 'Bạn' : (u && kho.tenOf(acc, u)) || d) }; }
  daDat(acc, uid) { return !!this.goc(acc)[uid]?.d; }
  /** Mọi tên từng biết của một người, tên đang hiện đứng đầu */
  moiTen(acc, uid) { const o = this.goc(acc)[uid] || {}; return [...new Set([this.kho.tenOf(acc, uid), o.z, ...(o.c || [])].filter(Boolean))]; }
  nhoCu(acc, uid, ten) { const b = this.goc(acc), o = b[uid] ??= {}; if (ten && ten !== o.z && !o.c?.includes(ten)) o.c = [ten, ...(o.c || [])].slice(0, 6); if (!Object.keys(o).length) delete b[uid]; }

  /** Đổi tên đang hiện của một người. Tin cũ, dòng cuối ở danh sách và tên cuộc trò chuyện riêng đổi theo. */
  doi(acc, uid, ten, nhoCu = true) {
    const { kho } = this; uid = String(uid ?? ''); ten = GON(ten); if (!uid || !ten) return false; const cu = kho.tenOf(acc, uid); if (cu === ten) return false;
    kho.q('INSERT INTO ten(acc,uid,name) VALUES(?,?,?) ON CONFLICT(acc,uid) DO UPDATE SET name=excluded.name').run(acc, uid, ten); this.doiLan++;
    if (cu && ZALO.test(acc)) {
      if (nhoCu && !this.daDat(acc, uid) && !kho.tenXau(acc, uid, cu)) { this.nhoCu(acc, uid, cu); this.luu(acc); }
      if (kho.q('SELECT name FROM conv WHERE id=?').get(`${acc}:0:${uid}`)?.name === cu) kho.setConv({ acc, zid: uid, type: 0, name: ten });
    }
    if (cu || kho.q("SELECT 1 FROM msg WHERE uid=? AND uid<>'' AND self=0 AND who<>'' LIMIT 1").get(uid)) this.hen(acc, uid); return true;
  }
  /** Zalo cho biết cả hai tên: ten là tên chủ đặt (chưa đặt thì giống tên kia), zalo là tên người đó tự đặt. cat: ghi xuống liền, nạp cả danh bạ thì gọi luu một lần ở cuối. */
  dat(acc, uid, ten, zalo, cat = true) {
    uid = String(uid ?? ''); zalo = GON(zalo); ten = GON(ten) || zalo; if (!uid || !ten) return false; const b = this.goc(acc), o = b[uid] ??= {}, truoc = o.d ? o.z : this.kho.tenOf(acc, uid);
    if (zalo) { if (zalo !== ten) { o.z = zalo; o.d = 1; } else { const bo = o.d && this.kho.tenOf(acc, uid); if (bo && bo !== zalo) o.r = [bo, ...(o.r || []).filter(x => x !== bo)].slice(0, 6); delete o.z; delete o.d; } if (truoc && truoc !== zalo && truoc !== ten && !this.kho.tenXau(acc, uid, truoc)) this.nhoCu(acc, uid, truoc); }
    if (o.c) { o.c = o.c.filter(x => x !== ten && x !== o.z); if (!o.c.length) delete o.c; } if (!Object.keys(o).length) delete b[uid];
    const d = this.doi(acc, uid, ten, false); if (cat) this.luu(acc); return d;
  }
  /** Chủ đặt tên cho một người mà app chưa biết tên thật của họ */
  chuDat(acc, uid, ten, cat = true) {
    uid = String(uid ?? ''); ten = GON(ten); if (!uid || !ten) return false; const o = this.goc(acc)[uid] ??= {}, truoc = o.z || (o.d ? '' : this.kho.tenOf(acc, uid)); o.d = 1; delete o.z;
    if (truoc && truoc !== ten && !this.kho.tenXau(acc, uid, truoc)) this.nhoCu(acc, uid, truoc); if (o.c) { o.c = o.c.filter(x => x !== ten); if (!o.c.length) delete o.c; } const d = this.doi(acc, uid, ten, false); if (cat) this.luu(acc); return d;
  }
  /** Tin vừa tới mang tên người gửi tự đặt. Trả true khi tên đó khác tên đang hiện mà app chưa rõ vì sao (họ mới đổi tên, hay chủ đã đặt tên cho họ), lúc đó nên hỏi lại Zalo. */
  zalo(acc, uid, ten) {
    const { kho } = this; uid = String(uid ?? ''); ten = GON(ten); if (!uid || kho.tenXau(acc, uid, ten)) return false; this.biet(acc, uid, ten); const co = kho.tenOf(acc, uid);
    if (!co || kho.tenXau(acc, uid, co)) { this.doi(acc, uid, ten); return false; } const b = this.goc(acc); if (co === ten || b[uid]?.z === ten) return co !== ten && !b[uid].d;
    const o = b[uid] ??= {}; if (o.z) this.nhoCu(acc, uid, o.z); o.z = ten; if (o.c) o.c = o.c.filter(x => x !== ten); this.luu(acc); return !o.d;
  }

  /* ---------- sửa tin đã có theo tên mới ---------- */
  hen(acc, uid) { this.cho ??= new Set(this.kho.get('ten.cho', [])); const k = `${acc}:${uid}`; if (!this.cho.has(k)) { this.cho.add(k); this.kho.set('ten.cho', [...this.cho]); } this.h ??= setTimeout(() => { this.h = null; this.chay().catch(() => { /* kho đang đóng */ }); }, this.nghiHen ?? 50); this.h.unref?.(); }
  /** Lần lượt sửa từng người đang chờ. Tắt app giữa chừng thì lần sau làm tiếp. */
  async chay() {
    this.cho ??= new Set(this.kho.get('ten.cho', [])); if (this.dang || !this.cho.size) return 0; this.dang = true; let n = 0, dem = 0;
    try { for (let k; this.kho.db.isOpen && (k = this.cho.values().next().value);) { this.cho.delete(k); const i = k.indexOf(':'); n += await this.suaMot(k.slice(0, i), k.slice(i + 1)); if (this.kho.db.isOpen && (!this.cho.size || !(++dem % 20))) this.kho.set('ten.cho', [...this.cho]); } } finally { this.dang = false; }
    if (n && this.kho.db.isOpen) this.kho.emit('nap'); return n;
  }
  async suaMot(acc, uid) {
    const { kho } = this, ten = kho.tenOf(acc, uid), conv = new Set(); let c = `${acc}:`, ts = 0, r = 0, n = 0; if (!ten) return 0;
    for (;;) {
      const l = kho.q("SELECT r,conv,ts,who,self FROM msg WHERE uid=? AND uid<>'' AND (conv,ts,r)>(?,?,?) AND conv<? ORDER BY conv,ts,r LIMIT 2000").all(uid, c, ts, r, `${acc};`), d = l.filter(m => !m.self && m.who !== ten);
      n += await this.ghi(d.map(m => ({ r: m.r, acc, u: uid }))); if (!kho.db.isOpen) return n; for (const m of d) conv.add(m.conv); if (l.length < 2000) break; ({ conv: c, ts, r } = l.at(-1)); await NGHI(5);
    }
    if (conv.size) kho.tx(() => { for (const id of conv) this.dongCuoi(id); }); return n;
  }
  /** d = [{ r, acc, u, ma }]: tin r mang đúng tên đang hiện của người u lúc ghi. ma: tin chưa có mã người thì điền luôn. Từng khúc nhỏ để app còn trả lời việc khác. */
  async ghi(d, lo = 150) { const { kho } = this; for (let i = 0; i < d.length; i += lo) { if (!kho.db.isOpen) return i; kho.tx(() => { for (const x of d.slice(i, i + lo)) { const ten = kho.tenOf(x.acc, x.u); if (x.ma) kho.q("UPDATE msg SET uid=? WHERE r=? AND uid=''").run(x.u, x.r); if (ten) kho.setWho(x.r, ten); } }); await NGHI(20); } return d.length; }
  dongCuoi(id) { const l = this.kho.q("SELECT who,self FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC,r DESC LIMIT 1").get(id); if (l && !l.self) this.kho.q('UPDATE conv SET last_who=?1 WHERE id=?2 AND last_who<>?1').run(l.who, id); }

  /** Một lần cho kho đã có từ trước: tin nào cũng mang đúng tên đang hiện của người gửi. Tin cũ lấy từ Telegram chỉ có tên thì điền mã người, chỉ khi trong đúng nhóm đó có một mã duy nhất từng mang tên này. */
  async vaMot() {
    const { kho } = this; if (kho.get('ten.va')) return null; const T = new Map(kho.q('SELECT acc,uid,name FROM ten').all().map(x => [`${x.acc}:${x.uid}`, x.name])), AI = new Map(), LE = [], D = [], MOI = new Map(), conv = new Set(); let r = 0;
    for (;;) {
      if (!kho.db.isOpen) return null; const l = kho.q('SELECT r,uid,conv,ts,who,self FROM msg WHERE r>? ORDER BY r LIMIT 3000').all(r); if (!l.length) break; r = l.at(-1).r;
      for (const m of l) {
        if (m.self) continue; const acc = taiKhoan(m.conv), z = ZALO.test(acc), rieng = m.conv[acc.length + 1] === '0'; if (!m.uid) { if (z && (rieng || m.who)) LE.push(m); continue; }
        if (z && m.who && !rieng) { const k = `${m.conv}|${m.who}`; if (!AI.has(k)) AI.set(k, m.uid); else if (AI.get(k) !== m.uid) AI.set(k, ''); }
        const ten = T.get(`${acc}:${m.uid}`); if (ten === m.who) continue; if (ten) { D.push({ r: m.r, acc, u: m.uid }); conv.add(m.conv); if (z && m.who) this.nhoCu(acc, m.uid, m.who); } else if (z && m.who && !kho.tenXau(acc, m.uid, m.who)) { const k = `${acc}:${m.uid}`; if (!(MOI.get(k)?.ts > m.ts)) MOI.set(k, { acc, uid: m.uid, ten: m.who, ts: m.ts }); }
      } await NGHI(8);
    }
    for (const acc of new Set([...T.keys()].map(taiKhoan))) if (ZALO.test(acc)) this.luu(acc); // ai chưa có tên trong danh bạ thì lấy tên ở tin mới nhất của họ
    for (const x of MOI.values()) this.doi(x.acc, x.uid, x.ten); let ma = 0;
    for (const [i, m] of LE.entries()) {
      const acc = taiKhoan(m.conv), rieng = m.conv[acc.length + 1] === '0', zid = m.conv.slice(acc.length + 3), uid = rieng ? (/^\d{5,}$/.test(zid) ? zid : '') : AI.has(`${m.conv}|${m.who}`) ? AI.get(`${m.conv}|${m.who}`) : this.theoTen(m.conv, m.who); if (!uid || uid === String(kho.get(`${acc}.uid`) || '')) continue;
      D.push({ r: m.r, acc, u: uid, ma: 1 }); conv.add(m.conv); ma++; if (i % 200 === 199) await NGHI(5);
    }
    const n = await this.ghi(D); if (!kho.db.isOpen) return null; const C = [...conv]; for (let i = 0; i < C.length; i += 100) { kho.tx(() => { for (const id of C.slice(i, i + 100)) this.dongCuoi(id); }); await NGHI(5); if (!kho.db.isOpen) return null; }
    kho.set('ten.va', { luc: Date.now(), n, ma }); kho.emit('nap'); return { n, ma };
  }

  /* ---------- tên được nhắc trong tin nhóm Zalo ---------- */
  /** [tên, mã] của mọi thành viên, kể cả tên gốc và tên cũ, tên dài đứng trước. Hai người trùng tên thì mã để rỗng. l: tin đang hiện, để bù người đã rời nhóm. */
  bangNhom(conv, l = []) {
    const { kho } = this, acc = taiKhoan(conv); let g = this.nhom.get(conv); if (!g || g.v !== this.doiLan || g.luc < Date.now() - 6e4) {
      const U = kho.q('SELECT uid FROM tv WHERE conv=?').all(conv).map(x => x.uid), M = new Map(); for (const u of U) this.themTen(M, acc, u); if (this.nhom.size > 30) this.nhom.clear(); this.nhom.set(conv, g = { v: this.doiLan, luc: Date.now(), M, U: new Set(U), L: null });
    }
    for (const m of l) if (!m.self && m.uid && !g.U.has(m.uid)) { g.U.add(m.uid); this.themTen(g.M, acc, m.uid, m.who); g.L = null; }
    g.L ??= [...g.M].filter(([t]) => t.length > 1).map(([t, [u]]) => [t, u]).sort((a, b) => b[0].length - a[0].length); return g;
  }
  /** Tên đang mang (tên hiện, tên gốc) hơn tên cũ: A bỏ tên "Minh" rồi B lấy tên đó thì "Minh" là B */
  themTen(M, acc, u, who = '') { const o = this.goc(acc)[u] || {}, nay = [this.kho.tenOf(acc, u), o.z]; for (const t of new Set([...nay, ...(o.c || []), who].filter(Boolean))) { const bac = nay.includes(t) ? 0 : 1, co = M.get(t); if (!co || co[1] > bac) M.set(t, [u, bac]); else if (co[1] === bac && co[0] !== u) M.set(t, ['', bac]); } }
  /** Trong nhóm này ai mang tên này (tên đang hiện, tên gốc hay tên cũ). Không đúng một người thì trả rỗng. */
  theoTen(conv, ten) { return NHOM.test(conv) ? this.bangNhom(conv).M.get(GON(ten))?.[0] || '' : ''; }
  /** Mọi người trong nhóm từng mang tên này, để hỏi lại khi có hơn một người */
  ungVien(conv, ten) { ten = GON(ten); const acc = taiKhoan(conv); return NHOM.test(conv) ? [...this.bangNhom(conv).U].filter(u => this.moiTen(acc, u).includes(ten)).slice(0, 8) : []; }
  /** Điền vào x.tag của từng tin: [chỗ, độ dài, mã người, tên đang hiện nếu khác chữ trong tin]. Bot của Zalo 1 không cất mã người được nhắc nên phải dò theo tên thành viên. Zalo đổi tên trong tin lúc gửi thì độ dài cũ sai, ở đây đo lại. */
  nhac(conv, l) {
    if (!NHOM.test(conv) || !l.some(m => m.text?.includes('@'))) return l; const acc = taiKhoan(conv), { kho } = this, g = this.bangNhom(conv, l), minh = String(kho.get(`${acc}.uid`) || ''), tenMinh = kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who || '', het = (t, i) => !CHU.test(String.fromCodePoint(t.codePointAt(i) || 32));
    const o = (t, p, ds) => ds.find(([ten]) => t.startsWith(ten, p + 1) && het(t, p + 1 + ten.length)), DS = [['All', '-1'], ...(acc[0] === 'w' ? [['all', '-1'], ['所有人', '-1']] : []), ...(tenMinh ? [[tenMinh, minh]] : []), ...g.L];
    for (const m of l) {
      const t = m.text || '', V = []; if (!t.includes('@') || m.kind === 'undo') continue; const co = Array.isArray(m.x.tag) ? m.x.tag : null;
      for (const [p, n, u] of co || [...t.matchAll(/(?<![\p{L}\p{N}_.])@/gu)].map(x => [x.index, 0, ''])) {
        if (t[p] !== '@') continue; const x = (u && o(t, p, this.moiTen(acc, u).map(ten => [ten, u]).sort((a, b) => b[0].length - a[0].length))) || o(t, p, DS); let dai = x ? x[0].length + 1 : n, ma = u || x?.[1] || ''; if (!x && !co) continue; if (!x) while (dai < t.length - p && !het(t, p + dai)) dai++;
        if (x && u && x[1] && x[1] !== u) dai = n; if (ma === '-1') ma = ''; const hien = ma && ma !== minh ? kho.tenOf(acc, ma) : ''; if (!V.some(([a, b]) => p < a + b && a < p + dai)) V.push(hien && `@${hien}` !== t.slice(p, p + dai) ? [p, dai, ma, hien] : ma ? [p, dai, ma] : [p, dai]);
      }
      if (V.length) m.x.tag = V; else if (co) delete m.x.tag;
    } return l;
  }
  /** Tên do nơi khác ghi lại mà không kèm mã (việc của bot, khung trích dẫn): trong cuộc này đúng một người từng mang tên đó thì trả tên đang hiện của người đó, không chắc thì giữ nguyên */
  hien(conv, ten) {
    const acc = conv ? taiKhoan(conv) : ''; if (!ten || !ZALO.test(acc)) return ten; const { kho } = this, uid = conv[acc.length + 1] === '0' ? conv.slice(acc.length + 3) : ''; if (uid) return this.moiTen(acc, uid).includes(ten) ? kho.tenOf(acc, uid) || ten : ten;
    if (this.muc?.v !== this.doiLan) this.muc = { v: this.doiLan, A: new Map() }; let M = this.muc.A.get(acc); if (!M) { M = new Map(); const b = this.goc(acc); for (const u in b) for (const t of [b[u].z, ...(b[u].c || [])]) if (t) M.set(t, [...(M.get(t) || []), u]); this.muc.A.set(acc, M); }
    const S = M.get(ten)?.filter(u => kho.q('SELECT 1 FROM tv WHERE conv=? AND uid=?').get(conv, u)) || []; return S.length === 1 && !kho.q('SELECT 1 FROM tv CROSS JOIN ten t ON t.acc=? AND t.uid=tv.uid WHERE tv.conv=? AND t.name=? LIMIT 1').get(acc, conv, ten) ? kho.tenOf(acc, S[0]) || ten : ten;
  }
  /** Chữ để hiện ở những chỗ không có mã người (dòng xem trước, khung trích dẫn, thông báo): tên gốc sau dấu @ đổi thành tên chủ đặt */
  chuHien(conv, text) {
    if (!text?.includes('@') || !NHOM.test(conv)) return text; const acc = taiKhoan(conv), b = this.goc(acc);
    for (const u in b) { const { z } = b[u]; if (!z || !text.includes(`@${z}`) || this.theoTen(conv, z) !== u) continue; const ten = this.kho.tenOf(acc, u); text = text.split(`@${z}`).map((s, i) => (i ? (CHU.test(s[0] || '') ? `@${z}` : `@${ten}`) : '') + s).join(''); } return text;
  }
  /** Tên này có thể là tên chủ đặt cho người đó: tên đang hiện, tên gợi nhớ, tên từng đặt rồi bỏ (tin hẹn giờ soạn từ trước). Tên khác thì không phải app đưa ra, để nguyên. */
  coTheRieng(acc, uid, ten) { const o = this.goc(acc)[uid]; return !!(o?.z || o?.d || o?.r?.includes(ten)) || ten === this.goiNho(acc)?.[uid] || ten === this.kho.tenOf(acc, uid); }
  /** Chữ sắp gửi ra ngoài: tên chủ đặt ở chỗ nhắc tên đổi về tên gốc, kiểu chữ dời theo. Người chưa chắc tên thật (ngo) thì nơi gọi phải hỏi Zalo trước, ở đây không đổi được. */
  raNgoai(acc, text, st, tag) {
    if (!tag?.length || !ZALO.test(acc)) return { text, st, tag }; const V = viTri(text, tag), T = new Map([...V.map(x => x[2]), ...tag].map(t => [t, { ...t }])), S = (st || []).map(x => [...x]); let d = 0; // xếp lại theo chỗ đứng, vì hai người khác tên mình đặt có khi trùng tên gốc
    for (const [p0, , t] of V) { const g = this.coTheRieng(acc, t.uid, t.ten) && this.tenThat(acc, t.uid); if (!g || g === t.ten) continue; const p = p0 + d, c = p + 1 + t.ten.length, e = g.length - t.ten.length; text = `${text.slice(0, p)}@${g}${text.slice(c)}`; for (const s of S) { const z = s[0] + s[1]; if (s[0] >= c) s[0] += e; else if (z >= c) s[1] += e; } T.get(t).ten = g; d += e; }
    return { text, st: st && S, tag: [...T.values()] };
  }

  /* ---------- tìm theo tên ---------- */
  /** Những người Zalo mà câu gõ có nhắc bằng tên gốc hay tên cũ: [{ acc, uid, ten, cum: các từ của tên đã gõ }]. Tên phải có từ hai từ, hoặc cả câu chỉ là tên đó. */
  khopGoc(q) {
    const w = words(q), ra = []; if (!w.length) return ra; const s = ` ${w.join(' ')} `;
    for (const { k } of this.kho.q("SELECT k FROM kv WHERE k>='z' AND k<'{' AND k LIKE 'z%.goc' UNION ALL SELECT k FROM kv WHERE k>='w' AND k<'x' AND k LIKE 'w%.goc'").all()) { const acc = k.slice(0, -4), b = this.goc(acc); for (const uid in b) for (const t of [b[uid].z, ...(b[uid].c || [])]) { const c = t ? words(t) : []; if (!c.length || !(c.length > 1 || w.length === 1) || !s.includes(` ${c.join(' ')} `)) continue; const ten = this.kho.tenOf(acc, uid); if (ten) { ra.push({ acc, uid, ten, cum: c }); break; } } }
    return ra;
  }
  /** Gõ tên Zalo gốc vẫn ra tin của người đó, dù tin nay mang tên chủ đặt */
  cauTen(q, cau) {
    if (!cau) return cau; const w = words(q).slice(0, 12), L = this.khopGoc(q).slice(0, 5); if (!L.length) return cau;
    return [`(${cau})`, ...L.flatMap(x => { const i = w.findIndex((_, j) => x.cum.every((c, h) => w[j + h] === c)), t = words(x.ten); if (i < 0 || !t.length) return []; return [`(${[`who : "${t.join(' ')}"`, ...[...w.slice(0, i), ...w.slice(i + x.cum.length)].map(c => `"${c}"${c.length > 2 ? '*' : ''}`)].join(' AND ')})`]; })].join(' OR ');
  }
}
