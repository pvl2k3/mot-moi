// Nối phần tin mã hoá đầu cuối (lib/kin.mjs) vào một nick Zalo: tin mở được thì đi đúng đường của tin thường, không mở được thì vẫn để lại dấu trong cuộc trò chuyện.
import { Kin, MUC, ngheKin } from './kin.mjs';
import { NickZaloDu } from './zalo-nhom.mjs';

export class NickZaloKin extends NickZaloDu {
  async vao(api) { this.moKin(api); await super.vao(api); }
  get mucKin() { return this.kho.get(`kin.muc.${this.acc}`) ?? MUC.DEM; }
  duongKin(api, bao) { return ngheKin(api, bao, s => this.log(`[${this.acc}] ${s}`)); }
  moKin(api) {
    this.kin?.tat(); this.duongK?.thoi?.(); const d = this.duongK = this.duongKin(api, (cmd, v) => this.kin.khung(cmd, v)), { kho, khoa, acc } = this;
    this.kin = new Kin({ kho, khoa, acc, uid: api.getOwnId(), duong: d, muc: this.mucKin, log: this.log, ...this.tuyKin, tin: t => this.tinKin(t), hong: (t, ly) => this.hongKin(t, ly), co: id => this.coTinKin(id), thay: () => this.baoKin() });
    api.listener.on('connected', () => this.chayKin());
  }
  baoKin() { if (this.henKin) return; this.henKin = setTimeout(() => { this.henKin = null; this.bao(); }, 1000); this.henKin.unref?.(); }
  /** Đợi vài giây cho phần đăng nhập và lấy bù xong rồi mới hỏi, để không dồn vào lúc vừa nối */
  chayKin(sau = 4000) { clearTimeout(this.henMoKin); this.henMoKin = setTimeout(() => { if (!this.tat) this.kin?.mo(); }, this.tuyKin?.nghi !== undefined ? this.tuyKin.nghi : sau); this.henMoKin.unref?.(); }
  /** Tắt mã hoá đầu cuối của các cuộc này, lần lượt từng cuộc. Cuộc đầu hỏng thì dừng, không gửi tiếp. */
  async tatMaHoa(ds) {
    if (!this.kin?.ds.ts) throw new Error('Nick này chưa hỏi được Zalo danh sách cuộc đang mã hoá'); if (this.dangTatKin) throw new Error('Đang tắt dở, chờ một chút');
    const l = [...new Set(ds.map(String))].filter(u => this.kin.coKin(u)), r = { xong: 0, con: 0, loi: '' }; this.dangTatKin = true;
    try { for (const u of l) { if (this.tat) break; try { (await this.kin.tatCuoc(u)) ? r.xong++ : r.con++; } catch (e) { r.con++; r.loi = e.message; if (!r.xong) break; } } } finally { this.dangTatKin = false; this.bao(); } return r;
  }
  /** Chủ chọn: 1 chỉ đếm, 2 nhận và mở tin */
  datMucKin(muc) { if (![MUC.KHONG, MUC.DEM, MUC.NHAN].includes(muc)) throw new Error('Không có lựa chọn này'); this.kho.set(`kin.muc.${this.acc}`, muc); if (this.kin) { this.kin.muc = muc; this.chayKin(0); } this.bao(); }
  /** Zalo cũng đẩy bản còn mã theo đường thường, bản đó bỏ qua */
  nhan(m, live) { return m?.data?.e2ee ? null : super.nhan(m, live); }
  coTinKin(id) { const m = this.kho.q('SELECT kind,x FROM msg WHERE id=?').get(`${this.acc}:${id}`); return !!m && !(m.kind === 'other' && JSON.parse(m.x).kin); }

