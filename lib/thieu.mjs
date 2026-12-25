// Cuộc trò chuyện đang thiếu tin. Chắc chắn: Zalo báo cuộc đó bật mã hoá đầu cuối mà nick này chưa nhận tin mã hoá.
// Nghi: có gọi điện qua lại nhưng không có chữ nào về app, chỉ dùng khi nick chưa hỏi được Zalo (Zalo 1 khi bot chưa có đường ống).
const NGAY = 864e5, NHO = 6e5;

export function dungThieu({ kho, nick }) {
  const nho = new Map(), kin = acc => (nick[acc]?.kin?.ds.ts ? nick[acc].kin : null);
  const nhan = k => k.muc >= 2 && !!k.tt().xong;
  function nghi(acc) {
    const c = nho.get(acc); if (c && Date.now() - c.luc < NHO) return c.ds; const tu = Date.now() - 60 * NGAY, M = new Map();
    for (const g of kho.q("SELECT m.conv, COUNT(*) n, MIN(m.ts) dau, MAX(m.ts) cuoi FROM msg m JOIN conv c ON c.id=m.conv WHERE c.acc=? AND c.type=0 AND m.kind='call' AND m.ts>? GROUP BY m.conv HAVING n>1").all(acc, tu)) {
      const chu = kho.q("SELECT MAX(ts) t FROM msg WHERE conv=? AND kind IN ('text','link') AND ts>?").get(g.conv, g.dau - 3 * NGAY).t; if (!chu) M.set(g.conv, { tu: g.dau, cuoi: g.cuoi, goi: g.n });
    }
    nho.set(acc, { luc: Date.now(), ds: M }); return M;
  }
  /** Lúc tắt mã hoá của một cuộc mà từ đó tới giờ chưa kéo tin cũ từ điện thoại sang: tin trước mốc này còn nằm trên điện thoại */
  const tatLuc = c => { const t = c?.type === 0 && !nick[c.acc]?.khongCu && kin(c.acc)?.daTat?.[c.zid]; return t && t > (kho.get(`${c.acc}.db`)?.ts || 0) ? t : undefined; };
  /** 1: chắc chắn đang thiếu, 2: có mã hoá nhưng đang nhận được, 3: nghi thiếu, 4: vừa tắt mã hoá, tin cũ còn trên điện thoại */
  const cua = c => { if (c?.type !== 0) return; const k = kin(c.acc); if (k) return k.coKin(c.zid) ? (nhan(k) ? 2 : 1) : tatLuc(c) ? 4 : undefined; return /^z\d/.test(c.acc) && nghi(c.acc).has(c.id) ? 3 : undefined; };
  /** Số liệu một nick cho trang Cài đặt và dòng nhắc trên danh sách */
  const tom = acc => { const k = kin(acc); if (k) { const t = k.tt(); return { ...t, duoc: true, thieu: nhan(k) ? 0 : t.cuoc }; } const n = nghi(acc).size; return { duoc: !!nick[acc]?.kin && !nick[acc].khongCu, nghi: true, thieu: n, cuoc: n }; };
  const ds = acc => {
    const k = kin(acc), l = k ? Object.entries(k.ds.l).map(([zid, tu]) => ({ id: `${acc}:0:${zid}`, zid, tu })) : [...nghi(acc)].map(([id, x]) => ({ id, zid: id.split(':')[2], ...x }));
    return l.map(x => { const c = kho.conv(x.id), m = kho.q("SELECT COUNT(*) n FROM msg WHERE conv=? AND kind='other' AND json_extract(x,'$.kin')=1").get(x.id), t = kho.q("SELECT MAX(ts) t FROM msg WHERE conv=? AND kind='text'").get(x.id).t; if (c?.kin) return null; return { id: x.id, co: !!c, tat: k?.daTat?.[x.zid], name: c?.name || kho.tenOf(acc, x.zid) || 'Chưa rõ tên', anh: kho.anh(acc, 'u', x.zid), chu: t || 0, lo: m.n, goi: x.goi, last: c?.last_ts || 0 }; }).filter(Boolean).sort((a, b) => b.last - a.last);
  };
  return { cua, tatLuc, tom, ds, quen: () => nho.clear() };
}
