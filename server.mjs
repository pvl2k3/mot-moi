// Một mối: máy chủ. Chỉ nghe trên 127.0.0.1, vào từ ngoài qua đường hầm SSH.
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Kho, dangTat } from './lib/kho.mjs';
import { Khoa, bam, ma, dau } from './lib/khoa.mjs';
import { Cua, qr as ve } from './lib/cua.mjs';
import { mimeOf, NguonBot } from './lib/bot.mjs';
import { Tele, docEnv } from './lib/tele.mjs';
import { Tep, TO_NHAT } from './lib/tep.mjs';
import { LOAI, Suu, doan } from './lib/suu.mjs';
import { NickZaloHet } from './lib/zalo-het.mjs';
import { Goi } from './lib/goi.mjs';
import { NickCau } from './lib/cau.mjs';
import { NickTele } from './lib/tg.mjs';
import { KenhTele, Luu } from './lib/luu.mjs';
import { HopMail, doMay } from './lib/mail.mjs';
import { Claude, LUAT, TroLy } from './lib/ai.mjs';
import { ChoTraLoi } from './lib/cho.mjs';
import { HangGui, TOI_DA as TEP_DA } from './lib/gui.mjs';
import { So } from './lib/so.mjs';
import { Viec } from './lib/viec.mjs';
import { May } from './lib/may.mjs';
import { Soi } from './lib/soi.mjs';
import { Ghi } from './lib/ghi.mjs';
import { NhanTin } from './lib/nhantin.mjs';
import { Day } from './lib/day.mjs';
import { loiThem } from './lib/them.mjs';
import { CX, mot } from './lib/norm.mjs';

const GOC = path.dirname(fileURLToPath(import.meta.url));
const NGAY = 864e5, homSau = () => (Math.floor((Date.now() + 7 * 36e5) / NGAY) + 1) * NGAY - 7 * 36e5; // 0 giờ ngày mai, giờ Việt Nam
const KIND = { chu: ['text'], anh: ['photo', 'video'], tep: ['file', 'mail'], link: ['link'], thoai: ['voice'] };
/** Mỗi loại nối tối đa bấy nhiêu tài khoản, muốn nhiều hơn thì đổi số này */
const TOI_DA = 5, LOAI_TK = { zalo: ['z', 'Zalo'], mail: ['m', 'Mail'], tele: ['t', 'Telegram'] };
// Node chỉ đợi 250 ms cho mỗi địa chỉ rồi bỏ, mà từ VPS nối tới Telegram mất gần nửa giây. Để vậy thì lần nào cũng báo hết giờ.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
const LOI = (st, m) => Object.assign(new Error(m), { st });
const KIEU = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav', '.png': 'image/png' };
const XEM = /^(image\/(jpeg|png|webp|gif|bmp)|video\/(mp4|webm|quicktime)|audio\/(aac|mp4|mpeg|ogg|wav)|application\/pdf)$/;

