// Gọi thoại ngay trong app: giữ một cuộc gọi tại một thời điểm, nối trình duyệt với đường tiếng, ghi âm, báo trạng thái cho mọi cửa sổ đang mở.
// Hiện chỉ gọi được bằng nick Zalo mà app tự giữ đăng nhập. Zalo 1 do bot zalo-tg giữ nên không gọi ở đây được.
import { randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CuocZalo, ngheGoi, themGoi } from './goi-zalo.mjs';
import { DuongRieng } from './goi-noi.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), CAU_BAO = fileURLToPath(new URL('../public/tieng/ghi-am.wav', import.meta.url));
const chuGiay = s => (s < 60 ? `${s} giây` : `${Math.floor(s / 60)} phút${s % 60 ? ` ${s % 60} giây` : ''}`);
/** vao: trình duyệt phải nối tiếng trong bao lâu. lai: trình duyệt rớt thì đợi nối lại bao lâu. im: bên kia không có gói tiếng nào bao lâu thì tắt (kể từ lúc app báo). dong: đợi dòng cuộc gọi của Zalo. xet: hết cuộc nhỡ bao lâu mà điện thoại vẫn không trả lời thì coi là nó không nhận được. cau: tự ghi thì nối máy bao lâu mới phát câu báo. */
const MOC = { vao: 20_000, lai: 20_000, im: 20_000, dong: 60_000, cau: 2000, xet: 30_000 };

/** Điện thoại làm được gì với cuộc gọi tới, do app Android báo về */
const REO = { keu: 'điện thoại đã đổ chuông', im: 'điện thoại đã hiện cuộc gọi nhưng máy đang để im lặng', kenh: 'điện thoại chỉ hiện nhỏ, vì mục Có người gọi tới của app bị hạ mức', tat: 'điện thoại nhận được nhưng thông báo của app đang bị tắt' };
export class Goi {
  /** nick(): các tài khoản đang nối. coNguoi(): số cửa sổ app đang mở. day: thông báo đẩy cho trình duyệt. dayApp: đánh thức app Android đã đóng. baoIm(t, b): nói với chủ máy là điện thoại không nhận được cuộc gọi. */
  constructor({ kho, ghi, bao = () => {}, day, dayApp, nick = () => ({}), coNguoi = () => 0, dem = () => '', baoIm = () => {}, log = console.log, moTieng = o => new DuongRieng(o), moc = {}, mocZalo = {} }) { Object.assign(this, { kho, ghi, bao, day, dayApp, nick, coNguoi, dem, baoIm, log, moTieng, moc: { ...MOC, ...moc }, mocZalo }); this.c = null; this.ma = new Map(); this.go = new Map(); this.henDong = new Set(); }

  /** Nick Zalo vừa nối: gắn phần gọi vào. Nối lại thì gỡ phần của lần trước. */
  gan(acc, api, uid) { this.go.get(acc)?.(); this.go.delete(acc); if (typeof api?.custom !== 'function' || !api.listener) return; themGoi(api); this.go.set(acc, ngheGoi(api, e => { try { this.tin(acc, api, String(uid), e); } catch (x) { this.log(`[gọi] ${x.message}`); } }, this.log)); }
  /** Nick này gọi được không */
  duoc(acc) { return typeof this.nick()[acc]?.api?.mmGoi === 'function'; }

  /* ---- trạng thái cho màn hình ---- */
  tt() { const c = this.c; return c ? { so: c.z.so, conv: (!c.an && c.conv) || undefined, acc: c.acc, ten: c.ten, anh: c.anh, di: c.z.goi, st: c.z.st === 'dang' ? 'nhan' : c.z.st, video: c.z.video || undefined, giay: c.z.st === 'noi' ? Math.round((Date.now() - c.z.luc) / 1000) : undefined, cam: c.cam || undefined, kiaCam: c.z.kiaCam || undefined, im: c.im || undefined, roi: (c.roi && ['noi', 'nhan'].includes(c.z.st)) || undefined, ghi: c.ghi ? (c.nghi ? 'nghi' : 'dang') : undefined, loiGhi: c.loiGhi, ly: c.ly } : null; }
  ve() { this.bao('cuocgoi', { c: this.tt() }); }

