// Một mối: máy chủ. Chỉ nghe trên 127.0.0.1, vào từ ngoài qua đường hầm SSH.
import http from 'node:http';
import net from 'node:net';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Kho, dangTat } from './lib/kho.mjs';
import { Khoa, bam, ma, dau } from './lib/khoa.mjs';
import { Cua, qr as ve } from './lib/cua.mjs';
import { mimeOf, NguonBot } from './lib/bot.mjs';
import { Tele, docEnv } from './lib/tele.mjs';
import { Tep, TO_NHAT } from './lib/tep.mjs';
import { KhoDan, kieu as KIEUHINH } from './lib/dan.mjs';
import { LOAI, Suu, doan } from './lib/suu.mjs';
import { TimMuc } from './lib/tim-muc.mjs';
import { KHOA } from './lib/ten.mjs';
import { GopTin } from './lib/gop-tin.mjs';
import { BoAcc } from './lib/bo-acc.mjs';
import { NickZaloHet } from './lib/zalo-het.mjs';
import { Goi } from './lib/goi.mjs';
import { NickCau } from './lib/cau.mjs';
import { NickTele } from './lib/tg.mjs';
import { dsTM, trongTM } from './lib/thu-muc.mjs';
import { NickBot } from './lib/tg-bot.mjs';
import { NickKenh } from './lib/tg-kenh.mjs';
import { CauMess, NickMess, docCookie, docMay, thieuCookie } from './lib/mess.mjs';
import { CauWx, NickWx } from './lib/wechat.mjs';
import { KenhTele, Luu } from './lib/luu.mjs';
import { HopMail, doMay } from './lib/mail.mjs';
import { GocThu } from './lib/goc-thu.mjs';
import { Thu } from './lib/thu.mjs';
import { TruyCap } from './lib/truycap.mjs';
import { Claude, LUAT, TroLy } from './lib/ai.mjs';
import { ChoTraLoi } from './lib/cho.mjs';
import { BAN as BAN_XET, TuXong } from './lib/tu-xong.mjs';
import { TheZalo } from './lib/the-zalo.mjs';
import { HangGui, LON, NANG, NHIEU, TOI_DA as TEP_DA } from './lib/gui.mjs';
import { So } from './lib/so.mjs';
import { Viec } from './lib/viec.mjs';
import { May } from './lib/may.mjs';
import { Soi } from './lib/soi.mjs';
import { Ghi } from './lib/ghi.mjs';
import { NhanTin } from './lib/nhantin.mjs';
import { Day } from './lib/day.mjs';
import { loiThem } from './lib/them.mjs';
import { CapNhat } from './lib/capnhat.mjs';
import { Nhan } from './lib/nhan.mjs';
import { BanDoc } from './lib/bandoc.mjs';
import { dungThieu } from './lib/thieu.mjs';
import { CX, docTin, gio, mot } from './lib/norm.mjs';
import { Kem } from './lib/kem.mjs';
import { DAI } from './public/tach.js';
import { doiMa, doiMaKieu } from './public/bieu.js';

const GOC = path.dirname(fileURLToPath(import.meta.url));
/** Mã của bộ giao diện đang chạy, đổi khi bất kỳ tệp nào trong public đổi. Trang đang mở so mã này để biết mình đã cũ (public/banmoi.js). */
const BAN = (() => { const h = createHash('sha256'), P = path.join(GOC, 'public'); for (const f of fs.readdirSync(P, { recursive: true }).sort()) { const d = path.join(P, f); if (!/^font/.test(f) && fs.statSync(d).isFile()) h.update(f).update(fs.readFileSync(d)); } return h.digest('hex').slice(0, 12); })();
const NGAY = 864e5, homSau = () => (Math.floor((Date.now() + 7 * 36e5) / NGAY) + 1) * NGAY - 7 * 36e5; // 0 giờ ngày mai, giờ Việt Nam
const KIND = { chu: ['text'], anh: ['photo', 'video'], tep: ['file', 'mail'], link: ['link'], thoai: ['voice'] };
/** Mỗi loại nối tối đa bấy nhiêu tài khoản, muốn nhiều hơn thì đổi số này */
const TOI_DA = 5, LOAI_TK = { zalo: ['z', 'Zalo'], mail: ['m', 'Mail'], tele: ['t', 'Telegram'], mess: ['f', 'Messenger'], wx: ['w', 'WeChat'] };
// Node chỉ đợi 250 ms cho mỗi địa chỉ rồi bỏ, mà từ máy chủ nối tới Telegram mất gần nửa giây. Để vậy thì lần nào cũng báo hết giờ.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
const LOI = (st, m) => Object.assign(new Error(m), { st }), DA_CAT = 'Tài khoản của cuộc trò chuyện này đã xoá khỏi danh sách. Vào Cài đặt, mục Tài khoản, bấm Đưa lại để xem tiếp.';
const KIEU = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav', '.png': 'image/png' };
const XEM = /^(image\/(jpeg|png|webp|gif|bmp)|video\/(mp4|webm|quicktime)|audio\/(aac|mp4|mpeg|ogg|wav)|application\/pdf)$/;

