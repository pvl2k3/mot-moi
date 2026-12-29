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
/** Zalo ghi mỗi bộ một số is_hidden. Bộ 6 (gói zStyle) và 7 (bộ riêng) thì Zalo chỉ cho tài khoản đã có bộ đó dùng. Nghĩa của các số này và đường hỏi bộ đang có là đọc từ mã Zalo, chưa đối chiếu được với Zalo thật,
    nên chỉ chặn khi đủ cả ba: Zalo ghi bộ là 6 hoặc 7, hỏi được danh sách bộ tài khoản đang có và hiểu được, bộ này không nằm trong đó. Còn chỗ nào chưa rõ thì vẫn gửi như thường. */
const RIENG = new Set([6, 7]), CHO = 1500, TRONG = 'danh sách trống', CHUACO = k => `Đây là bộ nhãn dán riêng hoặc trả phí của Zalo mà tài khoản này chưa có, nên app không ${k}. Thêm bộ đó trong Zalo trên điện thoại rồi thử lại.`;
/** Câu trả lời về các bộ đang có → { l: Set số bộ, null khi không hiểu hết hoặc trống, doc: các số đọc được dù còn mục lạ, chỉ để ghi nhật ký, dang: hình dạng câu trả lời để ghi nhật ký (chỉ tên trường, không có số hay tên bộ nào) } */
export function docBoCo(r) {
  const ten = o => Object.keys(o).slice(0, 8).map(k => (/^\d+$/.test(k) ? 'số' : k)).join(','), a = Array.isArray(r) ? r : r?.sticker_cates; if (!Array.isArray(a)) return { l: null, dang: `dạng lạ: ${r && typeof r === 'object' ? `{${ten(r)}}` : typeof r}` }; if (!a.length) return { l: null, dang: TRONG };
  const so = a.map(c => Number(c && typeof c === 'object' ? c.id ?? c.cate_id ?? c.cateId : c)), kieu = a[0] && typeof a[0] === 'object' ? `{${ten(a[0])}}` : typeof a[0], ro = n => Number.isInteger(n) && n > 0, du = so.every(ro), la = {}; so.forEach((n, i) => { if (ro(n)) return; const c = a[i], k = c && typeof c === 'object' ? `{${ten(c)}}` : typeof c !== 'number' ? typeof c : n === 0 ? 'số 0' : n < 0 ? 'số âm' : 'số lẻ'; la[k] = (la[k] || 0) + 1; });
  return { l: du ? new Set(so) : null, doc: new Set(so.filter(ro)), dang: `${Array.isArray(r) ? 'danh sách' : 'sticker_cates'}, mỗi mục là ${kieu}${du ? '' : `, có mục không đọc được số bộ (${Object.entries(la).slice(0, 5).map(([k, n]) => `${k}: ${n}`).join(', ')})`}` };
}
/** Nhìn mấy byte đầu là biết kiểu ảnh, không phải ảnh thì trả chữ trống */
export const kieu = b => (b.toString('latin1', 0, 3) === 'GIF' ? 'image/gif' : b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.toString('latin1', 1, 4) === 'PNG' ? 'image/png' : '');

export class KhoDan {
  /** nick: () => các tài khoản đang mở. tep: để lấy hình đứng yên của Zalo (layDan). doi: thay phần đổi dạng khi thử. */
  constructor({ kho, tep, nick, dir, ffmpeg = 'ffmpeg', fetchFn = fetch, log = console.log, doi }) { Object.assign(this, { kho, tep, nick, dir, ffmpeg, fetchFn, log }); if (doi) this.doi = doi; this.tele = new Map(); this.nho = new Map(); this.dang = new Map(); this.hong = new Map(); this.nhip = new Map(); this.co = new Map(); this.hut = new Map(); this.daDo = new Set(); this.hang = Promise.resolve(); }

