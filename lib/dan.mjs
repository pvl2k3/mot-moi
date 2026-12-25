// Nhãn dán: gợi ý khi gõ đúng từ khoá như Zalo gốc, bộ nhãn dán của Zalo và Telegram, hình chạy động, và đổi dạng để gửi qua lại giữa các nền tảng.
// Hình của Zalo và Telegram đều lấy về lúc cần rồi giữ trong thư mục dan/ của dữ liệu, mất thì tải lại được nên không sao lưu.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chay } from './may.mjs';

import { HET } from './zalo.mjs';
import { choPhep } from './tep.mjs';
import { DanTele, loaiTep } from './dan-tg.mjs';

const THO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tho-dan.mjs'), NGAY = 864e5, MB = 1048576, LOI = (st, m) => Object.assign(new Error(m), { st });
const UA = { 'user-agent': 'Mozilla/5.0' }, KHONGTL = 'Zalo không trả lời.', JS = s => { try { return JSON.parse(s); } catch { return null; } };
/** Chỗ để hình, đầy tới mức này thì bỏ bớt hình Telegram và hình động lâu không dùng */
const DAY = 600 * MB, CON = 400 * MB;
/** Từ khoá dùng tạm khi chưa hỏi được Zalo (danh sách thật do Zalo trả về, đổi theo thời gian) */
export const TU = ['xin chào', 'chào', 'chào buổi sáng', 'hello', 'hi', 'alo', 'cảm ơn', 'cám ơn', 'thank', 'thanks', 'thank you', 'ok', 'oke', 'okie', 'đồng ý', 'đã nhận', 'nhận được', 'haha', 'hihi', 'hehe', 'huhu', 'hic', 'vui', 'buồn', 'yêu', 'thương', 'nhớ', 'giận', 'tức', 'mệt', 'ngủ ngon', 'chúc ngủ ngon', 'good night', 'good morning', 'chúc mừng', 'chúc mừng sinh nhật', 'sinh nhật', 'happy birthday', 'cố lên', 'tuyệt vời', 'giỏi', 'xin lỗi', 'sorry', 'tạm biệt', 'bye', 'đói', 'ăn cơm', 'cà phê', 'đi làm', 'bận', 'đợi', 'sợ', 'khóc', 'cười', 'wow', 'chúc mừng năm mới', 'giáng sinh', 'merry christmas'];
const mot = s => ({ id: Number(s.sticker_id ?? s.id), cate: Number(s.cate_id ?? s.cateId) || 0, type: Number(s.type) || 7 }), sach = l => { const co = new Set(); return (Array.isArray(l) ? l : []).map(mot).filter(s => s.id > 0 && !co.has(s.id) && co.add(s.id)); };
/** Nhìn mấy byte đầu là biết kiểu ảnh, không phải ảnh thì trả chữ trống */
export const kieu = b => (b.toString('latin1', 0, 3) === 'GIF' ? 'image/gif' : b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.toString('latin1', 1, 4) === 'PNG' ? 'image/png' : '');

export class KhoDan {
  /** nick: () => các tài khoản đang mở. tep: để lấy hình đứng yên của Zalo (layDan). doi: thay phần đổi dạng khi thử. */
  constructor({ kho, tep, nick, dir, ffmpeg = 'ffmpeg', fetchFn = fetch, log = console.log, doi }) { Object.assign(this, { kho, tep, nick, dir, ffmpeg, fetchFn, log }); if (doi) this.doi = doi; this.tele = new Map(); this.nho = new Map(); this.dang = new Map(); this.hong = new Map(); this.nhip = new Map(); this.hang = Promise.resolve(); }