  /* ---- cuộc gọi nhỡ, để điện thoại mất mạng hay bị đóng băng lúc đó thì mở lại vẫn biết ---- */
  ghiNho(c) { const l = (this.kho.get('goi.dsnho') || []).filter(x => x.so !== c.z.so); l.push({ so: c.z.so, conv: (!c.an && c.conv) || '', ten: c.ten, luc: c.luc0, het: Date.now(), video: c.z.video || undefined }); this.kho.set('goi.dsnho', l.slice(-30)); }
  /** Những cuộc nhỡ sau giờ tu, không quá một ngày. Tính theo lúc hết cuộc: điện thoại có thể đã hỏi giữa hồi chuông rồi mới bị dọn khỏi bộ nhớ. Cuộc trò chuyện vừa bị ẩn thì không nói tên. */
  dsNho(tu) { const moc = Math.max(Number(tu) || 0, Date.now() - 864e5); return (this.kho.get('goi.dsnho') || []).filter(x => (x.het || x.luc) > moc).map(x => (x.conv && this.kho.conv(x.conv)?.kin ? { ...x, conv: '', ten: 'Người trong mục ẩn' } : x)); }
  /** Điện thoại nói nó đã đổ chuông. Chỉ để ghi nhật ký: lần sau có ai kêu máy im thì nhìn là biết đứt ở đâu. */
  reo(so, duong, tt, sid) {
    const c = this.c, keu = REO[tt] || REO.keu, qua = duong === 'day' ? 'nhờ Google đánh thức' : 'qua đường nghe'; if (c && c.z.so === Number(so) && !c.z.goi) c.daReo.add(sid), this.log(`[gọi] ${keu} cuộc ${c.z.so}, sau ${((Date.now() - c.luc0) / 1000).toFixed(1)} giây, ${qua}`);
    else if (Number(so) < 0) this.log(`[gọi] ${keu}, cuộc thử, ${qua}`); return { c: this.tt() };
  }

  /** Cuộc vừa nhỡ mà điện thoại không hề nói đã đổ chuông hay đã nhận tin: báo chủ máy bằng đường khác, vì chính cái điện thoại đó không tự nói được. Mỗi ngày nhiều nhất một lần. Máy bỏ xó cả tuần không dùng thì thôi. */
  xetIm(c) {
    const n = Date.now(), im = this.dayApp.ds().filter(m => !c.daReo.has(m.phien) && m.nhan < c.luc0 && (this.kho.q('SELECT last FROM phien WHERE id=?').get(m.phien)?.last || 0) > n - 7 * 864e5); if (!im.length) return;
    this.log(`[gọi] ${im.length} điện thoại không trả lời gì về cuộc ${c.z.so}`); if (n - this.kho.get('goi.baoIm', 0) < 864e5) return; this.kho.set('goi.baoIm', n);
    this.baoIm('Điện thoại không nhận được cuộc gọi vừa rồi', `Lúc ${new Date(c.luc0).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })} có người gọi Zalo mà app Một mối trên điện thoại không trả lời: máy đang tắt, mất mạng, hoặc đang chặn app. Mở Một mối trên điện thoại một lần, máy đang chặn thì app sẽ chỉ chỗ sửa.`);
  }