  /* ---- Zalo ---- */
  /** Tài khoản Zalo đang nối và làm được việc này. Nhãn dán có mã chung cho mọi nick nên hỏi bằng nick nào cũng được. */
  zalo(viec, uu) { const l = Object.values(this.nick()).filter(n => n?.acc?.[0] === 'z' && n.api && n.tt.st === 'ok' && typeof n.api[viec] === 'function'); return l.find(n => n.acc === uu) || l[0]; }
  /** Giữ kết quả một lúc, hai nơi hỏi cùng lúc thì chỉ hỏi Zalo một lần */
  async giu(k, han, f) { const x = this.nho.get(k); if (x && Date.now() - x.luc < han) return x.v; if (this.dang.has(k)) return this.dang.get(k); const p = f().then(v => { this.nho.delete(k); this.nho.set(k, { luc: Date.now(), v }); while (this.nho.size > 800) this.nho.delete(this.nho.keys().next().value); return v; }).finally(() => this.dang.delete(k)); this.dang.set(k, p); return p; }
  /** Số is_hidden của các bộ Zalo bày trong danh sách, kèm các bộ đã hỏi riêng */
  loaiCa() { return { ...this.kho.get('dan.bo')?.loai, ...this.loai1 }; }
  /** Bộ không có trong danh sách của Zalo thì hỏi riêng một lần. Không hỏi được thì trả undefined, 10 phút sau mới hỏi lại. */
  async hoiLoai(id) {
    const c = this.loaiCa()[id], n = c === undefined && this.zalo('getStickerCategoryInfo'); if (!n || this.hut.get(`c${id}`) > Date.now() - 6e5) return c;
    try { return await this.giu(`c:${id}`, NGAY, async () => { const r = await HET(n.api.getStickerCategoryInfo(id), 12_000, KHONGTL), k = r?.is_hidden ?? r?.isHidden; if (Number(r?.id) !== id || !Number.isInteger(Number(k ?? NaN))) throw new Error('Zalo không ghi loại bộ'); (this.loai1 ??= {})[id] = Number(k); return Number(k); }); } catch { if (this.hut.size > 2000) this.hut.clear(); this.hut.set(`c${id}`, Date.now()); }
  }
  /** Các bộ tài khoản uu đang có, hỏi bằng đúng tài khoản đó. null là chưa biết: bot chưa có lệnh này, Zalo không trả lời, trả dạng lạ hay trả trống mà trước giờ chưa thấy có bộ nào. cu: câu trả lời cũ hơn bấy nhiêu thì hỏi lại. */
  async boCo(uu, cu = 36e5) {
    const n = this.nickCo(uu); if (!n) return null; const k = `m:${uu}:${n.uid || ''}`, nho = `${uu}.bodan`, x = this.co.get(k); if (x && Date.now() - x.luc < cu) return x.l; if (this.hut.get(k) > Date.now() - 6e5) return null; if (this.dang.has(k)) return this.dang.get(k);
    const p = (async () => {
      try {
        let { l, doc, dang } = docBoCo(await HET(n.api.mmDanToi({}), 12_000, KHONGTL)); const truoc = this.kho.get(nho); if (l) this.kho.set(nho, { uid: n.uid, l: [...l] }); else if (dang === TRONG && truoc?.uid === n.uid && truoc.l?.length) l = new Set(truoc.l);
        this.co.set(k, { luc: Date.now(), l, doc, dang }); return l;
      } catch (e) { this.co.set(k, { luc: 0, l: null, dang: `không hỏi được (${String(e.message).slice(0, 80)})` }); this.hut.set(k, Date.now()); return null; } finally { this.dang.delete(k); }
    })(); this.dang.set(k, p); return p;
  }
  /** Tài khoản uu có hỏi được các bộ của chính nó không */
  nickCo(uu) { const n = uu?.[0] === 'z' && this.zalo('mmDanToi', uu); return n && n.acc === uu ? n : null; }
  daCo(uu) { const n = this.nickCo(uu); return n && this.co.get(`m:${uu}:${n.uid || ''}`); }
  /** Danh sách bộ đang có mà không số nào là bộ Zalo bày ra thì mấy số đó chưa chắc là số bộ */
  dungBo(co) { const m = co && this.loaiCa(); return !!co && [...co].some(id => m[id] !== undefined); }
  /** Chắc chắn tài khoản uu không dùng được bộ này chưa. Đợi Zalo nhiều nhất một giây rưỡi, chưa rõ thì coi như dùng được. Bộ thường biết ngay từ danh sách nên không phải đợi. */
  async cam(id, uu) {
    if (!(id > 0) || !this.nickCo(uu) || this.daCo(uu)?.l?.has(id)) return false; const hoi = (async () => { if (!RIENG.has(await this.hoiLoai(id))) return false; const co = await this.boCo(uu, 6e4); return this.dungBo(co) && !co.has(id) && !(await this.tungGui(uu)).has(id); })().catch(() => false);
    let t; try { return await Promise.race([hoi, new Promise(k => { t = setTimeout(k, CHO, false); })]); } finally { clearTimeout(t); }
  }
  /** Các bộ tài khoản này từng tự gửi được, kể cả gửi từ điện thoại: đã gửi được thì là dùng được, không bao giờ chặn. Đọc kho từng khúc nhỏ, mỗi lần mở app một lần. */
  tungGui(acc, khuc = 250) {
    this.tung ??= new Map(); const cu = this.tung.get(acc); if (cu) return cu; const Q = this.kho.q("SELECT ts,conv,self,x FROM msg WHERE kind='sticker' AND ts<? ORDER BY ts DESC LIMIT ?"), p = (async () => {
      const S = new Set(); for (let ts = 9e15, i = 0; i < 240; i++) { const L = Q.all(ts, khuc); for (const m of L) { const c = m.self && m.conv.startsWith(`${acc}:`) && Number(JS(m.x)?.cat); if (c > 0) S.add(c); } if (L.length < khuc) break; ts = L.at(-1).ts; await new Promise(k => setTimeout(k, 10)); } return S;
    })(); this.tung.set(acc, p); p.then(v => { p.xong = v; }, () => this.tung.delete(acc)); return p;
  }
  /** Các bộ đã biết chắc là tài khoản uu không dùng được, để bảng chọn và gợi ý không bày ra. Chỉ dùng câu trả lời đã có, cũ thì hỏi lại phía sau, không bắt ai đợi. */
  boCam(uu) {
    if (!this.nickCo(uu)) return new Set(); const m = Object.entries(this.loaiCa()).filter(([, k]) => RIENG.has(k)); if (!m.length) return new Set(); void this.boCo(uu); void this.tungGui(uu).catch(() => {}); const x = this.daCo(uu), co = x && Date.now() - x.luc < NGAY && x.l, tung = this.tung?.get(uu)?.xong; if (!tung) return new Set();
    return new Set(this.dungBo(co) ? m.map(([id]) => Number(id)).filter(id => !co.has(id) && !tung.has(id)) : []);
  }
  loc(ds, uu) { const c = this.boCam(uu); return c.size ? ds.filter(s => !c.has(s.cate)) : ds; }
  /** Một dòng nhật ký cho mỗi tài khoản sau khi nối: Zalo đang có mấy bộ theo từng loại, tài khoản có mấy bộ, câu trả lời dạng gì. Nhìn dòng này là biết luật chặn ở trên có hiểu đúng Zalo không. */
  async doBo() {
    const L = Object.values(this.nick()).filter(n => n?.acc?.[0] === 'z' && n.api && n.tt.st === 'ok' && !this.daDo.has(n.acc)).map(n => n.acc); if (!L.length) return; for (const a of L) this.daDo.add(a);
    await this.boZalo(); const m = this.loaiCa(), dem = l => { const d = {}; for (const id of l) { const k = m[id] ?? 'không rõ'; d[k] = (d[k] || 0) + 1; } return Object.entries(d).map(([k, n]) => `${k}: ${n}`).join(', ') || 'chưa có'; }, ra = [], so = [];
    for (const a of L) { const l = await this.boCo(a), x = this.daCo(a), d = l || x?.doc; ra.push(`${a} ${!this.nickCo(a) ? 'chưa có lệnh hỏi' : `${d?.size ? `${d.size} bộ (theo loại ${dem(d)}), ` : ''}${x?.dang || 'chưa rõ'}`}`); if (d?.size) so.push([a, d]); }
    this.log(`[nhãn dán] bộ của Zalo theo loại is_hidden: ${dem(Object.keys(m))}. Bộ đang có: ${ra.join('; ')}`); for (const [a, d] of so) await this.soTuGui(a, d).catch(() => {}); // app tắt giữa chừng thì lần mở sau làm lại
  }
  /** Danh sách bộ đang có đáng tin tới đâu: bộ nào chính chủ đã gửi được thì phải nằm trong đó. Xem các nhãn dán tự gửi gần đây, mỗi tài khoản một lần, hỏi Zalo loại của nhiều nhất 30 bộ, ghi một dòng chỉ có số đếm. Không đổi luật chặn. */
  async soTuGui(acc, co, nghi = 400) {
    const k = `${acc}.sodan`; if (this.kho.get(k)) return; const S = [...await this.tungGui(acc)].slice(0, 30); if (!S.length) return;
    const ca = {}, ngoai = {}, cong = (o, v) => { o[v] = (o[v] || 0) + 1; }, chu = o => Object.entries(o).map(([v, n]) => `loại ${v}: ${n}`).join(', ') || 'không có'; for (const id of S) { const biet = this.loaiCa()[id] !== undefined, v = (await this.hoiLoai(id)) ?? 'không rõ'; cong(ca, v); if (!co.has(id)) cong(ngoai, v); if (!biet) await new Promise(r => setTimeout(r, nghi)); }
    this.kho.set(k, Date.now()); this.log(`[nhãn dán] ${acc} từng tự gửi ${S.length} bộ (${chu(ca)}), trong đó ngoài danh sách đang có: ${chu(ngoai)}`);
  }
  /** Danh sách từ khoá có nhãn dán gợi ý, hỏi lại Zalo mỗi ngày. max: từ khoá dài nhất mấy tiếng. */
  async tuKhoa() {
    const cu = this.kho.get('dan.tu'), n = this.zalo('getStickerSuggestedKeywords');
    if (n && !(cu?.luc > Date.now() - NGAY)) await this.giu('tu', 6e5, async () => {
      try { const r = await HET(n.api.getStickerSuggestedKeywords(), 15_000, KHONGTL), tu = [...new Set((r?.keywords || []).map(t => String(t).normalize('NFC').trim().toLowerCase()).filter(t => t && t.length <= 60))].slice(0, 20_000); if (!tu.length) throw new Error('Zalo trả danh sách trống'); this.kho.set('dan.tu', { luc: Date.now(), max: Math.min(12, Math.max(1, Number(r.word_search) || 5)), tu }); this.log(`[nhãn dán] ${tu.length} từ khoá gợi ý của Zalo`); } catch (e) { this.log(`[nhãn dán] từ khoá: ${e.message}`); }
    });
    const k = this.kho.get('dan.tu'); return k?.tu?.length ? { max: k.max, tu: k.tu } : { max: 5, tu: TU };
  }
  /** Nhãn dán hợp với một từ khoá, đúng cái Zalo gốc gợi ý. Nick không hỏi được đường gợi ý thì tìm theo chữ. */
  async goiY(q, uu) {
    q = String(q || '').normalize('NFC').trim().toLowerCase().slice(0, 60); if (!q) return []; const ra = await this.giu(`y:${q}`, 6 * 36e5, async () => {
      const g = this.zalo('mmGoiDan', uu); let l = []; if (g) try { l = sach((await HET(g.api.mmGoiDan({ q }), 12_000, KHONGTL))?.sugg_sticker); } catch (e) { this.log(`[nhãn dán] gợi ý: ${e.message}`); } return l.length ? l : this.timHet(q, uu);
    }); return this.loc(ra, uu).slice(0, 20);
  }
  /** Hỏi sẵn từ khoá, bộ nhãn dán và một gợi ý thử, để lần đầu gõ là hiện ngay và nhật ký cho biết đường nào đang hỏng. Đã có trong ngày thì thôi. */
  async lamAm() {
    if (this.am > Date.now() - NGAY || !this.zalo('getStickerSuggestedKeywords')) return; const M = [], do1 = async p => { const l = Date.now(), v = await p; M.push(Date.now() - l); return v; }, t = await do1(this.tuKhoa()), b = await do1(this.boZalo()), g = await do1(this.goiY(t.tu.includes('ok') ? 'ok' : t.tu[0]).catch(() => [])), d = this.tg(), l = d?.duoc ? await do1(d.tatCa().catch(() => null)) : null; this.am = Date.now();
    this.log(`[nhãn dán] sẵn sàng: ${t.tu.length} từ khoá, ${b.length} bộ Zalo, gợi ý thử ${g.length} hình${l ? `, Telegram ${l.bo.length} bộ đã thêm, ${l.hot.length} bộ thịnh hành, ${l.gan.length} hình hay dùng` : ''} (${M.join(', ')} ms)`);
  }
  async tim(q, uu) { return this.loc(await this.timHet(q, uu), uu); }
  timHet(q, uu) { const n = this.zalo('searchSticker', uu); if (!n) throw LOI(400, 'Cần một tài khoản Zalo đang nối để tìm nhãn dán Zalo.'); return this.giu(`t:${q.toLowerCase()}`, 36e5, async () => sach(await HET(n.api.searchSticker(q, 60), 20_000, KHONGTL))); }
  /** Các bộ nhãn dán của Zalo. Zalo trả một địa chỉ chứa danh sách, giữ lại một ngày. */
  async boZalo() {
    const cu = this.kho.get('dan.bo'), n = this.zalo('getStickerCategories'); if ((cu?.luc > Date.now() - NGAY && cu.loai) || !n) return cu?.l || [];
    try {
      const r = await this.giu('bo', 6e5, async () => { const r = await HET(n.api.getStickerCategories(), 15_000, KHONGTL), url = String(r?.dataUrl || '').replace(/^http:/, 'https:'); let l = null; if (choPhep(url)) { const f = await this.fetchFn(url, { signal: AbortSignal.timeout(20_000), headers: UA }); if (f.ok && !(Number(f.headers.get('content-length')) > 8 * MB)) l = JS(await f.text()); } else if (url) this.log(`[nhãn dán] nơi lạ: ${url.split('/')[2]}`); return { l: Array.isArray(l) && l.length ? l : r?.data || [], bo: (r?.exCateIds || []).map(Number) }; });
      const l = r.l.filter(c => Number(c?.id) > 0 && !c.is_hidden && !r.bo.includes(Number(c.id)) && c.totalImage !== 0).slice(0, 400).map(c => ({ id: Number(c.id), ten: String(c.name || ''), n: Number(c.totalImage) || 0, h: [c.iconUrl, c.thumbImg, c.thumbUrl, c.iconPreview].map(u => String(u || '').replace(/^http:/, 'https:')).find(choPhep) || '' })); if (!l.length) throw new Error('Zalo trả danh sách trống');
      this.kho.set('dan.bo', { luc: Date.now(), l, loai: Object.fromEntries(r.l.filter(c => Number(c?.id) > 0).map(c => [Number(c.id), Number(c.is_hidden) || 0])) }); this.log(`[nhãn dán] ${l.length} bộ của Zalo`); return l;
    } catch (e) { this.log(`[nhãn dán] bộ của Zalo: ${e.message}`); return cu?.l || []; }
  }
  async trongBoZ(id, uu) { const n = this.zalo('getStickerCategoryDetail'); if (!n) throw LOI(400, 'Cần Zalo 2 đang nối để xem bộ nhãn dán này.'); if (await this.cam(id, uu)) throw LOI(403, CHUACO('mở ra để gửi')); return this.giu(`b:${id}`, NGAY, async () => { const r = await HET(n.api.getStickerCategoryDetail(id), 20_000, KHONGTL), l = Array.isArray(r) ? r : r?.stickers || r?.data || []; for (const s of l) this.ghiNhip(s); return sach(l); }); }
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
    const m = this.kho.q("SELECT r,conv,x FROM msg WHERE r=? AND kind='sticker' AND del=0").get(Number(r)), x = m ? JSON.parse(m.x) : {}; if (x.sid && x.cat > 0) { const ds = await this.trongBoZ(Number(x.cat), m.conv.split(':')[0]); return ds.length ? { k: 'dan', so: String(x.cat), ten: (this.kho.get('dan.bo')?.l || []).find(b => b.id === Number(x.cat))?.ten || '', ds } : null; }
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
    if (d.tg && d.r) await this.trongTin(d.r).catch(() => ''); if (c.kind === 'zalo' && !d.tg) { if (await this.cam(Number(d.cate), c.acc)) throw LOI(403, CHUACO('gửi')); return { dan: d }; } if (c.kind !== 'tele') return { tep: await this.tepGui(d, c.kind) };
    if (d.tg) { const k = this.tg(c.acc); if (k?.duoc && k.doc.has(d.tg)) return { dan: { ...d, gui: f => k.voi(d.tg, f) } }; } return { dan: { ...d, tep: await this.tepGui(d, 'tele') } };
  }
}
