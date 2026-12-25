// Các lối gọi cho phần sổ tay, đọc ảnh, dịch, nhóm và bạn bè. Tách khỏi server.mjs cho dễ đọc.
import { BinBankCard } from 'zca-js';
const LOI = (st, m) => Object.assign(new Error(m), { st });

/** Tên ngân hàng Zalo nhận cho thẻ số tài khoản, tên hay dùng lên trước */
export const NH = Object.entries(BinBankCard).filter(([k, v]) => Number.isInteger(v) && Number.isNaN(Number(k))).map(([k, v]) => ({ ten: k.replace(/_/g, ' '), bin: v })), HAY = ['Vietcombank', 'VietinBank', 'BIDV', 'Agribank', 'Techcombank', 'MBBank', 'ACB', 'VPBank', 'TPBank', 'Sacombank'], thuTu = x => { const i = HAY.findIndex(h => h.toLowerCase() === x.ten.toLowerCase().replace(/ /g, '')); return i < 0 ? 99 : i; };
NH.sort((a, b) => thuTu(a) - thuTu(b) || a.ten.localeCompare(b.ten));
/** zl: đổi lỗi Zalo thành lời báo cho người dùng. bat(): ném lỗi khi đang tắt gửi tin. */
export function loiThem({ kho, nick, so, hang, soi, zl, bat, bao, nhan, phan, xoaApp, chanKin }) {
  const S = x => String(x ?? ''), g = (u, k) => u.searchParams.get(k) || '', M = x => [].concat(x ?? []);
  const cua = id => { const c = kho.conv(S(id)); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return c; };
  /** Nick của một cuộc trò chuyện. ghi: việc này làm thay đổi trên Zalo nên cần đang bật gửi tin. */
  const nk = (id, ghi = false) => { const n = nick[cua(id).acc]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const na = (a, ghi = false) => { const n = nick[S(a)]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const rs = b => M(b.r).slice(0, 100).map(Number).filter(Boolean);
  const nTin = (r, ghi) => { const m = kho.q('SELECT conv FROM msg WHERE r=?').get(Number(r)); if (!m) throw LOI(404, 'Tin này không còn'); return nk(m.conv, ghi); };
  const O = async p => { await zl(p); return { ok: true }; };
  return {
    /* việc và nhắc hẹn */
    'GET nv': (q, s, u) => ({ ds: so.viec({ conv: g(u, 'conv') }), xong: g(u, 'conv') ? [] : so.viec({ xong: true }), hen: hang.dsHen().filter(h => !g(u, 'conv') || h.conv === g(u, 'conv')), dem: so.dem() }),
    'POST nv': (q, s, u, b) => (b.id ? so.sua(b.id, b) : so.them(b)),
    'POST nv/xong': (q, s, u, b) => so.xong(b.id, b.on !== false), 'POST nv/hoan': (q, s, u, b) => so.hoan(b.id, b.at), 'POST nv/xoa': (q, s, u, b) => so.xoa(b.id),
    'POST nhan': (q, s, u, b) => nhan.bat(S(b.k), b.on === true),
    'POST hen/doi': (q, s, u, b) => hang.doiHen(b.id, b.at),
    /* tin nhanh, nhãn, đánh dấu, nháp, lưu trữ */
    'GET mau': () => ({ ds: so.mau() }), 'POST mau': (q, s, u, b) => so.luuMau(b), 'POST mau/xoa': (q, s, u, b) => so.xoaMau(b.id), 'POST mau/dung': (q, s, u, b) => so.dungMau(b.id),
    'POST mau/zalo': async (q, s, u, b) => { const n = so.nhapMau(await zl(na(b.acc).mauZalo())); return { n, ds: so.mau() }; },
    'GET the': (q, s, u) => { const acc = g(u, 'acc'); phan.nhip(20_000); return { ds: phan.ds(acc), la: kho.locNhan({ la: true, acc }).length }; }, 'POST the': (q, s, u, b) => zl(phan.luu(b)), 'POST the/xoa': (q, s, u, b) => zl(phan.xoa(b.id)), 'POST the/gan': (q, s, u, b) => zl(phan.gan(cua(b.id).id, b.the, !!b.on)),
    'POST the/zalo': async () => { await phan.nhip(0); return { ds: phan.ds() }; },
    'GET sao': (q, s, u) => ({ ds: so.dsSao({ conv: g(u, 'conv'), before: Number(g(u, 'before')) || 0 }) }),
    'POST sao': (q, s, u, b) => { const l = rs(b); so.sao(l, !!b.on); for (const r of l) { const c = kho.q('SELECT conv FROM msg WHERE r=?').get(r)?.conv; if (c) bao('sua', { conv: c, r }); } return { ok: true }; },
    'GET nhap': (q, s, u) => ({ nhap: so.nhap(g(u, 'id')) }), 'POST nhap': (q, s, u, b) => so.luuNhap(S(b.id), b),
    'POST luutru': (q, s, u, b) => { const c = cua(b.id); kho.q('UPDATE conv SET an=? WHERE id=?').run(b.on ? Date.now() : 0, c.id); bao('nap'); return { ok: true }; },
    /* đọc ảnh, tin thoại, dịch */
    'POST docanh': (q, s, u, b) => soi.anh(b.r, b.i), 'POST thoai/chu': async (q, s, u, b) => ({ chu: await soi.tieng(b.r) }),
    'POST dich': async (q, s, u, b) => { if (b.conv && !cua(b.conv).ai) throw LOI(403, 'Đang không cho trợ lý đọc cuộc trò chuyện này nên không dịch bằng trợ lý được. Mở app bằng Chrome trên máy tính để dịch ngay trên máy.'); return { ds: await soi.dich(M(b.ds), S(b.sang || 'vi')) }; },
    /* tin */
    'POST xoaminh': async (q, s, u, b) => { const l = rs(b); let n = 0; for (const r of l) { const k = nTin(r, true); await zl(k.xoaMinh(r)); const m = kho.q('SELECT conv,x FROM msg WHERE r=?').get(r), x = JSON.parse(m.x); x.an = 1; kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify(x), r); bao('sua', { conv: m.conv, r }); n++; } return { n }; },
    'POST xoachung': (q, s, u, b) => O(nTin(b.r, true).xoaChung(Number(b.r))),
    /* bình chọn, ghi chú, nhắc hẹn trên Zalo */
    'GET poll': (q, s, u) => zl(nk(g(u, 'id')).xemPoll(g(u, 'p'))), 'POST poll': (q, s, u, b) => zl(nk(b.id, true).taoPoll(S(b.id), b)), 'POST poll/bo': (q, s, u, b) => zl(nk(b.id, true).boPoll(b.p, M(b.lua))), 'POST poll/them': (q, s, u, b) => zl(nk(b.id, true).themLua(b.p, b.chu)), 'POST poll/dong': (q, s, u, b) => zl(nk(b.id, true).dongPoll(b.p)),
    'POST ghichu': (q, s, u, b) => zl(nk(b.id, true).taoGhiChu(S(b.id), b.chu, b.ghim)),
    'GET henzalo': async (q, s, u) => ({ ds: await zl(nk(g(u, 'id')).dsHen(g(u, 'id'))) }), 'POST henzalo': (q, s, u, b) => zl(nk(b.id, true).taoHen(S(b.id), b)), 'POST henzalo/xoa': (q, s, u, b) => zl(nk(b.id, true).xoaHen(S(b.id), b.h)),
    /* nhóm */
    'POST nhom': (q, s, u, b) => zl(na(b.acc, true).taoNhom(b.ten, M(b.uids))), 'POST nhom/them': (q, s, u, b) => zl(nk(b.id, true).themTV(S(b.id), M(b.uids).slice(0, 50))), 'POST nhom/xoa': (q, s, u, b) => zl(nk(b.id, true).xoaTV(S(b.id), b.uid)),
    'POST nhom/pho': (q, s, u, b) => zl(nk(b.id, true).phoNhom(S(b.id), b.uid, !!b.on)), 'POST nhom/truong': (q, s, u, b) => zl(nk(b.id, true).truongNhom(S(b.id), b.uid)),
    'POST nhom/ten': async (q, s, u, b) => { const t = S(b.ten).replace(/\s+/g, ' ').trim().slice(0, 100); if (!t) throw LOI(400, 'Tên trống'); await zl(nk(b.id, true).tenNhom(S(b.id), t)); bao('nap'); return { ok: true }; },
    'POST nhom/anh': async (q, s, u, b) => { const n = nk(b.id, true), t = hang.tep(b.tep); if (!t?.anh) throw LOI(400, 'Chọn một tấm ảnh'); await zl(n.anhNhom(S(b.id), t.path)); hang.xoa(t.id); return { ok: true }; },
    'GET nhom/link': (q, s, u) => zl(nk(g(u, 'id')).linkNhom(g(u, 'id'))), 'POST nhom/link': (q, s, u, b) => zl(nk(b.id, true).linkNhom(S(b.id), !!b.on)),
    'GET nhom/cho': (q, s, u) => zl(nk(g(u, 'id')).choDuyet(g(u, 'id'))), 'POST nhom/duyet': (q, s, u, b) => zl(nk(b.id, true).duyet(S(b.id), M(b.uids), !!b.on)),
    'POST nhom/roi': (q, s, u, b) => zl(nk(b.id, true).roiNhom(S(b.id), !!b.im, S(b.thay))), 'POST nhom/giaitan': (q, s, u, b) => zl(nk(b.id, true).giaiTan(S(b.id))), 'POST nhom/moi': (q, s, u, b) => zl(na(b.acc, true).themVaoNhom(S(b.uid), M(b.gids))),
    'GET nhom/cai': (q, s, u) => zl(nk(g(u, 'id')).caiNhom(g(u, 'id'))), 'POST nhom/cai': (q, s, u, b) => zl(nk(b.id, true).datNhom(S(b.id), S(b.k), !!b.on)), 'POST nhom/nangcong': (q, s, u, b) => zl(nk(b.id, true).nangCong(S(b.id))),
    'GET nhom/chan': (q, s, u) => zl(nk(g(u, 'id')).dsChanNhom(g(u, 'id'))), 'POST nhom/chan': (q, s, u, b) => zl(nk(b.id, true).chanNhom(S(b.id), M(b.uids).slice(0, 50), !!b.on)),
    'GET moinhom': (q, s, u) => zl(na(g(u, 'acc')).loiMoiNhom()), 'POST moinhom': (q, s, u, b) => zl(na(b.acc, true).nhanMoi(S(b.g), !!b.on, !!b.chan)),
    'POST nhom/xemlink': (q, s, u, b) => zl(na(b.acc).xemLink(S(b.link).trim())), 'POST nhom/vao': (q, s, u, b) => zl(na(b.acc, true).vaoLink(S(b.link).trim())),
    'GET tuxoa': (q, s, u) => zl(nk(g(u, 'id')).dangTuXoa(g(u, 'id'))), 'POST tuxoa': (q, s, u, b) => zl(nk(b.id, true).tuXoa(S(b.id), Number(b.ngay))),
    /* danh sách: mục Khác, xoá hội thoại, báo xấu */
    'POST khac': (q, s, u, b) => zl(nk(b.id).chuyenKhac(S(b.id), !!b.on)),
    'POST an': async (q, s, u, b) => { const r = await zl(nk(b.id).anDi(S(b.id), !!b.on, S(b.ma))); bao('nap'); return r; },
    'POST xoachat': async (q, s, u, b) => { const c = cua(b.id); await zl(nk(c.id, true).xoaChat(c.id)); if (b.app === true) await xoaApp(c); else kho.q('UPDATE conv SET an=?,unread=0 WHERE id=?').run(Date.now(), c.id); bao('nap'); return { ok: true }; },
    'POST baoxau': (q, s, u, b) => zl(nk(b.id, true).baoXau(S(b.id), b.ly, S(b.chu))),
    /* bảng tin và tin ghim */
    'POST ghichu/sua': (q, s, u, b) => zl(nk(b.id, true).suaGhiChu(S(b.id), S(b.m), b.chu, b.ghim)), 'POST bang/xoa': (q, s, u, b) => zl(nk(b.id, true).xoaMuc(S(b.id), S(b.m))), 'POST bang/ghim': (q, s, u, b) => zl(nk(b.id, true).ghimMuc(S(b.id), S(b.m), b.t)), 'POST henzalo/sua': (q, s, u, b) => zl(nk(b.id, true).suaHen(S(b.id), b)), 'POST poll/chia': (q, s, u, b) => zl(nk(b.id, true).chiaPoll(b.p)),
    'GET ghimtin': async (q, s, u) => { const id = g(u, 'id'), c = cua(id), n = c.type < 2 && nick[c.acc]; if (!n?.dsGhim || !n.api || kho.get(`roi:${id}`)) return { ds: [] }; return { ds: (await n.dsGhim(id).catch(() => ({ ds: [] }))).ds }; },
    'POST ghimtin': (q, s, u, b) => zl(nTin(b.r, true).ghimTin(Number(b.r))), 'POST ghimtin/bo': (q, s, u, b) => zl(nk(b.id, true).boGhim(S(b.id), S(b.m))),
    /* hồ sơ, quyền riêng tư, số tài khoản */
    'GET hoso': (q, s, u) => zl(na(g(u, 'acc')).hoSo()), 'POST hoso': async (q, s, u, b) => { const r = await zl(na(b.acc, true).suaHoSo(b)); bao('tt'); return r; }, 'GET hoso/qr': (q, s, u) => zl(na(g(u, 'acc')).qrToi()),
    'POST hoso/anh': async (q, s, u, b) => { const n = na(b.acc, true), t = hang.tep(b.tep); if (!t?.anh) throw LOI(400, 'Chọn một tấm ảnh'); await zl(n.anhToi(t.path)); hang.xoa(t.id); bao('tt'); return { ok: true }; },
    'GET quyen': (q, s, u) => zl(na(g(u, 'acc')).quyen()), 'POST quyen': (q, s, u, b) => zl(na(b.acc, true).datQuyen(S(b.k), Number(b.v))),
    'GET nganhang': () => ({ ds: NH }), 'POST nganhang': (q, s, u, b) => zl(nk(b.id, true).guiNganHang(S(b.id), b)),
    /* bạn bè */
    'GET danhba': (q, s, u) => { const n = na(g(u, 'acc')); if (!n.danhBa) throw LOI(400, 'Tài khoản này không có danh bạ trong app'); return n.danhBa(); }, 'GET ban/chan': (q, s, u) => zl(na(g(u, 'acc')).dsChan()), 'GET ban/goiy': (q, s, u) => zl(na(g(u, 'acc')).goiY()), 'POST ban/goiy/bo': (q, s, u, b) => zl(na(b.acc, true).boGoiY(b.uid, b.src, b.type)), 'POST ban/ten': (q, s, u, b) => zl(na(b.acc).timTen(b.ten)),
    'GET ban/loimoi': (q, s, u) => zl(na(g(u, 'acc')).loiMoi()), 'POST ban/tim': (q, s, u, b) => zl(na(b.acc).timSdt(b.sdt)), 'POST ban/nguoi': (q, s, u, b) => zl(na(b.acc).nguoi(S(b.uid))), 'POST ban/mo': (q, s, u, b) => zl((async () => na(b.acc).moRieng(S(b.uid)))()),
    /** Người trên một danh thiếp. Danh thiếp cũ chỉ có số điện thoại thì hỏi Zalo một lần rồi nhớ. mo: mở luôn cuộc trò chuyện */
    'POST ban/the': async (q, s, u, b, sid) => {
      const m = kho.q("SELECT r,id,ts,conv,text,x FROM msg WHERE r=? AND kind='card' AND del=0").get(Number(b.r)); if (!m) throw LOI(404, 'Không còn danh thiếp này'); chanKin(m.conv, sid); const a = m.conv.split(':')[0], n = na(a), x = JSON.parse(m.x); let o = { uid: x.uid };
      if (!x.uid) { if (!x.phone || !n.timSdt) throw LOI(400, 'Danh thiếp này chỉ còn lại cái tên nên app không biết là tài khoản nào.'); o = await zl(n.timSdt(x.phone)); kho.thay(m.r, { id: m.id, ts: m.ts, kind: 'card', text: m.text, x: { ...x, uid: o.uid } }); }
      if (m.text && !kho.tenOf(a, o.uid)) kho.setTen(a, o.uid, m.text); if (b.mo === true) o.conv = (await zl(Promise.resolve(n.moRieng(o.uid)))).conv; return o;
    },
    'GET nguoi/them': (q, s, u) => { const n = na(g(u, 'acc')); if (!n.xemNguoi) throw LOI(400, 'Tài khoản này không xem được thông tin người'); return zl(n.xemNguoi(g(u, 'uid'))); },
    'POST nguoi/ten': async (q, s, u, b) => { const n = na(b.acc, true), t = S(b.ten).replace(/\s+/g, ' ').trim().slice(0, 60); if (!t) throw LOI(400, 'Tên trống'); if (!n.doiTenNguoi || !/^\d{5,}$/.test(S(b.uid))) throw LOI(400, 'Không đổi được tên người này'); await zl(n.doiTenNguoi(S(b.uid), t)); bao('nap'); return { ok: true, ten: t }; },
    'POST ban': (q, s, u, b) => zl(na(b.acc, true).ketBan(b.uid, b.viec, b.loi)), 'GET ban/quanhe': (q, s, u) => zl(nk(g(u, 'id')).quanHe(g(u, 'id'))),
    'GET banbe': (q, s, u) => { const a = g(u, 'acc'); na(a); return { ds: kho.q('SELECT id,zid,name,last_ts FROM conv WHERE acc=? AND type=0 ORDER BY last_ts DESC, norm').all(a).map(c => ({ uid: c.zid, ten: c.name, anh: kho.anh(a, 'u', c.zid), conv: c.id })) }; },
  };
}