export async function dung(o = {}) {
  const DATA = o.data || process.env.MM_DATA || path.join(GOC, 'data'), PORT = o.port ?? Number(process.env.MM_PORT || 8787), BOT = o.bot ?? process.env.MM_BOT ?? '', log = o.log || ((...a) => console.log(new Date().toLocaleString('sv', { timeZone: 'Asia/Ho_Chi_Minh' }), ...a));
  const kho = new Kho(DATA), khoa = new Khoa(DATA), luu = new Luu({ kho, khoa, dir: DATA, log, bao: () => baoTT(), ...(o.luu || {}) }), tep = new Tep({ kho, dir: path.join(DATA, 'tep'), log, ...(o.tep || {}) }), suu = new Suu({ kho, tep, dir: path.join(DATA, 'nho'), log });
  const gop = new GopTin({ kho, dir: path.join(DATA, 'truoc-gop'), tep: path.join(DATA, 'tep'), nho: path.join(DATA, 'nho'), ban: r => !!tep.dangLay(r), traCho: 'z1:', tra: BOT ? id => { if (!dungBot) return null; try { return bot.quote(id.slice(3)); } catch { return null; } } : null, log }), gopTin = (acc, het) => gop.chay(acc, { het }).catch(e => log(`[gộp] ${e.stack || e.message}`)); kho.on('cuxong', acc => gopTin(acc, true)); const henTrung = {}; kho.on('trung', acc => { for (const [k, ms] of [[0, 3000], [1, 6e5]]) { clearTimeout(henTrung[acc + k]); (henTrung[acc + k] = setTimeout(() => kho.db.isOpen && gopTin(acc), o.nhip || ms)).unref(); } }); /* gộp hai lần vì dòng cuối bảng phải chừa lại, tới lượt sau đã có tin mới hơn */
  luu.tep = tep; tep.luu = luu; luu.anhNho = (r, k) => suu.truocXoa(r, k); luu.hinhNho = r => suu.hinh(r); const tuTai = n => n instanceof NickTele || n instanceof NickMess || n instanceof NickWx; /* nguồn tự tải tệp của mình, không đi qua một địa chỉ web */ tep.nguon = a => (tuTai(nick[a]) ? nick[a] : null); tep.nghi = () => Object.values(nick).filter(n => tuTai(n) && !n.san).map(n => n.acc);
  const daThoi = new Set(kho.get('acc.thoi') || []); /* ô có sẵn mà người dùng đã bỏ thì không mở lại, xem lib/bo-acc.mjs */ for (const id of daThoi) kho.q("DELETE FROM acc WHERE id=? AND src='' AND NOT EXISTS (SELECT 1 FROM conv WHERE conv.acc=acc.id)").run(id);
  for (const [id, kind, name] of [['z1', 'zalo', 'Zalo 1'], ['z2', 'zalo', 'Zalo 2'], ['m1', 'mail', 'Mail 1'], ['m2', 'mail', 'Mail 2']]) if (!daThoi.has(id) || (id === 'z1' && BOT)) kho.q('INSERT INTO acc(id,kind,name) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING').run(id, kind, name);

  /* ---- báo ra màn hình ---- */
  const nghe = new Set(), ngheNen = new Set() /* app cài chạy nền, chỉ chờ cuộc gọi và giờ nhắc, không tính là có người đang xem */, NEN = new Set(['cuocgoi', 'nhacviec']), bao = (t, d = {}) => { const s = `event: ${t}\ndata: ${JSON.stringify(d)}\n\n`; for (const r of nghe) r.write(s); if (NEN.has(t)) for (const r of ngheNen) r.write(s); };
  /** Máy bị đăng xuất, đổi mật khẩu hay tắt mã 2 lớp thì đường báo tin đang mở của nó phải đứt ngay, không thì máy mất vẫn đọc được tin mới */
  const soatNghe = () => { for (const r of [...nghe, ...ngheNen]) if (!kho.q('SELECT 1 FROM phien WHERE id=?').get(r.phien)) r.end(); };
  let gom = null, moiVe = []; const bat = new Set(); kho.on('tin', e => { bat.add(e.conv); if (!e.ht && moiVe.length < 50) moiVe.push(e.r); gom ??= setTimeout(() => { bao('tin', { convs: [...bat], moi: tinBao(moiVe) }); bat.clear(); moiVe = []; gom = null; }, 250); });
  // Nội dung để trình duyệt báo tin mới: bỏ tin của mình, cuộc trò chuyện đã tắt thông báo thì chỉ báo khi có nhắc tên
  const tinBao = rs => rs.map(r => kho.q("SELECT m.conv,m.who,m.self,m.kind,m.text,m.ts,json_extract(m.x,'$.im') im,c.name,c.type,c.tat,c.quiet,c.goi,c.kin FROM msg m JOIN conv c ON c.id=m.conv WHERE m.r=?").get(r)).filter(m => m && !m.self && !m.im /* người gửi chọn không báo (Messenger) */ && m.kind !== 'undo' && (m.goi === m.ts || (!dangTat(m.tat) && !m.quiet))).map(m => (m.kin ? { conv: '', ten: 'Trò chuyện đã ẩn', ai: '', chu: 'Có tin mới', goi: false } : { conv: m.conv, ten: m.name, ai: m.type === 1 && m.who !== m.name ? m.who : '', chu: kho.ng.chuHien(m.conv, mot(m)).slice(0, 200), goi: m.goi === m.ts }));
  kho.on('sua', e => bao('sua', { conv: e.conv, r: e.r }));
  // Người kia gửi được chữ theo đường thường thì cuộc đó hết mã hoá. Nick đang nhận tin mã hoá thì tin mở ra cũng là chữ nên không xét.
  kho.on('tin', e => { const [a, t, zid] = e.conv.split(':'), k = t === '0' && nick[a]?.kin; if (!k || k.muc >= 2 || !k.coKin(zid)) return; const m = kho.q('SELECT self,kind,ts FROM msg WHERE r=?').get(e.r); if (m && !m.self && m.kind === 'text') k.tinThuongVe(zid, m.ts); });
  kho.on('viec', () => bao('viec')); kho.on('nap', () => bao('nap'));
  // Chỗ nào làm app đứng thì ghi lại, để biết đường sửa trước khi có người thấy lag
  kho.on('cham', e => log(`[chậm] ${Math.round(e.ms)} ms: ${e.sql}`));
  let boAcc = null; const baoTT = () => { if (kho.db.isOpen && !kho.db.isTransaction) boAcc?.soat(); bao('tt'); };

  /* ---- nguồn ---- */
  const env = BOT ? docEnv(path.join(BOT, '.env')) : {}, bot = BOT ? new NguonBot({ kho, dir: BOT, nhom: env.TG_GROUP_ID, log }) : null, coBot = !!bot?.co, dungBot = coBot;
  const tele = o.tele !== undefined ? o.tele : (BOT ? new Tele({ kho, env, log }) : null); if (tele?.co) tep.tele = tele;
  const nick = {}, hop = {}, thieu = dungThieu({ kho, nick }), may = o.may || new May({ mau: process.env.MM_MAU || path.join(DATA, 'mau'), whisper: process.env.MM_WHISPER || (BOT ? path.join(BOT, 'tools', 'whisper') : ''), log });
  const khoDan = new KhoDan({ kho, tep, nick: () => nick, dir: path.join(DATA, 'dan'), log, ...(o.dan || {}) }); // nhãn dán Zalo và Telegram
  const gocThu = new GocThu({ kho, hop, dir: path.join(DATA, 'nho', 'thu'), log, ...(o.gocThu || {}) });
  const cauMess = new CauMess({ kho, khoa, dir: path.join(DATA, 'mess'), bin: process.env.MM_MESS || ['cau-mess', `cau-mess-${process.arch === 'x64' ? 'amd64' : process.arch}`].map(f => path.join(GOC, 'mess', f)).find((f, i) => i || fs.existsSync(f)), pcTep: path.join(DATA, 'mess-pc.json'), log, ...(o.mess || {}) }); // chương trình nối Messenger chạy riêng, chỉ mở khi có tài khoản
  const cauWx = new CauWx({ kho, dir: path.join(DATA, 'wechat'), log, ...(o.wx || {}) }); // chương trình nối WeChat chạy trên PC của chủ, app chỉ hỏi nó qua đường hầm
  /** Mở một ô tài khoản. Zalo 1 mà bot đang giữ thì nhờ bot làm hộ, và chỉ có mặt trong danh sách nick khi bot đã mở cổng (lib/cau.mjs). */
  let cau = null; const laBot = a => a === 'z1' && dungBot;
  const dayNick = (t, d) => { if (t === 'truycap') return truy.dat(d.conv, d); if (t === 'go' && d.conv?.[3] === '0') truy.vua(d.conv); bao(t, d); };
  const moO = a => { if (a.kind === 'zalo') { const t = { may, kho, khoa, acc: a.id, log, tep, bao: baoTT, day: dayNick, tuyKin: o.kin }; if (a.id === 'z1' && dungBot) cau = new NickCau({ ...t, bot, cong: o.cong, san: () => { nick.z1 = cau; baoTT(); bao('nap'); } }); else nick[a.id] = new NickZaloHet({ ...t, khiVao: api => cuoc.gan(a.id, api, nick[a.id].uid), ...(o.zalo ? { thu: o.zalo } : {}) }); } if (a.kind === 'mail') hop[a.id] = new HopMail({ kho, khoa, acc: a.id, tep, log, bao: baoTT, soThu: () => thu, goc: gocThu, ...(o.mail || {}) });
    if (a.kind === 'tele') nick[a.id] = new NickKenh({ may, kho, khoa, acc: a.id, log, tep, bao: () => { const n = nick[a.id]; if (n && !['ok', 'dut'].includes(n.tt.st)) luu.ra(n.uid); baoTT(); }, day: dayNick, env, khiVao: moKho, boKenh: z => z === kho.get('luu.kenh') || z === kho.get('luu.tep') || doc.la(z), donCuoc: async id => { const c = kho.conv(id); if (!c) return; kho.bo(`kenh:${id}`); await xoaApp(c, { it: 100, nghi: 15 }); await boAcc.boDong(id); kho.bo(`cu:${id}`); bao('nap'); }, ...(o.tg || {}) });
    if (a.kind === 'mess') nick[a.id] = new NickMess({ kho, khoa, acc: a.id, cau: cauMess, log, tep, bao: baoTT, day: dayNick, nghi: o.mess?.nghiTen });
    if (a.kind === 'wx') nick[a.id] = new NickWx({ kho, acc: a.id, cau: cauWx, log, tep, bao: baoTT, day: dayNick, ...(o.wx?.nickO || {}) }); };
  /** Telegram vừa nối: nối luôn kho dữ liệu nằm trong tài khoản đó, hoặc tìm xem có kho cũ không */
  const kenhCua = o.kenh || KenhTele, moKho = n => { tep.thuLai(n.acc); luu.vao(id => new kenhCua(n, id), n.uid, { tim: () => kenhCua.tim(n) }).catch(e => log(`[lưu] ${e.message}`)); };
  /** Tài khoản Telegram giữ kho, hoặc tài khoản đầu tiên đang nối */
  const nickKho = id => { const l = Object.values(nick).filter(n => n instanceof NickTele && n.api && n.tt.st === 'ok'), n = id ? l.find(n => n.acc === id) : l.find(n => n.uid === (luu.cu?.uid || kho.get('luu.uid'))) || l[0]; if (!n) throw LOI(400, 'Cần đăng nhập Telegram trước'); return n; };
  const doc = new BanDoc({ kho, tep, tele: () => Object.values(nick).find(n => n instanceof NickTele && n.api && n.tt.st === 'ok' && n.uid === kho.get('luu.uid')), cua: a => !laBot(a) && !!nick[a], log, bao: () => baoTT(), ...(o.doc || {}) }); // chép tin Zalo sang nhóm Telegram để đọc lại
  kho.accs().forEach(moO);
  const claude = o.claude || new Claude({ cwd: DATA }), viec = new Viec({ kho }), kem = new Kem({ dir: path.join(DATA, 'hoi'), may, log }), tro = new TroLy({ kho, claude, viec, kem, tep, log }), day = new Day({ kho, khoa, dangMo: p => [...nghe].some(r => r.phien === p), log, lienHe: () => (cua.mien ? `https://${cua.mien}` : 'mailto:mot-moi@example.com'), ...(o.day || {}) }), baoDay = (t, d) => { bao(t, d); if (t === 'nhacviec') for (const v of d.ds) day.viec(v); else if (t === 'gui') { thu.theo(d); if (d.st === 'loi') day.gui({ t: `Tin gửi cho ${kho.conv(d.conv)?.name || 'một người'} chưa đi được`, b: d.loi, u: `tin-${d.conv}`, k: `gui${d.id}` }); } }, so = new So({ kho, bao: baoDay, log }), soi = new Soi({ kho, tep, may, tro, tam: path.join(DATA, 'tam'), log, ...(o.soi || {}) }); soi.kem = kem;
  const choTL = new ChoTraLoi({ kho, claude, model: () => tro.nhanh, luat: LUAT, goi: () => tro.goi, log, bao: () => bao('cho'), ...(o.cho || {}) }); // lọc ai thật sự đang chờ trả lời
  const tuXong = new TuXong({ kho, viec, tro, claude, luat: LUAT, log, bao: () => bao('nhac'), ...(o.xong || {}) }); // đọc tin mới để tự bỏ việc đã xong
  const theZ = new TheZalo({ kho, log, ...(o.theZ || {}) }); // thẻ ngân hàng và thông báo Zalo vẽ sẵn
  const ghi = new Ghi({ kho, tep, luu, may, dir: path.join(DATA, 'ghi'), log, bao: baoTT, tai: soi.tai, ...(o.ghi || {}) });
  const cuoc = new Goi({ kho, ghi, bao, day, log, nick: () => nick, coNguoi: () => nghe.size + ngheNen.size, ...(o.cuoc || {}) }); // gọi thoại trong app
  const nhan = new NhanTin({ kho, so, dir: BOT, mo: () => nghe.size, log, bao, ...(o.nhan || {}) });
  /** Báo chuyện liên quan tới an toàn của app: máy đang mở app, máy đã bật thông báo, và Telegram nếu chủ đã bật */
  const maLa = (t, b = '') => { bao('cua', { t, b }); day.gui({ t, b, u: 'caidat', k: 'cua' }).catch(() => {}); const n = nhan.tt(); if (n.viec || n.sang) nhan.gui(`🔐 ${t}\n${b}`).catch(e => log(`[telegram] ${e.message}`)); };
  const cua = new Cua({ kho, khoa, dir: DATA, log, bao: maLa, ...(o.cua || {}) });
  const nhap = { st: 'chua' }; let hen = []; let nhipCu = performance.now(), lanDung = 0; hen.push(setInterval(() => { const n = performance.now(), tre = n - nhipCu - 500, k = kho.layNhip(); nhipCu = n; if (tre > 1000 && Date.now() - lanDung > 6e4) { lanDung = Date.now(); log(`[chậm] app đứng ${Math.round(tre)} ms, kho chạy ${k.n} câu hết ${Math.round(k.ms)} ms, lâu nhất ${Math.round(k.lau)} ms: ${k.sql.replace(/\s+/g, ' ').slice(0, 160)}`); } }, 500));
  // Người trông máy chủ tắt mã hoá đầu cuối bằng một tệp, mỗi dòng "z1 het", "z1 1" (mấy cuộc đầu) hoặc "z1 <mã người>"; "z1 hoi" thì chỉ hỏi lại Zalo danh sách. Đọc xong là xoá.
  const tatTay = async () => {
    const f = path.join(DATA, 'tat-ma-hoa.txt'); let s; try { s = fs.readFileSync(f, 'utf8'); fs.unlinkSync(f); } catch { return; }
    for (const d of s.split('\n')) { const [a, so = ''] = d.trim().split(/\s+/), n = nick[a]; if (!a) continue; if (!n?.tatMaHoa) { log(`[${a}] không có nick này để tắt mã hoá`); continue; } if (so === 'hoi') { await n.kin?.napDS().catch(e => log(`[${a}] ${e.message}`)); continue; } const l = Object.keys(n.kin?.ds.l || {}); await n.tatMaHoa(so === 'het' ? l : /^\d{6,}$/.test(so) ? [so] : l.slice(0, Number(so) || 1)).then(r => log(`[${a}] tắt mã hoá: ${r.xong} cuộc xong, ${r.con} cuộc chưa${r.loi ? `, ${r.loi}` : ''}`), e => log(`[${a}] tắt mã hoá: ${e.message}`)); }
  };
  const moiLuc = (f, ms) => { const t = setInterval(() => { try { const p = f(); p?.catch?.(e => log(`[hẹn] ${e.message}`)); } catch (e) { log(`[hẹn] ${e.message}`); } }, ms); hen.push(t); };
  const chayNguon = async () => {
    if (coBot) {
      kho.q("UPDATE acc SET src='bot' WHERE id='z1'").run(); nhap.st = 'dang'; let l = 0;
      await bot.nhap(n => { nhap.n = n; if (Date.now() - l > 700) { l = Date.now(); baoTT(); } }); nhap.st = 'xong'; await bot.vaLink().catch(e => log(`[bot] ${e.message}`)); bot.anhNhom(); kho.tinhGoi('z1'); baoTT(); bao('nap');
      // Bản trước ghi độ dài video, tin thoại lấy từ Telegram bằng giây, chỗ khác dùng phần nghìn giây
      if (!kho.get('va.dur')) { kho.q("UPDATE msg SET x=json_set(x,'$.dur',CAST(round(json_extract(x,'$.dur')*1000) AS INTEGER)) WHERE id>='z1:tg' AND id<'z1:th' AND kind IN ('video','voice') AND json_extract(x,'$.dur')<3600").run(); kho.set('va.dur', 1); }
      let loi = 0; moiLuc(() => { try { bot.nhip(); if (bot.sua) { const C = bot.sua; bot.sua = null; kho.tinhLai('z1', C); } loi = 0; nhap.loi = null; } catch (e) { if (++loi === 5) { nhap.loi = String(e.message).slice(0, 200); log(`[bot] ${e.message}`); baoTT(); } } }, o.nhip || 2000);
      moiLuc(() => bot.tinhTat(), 6 * 36e5);
      if (tele?.co && o.teleNhap !== false) {
        // Ảnh, tệp chủ gửi từ Telegram: đọc ngay sau khi bot gửi xong sang Zalo, và 10 phút một lần cho chắc
        let mocG = '', hG = null; const moi = async () => { bot.nhip(); const k = await tele.moi({ trongKho: id => bot.coQuote(id) }); if (k.them || k.sua) { log(`[tele] ảnh, tệp gửi từ Telegram: thêm ${k.them}, bổ sung ${k.sua}`); bao('nap'); } }, chay = () => { clearTimeout(hG); hG = setTimeout(() => moi().catch(e => log(`[tele] ${e.message}`)), o.teleCho ?? 3000); };
        moiLuc(() => { const k = bot.mocGui(); if (k !== mocG) { mocG = k; chay(); } }, o.nhip || 2000); moiLuc(chay, 6e5);
        let t = 0; tele.nhap({ nghi: o.teleNghi, bao: () => { if (Date.now() - t > 3000) { t = Date.now(); baoTT(); } } }).then(() => { bot.anhNhom(); baoTT(); bao('nap'); }).catch(e => { nhap.tele = String(e.message).slice(0, 200); log(`[tele] ${e.message}`); baoTT(); }); }
    }
    try { vaThe(); } catch (e) { log(`[kho] danh thiếp: ${e.message}`); }
    theZ.va(id => { const g = coBot && id.startsWith('z1:') && bot.quote(id.slice(3)); return g ? { c: g.content, t: g.msgType } : null; });
    for (const x of Object.values(nick)) x.khoiDong(); cau?.khoiDong(); for (const x of Object.values(hop)) x.khoiDong();
    // Tên người: lần đầu lên bản này thì sửa mọi tin cũ cho đúng tên đang hiện, các lần sau chỉ làm nốt phần dở
    if (o.nen !== false) setTimeout(() => { kho.ng.vaMot().then(x => { if (x) log(`[tên] sửa tên người gửi ở ${x.n} tin cũ, ${x.ma} tin tìm lại được đúng người`); return kho.ng.chay(); }).catch(e => log(`[tên] ${e.message}`)); }, o.nhip ? 20 : 15_000).unref();
    if (o.nen !== false) { tep.nen().catch(e => log(`[tệp] ${e.message}`)); moiLuc(() => tep.vaRong(), 6e4); moiLuc(() => tep.nen(), 6e4); moiLuc(() => tep.nenTo(), 6e4); moiLuc(() => gocThu.don(), 6 * 36e5); moiLuc(() => suu.nen(), 3e5); setTimeout(() => { const n = kho.vaThoai(); if (n) log(`[kho] sửa ${n} tin thoại cũ bị ghi nhầm là video`); }, o.nhip ? 20 : 15_000).unref(); setTimeout(() => theZ.vaKieu().then(() => theZ.vaBao()).catch(e => kho.db.isOpen && log(`[thẻ Zalo] ${e.message}`)), o.nhip ? 40 : 40_000).unref(); setTimeout(() => suu.muc.nen().catch(e => log(`[kho] ${e.message}`)), o.nhip ? 50 : 5000).unref(); const hoiDan = async () => { if (!o.nhip && kho.get('dan.goi', true) && kho.db.isOpen) return khoDan.lamAm(); }; setTimeout(() => hoiDan().catch(e => log(`[nhãn dán] ${e.message}`)), 90_000).unref(); moiLuc(hoiDan, 36e5); moiLuc(() => suu.muc.nen(), o.nhip ? 250 : 5000); moiLuc(() => tep.bocNen(), o.nhip ? 200 : 2e4); moiLuc(() => soi.nen(), o.nhip ? 250 : 3e4); moiLuc(() => theZ.nen(), o.nhip ? 250 : 3000); moiLuc(() => ghi.nen(), o.nhip ? 250 : 3e4); moiLuc(() => ghi.don(), 6 * 36e5); if (!o.nhip) { const g = async () => { for (const a of Object.keys(nick)) if ('zf'.includes(a[0])) await gopTin(a); }; setTimeout(g, 12e4).unref(); moiLuc(g, 6 * 36e5); } }
    moiLuc(() => luu.nhip(), o.nhipLuu ?? 6e4); moiLuc(() => luu.gomNk(), 1000); moiLuc(() => doc.nhip(), o.nhipDoc ?? 15e3);
    moiLuc(() => { for (const x of Object.values(nick)) if (x.api && x.tt.st === 'ok') x.dongBoDS(); }, 9e5); moiLuc(() => cauMess.nhip(), 3e5); moiLuc(() => cauMess.nhipPC(), o.mess?.nhipPC ?? 15e3); moiLuc(() => cauWx.nhip(), o.wx?.nhip ?? 6e4); moiLuc(() => boAcc.so('xoa').length && boAcc.chay(), o.boAcc?.nhip ?? 6e4); /* xoá tài khoản đang dở thì làm nốt */ if (o.nen !== false) { setTimeout(() => phan.nhip(0), o.nhip ? 20 : 45_000).unref(); moiLuc(() => phan.nhip(), 6e4); } moiLuc(tatTay, o.nhip || 2e4); moiLuc(() => { for (const x of Object.values(nick)) if (x.api && x.tt.st === 'ok' && x.kin?.ds.ts) x.kin.napDS().catch(e => log(`[${x.acc}] hỏi lại cuộc mã hoá: ${e.message}`)); }, 36e5);
  };

  /* ---- gửi tin ---- */
  /** Tệp to nhất từng tài khoản gửi được, tính bằng MB. Zalo cho mỗi nick một mức, app hỏi lúc nối. Gmail nhận tổng cộng 25 MB một thư. */
  const mucGui = a => (a[0] === 't' ? { mb: TEP_DA / 1048576, cam: [] } : a[0] === 'm' ? { mb: hop[a]?.cfg?.hang === 'google' ? 25 : 100, cam: [] } : nick[a]?.muc || { mb: 100, cam: [] });
  const phan = new Nhan({ kho, so, nick, bao, log });
  const hang = new HangGui({ kho, dir: path.join(DATA, 'gui'), noi: a => nick[a] || hop[a], muc: a => mucGui(a), bao: baoDay, log, hoan: o.hoan, trong: () => tep.trong() }); hang.choDan = (d, c) => khoDan.choGui(d, c); hang.don(); kem.don(); moiLuc(() => { hang.don(); kem.don(); khoDan.don(); }, 6 * 36e5); moiLuc(() => { hang.nhip(); so.nhip(); hang.soat().catch(e => log(`[gửi] tra lại tin: ${e.message}`)); return nhan.nhip(); }, o.nhip ? 200 : 5000);
  const truy = new TruyCap({ kho, nick, bao, log, ...(o.truyCap || {}) }); kho.on('tin', e => { if (!e.ht && e.conv[3] === '0' && !kho.q('SELECT self FROM msg WHERE r=?').get(e.r)?.self) truy.vua(e.conv, kho.q('SELECT ts FROM msg WHERE r=?').get(e.r)?.ts); });
  /** Người trong danh bạ Zalo đang nối có số điện thoại chứa dãy số đang gõ */
  const theoSo = (q, a0 = '') => (/^[\d\s.+()-]{5,}$/.test(q) ? Object.entries(nick).filter(([a, n]) => n.banTheoSo && (!a0 || a === a0)).flatMap(([a, n]) => n.banTheoSo(q).map(([uid, sdt]) => ({ id: `${a}:0:${uid}`, sdt }))) : []);
  const thu = new Thu({ kho, hang, hop, tep, log, bao }), timMuc = new TimMuc({ kho, suu, thu, theoSo, tho: o.thoTim ?? o.nen !== false, nap: o.nhip ? 0 : 2500, log }); if (o.nen !== false) moiLuc(() => { if (nghe.size) timMuc.may.am(12e4, 3); }, 4 * 6e4); if (o.nen !== false) setTimeout(() => timMuc.napTen().catch(e => log(`[tìm] ${e.message}`)), o.nhip ? 20 : 1500).unref(); kho.tenDc = dc => thu.tenCua(dc); if (o.nen !== false) setTimeout(() => thu.napSo().catch(e => log(`[thư] ${e.message}`)), o.nhip ? 50 : 20_000).unref();
  const LATEP = ['photo', 'file', 'video', 'voice'], TENMAY = { photo: 'Ảnh', video: 'Video', voice: 'Ghi âm' }, luc1 = t => { const s = new Date(t + 7 * 36e5).toISOString(); return `${s.slice(8, 10)}-${s.slice(5, 7)}-${s.slice(0, 4)} ${s.slice(11, 13)}.${s.slice(14, 16)}`; };
  /** Một thứ được chuyển. k: số của tin, "số/thứ tự" cho một tệp đính kèm trong thư, hoặc "k…" cho tệp đã đưa cho trợ lý.
      Trả { f: tệp trên đĩa, ten } khi là tệp, { text, st } khi là chữ, { dan } khi là nhãn dán; sau: phần chữ phải đi thành tin riêng. */
  const monChuyen = async (k, sid) => {
    const km = /^k([0-9a-f]{24})(?:\/0)?$/.exec(k); if (km) { const t = kem.tep(km[1]); if (!t) throw LOI(410, 'Tệp này đã được dọn khỏi máy chủ.'); return { f: t, ten: t.name, tenRieng: t.name }; }
    const [r, thu] = String(k).split('/'), m = kho.q("SELECT r,conv,ts,kind,text,x,del FROM msg WHERE r=? AND kind<>'undo'").get(Number(r)); if (!m || m.del) throw LOI(400, 'Tin này đã bị thu hồi'); chanKin(m.conv, sid); const x = JSON.parse(m.x), g = { tu: m.r, acc: m.conv.split(':')[0] }, chuTin = { acc: m.conv.split(':')[0], text: m.text, st: m.kind === 'sticker' ? undefined : x.st };
    if (m.kind === 'mail') { if (!x.files?.[thu]) throw LOI(400, 'Thư thì chuyển tiếp trong hộp thư, ở đây chỉ chuyển được tệp đính kèm'); const f = await tep.lay(m.r, Number(thu)); if (!f) throw LOI(400, 'Chưa lấy được tệp này từ hộp thư'); g.f = { ...f, name: f.name || x.files[thu].name }; g.tu = undefined; }
    else if (LATEP.includes(m.kind)) {
      const f = await tep.lay(m.r); if (!f) throw LOI(400, suu.lyDo(m.r)); g.f = f; if (m.kind === 'voice') { g.thoai = Math.max(1, Math.round((x.dur || 0) / 1000)); if (m.text) g.sau = chuTin; } else if (m.text && m.text !== x.name && !(m.kind === 'video' && /\.(mp4|mov|m4v|avi|mkv|webm|3gp)$/i.test(m.text))) Object.assign(g, chuTin); // tên tệp thì không phải lời nhắn
    } else if (m.kind === 'sticker') { const tg = !x.sid && g.acc[0] === 't' ? await khoDan.trongTin(m.r).catch(() => '') : '', f = !x.sid && !tg && x.me ? await tep.lay(m.r) : null; if (f) g.f = f; else if (!x.sid && !tg) throw LOI(400, 'Nhãn dán này không chuyển tiếp được'); else g.dan = tg ? { tg, e: m.text } : { id: x.sid, cate: x.cat, type: x.st }; } else { Object.assign(g, chuTin, { text: [m.text, x.phone, x.url && !m.text.includes(x.url) ? x.url : ''].filter(Boolean).join('\n') }); if (m.kind === 'card' && x.uid) g.the = String(x.uid); }
    if (g.f) { const e = path.extname(g.f.name || ''); g.ten = e ? g.f.name : `${g.f.name || m.kind}${path.extname(g.f.path)}`; g.tenRieng = !TENMAY[m.kind] || (g.f.name && !/^(photo|video|voice)\.\w+$/.test(g.f.name)) ? g.ten : `${TENMAY[m.kind]} ${luc1(m.ts)}${path.extname(g.f.path)}`; } return g;
  };
  /** Tệp nặng bao nhiêu theo thông tin đã có, để báo quá nặng trước khi lấy từ kho về. Không biết thì 0. */
  const nangCua = k => { const km = /^k([0-9a-f]{24})/.exec(k); if (km) return kem.tep(km[1])?.size || 0; const [r, i = 0] = String(k).split('/'), m = kho.q('SELECT kind,x FROM msg WHERE r=?').get(Number(r)); if (!m) return 0; const x = JSON.parse(m.x); return Number(m.kind === 'mail' ? x.files?.[i]?.size : LATEP.includes(m.kind) ? x.size : 0) || 0; };
  /** Chép tệp của các tin đang có trong app vào chỗ chờ gửi, để đính kèm vào thư hoặc tin đang soạn mà không phải tải về rồi tải lên. a: tài khoản sẽ gửi. Chữ nằm trong các tin thì trả riêng. */
  const kepTu = async (rs, a, sid) => {
    const thu = a?.[0] === 'm', muc = thu ? mucGui(a).mb * 1048576 : 0, qua = n => { if (thu && n > muc) throw LOI(400, `${rs.length > 1 ? 'Các tệp này nặng tổng cộng' : 'Tệp này nặng'} ${NANG(n)}, mỗi thư chỉ kèm được tới ${mucGui(a).mb} MB. Gửi qua Zalo, Telegram thì được.`); }; if (!rs.length) throw LOI(400, 'Chưa chọn tệp nào'); qua(rs.reduce((t, k) => t + nangCua(k), 0));
    const L = [], chu = []; const G = await layMon(rs, sid); for (const g of rs.map(k => G.get(k))) { if (g.f && a && !thu) hang.xetTep(a, { name: g.ten, size: fs.statSync(g.f.path).size }); if (g.f) L.push(g); const t = (g.sau || g).text; if (t) chu.push(doiMa(t, g.acc)); } if (!L.length && !chu.length) throw LOI(400, 'Tin này không gửi qua mail được'); qua(L.reduce((t, g) => t + fs.statSync(g.f.path).size, 0));
    const ten = new Map(); return { tep: L.map(g => { const n = ten.get(g.tenRieng) || 0, e = path.extname(g.tenRieng); ten.set(g.tenRieng, n + 1); return hang.ra(hang.chep(g.f.path, n ? `${g.tenRieng.slice(0, g.tenRieng.length - e.length)} (${n + 1})${e}` : g.tenRieng)); }), chu: chu.join('\n\n') };
  };
  /** Hai ảnh liền nhau trong danh sách chuyển có thuộc cùng một cụm không. Xét giống hệt màn hình (cungBo trong public/chat.js), để thấy một cụm thì chuyển đi cũng là một cụm. */
  const cungCum = (a, b, bo) => !!a && !!b && a.conv === b.conv && a.self === b.self && a.uid === b.uid && (bo.has(a.r) || bo.has(b.r) ? !!bo.get(a.r) && bo.get(a.r) === bo.get(b.r) : a.conv[0] === 't' ? Math.floor(a.ts / 1000) === Math.floor(b.ts / 1000) : Math.abs(b.ts - a.ts) < 12e4 && !a.text && !b.text);
  /** Chia danh sách chuyển thành từng lượt gửi: các ảnh của một cụm đi chung một lượt theo thứ tự người gửi đã xếp, tối đa NHIEU ảnh, còn lại mỗi món một lượt. tiep: phần sau của một cụm dài hơn thế, lời nhắn đã đi cùng phần đầu. Mỗi ảnh một câu riêng thì để riêng, khỏi lẫn câu này sang ảnh kia. */
  const chiaCum = rs => {
    const A = new Map(kho.q("SELECT r,conv,ts,uid,self,text,x FROM msg WHERE kind='photo' AND del=0 AND r IN (SELECT value FROM json_each(?))").all(JSON.stringify(rs.map(Number).filter(Number.isInteger))).map(m => [m.r, m])), bo = kho.boAnh([...A.values()]), o = [], C = new Map(); let truoc = null;
    for (const k of rs) { const m = A.get(Number(k)), b = m && bo.get(m.r), c = b && C.get(`${m.conv} ${b}`), d = c && A.get(Number(c[0])); if (c && cungCum(d, m, bo) && Math.abs(m.ts - d.ts) < 6e5) c.push(k); else if (!b && cungCum(truoc, m, bo)) o.at(-1).push(k); else { o.push([k]); if (b) C.set(`${m.conv} ${b}`, o.at(-1)); } truoc = m; }
    for (const l of o) if (l.length > 1 && l.every(k => bo.thu.has(Number(k)))) l.sort((x, y) => bo.thu.get(Number(x)) - bo.thu.get(Number(y)));
    return o.flatMap(l => (l.length > 1 && new Set(l.map(k => A.get(Number(k)).text).filter(Boolean)).size > 1 ? l.map(k => [k]) : Array.from({ length: Math.ceil(l.length / NHIEU) }, (_, i) => Object.assign(l.slice(i * NHIEU, (i + 1) * NHIEU), { tiep: i > 0 }))));
  };
  /** Lấy các món về, vài món một lúc cho nhanh: Map món → nội dung. Món nào không lấy được thì nói rõ là món thứ mấy, để người dùng bỏ nó ra rồi chuyển phần còn lại. */
  const layMon = async (rs, sid) => {
    const G = new Map(); let i = 0; await Promise.all(Array.from({ length: Math.min(4, rs.length) }, async () => { while (i < rs.length) { const k = i++; try { G.set(rs[k], await monChuyen(rs[k], sid)); } catch (e) { i = rs.length; throw rs.length > 1 && e.st ? LOI(e.st, `Mục thứ ${k + 1} trong ${rs.length}: ${e.message}`) : e; } } })); return G;
  };
  /** Chuyển tiếp: mỗi tin, hoặc mỗi cụm ảnh, thành một lượt gửi mới tới từng nơi, giữ đúng loại của tin gốc: ghi âm vẫn là ghi âm, video vẫn là video. chu: lời nhắn đi kèm, tới sau các tin được chuyển, giống Zalo. */
  const chuyen = async (rs, toi, chu, sid) => {
    chu = String(chu || '').trim(); if (chu.length > DAI) throw LOI(400, 'Tin nhắn đi kèm quá dài'); const noi = toi.map(t => hang.kiem(t)), ds = []; if (noi.some(c => c.type === 2)) throw LOI(400, 'Chưa chuyển tiếp sang mail được'); let n = 0;
    const G = await layMon(rs, sid); for (const l of chiaCum(rs)) {
      const D = l.map(k => G.get(k)), { sau, ...g } = D[0]; for (const { f, ten } of D) if (f) for (const c of noi) hang.xetTep(c.acc, { name: ten, size: fs.statSync(f.path).size });
      if (D.length > 1) { const ch = (!l.tiep && D.find(x => x.text)) || {}; ds.push({ F: D, text: ch.text, st: ch.st, acc: D[0].acc }); } else ds.push({ ...g, F: g.f ? [g] : [] }); if (sau) ds.push(sau);
    } /* xét hết rồi mới xếp, khỏi chuyển được nửa chừng */
    const lon = {}; for (const g of ds) for (const c of noi) {
      const t = c.id, F = (g.F || []).map(x => hang.chep(x.f.path, x.ten)), the = g.the && g.acc === c.acc /* mã người của Zalo chỉ đúng trong nick đã thấy người đó */, ra = c.kind === 'zalo' ? g : doiMaKieu(g.text, g.st, g.acc) /* ra ngoài Zalo thì mã như :d phải thành hình, không thì người nhận thấy mã */, { id } = hang.xep(t, { ...(the ? { the: g.the } : { text: ra.text, st: ra.st }), dan: g.dan, tep: F.length ? F.map(f => f.id) : undefined, thoai: c.kind === 'mess' ? undefined : g.thoai }, g.tu); if (F.some(f => f.size > LON)) lon[t] = id; n++; }
    if (chu) for (const t of toi) { hang.xep(t, { text: chu, lon: lon[t] }); n++; } return { ok: true, n };
  };

  /* ---- bản nhắc hẹn giờ ---- */
  let dangNhac = null; const nhac = () => dangNhac ??= (Date.now() - kho.get('xong.soat', 0) > 36e5 ? tuXong.soat() : Promise.resolve()).then(() => tro.nhac()).then(k => { bao('nhac'); return k; }).finally(() => { dangNhac = null; }), gioVN = () => new Date(Date.now() + 7 * 36e5).toISOString();
  /** Mỗi ngày soạn một bản, từ giờ đã đặt trở đi, chưa đặt thì 7 giờ sáng. Lỗi thì nửa tiếng sau soạn lại. Trễ quá ba tiếng thì vẫn soạn cho trang Hôm nay nhưng không báo ra điện thoại nữa. */
  const GIO_NHAC = o.nhip ? '' : '07:00'; let nhacNghi = 0; moiLuc(() => {
    const h = kho.get('nhac.gio', GIO_NHAC), g = gioVN(), d = g.slice(0, 10), t = g.slice(11, 16); if (!h || dangNhac || !claude.co || t < h || t >= '23:00' || Date.now() < nhacNghi || kho.get('nhac.lan') === d) return; const cu = kho.get('nhac'); if (cu && Date.now() - cu.ts < 2 * 36e5) return kho.set('nhac.lan', d);
    nhac().then(k => { kho.set('nhac.lan', d); if (Number(t.slice(0, 2)) - Number(h.slice(0, 2)) >= 3) return; nhan.hangSang(); day.gui({ t: 'Bản nhắc hằng ngày', b: k?.tom, u: 'homnay', k: 'nhac' }); }).catch(e => { nhacNghi = Date.now() + 30 * 6e4; log(`[nhắc] ${e.message}`); });
  }, 30_000);

  /* ---- phiên đăng nhập ---- */
  const phien = q => { const m = /(?:^|;\s*)mm=([\w-]{20,})/.exec(q.headers.cookie || ''); if (!m) return null; const p = kho.q('SELECT id,last,ngoai FROM phien WHERE id=?').get(dau(m[1])); if (!p || p.last < Date.now() - 60 * NGAY || !p.ngoai === cua.ngoai(q)) return null; if (p.last < Date.now() - 6e5) kho.q('UPDATE phien SET last=? WHERE id=?').run(Date.now(), p.id); return p.id; };
  const tenMay = ua => { ua = String(ua || ''); return `${/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Điện thoại Android' : /Windows/.test(ua) ? 'Máy tính Windows' : /Mac/.test(ua) ? 'Máy Mac' : 'Máy khác'}, ${/Edg\//.test(ua) ? 'Edge' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'trình duyệt'}`; };
  const moPhien = (q, s) => { const t = ma(); kho.q('INSERT INTO phien(id,may,ts,last,ngoai) VALUES(?,?,?,?,?)').run(dau(t), tenMay(q.headers['user-agent']), Date.now(), Date.now(), Number(cua.ngoai(q))); s.setHeader('set-cookie', `mm=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${60 * 86400}${o.https || q.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`); };

  /* ---- API ---- */
  const capN = new CapNhat({ goc: o.goc || GOC, dir: DATA, bao: baoTT, log, ban: () => !!cuoc.c || !!kho.q("SELECT 1 FROM gui WHERE st='dang' LIMIT 1").get(), ...(o.capnhat || {}) }); // có bản mới thì báo, việc thay mã do lịch ngoài app làm
  const trangThai = (sid = '') => {
    const t = tele?.co ? kho.get('tele.nhap') : null, tk = tep.thongKe();
    return {
      accs: kho.accs().filter(a => !boAcc.an(a.id)).map(a => ({ ...a, src: a.id === 'z1' && dungBot ? 'bot' : a.src, kin: nick[a.id]?.dungMa && kho.q('SELECT 1 FROM conv WHERE acc=? AND kin=1 LIMIT 1').get(a.id) ? 1 : undefined, tt: a.id === 'z1' && dungBot ? { st: nhap.loi ? 'dut' : nhap.st === 'xong' ? 'ok' : 'noi', loi: nhap.loi ? 'Không đọc được kho của bot, app vẫn thử lại.' : nick.z1 && nick.z1.tt.st !== 'ok' ? nick.z1.tt.loi : undefined, ...(nick.z1 && !nick.z1.khongCu ? (({ db, chay, hong, chiu, buoc, ky }) => ({ db, chay, hong, chiu, buoc, ky }))(nick.z1.tt) : {}) } : (nick[a.id] || hop[a.id])?.tt, gui: !!(nick[a.id] || hop[a.id]), muc: mucGui(a.id), cu: (a.kind === 'zalo' && !!nick[a.id]?.api && !nick[a.id].khongCu) || undefined, e2e: a.kind === 'zalo' ? thieu.tom(a.id) : undefined, doc: a.kind === 'zalo' && nick[a.id] && !laBot(a.id) && a.n !== 0 ? doc.tt(a.id) : undefined, gif: (a.kind === 'zalo' && !!nick[a.id]?.api?.mmGuiGif) || undefined, may: mayCua(a), goi: cuoc.duoc(a.id) || undefined, mat: (tuTai(nick[a.id]) && nick[a.id].mat) || undefined, anh: a.src || a.kind === 'mail' ? kho.anh(a.id, 'u', a.kind === 'mail' ? '0' : kho.get(`${a.id}.uid`)) : '', dabo: nick[a.id] ? kho.get(`${a.id}.db`) : undefined, giu: a.kind === 'tele' && luu.co && kho.get(`${a.id}.uid`) === kho.get('luu.uid') ? true : undefined, n: kho.q('SELECT COALESCE(sum(n),0) n FROM conv WHERE acc=?').get(a.id).n })),
      nhap: { ...nhap }, tele: t ? { xong: t.xong, tong: t.tong, dem: t.dem, off: t.off, loi: nhap.tele } : tele?.co ? { xong: false, tong: 0, dem: {}, loi: nhap.tele } : null,
      ban: BAN, capnhat: capN.tt(), toida: TOI_DA, cat: boAcc.ds(), luu: luu.tt(), bat: (o.batTele ?? process.env.MM_TELE !== '0'), ung: !!(kho.get('tg.api') || (env.TG_API_ID && env.TG_API_HASH)), dem: kho.dem(), thu: thu.dem(), nv: so.dem(), viec: viec.dem(), hen: hang.dsHen().length, the: phan.ds(), soi: { ...soi.thongKe(), docanh: kho.get('docanh', true), docthoai: kho.get('docthoai', true), sang: kho.get('dichsang', 'vi') }, ai: { co: !!claude.co, ky: tro.ky, nhanh: tro.nhanh, cho: kho.get('cho.ai', true), han: canHan() }, set: { gui: kho.get('gui', false), guiCho: kho.get('gui.cho', 0), baoxem: kho.get('baoxem', false), daxem: kho.get('daxem', 'ten'), goidan: kho.get('dan.goi', true), goi: tro.goi, nhacGio: kho.get('nhac.gio', GIO_NHAC), tuXong: kho.get('xong.ai', true) }, nhan: nhan.tt(), ghi: { ...ghi.tt(), app: kho.get('goi.ghi', false), chuong: kho.get('goi.nhan', true) }, cuoc: cuoc.tt() || undefined, cua: cua.tt(),
      mess: cauMess.tt, wx: cauWx.co ? { may: cauWx.noi.may } : undefined, tep: { n: tk.n, b: tk.b, trong: tep.trong(), day: !!tep.day, mess: tep.messDay || undefined }, cu: kho.q('SELECT min(ts) t FROM msg').get().t, phien: kho.q('SELECT id,may,ts,last,ngoai FROM phien WHERE last>? ORDER BY last DESC').all(Date.now() - 60 * NGAY).map(p => ({ ...p, id: p.id.slice(0, 16), day: p.id === sid })),
    };
  };
  /** Lỗi từ Zalo thì báo nguyên văn cho người dùng, không coi là lỗi máy chủ */
  const danl = p => Promise.resolve(p).catch(e => { if (!e.st) log(`[nhãn dán] ${e.message}`); throw e.st ? e : LOI(502, e.message || 'Chưa lấy được nhãn dán'); });
  /** Làm một việc cho từng tin, lần lượt. Đang dở mà hỏng thì nói rõ đã xong mấy tin. */
  const tung = async (r, f) => { const L = [].concat(r).slice(0, 100); let n = 0; for (const x of L) { try { await zl(f(x)); } catch (e) { throw n ? LOI(e.st || 502, `Mới xong ${n} trong ${L.length} tin. ${e.message}`) : e; } n++; } return { ok: true, n }; };
  const zl = p => Promise.resolve(p).catch(e => { if (!e.st) log(`[zalo] ${e.message}`); throw e.st ? e : LOI(502, /is not a function/.test(e.message) ? 'Nick này chưa có chức năng này' : e.message || 'Zalo báo lỗi'); });
  const choGui = () => { if (!kho.get('gui', false)) throw LOI(403, 'Đang tắt gửi tin. Bật trong Cài đặt nếu muốn thao tác từ app.'); };
  /** Tin của Zalo 1 nhập từ kho của bot chưa có mã gốc: tìm lại để trả lời, thả cảm xúc, thu hồi được */
  const coGocThu = tin => { const g = new Map(kho.q('SELECT r,h IS NOT NULL h FROM thug WHERE r IN (SELECT value FROM json_each(?))').all(JSON.stringify(tin.map(m => m.r))).map(x => [x.r, x.h])); return tin.map(m => { const tnh = {}; for (const d of [...(m.x.to || []), ...(m.x.cc || [])].slice(0, 6)) { const t = thu.tenCua(d); if (t) tnh[d] = t; } return { ...m, ...(g.has(m.r) ? { h: g.get(m.r) } : {}), ...(Object.keys(tnh).length ? { tnh } : {}) }; }); };
  /** Danh thiếp: kèm ảnh đại diện, và cho biết đã là bạn hay là chính mình chưa để khỏi hiện nút Kết bạn thừa */
  /** Một cuộc trò chuyện ở dạng màn hình cần: là gì, gửi được không, mình có quyền gì */
  /** Cuộc trò chuyện với chính mình, chỗ để cất tin: Cloud của tôi trên Zalo, Tin nhắn đã lưu trên Telegram */
  const mayCua = a => { const id = ['zalo', 'wx'].includes(a.kind) ? kho.get(`${a.id}.cloud`) : a.kind === 'tele' && kho.get(`${a.id}.uid`) ? `${a.id}:0:${kho.get(`${a.id}.uid`)}` : ''; return (id && kho.conv(id) && id) || undefined; };
  const chiDoc = id => { const k = id[0] === 't' && kho.get(`kenh:${id}`); return !!k && !k.viet; };
  const hinhC = c => ({ id: c.id, acc: c.acc, type: c.type, name: c.name, the: so.theCua(c.id), anh: c.type === 2 ? '' : kho.anh(c.acc, c.type ? 'g' : 'u', c.zid), n: c.n, ai: c.ai, aai: c.aai, quiet: c.quiet, ghim: c.ghim, tat: dangTat(c.tat), goi: c.goi, khac: c.khac || undefined, kin: c.kin || undefined, e2e: thieu.cua(c), tatMa: thieu.tatLuc(c), an: c.an || undefined, vai: c.type === 1 && kho.laTruong(c.id, c.acc) ? 2 : undefined, roi: (c.type === 1 && kho.get(`roi:${c.id}`)) || undefined, xoa: kho.get(`xoa:${c.id}`) || undefined, rac: (c.type === 2 && c.an && (kho.get('mail.rac') || {})[c.id]) || undefined, moi: (c.type === 2 && !!hop[c.acc]?.cfg) || undefined, may: c.id === kho.get(`${c.acc}.cloud`) || undefined, tv: c.type === 1 ? kho.get(`tv:${c.id}`)?.n : undefined, qr: !!nick[c.acc] && !['tele', 'mess', 'wx'].includes(c.kind), tg: c.kind === 'tele', ...(c.kind === 'tele' && nick[c.acc]?.ttChat?.(c.id)), ms: c.kind === 'mess' || undefined, wx: c.kind === 'wx' || undefined, ban: (c.kind === 'wx' && !c.type && nick[c.acc]?.ban?.has(c.zid)) || undefined, xong: c.xong, last_ts: c.last_ts, last_self: c.last_self, unread: c.unread, gui: !!(nick[c.acc] || hop[c.acc]) && !(c.type === 1 && (kho.get(`roi:${c.id}`) || chiDoc(c.id))), tele: c.acc === 'z1' && bot ? bot.linkTele(c, '') : doc.link(c.id), cuHon: (c.type === 1 || ['tele', 'mess', 'wx'].includes(c.kind)) && !!nick[c.acc]?.api && !nick[c.acc].khongCuNhom && !kho.get(`cu:${c.id}`)?.het, ...(k => (k ? { kenh: k.viet ? 2 : 1, theo: k.n, un: k.un || undefined, tv: undefined } : {}))(c.kind === 'tele' && kho.get(`kenh:${c.id}`)) });
  const buThe = (c, tin) => {
    let ban = null; for (const m of tin) { const { uid, hinh } = m.x; if (m.kind !== 'card' || m.del || !uid) continue; if (hinh && c.kind === 'zalo' && !kho.coAnh(c.acc, 'u', uid)) kho.setAnh(c.acc, 'u', uid, hinh); ban ??= new Set(kho.get(`${c.acc}.ban`) || []); m.dth = { anh: kho.anh(c.acc, 'u', uid) || undefined, ban: ban.has(uid) || undefined, me: uid === String(kho.get(`${c.acc}.uid`) || '') || undefined }; } return tin;
  };
  /** Danh thiếp nhận bằng bản app cũ chỉ có tên và số: đọc lại bản gốc một lần để lấy mã người và ảnh */
  const vaThe = () => {
    if (kho.get('va.danhthiep')) return; let n = 0; const l = kho.q("SELECT m.r,m.id,m.ts,m.x,g.c FROM msg m LEFT JOIN goc g ON g.r=m.r WHERE m.kind='card' AND m.id GLOB 'z*'").all();
    kho.tx(() => { for (const m of l) { if (JSON.parse(m.x).uid) continue; const g = m.c ? JSON.parse(m.c) : coBot && m.id.startsWith('z1:') ? bot.quote(m.id.slice(3))?.content : null, d = g && docTin(g, 'chat.recommended'); if (d?.kind === 'card' && d.x.uid) { kho.thay(m.r, { id: m.id, ts: m.ts, ...d }); n++; } } }); kho.set('va.danhthiep', Date.now()); if (n) { log(`[kho] đọc lại ${n} danh thiếp cũ`); bao('nap'); }
  };
  const buGoc = (c, tin) => (c.kind === 'mail' ? coGocThu(tin) : nick[c.acc]?.buGoc?.(tin) ?? tin);
  const cuaTin = r => { choGui(); const c = kho.q('SELECT conv FROM msg WHERE r=?').get(Number(r))?.conv, n = c && nick[c.split(':')[0]]; if (!n) throw LOI(400, 'Tin này chỉ xem được trong app'); return n; };
  /** Cột thông tin của một cuộc trò chuyện */
  const ttConv = id => {
    const c = kho.conv(id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); const n = nick[c.acc], o = { id, dem: suu.dem({ conv: id }), ...Object.fromEntries([['anh', 6], ['tep', 4], ['link', 4]].map(([loai, limit]) => [loai, suu.ds({ conv: id, loai }, { limit })])) };
    o.nv = so.viec({ conv: id }); o.the = so.theCua(id); o.an = !!c.an; o.sao = kho.q('SELECT count(*) n FROM sao s JOIN msg m ON m.r=s.r WHERE m.conv=?').get(id).n; o.viec = viec.mo().filter(v => v.conv === id);
    const kenh = c.kind === 'tele' && kho.get(`kenh:${id}`); if (kenh) { o.mota = kenh.mota || ''; return o; }
    if (c.type === 1) {
      const tv = kho.q("SELECT v.uid,v.vai,COALESCE(t.name,'') name FROM tv v LEFT JOIN ten t ON t.acc=? AND t.uid=v.uid WHERE v.conv=? ORDER BY v.vai DESC, t.name IS NULL, t.name").all(c.acc, id), x = kho.get(`tv:${id}`);
      if (tv.length) { const me = kho.get(`${c.acc}.uid`); n?.xinAnh(tv.filter(v => !v.name).map(v => v.uid)); const gz = /^[zw]\d+$/.test(c.acc) ? kho.ng.goc(c.acc) : {}; o.tv = { du: true, n: x?.n || tv.length, ds: tv.map(v => ({ gz: gz[v.uid]?.z, name: v.name || (v.uid === me ? kho.q('SELECT who FROM acc WHERE id=?').get(c.acc).who : ''), vai: v.vai, uid: v.uid, me: v.uid === me, nhan: n?.nhanDuoc?.(v.uid), anh: kho.anh(c.acc, 'u', v.uid), conv: kho.q('SELECT 1 FROM conv WHERE id=?').get(`${c.acc}:0:${v.uid}`) ? `${c.acc}:0:${v.uid}` : undefined })) }; o.mota = x?.mota || ''; }
      else o.tv = { du: false, ds: kho.q("SELECT who name,max(uid) uid,count(*) n FROM msg WHERE conv=? AND self=0 AND who<>'' GROUP BY " + KHOA + ' ORDER BY n DESC LIMIT 300').all(id).map(v => ({ ...v, anh: v.uid ? kho.anh(c.acc, 'u', v.uid) : '', conv: v.uid && kho.q('SELECT 1 FROM conv WHERE id=?').get(`${c.acc}:0:${v.uid}`) ? `${c.acc}:0:${v.uid}` : undefined })) };
    } else if (c.type === 0) {
      o.chung = nhomChung(c.acc, c.zid);
    } if (c.kind === 'mess') o.kin = kho.get(`mahoa:${id}`); /* null là chưa biết */ return o;
  };
  /** Các nhóm mà mình và người này cùng ở, trừ nhóm đang ẩn và nhóm mình đã rời */
  const nhomChung = (acc, uid) => (kho.q('SELECT 1 FROM tv JOIN conv c ON c.id=tv.conv WHERE c.acc=? LIMIT 1').get(acc) ? kho.q('SELECT c.id,c.name,c.zid FROM tv JOIN conv c ON c.id=tv.conv WHERE tv.uid=? AND c.acc=? AND c.kin=0 ORDER BY c.last_ts DESC').all(uid, acc) : kho.q("SELECT c.id,c.name,c.zid FROM conv c WHERE c.id IN (SELECT DISTINCT conv FROM msg WHERE uid=? AND uid<>'') AND c.acc=? AND c.type=1 AND c.kin=0 ORDER BY c.last_ts DESC").all(uid, acc)).filter(x => !kho.get(`roi:${x.id}`)).map(x => ({ id: x.id, name: x.name, anh: kho.anh(acc, 'g', x.zid) }));
  /** Phần app đã biết về một người, trả ngay không đợi Zalo. nhom: đang xem từ nhóm nào */
  const ttNguoi = (acc, uid, nhom) => {
    const id = `${acc}:0:${uid}`, c = kho.conv(id), toi = String(kho.get(`${acc}.uid`) || '') === uid, o = { acc, uid, me: toi, ten: c?.name && !kho.tenXau(acc, uid, c.name) ? c.name : kho.tenOf(acc, uid) || (toi ? kho.q('SELECT who FROM acc WHERE id=?').get(acc)?.who : '') || '', anh: kho.anh(acc, 'u', uid), bia: kho.anh(acc, 'b', uid), chung: toi ? [] : nhomChung(acc, uid), suu: [], dem: 0, hoi: !!nick[acc]?.xemNguoi && nick[acc].tt?.st === 'ok', sdt: nick[acc]?.sdtBan?.get(uid) || '' };
    if (c && !c.kin && c.last_ts) { o.conv = id; o.suu = suu.ds({ conv: id, loai: 'anh' }, { limit: 6 }); o.dem = suu.dem({ conv: id }).anh; }
    if (nhom) { const n = kho.conv(nhom); if (n?.type === 1 && n.acc === acc) o.nhom = { id: nhom, vai: kho.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(nhom, uid)?.vai || 0, toi: kho.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(nhom, String(kho.get(`${acc}.uid`) || ''))?.vai || 0, con: !!kho.q('SELECT 1 FROM tv WHERE conv=? AND uid=?').get(nhom, uid), ...kho.q("SELECT count(*) n, max(ts) cuoi FROM msg WHERE conv=? AND uid=? AND uid<>''").get(nhom, uid) }; }
    return o;
  };
  /** Bộ lọc của kho ảnh, tệp, link đọc từ địa chỉ */
  /** Ô tìm: chữ đang gõ, mục đang xem và các bộ lọc */
  const oTim = u => { const g = k => u.searchParams.get(k) || '', so = k => Number(g(k)) || 0; return { muc: g('muc') || 'tat', can: g('can'), q: g('q').slice(0, 300), acc: g('acc'), loai: g('loai'), nguoi: g('nguoi'), tu: so('tu'), den: so('den'), truoc: so('truoc'), r: so('r'), off: so('off'), roi: !!g('roi'), chi: g('chi'), ma: g('ma').slice(0, 40) }; };
  const locSuu = u => { const g = k => u.searchParams.get(k) || '', loai = g('loai') || 'anh'; if (!LOAI.includes(loai) && loai !== 'tin') throw LOI(400, 'Không có loại này'); return { conv: g('id'), acc: g('acc'), loai, kieu: g('kieu'), nguoi: g('nguoi'), tu: Number(g('tu')) || 0, den: Number(g('den')) || 0, q: g('q').slice(0, 200), sap: g('sap'), truoc: Number(g('truoc')) || 0, sau: Number(g('sau')) || 0 }; };
  const acc = id => { const a = kho.q('SELECT id FROM acc WHERE id=?').get(id); if (!a) throw LOI(404, 'Không có tài khoản này'); return id; };
  /** Hỏi lại mật khẩu trước việc quan trọng. Trả 400 để trang không hiểu nhầm là hết phiên đăng nhập. */
  const mkLai = (q, mk) => cua.matKhau(q, mk).catch(e => { throw e.st === 401 ? LOI(400, 'Mật khẩu không đúng') : e; });
  const teleCua = id => { const n = nick[acc(id)]; if (!(n instanceof NickBot)) throw LOI(400, 'Ô này không phải Telegram'); return n; }, botCua = conv => { const c = kho.conv(conv); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return teleCua(c.acc); };
  const messCua = id => { const n = nick[acc(id)]; if (!(n instanceof NickMess)) throw LOI(400, 'Ô này không phải Messenger'); return n; }, wxCua = id => { const n = nick[acc(id)]; if (!(n instanceof NickWx)) throw LOI(400, 'Ô này không phải WeChat'); return n; };
  const themO = kind => {
    const [k, ten] = LOAI_TK[kind] || []; if (!k) throw LOI(400, 'Không có loại tài khoản này'); const co = new Set(kho.accs().map(a => a.id)), id = Array.from({ length: TOI_DA }, (_, i) => `${k}${i + 1}`).find(x => !co.has(x)); const cat = boAcc.ds().filter(a => a.kind === kind).length; if (!id) throw LOI(400, `Đã đủ ${TOI_DA} ${ten}${cat ? `, tính cả ${cat} tài khoản đã xoá khỏi danh sách mà còn giữ tin` : ''}, không thêm được nữa`); boAcc.mo(id);
    kho.q('INSERT INTO acc(id,kind,name,ai) VALUES(?,?,?,?)').run(id, kind, `${ten} ${id.slice(1)}`, ['tele', 'mess', 'wx'].includes(kind) ? 0 : 1); moO({ id, kind }); baoTT(); return id;
  };
  /** Dựng lại xong: mở các ô tài khoản có trong dữ liệu cũ. Tài khoản Telegram đang nối có thể nằm ở ô khác số so với máy cũ. */
  const noiLai = uid => {
    const o1 = Object.values(nick).find(n => n instanceof NickTele && n.uid === uid)?.acc, o2 = kho.accs().find(a => a.kind === 'tele' && kho.get(`${a.id}.uid`) === uid)?.id;
    if (o1 && o2 && o1 !== o2) { const g = kho.q('SELECT cfg FROM acc WHERE id=?').get(o1).cfg; kho.q("UPDATE acc SET cfg=?,src='qr' WHERE id=?").run(g, o2); kho.q("UPDATE acc SET cfg='',src='' WHERE id=?").run(o1); const n = nick[o1]; if (nick[o2]) nick[o2].dungLai(); n.acc = o2; nick[o2] = n; delete nick[o1]; moO({ id: o1, kind: 'tele' }); }
    for (const a of kho.accs()) if (!nick[a.id] && !hop[a.id]) moO(a); nick[o2 || o1]?.napDS().catch(() => {}); baoTT();
  };
  /* ---- trò chuyện ẩn: mở bằng mã 4 số, tự khoá sau 10 phút không đụng tới ---- */
  const moKin = new Map(), saiMa = new Map(), daMoKin = sid => { if (!(moKin.get(sid) > Date.now())) { moKin.delete(sid); return false; } moKin.set(sid, Date.now() + 6e5); return true; };
  const zaloCo = () => Object.entries(nick).filter(([, n]) => n.dungMa), chanKin = (id, sid) => { const k = id && kho.q('SELECT kin FROM conv WHERE id=?').get(String(id))?.kin; if (k > 1) throw LOI(403, DA_CAT); if (k && !daMoKin(sid)) throw LOI(403, 'Trò chuyện này đang ẩn. Gõ mã 4 số vào ô tìm để mở.'); };
  const thuMa = async (sid, ma) => {
    if (!/^\d{4}$/.test(ma)) throw LOI(400, 'Mã gồm đúng 4 chữ số'); const x = saiMa.get(sid), nay = Date.now(); if (x?.n >= 8 && nay - x.ts < 6e5) throw LOI(429, 'Sai mã quá nhiều lần, đợi 10 phút rồi thử lại.');
    let co = 0; for (const [, n] of zaloCo()) { const r = await n.dungMa(ma); if (r) { moKin.set(sid, nay + 6e5); saiMa.delete(sid); return { ok: true }; } if (r === false) co++; } if (!co) return { ok: false, chua: true }; saiMa.set(sid, { n: (x && nay - x.ts < 6e5 ? x.n : 0) + 1, ts: nay }); return { ok: false };
  };
  /** Xoá sạch một cuộc trò chuyện trong app: chữ, tệp, ảnh thu nhỏ. Tệp nằm trong thư mục của bot thì không đụng. */
  const xoaApp = async (c, tuy) => { const o = await kho.xoaConv(c.id, tuy), g = path.join(DATA, 'tep') + path.sep, x = f => { try { fs.rmSync(f, { force: true }); } catch { /* đã mất */ } }; for (const f of o.tep) if (path.resolve(f).startsWith(path.resolve(g))) x(f); for (const r of o.rs) for (const d of [`${r}.jpg`, `${r}v.jpg`]) x(path.join(DATA, 'nho', String(r % 64), d)); if (!tuy) { log(`[xoá] ${c.id}: ${o.rs.length} tin, ${o.tep.length} tệp`); bao('sua', { conv: c.id, r: 0 }); } return o.rs.length; };
  /** Bỏ ô ra khỏi app: dừng đường nối, quên đối tượng đang giữ nó */
  const boO = id => { (nick[id] || hop[id])?.dungLai(); delete nick[id]; delete hop[id]; delete cauMess.nick[id]; delete cauWx.nick[id]; };
  boAcc = new BoAcc({ kho, xoaCuoc: xoaApp, dung: boO, luu: path.join(DATA, 'truoc-gop'), quen: id => thu.quen(id), bao: () => { bao('tt'); bao('nap'); }, log, ...(o.boAcc || {}) });
  const ngatAcc = async id => { if (laBot(id)) throw LOI(400, 'Nick Zalo này do bot zalo-tg giữ đăng nhập, không nối hay ngắt ở đây được'); const x = nick[id] || hop[id]; if (!x) throw LOI(400, 'Không có tài khoản này'); const uid = x.uid; await x.ngat(); if (x instanceof NickTele) luu.ra(uid); };
  const API = {
    'POST kin/mo': (q, s, u, b, sid) => thuMa(sid, String(b.ma || '')), 'POST kin/khoa': (q, s, u, b, sid) => { moKin.delete(sid); return { ok: true }; },
    'POST kin/ma': (q, s, u, b) => { const n = nick[b.acc]; if (!n?.doiMa || n.tt.st !== 'ok') throw LOI(400, 'Nick Zalo này chưa nối'); return zl(n.doiMa(String(b.cu || ''), String(b.moi || ''))); },
    'GET state': (q, s, u, b, sid) => trangThai(sid),
    'POST capnhat': (q, s, u, b) => (b.ngay ? capN.ngay() : capN.tat(b.tat === true)),
    'GET home': () => ({ nv: so.viec(), viec: viec.mo(), xong: viec.xongNay(), hen: hang.dsHen().filter(h => h.at < homSau()), ...(choTL.xet(2).catch(() => {}), tuXong.quet(10).catch(() => {}), {}), docTin: { lan: kho.get('xong.lan', 0), dang: !!tuXong.dang }, cho: kho.convs({ tab: 'cho', limit: 60 }).sort((a, b) => b.moc - a.moc), cho2: kho.convs({ tab: 'cho2', limit: 30 }).sort((a, b) => b.moc - a.moc), xetCho: !!choTL.dang, nhac: viec.nhac(), dangNhac: !!dangNhac, hom: kho.q('SELECT count(*) n, count(DISTINCT conv) c FROM msg WHERE ts>?').get(Date.now() - NGAY) }),
    'GET convs': (q, s, u, b, sid) => { const g = k => u.searchParams.get(k) || ''; let tab = g('tab') || 'all'; if (tab === 'kin' && !daMoKin(sid)) throw LOI(403, 'Đã khoá lại. Gõ mã 4 số vào ô tìm để mở.'); const before = Number(g('before')) || 0, the = g('the').split(',').map(Number).filter(Boolean).slice(0, 50), la = g('la') === '1', loc = the.length || la ? kho.locNhan({ the, la, acc: g('acc') }) : null, cao = Math.min(600, Math.max(60, Number(g('n')) || 0)), tele = !!g('acc') && kho.accs().some(a => a.id === g('acc') && a.kind === 'tele');
      const hang = dem => (tele && !before ? { tm: dsTM(kho, g('acc'), { tat: dem.bao, loc }) } : {}); if (tab.startsWith('tm:')) { const m = tele && trongTM(kho, g('acc'), Number(tab.slice(3)), { loc, mo: g('mo') }); if (m) { const l = kho.convs({ ids: m.ids, before, limit: cao }), dem = kho.dem(g('acc'), loc); return { convs: [...(before ? [] : m.ghim.flatMap(id => kho.convs({ id })).map(c => ({ ...c, gt: 1 }))), ...l.map(c => ({ ...c, gt: 0 }))], het: l.length < cao, dem, ...hang(dem) }; } tab = 'all'; }
      const l = kho.convs({ acc: g('acc'), tab, limit: tab === 'danhba' ? 2000 : cao, q: g('q'), before, loc }), gh = tab === 'all' && !g('q') && !before ? kho.convs({ acc: g('acc'), tab: 'ghim', limit: 100, loc }) : [], cuoi = loc && tab === 'all' && !g('q') && l.length < cao ? kho.convs({ acc: g('acc'), tab: 'danhba', limit: 2000, loc }) : []; const so = !before && !loc && tab === 'all' ? theoSo(g('q'), g('acc')) : [], coRoi = new Set(l.map(c => c.id)), them = so.filter(x => !coRoi.has(x.id)).flatMap(x => kho.convs({ id: x.id }).map(c => ({ ...c, sdt: x.sdt }))), dem = kho.dem(g('acc'), loc); return { convs: [...gh, ...them, ...l, ...cuoi], het: l.length < cao, dem, ...hang(dem), tabLai: tab === (g('tab') || 'all') ? undefined : tab }; },
    'GET search': (q, s, u) => { const g = k => u.searchParams.get(k) || '', kind = KIND[g('loai')] || null, nguoi = g('nguoi'), tu = Number(g('tu')) || 0, den = Number(g('den')) || 0; return { tin: Kho.cau(g('q')) || (g('conv') && (kind || nguoi || tu || den)) ? kho.timTin({ q: g('q'), acc: g('acc'), before: Number(g('before')) || 0, limit: 40, convs: g('conv') ? [g('conv')] : null, kind, nguoi, tu, den }).map(m => { const x = JSON.parse(m.x); return { r: m.r, conv: m.conv, ts: m.ts, who: m.who, self: m.self, kind: m.kind, text: kho.ng.chuHien(m.conv, m.text).slice(0, 400), name: x.name || x.sub, conv_name: m.conv_name, anh: kho.anh(...m.conv.split(':').map((x, i) => (i === 1 ? (x === '1' ? 'g' : 'u') : x))), acc: m.acc, type: m.type, chu: doan(kho.q('SELECT text FROM chu WHERE r=?').get(m.r)?.text, g('q')) }; }) : [] }; },
    'GET conv': async (q, s, u) => { const id = u.searchParams.get('id'), c = kho.conv(id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); if (c.kin > 1) throw LOI(403, DA_CAT); const n = k => Number(u.searchParams.get(k)) || 0, tin = buThe(c, buGoc(c, kho.tin(id, { truoc: n('truoc'), sau: n('sau'), quanh: n('quanh') }))); if (['zalo', 'mess', 'wx'].includes(c.kind)) nick[c.acc]?.xinAnh([...new Set(tin.filter(m => !m.self).map(m => m.uid))].filter(u => u && !kho.coAnh(c.acc, 'u', u))); return { conv: hinhC(c), tin: tin.map(m => ({ ...m, tele: m.tg && bot ? bot.linkTele(c, m.tg) : (c.acc !== 'z1' && doc.link(c.id, m.r)) || undefined, tg: undefined })), conMoi: tin.length ? kho.conMoi(id, tin.at(-1).r) : false, cho: hang.cho(id), nhap: so.nhap(id), den: nick[c.acc] ? nick[c.acc].den(id) : null, nhan: c.type === 2 && c.n ? await thu.napSo().then(() => thu.dongNhan(id)) : undefined }; },
    /* Bản gốc của một thư: chưa có thì lấy từ hộp thư ngay lúc này. h: 0 là thư chỉ có chữ. */
    'GET thugoc': async (q, s, u, b, sid) => { const r = Number(u.searchParams.get('r')), co = kho.q("SELECT conv FROM msg WHERE r=? AND kind='mail'").get(r); if (!co) throw LOI(404, 'Không thấy thư này'); chanKin(co.conv, sid); return { h: await gocThu.trang(r) ? 1 : 0 }; },
    'GET tin': (q, s, u, b, sid) => { const id = u.searchParams.get('id') || kho.q('SELECT conv FROM msg WHERE r=?').get(Number.parseInt(u.searchParams.get('r'), 10) || 0)?.conv, c = kho.conv(id); if (!c) throw LOI(404, 'Tin này không còn trong app'); chanKin(id, sid); return { conv: u.searchParams.has('c') ? hinhC(c) : undefined, tin: buThe(c, buGoc(c, kho.tinR(id, (u.searchParams.get('r') || '').split(',').map(Number).filter(Boolean).slice(0, 50)))).map(m => ({ ...m, tele: m.tg && bot ? bot.linkTele(c, m.tg) : (c.acc !== 'z1' && doc.link(c.id, m.r)) || undefined, tg: undefined })) }; },
    /** Tin cũ và tên được nhắc trong tin có khi chỉ là chữ: dò ra mã người trong đúng cuộc đó, theo tên đang hiện, tên gốc, tên cũ. Nhiều người cùng tên thì trả danh sách để chọn. */
    'GET nguoi/do': (q, s, u, b, sid) => { const g = k => u.searchParams.get(k) || '', id = g('id'), ten = g('ten').normalize('NFC').trim(), c = kho.conv(id); if (!c || !ten) throw LOI(400, 'Không rõ người này'); chanKin(id, sid); const l = kho.ng.ungVien(id, ten).map(uid => ({ uid })); if (!l.length) l.push(...kho.q("SELECT DISTINCT uid FROM msg WHERE conv=?1 AND who=?2 AND uid<>'' AND self=0 UNION SELECT v.uid FROM tv v JOIN ten t ON t.acc=?3 AND t.uid=v.uid WHERE v.conv=?1 AND t.name=?2 LIMIT 3").all(id, ten, c.acc)); if (!l.length) l.push(...kho.q("SELECT uid FROM tv v WHERE conv=?1 AND EXISTS (SELECT 1 FROM msg WHERE conv=?3||':0:'||v.uid AND who=?2 AND self=0) LIMIT 3").all(id, ten, c.acc)); return { uid: l.length === 1 ? l[0].uid : '', ds: l.length > 1 ? l.map(({ uid }) => ({ uid, ten: kho.tenOf(c.acc, uid) || ten, gz: kho.ng.moiTen(c.acc, uid)[1], anh: kho.anh(c.acc, 'u', uid) })) : undefined }; },
    'GET nguoi': (q, s, u, b, sid) => { const g = k => u.searchParams.get(k) || '', a = acc(g('acc')), uid = g('uid'), nhom = g('nhom'); if (!/^-?\d{3,}$/.test(uid)) throw LOI(400, 'Không rõ người này'); chanKin(nhom, sid); return ttNguoi(a, uid, nhom); },
    'GET tt': async (q, s, u) => { const id = u.searchParams.get('id'); const n = nick[id?.split(':')[0]]; if (n?.napTV) await Promise.race([n.napTV(id), new Promise(r => setTimeout(r, 4000))]); return ttConv(id); },
    'POST go': (q, s, u, b) => { const c = kho.conv(b.id); if (['tele', 'mess', 'wx'].includes(c?.kind)) nick[c.acc]?.dangGo(c.id).catch(() => {}); return { ok: true }; },
    'GET daxem': (q, s, u) => { const c = kho.conv(u.searchParams.get('id')); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return kho.denCua(c.acc, c.id, true, Number(u.searchParams.get('r')) || 0) || { ng: [], toi: [] }; },
    'POST truycap': (q, s, u, b) => truy.can(b.mo, [].concat(b.ds || [])),
    'GET goc': (q, s, u) => kho.tinGoc(u.searchParams.get('id'), Number(u.searchParams.get('r'))),
    // Ô tìm chia mục: Tất cả, Người và nhóm, Tin nhắn, Tệp, Chữ trong tệp
    'GET tim': (q, s, u) => { const { muc, chi, ma, ...o } = oTim(u); return muc === 'tat' ? timMuc.tat(o, { chi, ma }) : timMuc.mot(muc, o, { ma }); }, 'GET tim/am': () => { timMuc.may.am(); return { ok: true }; },
    'GET tim/loc': async (q, s, u) => { const { muc, can, ...o } = oTim(u); return { ds: await timMuc.loc(muc, o, can) }; },
    'GET tim/cho': (q, s, u, b, sid) => { const r = Number(u.searchParams.get('r')), conv = kho.q('SELECT conv FROM msg WHERE r=?').get(r)?.conv; if (!conv) throw LOI(404, 'Không thấy tệp này'); chanKin(conv, sid); return timMuc.cho(r, (u.searchParams.get('q') || '').slice(0, 300)); },
    'GET suu': (q, s, u) => { const o = locSuu(u); if (o.loai === 'tin') throw LOI(400, 'Không có loại này'); const off = Number(u.searchParams.get('off')) || 0, ds = suu.ds(o, { off }); return { ds, het: ds.length < 60, dung: suu.muc.dangDung(), ...(off || o.truoc || o.sau ? {} : { dem: suu.dem(o), kieu: suu.loc(o, 'kieu') }) }; },
    'GET suu/loc': (q, s, u) => ({ ds: suu.loc(locSuu(u), u.searchParams.get('can')) }),
    'POST goi': async (q, s, u, b) => { const g = await suu.gom(b.r); return { n: g.F.length, thieu: g.thieu, tong: g.tong }; },
    'GET bang': async (q, s, u) => { const c = kho.conv(u.searchParams.get('id')); if (c?.type !== 1 || !nick[c.acc]) throw LOI(400, 'Nhóm này không có bảng tin trong app'); return { ds: await zl(nick[c.acc].bang(c.id)) }; },
    'GET gif': async (q, s, u) => { const n = nick[u.searchParams.get('acc')], tim = String(u.searchParams.get('q') || '').trim().slice(0, 60), tu = Math.min(600, Math.max(0, Number(u.searchParams.get('tu')) || 0)); if (!n?.timGif || !n.api?.mmGuiGif) throw LOI(400, 'Tài khoản này chưa gửi được ảnh động'); const k = await zl(n.timGif(tim, tu)), gan = tim || tu ? [] : kho.get('gif.gan') || []; hang.nhoGif([...gan, ...k.ds]); const ra = l => l.map(g => ({ id: g.id, w: g.w, h: g.h })); return { ds: ra(k.ds), con: k.con, gan: ra(gan) }; },
    'GET dan': async (q, s, u) => ({ ds: await danl(khoDan.tim(String(u.searchParams.get('q') || 'xin chào').slice(0, 60), u.searchParams.get('acc'))) }),
    // Gợi ý khi đang gõ: danh sách từ khoá trang giữ sẵn, chỉ khi gõ đúng một từ khoá thì mới hỏi. Bộ nhãn dán của Zalo, của Telegram.
    'GET dan/tu': () => khoDan.tuKhoa(), 'GET dan/goiy': async (q, s, u) => ({ ds: await danl(khoDan.goiY(u.searchParams.get('q'), u.searchParams.get('acc'))) }), 'GET dan/bo': async () => ({ ds: (await khoDan.boZalo()).map(({ id, ten, n }) => ({ id, ten, n })) }), 'GET dan/bo1': async (q, s, u) => ({ ds: await danl(khoDan.trongBoZ(Number(u.searchParams.get('so')) || 0)) }),
    'GET dan/cua': async (q, s, u, b, sid) => { const c = kho.q("SELECT conv FROM msg WHERE r=? AND kind='sticker'").get(Number(u.searchParams.get('r')) || 0); if (!c) throw LOI(404, 'Không có nhãn dán này'); chanKin(c.conv, sid); const g = await danl(khoDan.boCuaTin(u.searchParams.get('r'))); if (!g) throw LOI(404, 'Nhãn dán này không nằm trong bộ nào xem được.'); return g; },
    'GET dan/tg': async (q, s, u) => danl((async () => khoDan.tgDuoc(u.searchParams.get('acc')).tatCa())()), 'GET dan/tg/bo': async (q, s, u) => ({ ds: await danl((async () => khoDan.tgDuoc(u.searchParams.get('acc')).trongBo(String(u.searchParams.get('so') || '')))()) }), 'GET dan/tg/tim': async (q, s, u) => ({ ds: await danl((async () => khoDan.tgDuoc(u.searchParams.get('acc')).tim(u.searchParams.get('q') || '', u.searchParams.has('goi') ? 12 : 60))()) }),
    /** Tin đầu tiên từ mốc t trở đi, để nhảy tới một ngày. Sau mốc đó không còn tin thì trả tin mới nhất. */
    'GET toingay': (q, s, u, b, sid) => { const id = u.searchParams.get('id'), t = Number(u.searchParams.get('t')) || 0; chanKin(id, sid); const S = "SELECT r,ts FROM msg WHERE conv=? AND kind<>'undo'"; return kho.q(`${S} AND ts>=? ORDER BY ts,r LIMIT 1`).get(id, t) || kho.q(`${S} ORDER BY ts DESC,r DESC LIMIT 1`).get(id) || {}; },
    /** Đánh dấu đã đọc mọi cuộc của một tài khoản, hoặc của tất cả. Telegram và WeChat thì báo sang bên đó từ từ, Zalo và Messenger chỉ đổi trong app để khỏi báo "đã xem" cho cả loạt người. lai: hoàn tác. */
    'POST dochet': (q, s, u, b, sid) => {
      if (Array.isArray(b.lai)) { for (const [id, n] of b.lai.slice(0, 5000)) kho.q('UPDATE conv SET unread=max(unread,?) WHERE id=?').run(Math.min(999, Number(n) || 0), String(id)); for (const h of Object.keys(hop)) { const l = b.lai.slice(0, 300).map(c => String(c[0])).filter(id => id.startsWith(`${h}:`)); if (l.length) hop[h].datDoc(l, false)?.catch(e => log(`[${h}] dấu chưa đọc: ${e.message}`)); } return { dem: kho.dem(), n: 0, cu: [] }; }
      const a = String(b.acc || ''), L = kho.q("SELECT c.id,c.acc,a.kind,c.unread FROM conv c JOIN acc a ON a.id=c.acc WHERE c.unread>0 AND (?='' OR c.acc=?) AND (c.kin=0 OR ?)").all(a, a, daMoKin(sid) ? 1 : 0); for (const c of L) kho.q('UPDATE conv SET unread=0 WHERE id=?').run(c.id);
      (async () => { for (const c of L.filter(c => c.kind === 'tele').slice(0, 80)) { await nick[c.acc]?.daXem?.(c.id, c.unread); await new Promise(r => setTimeout(r, 400)); } })().catch(e => log(`[đọc hết] ${e.message}`)); (async () => { for (const c of L.filter(c => c.kind === 'wx').slice(0, 30)) { await nick[c.acc]?.daXem?.(c.id); await new Promise(r => setTimeout(r, 2000)); } })().catch(e => log(`[đọc hết] ${e.message}`)); for (const h of new Set(L.filter(c => c.kind === 'mail').map(c => c.acc))) hop[h]?.datDoc(L.filter(c => c.acc === h).slice(0, 300).map(c => c.id), true)?.catch(e => log(`[${h}] dấu đã đọc: ${e.message}`)); return { dem: kho.dem(), n: L.length, cu: L.map(c => [c.id, c.unread]) };
    },
    'POST conv': async (q, s, u, b) => { const c = kho.conv(b.id); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); if (b.doc) { if (c.unread && (c.src === 'qr' || laBot(c.acc)) && (['tele', 'wx'].includes(c.kind) /* WeChat không cho bên kia biết đã đọc, chỉ để điện thoại hết số đỏ */ || kho.get('baoxem', false))) nick[c.acc]?.daXem(c.id, c.unread).catch(e => log(`[${c.acc}] báo đã xem: ${e.message}`)); if (c.unread) hop[c.acc]?.datDoc(c.id, true)?.catch(e => log(`[${c.acc}] dấu đã đọc: ${e.message}`)); kho.q('UPDATE conv SET unread=0 WHERE id=?').run(b.id); if (kho.get('gui', false)) nick[c.acc]?.daMo?.(c.id); } if (b.chuadoc) { kho.q('UPDATE conv SET unread=max(unread,1) WHERE id=?').run(b.id); hop[c.acc]?.datDoc(c.id, false)?.catch(e => log(`[${c.acc}] dấu chưa đọc: ${e.message}`)); const n = kho.get('gui', false) && c.type < 2 && nick[c.acc]; if (n?.chuaDoc && n.api) n.chuaDoc(c.id, true).catch(e => log(`[${c.acc}] dấu chưa đọc: ${e.message}`)); } if (typeof b.ai === 'boolean') kho.q('UPDATE conv SET ai=? WHERE id=?').run(b.ai ? 1 : 0, b.id); if (typeof b.xong === 'boolean') kho.q('UPDATE conv SET xong=? WHERE id=?').run(b.xong ? c.last_ts : 0, b.id); if ([1, 2, 3].includes(b.can)) kho.choTay(b.id, b.can);
      // Nick đang nối thì đặt luôn trên Zalo. Zalo 1 mà bot chưa mở cổng thì chỉ đặt trong app.
      const n = c.src === 'qr' || laBot(c.acc) ? nick[c.acc] : null;
      if (typeof b.ghim === 'boolean') { if (n) await zl(n.ghim(c.id, b.ghim)); kho.q('UPDATE conv SET ghim=? WHERE id=?').run(b.ghim ? Date.now() : 0, c.id); }
      if (Number.isInteger(b.tat) && b.tat >= -1 && b.tat <= 7 * 86400) { if (n) await zl(n.tatBao(c.id, b.tat)); kho.q('UPDATE conv SET tat=? WHERE id=?').run(b.tat > 0 ? Date.now() + b.tat * 1000 : b.tat, c.id); }
      if (typeof b.ten === 'string') { const t = b.ten.trim().slice(0, 60); if (!n || c.type !== 0 || !t) throw LOI(400, 'Không đổi tên ở đây được'); await zl(n.doiTen(c.id, t)); bao('nap'); }
      return { dem: kho.dem(), ghim: kho.conv(c.id).ghim, tat: dangTat(kho.conv(c.id).tat) }; },
    /** Thư: bỏ vào Thùng rác, báo thư rác, hoặc đưa về chỗ cũ. Làm trên hộp mail thật rồi mới cất trong app. */
    'POST maildoi': async (q, s, u, b) => { const c = kho.conv(b.id), h = c && hop[c.acc]; if (!h || !['rac', 'spam', 've'].includes(b.toi)) throw LOI(400, 'Không phải thư'); if (!h.cfg) throw LOI(400, 'Hộp mail này đang ngắt'); let n; try { n = await h.doi(c.id, b.toi); } catch (e) { throw LOI(502, e.message); } if (b.toi !== 've' && !n) throw LOI(409, 'Không tìm thấy thư này trong hộp mail nữa'); kho.q('UPDATE conv SET an=?,unread=CASE WHEN ? THEN unread ELSE 0 END WHERE id=?').run(b.toi === 've' ? 0 : Date.now(), b.toi === 've' ? 1 : 0, c.id); const k = kho.get('mail.rac') || {}; if (b.toi === 've') delete k[c.id]; else k[c.id] = b.toi; kho.set('mail.rac', k); bao('nap'); return { n }; },
    'POST cuhon': async (q, s, u, b) => { const c = kho.conv(b.id); if (!c || !nick[c.acc]) throw LOI(400, 'Cuộc trò chuyện này không lấy thêm được'); return nick[c.acc].cuHon(b.id); },
    'POST gui': (q, s, u, b) => hang.xep(String(b.id), b),
    'POST gui/huy': (q, s, u, b) => hang.huy(b.id), 'POST gui/lai': (q, s, u, b) => hang.lai(b.id, b.khongTrich === true), 'POST gui/bo': (q, s, u, b) => hang.bo(b.id), 'POST tailen/bo': (q, s, u, b) => hang.boKhuc(String(b.id || '')),
    /** Thêm n bản của các tệp vừa tải lên, để gửi một tệp tới nhiều nơi mà chỉ phải tải lên một lần */
    'POST tailen/them': (q, s, u, b) => { const L = [].concat(b.id || []).slice(0, 20).map(id => hang.tep(String(id))); if (!L.length || L.some(t => !t)) throw LOI(400, 'Có tệp không còn trên máy chủ, đính kèm lại giúp.'); return { tep: Array.from({ length: Math.max(1, Math.min(20, Math.floor(Number(b.n)) || 1)) }, () => L.map(t => hang.ra(hang.chep(t.path, t.name)))) }; },
    'POST chuyen': (q, s, u, b, sid) => { const toi = [...new Set([].concat(b.toi || []).map(String))].slice(0, 20); for (const c of toi) chanKin(c, sid); const r = [].concat(b.r || []); if (r.length > 100) throw LOI(400, 'Mỗi lần chuyển tiếp tối đa 100 tin.'); return chuyen(r, toi, b.chu, sid); }, 'POST keptu': (q, s, u, b, sid) => { choGui(); const r = [...new Set([].concat(b.r || []).map(String))]; if (r.length > NHIEU) throw LOI(400, `Mỗi thư kèm tối đa ${NHIEU} tệp, đang chọn ${r.length}.`); return kepTu(r, b.acc ? acc(b.acc) : '', sid); },
    'GET cx': (q, s, u, b, sid) => { const rs = (u.searchParams.get('r') || '').split(',').map(Number).filter(Number.isInteger).slice(0, 60), L = kho.q('SELECT DISTINCT conv FROM msg WHERE r IN (SELECT value FROM json_each(?))').all(JSON.stringify(rs)); if (L.length !== 1) throw LOI(404, 'Không thấy tin này'); chanKin(L[0].conv, sid); return kho.cxNguoi(L[0].conv, rs); },
    'POST cx': async (q, s, u, b) => { if (b.icon && !CX[b.icon]) throw LOI(400, 'Không có cảm xúc này'); await zl(cuaTin(b.r).camXuc(b.r, b.icon || '')); return { ok: true }; },
    'POST suatin': async (q, s, u, b, sid) => { chanKin(kho.q('SELECT conv FROM msg WHERE r=?').get(Number(b.r))?.conv, sid); const c = cuaTin(b.r); if (!c.suaTin) throw LOI(400, 'Chỉ Telegram cho sửa tin đã gửi'); return zl(c.suaTin(b.r, b)); },
    'POST thuhoi': (q, s, u, b) => tung(b.r, r => cuaTin(r).thuHoi(r)),
    'GET chat': () => ({ chat: kho.q('SELECT id,ts,role,text,src FROM chat ORDER BY id DESC LIMIT 60').all().reverse().map(c => ({ ...c, src: JSON.parse(c.src) })) }),
    'POST chat/xoa': () => { kho.q('DELETE FROM chat').run(); kem.xoaHet(); return { ok: true }; },
    'GET viec': (q, s, u) => { const d = u.searchParams.get('dong'); return { ds: d !== null ? viec.dong({ q: u.searchParams.get('q') || '' }) : viec.mo(), dem: viec.dem() }; },
    'POST viec/han': (q, s, u, b) => ({ cu: viec.han(b.ds) }),
    // Trích tin gốc của một việc: ai nói, lúc nào, nói gì
    // tin gốc theo số (r=1,2), hoặc 10 tin mới nhất của một cuộc trò chuyện (conv=…)
    'GET trich': (q, s, u) => {
      const COT = "SELECT m.r,m.conv,m.ts,m.self,m.who,m.kind,substr(m.text,1,600) text,substr(k.text,1,300) chu,json_extract(m.x,'$.name') tep,c.name ten,c.type,c.acc FROM msg m JOIN conv c ON c.id=m.conv LEFT JOIN chu k ON k.r=m.r WHERE m.kind<>'undo' AND", conv = u.searchParams.get('conv');
      if (conv) return { ds: kho.q(`${COT} m.conv=? ORDER BY m.ts DESC,m.r DESC LIMIT 10`).all(conv).reverse() };
      return { ds: (u.searchParams.get('r') || '').split(',').map(Number).filter(Number.isSafeInteger).slice(0, 12).flatMap(r => kho.q(`${COT} m.r=?`).get(r) || []) };
    },
    'POST viec/chua': (q, s, u, b) => ({ v: viec.chua(b.id) }),
    'POST viec': (q, s, u, b) => ({ v: viec.dat(b.id, b.st), dem: viec.dem() }),
    'POST nhac': async () => { if (!claude.co) throw LOI(400, 'Máy chủ chưa có Claude'); try { return await nhac(); } catch (e) { throw LOI(502, e.han ? 'Gói Claude đang chạm hạn mức, đợi hết giờ chờ rồi thử lại.' : `Trợ lý lỗi: ${e.message.slice(0, 200)}`); } },
    'POST set': (q, s, u, b) => { if (typeof b.gui === 'boolean') kho.set('gui', b.gui); if ([0, 5, 10].includes(b.guiCho)) kho.set('gui.cho', b.guiCho); if (typeof b.docanh === 'boolean') kho.set('docanh', b.docanh); if (typeof b.docthoai === 'boolean') kho.set('docthoai', b.docthoai); if (['vi', 'en', 'zh', 'ja', 'ko'].includes(b.sang)) kho.set('dichsang', b.sang); if (typeof b.baoxem === 'boolean') kho.set('baoxem', b.baoxem); if (['ten', 'anh'].includes(b.daxem)) kho.set('daxem', b.daxem); if (typeof b.goidan === 'boolean') kho.set('dan.goi', b.goidan); if (['bạn', 'anh', 'chị', 'sếp', 'mày'].includes(b.goi)) kho.set('goi', b.goi); if (typeof b.nhacGio === 'string' && /^(|\d\d:\d\d)$/.test(b.nhacGio)) kho.set('nhac.gio', b.nhacGio); if (typeof b.locCho === 'boolean') kho.set('cho.ai', b.locCho); if (typeof b.tuXong === 'boolean') kho.set('xong.ai', b.tuXong); if (['claude-sonnet-5-6', 'claude-opus-5-6'].includes(b.ky)) kho.set('ai.ky', b.ky); if (b.acc && typeof b.ai === 'boolean') kho.q('UPDATE acc SET ai=? WHERE id=?').run(b.ai ? 1 : 0, acc(b.acc)); return trangThai(); },
    'POST zalo/qr': (q, s, u, b) => { if (laBot(b.acc)) throw LOI(400, 'Nick Zalo này do bot zalo-tg giữ đăng nhập, không nối hay ngắt ở đây được'); const n = nick[b.acc]; if (!n) throw LOI(400, 'Tài khoản này không nối bằng QR'); if (b.hieu !== true) throw LOI(400, 'Cần đọc cảnh báo trước'); n.qr(); return { ok: true }; },
    'POST zalo/huy': (q, s, u, b) => { nick[b.acc]?.huyQR?.(); return { ok: true }; },
    'POST zalo/lai': async (q, s, u, b) => { if (laBot(b.acc)) throw LOI(400, 'Nick Zalo này do bot zalo-tg giữ đăng nhập, không nối hay ngắt ở đây được'); const n = nick[b.acc]; if (!n) throw LOI(400, 'Không nối lại được'); n.dungLai(); n.tat = false; n.khoiDong(); return { ok: true }; },
    'GET e2e': () => ({ ds: Object.fromEntries(kho.accs().filter(a => a.kind === 'zalo').map(a => [a.id, thieu.ds(a.id)])) }), 'POST e2e': (q, s, u, b) => { const n = nick[b.acc]; if (!n?.datMucKin) throw LOI(400, 'Nick này chưa nối'); n.datMucKin(Number(b.muc)); return { ok: true }; },
    'POST e2e/tat': async (q, s, u, b) => { const n = nick[b.acc]; if (!n?.tatMaHoa) throw LOI(400, 'Nick này chưa nối'); if (!Array.isArray(b.ds) || !b.ds.length || b.ds.length > 500) throw LOI(400, 'Chưa chọn cuộc nào'); try { return await n.tatMaHoa(b.ds); } catch (e) { throw LOI(409, e.message); } },
    'POST zalo/cu': (q, s, u, b) => { const n = nick[b.acc]; if (b.thoi) { n?.thoiDB?.(); return { ok: true }; } if (!n?.api || !n.dongBo) throw LOI(400, 'Nick này chưa nối'); if (n.khongCu) throw LOI(400, 'Bot chưa có đường để lấy tin cũ từ điện thoại'); n.dongBo(Math.min(3650, Math.max(1, Number(b.ngay) || 30))); return { ok: true }; },
    /* Telegram: đăng nhập, rồi kho dữ liệu */
    'POST tele/vao': (q, s, u, b) => {
      if (b.id || b.hash) { if (!/^\d{4,12}$/.test(b.id || '') || !/^[0-9a-f]{32}$/i.test(b.hash || '')) throw LOI(400, 'api_id là dãy số, api_hash là 32 ký tự. Chép lại đúng từ my.telegram.org.'); kho.set('tg.api', { id: String(b.id), hash: khoa.goi(String(b.hash)) }); }
      let id = b.acc; if (!id) id = kho.accs().find(a => a.kind === 'tele' && !a.src && !boAcc.an(a.id))?.id || themO('tele'); const n = nick[acc(id)]; if (!(n instanceof NickTele)) throw LOI(400, 'Ô này không phải Telegram'); if (!n.ung) throw LOI(400, 'Chưa có mã ứng dụng Telegram'); if (b.sdt && !/^\+?\d[\d\s.-]{7,18}$/.test(b.sdt)) throw LOI(400, 'Số điện thoại không đúng'); n.vaoTk({ sdt: b.sdt ? String(b.sdt).replace(/[^\d+]/g, '').replace(/^0/, '+84') : '' }).catch(e => log(`[${id}] ${e.message}`)); return { acc: id };
    },
    'GET tele/qr': (q, s, u) => { const n = nick[u.searchParams.get('acc')]; return n?.tt.st === 'qr' && n.tt.chu ? { qr: ve(n.tt.chu), het: n.tt.het, chu: n.tt.chu } : {}; },
    'POST tele/ma': (q, s, u, b) => { const n = nick[b.acc]; if (!(n instanceof NickTele)) throw LOI(400, 'Ô này không phải Telegram'); try { n.traLoi(String(b.v || '').slice(0, 300)); } catch (e) { throw LOI(400, e.message); } return { ok: true }; },
    /* Messenger: chủ tài khoản tự lấy phiên facebook.com của mình, app không hỏi mật khẩu */
    'POST mess/vao': (q, s, u, b) => {
      if (b.hieu !== true) throw LOI(400, 'Cần xác nhận đã hiểu rủi ro trước khi nối Messenger'); if (!cauMess.co) throw LOI(400, 'Máy chủ chưa cài phần nối Messenger.'); const ck = docCookie(b.chu), th = thieuCookie(ck), tr = docMay(b.chu); if (th) throw LOI(400, th); if (cauMess.pc && !tr) throw LOI(400, 'Phần vừa chép không có thông tin trình duyệt. Làm lại bằng Chrome hoặc Edge trên máy tính, chọn đúng mục Copy as cURL rồi dán nguyên cả đoạn.');
      const xoa = boAcc.so('xoa'), L = kho.accs().filter(a => a.kind === 'mess' && !xoa.includes(a.id) && (!a.src || nick[a.id]?.mat) && !nick[a.id]?.dangVao), id = b.acc ? messCua(b.acc).acc : (L.find(a => kho.get(`${a.id}.uid`) === ck.c_user) || L.find(a => !a.src && !boAcc.an(a.id) && !kho.q('SELECT 1 FROM conv WHERE acc=? LIMIT 1').get(a.id)))?.id || null;
      try { cauMess.kiem(ck.c_user, id); } catch (e) { throw LOI(400, e.message); } if (id && boAcc.an(id)) boAcc.dua(id); /* đang xoá khỏi danh sách thì hiện lại ngay, để người dùng thấy đăng nhập tới đâu, hỏng vì sao */ const moi = id || themO('mess'); messCua(moi).vaoTk(ck, tr).catch(() => {}); return { acc: moi };
    },
    'POST mess/buoc': (q, s, u, b) => { const n = messCua(b.acc), t = {}; if (['restore', 'recovery_code', 'skip'].includes(b.history)) t.history = b.history; else if (/^(\d{6})?$/.test(b.pin ?? 'x')) t.pin = b.pin; else if (b.recovery_code === '') t.recovery_code = ''; else if (b.recovery_code) { t.recovery_code = String(b.recovery_code).replace(/[\s-]/g, '').slice(0, 80); if (t.recovery_code.length !== 40) throw LOI(400, 'Mã khôi phục của Messenger có 40 ký tự.'); } else throw LOI(400, 'Mã PIN gồm 6 chữ số'); if (!n.hoiGi) throw LOI(400, 'Bước này đã xong hoặc đã hết hạn.'); n.traLoi(t).catch(e => log(`[${b.acc}] ${e.message}`)); return { ok: true }; },
    /* Bấm @tên, link t.me, bot. Chỉ chạy khi người dùng bấm; việc gửi đi thì phải đang bật gửi tin. */
    'POST tele/mo': (q, s, u, b) => { const n = teleCua(b.acc); return zl((async () => { const tin = Number(b.tin) || 0, r = b.zid ? n.moNhom(String(b.zid), tin) : await n.moTen(String(b.ten || ''), { tin }); if (r.conv) bao('nap'); return r; })()); },
    'POST tele/bokenh': (q, s, u, b) => { choGui(); const n = botCua(String(b.id || '')); return zl((async () => { await n.boKenhNay(String(b.id)); bao('nap'); return { ok: true }; })()); },
    'POST tele/vaonhom': (q, s, u, b) => { choGui(); const n = teleCua(b.acc); return zl((async () => { const r = await n.vaoNhom(String(b.ten || '')); bao('nap'); return r; })()); },
    'POST bot/batdau': (q, s, u, b, sid) => { choGui(); chanKin(b.id, sid); const n = botCua(b.id); return zl((async () => { await n.batDau(String(b.id), String(b.start || '')); return { ok: true }; })()); },
    'POST bot/bam': (q, s, u, b, sid) => { choGui(); const m = kho.q('SELECT conv FROM msg WHERE r=?').get(Number(b.r)); if (!m) throw LOI(404, 'Không thấy tin này'); chanKin(m.conv, sid); return zl(botCua(m.conv).bam(Number(b.r), Number(b.i), Number(b.j), String(b.v ?? ''))); },
    'POST bot/so': (q, s, u, b, sid) => { choGui(); chanKin(b.id, sid); const n = botCua(b.id); return zl((async () => { await n.guiSo(String(b.id)); return { ok: true }; })()); },
    'POST mess/lichsu': async (q, s, u, b) => { try { await messCua(b.acc).lichSu(); } catch (e) { throw LOI(e.st || 409, e.message); } return { ok: true }; },
    'POST mess/huy': (q, s, u, b) => { messCua(b.acc).huy(); return { ok: true }; },
    /* WeChat: chủ tự quét mã bằng điện thoại. Đăng nhập ở đây thì WeChat trên máy tính khác bị thoát, nên chỉ chạy khi chủ bấm. */
    'POST wx/vao': (q, s, u, b) => {
      if (b.hieu !== true) throw LOI(400, 'Cần xác nhận đã hiểu rủi ro trước khi nối WeChat'); if (!cauWx.co) throw LOI(400, 'PC chưa cài phần nối WeChat.');
      const L = kho.accs().filter(a => a.kind === 'wx' && !a.src && !boAcc.an(a.id) && !nick[a.id]?.vaoGi), id = b.acc ? wxCua(b.acc).acc : L.find(a => !kho.q('SELECT 1 FROM conv WHERE acc=? LIMIT 1').get(a.id))?.id || themO('wx'); try { wxCua(id).vao({ quet: b.quet === true }); } catch (e) { throw LOI(400, e.message); } return { acc: id };
    },
    'GET wx/qr': async (q, s, u) => { const n = wxCua(u.searchParams.get('acc')), v = n.vaoGi; if (!v?.gen) return {}; try { return { qr: `data:image/png;base64,${(await n.qr()).toString('base64')}`, gen: v.gen, het: v.het }; } catch (e) { throw LOI(502, e.message); } },
    'POST wx/huy': (q, s, u, b) => { wxCua(b.acc).huy(); return { ok: true }; },
    'POST tele/huy': (q, s, u, b) => { const n = nick[b.acc]; if (n instanceof NickTele) n.huy(); return { ok: true }; },
    'POST luu/tao': async (q, s, u, b) => { if (b.moi === true) await mkLai(q, b.mk); if (luu.co && b.moi !== true) throw LOI(409, 'Đã có kho rồi'); if (luu.cu && b.moi !== true) throw LOI(409, 'Tài khoản này có kho cũ'); const n = nickKho(b.acc); return luu.tao({ uid: n.uid, taoKenh: () => kenhCua.tao(n) }); },
    'POST luu/dung': async (q, s, u, b) => { await mkLai(q, b.mk); await luu.moKhoa(String(b.chu || '')); const l = Object.values(nick).filter(n => n instanceof NickTele); for (const n of l) await n.ngungNap(true); try { return await luu.dungLai({ chu: String(b.chu || ''), mk: String(b.mk), xongBang: uid => { for (const n of l) n.ngungNap(false); noiLai(uid); } }); } finally { for (const n of l) n.ngungNap(false); } },
    'POST doc': (q, s, u, b) => { const a = kho.accs().find(a => a.id === b.acc && a.kind === 'zalo'); if (!a || laBot(a.id)) throw LOI(400, 'Không có tài khoản này'); doc.dat(a.id, b.bat === true); return { ok: true }; },
    'POST luu/ngay': async () => { if (!luu.co) throw LOI(400, 'Chưa có kho'); luu.doi = 0; await luu.nhip(true); return luu.tt(); },
    'POST luu/tim': async () => { const n = nickKho(); luu.daTim = null; await luu.vao(id => new kenhCua(n, id), n.uid, { tim: () => kenhCua.tim(n) }); return luu.tt(); },
    'POST mail': async (q, s, u, b) => { const h = hop[b.acc]; if (!h) throw LOI(400, 'Không phải ô mail'); const kia = kho.accs().find(a => a.kind === 'mail' && a.id !== b.acc && a.src && a.who.toLowerCase() === String(b.user || '').trim().toLowerCase()); if (kia) throw LOI(400, `Hộp thư này đang nối trong app rồi`); try { if (b.hang === 'microsoft') await h.ms(b); else await h.noi(b); } catch (e) { throw LOI(400, e.authenticationFailed ? 'Máy chủ mail từ chối đăng nhập. Kiểm tra địa chỉ và mật khẩu ứng dụng.' : e.code === 'ENOTFOUND' ? 'Không tìm thấy máy chủ mail này. Để trống ô máy chủ thì app tự dò.' : ['ECONNREFUSED', 'ETIMEDOUT', 'CONNECT_TIMEOUT', 'EHOSTUNREACH'].includes(e.code) ? 'Máy chủ mail này không trả lời. Kiểm tra lại tên máy chủ, hoặc để trống để app tự dò.' : /CERT|SELF_SIGNED|VERIFY_LEAF/.test(e.code || '') ? 'Chứng chỉ bảo mật của máy chủ mail này không khớp tên hoặc hết hạn, nên app chưa gửi mật khẩu vào. Để trống ô máy chủ thì app tự dò tên đúng.' : String(e.message).slice(0, 300)); } return { ok: true }; },
    'GET thu': (q, s, u) => ({ ds: thu.ds(u.searchParams.get('acc') || '') }), 'GET thu/mo': (q, s, u) => thu.mo(u.searchParams.get('nhap')), 'GET thu/goiy': async (q, s, u) => ({ ds: await thu.goiY(u.searchParams.get('q'), u.searchParams.get('acc') || '', Math.min(40, Number(u.searchParams.get('n')) || 0)) }),
    'POST thu/moi': (q, s, u, b, sid) => { if (b.r) chanKin(kho.q('SELECT conv FROM msg WHERE r=?').get(Number(b.r))?.conv, sid); return thu.moi(b); }, 'POST thu/luu': (q, s, u, b) => thu.luu(b), 'POST thu/bo': (q, s, u, b) => thu.bo(b.nhap), 'POST thu/gui': (q, s, u, b) => { choGui(); return thu.gui(b); },
    'GET thu/cai': (q, s, u) => thu.cai(acc(u.searchParams.get('acc'))), 'POST thu/cai': (q, s, u, b) => thu.datCai(acc(b.acc), b),
    /** Ảnh cho hộp thư: mật khẩu ứng dụng không cho lấy ảnh bên Google nên người dùng tự chọn */
    'POST thu/anh': (q, s, u, b) => {
      const a = acc(b.acc), id = `${a}:u:0`, cu = kho.q('SELECT path FROM anh WHERE id=?').get(id)?.path; if (a[0] !== 'm') throw LOI(400, 'Không phải hộp thư');
      if (b.tep) { const f = hang.tep(String(b.tep)); if (!f?.anh || f.size > 3e5) throw LOI(400, 'Ảnh này không dùng được'); kho.q("INSERT INTO anh(id,url,path,ts) VALUES(?,?,NULL,?) ON CONFLICT(id) DO UPDATE SET url=excluded.url,path=NULL,ts=excluded.ts").run(id, `data:;base64,${fs.readFileSync(f.path, 'base64')}`, Date.now()); hang.xoa(f.id); } else kho.q('DELETE FROM anh WHERE id=?').run(id);
      if (cu) fs.rmSync(cu, { force: true }); baoTT(); return { ok: true };
    },
    'POST mail/do': async (q, s, u, b) => { try { return await doMay(b.user, o.mailDo); } catch (e) { throw LOI(400, e.message); } },
    'POST acc': (q, s, u, b) => ({ id: themO(b.kind) }),
    'GET acc/xem': (q, s, u) => boAcc.xem(String(u.searchParams.get('acc') || '')),
    /* kieu: cat là xoá khỏi danh sách mà giữ tin, xoa là xoá hẳn cả tin. Không có kieu thì chỉ bỏ được ô trống. */
    'POST acc/bo': async (q, s, u, b) => {
      const a = kho.accs().find(a => a.id === b.acc); if (!a) throw LOI(400, 'Không có tài khoản này'); if (laBot(a.id)) throw LOI(400, 'Nick Zalo này do bot zalo-tg giữ đăng nhập nên không xoá ở đây được'); if (a.kind === 'tele' && luu.co && kho.get(`${a.id}.uid`) && kho.get(`${a.id}.uid`) === kho.get('luu.uid')) throw LOI(400, 'Tài khoản Telegram này đang giữ kho dữ liệu của mọi tài khoản nên không xoá được');
      if (b.kieu !== 'cat' && b.kieu !== 'xoa') { if (a.src) throw LOI(400, 'Ngắt tài khoản này trước đã'); const con = k => kho.q(`SELECT 1 FROM msg m JOIN conv c ON c.id=m.conv WHERE c.acc=?${k} LIMIT 1`).get(a.id); if (con(" AND m.kind<>'undo'")) throw LOI(400, 'Ô này còn tin đã về nên giữ lại'); if (con('')) { boAcc.xoa(a.id, a.name); return { ok: true }; } /* chỉ còn dấu của tin đã xoá: dọn nốt rồi bỏ ô */ boO(a.id); boAcc.boO(a.id); baoTT(); return { ok: true }; }
      if (a.src) await ngatAcc(a.id); if (kho.q("SELECT 1 FROM acc WHERE id=? AND src<>''").get(a.id)) throw LOI(502, 'Chưa ngắt được tài khoản này nên chưa xoá'); boAcc[b.kieu](a.id, a.name); return { ok: true };
    },
    'POST acc/dua': (q, s, u, b) => { boAcc.dua(String(b.acc || '')); return { ok: true }; },
    'POST ngat': async (q, s, u, b) => { await ngatAcc(b.acc); return { ok: true }; },
    'GET day': () => ({ khoa: day.cap().cong }), 'POST day': (q, s, u, b, sid) => day.dang(sid, b.may, b.thu !== false), 'POST day/bo': (q, s, u, b) => day.bo(b.ep),
    'POST phien/bo': (q, s, u, b) => { if (!/^[0-9a-f]{16}$/.test(b.id || '')) throw LOI(400, 'Sai mã'); kho.q("DELETE FROM phien WHERE id LIKE ?").run(`${b.id}%`); soatNghe(); return { ok: true }; },
    'POST lop2/tao': async (q, s, u, b) => { await mkLai(q, b.mk); return cua.tao(); }, 'POST lop2/bat': async (q, s, u, b) => { const r = await cua.bat(b.ma); soatNghe(); baoTT(); return r; }, 'POST lop2/tat': async (q, s, u, b) => { await mkLai(q, b.mk); cua.tat(); soatNghe(); baoTT(); return { ok: true }; },
    'POST matkhau': async (q, s, u, b, sid) => { await mkLai(q, b.cu); if (String(b.moi || '').length < 8) throw LOI(400, 'Mật khẩu mới cần ít nhất 8 ký tự'); kho.set('mk', await bam(String(b.moi))); luu.theoMk(String(b.moi)).catch(e => log(`[lưu] ${e.message}`)); kho.q('DELETE FROM phien WHERE id<>?').run(sid); soatNghe(); return { ok: true }; },
    ...loiThem({ kho, nick, so, hang, soi, zl, tung, bat: choGui, bao, nhan, phan, xoaApp, chanKin }),
    /* Ghi âm cuộc gọi */
    'GET ghi': () => ({ ds: ghi.ds() }), 'GET ghi/gan': (q, s, u) => { const g = ghi.dong(u.searchParams.get('g')); if (!g) throw LOI(404, 'Không có bản ghi này'); return { ds: ghi.gan2(g) }; },
    'POST ghi/ghep': (q, s, u, b) => { const g = ghi.dong(b.g); if (!g) throw LOI(404, 'Không có bản ghi này'); return ghi.gan(g, b.r); }, 'POST ghi/go': (q, s, u, b) => ghi.go(Number(b.r), Number(b.i) || 0), 'POST ghi/chu': (q, s, u, b) => ghi.yeuCau(Number(b.r)),
    'POST ghi/xoa': (q, s, u, b) => ghi.xoa(b.g ? ghi.dong(b.g) : ghi.cua(b.r).find(g => g.i === (Number(b.i) || 0))),
    'POST ghi/may': async (q, s, u, b) => { await mkLai(q, b.mk); const r = ghi.themMay(b.ten, b.acc); return { ...r, noi: Buffer.from(JSON.stringify({ u: cua.mien ? `https://${cua.mien}` : 'http://localhost:8787', m: r.ma })).toString('base64url') }; }, 'POST ghi/may/bo': (q, s, u, b) => ghi.boMay(b.id),
    'GET cuocgoi': () => ({ c: cuoc.tt() }), 'POST cuocgoi/di': (q, s, u, b, sid) => cuoc.di(String(b.conv || ''), sid), 'POST cuocgoi/vao': (q, s, u, b, sid) => cuoc.vao(b.so, sid), 'POST cuocgoi/tat': (q, s, u, b) => cuoc.tat1(b.so), 'POST cuocgoi/mic': (q, s, u, b) => cuoc.camMic(b.so, b.tat === true), 'POST cuocgoi/ghi': (q, s, u, b) => cuoc.ghiAm(b.so, b.bat === true),
    'POST ghi/set': (q, s, u, b) => { if (typeof b.app === 'boolean') kho.set('goi.ghi', b.app); if (typeof b.chuong === 'boolean') kho.set('goi.nhan', b.chuong); if (typeof b.chu === 'boolean') kho.set('ghi.chu', b.chu); if (typeof b.vps === 'boolean') kho.set('ghi.vps', b.vps); if ([0, 30, 90, 180, 365].includes(b.giu)) kho.set('ghi.giu', b.giu); baoTT(); return ghi.tt(); },
    'POST ra': (q, s, u, b, sid) => { kho.q('DELETE FROM phien WHERE id=?').run(sid); soatNghe(); s.setHeader('set-cookie', 'mm=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'); return { ok: true }; },
  };
  const than = (q, to = 1e5) => new Promise((ok, ko) => { let n = 0; const h = setTimeout(() => { ko(LOI(408, 'Gửi quá chậm')); q.destroy(); }, 30_000); const c = []; q.on('data', d => { n += d.length; if (n > to) { ko(LOI(413, 'Quá lớn')); q.destroy(); } else c.push(d); }).on('close', () => clearTimeout(h)).on('end', () => { try { ok(c.length ? JSON.parse(Buffer.concat(c).toString('utf8')) : {}); } catch { ko(LOI(400, 'Sai dạng')); } }).on('error', ko); });
  const ra = (s, st, o) => { const b = Buffer.from(JSON.stringify(o)); s.writeHead(st, { 'content-type': KIEU['.json'], 'content-length': b.length, 'cache-control': 'no-store' }); s.end(b); };

  /** Loại xem được ngay trong app. Thư hay ghi kiểu chung chung nên phải xem cả đuôi tệp. */
  const laPdf = p => { const f = fs.openSync(p, 'r'), b = Buffer.alloc(1024); try { fs.readSync(f, b, 0, 1024, 0); } finally { fs.closeSync(f); } return b.includes('%PDF'); };
  const kieuTep = f => { const t = XEM.test(f.mime || '') ? f.mime : XEM.test(mimeOf(f.name || '')) ? mimeOf(f.name || '') : ''; return t === 'application/pdf' && /\.(?!pdf$)[a-z\d]{2,5}$/i.test(f.name || '') && !laPdf(f.path) ? '' : t; }, DANG = Symbol('đang lấy'); // có thư ghi hoá đơn .xml là PDF
  /** Bot có thể đổi ảnh trong tin cũ mà số tin giữ nguyên: ảnh loại đó không cho trình duyệt giữ lại */
  const giuLau = (r, giay) => `private, ${kho.q("SELECT 1 FROM msg WHERE r=? AND json_extract(x,'$.pid') IS NOT NULL").get(Number(r)) ? 'no-cache' : `max-age=${giay}`}`;
  const guiTep = async (q, s, u, m) => {
    const r = Number(m[1]), i = Number(m[2] || 0), k = `${r}:${i}`, co = u.searchParams.get('co');
    const lay = async () => { const f = await tep.lay(r, i); if (f) return f; const t = tep.dong(r, i); return t?.st === 'lon' && t.size <= TO_NHAT ? tep.lay(r, i) : null; }; // lượt tải nền đang chạy chỉ nhận tệp nhỏ, nên hỏi lại lần nữa với mức đầy đủ
    let f; if (co === null) f = await lay(); else { // màn hình hỏi: có chưa, đang lấy tới đâu. co=1 là hỏi tiếp, lần lấy trước vừa hỏng thì báo luôn chứ không lấy lại từ đầu
      const c = tep.cuoi.get(k); if (co === '1' && !tep.dangLay(r, i) && c && Date.now() - c.luc < 6e4) throw c.e; const p = lay(); p.catch(() => {}); f = await Promise.race([p, new Promise(x => setTimeout(() => x(DANG), o.choTep ?? 1200).unref?.())]); if (f === DANG) return ra(s, 202, { dang: true, ...tep.dangLay(r, i) });
    }
    if (!f) throw LOI(404, suu.lyDo(r, i)); const loai = kieuTep(f), name = (f.name || 'tep').replace(/[\r\n"]/g, '');
    if (co !== null) return ra(s, 200, { ok: true, xem: loai === 'application/pdf' ? 'pdf' : loai.split('/')[0], ten: name, size: f.size, ban: tep.thay.get(k) });
    const tho = u.searchParams.has('x'), mime = !tho && loai || 'application/octet-stream', tai = u.searchParams.has('dl') || (!tho && !loai); // x: cho trình xem PDF của app đọc, không để lộ là PDF kẻo chương trình tải tệp trên máy giành mất
    const h = { 'content-type': mime, 'accept-ranges': 'bytes', 'cache-control': f.size ? giuLau(r, 604800) : 'no-store', ...(tho ? {} : { 'content-disposition': `${tai ? 'attachment' : 'inline'}; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}` }) }; return guiKhuc(q, s, f.path, h);
  };
  /** Ảnh, tệp người dùng gửi cho trợ lý. Cùng kiểu địa chỉ với tệp trong tin để trình xem dùng chung: f là bản gốc, v vừa màn hình, t ảnh nhỏ. */
  const guiKem = async (q, s, u, kieu, k) => {
    const t = kem.tep(k); if (!t) throw LOI(404, 'Tệp này đã được dọn khỏi máy chủ.'); const h = { 'cache-control': 'private, max-age=604800', 'accept-ranges': 'bytes' };
    if (kieu !== 'f') { const f = await kem.anh(k, kieu === 't' ? 480 : 1600, 82); if (!f) throw LOI(404, 'Không phải ảnh'); return guiKhuc(q, s, f, { ...h, 'content-type': 'image/jpeg' }); }
    const loai = kieuTep({ name: t.name, path: t.path }), ten = t.name.replace(/[\r\n"]/g, ''); if (u.searchParams.has('co')) return ra(s, 200, { ok: true, xem: loai === 'application/pdf' ? 'pdf' : (loai || '').split('/')[0], ten, size: t.size });
    const tho = u.searchParams.has('x'), tai = u.searchParams.has('dl') || !loai; return guiKhuc(q, s, t.path, { ...h, 'content-type': (!tho && loai) || 'application/octet-stream', ...(tho ? {} : { 'content-disposition': `${tai ? 'attachment' : 'inline'}; filename="${ten.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(ten)}` }) });
  };
  /** Gửi một tệp, chỉ khúc trình duyệt xin nếu nó xin khúc (tua nhạc, video) */
  const guiKhuc = (q, s, p, h) => {
    const st = fs.statSync(p), g = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
    if (g && (g[1] || g[2])) { const a = g[1] ? Number(g[1]) : Math.max(0, st.size - Number(g[2])), z = g[1] && g[2] ? Math.min(Number(g[2]), st.size - 1) : st.size - 1; if (a > z || a >= st.size) { s.writeHead(416, { 'content-range': `bytes */${st.size}` }); return s.end(); } s.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${st.size}`, 'content-length': z - a + 1 }); return fs.createReadStream(p, { start: a, end: z }).on('error', () => s.destroy()).pipe(s); }
    s.writeHead(200, { ...h, 'content-length': st.size }); if (!st.size) return s.end(); fs.createReadStream(p, { end: st.size - 1 }).on('error', () => s.destroy()).pipe(s);
  };
  /** Trình xem PDF của Mozilla (pdfjs-dist), chỉ đưa ra đúng những thư mục nó cần. Phần giải mã ảnh quét chạy bằng WebAssembly trong luồng riêng nên chỉ luồng đó được phép. */
  const PDFJS = path.join(GOC, 'node_modules', 'pdfjs-dist'), guiPdfjs = (q, s, f) => {
    const d = path.join(PDFJS, f); if (!/^(legacy\/(build|web)(\/images)?|cmaps|standard_fonts|wasm|iccs)\/[\w-][\w.-]*$/.test(f) || !fs.existsSync(d)) throw LOI(404, 'Không có'); const st = fs.statSync(d), et = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
    if (/worker/.test(f)) s.setHeader('content-security-policy', `${CSP.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")}`); if (q.headers['if-none-match'] === et) { s.writeHead(304); return s.end(); }
    s.writeHead(200, { 'content-type': { '.mjs': KIEU['.js'], '.wasm': 'application/wasm' }[path.extname(d)] || KIEU[path.extname(d)] || 'application/octet-stream', 'content-length': st.size, etag: et, 'cache-control': 'public, max-age=86400' }); fs.createReadStream(d).pipe(s);
  };
  /** Gói Claude gần hết hạn mức thì báo trước cho màn hình, để người dùng không bị bất ngờ */
  const canHan = () => { const h = claude.hanMuc; return h && h.dung >= .9 && h.den > Date.now() && h.ts > Date.now() - 6 * 36e5 ? { dung: h.dung, tuan: h.tuan, den: h.den } : null; };
  const hoi = async (q, s, b) => {
    const c = String(b.q || '').trim().slice(0, 2000); if (!c && !b.kem?.length) throw LOI(400, 'Chưa có câu hỏi'); const cv = b.conv ? kho.conv(String(b.conv)) : null; if (b.conv && !cv) throw LOI(404, 'Không có cuộc trò chuyện này'); if (cv && !(cv.ai && cv.aai)) throw LOI(403, 'Đang không cho trợ lý đọc cuộc trò chuyện này.'); if (!claude.co) throw LOI(400, 'Máy chủ chưa có Claude'); const K = kem.nhan(hang, b.kem);
    s.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); const A = new AbortController(); s.on('close', () => A.abort());
    const day = (t, d) => { if (!s.writableEnded) s.write(`data: ${JSON.stringify({ t, d })}\n\n`); };
    const nhip = setInterval(() => { if (!s.writableEnded) s.write(': \n\n'); }, 20_000); // nghe một bản ghi dài có khi mất mấy phút, giữ đường khỏi bị cắt
    try { await tro.tra(c, { ra: day, signal: A.signal, conv: cv, tom: !!b.tom, kem: K, lai: !!b.lai }); } catch (e) { if (!A.signal.aborted) log(`[trợ lý] ${e.message}`); day('loi', e.han ? `Gói Claude đang chạm hạn mức, ${e.den > Date.now() ? `tới ${gio(e.den).slice(11)} ngày ${gio(e.den).slice(0, 5)} mới có lại` : 'đợi hết giờ chờ rồi hỏi lại'}.` : e.st ? e.message : 'Em chưa trả lời được, hỏi lại giúp em.'); } finally { clearInterval(nhip); } s.end();
  };

  const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self'; font-src 'self'; connect-src 'self'; frame-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
  /* Trang của một bức thư do người lạ viết: không mã, không biểu mẫu, không tải gì ngoài hình đi qua máy chủ này. Mở thẳng địa chỉ này ở thẻ riêng cũng vẫn bị khoá như trong khung. */
  const CSP_THU = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'; sandbox allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation";
  const nenGz = promisify(gzip), guiThu = async (q, s, r, n) => {
    if (n !== undefined) { const h = await gocThu.hinh(r, n); s.setHeader('content-security-policy', "default-src 'none'; sandbox"); s.writeHead(200, { 'content-type': h.mime, 'content-length': h.b.length, 'cache-control': 'private, max-age=604800' }); return s.end(h.b); }
    const t = await gocThu.trang(r); if (!t) throw LOI(404, 'Thư này chỉ có chữ'); const gon = /\bgzip\b/.test(q.headers['accept-encoding'] || ''), b = gon ? await nenGz(t.html) : Buffer.from(t.html);
    s.setHeader('content-security-policy', CSP_THU); s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': b.length, 'cache-control': 'private, no-cache', vary: 'accept-encoding', ...(gon ? { 'content-encoding': 'gzip' } : {}) }); s.end(b);
  };
  const sv = http.createServer(async (q, s) => {
    s.setHeader('x-content-type-options', 'nosniff'); s.setHeader('referrer-policy', 'no-referrer'); s.setHeader('content-security-policy', CSP); s.setHeader('cross-origin-resource-policy', 'same-origin'); s.setHeader('x-robots-tag', 'noindex, nofollow'); if (q.headers['x-forwarded-proto'] === 'https') s.setHeader('strict-transport-security', 'max-age=31536000');
    try {
      if (!cua.nhan(q)) throw LOI(421, 'Sai địa chỉ');
      const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname);
      if (p.startsWith('/api/') || /^\/[fastuvghqmn]\//.test(p)) {
        const post = q.method === 'POST'; if (!post && q.method !== 'GET') throw LOI(405, 'Không hỗ trợ'); if (post && (q.headers['x-mm'] !== '1' || !(['/api/tailen', '/api/maytinh/khuc'].includes(p) ? /^application\/octet-stream/ : /^application\/json/).test(q.headers['content-type'] || ''))) throw LOI(403, 'Yêu cầu không hợp lệ');
        if (post && p.startsWith('/api/maytinh/')) return ra(s, 200, await ghi.cuaMay(p.slice(13), q, u, than)); // chương trình ghi âm trên máy tính, có mã riêng
        const k = p.slice(5), sid = phien(q);
        if (p === '/api/vao' && !post) return ra(s, 200, { co: !!kho.get('mk'), vao: !!sid, khoa: cua.ngoai(q) && !cua.lop2 });
        if (p === '/api/vao') {
          const bb = await than(q), r = await cua.vao(q, bb); if (r.ma) return ra(s, 200, r); luu.theoMk(String(bb.mk || '')).catch(e => log(`[lưu] ${e.message}`)); moPhien(q, s); if (r.ngoai) maLa(`${tenMay(q.headers['user-agent'])} vừa đăng nhập từ ngoài.`, 'Không phải bạn thì vào Cài đặt, đăng xuất máy đó rồi đổi mật khẩu.'); return ra(s, 200, { ok: true });
        }
        if (!sid) throw LOI(401, 'Cần đăng nhập');
        const gh = /^\/h\/([0-9a-f-]{36})$/.exec(p); if (gh) { const g = ghi.dong(gh[1]); if (g?.st !== 'cho' || !fs.existsSync(g.path)) throw LOI(404, 'Không có bản ghi này'); return guiKhuc(q, s, g.path, { 'content-type': g.path.endsWith('.wav') ? 'audio/wav' : 'audio/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, no-cache' }); }
        const kg = /^\/([ftv])\/k([0-9a-f]{24})(?:\/0)?$/.exec(p); if (kg) return await guiKem(q, s, u, kg[1], kg[2]);
        const m = /^\/f\/(\d+)(?:\/(\d+))?$/.exec(p); if (m) return await guiTep(q, s, u, m);
        const h = /^\/a\/([ztmfw]\d:[ugqb]:-?\d+)$/.exec(p); if (h) { const f = await tep.layAnh(h[1]); if (!f) throw LOI(404, 'Chưa có ảnh'); const b = await fs.promises.readFile(f.path); s.writeHead(200, { 'content-type': f.mime, 'content-length': b.length, 'cache-control': u.searchParams.has('v') ? 'private, max-age=2592000, immutable' : 'private, no-cache' }); return s.end(b); }
        const gi = /^\/g\/([\w-]{1,80})$/.exec(p); if (gi) { const g = hang.timGif(gi[1]), f = g && await tep.layGif(g).catch(() => null); if (!f) throw LOI(404, 'Không có ảnh này'); s.writeHead(200, { 'content-type': f.mime, 'content-length': f.b.length, 'cache-control': 'private, max-age=604800' }); return s.end(f.b); }
        // /s/số: nhãn dán Zalo. /n/số: nhãn dán Telegram, /n/r<số tin>: nhãn dán trong một tin Telegram, /n/b và /n/z: hình đại diện của một bộ. Thêm /d là hình chạy động.
        const nd = /^\/n\/([rbz]?)(\d{1,20})(\/d)?$/.exec(p); if (nd) {
          const [, l, so, d] = nd; let f = null; if (l === 'z') f = await khoDan.biaZalo(Number(so)); else { let id = so; if (l === 'r') { const c = kho.q("SELECT conv FROM msg WHERE r=? AND kind='sticker'").get(Number(so)); if (!c) throw LOI(404, 'Không có nhãn dán này'); chanKin(c.conv, sid); id = await khoDan.trongTin(so).catch(() => ''); } if (l === 'b') id = await khoDan.tg(u.searchParams.get('acc'))?.bia(so).catch(() => ''); if (id) f = await khoDan.hinhTg(id, !!d).catch(() => null); }
          if (!f) throw LOI(404, 'Không có nhãn dán này'); const b = await fs.promises.readFile(f), k = KIEUHINH(b); if (!k) throw LOI(404, 'Không có nhãn dán này'); s.writeHead(200, { 'content-type': k, 'content-length': b.length, 'cache-control': l === 'r' ? 'private, max-age=604800' : 'private, max-age=31536000, immutable' }); return s.end(b);
        }
        const dn = /^\/s\/(\d{1,12})(\/d)?$/.exec(p); if (dn) { const f = dn[2] ? await khoDan.dongZalo(dn[1]) : await tep.layDan(dn[1]); if (!f) throw LOI(404, 'Không có nhãn dán này'); const b = await fs.promises.readFile(f); s.writeHead(200, { 'content-type': KIEUHINH(b) || 'image/png', 'content-length': b.length, 'cache-control': 'private, max-age=31536000, immutable' }); return s.end(b); }
        const nq = /^\/q\/(\d+)$/.exec(p); if (nq) { const m = kho.q("SELECT conv,x FROM msg WHERE r=? AND kind='other'").get(Number(nq[1])), z = m && JSON.parse(m.x).nh?.qr; if (!z) throw LOI(404, 'Không có mã này'); chanKin(m.conv, sid); const v = ve(z), b = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 ${v.n + 6} ${v.n + 6}"><path fill="#fff" d="M-3-3h${v.n + 6}v${v.n + 6}h-${v.n + 6}z"/><path d="${v.d}"/></svg>`); s.writeHead(200, { 'content-type': 'image/svg+xml', 'content-length': b.length, 'cache-control': 'private, max-age=604800' }); return s.end(b); }
        const mt = /^\/m\/(\d+)(?:\/(\d{1,4}))?$/.exec(p); if (mt) { const c = kho.q("SELECT conv FROM msg WHERE r=? AND kind='mail'").get(Number(mt[1])); if (!c) throw LOI(404, 'Không thấy thư này'); chanKin(c.conv, sid); return await guiThu(q, s, Number(mt[1]), mt[2] && Number(mt[2])); }
        const tg = /^\/t\/g(\d{1,20})$/.exec(p); if (tg) { const c = kho.conv(u.searchParams.get('id') || ''); if (!c) throw LOI(404, 'Không có ảnh này'); chanKin(c.id, sid); const x = nick[c.acc]?.nhoGhim?.get(c.id)?.ds.find(x => x.id === tg[1]), b = x?.thumb ? await suu.taiHinh(x.thumb) : null, k = b && KIEUHINH(b); if (!k) throw LOI(404, 'Zalo không còn giữ ảnh này'); s.writeHead(200, { 'content-type': k, 'content-length': b.length, 'cache-control': 'private, max-age=86400' }); return s.end(b); } // ảnh nằm trong mục ghim mà tin gốc không có trong app
        const tn = /^\/t\/(\d+)$/.exec(p); if (tn) { const f = await suu.nho(Number(tn[1])); if (!f) throw LOI(404, 'Không còn ảnh này'); const b = await fs.promises.readFile(f); s.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': b.length, 'cache-control': giuLau(tn[1], 2592000) }); return s.end(b); }
        const vn = /^\/v\/(\d+)$/.exec(p); if (vn) { const f = await suu.vua(Number(vn[1])); if (!f) return await guiTep(q, s, u, vn); const b = await fs.promises.readFile(f); s.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': b.length, 'cache-control': giuLau(vn[1], 2592000) }); return s.end(b); }
        const ug = /^\/u\/([0-9a-f]{24})$/.exec(p); if (ug) { const f = hang.tep(ug[1]); if (!f?.anh) throw LOI(404, 'Không có'); s.writeHead(200, { 'content-type': { '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }[path.extname(f.name)] || 'image/jpeg', 'content-length': f.size, 'cache-control': 'private, max-age=3600' }); return fs.createReadStream(f.path).on('error', () => s.destroy()).pipe(s); }
        if (k === 'tailen' && post) { const g = x => u.searchParams.get(x) || ''; return ra(s, 200, g('id') || g('tong') ? await hang.nhanKhuc(q, { ten: g('ten'), tong: g('tong'), id: g('id'), tu: g('tu') }) : await hang.nhan(q, g('ten'))); }
        if (k === 'goi' && !post) return await suu.goi((u.searchParams.get('r') || '').split(','), s, u.searchParams.get('ten') || undefined);
        if (k === 'nghe') { s.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); s.write('retry: 3000\n\n'); s.phien = sid; const nen = u.searchParams.get('nen') === '1', o1 = nen ? ngheNen : nghe; o1.add(s); /* trang mở từ bản cũ không tự lên bản mới được, chỉ còn cách nhắc */ const cu = !nen && !u.searchParams.has('b'), nhacCu = () => s.write(`event: cua\ndata: ${JSON.stringify({ t: 'App có bản mới.', b: 'Bấm F5 để tải lại trang, trên điện thoại thì đóng app rồi mở lại.' })}\n\n`); let nhip = 0; if (cu) nhacCu(); const t = setInterval(() => { soatNghe(); s.write(': \n\n'); if (cu && ++nhip % 24 === 0) nhacCu(); }, nen ? 120_000 : 25_000); s.on('close', () => { clearInterval(t); o1.delete(s); }); return; }
        const b = post ? await than(q, /^(thu\/|gui$|nhap$|chuyen$|suatin$|mess\/vao$)/.test(k) ? 2e6 : 1e5) : {}; if (k === 'hoi' && post) { chanKin(b.conv, sid); return await hoi(q, s, b); }
        const f = API[`${q.method} ${k}`]; if (!f) throw LOI(404, 'Không có'); for (const id of [u.searchParams.get('id'), u.searchParams.get('conv'), b.id, b.conv]) if (typeof id === 'string') chanKin(id, sid); return ra(s, 200, await f(q, s, u, b, sid) ?? {});
      }
      if (p.startsWith('/pdfjs/')) return guiPdfjs(q, s, p.slice(7));
      const f = p === '/' ? 'index.html' : p.slice(1); if (!/^[\w-]+(\/[\w.-]+)?\.?[\w-]*\.[a-z0-9]+$/i.test(f) || f.includes('..')) throw LOI(404, 'Không có');
      const d = path.join(GOC, 'public', f); if (!fs.existsSync(d)) throw LOI(404, 'Không có'); const st = fs.statSync(d), goc = f === 'index.html', et = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}${goc ? `-${BAN}` : ''}"`;
      if (q.headers['if-none-match'] === et) { s.writeHead(304); return s.end(); } if (goc) { const b = Buffer.from(fs.readFileSync(d, 'utf8').replace('<html lang="vi">', `<html lang="vi" data-ban="${BAN}">`)); s.writeHead(200, { 'content-type': KIEU['.html'], 'content-length': b.length, etag: et, 'cache-control': 'no-cache' }); return s.end(b); } s.writeHead(200, { 'content-type': KIEU[path.extname(d)] || 'application/octet-stream', 'content-length': st.size, etag: et, 'cache-control': f.startsWith('font/') ? 'max-age=31536000, immutable' : 'no-cache' }); fs.createReadStream(d).pipe(s);
    } catch (e) { if (!e.st && e.code !== 'ERR_STREAM_PREMATURE_CLOSE' /* trình duyệt ngắt giữa chừng, bên đó tự gửi lại */) log(`[lỗi] ${q.method} ${q.url?.split('?')[0]} ${e.stack || e}`); if (!s.headersSent) ra(s, e.st || 500, { loi: e.st ? e.message : 'Máy chủ gặp lỗi, thử lại.' }); else s.destroy(); }
  });
  /* Đường tiếng của cuộc gọi trong app. Trình duyệt không tự chặn trang lạ mở WebSocket nên phải xét nơi gọi tới. */
  sv.on('upgrade', (q, sock, dau) => {
    const thoi = st => { sock.end(`HTTP/1.1 ${st} ${http.STATUS_CODES[st] || 'Loi'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }; sock.on('error', () => {});
    try { const u = new URL(q.url, 'http://x'), sid = cua.nhan(q) ? phien(q) : null; let noi = ''; try { noi = new URL(q.headers.origin).host; } catch { /* không có nơi gọi */ } if (u.pathname !== '/tieng') return thoi(404); if (noi !== q.headers.host) return thoi(403); if (!sid) return thoi(401); cuoc.noiWs(q, sock, dau, sid, u.searchParams.get('ma') || '').catch(e => { if (!e.st) log(`[gọi] nối tiếng: ${e.message}`); if (!sock.destroyed) thoi(e.st || 500); }); } catch { thoi(400); }
  });
  sv.requestTimeout = 0; await new Promise((ok, ko) => sv.once('error', ko).listen(PORT, '127.0.0.1', ok)); log(`Một mối chạy ở http://127.0.0.1:${sv.address().port}, dữ liệu ${DATA}`);
  viec.vaNhac(); moiLuc(() => choTL.xet(nghe.size ? 10 : 60), o.nhip ? 300 : 6e4);
  moiLuc(async () => { const g = gioVN().slice(11, 16); if (!nghe.size && (g < '06:30' || g > '22:30') && kho.get('xong.ban') === BAN_XET) return; if ((Date.now() - kho.get('xong.soat', 0) > 20 * 36e5 && g >= '06:30') || (kho.get('xong.ban') !== BAN_XET && process.uptime() > 180)) await tuXong.soat(); await tuXong.quet(nghe.size ? 10 : 45); }, o.nhip ? 300 : 6e4); const xong = chayNguon().catch(e => { nhap.st = 'loi'; nhap.loi = e.message; log(`[nguồn] ${e.stack}`); });
  if (o.nhip && !o.xong) tuXong.tat = true; if (o.nhip && !o.cho) choTL.tat = true; else xong.then(() => choTL.het()); // chạy thử thì chỉ bật khi bài thử cần
  const tat = async () => { if (bot) bot.dung = true; choTL.tat = true; truy.dung = true; tuXong.tat = true; clearTimeout(gom); hen.forEach(clearInterval); capN.dung(); hang.tat(); luu.dung = true; doc.dung = true; tep.dung = true; suu.dung = true; suu.muc.dung = true; gop.dung = true; soi.dung = true; theZ.dung = true; ghi.tat(); day.dung = true; await cuoc.tat(); may.dong(); if (tele) { tele.dung = true; await tele.dong?.(); } for (const x of new Set([...Object.values(nick), ...Object.values(hop), ...(cau ? [cau] : [])])) x.dungLai(); await cauMess.tat(); cauWx.tat(); for (const r of [...nghe, ...ngheNen]) r.end(); await xong; await new Promise(r => { sv.close(r); sv.closeAllConnections(); }); await luu.ngot(); luu.tat(); await timMuc.tat1(); try { bot?.db?.close(); } catch { /* đã đóng */ } kho.close(); };
  return { port: sv.address().port, choTL, tuXong, ghi, cuoc, suu, viec, kho, so, day, cua, soi, may, hang, bot, tele, tep, tro, nick, cauMess, cauWx, hop, gocThu, luu, doc, boAcc, tat, xong };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = await dung(); let r = false;
  for (const g of ['SIGTERM', 'SIGINT']) process.on(g, () => { if (r) return; r = true; setTimeout(() => process.exit(0), 5000).unref(); a.tat().then(() => process.exit(0), () => process.exit(1)); });
  process.on('unhandledRejection', e => console.error('[bỏ sót]', e?.stack || e));
}