  /* ---- mở cuộc gọi ---- */
  tao(z, acc, conv, them) {
    const c = this.c = { z, acc, conv, id: randomUUID(), cam: false, luc0: Date.now(), daReo: new Set(), r0: this.kho.q('SELECT COALESCE(max(r),0) r FROM msg').get().r, ...them }; z.on('st', st => { if (st === 'noi') this.noi(c); if (st === 'het') { c.ly = z.ly; if (!z.goi && z.ly === 'Cuộc gọi nhỡ') this.ghiNho(c); } if (this.c === c) this.ve(); }); z.on('het', k => this.het(c, k)); return c;
  }
  /** Đường tiếng chạy riêng, mở trước để trình duyệt nối micro vào */
  lap(c) {
    const t = c.t = this.moTieng({ loi: CAU_BAO }); c.z.lapTieng(t); t.on('ke', m => this.log(`[gọi] ${m}`)); t.on('ghihong', m => { c.loiGhi = `Ghi âm bị hỏng: ${m}`; this.ve(); });
    t.on('co', () => { clearTimeout(c.hen); c.roi = false; if (!c.vao) { c.vao = true; (c.z.goi ? c.z.goiDi() : c.z.nghe()).catch(e => { this.log(`[gọi] ${e.stack}`); c.z.dut('App gặp lỗi'); }); } this.ve(); });
    t.on('roi', () => { if (c.z.xong) return; c.roi = true; clearTimeout(c.hen); c.hen = setTimeout(() => c.z.dut('Cửa sổ gọi đã đóng'), this.moc.lai); this.ve(); }); t.on('im', () => { c.im = true; clearTimeout(c.henIm); c.henIm = setTimeout(() => c.z.dut('Mất tiếng của bên kia'), this.moc.im); this.ve(); }); t.on('lai', () => { c.im = false; clearTimeout(c.henIm); this.ve(); });
    c.hen = setTimeout(() => c.z.dut('Trình duyệt không nối được tiếng'), this.moc.vao);
  }
  /** Vé để trình duyệt nối tiếng, dùng một lần, chỉ phiên đăng nhập đã xin mới dùng được */
  ve1(c, sid) { const m = randomBytes(24).toString('base64url'), n = Date.now(); for (const [k, v] of this.ma) if (v.den < n) this.ma.delete(k); this.ma.set(m, { c, sid, den: n + 30_000 }); return { so: c.z.so, ma: m, c: this.tt() }; }
  di(id, sid) {
    const c = this.kho.conv(id); if (!c || c.type !== 0 || c.kind !== 'zalo') throw LOI(400, 'Chỉ gọi được cho một người trên Zalo'); if (!this.duoc(c.acc)) throw LOI(400, this.nick()[c.acc]?.api && c.acc === 'z1' ? 'Nick Zalo này do bot giữ đăng nhập nên không gọi trong app được. Gọi bằng Zalo trên điện thoại hoặc Zalo PC.' : 'Nick Zalo này chưa nối'); if (this.kho.get(`${c.acc}.cloud`) === id) throw LOI(400, 'Không gọi được cho Cloud của tôi');
    if (this.c && !this.c.z.xong) throw LOI(409, 'Đang có một cuộc gọi khác, tắt cuộc đó trước'); const n = this.nick()[c.acc], z = new CuocZalo({ api: n.api, ho: c.zid, log: this.log, moc: this.mocZalo }), g = this.tao(z, c.acc, id, { ten: c.name, anh: this.kho.anh(c.acc, 'u', c.zid) }); this.lap(g); this.log(`[gọi] gọi đi từ ${c.acc}, cuộc ${z.so}`); this.ve(); return this.ve1(g, sid);
  }
  cuoc(so) { const c = this.c; if (!c || c.z.so !== Number(so) || c.z.xong) throw LOI(410, 'Cuộc gọi này đã kết thúc'); return c; }
  /** Nghe máy, hoặc đưa tiếng của cuộc đang gọi sang cửa sổ này */
  vao(so, sid) { const c = this.cuoc(so); if (c.z.st === 'do') { if (c.t && c.sid !== sid) throw LOI(409, 'Cuộc gọi đang được nghe ở cửa sổ khác'); if (!c.t) { c.sid = sid; this.lap(c); } } return this.ve1(c, sid); }
  tat1(so) { this.cuoc(so).z.dung(); return { ok: true }; }
  camMic(so, co) { const c = this.cuoc(so); c.cam = co; c.z.camMic(co); this.ve(); return { ok: true }; }
  /** Trình duyệt mở đường tiếng bằng WebSocket */
  async noiWs(q, sock, dau, sid, ma) { const v = this.ma.get(ma); this.ma.delete(ma); if (!v || v.sid !== sid || v.den < Date.now()) throw LOI(403, 'Vé hết hạn'); if (v.c.z.xong || !v.c.t) throw LOI(410, 'Cuộc gọi đã kết thúc'); await v.c.t.noiWs(q, sock, dau); }