  /* ---- Zalo ---- */
  /** Tài khoản Zalo đang nối và làm được việc này. Nhãn dán có mã chung cho mọi nick nên hỏi bằng nick nào cũng được. */
  zalo(viec, uu) { const l = Object.values(this.nick()).filter(n => n?.acc?.[0] === 'z' && n.api && n.tt.st === 'ok' && typeof n.api[viec] === 'function'); return l.find(n => n.acc === uu) || l[0]; }
  /** Giữ kết quả một lúc, hai nơi hỏi cùng lúc thì chỉ hỏi Zalo một lần */
  async giu(k, han, f) { const x = this.nho.get(k); if (x && Date.now() - x.luc < han) return x.v; if (this.dang.has(k)) return this.dang.get(k); const p = f().then(v => { this.nho.delete(k); this.nho.set(k, { luc: Date.now(), v }); while (this.nho.size > 800) this.nho.delete(this.nho.keys().next().value); return v; }).finally(() => this.dang.delete(k)); this.dang.set(k, p); return p; }
  /** Danh sách từ khoá có nhãn dán gợi ý, hỏi lại Zalo mỗi ngày. max: từ khoá dài nhất mấy tiếng. */
  async tuKhoa() {
    const cu = this.kho.get('dan.tu'), n = this.zalo('getStickerSuggestedKeywords');
    if (n && !(cu?.luc > Date.now() - NGAY)) await this.giu('tu', 6e5, async () => {
      try { const r = await HET(n.api.getStickerSuggestedKeywords(), 15_000, KHONGTL), tu = [...new Set((r?.keywords || []).map(t => String(t).normalize('NFC').trim().toLowerCase()).filter(t => t && t.length <= 60))].slice(0, 20_000); if (!tu.length) throw new Error('Zalo trả danh sách trống'); this.kho.set('dan.tu', { luc: Date.now(), max: Math.min(12, Math.max(1, Number(r.word_search) || 5)), tu }); this.log(`[nhãn dán] ${tu.length} từ khoá gợi ý của Zalo`); } catch (e) { this.log(`[nhãn dán] từ khoá: ${e.message}`); }
    });
    const k = this.kho.get('dan.tu'); return k?.tu?.length ? { max: k.max, tu: k.tu } : { max: 5, tu: TU };
  }
  /** Nhãn dán hợp với một từ khoá, đúng cái Zalo gốc gợi ý. Nick không hỏi được đường gợi ý thì tìm theo chữ. */
  goiY(q, uu) {
    q = String(q || '').normalize('NFC').trim().toLowerCase().slice(0, 60); if (!q) return []; return this.giu(`y:${q}`, 6 * 36e5, async () => {
      const g = this.zalo('mmGoiDan', uu); let l = []; if (g) try { l = sach((await HET(g.api.mmGoiDan({ q }), 12_000, KHONGTL))?.sugg_sticker); } catch (e) { this.log(`[nhãn dán] gợi ý: ${e.message}`); } return l.length ? l.slice(0, 20) : (await this.tim(q, uu)).slice(0, 20);
    });
  }
  /** Hỏi sẵn từ khoá, bộ nhãn dán và một gợi ý thử, để lần đầu gõ là hiện ngay và nhật ký cho biết đường nào đang hỏng. Đã có trong ngày thì thôi. */
  async lamAm() {
    if (this.am > Date.now() - NGAY || !this.zalo('getStickerSuggestedKeywords')) return; const M = [], do1 = async p => { const l = Date.now(), v = await p; M.push(Date.now() - l); return v; }, t = await do1(this.tuKhoa()), b = await do1(this.boZalo()), g = await do1(this.goiY(t.tu.includes('ok') ? 'ok' : t.tu[0]).catch(() => [])), d = this.tg(), l = d?.duoc ? await do1(d.tatCa().catch(() => null)) : null; this.am = Date.now();
    this.log(`[nhãn dán] sẵn sàng: ${t.tu.length} từ khoá, ${b.length} bộ Zalo, gợi ý thử ${g.length} hình${l ? `, Telegram ${l.bo.length} bộ đã thêm, ${l.hot.length} bộ thịnh hành, ${l.gan.length} hình hay dùng` : ''} (${M.join(', ')} ms)`);
  }
  tim(q, uu) { const n = this.zalo('searchSticker', uu); if (!n) throw LOI(400, 'Cần một tài khoản Zalo đang nối để tìm nhãn dán Zalo.'); return this.giu(`t:${q.toLowerCase()}`, 36e5, async () => sach(await HET(n.api.searchSticker(q, 60), 20_000, KHONGTL))); }
  /** Các bộ nhãn dán của Zalo. Zalo trả một địa chỉ chứa danh sách, giữ lại một ngày. */
  async boZalo() {
    const cu = this.kho.get('dan.bo'), n = this.zalo('getStickerCategories'); if (cu?.luc > Date.now() - NGAY || !n) return cu?.l || [];
    try {
      const r = await this.giu('bo', 6e5, async () => { const r = await HET(n.api.getStickerCategories(), 15_000, KHONGTL), url = String(r?.dataUrl || '').replace(/^http:/, 'https:'); let l = null; if (choPhep(url)) { const f = await this.fetchFn(url, { signal: AbortSignal.timeout(20_000), headers: UA }); if (f.ok && !(Number(f.headers.get('content-length')) > 8 * MB)) l = JS(await f.text()); } else if (url) this.log(`[nhãn dán] nơi lạ: ${url.split('/')[2]}`); return { l: Array.isArray(l) && l.length ? l : r?.data || [], bo: (r?.exCateIds || []).map(Number) }; });
      const l = r.l.filter(c => Number(c?.id) > 0 && !c.is_hidden && !r.bo.includes(Number(c.id)) && c.totalImage !== 0).slice(0, 400).map(c => ({ id: Number(c.id), ten: String(c.name || ''), n: Number(c.totalImage) || 0, h: [c.iconUrl, c.thumbImg, c.thumbUrl, c.iconPreview].map(u => String(u || '').replace(/^http:/, 'https:')).find(choPhep) || '' })); if (!l.length) throw new Error('Zalo trả danh sách trống');
      this.kho.set('dan.bo', { luc: Date.now(), l }); this.log(`[nhãn dán] ${l.length} bộ của Zalo`); return l;
    } catch (e) { this.log(`[nhãn dán] bộ của Zalo: ${e.message}`); return cu?.l || []; }
  }
  trongBoZ(id) { const n = this.zalo('getStickerCategoryDetail'); if (!n) throw LOI(400, 'Cần Zalo 2 đang nối để xem bộ nhãn dán này.'); return this.giu(`b:${id}`, NGAY, async () => { const r = await HET(n.api.getStickerCategoryDetail(id), 20_000, KHONGTL), l = Array.isArray(r) ? r : r?.stickers || r?.data || []; for (const s of l) this.ghiNhip(s); return sach(l); }); }
  ghiNhip(s) { const d = Number(s?.duration), id = Number(s?.id); if (id > 0 && d >= 20 && d <= 2000) { this.nhip.set(id, d); while (this.nhip.size > 20_000) this.nhip.delete(this.nhip.keys().next().value); } }
  /** Hình đại diện của một bộ Zalo */
  async biaZalo(id) { const b = (this.kho.get('dan.bo')?.l || []).find(b => b.id === id); if (!b?.h) return null; return this.lay(`z${id}b`, async p => { const r = await this.fetchFn(b.h, { signal: AbortSignal.timeout(20_000), headers: UA }), k = r.ok && (!r.url || choPhep(r.url)) ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0); if (!kieu(k) || k.length > 4 * MB) throw new Error('không phải ảnh'); fs.writeFileSync(p, k, { mode: 0o600 }); }); }
  /** Hình động của một nhãn dán Zalo. Zalo để các khung hình nối nhau trên một dải, ghép lại thành ảnh động; có bộ thì Zalo trả sẵn ảnh động webp. Nhãn dán đứng yên thì trả hình thường. */
  dongZalo(id) {
    return this.lay(`${id}d.webp`, async p => { const dai = await this.dai(id); if (!dai) return this.tep.layDan(String(id)); if (dai.dong) return dai.f; await this.doi({ loai: 'z', vao: dai.f, ra: p, dang: 'webp', co: 130, ms: dai.ms }); });
  }
  /** Dải khung hình gốc: { f, ms: mỗi khung hiện bao lâu }, hoặc { f, dong } khi đó đã là ảnh động webp. null khi chỉ có một khung. */
  async dai(id) {
    const f = await this.lay(`${id}s`, async p => { const r = await this.fetchFn(`https://zalo-api.zadn.vn/api/emoticon/sprite?eid=${id}&size=130`, { signal: AbortSignal.timeout(20_000), headers: UA }), b = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0); if (!['image/png', 'image/webp'].includes(kieu(b)) || b.length > 6 * MB) throw new Error('không phải ảnh'); fs.writeFileSync(p, b, { mode: 0o600 }); }); if (!f) return null;
    const b = Buffer.alloc(24), fd = fs.openSync(f, 'r'); try { fs.readSync(fd, b, 0, 24, 0); } finally { fs.closeSync(fd); } if (kieu(b) === 'image/webp') return b.toString('latin1', 12, 16) === 'VP8X' && b[20] & 2 ? { f, dong: true } : null; const n = Math.floor(b.readUInt32BE(16) / (b.readUInt32BE(20) || 1)); if (n < 2) return null;
    if (!this.nhip.has(Number(id))) { const z = this.zalo('getStickersDetail'); if (z) this.ghiNhip((await HET(z.api.getStickersDetail([Number(id)]), 6000, KHONGTL).catch(() => []))?.[0]); } return { f, n, ms: this.nhip.get(Number(id)) || Math.min(250, Math.max(80, Math.round(1500 / n))) };
  }

  /* ---- Telegram ---- */
  /** Kho nhãn dán của một tài khoản Telegram. Không nói tài khoản nào thì lấy tài khoản đang nối. */
  tg(acc) { const N = this.nick(), n = acc?.[0] === 't' ? N[acc] : Object.values(N).find(n => n?.acc?.[0] === 't' && n.api && n.tt.st === 'ok'); if (!n) return null; let d = this.tele.get(n.acc); if (d?.n !== n) this.tele.set(n.acc, d = new DanTele(n, { dir: this.dir, log: this.log })); return d; }
  tgDuoc(acc) { const d = this.tg(acc); if (!d?.duoc) throw LOI(400, 'Cần một tài khoản Telegram đang nối. Vào Cài đặt để đăng nhập.'); return d; }
  /** Tệp gốc của nhãn dán Telegram: đã tải thì lấy trên đĩa, chưa thì hỏi các tài khoản đang biết nó */
  async gocTg(id) { const p = path.join(this.dir, `t${id}g`); if (fs.existsSync(p)) return this.cham(p); for (const d of [this.tg(), ...this.tele.values()]) if (d?.duoc && d.doc.has(id)) return d.tep(id); return null; }
  /** Hình của nhãn dán Telegram. dong: chạy động, không thì hình nhỏ đứng yên. Trả đường dẫn hoặc null. */
  async hinhTg(id, dong) {
    if (dong) return this.lay(`t${id}d.webp`, async p => { const g = await this.gocTg(id); if (!g) throw new Error('chưa biết nhãn dán này'); const l = this.loai(g); if (l === 's') return g; await this.doi({ loai: l, vao: g, ra: p, dang: 'webp', co: 256 }); });
    const n = path.join(this.dir, `t${id}n`); if (fs.existsSync(n)) return this.cham(n); for (const d of [this.tg(), ...this.tele.values()]) if (d?.duoc && d.doc.has(id)) { const f = await this.lay(`t${id}n`, async () => d.nhoXiu(id)); if (f) return f; break; }
    const g = await this.gocTg(id); if (!g) return null; const l = this.loai(g); return l === 's' ? g : this.lay(`t${id}n`, async p => { await this.doi({ loai: l, vao: g, ra: p, dang: 'png', co: 160 }); });
  }
  loai(f) { const b = Buffer.alloc(12), fd = fs.openSync(f, 'r'); try { fs.readSync(fd, b, 0, 12, 0); } finally { fs.closeSync(fd); } return loaiTep(b); }
  /** Nhãn dán trong một tin Telegram. Tin về trước khi có chức năng này chưa ghi mã nhãn dán thì hỏi Telegram rồi ghi thêm. */
  async trongTin(r) {
    const m = this.kho.q("SELECT r,conv,x FROM msg WHERE r=? AND kind='sticker' AND del=0").get(Number(r)); if (!m || m.conv[0] !== 't') return ''; const x = JSON.parse(m.x), acc = m.conv.split(':')[0]; if (x.dn && (fs.existsSync(path.join(this.dir, `t${x.dn}g`)) || this.tg(acc)?.doc.has(x.dn))) return x.dn;
    const d = this.tg(acc); if (!d?.duoc) return x.dn || ''; const id = await this.giu(`r:${m.r}`, 6e4, () => d.cuaTin(m)); if (id && !x.dn) this.kho.q("UPDATE msg SET x=? WHERE r=?").run(JSON.stringify({ ...x, dn: id }), m.r); return id;
  }

  /** Bộ chứa nhãn dán trong một tin, để bấm vào nhãn dán là xem và gửi được cả bộ: { k: 'dan' hoặc 'tg', so, ten, ds } */
  async boCuaTin(r) {
    const m = this.kho.q("SELECT r,conv,x FROM msg WHERE r=? AND kind='sticker' AND del=0").get(Number(r)), x = m ? JSON.parse(m.x) : {}; if (x.sid && x.cat > 0) { const ds = await this.trongBoZ(Number(x.cat)); return ds.length ? { k: 'dan', so: String(x.cat), ten: (this.kho.get('dan.bo')?.l || []).find(b => b.id === Number(x.cat))?.ten || '', ds } : null; }
    if (m?.conv[0] !== 't') return null; const d = this.tgDuoc(m.conv.split(':')[0]); let id = x.dn; if (!id || !d.doc.has(id)) id = await this.giu(`r:${m.r}`, 6e4, () => d.cuaTin(m)); const b = id ? await d.boCua(id) : null; return b?.ds.length ? { k: 'tg', ...b } : null;
  }

  /* ---- đổi dạng ---- */
  /** Một tệp trong thư mục hình: có rồi thì trả luôn, chưa có thì gọi f làm ra (f trả đường dẫn khác nếu dùng tệp khác). Hỏng thì nửa tiếng sau mới thử lại. */
  async lay(ten, f) {
    const p = path.join(this.dir, ten); if (fs.existsSync(p)) return this.cham(p); if (this.hong.get(ten) > Date.now() - 18e5) return null; if (this.dang.has(p)) return this.dang.get(p);
    const v = (async () => { const tam = `${p}.${process.pid}.part`; try { fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); const k = await f(tam); if (k !== undefined) return k; fs.chmodSync(tam, 0o600); fs.renameSync(tam, p); this.hong.delete(ten); return p; } catch (e) { fs.rmSync(tam, { force: true }); this.hong.set(ten, Date.now()); if (this.hong.size > 3000) this.hong.clear(); this.log(`[nhãn dán] ${ten}: ${String(e.message).slice(0, 160)}`); return null; } })().finally(() => this.dang.delete(p)); this.dang.set(p, v); return v;
  }
  /** Ghi lại lần dùng gần nhất, mỗi ngày một lần, để lúc dọn thì bỏ cái lâu không dùng */
  cham(p) { try { if (fs.statSync(p).mtimeMs < Date.now() - NGAY) fs.utimesSync(p, new Date(), new Date()); } catch { /* vừa bị dọn */ } return p; }
  /** Mỗi lúc chỉ đổi một cái, chạy ưu tiên thấp, để không giành máy với việc khác */
  doi(v) { const p = this.hang.then(() => chay(process.execPath, ['--no-warnings', THO, JSON.stringify({ ...v, ffmpeg: this.ffmpeg })], 40_000)); this.hang = p.catch(() => {}); return p; }
  don() {
    let L; try { L = fs.readdirSync(this.dir).map(f => { const s = fs.statSync(path.join(this.dir, f)); return { f, n: s.size, t: s.mtimeMs }; }); } catch { return 0; } for (const x of L.filter(x => x.f.endsWith('.part') && x.t < Date.now() - 36e5)) fs.rmSync(path.join(this.dir, x.f), { force: true });
    let tong = L.reduce((a, x) => a + x.n, 0), bo = 0; if (tong <= DAY) return 0; for (const x of L.filter(x => !/^\d+\.png$/.test(x.f)).sort((a, b) => a.t - b.t)) { if (tong <= CON) break; fs.rmSync(path.join(this.dir, x.f), { force: true }); tong -= x.n; bo++; } this.log(`[nhãn dán] dọn ${bo} hình lâu không dùng`); return bo;
  }
  /** Tệp để gửi một nhãn dán sang nơi không có nhãn dán đó. noi: 'tele' cần đúng dạng nhãn dán của Telegram, nơi khác nhận ảnh hoặc ảnh động nền trắng. */
  async tepGui(d, noi) {
    const tele = noi === 'tele', k = d.tg ? `t${d.tg}` : String(d.id), can = (duoi, v) => this.lay(`${k}${tele ? 'k' : 'q'}.${duoi}`, async p => { await this.doi({ ...v, ra: p, dang: duoi, ...(tele ? { co: 512 } : { co: duoi === 'gif' ? 320 : 512, nen: true }) }); });
    let v, dong = false; if (d.tg) { const g = await this.gocTg(d.tg); if (!g) throw LOI(400, 'Chưa lấy được nhãn dán này từ Telegram. Mở lại bảng nhãn dán rồi chọn lại.'); const loai = this.loai(g); dong = loai !== 's'; v = { loai, vao: g }; } else { const s = await this.dai(d.id); dong = !!s; if (s) v = s.dong ? { loai: 'w', vao: s.f } : { loai: 'z', vao: s.f, ms: s.ms }; else { const f = await this.dungTo(d.id); if (!f) throw LOI(400, 'Chưa lấy được hình nhãn dán này từ Zalo.'); v = { loai: 's', vao: f }; } }
    let duoi = dong ? tele ? 'webm' : 'gif' : tele ? 'webp' : 'png', f = await can(duoi, v); if (!f && dong) { duoi = tele ? 'webp' : 'png'; dong = false; f = await this.lay(`${k}${tele ? 'k' : 'q'}.${duoi}`, async p => { await this.doi({ ...v, ra: p, dang: 'png', co: 512, nen: !tele }); if (tele) { fs.renameSync(p, `${p}2`); await this.doi({ loai: 's', vao: `${p}2`, ra: p, dang: 'webp', co: 512 }); fs.rmSync(`${p}2`, { force: true }); } }); }
    if (!f) throw LOI(400, 'Máy chủ chưa đổi dạng được nhãn dán này.'); return { path: f, name: `nhan-dan.${duoi}`, dong };
  }
  /** Hình đứng yên to nhất Zalo cho (240), không có thì lấy hình thường */
  async dungTo(id) { return await this.lay(`${id}t`, async p => { const r = await this.fetchFn(`https://zalo-api.zadn.vn/api/emoticon/sticker/webpc?eid=${id}&size=240`, { signal: AbortSignal.timeout(20_000), headers: UA }), b = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0); if (!kieu(b) || b.length > 4 * MB) throw new Error('không phải ảnh'); fs.writeFileSync(p, b, { mode: 0o600 }); }) || this.tep.layDan(String(id)); }
  /** Chuẩn bị gửi nhãn dán d tới tài khoản kiểu kind. Trả { tep } khi phải gửi thành ảnh, { dan } khi gửi được thành nhãn dán. */
  async choGui(d, c) {
    if (d.tg && d.r) await this.trongTin(d.r).catch(() => ''); if (c.kind === 'zalo' && !d.tg) return { dan: d }; if (c.kind !== 'tele') return { tep: await this.tepGui(d, c.kind) };
    if (d.tg) { const k = this.tg(c.acc); if (k?.duoc && k.doc.has(d.tg)) return { dan: { ...d, gui: f => k.voi(d.tg, f) } }; } return { dan: { ...d, tep: await this.tepGui(d, 'tele') } };
  }
}
