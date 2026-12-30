// App Android bản cũ hơn 1.0.3 chưa tự biết có bản mới, nên trang phải nhắc giùm (public/maydt.js). Chỉ nhắc khi link tải chung có thật bản mới, xem qua tờ tin android.json mà link đó phát kèm.
// Chỉ hỏi khi có máy đang chạy app bản cũ mở trang, không gửi kèm gì. Hỏi được thì giữ sáu tiếng, không được thì nửa tiếng sau mới hỏi lại.
const TIN = 'https://raw.githubusercontent.com/pvl2k3/mot-moi/tai-app/android.json', LAU = 6 * 36e5, HONG = 18e5;

export class BanDT {
  constructor({ goi = (u, o) => fetch(u, o), nay = Date.now, cho = 8000 } = {}) { Object.assign(this, { goi, nay, cho }); this.ban = ''; this.het = 0; this.dang = null; }
  /** Số bản app Android đang nằm ở link tải chung, chưa rõ thì rỗng */
  async xem() { if (this.nay() < this.het) return this.ban; this.dang ??= this.hoi().finally(() => { this.dang = null; }); return this.dang; }
  async hoi() {
    let b = '', giu = HONG; try {
      const r = await this.goi(TIN, { signal: AbortSignal.timeout(this.cho), redirect: 'error' }); if (r.ok) { const t = JSON.parse(JSON.parse((await r.text()).slice(0, 20_000)).tin); if (t.cho === 'app-android' && /^\d{1,4}(\.\d{1,4}){1,3}$/.test(t.ban)) { b = t.ban; giu = LAU; } }
    } catch { /* mất mạng, chưa có tờ tin, tờ tin lạ: coi như chưa rõ */ }
    this.ban = b; this.het = this.nay() + giu; return b;
  }
}