  /* ---- ghi âm ---- */
  /** Tự ghi khi nối máy chỉ khi người dùng bật trong Cài đặt. Không bật thì cuộc nào cần ghi, bấm Ghi âm trong lúc gọi. */
  noi(c) { if (this.kho.get('goi.ghi', false)) this.batGhi(c, this.moc.cau); }
  batGhi(c, tre = 0) { try { if (c.ghi) c.t.ngung(false).catch(() => {}); else { const p = this.ghi.moApp({ id: c.id, acc: c.acc, conv: c.conv, ts: Date.now() }); c.ghi = true; c.t.ghi(p, tre).catch(e => { this.log(`[gọi] ghi âm: ${e.message}`); if (c.z.xong) return; c.ghi = false; c.loiGhi = 'Không ghi âm được cuộc này'; this.ve(); }); } c.nghi = false; } catch (e) { this.log(`[gọi] ghi âm: ${e.message}`); c.loiGhi = 'Không ghi âm được cuộc này'; } }
  ghiAm(so, co) { const c = this.cuoc(so); if (c.z.st !== 'noi') throw LOI(409, 'Nối máy xong mới ghi được'); if (co) this.batGhi(c); else if (c.ghi) { c.nghi = true; c.t.ngung(true).catch(() => {}); } this.ve(); return { ok: true }; }

  /* ---- kết thúc ---- */
  het(c, { ly, giay, noi, tk }) {
    clearTimeout(c.hen); clearTimeout(c.henIm); if (tk?.gui !== undefined) this.log(`[gọi] gửi ${tk.gui} gói, nhận ${tk.nhan}, mất ${tk.mat}, không mở được ${tk.xau}, tới trễ ${tk.tre}`); if (this.c === c) { this.ve(); setTimeout(() => { if (this.c === c) this.c = null; }, 1000).unref(); }
    if (this.dung) return; // app đang tắt: lần mở sau tự lấy lại bản ghi dở
    if (c.ghi) this.ghi.xongApp(c.id).catch(e => this.log(`[gọi] đóng bản ghi: ${e.message}`)); if (!c.conv || (!noi && !c.z.goi)) return;
    const t = setTimeout(() => { this.henDong.delete(t); this.themDong(c, giay, noi); }, this.moc.dong); t.unref?.(); this.henDong.add(t);
  }
  /** Zalo tự gửi về dòng nhật ký cuộc gọi. Không thấy thì app tự thêm để còn chỗ gắn bản ghi. */
  themDong(c, giay, noi) {
    const { kho } = this, luc = c.z.luc || Date.now() - this.moc.dong; if (kho.q("SELECT 1 FROM msg WHERE conv=? AND kind='call' AND r>? LIMIT 1").get(c.conv, c.r0)) return false;
    const di = c.z.goi, ts = noi ? luc + giay * 1000 : luc; kho.add({ id: `${c.acc}:goi-${c.z.so}`, conv: c.conv, ts, uid: di ? kho.get(`${c.acc}.uid`) || '' : c.z.ho, self: di ? 1 : 0, who: di ? '' : c.ten, kind: 'call', text: `Cuộc gọi ${noi ? `${di ? 'đi' : 'đến'}, ${chuGiay(giay)}` : di ? 'đi, không ai nghe' : 'nhỡ'}`, x: { ...(noi ? { dur: giay * 1000 } : { nho: 1 }), di: di ? 1 : 0 } }, true); return true;
  }

