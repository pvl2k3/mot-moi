// Nhắn riêng cho chủ qua bot Telegram sẵn có, để lúc không mở app vẫn được nhắc. Tắt sẵn, chủ tự bật trong Cài đặt.
// Chỉ gửi vào khung chat riêng của chủ bot, không gửi vào nhóm nào. Mã của bot đọc từ thư mục bot lúc cần, app không chép lại.
import fs from 'node:fs';
import path from 'node:path';
import { giauKin } from './day.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st });
const VN = 7 * 36e5, H = 36e5, TRAN = 3900;
const luc = t => { const d = new Date(t + VN).toISOString(), n = Math.floor((Date.now() + VN) / 864e5) - Math.floor((t + VN) / 864e5); return `${d.slice(11, 16)} ${n === 0 ? 'hôm nay' : n === 1 ? 'hôm qua' : `ngày ${d.slice(8, 10)}/${d.slice(5, 7)}`}`; };
const ngan = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
/** Telegram giới hạn 4096 ký tự một tin: dài hơn thì cắt ở chỗ xuống dòng */
export const catTin = s => { const o = []; let b = ''; for (let l of s.trim().split('\n')) { while (l.length > TRAN) { if (b) o.push(b); b = ''; o.push(l.slice(0, TRAN)); l = l.slice(TRAN); } if (b.length + l.length + 1 > TRAN) { o.push(b); b = ''; } b += (b ? '\n' : '') + l; } if (b.trim()) o.push(b); return o; };