  /** Tin đã mở → dạng tin như zca-js đưa ra */
  tinThuong(d) { const minh = String(d.uidFrom) === '0' || String(d.uidFrom) === this.uid, kia = String(minh ? d.idTo : d.uidFrom); return { type: 0, threadId: kia, isSelf: minh, data: { ...d, uidFrom: minh ? this.uid : String(d.uidFrom), idTo: minh ? kia : this.uid } }; }
  tinKin(d) {
    const g = d.content?.deleteMsg !== undefined ? String(d.content.globalMsgId || '') : ''; if (g) { this.daXoa(`${this.acc}:${g}`); return; }
    const m = this.tinThuong(d); this.boDauKin(d, m.threadId); this.nhan(m, Date.now() - Number(d.ts) < 864e5);
  }
  /** Chỗ trước đó phải ghi "không xem được" thì gỡ đi, tin thật thế vào */
  boDauKin(d, zid) {
    const { kho, acc } = this, conv = `${acc}:0:${zid}`; for (const m of kho.q("SELECT r,conv FROM msg WHERE conv=? AND kind='other' AND json_extract(x,'$.kin')=1 AND (id=? OR id=? OR json_extract(x,'$.cli')=?)").all(conv, `${acc}:${d.msgId}`, `${acc}:${d.realMsgId || 0}`, String(d.cliMsgId || '-'))) {
      kho.xoaHan(m.r); kho.q('UPDATE msg SET id=? WHERE r=?').run(`${acc}:kin${m.r}`, m.r); kho.q('UPDATE conv SET n=max(0,n-1),unread=max(0,unread-1) WHERE id=?').run(conv); kho.emit('sua', m);
    }
  }
  /** Tin cũ lấy từ điện thoại là bản đọc được, thay cho dấu "không xem được" nếu có */
  catCu(c) {
    this.coDau = c.type !== 1 && !!this.kho.q("SELECT 1 FROM msg WHERE conv=? AND kind='other' AND json_extract(x,'$.kin')=1 LIMIT 1").get(`${this.acc}:0:${c.threadId}`);
    if (this.coDau) for (const m of c.messages) if (m.msgId && m.msgId !== '0' && !this.coTinKin(m.msgId)) this.boDauKin(m, c.threadId); return super.catCu(c);
  }
  /** Tin của mình thì điện thoại chỉ gửi kèm mã phụ, dấu cũng có ghi mã phụ. Nội dung vào thẳng dòng dấu nên giữ được mã chính, tim, sao, nhắc việc. */
  dauKin(conv, m) { return this.coDau && Number(m.cliMsgId) ? this.kho.q("SELECT r,id,ts FROM msg WHERE conv=? AND ts BETWEEN ? AND ? AND self=1 AND kind='other' AND json_extract(x,'$.kin')=1 AND json_extract(x,'$.cli')=?").get(conv, Number(m.ts) - 6e5, Number(m.ts) + 6e5, String(m.cliMsgId)) : null; }
  hongKin(d, ly) {
    const m = this.tinThuong(d), { kho, acc } = this, conv = `${acc}:0:${m.threadId}`, id = `${acc}:${d.msgId}`; if (!/^\d+$/.test(m.threadId) || kho.q('SELECT 1 FROM msg WHERE id=?').get(id)) return;
    if (!kho.q('SELECT 1 FROM conv WHERE id=?').get(conv)) kho.setConv({ acc, zid: m.threadId, type: 0, name: kho.tenOf(acc, m.threadId) || (m.isSelf ? '' : d.dName) || '' });
    kho.add({ id, conv, ts: Number(d.ts) || Date.now(), uid: m.data.uidFrom, self: m.isSelf, who: m.isSelf ? '' : d.dName || kho.tenOf(acc, m.threadId), kind: 'other', text: 'Tin mã hoá đầu cuối, mở Zalo trên điện thoại để xem', x: { kin: 1, ly, cli: String(d.cliMsgId || '') } }, true);
  }
  dungLai() { clearTimeout(this.henMoKin); this.kin?.tat(); super.dungLai(); }
}