  /* ---- sự kiện Zalo gửi về ---- */
  tin(acc, api, uid, e) {
    const c = this.c; if (c && c.acc === acc && c.z.so === e.so) return c.z.tin(e); if (e.viec !== 'request') return; const ho = String(e.d.uidN || ''); if (!/^\d{5,25}$/.test(ho) || ho === uid || (e.ts && Date.now() - e.ts > 60_000)) return;
    if (!this.kho.get('goi.nhan', true)) return; if (c && !c.z.xong) { this.log('[gọi] có cuộc gọi tới lúc đang gọi, để điện thoại nghe'); return; } if (!e.d.rtpAddress || !(Number(e.d.uidTo) > 0) || !(Number(e.d.uidFrom) > 0)) { this.log('[gọi] cuộc gọi tới thiếu thông tin nối tiếng'); return; }
    const id = `${acc}:0:${ho}`, cv = this.kho.conv(id), an = !!cv?.kin, z = new CuocZalo({ api, ho, toi: e, log: this.log, moc: this.mocZalo }); if (z.phien.length < 30) { this.log('[gọi] cuộc gọi tới không có mã phiên'); return; }
    const ten = an ? 'Người trong mục ẩn' : cv?.name || String(e.p.Dname || '').slice(0, 80) || 'Người lạ', g = this.tao(z, acc, cv ? id : null, { ten, an, anh: an ? '' : cv ? this.kho.anh(acc, 'u', ho) : '' }); this.log(`[gọi] có cuộc gọi tới ${acc}, cuộc ${z.so}${z.video ? ', video' : ''}, báo tới ${this.dem()}`); z.doChuong(this.coNguoi() > 0);
    this.ve(); this.day1(g); return g;
  }
  /** Đẩy thông báo tới máy đang đóng app. Hết đổ chuông thì đẩy thêm một tin thay chỗ tin cũ, để không còn báo "đang gọi" khi đã xong. */
  day1(c) {
    if (this.dayApp?.co()) { // điện thoại Android: gửi nguyên trạng thái cuộc gọi, app tự đổ chuông, tự tắt chuông, tự báo nhỡ
      const loi = e => this.log(`[gọi] đánh thức điện thoại: ${e.message}`), p = this.dayApp.gui('cuocgoi', { c: this.tt() }, { song: 30, con: () => c.z.st === 'do' }).then(n => { this.log(`[gọi] Google nhận chuyển cuộc ${c.z.so} tới ${n} điện thoại`); return n; }).catch(loi);
      const xong = async st => { if (st === 'do') return; c.z.off('st', xong); const d = { c: this.tt() }, nho = st === 'het' && c.z.ly === 'Cuộc gọi nhỡ'; await Promise.race([p, new Promise(ok => setTimeout(ok, 1000).unref())]) /* một máy gửi chậm thì đừng bắt máy kia kêu thêm */; if (!this.dung) this.dayApp.gui('cuocgoi', d, { song: nho ? 86400 : 60, gap: () => nho }).catch(loi); if (nho && !this.dung) { const h = setTimeout(() => { this.henDong.delete(h); if (!this.dung) this.xetIm(c); }, this.moc.xet); h.unref?.(); this.henDong.add(h); } }; c.z.on('st', xong);
    }
    if (!this.day) return; const u = c.an || !c.conv ? 'hopthu' : `tin-${c.conv}`, k = 'cuocgoi', do1 = () => c.z.st === 'do', gio = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }), loi = e => this.log(`[gọi] đẩy thông báo: ${e.message}`);
    const p = this.day.gui({ t: `${c.ten} đang gọi Zalo`, b: 'Bấm để mở app và nghe.', u, k }, { song: 30, con: do1 }).catch(e => { loi(e); return 0; }); c.z.on('st', async st => { if (c.hetDo || st === 'do') return; c.hetDo = true; if (!(await p) || this.dung) return; this.day.gui({ t: st !== 'het' ? `Đã nghe cuộc gọi của ${c.ten}` : c.z.ly === 'Cuộc gọi nhỡ' ? `Cuộc gọi nhỡ từ ${c.ten}` : `Cuộc gọi của ${c.ten}: ${c.z.ly.toLowerCase()}`, b: `Zalo, lúc ${gio}`, u, k }).catch(loi); });
  }
  async tat() { this.dung = true; for (const f of this.go.values()) f(); this.go.clear(); for (const t of this.henDong) clearTimeout(t); const c = this.c; if (c && !c.z.xong) { const x = new Promise(r => c.z.once('het', r)); c.z.dung(); await Promise.race([x, new Promise(r => setTimeout(r, 2500))]); } }
}