export class NhanTin {
  /** dir: thư mục bot zalo-tg. mo(): số màn hình app đang mở. doi: app đang mở thì đợi chừng này, chưa ai bấm gì mới nhắn. */
  constructor({ kho, so, dir = '', mo = () => 0, log = console.log, bao = () => {}, goi = (u, o) => fetch(u, o), doi = 3 * 6e4 }) { Object.assign(this, { kho, so, dir, mo, log, bao, goi, doi }); this.nghi = this.lan = this.xem = 0; }
  /** Có bot để nhắn không. Màn hình hỏi luôn tay nên một phút mới đọc lại tệp một lần. */
  get co() { if (Date.now() - this.xem > 6e4) { this.xem = Date.now(); this.coBot = !!this.dich(); } return this.coBot; }
  dich() {
    if (!this.dir) return null;
    try {
      const token = /^TG_TOKEN=["']?(\d+:[\w-]+)["']?\s*$/m.exec(fs.readFileSync(path.join(this.dir, '.env'), 'utf8'))?.[1], chat = Number(JSON.parse(fs.readFileSync(path.join(this.dir, 'data', 'todos.json'), 'utf8')).ownerChatId);
      return token && Number.isSafeInteger(chat) && chat > 0 ? { token, chat } : null; // số âm là nhóm, không bao giờ gửi vào đó
    } catch { return null; }
  }
  async gui(chu) {
    const d = this.dich(); if (!d) throw LOI(400, 'Chưa tìm thấy bot Telegram và khung chat riêng của bạn trên máy chủ');
    for (const text of catTin(chu)) {
      let j; try { const r = await this.goi(`https://api.telegram.org/bot${d.token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: d.chat, text, link_preview_options: { is_disabled: true } }), signal: AbortSignal.timeout(20_000) }); j = await r.json(); } catch { throw LOI(502, 'Không nối được tới Telegram'); } // không ghi lỗi gốc vì trong đó có thể có mã của bot
      if (!j?.ok) { this.cho = Number(j?.parameters?.retry_after) || 0; throw LOI(502, j?.error_code === 403 ? 'Bạn đang chặn bot trên Telegram. Mở khung chat với bot, bấm Bắt đầu rồi bật lại.' : j?.error_code === 401 ? 'Mã của bot Telegram không còn đúng' : `Telegram báo lỗi: ${ngan(j?.description, 120)}`); }
    }
  }
  tt() { const { kho } = this; return { co: this.co, viec: kho.get('nhan.viec', false), sang: kho.get('nhan.sang', false), loi: kho.get('nhan.loi', '') }; }
  /** k: viec (việc tới giờ) hoặc sang (bản nhắc hằng ngày). Bật thì gửi thử một tin, gửi được mới tính là bật. */
  async bat(k, on) {
    if (!['viec', 'sang'].includes(k)) throw LOI(400, 'Sai mục');
    if (on) { await this.gui(k === 'viec' ? 'Đã bật nhắc việc qua Telegram. Tới giờ nhắc mà không mở app thì tin sẽ hiện ở đây. Muốn tắt thì vào Cài đặt của app Một mối.' : 'Đã bật gửi bản nhắc hằng ngày qua Telegram. Muốn tắt thì vào Cài đặt của app Một mối.'); if (k === 'viec') this.kho.set('nhan.tu', Date.now()); this.nghi = this.lan = 0; this.kho.set('nhan.loi', ''); }
    this.kho.set(`nhan.${k}`, !!on); this.bao('tt'); return this.tt();
  }
  /** Bản nhắc vừa soạn xong theo giờ hẹn: để vào hàng, lần gọi kế tiếp sẽ gửi */
  hangSang() { if (this.kho.get('nhan.sang', false)) this.kho.set('nhan.cho', Date.now()); }
  viec() {
    const { kho } = this, n = Date.now(), tu = Math.max(kho.get('nhan.tu', n), n - 12 * H), moc = this.mo() ? n - this.doi : n;
    return { nv: kho.q("SELECT * FROM nv WHERE st='mo' AND at>0 AND at<=? AND at>=? AND tele<>at AND bao>=at AND bao<=? ORDER BY at LIMIT 20").all(n, tu, moc).map(v => this.so.ra(v)), hong: kho.q("SELECT id,conv,text,at,err,tele FROM gui WHERE st='loi' AND at>=? AND at<=? AND tele=0 ORDER BY id LIMIT 20").all(tu, moc) };
  }
  chuViec(v) { v = giauKin(this.kho, v); return [`⏰ Tới giờ: ${v.chu}`, `Hẹn lúc ${luc(v.at)}${v.cho ? ', nhắc vì họ chưa trả lời' : ''}`, v.ghi ? `Ghi chú: ${ngan(v.ghi, 600)}` : '', v.ten ? `Từ ${v.ten}${v.tin && v.acc?.[0] !== 'f' ? `: ${ngan(v.tin, 200)}` : ''}` : ''].filter(Boolean).join('\n'); }
  chuHong(g) { const c = this.kho.conv(g.conv); if (c?.kin) return '⚠️ Có tin chưa đi được trong một trò chuyện đã ẩn.\nMở app để gửi lại.'; return [`⚠️ Tin gửi cho ${c?.name || 'một người'} chưa đi được`, g.text && g.conv[0] !== 'f' /* chuyện riêng trên Messenger thì không chép sang Telegram */ ? `Nội dung: ${ngan(g.text, 200)}` : '', `Lý do: ${g.err || 'không rõ'}`, 'Mở app để gửi lại.'].filter(Boolean).join('\n'); }
  chuSang() { const k = this.kho.get('nhac'); if (!k) return ''; return [`☀️ Bản nhắc hằng ngày, soạn lúc ${luc(k.ts)}`, '', k.tom, ...(k.quyet.length ? ['', 'VIỆC CẦN LÀM'] : []), ...k.quyet.flatMap((v, i) => [`${i + 1}. ${v.viec}${v.han ? ` (hạn: ${v.han})` : ''}`, ...(v.vi ? [`    ${v.vi}`] : [])]), ...(k.biet.length ? ['', 'NÊN BIẾT', ...k.biet.map(v => `• ${v.y}`)] : [])].join('\n'); }
  /** Gọi đều đặn. Gửi hỏng thì giữ lại, lần sau gửi tiếp, thưa dần tới 10 phút một lần. */
  async nhip() {
    const { kho } = this; if (this.dang || Date.now() < this.nghi) return 0; const V = kho.get('nhan.viec', false), S = kho.get('nhan.cho', 0); if (!V && !S) return 0; this.dang = true; let n = 0;
    try {
      if (V) { const { nv, hong } = this.viec(); for (const v of nv) { await this.gui(this.chuViec(v)); kho.q('UPDATE nv SET tele=? WHERE id=?').run(v.at, v.id); n++; } for (const g of hong) { await this.gui(this.chuHong(g)); kho.q('UPDATE gui SET tele=1 WHERE id=?').run(g.id); n++; } }
      if (S) { const c = kho.get('nhan.sang', false) && S > Date.now() - 6 * H && this.chuSang(); if (c) { await this.gui(c); n++; } kho.set('nhan.cho', 0); }
      this.lan = this.nghi = 0; if (kho.get('nhan.loi', '')) { kho.set('nhan.loi', ''); this.bao('tt'); }
    } catch (e) { this.nghi = Date.now() + Math.max(this.cho * 1000 || 0, Math.min(6e5, 15_000 * 2 ** this.lan++)); this.cho = 0; if (kho.get('nhan.loi', '') !== e.message) { kho.set('nhan.loi', e.message); this.bao('tt'); this.log(`[telegram] ${e.message}`); } } finally { this.dang = false; }
    return n;
  }
}
