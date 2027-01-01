// Các lối gọi cho danh sách trò chuyện và danh bạ làm theo Zalo: chọn nhiều cuộc, nhãn cho nhiều cuộc, thứ tự nhãn, sinh nhật, báo tin khi đã đóng app, bỏ tên gợi nhớ, ảnh đại diện cũ, quên mã trò chuyện ẩn.
const LOI = (st, m) => Object.assign(new Error(m), { st }), S = x => String(x ?? ''), M = x => [].concat(x ?? []), nghi = ms => new Promise(r => setTimeout(r, ms));

/** Việc làm được cho nhiều cuộc một lượt: mỗi việc là một lối gọi đã có của app, nên mọi luật cũ (tắt gửi, trò chuyện ẩn, nick mất nối) vẫn nguyên */
const VIEC = {
  dadoc: id => ['POST conv', { id, doc: true }], chuadoc: id => ['POST conv', { id, chuadoc: true }], ghim: id => ['POST conv', { id, ghim: true }], boghim: id => ['POST conv', { id, ghim: false }], tat: id => ['POST conv', { id, tat: -1 }], bat: id => ['POST conv', { id, tat: 0 }],
  luutru: id => ['POST luutru', { id, on: true }], boluu: id => ['POST luutru', { id, on: false }], khac: id => ['POST khac', { id, on: true }], bokhac: id => ['POST khac', { id, on: false }], xoa: id => ['POST xoachat', { id }], rac: id => ['POST maildoi', { id, toi: 'rac' }],
};
/** lay: bảng mọi lối gọi của máy chủ, để gọi lại lối cũ. hinhLk: đổi địa chỉ ảnh của Zalo thành ảnh nằm sẵn trong câu trả lời. */
export function loiDS({ kho, nick, zl, bat, bao, phan, xoaApp, chanKin, sinh, dayTin, lay, hinhLk, daMoKin = () => false, log = () => {}, nghiNhieu = 150 }) {
  const cua = id => { const c = kho.conv(S(id)); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return c; };
  const na = (a, ghi = false) => { const n = nick[S(a)]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const ma = b => [...new Set(M(b.ids).map(S))].filter(Boolean);
  /** Zalo vừa xoá các trò chuyện ẩn vì quên mã: xoá nốt trong app rồi mới thôi ẩn. Còn sổ quenma là chưa xong, tắt app giữa chừng thì lượt đồng bộ sau làm tiếp. */
  const dangXoa = new Set(), xoaAn = async (a, L) => {
    if (dangXoa.has(a)) return; dangXoa.add(a); try { for (const id of L) { const c = kho.conv(id); if (!c?.kin) continue; await xoaApp(c); kho.set(`xoa:${id}`, Date.now()); kho.q('UPDATE conv SET kin=0,ghim=0,unread=0 WHERE id=?').run(id); } kho.bo(`${a}.quenma`); if (nick[a]) nick[a].vuaDoi = Date.now(); } finally { dangXoa.delete(a); } bao('nap'); bao('tt');
  };
  kho.on('quenma', ({ acc, ds }) => xoaAn(acc, ds).catch(e => log(`[${acc}] xoá trò chuyện ẩn: ${e.message}`)));
  return {
    /** Trang gửi lên từng tốp nhỏ để hiện được đang làm tới đâu. Cuộc nào hỏng thì trả tên và lý do, các cuộc còn lại vẫn làm. */
    'POST conv/nhieu': async (q, s, u, b, sid) => {
      const f = VIEC[b.viec], L = ma(b); if (!f) throw LOI(400, 'Không có việc này'); if (!L.length || L.length > 30) throw LOI(400, 'Mỗi lượt từ 1 đến 30 cuộc trò chuyện'); const A = lay(), xong = [], hong = []; let dau = null;
      for (const [i, id] of L.entries()) {
        if (i && ['z', 't'].includes(id[0]) && !['luutru', 'boluu', ...(kho.get('baoxem', false) ? [] : ['dadoc'])].includes(b.viec)) await nghi(nghiNhieu); // cách nhau một chút, kẻo Zalo coi là gửi dồn dập
        let giau = true; try { chanKin(id, sid); giau = false; const [k, v] = f(id); await A[k](q, s, u, v, sid); xong.push(id); } catch (e) { if (!e.st) throw e; dau ??= e; hong.push({ id, ten: giau ? '' : kho.conv(id)?.name || '', loi: e.message }); } // giau: trò chuyện ẩn mà chưa gõ mã thì không trả tên
      }
      if (!xong.length && dau) throw dau; bao('nap'); return { xong, hong };
    },
    /* nhãn */
    'POST the/nhieu': (q, s, u, b, sid) => { const L = ma(b).slice(0, 1000); if (!L.length) throw LOI(400, 'Chưa chọn cuộc trò chuyện nào'); for (const id of L) { chanKin(id, sid); cua(id); } return zl(phan.ganNhieu(L, b.the, b.on !== false)); },
    'POST the/thutu': (q, s, u, b) => zl(phan.thuTu(M(b.ids))),
    /** Mọi cuộc trò chuyện có thể gắn nhãn, để chọn nhiều. the: chỉ những cuộc đang mang nhãn này. Trò chuyện đang ẩn thì không có ở đây. */
    'GET the/cuoc': (q, s, u) => {
      const the = Number(u.searchParams.get('the')) || 0, T = new Map(); for (const x of kho.q('SELECT t.conv,t.the FROM thec t JOIN conv c ON c.id=t.conv WHERE c.kin=0').all()) { if (!T.has(x.conv)) T.set(x.conv, []); T.get(x.conv).push(x.the); }
      const L = kho.q('SELECT id,acc,type,zid,name FROM conv WHERE kin=0 AND type<2 AND (last_ts>0 OR ghim>0) ORDER BY last_ts DESC LIMIT 5000').all(), co = new Set(L.map(c => c.id)); for (const [id] of T) if (!co.has(id)) { const c = kho.q('SELECT id,acc,type,zid,name FROM conv WHERE id=?').get(id); if (c) L.push(c); }
      return { ds: L.filter(c => !the || T.get(c.id)?.includes(the)).map(c => ({ id: c.id, acc: c.acc, type: c.type, ten: c.name, anh: c.type === 2 ? '' : kho.anh(c.acc, c.type ? 'g' : 'u', c.zid) || '', the: T.get(c.id) })) };
    },
    /* sinh nhật */
    'GET sinhnhat': (q, s, u) => ({ ds: sinh.ds(Math.min(366, Math.max(0, Number(u.searchParams.get('n') ?? 30))), u.searchParams.get('acc') || '') }),
    /* báo tin mới khi đã đóng app */
    'POST day/tin': (q, s, u, b, sid) => { const ep = S(b.ep); if (!kho.q('SELECT 1 FROM day WHERE ep=? AND phien=?').get(ep, sid)) throw LOI(400, 'Máy này chưa bật thông báo'); return dayTin.dat(ep, b.on === false ? null : { xem: b.xem, tieng: b.tieng }); },
    /* tên gợi nhớ, ảnh đại diện cũ, mã ẩn */
    'POST nguoi/boten': async (q, s, u, b) => { const n = na(b.acc, true); if (!n.boTenNguoi || !/^\d{5,}$/.test(S(b.uid))) throw LOI(400, 'Không bỏ được tên gợi nhớ của người này'); const r = await zl(n.boTenNguoi(S(b.uid))); bao('nap'); return { ok: true, ...r }; },
    /** Tên thật trên Zalo của một người đang có tên gợi nhớ, rỗng khi không có tên gợi nhớ hoặc app chưa chắc */
    'GET nguoi/tenthat': (q, s, u) => { const a = u.searchParams.get('acc') || '', uid = u.searchParams.get('uid') || '', ten = kho.tenOf(a, uid), g = kho.ng.goiNho(a)?.[uid], z = kho.ng.tenThat(a, uid); return { co: !!g || kho.ng.daDat(a, uid) || undefined, that: z && z !== ten ? z : '' }; },
    'GET hoso/anhcu': async (q, s, u) => { const n = na(u.searchParams.get('acc')); if (!n.anhCu) return { chua: true, ds: [] }; const r = await zl(n.anhCu(Math.min(50, Math.max(1, Number(u.searchParams.get('trang')) || 1)))); return { ...r, ds: (await Promise.all(r.ds.map(async x => ({ id: x.id, hinh: await hinhLk(x.hinh) })))).filter(x => x.hinh) }; },
    'POST hoso/anhcu': async (q, s, u, b) => { const n = na(b.acc, true); if (!n.dungAnhCu) throw LOI(400, 'Tài khoản này không có việc này'); const r = await zl(b.xoa === true ? n.xoaAnhCu(S(b.id)) : n.dungAnhCu(S(b.id))); bao('tt'); return r; },
    /** Quên mã trò chuyện ẩn. Zalo xoá luôn mọi cuộc đang ẩn nên app cũng xoá, và bắt gõ đúng chữ XOÁ. */
    'POST kin/quen': async (q, s, u, b) => { if (S(b.chu).normalize('NFC').trim().toUpperCase().replace('XÓA', 'XOÁ') !== 'XOÁ') throw LOI(400, 'Gõ đúng chữ XOÁ để xác nhận'); const n = na(b.acc, true); if (!n.xoaMa) throw LOI(400, 'Tài khoản này không có trò chuyện ẩn'); const L = await zl(n.xoaMa()); await xoaAn(S(b.acc), L); return { n: L.length }; },
    /** Đang ẩn mấy cuộc. Chưa gõ mã thì chỉ trả câu trống, vì con số cũng là điều chủ muốn giấu. */
    'GET kin/dem': (q, s, u, b, sid) => { const a = S(u.searchParams.get('acc')); na(a); return !daMoKin(sid) ? {} : { n: kho.q('SELECT count(*) n FROM conv WHERE acc=? AND kin=1').get(a).n }; },
  };
}