export async function dung(o = {}) {
  const DATA = o.data || process.env.MM_DATA || path.join(GOC, 'data'), PORT = o.port ?? Number(process.env.MM_PORT || 8787), BOT = o.bot ?? process.env.MM_BOT ?? '', log = o.log || ((...a) => console.log(new Date().toLocaleString('sv', { timeZone: 'Asia/Ho_Chi_Minh' }), ...a));
  const kho = new Kho(DATA), khoa = new Khoa(DATA), luu = new Luu({ kho, khoa, dir: DATA, log, bao: () => baoTT(), ...(o.luu || {}) }), tep = new Tep({ kho, dir: path.join(DATA, 'tep'), log, ...(o.tep || {}) }), suu = new Suu({ kho, tep, dir: path.join(DATA, 'nho'), log });
  luu.tep = tep; tep.luu = luu; luu.anhNho = (r, k) => suu.truocXoa(r, k); tep.nguon = a => (nick[a] instanceof NickTele ? nick[a] : null); tep.nghi = () => Object.values(nick).filter(n => n instanceof NickTele && !n.san).map(n => n.acc);
  for (const [id, kind, name] of [['z1', 'zalo', 'Zalo 1'], ['z2', 'zalo', 'Zalo 2'], ['m1', 'mail', 'Mail 1'], ['m2', 'mail', 'Mail 2']]) kho.q('INSERT INTO acc(id,kind,name) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING').run(id, kind, name);

  /* ---- báo ra màn hình ---- */
  const nghe = new Set(), ngheNen = new Set() /* app cài chạy nền, chỉ chờ cuộc gọi và giờ nhắc, không tính là có người đang xem */, NEN = new Set(['cuocgoi', 'nhacviec']), bao = (t, d = {}) => { const s = `event: ${t}\ndata: ${JSON.stringify(d)}\n\n`; for (const r of nghe) r.write(s); if (NEN.has(t)) for (const r of ngheNen) r.write(s); };
  /** Máy bị đăng xuất, đổi mật khẩu hay tắt mã 2 lớp thì đường báo tin đang mở của nó phải đứt ngay, không thì máy mất vẫn đọc được tin mới */
  const soatNghe = () => { for (const r of [...nghe, ...ngheNen]) if (!kho.q('SELECT 1 FROM phien WHERE id=?').get(r.phien)) r.end(); };
  let gom = null, moiVe = []; const bat = new Set(); kho.on('tin', e => { bat.add(e.conv); if (moiVe.length < 50) moiVe.push(e.r); gom ??= setTimeout(() => { bao('tin', { convs: [...bat], moi: tinBao(moiVe) }); bat.clear(); moiVe = []; gom = null; }, 250); });
  // Nội dung để trình duyệt báo tin mới: bỏ tin của mình, cuộc trò chuyện đã tắt thông báo thì chỉ báo khi có nhắc tên
  const tinBao = rs => rs.map(r => kho.q('SELECT m.conv,m.who,m.self,m.kind,m.text,m.ts,c.name,c.type,c.tat,c.quiet,c.goi,c.kin FROM msg m JOIN conv c ON c.id=m.conv WHERE m.r=?').get(r)).filter(m => m && !m.self && m.kind !== 'undo' && (m.goi === m.ts || (!dangTat(m.tat) && !m.quiet))).map(m => (m.kin ? { conv: '', ten: 'Trò chuyện đã ẩn', ai: '', chu: 'Có tin mới', goi: false } : { conv: m.conv, ten: m.name, ai: m.type === 1 ? m.who : '', chu: mot(m).slice(0, 200), goi: m.goi === m.ts }));
  kho.on('sua', e => bao('sua', { conv: e.conv, r: e.r }));
  kho.on('viec', () => bao('viec')); kho.on('nap', () => bao('nap'));
  const baoTT = () => bao('tt');

  /* ---- nguồn ---- */
  const env = BOT ? docEnv(path.join(BOT, '.env')) : {}, bot = BOT ? new NguonBot({ kho, dir: BOT, nhom: env.TG_GROUP_ID, log }) : null, coBot = !!bot?.co, dungBot = coBot;
  const tele = o.tele !== undefined ? o.tele : (BOT ? new Tele({ kho, env, log }) : null); if (tele?.co) tep.tele = tele;
  const nick = {}, hop = {}, may = o.may || new May({ mau: process.env.MM_MAU || path.join(DATA, 'mau'), whisper: process.env.MM_WHISPER || (BOT ? path.join(BOT, 'tools', 'whisper') : ''), log });
  /** Mở một ô tài khoản. Zalo 1 mà bot đang giữ thì nhờ bot làm hộ, và chỉ có mặt trong danh sách nick khi bot đã mở cổng (lib/cau.mjs). */
  let cau = null; const laBot = a => a === 'z1' && dungBot;
  const moO = a => { if (a.kind === 'zalo') { const t = { may, kho, khoa, acc: a.id, log, tep, bao: baoTT, day: bao }; if (a.id === 'z1' && dungBot) cau = new NickCau({ ...t, bot, cong: o.cong, san: () => { nick.z1 = cau; baoTT(); bao('nap'); } }); else nick[a.id] = new NickZaloHet({ ...t, khiVao: api => cuoc.gan(a.id, api, nick[a.id].uid), ...(o.zalo ? { thu: o.zalo } : {}) }); } if (a.kind === 'mail') hop[a.id] = new HopMail({ kho, khoa, acc: a.id, tep, log, bao: baoTT, ...(o.mail || {}) });
    if (a.kind === 'tele') nick[a.id] = new NickTele({ may, kho, khoa, acc: a.id, log, tep, bao: () => { const n = nick[a.id]; if (n && !['ok', 'dut'].includes(n.tt.st)) luu.ra(n.uid); baoTT(); }, day: bao, env, khiVao: moKho, boKenh: z => z === kho.get('luu.kenh'), ...(o.tg || {}) }); };
  /** Telegram vừa nối: nối luôn kho dữ liệu nằm trong tài khoản đó, hoặc tìm xem có kho cũ không */
  const kenhCua = o.kenh || KenhTele, moKho = n => { tep.thuLai(n.acc); luu.vao(id => new kenhCua(n, id), n.uid, { tim: () => kenhCua.tim(n) }).catch(e => log(`[lưu] ${e.message}`)); };
  /** Tài khoản Telegram giữ kho, hoặc tài khoản đầu tiên đang nối */
  const nickKho = id => { const l = Object.values(nick).filter(n => n instanceof NickTele && n.api && n.tt.st === 'ok'), n = id ? l.find(n => n.acc === id) : l.find(n => n.uid === (luu.cu?.uid || kho.get('luu.uid'))) || l[0]; if (!n) throw LOI(400, 'Cần đăng nhập Telegram trước'); return n; };
  kho.accs().forEach(moO);
  const claude = o.claude || new Claude({ cwd: DATA }), viec = new Viec({ kho }), tro = new TroLy({ kho, claude, viec, log }), day = new Day({ kho, khoa, dangMo: p => [...nghe].some(r => r.phien === p), log, lienHe: () => (cua.mien ? `https://${cua.mien}` : 'mailto:mot-moi@example.com'), ...(o.day || {}) }), baoDay = (t, d) => { bao(t, d); if (t === 'nhacviec') for (const v of d.ds) day.viec(v); else if (t === 'gui' && d.st === 'loi') day.gui({ t: `Tin gửi cho ${kho.conv(d.conv)?.name || 'một người'} chưa đi được`, b: d.loi, u: `tin-${d.conv}`, k: `gui${d.id}` }); }, so = new So({ kho, bao: baoDay, log }), soi = new Soi({ kho, tep, may, tro, tam: path.join(DATA, 'tam'), log, ...(o.soi || {}) });
  const choTL = new ChoTraLoi({ kho, claude, model: () => tro.nhanh, luat: LUAT, goi: () => tro.goi, log, bao: () => bao('cho'), ...(o.cho || {}) }); // lọc ai thật sự đang chờ trả lời
  const ghi = new Ghi({ kho, tep, luu, may, dir: path.join(DATA, 'ghi'), log, bao: baoTT, tai: soi.tai, ...(o.ghi || {}) });
  const cuoc = new Goi({ kho, ghi, bao, day, log, nick: () => nick, coNguoi: () => nghe.size + ngheNen.size, ...(o.cuoc || {}) }); // gọi thoại trong app
  const nhan = new NhanTin({ kho, so, dir: BOT, mo: () => nghe.size, log, bao, ...(o.nhan || {}) });
  /** Báo chuyện liên quan tới an toàn của app: máy đang mở app, máy đã bật thông báo, và Telegram nếu chủ đã bật */
  const maLa = (t, b = '') => { bao('cua', { t, b }); day.gui({ t, b, u: 'caidat', k: 'cua' }).catch(() => {}); const n = nhan.tt(); if (n.viec || n.sang) nhan.gui(`🔐 ${t}\n${b}`).catch(e => log(`[telegram] ${e.message}`)); };
  const cua = new Cua({ kho, khoa, dir: DATA, log, bao: maLa, ...(o.cua || {}) });
  const nhap = { st: 'chua' }; let hen = [];
  const moiLuc = (f, ms) => { const t = setInterval(() => { try { const p = f(); p?.catch?.(e => log(`[hẹn] ${e.message}`)); } catch (e) { log(`[hẹn] ${e.message}`); } }, ms); hen.push(t); };
  const chayNguon = async () => {
    if (coBot) {
      kho.q("UPDATE acc SET src='bot' WHERE id='z1'").run(); nhap.st = 'dang'; let l = 0;
      await bot.nhap(n => { nhap.n = n; if (Date.now() - l > 700) { l = Date.now(); baoTT(); } }); nhap.st = 'xong'; await bot.vaLink().catch(e => log(`[bot] ${e.message}`)); bot.anhNhom(); kho.tinhGoi('z1'); baoTT(); bao('nap');
      // Bản trước ghi độ dài video, tin thoại lấy từ Telegram bằng giây, chỗ khác dùng phần nghìn giây
      if (!kho.get('va.dur')) { kho.q("UPDATE msg SET x=json_set(x,'$.dur',CAST(round(json_extract(x,'$.dur')*1000) AS INTEGER)) WHERE id>='z1:tg' AND id<'z1:th' AND kind IN ('video','voice') AND json_extract(x,'$.dur')<3600").run(); kho.set('va.dur', 1); }
      let loi = 0; moiLuc(() => { try { bot.nhip(); if (bot.sua) { bot.sua = false; kho.tinhLai('z1'); } loi = 0; nhap.loi = null; } catch (e) { if (++loi === 5) { nhap.loi = String(e.message).slice(0, 200); log(`[bot] ${e.message}`); baoTT(); } } }, o.nhip || 2000);
      moiLuc(() => bot.tinhTat(), 6 * 36e5);
      if (tele?.co && o.teleNhap !== false) {
        // Ảnh, tệp chủ gửi từ Telegram: đọc ngay sau khi bot gửi xong sang Zalo, và 10 phút một lần cho chắc
        let mocG = '', hG = null; const moi = async () => { bot.nhip(); const k = await tele.moi({ trongKho: id => bot.coQuote(id) }); if (k.them || k.sua) { log(`[tele] ảnh, tệp gửi từ Telegram: thêm ${k.them}, bổ sung ${k.sua}`); bao('nap'); } }, chay = () => { clearTimeout(hG); hG = setTimeout(() => moi().catch(e => log(`[tele] ${e.message}`)), o.teleCho ?? 3000); };
        moiLuc(() => { const k = bot.mocGui(); if (k !== mocG) { mocG = k; chay(); } }, o.nhip || 2000); moiLuc(chay, 6e5);
        let t = 0; tele.nhap({ nghi: o.teleNghi, bao: () => { if (Date.now() - t > 3000) { t = Date.now(); baoTT(); } } }).then(() => { bot.anhNhom(); baoTT(); bao('nap'); }).catch(e => { nhap.tele = String(e.message).slice(0, 200); log(`[tele] ${e.message}`); baoTT(); }); }
    }
    for (const x of Object.values(nick)) x.khoiDong(); cau?.khoiDong(); for (const x of Object.values(hop)) x.khoiDong();
    if (o.nen !== false) { tep.nen().catch(e => log(`[tệp] ${e.message}`)); moiLuc(() => tep.nen(), 6e4); moiLuc(() => tep.nenTo(), 6e4); moiLuc(() => suu.nen(), 3e5); moiLuc(() => tep.bocNen(), o.nhip ? 200 : 2e4); moiLuc(() => soi.nen(), o.nhip ? 250 : 3e4); moiLuc(() => ghi.nen(), o.nhip ? 250 : 3e4); moiLuc(() => ghi.don(), 6 * 36e5); }
    moiLuc(() => luu.nhip(), o.nhipLuu ?? 6e4);
    moiLuc(() => { for (const x of Object.values(nick)) if (x.api && x.tt.st === 'ok') x.dongBoDS(); }, 9e5);
  };

  /* ---- gửi tin ---- */
  /** Tệp to nhất từng tài khoản gửi được, tính bằng MB. Zalo cho mỗi nick một mức, app hỏi lúc nối. */
  const mucGui = a => (a[0] === 't' ? { mb: TEP_DA / 1048576, cam: [] } : (a[0] !== 'm' && nick[a]?.muc) || { mb: 100, cam: [] });
  const hang = new HangGui({ kho, dir: path.join(DATA, 'gui'), noi: a => nick[a] || hop[a], muc: a => mucGui(a), bao: baoDay, log, hoan: o.hoan, trong: () => tep.trong() }); hang.don(); moiLuc(() => hang.don(), 6 * 36e5); moiLuc(() => { hang.nhip(); so.nhip(); return nhan.nhip(); }, o.nhip ? 200 : 5000);
  /** Chuyển tiếp: mỗi tin thành một lượt gửi mới tới từng nơi */
  const chuyen = async (rs, toi) => {
    const noi = toi.map(t => hang.kiem(t)), ds = []; if (noi.some(c => c.type === 2)) throw LOI(400, 'Chưa chuyển tiếp sang mail được'); let n = 0;
    for (const r of rs) {
      const m = kho.q("SELECT r,kind,text,x,del FROM msg WHERE r=? AND kind<>'undo'").get(Number(r)); if (!m || m.del) throw LOI(400, 'Tin này đã bị thu hồi'); const x = JSON.parse(m.x), g = {};
      if (['photo', 'file', 'video', 'voice'].includes(m.kind)) { const f = await tep.lay(m.r); if (!f) throw LOI(400, suu.lyDo(m.r)); g.f = f; if (m.kind === 'photo') g.text = m.text; } else if (m.kind === 'sticker') { if (!x.sid) throw LOI(400, 'Nhãn dán này không chuyển tiếp được'); g.dan = { id: x.sid, cate: x.cat, type: x.st }; } else g.text = [m.text, x.phone, x.url && !m.text.includes(x.url) ? x.url : ''].filter(Boolean).join('\n');
      if (g.f) { const e = path.extname(g.f.name || ''); g.ten = e ? g.f.name : `${g.f.name || m.kind}${path.extname(g.f.path)}`; for (const c of noi) hang.xetTep(c.acc, { name: g.ten, size: fs.statSync(g.f.path).size }); } ds.push(g);
    } /* xét hết rồi mới xếp, khỏi chuyển được nửa chừng */
    for (const g of ds) for (const t of toi) { hang.xep(t, { text: g.text, dan: g.dan, tep: g.f ? [hang.chep(g.f.path, g.ten).id] : undefined }); n++; } return { ok: true, n };
  };

  /* ---- bản nhắc hẹn giờ ---- */
  let dangNhac = null; const nhac = () => dangNhac ??= tro.nhac().then(k => { bao('nhac'); return k; }).finally(() => { dangNhac = null; });
  moiLuc(() => { const h = kho.get('nhac.gio', ''); if (!h || dangNhac) return; const n = new Date(Date.now() + 7 * 36e5).toISOString(), d = n.slice(0, 10), g = n.slice(11, 16); if (g >= h && g < '23:00' && kho.get('nhac.lan') !== d && Number(g.slice(0, 2)) - Number(h.slice(0, 2)) < 3) { kho.set('nhac.lan', d); nhac().then(k => { nhan.hangSang(); day.gui({ t: 'Bản nhắc hằng ngày', b: k?.tom, u: 'homnay', k: 'nhac' }); }).catch(e => log(`[nhắc] ${e.message}`)); } }, 30_000);

  /* ---- phiên đăng nhập ---- */
  const phien = q => { const m = /(?:^|;\s*)mm=([\w-]{20,})/.exec(q.headers.cookie || ''); if (!m) return null; const p = kho.q('SELECT id,last,ngoai FROM phien WHERE id=?').get(dau(m[1])); if (!p || p.last < Date.now() - 60 * NGAY || !p.ngoai === cua.ngoai(q)) return null; if (p.last < Date.now() - 6e5) kho.q('UPDATE phien SET last=? WHERE id=?').run(Date.now(), p.id); return p.id; };
  const tenMay = ua => { ua = String(ua || ''); return `${/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Điện thoại Android' : /Windows/.test(ua) ? 'Máy tính Windows' : /Mac/.test(ua) ? 'Máy Mac' : 'Máy khác'}, ${/Edg\//.test(ua) ? 'Edge' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'trình duyệt'}`; };
  const moPhien = (q, s) => { const t = ma(); kho.q('INSERT INTO phien(id,may,ts,last,ngoai) VALUES(?,?,?,?,?)').run(dau(t), tenMay(q.headers['user-agent']), Date.now(), Date.now(), Number(cua.ngoai(q))); s.setHeader('set-cookie', `mm=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${60 * 86400}${o.https || q.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`); };

  /* ---- API ---- */
  const trangThai = (sid = '') => {
    const t = tele?.co ? kho.get('tele.nhap') : null, tk = tep.thongKe();
    return {
      accs: kho.accs().map(a => ({ ...a, src: a.id === 'z1' && dungBot ? 'bot' : a.src, kin: nick[a.id]?.dungMa && kho.q('SELECT 1 FROM conv WHERE acc=? AND kin=1 LIMIT 1').get(a.id) ? 1 : undefined, tt: a.id === 'z1' && dungBot ? { st: nhap.loi ? 'dut' : nhap.st === 'xong' ? 'ok' : 'noi', loi: nhap.loi ? 'Không đọc được kho của bot, app vẫn thử lại.' : nick.z1 && nick.z1.tt.st !== 'ok' ? nick.z1.tt.loi : undefined } : (nick[a.id] || hop[a.id])?.tt, gui: !!(nick[a.id] || hop[a.id]), muc: mucGui(a.id), gif: (a.kind === 'zalo' && !!nick[a.id]?.api?.mmGuiGif) || undefined, goi: cuoc.duoc(a.id) || undefined, mat: (nick[a.id] instanceof NickTele && nick[a.id].mat) || undefined, anh: nick[a.id] && a.src ? kho.anh(a.id, 'u', kho.get(`${a.id}.uid`)) : '', dabo: nick[a.id] ? kho.get(`${a.id}.db`) : undefined, giu: a.kind === 'tele' && luu.co && kho.get(`${a.id}.uid`) === kho.get('luu.uid') ? true : undefined, n: kho.q('SELECT COALESCE(sum(n),0) n FROM conv WHERE acc=?').get(a.id).n })),
      nhap: { ...nhap }, tele: t ? { xong: t.xong, tong: t.tong, dem: t.dem, off: t.off, loi: nhap.tele } : tele?.co ? { xong: false, tong: 0, dem: {}, loi: nhap.tele } : null,
      toida: TOI_DA, luu: luu.tt(), bat: (o.batTele ?? process.env.MM_TELE !== '0'), ung: !!(kho.get('tg.api') || (env.TG_API_ID && env.TG_API_HASH)), dem: kho.dem(), nv: so.dem(), viec: viec.dem(), hen: hang.dsHen().length, the: so.the(), soi: { ...soi.thongKe(), docanh: kho.get('docanh', true), docthoai: kho.get('docthoai', true), sang: kho.get('dichsang', 'vi') }, ai: { co: !!claude.co, ky: tro.ky, nhanh: tro.nhanh, cho: kho.get('cho.ai', true) }, set: { gui: kho.get('gui', false), guiCho: kho.get('gui.cho', 0), baoxem: kho.get('baoxem', false), goi: tro.goi, nhacGio: kho.get('nhac.gio', '') }, nhan: nhan.tt(), ghi: { ...ghi.tt(), app: kho.get('goi.ghi', true), chuong: kho.get('goi.nhan', true) }, cuoc: cuoc.tt() || undefined, cua: cua.tt(),
      tep: { n: tk.n, b: tk.b, trong: tep.trong(), day: !!tep.day }, cu: kho.q('SELECT min(ts) t FROM msg').get().t, phien: kho.q('SELECT id,may,ts,last,ngoai FROM phien WHERE last>? ORDER BY last DESC').all(Date.now() - 60 * NGAY).map(p => ({ ...p, id: p.id.slice(0, 16), day: p.id === sid })),
    };
  };
  /** Lỗi từ Zalo thì báo nguyên văn cho người dùng, không coi là lỗi máy chủ */
  const zl = p => Promise.resolve(p).catch(e => { log(`[zalo] ${e.message}`); throw LOI(502, /is not a function/.test(e.message) ? 'Nick này chưa có chức năng này' : e.message || 'Zalo báo lỗi'); });
  const choGui = () => { if (!kho.get('gui', false)) throw LOI(403, 'Đang tắt gửi tin. Bật trong Cài đặt nếu muốn thao tác từ app.'); };
  /** Tin của Zalo 1 nhập từ kho của bot chưa có mã gốc: tìm lại để trả lời, thả cảm xúc, thu hồi được */
  const buGoc = (c, tin) => nick[c.acc]?.buGoc?.(tin) ?? tin;
  const cuaTin = r => { choGui(); const c = kho.q('SELECT conv FROM msg WHERE r=?').get(Number(r))?.conv, n = c && nick[c.split(':')[0]]; if (!n) throw LOI(400, 'Tin này chỉ xem được trong app'); return n; };
  /** Cột thông tin của một cuộc trò chuyện */
  const ttConv = id => {
    const c = kho.conv(id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); const n = nick[c.acc], o = { id, dem: suu.dem({ conv: id }), ...Object.fromEntries([['anh', 6], ['tep', 4], ['link', 4]].map(([loai, limit]) => [loai, suu.ds({ conv: id, loai }, { limit })])) };
    o.nv = so.viec({ conv: id }); o.the = so.theCua(id); o.an = !!c.an; o.sao = kho.q('SELECT count(*) n FROM sao s JOIN msg m ON m.r=s.r WHERE m.conv=?').get(id).n; o.viec = viec.mo().filter(v => v.conv === id);
    if (c.type === 1) {
      const tv = kho.q("SELECT v.uid,v.vai,COALESCE(t.name,'') name FROM tv v LEFT JOIN ten t ON t.acc=? AND t.uid=v.uid WHERE v.conv=? ORDER BY v.vai DESC, t.name IS NULL, t.name").all(c.acc, id), x = kho.get(`tv:${id}`);
      if (tv.length) { const me = kho.get(`${c.acc}.uid`); n?.xinAnh(tv.filter(v => !v.name).map(v => v.uid)); o.tv = { du: true, n: x?.n || tv.length, ds: tv.map(v => ({ name: v.name || (v.uid === me ? kho.q('SELECT who FROM acc WHERE id=?').get(c.acc).who : ''), vai: v.vai, uid: v.uid, me: v.uid === me, anh: kho.anh(c.acc, 'u', v.uid), conv: kho.q('SELECT 1 FROM conv WHERE id=?').get(`${c.acc}:0:${v.uid}`) ? `${c.acc}:0:${v.uid}` : undefined })) }; o.mota = x?.mota || ''; }
      else o.tv = { du: false, ds: kho.q("SELECT who name,max(uid) uid,count(*) n FROM msg WHERE conv=? AND self=0 AND who<>'' GROUP BY who ORDER BY n DESC LIMIT 300").all(id).map(v => ({ ...v, anh: v.uid ? kho.anh(c.acc, 'u', v.uid) : '', conv: v.uid && kho.q('SELECT 1 FROM conv WHERE id=?').get(`${c.acc}:0:${v.uid}`) ? `${c.acc}:0:${v.uid}` : undefined })) };
    } else if (c.type === 0) {
      o.chung = nhomChung(c.acc, c.zid);
    } return o;
  };
  /** Các nhóm mà mình và người này cùng ở, trừ nhóm đang ẩn và nhóm mình đã rời */
  const nhomChung = (acc, uid) => (kho.q('SELECT count(*) n FROM tv JOIN conv c ON c.id=tv.conv WHERE c.acc=?').get(acc).n ? kho.q('SELECT c.id,c.name,c.zid FROM tv JOIN conv c ON c.id=tv.conv WHERE tv.uid=? AND c.acc=? AND c.kin=0 ORDER BY c.last_ts DESC').all(uid, acc) : kho.q("SELECT c.id,c.name,c.zid FROM conv c WHERE c.id IN (SELECT DISTINCT conv FROM msg WHERE uid=? AND uid<>'') AND c.acc=? AND c.type=1 AND c.kin=0 ORDER BY c.last_ts DESC").all(uid, acc)).filter(x => !kho.get(`roi:${x.id}`)).map(x => ({ id: x.id, name: x.name, anh: kho.anh(acc, 'g', x.zid) }));
  /** Phần app đã biết về một người, trả ngay không đợi Zalo. nhom: đang xem từ nhóm nào */
  const ttNguoi = (acc, uid, nhom) => {
    const id = `${acc}:0:${uid}`, c = kho.conv(id), toi = String(kho.get(`${acc}.uid`) || '') === uid, o = { acc, uid, me: toi, ten: c?.name && !kho.tenXau(acc, uid, c.name) ? c.name : kho.tenOf(acc, uid) || (toi ? kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who : '') || '', anh: kho.anh(acc, 'u', uid), bia: kho.anh(acc, 'b', uid), chung: toi ? [] : nhomChung(acc, uid), suu: [], dem: 0, hoi: !!nick[acc]?.xemNguoi && nick[acc].tt?.st === 'ok', sdt: nick[acc]?.sdtBan?.get(uid) || '' };
    if (c && !c.kin && c.last_ts) { o.conv = id; o.suu = suu.ds({ conv: id, loai: 'anh' }, { limit: 6 }); o.dem = suu.dem({ conv: id }).anh; }
    if (nhom) { const n = kho.conv(nhom); if (n?.type === 1 && n.acc === acc) o.nhom = { id: nhom, vai: kho.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(nhom, uid)?.vai || 0, toi: kho.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(nhom, String(kho.get(`${acc}.uid`) || ''))?.vai || 0, con: !!kho.q('SELECT 1 FROM tv WHERE conv=? AND uid=?').get(nhom, uid), ...kho.q('SELECT count(*) n, max(ts) cuoi FROM msg WHERE conv=? AND uid=? AND self=0').get(nhom, uid) }; }
    return o;
  };
  /** Bộ lọc của kho ảnh, tệp, link đọc từ địa chỉ */
  const locSuu = u => { const g = k => u.searchParams.get(k) || '', loai = g('loai') || 'anh'; if (!LOAI.includes(loai) && loai !== 'tin') throw LOI(400, 'Không có loại này'); return { conv: g('id'), acc: g('acc'), loai, kieu: g('kieu'), nguoi: g('nguoi'), tu: Number(g('tu')) || 0, den: Number(g('den')) || 0, q: g('q').slice(0, 200), sap: g('sap'), truoc: Number(g('truoc')) || 0 }; };
  const acc = id => { const a = kho.q('SELECT id FROM acc WHERE id=?').get(id); if (!a) throw LOI(404, 'Không có tài khoản này'); return id; };
  /** Hỏi lại mật khẩu trước việc quan trọng. Trả 400 để trang không hiểu nhầm là hết phiên đăng nhập. */
  const mkLai = (q, mk) => cua.matKhau(q, mk).catch(e => { throw e.st === 401 ? LOI(400, 'Mật khẩu không đúng') : e; });
  const themO = kind => {
    const [k, ten] = LOAI_TK[kind] || []; if (!k) throw LOI(400, 'Không có loại tài khoản này'); const co = new Set(kho.accs().map(a => a.id)), id = Array.from({ length: TOI_DA }, (_, i) => `${k}${i + 1}`).find(x => !co.has(x)); if (!id) throw LOI(400, `Đã đủ ${TOI_DA} ${ten}, không thêm được nữa`);
    kho.q('INSERT INTO acc(id,kind,name,ai) VALUES(?,?,?,?)').run(id, kind, `${ten} ${id.slice(1)}`, kind === 'tele' ? 0 : 1); moO({ id, kind }); baoTT(); return id;
  };
  /** Dựng lại xong: mở các ô tài khoản có trong dữ liệu cũ. Tài khoản Telegram đang nối có thể nằm ở ô khác số so với máy cũ. */
  const noiLai = uid => {
    const o1 = Object.values(nick).find(n => n instanceof NickTele && n.uid === uid)?.acc, o2 = kho.accs().find(a => a.kind === 'tele' && kho.get(`${a.id}.uid`) === uid)?.id;
    if (o1 && o2 && o1 !== o2) { const g = kho.q('SELECT cfg FROM acc WHERE id=?').get(o1).cfg; kho.q("UPDATE acc SET cfg=?,src='qr' WHERE id=?").run(g, o2); kho.q("UPDATE acc SET cfg='',src='' WHERE id=?").run(o1); const n = nick[o1]; if (nick[o2]) nick[o2].dungLai(); n.acc = o2; nick[o2] = n; delete nick[o1]; moO({ id: o1, kind: 'tele' }); }
    for (const a of kho.accs()) if (!nick[a.id] && !hop[a.id]) moO(a); nick[o2 || o1]?.napDS().catch(() => {}); baoTT();
  };
  /* ---- trò chuyện ẩn: mở bằng mã 4 số, tự khoá sau 10 phút không đụng tới ---- */
  const moKin = new Map(), saiMa = new Map(), daMoKin = sid => { if (!(moKin.get(sid) > Date.now())) { moKin.delete(sid); return false; } moKin.set(sid, Date.now() + 6e5); return true; };
  const zaloCo = () => Object.entries(nick).filter(([, n]) => n.dungMa), chanKin = (id, sid) => { if (id && kho.q('SELECT kin FROM conv WHERE id=?').get(String(id))?.kin && !daMoKin(sid)) throw LOI(403, 'Trò chuyện này đang ẩn. Gõ mã 4 số vào ô tìm để mở.'); };
  const thuMa = async (sid, ma) => {
    if (!/^\d{4}$/.test(ma)) throw LOI(400, 'Mã gồm đúng 4 chữ số'); const x = saiMa.get(sid), nay = Date.now(); if (x?.n >= 8 && nay - x.ts < 6e5) throw LOI(429, 'Sai mã quá nhiều lần, đợi 10 phút rồi thử lại.');
    let co = 0; for (const [, n] of zaloCo()) { const r = await n.dungMa(ma); if (r) { moKin.set(sid, nay + 6e5); saiMa.delete(sid); return { ok: true }; } if (r === false) co++; } if (!co) return { ok: false, chua: true }; saiMa.set(sid, { n: (x && nay - x.ts < 6e5 ? x.n : 0) + 1, ts: nay }); return { ok: false };
  };
  /** Xoá sạch một cuộc trò chuyện trong app: chữ, tệp, ảnh thu nhỏ. Tệp nằm trong thư mục của bot thì không đụng. */
  const xoaApp = async c => { const o = await kho.xoaConv(c.id), g = path.join(DATA, 'tep') + path.sep, x = f => { try { fs.rmSync(f, { force: true }); } catch { /* đã mất */ } }; for (const f of o.tep) if (path.resolve(f).startsWith(path.resolve(g))) x(f); for (const r of o.rs) for (const d of [`${r}.jpg`, `${r}v.jpg`]) x(path.join(DATA, 'nho', String(r % 64), d)); log(`[xoá] ${c.id}: ${o.rs.length} tin, ${o.tep.length} tệp`); bao('sua', { conv: c.id, r: 0 }); };
  const API = {
    'POST kin/mo': (q, s, u, b, sid) => thuMa(sid, String(b.ma || '')), 'POST kin/khoa': (q, s, u, b, sid) => { moKin.delete(sid); return { ok: true }; },
    'POST kin/ma': (q, s, u, b) => { const n = nick[b.acc]; if (!n?.doiMa || n.tt.st !== 'ok') throw LOI(400, 'Nick Zalo này chưa nối'); return zl(n.doiMa(String(b.cu || ''), String(b.moi || ''))); },
    'GET state': (q, s, u, b, sid) => trangThai(sid),
    'GET home': () => ({ nv: so.viec(), viec: viec.mo(), xong: viec.xongNay(), hen: hang.dsHen().filter(h => h.at < homSau()), ...(choTL.xet(2).catch(() => {}), {}), cho: kho.convs({ tab: 'cho', limit: 60 }).sort((a, b) => b.moc - a.moc), cho2: kho.convs({ tab: 'cho2', limit: 30 }).sort((a, b) => b.moc - a.moc), xetCho: !!choTL.dang, nhac: viec.nhac(), dangNhac: !!dangNhac, moi: kho.q('SELECT count(*) n FROM msg WHERE ts>? AND self=0').get(kho.get('nhac')?.ts || Date.now()).n, hom: kho.q('SELECT count(*) n, count(DISTINCT conv) c FROM msg WHERE ts>?').get(Date.now() - NGAY) }),
    'GET convs': (q, s, u, b, sid) => { const g = k => u.searchParams.get(k) || '', tab = g('tab') || 'all'; if (tab === 'kin' && !daMoKin(sid)) throw LOI(403, 'Đã khoá lại. Gõ mã 4 số vào ô tìm để mở.'); const before = Number(g('before')) || 0, the = Number(g('the')) || 0, cao = Math.min(600, Math.max(60, Number(g('n')) || 0)), l = kho.convs({ acc: g('acc'), tab: the ? 'the' : tab, limit: tab === 'danhba' ? 2000 : cao, q: g('q'), before, the }), gh = tab === 'all' && !g('q') && !before && !the ? kho.convs({ acc: g('acc'), tab: 'ghim', limit: 100 }) : []; const so = !before && !the && /^[\d\s.+()-]{5,}$/.test(g('q')) && tab === 'all' ? Object.entries(nick).filter(([a, n]) => n.banTheoSo && (!g('acc') || a === g('acc'))).flatMap(([a, n]) => n.banTheoSo(g('q')).map(([uid, sdt]) => ({ id: `${a}:0:${uid}`, sdt }))) : [], coRoi = new Set(l.map(c => c.id)), them = so.filter(x => !coRoi.has(x.id)).flatMap(x => kho.convs({ id: x.id }).map(c => ({ ...c, sdt: x.sdt }))); return { convs: [...gh, ...them, ...l], het: l.length < cao, dem: kho.dem(g('acc')) }; },
    'GET search': (q, s, u) => { const g = k => u.searchParams.get(k) || '', kind = KIND[g('loai')] || null, nguoi = g('nguoi'), tu = Number(g('tu')) || 0, den = Number(g('den')) || 0; return { tin: Kho.cau(g('q')) || (g('conv') && (kind || nguoi || tu || den)) ? kho.timTin({ q: g('q'), acc: g('acc'), before: Number(g('before')) || 0, limit: 40, convs: g('conv') ? [g('conv')] : null, kind, nguoi, tu, den }).map(m => { const x = JSON.parse(m.x); return { r: m.r, conv: m.conv, ts: m.ts, who: m.who, self: m.self, kind: m.kind, text: m.text.slice(0, 400), name: x.name || x.sub, conv_name: m.conv_name, anh: kho.anh(...m.conv.split(':').map((x, i) => (i === 1 ? (x === '1' ? 'g' : 'u') : x))), acc: m.acc, type: m.type, chu: doan(kho.q('SELECT text FROM chu WHERE r=?').get(m.r)?.text, g('q')) }; }) : [] }; },
    'GET conv': (q, s, u) => { const id = u.searchParams.get('id'), c = kho.conv(id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); const n = k => Number(u.searchParams.get(k)) || 0, tin = buGoc(c, kho.tin(id, { truoc: n('truoc'), sau: n('sau'), quanh: n('quanh') })); return { conv: { id: c.id, acc: c.acc, type: c.type, name: c.name, anh: c.type === 2 ? '' : kho.anh(c.acc, c.type ? 'g' : 'u', c.zid), n: c.n, ai: c.ai, aai: c.aai, quiet: c.quiet, ghim: c.ghim, tat: dangTat(c.tat), goi: c.goi, khac: c.khac || undefined, kin: c.kin || undefined, an: c.an || undefined, vai: c.type === 1 && kho.laTruong(id, c.acc) ? 2 : undefined, roi: (c.type === 1 && kho.get(`roi:${id}`)) || undefined, xoa: kho.get(`xoa:${id}`) || undefined, may: id === kho.get(`${c.acc}.cloud`) || undefined, tv: c.type === 1 ? kho.get(`tv:${id}`)?.n : undefined, qr: !!nick[c.acc] && c.kind !== 'tele', tg: c.kind === 'tele', xong: c.xong, last_ts: c.last_ts, last_self: c.last_self, unread: c.unread, gui: !!(nick[c.acc] || hop[c.acc]) && !(c.type === 1 && kho.get(`roi:${id}`)), tele: c.acc === 'z1' && bot ? bot.linkTele(c, '') : '', cuHon: (c.type === 1 || c.kind === 'tele') && !!nick[c.acc]?.api && !nick[c.acc].khongCu && !kho.get(`cu:${id}`)?.het }, tin: tin.map(m => ({ ...m, tele: m.tg && bot ? bot.linkTele(c, m.tg) : undefined, tg: undefined })), conMoi: tin.length ? kho.conMoi(id, tin.at(-1).r) : false, cho: hang.cho(id), nhap: so.nhap(id), den: nick[c.acc] ? nick[c.acc].den(id) : null }; },
    'GET tin': (q, s, u) => { const id = u.searchParams.get('id'), c = kho.conv(id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return { tin: buGoc(c, kho.tinR(id, (u.searchParams.get('r') || '').split(',').map(Number).filter(Boolean).slice(0, 50))).map(m => ({ ...m, tele: m.tg && bot ? bot.linkTele(c, m.tg) : undefined, tg: undefined })) }; },
    /** Tin cũ chỉ có tên người gửi: dò ra mã người, đúng một người mang tên đó mới trả */
    'GET nguoi/do': (q, s, u, b, sid) => { const g = k => u.searchParams.get(k) || '', id = g('id'), ten = g('ten').normalize('NFC').trim(), c = kho.conv(id); if (!c || !ten) throw LOI(400, 'Không rõ người này'); chanKin(id, sid); const l = kho.q("SELECT DISTINCT uid FROM msg WHERE conv=?1 AND who=?2 AND uid<>'' AND self=0 UNION SELECT v.uid FROM tv v JOIN ten t ON t.acc=?3 AND t.uid=v.uid WHERE v.conv=?1 AND t.name=?2 LIMIT 3").all(id, ten, c.acc); if (!l.length) l.push(...kho.q("SELECT uid FROM tv v WHERE conv=?1 AND EXISTS (SELECT 1 FROM msg WHERE conv=?3||':0:'||v.uid AND who=?2 AND self=0) LIMIT 3").all(id, ten, c.acc)); return { uid: l.length === 1 ? l[0].uid : '' }; },
    'GET nguoi': (q, s, u, b, sid) => { const g = k => u.searchParams.get(k) || '', a = acc(g('acc')), uid = g('uid'), nhom = g('nhom'); if (!/^-?\d{3,}$/.test(uid)) throw LOI(400, 'Không rõ người này'); chanKin(nhom, sid); return ttNguoi(a, uid, nhom); },
    'GET tt': async (q, s, u) => { const id = u.searchParams.get('id'); const n = nick[id?.split(':')[0]]; if (n?.napTV) await Promise.race([n.napTV(id), new Promise(r => setTimeout(r, 4000))]); return ttConv(id); },
    'POST go': (q, s, u, b) => { const c = kho.conv(b.id); if (c?.kind === 'tele') nick[c.acc].dangGo(c.id).catch(() => {}); return { ok: true }; },
    'GET online': async (q, s, u) => { const c = kho.conv(u.searchParams.get('id')), n = c?.type === 0 && nick[c.acc]; return { t: n?.api ? await n.truyCap(c.zid) : 0 }; },
    'GET goc': (q, s, u) => ({ r: kho.tinGoc(u.searchParams.get('id'), Number(u.searchParams.get('r'))) }),
    'GET suu': (q, s, u) => { const o = locSuu(u); if (o.loai === 'tin') throw LOI(400, 'Không có loại này'); const off = Number(u.searchParams.get('off')) || 0, ds = suu.ds(o, { off }); return { ds, het: ds.length < 60, ...(off || o.truoc ? {} : { dem: suu.dem(o), kieu: suu.loc(o, 'kieu') }) }; },
    'GET suu/loc': (q, s, u) => ({ ds: suu.loc(locSuu(u), u.searchParams.get('can')) }),
    'POST goi': async (q, s, u, b) => { const g = await suu.gom(b.r); return { n: g.F.length, thieu: g.thieu, tong: g.tong }; },
    'GET bang': async (q, s, u) => { const c = kho.conv(u.searchParams.get('id')); if (c?.type !== 1 || !nick[c.acc]) throw LOI(400, 'Nhóm này không có bảng tin trong app'); return { ds: await zl(nick[c.acc].bang(c.id)) }; },
    'GET gif': async (q, s, u) => { const n = nick[u.searchParams.get('acc')], tim = String(u.searchParams.get('q') || '').trim().slice(0, 60), tu = Math.min(600, Math.max(0, Number(u.searchParams.get('tu')) || 0)); if (!n?.timGif || !n.api?.mmGuiGif) throw LOI(400, 'Tài khoản này chưa gửi được ảnh động'); const k = await zl(n.timGif(tim, tu)), gan = tim || tu ? [] : kho.get('gif.gan') || []; hang.nhoGif([...gan, ...k.ds]); const ra = l => l.map(g => ({ id: g.id, w: g.w, h: g.h })); return { ds: ra(k.ds), con: k.con, gan: ra(gan) }; },
    'GET dan': async (q, s, u) => { const n = nick[u.searchParams.get('acc')]; if (!n) throw LOI(400, 'Tài khoản này không gửi được nhãn dán'); return { ds: await zl(n.timDan(String(u.searchParams.get('q') || 'xin chào').slice(0, 60))) }; },
    'POST conv': async (q, s, u, b) => { const c = kho.conv(b.id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); if (b.doc) { if (c.unread && (c.src === 'qr' || laBot(c.acc)) && (c.kind === 'tele' || kho.get('baoxem', false))) nick[c.acc]?.daXem(c.id, c.unread).catch(e => log(`[${c.acc}] báo đã xem: ${e.message}`)); kho.q('UPDATE conv SET unread=0 WHERE id=?').run(b.id); if (kho.get('gui', false)) nick[c.acc]?.daMo?.(c.id); } if (b.chuadoc) { kho.q('UPDATE conv SET unread=max(unread,1) WHERE id=?').run(b.id); const n = kho.get('gui', false) && c.type < 2 && nick[c.acc]; if (n?.chuaDoc && n.api) n.chuaDoc(c.id, true).catch(e => log(`[${c.acc}] dấu chưa đọc: ${e.message}`)); } if (typeof b.ai === 'boolean') kho.q('UPDATE conv SET ai=? WHERE id=?').run(b.ai ? 1 : 0, b.id); if (typeof b.xong === 'boolean') kho.q('UPDATE conv SET xong=? WHERE id=?').run(b.xong ? c.last_ts : 0, b.id); if ([1, 2, 3].includes(b.can)) kho.choTay(b.id, b.can);
      // Nick đang nối thì đặt luôn trên Zalo. Zalo 1 mà bot chưa mở cổng thì chỉ đặt trong app.
      const n = c.src === 'qr' || laBot(c.acc) ? nick[c.acc] : null;
      if (typeof b.ghim === 'boolean') { if (n) await zl(n.ghim(c.id, b.ghim)); kho.q('UPDATE conv SET ghim=? WHERE id=?').run(b.ghim ? Date.now() : 0, c.id); }
      if (Number.isInteger(b.tat) && b.tat >= -1 && b.tat <= 7 * 86400) { if (n) await zl(n.tatBao(c.id, b.tat)); kho.q('UPDATE conv SET tat=? WHERE id=?').run(b.tat > 0 ? Date.now() + b.tat * 1000 : b.tat, c.id); }
      if (typeof b.ten === 'string') { const t = b.ten.trim().slice(0, 60); if (!n || c.type !== 0 || !t) throw LOI(400, 'Không đổi tên ở đây được'); await zl(n.doiTen(c.id, t)); bao('nap'); }
      return { dem: kho.dem(), ghim: kho.conv(c.id).ghim, tat: dangTat(kho.conv(c.id).tat) }; },
    'POST cuhon': async (q, s, u, b) => { const c = kho.conv(b.id); if (!c || !nick[c.acc]) throw LOI(400, 'Cuộc trò chuyện này không lấy thêm được'); return nick[c.acc].cuHon(b.id); },
    'POST gui': (q, s, u, b) => hang.xep(String(b.id), b),
    'POST gui/huy': (q, s, u, b) => hang.huy(b.id), 'POST gui/lai': (q, s, u, b) => hang.lai(b.id), 'POST gui/bo': (q, s, u, b) => hang.bo(b.id), 'POST tailen/bo': (q, s, u, b) => hang.boKhuc(String(b.id || '')),
    'POST chuyen': (q, s, u, b) => chuyen([].concat(b.r || []).slice(0, 30), [...new Set([].concat(b.toi || []).map(String))].slice(0, 20)),
    'POST cx': async (q, s, u, b) => { if (b.icon && !CX[b.icon]) throw LOI(400, 'Không có cảm xúc này'); await zl(cuaTin(b.r).camXuc(b.r, b.icon || '')); return { ok: true }; },
    'POST thuhoi': async (q, s, u, b) => { await zl(cuaTin(b.r).thuHoi(b.r)); return { ok: true }; },
    'GET chat': () => ({ chat: kho.q('SELECT id,ts,role,text,src FROM chat ORDER BY id DESC LIMIT 60').all().reverse().map(c => ({ ...c, src: JSON.parse(c.src) })) }),
    'POST chat/xoa': () => { kho.q('DELETE FROM chat').run(); return { ok: true }; },
    'GET viec': (q, s, u) => { const d = u.searchParams.get('dong'); return { ds: d !== null ? viec.dong({ q: u.searchParams.get('q') || '' }) : viec.mo(), dem: viec.dem() }; },
    'POST viec/han': (q, s, u, b) => ({ cu: viec.han(b.ds) }),
    // Trích tin gốc của một việc: ai nói, lúc nào, nói gì
    // tin gốc theo số (r=1,2), hoặc 10 tin mới nhất của một cuộc trò chuyện (conv=…)
    'GET trich': (q, s, u) => {
      const COT = "SELECT m.r,m.conv,m.ts,m.self,m.who,m.kind,substr(m.text,1,600) text,substr(k.text,1,300) chu,json_extract(m.x,'$.name') tep,c.name ten,c.type,c.acc FROM msg m JOIN conv c ON c.id=m.conv LEFT JOIN chu k ON k.r=m.r WHERE m.kind<>'undo' AND", conv = u.searchParams.get('conv');
      if (conv) return { ds: kho.q(`${COT} m.conv=? ORDER BY m.ts DESC,m.r DESC LIMIT 10`).all(conv).reverse() };
      return { ds: (u.searchParams.get('r') || '').split(',').map(Number).filter(Number.isSafeInteger).slice(0, 12).flatMap(r => kho.q(`${COT} m.r=?`).get(r) || []) };
    },
    'POST viec': (q, s, u, b) => ({ v: viec.dat(b.id, b.st), dem: viec.dem() }),
    'POST nhac': async () => { if (!claude.co) throw LOI(400, 'Máy chủ chưa có Claude'); try { return await nhac(); } catch (e) { throw LOI(502, e.han ? 'Gói Claude đang chạm hạn mức, đợi hết giờ chờ rồi thử lại.' : `Trợ lý lỗi: ${e.message.slice(0, 200)}`); } },
    'POST set': (q, s, u, b) => { if (typeof b.gui === 'boolean') kho.set('gui', b.gui); if ([0, 5, 10].includes(b.guiCho)) kho.set('gui.cho', b.guiCho); if (typeof b.docanh === 'boolean') kho.set('docanh', b.docanh); if (typeof b.docthoai === 'boolean') kho.set('docthoai', b.docthoai); if (['vi', 'en', 'zh', 'ja', 'ko'].includes(b.sang)) kho.set('dichsang', b.sang); if (typeof b.baoxem === 'boolean') kho.set('baoxem', b.baoxem); if (['anh', 'chị', 'sếp', 'mày'].includes(b.goi)) kho.set('goi', b.goi); if (typeof b.nhacGio === 'string' && /^(|\d\d:\d\d)$/.test(b.nhacGio)) kho.set('nhac.gio', b.nhacGio); if (typeof b.locCho === 'boolean') kho.set('cho.ai', b.locCho); if (['claude-sonnet-5-6', 'claude-opus-5-6'].includes(b.ky)) kho.set('ai.ky', b.ky); if (b.acc && typeof b.ai === 'boolean') kho.q('UPDATE acc SET ai=? WHERE id=?').run(b.ai ? 1 : 0, acc(b.acc)); return trangThai(); },
    'POST zalo/qr': (q, s, u, b) => { if (laBot(b.acc)) throw LOI(400, 'Zalo 1 do bot zalo-tg giữ đăng nhập, không nối hay ngắt ở đây được'); const n = nick[b.acc]; if (!n) throw LOI(400, 'Tài khoản này không nối bằng QR'); if (b.hieu !== true) throw LOI(400, 'Cần đọc cảnh báo trước'); n.qr(); return { ok: true }; },
    'POST zalo/huy': (q, s, u, b) => { nick[b.acc]?.huyQR?.(); return { ok: true }; },
    'POST zalo/lai': async (q, s, u, b) => { if (laBot(b.acc)) throw LOI(400, 'Zalo 1 do bot zalo-tg giữ đăng nhập, không nối hay ngắt ở đây được'); const n = nick[b.acc]; if (!n) throw LOI(400, 'Không nối lại được'); n.dungLai(); n.tat = false; n.khoiDong(); return { ok: true }; },
    'POST zalo/cu': (q, s, u, b) => { const n = nick[b.acc]; if (b.thoi) { n?.thoiDB?.(); return { ok: true }; } if (!n?.api || !n.dongBo) throw LOI(400, 'Nick này chưa nối'); if (n.khongCu) throw LOI(400, 'Tin của Zalo 1 lấy từ bot, không lấy từ điện thoại'); n.dongBo(Math.min(3650, Math.max(1, Number(b.ngay) || 30))); return { ok: true }; },
    /* Telegram: đăng nhập, rồi kho dữ liệu */
    'POST tele/vao': (q, s, u, b) => {
      if (b.id || b.hash) { if (!/^\d{4,12}$/.test(b.id || '') || !/^[0-9a-f]{32}$/i.test(b.hash || '')) throw LOI(400, 'api_id là dãy số, api_hash là 32 ký tự. Chép lại đúng từ my.telegram.org.'); kho.set('tg.api', { id: String(b.id), hash: khoa.goi(String(b.hash)) }); }
      let id = b.acc; if (!id) id = kho.accs().find(a => a.kind === 'tele' && !a.src)?.id || themO('tele'); const n = nick[acc(id)]; if (!(n instanceof NickTele)) throw LOI(400, 'Ô này không phải Telegram'); if (!n.ung) throw LOI(400, 'Chưa có mã ứng dụng Telegram'); if (b.sdt && !/^\+?\d[\d\s.-]{7,18}$/.test(b.sdt)) throw LOI(400, 'Số điện thoại không đúng'); n.vaoTk({ sdt: b.sdt ? String(b.sdt).replace(/[^\d+]/g, '').replace(/^0/, '+84') : '' }).catch(e => log(`[${id}] ${e.message}`)); return { acc: id };
    },
    'GET tele/qr': (q, s, u) => { const n = nick[u.searchParams.get('acc')]; return n?.tt.st === 'qr' && n.tt.chu ? { qr: ve(n.tt.chu), het: n.tt.het, chu: n.tt.chu } : {}; },
    'POST tele/ma': (q, s, u, b) => { const n = nick[b.acc]; if (!(n instanceof NickTele)) throw LOI(400, 'Ô này không phải Telegram'); try { n.traLoi(String(b.v || '').slice(0, 300)); } catch (e) { throw LOI(400, e.message); } return { ok: true }; },
    'POST tele/huy': (q, s, u, b) => { const n = nick[b.acc]; if (n instanceof NickTele) n.huy(); return { ok: true }; },
    'POST luu/tao': async (q, s, u, b) => { await mkLai(q, b.mk); if (luu.co && b.moi !== true) throw LOI(409, 'Đã có kho rồi'); if (luu.cu && b.moi !== true) throw LOI(409, 'Tài khoản này có kho cũ'); const n = nickKho(b.acc); return luu.tao({ mk: String(b.mk), uid: n.uid, taoKenh: () => kenhCua.tao(n) }); },
    'POST luu/dung': async (q, s, u, b) => { await mkLai(q, b.mk); await luu.moKhoa(String(b.chu || '')); const l = Object.values(nick).filter(n => n instanceof NickTele); for (const n of l) await n.ngungNap(true); try { return await luu.dungLai({ chu: String(b.chu || ''), mk: String(b.mk), xongBang: uid => { for (const n of l) n.ngungNap(false); noiLai(uid); } }); } finally { for (const n of l) n.ngungNap(false); } },
    'POST luu/ma': async (q, s, u, b) => { await mkLai(q, b.mk); return luu.doiMa(String(b.mk)); },
    'POST luu/ngay': async () => { if (!luu.co) throw LOI(400, 'Chưa có kho'); luu.doi = 0; await luu.nhip(true); return luu.tt(); },
    'POST luu/tim': async () => { const n = nickKho(); luu.daTim = null; await luu.vao(id => new kenhCua(n, id), n.uid, { tim: () => kenhCua.tim(n) }); return luu.tt(); },
    'POST mail': async (q, s, u, b) => { const h = hop[b.acc]; if (!h) throw LOI(400, 'Không phải ô mail'); const kia = kho.accs().find(a => a.kind === 'mail' && a.id !== b.acc && a.src && a.who.toLowerCase() === String(b.user || '').trim().toLowerCase()); if (kia) throw LOI(400, `Hộp thư này đang nối ở ${kia.name} rồi`); try { if (b.hang === 'microsoft') await h.ms(b); else await h.noi(b); } catch (e) { throw LOI(400, e.authenticationFailed ? 'Máy chủ mail từ chối đăng nhập. Kiểm tra địa chỉ và mật khẩu ứng dụng.' : e.code === 'ENOTFOUND' ? 'Không tìm thấy máy chủ mail này. Để trống ô máy chủ thì app tự dò.' : ['ECONNREFUSED', 'ETIMEDOUT', 'CONNECT_TIMEOUT', 'EHOSTUNREACH'].includes(e.code) ? 'Máy chủ mail này không trả lời. Kiểm tra lại tên máy chủ, hoặc để trống để app tự dò.' : /CERT|SELF_SIGNED|VERIFY_LEAF/.test(e.code || '') ? 'Chứng chỉ bảo mật của máy chủ mail này không khớp tên hoặc hết hạn, nên app chưa gửi mật khẩu vào. Để trống ô máy chủ thì app tự dò tên đúng.' : String(e.message).slice(0, 300)); } return { ok: true }; },
    'POST mail/do': async (q, s, u, b) => { try { return await doMay(b.user, o.mailDo); } catch (e) { throw LOI(400, e.message); } },
    'POST acc': (q, s, u, b) => ({ id: themO(b.kind) }),
    'POST acc/bo': (q, s, u, b) => {
      const a = kho.accs().find(a => a.id === b.acc); if (!a || (a.kind !== 'tele' && Number(a.id.slice(1)) < 3)) throw LOI(400, 'Ô này có sẵn, không bỏ được'); if (a.src) throw LOI(400, 'Ngắt tài khoản này trước đã'); if (kho.q('SELECT 1 FROM msg m JOIN conv c ON c.id=m.conv WHERE c.acc=? LIMIT 1').get(a.id)) throw LOI(400, 'Ô này còn tin đã về nên giữ lại');
      (nick[a.id] || hop[a.id])?.dungLai(); delete nick[a.id]; delete hop[a.id]; kho.tx(() => { kho.q('DELETE FROM conv WHERE acc=?').run(a.id); kho.q('DELETE FROM acc WHERE id=?').run(a.id); }); baoTT(); return { ok: true };
    },
    'POST ngat': async (q, s, u, b) => { if (laBot(b.acc)) throw LOI(400, 'Zalo 1 do bot zalo-tg giữ đăng nhập, không nối hay ngắt ở đây được'); const x = nick[b.acc] || hop[b.acc]; if (!x) throw LOI(400, 'Không có tài khoản này'); const uid = x.uid; await x.ngat(); if (x instanceof NickTele) luu.ra(uid); return { ok: true }; },
    'GET day': () => ({ khoa: day.cap().cong }), 'POST day': (q, s, u, b, sid) => day.dang(sid, b.may, b.thu !== false), 'POST day/bo': (q, s, u, b) => day.bo(b.ep),
    'POST phien/bo': (q, s, u, b) => { if (!/^[0-9a-f]{16}$/.test(b.id || '')) throw LOI(400, 'Sai mã'); kho.q("DELETE FROM phien WHERE id LIKE ?").run(`${b.id}%`); soatNghe(); return { ok: true }; },
    'POST lop2/tao': async (q, s, u, b) => { await mkLai(q, b.mk); return cua.tao(); }, 'POST lop2/bat': async (q, s, u, b) => { const r = await cua.bat(b.ma); soatNghe(); baoTT(); return r; }, 'POST lop2/tat': async (q, s, u, b) => { await mkLai(q, b.mk); cua.tat(); soatNghe(); baoTT(); return { ok: true }; },
    'POST matkhau': async (q, s, u, b, sid) => { await mkLai(q, b.cu); if (String(b.moi || '').length < 8) throw LOI(400, 'Mật khẩu mới cần ít nhất 8 ký tự'); kho.set('mk', await bam(String(b.moi))); luu.theoMk(String(b.moi)).catch(e => log(`[lưu] ${e.message}`)); kho.q('DELETE FROM phien WHERE id<>?').run(sid); soatNghe(); return { ok: true }; },
    ...loiThem({ kho, nick, so, hang, soi, zl, bat: choGui, bao, nhan, xoaApp }),
    /* Ghi âm cuộc gọi */
    'GET ghi': () => ({ ds: ghi.ds() }), 'GET ghi/gan': (q, s, u) => { const g = ghi.dong(u.searchParams.get('g')); if (!g) throw LOI(404, 'Không có bản ghi này'); return { ds: ghi.gan2(g) }; },
    'POST ghi/ghep': (q, s, u, b) => { const g = ghi.dong(b.g); if (!g) throw LOI(404, 'Không có bản ghi này'); return ghi.gan(g, b.r); }, 'POST ghi/go': (q, s, u, b) => ghi.go(Number(b.r), Number(b.i) || 0), 'POST ghi/chu': (q, s, u, b) => ghi.yeuCau(Number(b.r)),
    'POST ghi/xoa': (q, s, u, b) => ghi.xoa(b.g ? ghi.dong(b.g) : ghi.cua(b.r).find(g => g.i === (Number(b.i) || 0))),
    'POST ghi/may': async (q, s, u, b) => { await mkLai(q, b.mk); const r = ghi.themMay(b.ten, b.acc); return { ...r, noi: Buffer.from(JSON.stringify({ u: cua.mien ? `https://${cua.mien}` : 'http://localhost:8787', m: r.ma })).toString('base64url') }; }, 'POST ghi/may/bo': (q, s, u, b) => ghi.boMay(b.id),
    'GET cuocgoi': () => ({ c: cuoc.tt() }), 'POST cuocgoi/di': (q, s, u, b, sid) => cuoc.di(String(b.conv || ''), sid), 'POST cuocgoi/vao': (q, s, u, b, sid) => cuoc.vao(b.so, sid), 'POST cuocgoi/tat': (q, s, u, b) => cuoc.tat1(b.so), 'POST cuocgoi/mic': (q, s, u, b) => cuoc.camMic(b.so, b.tat === true), 'POST cuocgoi/ghi': (q, s, u, b) => cuoc.ghiAm(b.so, b.bat === true),
    'POST ghi/set': (q, s, u, b) => { if (typeof b.app === 'boolean') kho.set('goi.ghi', b.app); if (typeof b.chuong === 'boolean') kho.set('goi.nhan', b.chuong); if (typeof b.chu === 'boolean') kho.set('ghi.chu', b.chu); if (typeof b.vps === 'boolean') kho.set('ghi.vps', b.vps); if ([0, 30, 90, 180, 365].includes(b.giu)) kho.set('ghi.giu', b.giu); baoTT(); return ghi.tt(); },
    'POST ra': (q, s, u, b, sid) => { kho.q('DELETE FROM phien WHERE id=?').run(sid); soatNghe(); s.setHeader('set-cookie', 'mm=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'); return { ok: true }; },
  };
  const than = q => new Promise((ok, ko) => { let n = 0; const h = setTimeout(() => { ko(LOI(408, 'Gửi quá chậm')); q.destroy(); }, 30_000); const c = []; q.on('data', d => { n += d.length; if (n > 1e5) { ko(LOI(413, 'Quá lớn')); q.destroy(); } else c.push(d); }).on('close', () => clearTimeout(h)).on('end', () => { try { ok(c.length ? JSON.parse(Buffer.concat(c).toString('utf8')) : {}); } catch { ko(LOI(400, 'Sai dạng')); } }).on('error', ko); });
  const ra = (s, st, o) => { const b = Buffer.from(JSON.stringify(o)); s.writeHead(st, { 'content-type': KIEU['.json'], 'content-length': b.length, 'cache-control': 'no-store' }); s.end(b); };

  /** Loại xem được ngay trong app. Thư hay ghi kiểu chung chung nên phải xem cả đuôi tệp. */
  const laPdf = p => { const f = fs.openSync(p, 'r'), b = Buffer.alloc(1024); try { fs.readSync(f, b, 0, 1024, 0); } finally { fs.closeSync(f); } return b.includes('%PDF'); };
  const kieuTep = f => { const t = XEM.test(f.mime || '') ? f.mime : XEM.test(mimeOf(f.name || '')) ? mimeOf(f.name || '') : ''; return t === 'application/pdf' && /\.(?!pdf$)[a-z\d]{2,5}$/i.test(f.name || '') && !laPdf(f.path) ? '' : t; }, DANG = Symbol('đang lấy'); // có thư ghi hoá đơn .xml là PDF
  const guiTep = async (q, s, u, m) => {
    const r = Number(m[1]), i = Number(m[2] || 0), k = `${r}:${i}`, co = u.searchParams.get('co');
    const lay = async () => { const f = await tep.lay(r, i); if (f) return f; const t = tep.dong(r, i); return t?.st === 'lon' && t.size <= TO_NHAT ? tep.lay(r, i) : null; }; // lượt tải nền đang chạy chỉ nhận tệp nhỏ, nên hỏi lại lần nữa với mức đầy đủ
    let f; if (co === null) f = await lay(); else { // màn hình hỏi: có chưa, đang lấy tới đâu. co=1 là hỏi tiếp, lần lấy trước vừa hỏng thì báo luôn chứ không lấy lại từ đầu
      const c = tep.cuoi.get(k); if (co === '1' && !tep.dangLay(r, i) && c && Date.now() - c.luc < 6e4) throw c.e; const p = lay(); p.catch(() => {}); f = await Promise.race([p, new Promise(x => setTimeout(() => x(DANG), o.choTep ?? 1200).unref?.())]); if (f === DANG) return ra(s, 202, { dang: true, ...tep.dangLay(r, i) });
    }
    if (!f) throw LOI(404, suu.lyDo(r, i)); const loai = kieuTep(f), name = (f.name || 'tep').replace(/[\r\n"]/g, '');
    if (co !== null) return ra(s, 200, { ok: true, xem: loai === 'application/pdf' ? 'pdf' : loai.split('/')[0], ten: name, size: f.size, ban: tep.thay.get(k) });
    const tho = u.searchParams.has('x'), mime = !tho && loai || 'application/octet-stream', tai = u.searchParams.has('dl') || (!tho && !loai); // x: cho trình xem PDF của app đọc, không để lộ là PDF kẻo chương trình tải tệp trên máy giành mất
    const h = { 'content-type': mime, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=604800', ...(tho ? {} : { 'content-disposition': `${tai ? 'attachment' : 'inline'}; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}` }) }; return guiKhuc(q, s, f.path, h);
  };
  /** Gửi một tệp, chỉ khúc trình duyệt xin nếu nó xin khúc (tua nhạc, video) */
  const guiKhuc = (q, s, p, h) => {
    const st = fs.statSync(p), g = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
    if (g && (g[1] || g[2])) { const a = g[1] ? Number(g[1]) : Math.max(0, st.size - Number(g[2])), z = g[1] && g[2] ? Math.min(Number(g[2]), st.size - 1) : st.size - 1; if (a > z || a >= st.size) { s.writeHead(416, { 'content-range': `bytes */${st.size}` }); return s.end(); } s.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${st.size}`, 'content-length': z - a + 1 }); return fs.createReadStream(p, { start: a, end: z }).on('error', () => s.destroy()).pipe(s); }
    s.writeHead(200, { ...h, 'content-length': st.size }); fs.createReadStream(p).on('error', () => s.destroy()).pipe(s);
  };
  /** Trình xem PDF của Mozilla (pdfjs-dist), chỉ đưa ra đúng những thư mục nó cần. Phần giải mã ảnh quét chạy bằng WebAssembly trong luồng riêng nên chỉ luồng đó được phép. */
  const PDFJS = path.join(GOC, 'node_modules', 'pdfjs-dist'), guiPdfjs = (q, s, f) => {
    const d = path.join(PDFJS, f); if (!/^(legacy\/(build|web)(\/images)?|cmaps|standard_fonts|wasm|iccs)\/[\w-][\w.-]*$/.test(f) || !fs.existsSync(d)) throw LOI(404, 'Không có'); const st = fs.statSync(d), et = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
    if (/worker/.test(f)) s.setHeader('content-security-policy', `${CSP.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")}`); if (q.headers['if-none-match'] === et) { s.writeHead(304); return s.end(); }
    s.writeHead(200, { 'content-type': { '.mjs': KIEU['.js'], '.wasm': 'application/wasm' }[path.extname(d)] || KIEU[path.extname(d)] || 'application/octet-stream', 'content-length': st.size, etag: et, 'cache-control': 'public, max-age=86400' }); fs.createReadStream(d).pipe(s);
  };
  const hoi = async (q, s, b) => {
    const c = String(b.q || '').trim().slice(0, 2000); if (!c) throw LOI(400, 'Chưa có câu hỏi'); const cv = b.conv ? kho.conv(String(b.conv)) : null; if (b.conv && !cv) throw LOI(404, 'Không có cuộc trò chuyện này'); if (cv && !(cv.ai && cv.aai)) throw LOI(403, 'Đang không cho trợ lý đọc cuộc trò chuyện này.'); if (!claude.co) throw LOI(400, 'Máy chủ chưa có Claude');
    s.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); const A = new AbortController(); s.on('close', () => A.abort());
    const day = (t, d) => { if (!s.writableEnded) s.write(`data: ${JSON.stringify({ t, d })}\n\n`); };
    try { await tro.tra(c, { ra: day, signal: A.signal, conv: cv, tom: !!b.tom }); } catch (e) { log(`[trợ lý] ${e.message}`); day('loi', e.han ? 'Gói Claude đang chạm hạn mức, đợi hết giờ chờ rồi hỏi lại.' : 'Em chưa trả lời được, hỏi lại giúp em.'); } s.end();
  };

  const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
  const sv = http.createServer(async (q, s) => {
    s.setHeader('x-content-type-options', 'nosniff'); s.setHeader('referrer-policy', 'no-referrer'); s.setHeader('content-security-policy', CSP); s.setHeader('cross-origin-resource-policy', 'same-origin'); s.setHeader('x-robots-tag', 'noindex, nofollow'); if (q.headers['x-forwarded-proto'] === 'https') s.setHeader('strict-transport-security', 'max-age=31536000');
    try {
      if (!cua.nhan(q)) throw LOI(421, 'Sai địa chỉ');
      const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname);
      if (p.startsWith('/api/') || /^\/[fastuvgh]\//.test(p)) {
        const post = q.method === 'POST'; if (!post && q.method !== 'GET') throw LOI(405, 'Không hỗ trợ'); if (post && (q.headers['x-mm'] !== '1' || !(['/api/tailen', '/api/maytinh/khuc'].includes(p) ? /^application\/octet-stream/ : /^application\/json/).test(q.headers['content-type'] || ''))) throw LOI(403, 'Yêu cầu không hợp lệ');
        if (post && p.startsWith('/api/maytinh/')) return ra(s, 200, await ghi.cuaMay(p.slice(13), q, u, than)); // chương trình ghi âm trên máy tính, có mã riêng
        const k = p.slice(5), sid = phien(q);
        if (p === '/api/vao' && !post) return ra(s, 200, { co: !!kho.get('mk'), vao: !!sid, khoa: cua.ngoai(q) && !cua.lop2 });
        if (p === '/api/vao') {
          const bb = await than(q), r = await cua.vao(q, bb); if (r.ma) return ra(s, 200, r); luu.theoMk(String(bb.mk || '')).catch(e => log(`[lưu] ${e.message}`)); moPhien(q, s); if (r.ngoai) maLa(`${tenMay(q.headers['user-agent'])} vừa đăng nhập từ ngoài.`, 'Không phải bạn thì vào Cài đặt, đăng xuất máy đó rồi đổi mật khẩu.'); return ra(s, 200, { ok: true });
        }
        if (!sid) throw LOI(401, 'Cần đăng nhập');
        const gh = /^\/h\/([0-9a-f-]{36})$/.exec(p); if (gh) { const g = ghi.dong(gh[1]); if (g?.st !== 'cho' || !fs.existsSync(g.path)) throw LOI(404, 'Không có bản ghi này'); return guiKhuc(q, s, g.path, { 'content-type': g.path.endsWith('.wav') ? 'audio/wav' : 'audio/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, no-cache' }); }
        const m = /^\/f\/(\d+)(?:\/(\d+))?$/.exec(p); if (m) return await guiTep(q, s, u, m);
        const h = /^\/a\/([zt]\d:[ugqb]:-?\d+)$/.exec(p); if (h) { const f = await tep.layAnh(h[1]); if (!f) throw LOI(404, 'Chưa có ảnh'); const b = await fs.promises.readFile(f.path); s.writeHead(200, { 'content-type': f.mime, 'content-length': b.length, 'cache-control': u.searchParams.has('v') ? 'private, max-age=2592000, immutable' : 'private, no-cache' }); return s.end(b); }
        const gi = /^\/g\/([\w-]{1,80})$/.exec(p); if (gi) { const g = hang.timGif(gi[1]), f = g && await tep.layGif(g).catch(() => null); if (!f) throw LOI(404, 'Không có ảnh này'); s.writeHead(200, { 'content-type': f.mime, 'content-length': f.b.length, 'cache-control': 'private, max-age=604800' }); return s.end(f.b); }
        const dn = /^\/s\/(\d{1,12})$/.exec(p); if (dn) { const f = await tep.layDan(dn[1]); if (!f) throw LOI(404, 'Không có nhãn dán này'); const b = await fs.promises.readFile(f); s.writeHead(200, { 'content-type': 'image/png', 'content-length': b.length, 'cache-control': 'private, max-age=31536000, immutable' }); return s.end(b); }
        const tn = /^\/t\/(\d+)$/.exec(p); if (tn) { const f = await suu.nho(Number(tn[1])); if (!f) throw LOI(404, 'Không còn ảnh này'); const b = await fs.promises.readFile(f); s.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': b.length, 'cache-control': 'private, max-age=2592000' }); return s.end(b); }
        const vn = /^\/v\/(\d+)$/.exec(p); if (vn) { const f = await suu.vua(Number(vn[1])); if (!f) return await guiTep(q, s, u, vn); const b = await fs.promises.readFile(f); s.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': b.length, 'cache-control': 'private, max-age=2592000' }); return s.end(b); }
        const ug = /^\/u\/([0-9a-f]{24})$/.exec(p); if (ug) { const f = hang.tep(ug[1]); if (!f?.anh) throw LOI(404, 'Không có'); s.writeHead(200, { 'content-type': { '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }[path.extname(f.name)] || 'image/jpeg', 'content-length': f.size, 'cache-control': 'private, max-age=3600' }); return fs.createReadStream(f.path).on('error', () => s.destroy()).pipe(s); }
        if (k === 'tailen' && post) { const g = x => u.searchParams.get(x) || ''; return ra(s, 200, g('id') || g('tong') ? await hang.nhanKhuc(q, { ten: g('ten'), tong: g('tong'), id: g('id'), tu: g('tu') }) : await hang.nhan(q, g('ten'))); }
        if (k === 'goi' && !post) return await suu.goi((u.searchParams.get('r') || '').split(','), s, u.searchParams.get('ten') || undefined);
        if (k === 'nghe') { s.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); s.write('retry: 3000\n\n'); s.phien = sid; const nen = u.searchParams.get('nen') === '1', o1 = nen ? ngheNen : nghe; o1.add(s); const t = setInterval(() => { soatNghe(); s.write(': \n\n'); }, nen ? 120_000 : 25_000); s.on('close', () => { clearInterval(t); o1.delete(s); }); return; }
        const b = post ? await than(q) : {}; if (k === 'hoi' && post) { chanKin(b.conv, sid); return await hoi(q, s, b); }
        const f = API[`${q.method} ${k}`]; if (!f) throw LOI(404, 'Không có'); for (const id of [u.searchParams.get('id'), u.searchParams.get('conv'), b.id, b.conv]) if (typeof id === 'string') chanKin(id, sid); return ra(s, 200, await f(q, s, u, b, sid) ?? {});
      }
      if (p.startsWith('/pdfjs/')) return guiPdfjs(q, s, p.slice(7));
      const f = p === '/' ? 'index.html' : p.slice(1); if (!/^[\w-]+(\/[\w.-]+)?\.?[\w-]*\.[a-z0-9]+$/i.test(f) || f.includes('..')) throw LOI(404, 'Không có');
      const d = path.join(GOC, 'public', f); if (!fs.existsSync(d)) throw LOI(404, 'Không có'); const st = fs.statSync(d), et = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
      if (q.headers['if-none-match'] === et) { s.writeHead(304); return s.end(); } s.writeHead(200, { 'content-type': KIEU[path.extname(d)] || 'application/octet-stream', 'content-length': st.size, etag: et, 'cache-control': f.startsWith('font/') ? 'max-age=31536000, immutable' : 'no-cache' }); fs.createReadStream(d).pipe(s);
    } catch (e) { if (!e.st && e.code !== 'ERR_STREAM_PREMATURE_CLOSE' /* trình duyệt ngắt giữa chừng, bên đó tự gửi lại */) log(`[lỗi] ${q.method} ${q.url?.split('?')[0]} ${e.stack || e}`); if (!s.headersSent) ra(s, e.st || 500, { loi: e.st ? e.message : 'Máy chủ gặp lỗi, thử lại.' }); else s.destroy(); }
  });
  /* Đường tiếng của cuộc gọi trong app. Trình duyệt không tự chặn trang lạ mở WebSocket nên phải xét nơi gọi tới. */
  sv.on('upgrade', (q, sock, dau) => {
    const thoi = st => { sock.end(`HTTP/1.1 ${st} ${http.STATUS_CODES[st] || 'Loi'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }; sock.on('error', () => {});
    try { const u = new URL(q.url, 'http://x'), sid = cua.nhan(q) ? phien(q) : null; let noi = ''; try { noi = new URL(q.headers.origin).host; } catch { /* không có nơi gọi */ } if (u.pathname !== '/tieng') return thoi(404); if (noi !== q.headers.host) return thoi(403); if (!sid) return thoi(401); cuoc.noiWs(q, sock, dau, sid, u.searchParams.get('ma') || '').catch(e => { if (!e.st) log(`[gọi] nối tiếng: ${e.message}`); if (!sock.destroyed) thoi(e.st || 500); }); } catch { thoi(400); }
  });
  sv.requestTimeout = 0; await new Promise((ok, ko) => sv.once('error', ko).listen(PORT, '127.0.0.1', ok)); log(`Một mối chạy ở http://127.0.0.1:${sv.address().port}, dữ liệu ${DATA}`);
  viec.vaNhac(); moiLuc(() => choTL.xet(nghe.size ? 10 : 60), o.nhip ? 300 : 6e4); const xong = chayNguon().catch(e => { nhap.st = 'loi'; nhap.loi = e.message; log(`[nguồn] ${e.stack}`); });
  if (o.nhip && !o.cho) choTL.tat = true; else xong.then(() => choTL.het()); // chạy thử thì chỉ bật khi bài thử cần
  const tat = async () => { choTL.tat = true; clearTimeout(gom); hen.forEach(clearInterval); hang.tat(); luu.dung = true; tep.dung = true; suu.dung = true; soi.dung = true; ghi.tat(); day.dung = true; await cuoc.tat(); may.dong(); if (tele) { tele.dung = true; await tele.dong?.(); } for (const x of new Set([...Object.values(nick), ...Object.values(hop), ...(cau ? [cau] : [])])) x.dungLai(); for (const r of [...nghe, ...ngheNen]) r.end(); await xong; await new Promise(r => { sv.close(r); sv.closeAllConnections(); }); luu.tat(); try { bot?.db?.close(); } catch { /* đã đóng */ } kho.close(); };
  return { port: sv.address().port, choTL, ghi, cuoc, suu, viec, kho, so, day, cua, soi, may, hang, bot, tele, tep, tro, nick, hop, luu, tat, xong };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = await dung(); let r = false;
  for (const g of ['SIGTERM', 'SIGINT']) process.on(g, () => { if (r) return; r = true; setTimeout(() => process.exit(0), 5000).unref(); a.tat().then(() => process.exit(0), () => process.exit(1)); });
  process.on('unhandledRejection', e => console.error('[bỏ sót]', e?.stack || e));
}
