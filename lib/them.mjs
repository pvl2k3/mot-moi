// Các lối gọi cho phần sổ tay, đọc ảnh, dịch, nhóm và bạn bè. Tách khỏi server.mjs cho dễ đọc.
import { vietLai } from './viet-lai.mjs';
const LOI = (st, m) => Object.assign(new Error(m), { st });

/** zl: đổi lỗi Zalo thành lời báo cho người dùng. bat(): ném lỗi khi đang tắt gửi tin. */
export function loiThem({ kho, nick, so, hang, soi, dich, zl, tung, bat, bao, nhan, phan, xoaApp, chanKin, ghiNg, anhTo, nh }) {
  const nvMa = new Map(), S = x => String(x ?? ''), g = (u, k) => u.searchParams.get(k) || '', M = x => [].concat(x ?? []);
  const cua = id => { const c = kho.conv(S(id)); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return c; };
  /** Nick của một cuộc trò chuyện. ghi: việc này làm thay đổi trên Zalo nên cần đang bật gửi tin. */
  const nk = (id, ghi = false) => { const n = nick[cua(id).acc]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const na = (a, ghi = false) => { const n = nick[S(a)]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const na1 = a => { if (!kho.q('SELECT 1 FROM acc WHERE id=?').get(a)) throw LOI(404, 'Không có tài khoản này'); };
  const rs = b => M(b.r).slice(0, 100).map(Number).filter(Boolean);
  const nhTra = (o = {}) => ({ ...o, tk: nh.ds(), goiY: nh.goiY(), zalo: kho.get('gui', false) ? nh.nickCo() : [], chua: Object.keys(nick).filter(a => nick[a].guiNganHang && nick[a].tt?.st === 'ok' && !nick[a].coNganHang) }); // chua: nick Zalo đang nối mà app chưa đọc được danh sách bên Zalo
  const nTin = (r, ghi) => { const m = kho.q('SELECT conv FROM msg WHERE r=?').get(Number(r)); if (!m) throw LOI(404, 'Tin này không còn'); return nk(m.conv, ghi); };
  return {
    /* việc và nhắc hẹn */
    'GET nv': (q, s, u) => ({ ds: so.viec({ conv: g(u, 'conv') }), xong: g(u, 'conv') ? [] : so.viec({ xong: true }), hen: hang.dsHen().filter(h => !g(u, 'conv') || h.conv === g(u, 'conv')), dem: so.dem() }),
    'POST nv': (q, s, u, b) => { if (b.id) return so.sua(b.id, b); const ma = typeof b.ma === 'string' && b.ma.slice(0, 40), cu = ma && nvMa.get(ma); if (cu) return cu; const v = so.them(b); if (ma) { nvMa.set(ma, v); if (nvMa.size > 50) nvMa.delete(nvMa.keys().next().value); } return v; }, // ma: mã của lần thêm, bấm lại vì mất mạng thì trả việc đã thêm chứ không thêm nữa
    'POST nv/xong': (q, s, u, b) => so.xong(b.id, b.on !== false, !!b.reo), 'POST nv/hoan': (q, s, u, b) => so.hoan(b.id, b.at), 'POST nv/xoa': (q, s, u, b) => so.xoa(b.id), 'POST nv/lai': (q, s, u, b) => so.lai(b.v),
    'POST nhan': (q, s, u, b) => nhan.bat(S(b.k), b.on === true),
    'POST hen/doi': (q, s, u, b) => hang.doiHen(b.id, b.at),
    /* tin nhanh, nhãn, đánh dấu, nháp, lưu trữ */
    'GET mau': () => ({ ds: so.mau() }), 'POST mau': (q, s, u, b) => so.luuMau(b), 'POST mau/xoa': (q, s, u, b) => so.xoaMau(b.id), 'POST mau/dung': (q, s, u, b) => so.dungMau(b.id),
    'POST mau/zalo': async (q, s, u, b) => { const n = so.nhapMau(await zl(na(b.acc).mauZalo())); return { n, ds: so.mau() }; },
    'GET the': (q, s, u) => { const acc = g(u, 'acc'); phan.nhip(20_000); return { ds: phan.ds(acc), la: kho.locNhan({ la: true, acc }).length }; }, 'POST the': (q, s, u, b) => zl(phan.luu(b)), 'POST the/xoa': (q, s, u, b) => zl(phan.xoa(b.id)), 'POST the/gan': (q, s, u, b) => zl(phan.gan(cua(b.id).id, b.the, !!b.on)),
    'POST the/zalo': async () => { await phan.nhip(0); return { ds: phan.ds() }; },
    'GET sao': (q, s, u) => ({ ds: so.dsSao({ conv: g(u, 'conv'), before: Number(g(u, 'before')) || 0 }) }),
    /* ghi chú riêng về một người, một nhóm, một địa chỉ mail */
    'POST gchu': (q, s, u, b, sid) => { const v = S(b.v); if (!v.startsWith('mail:')) { na1(v.split(':')[0]); chanKin(v, sid); } const g = ghiNg.dat(v, b, b.luc); bao('gchu', { v }); return { gc: { v, ...g } }; },
    'POST sao': (q, s, u, b) => { const l = rs(b); so.sao(l, !!b.on); for (const r of l) { const c = kho.q('SELECT conv FROM msg WHERE r=?').get(r)?.conv; if (c) bao('sua', { conv: c, r }); } return { ok: true }; },
    'GET nhap': (q, s, u) => ({ nhap: so.nhap(g(u, 'id')) }), 'POST nhap': (q, s, u, b) => { const { doi, ...r } = so.luuNhap(S(b.id), b); if (doi) bao('nhap', { conv: b.id, may: S(b.may) }); return r; },
    'POST luutru': (q, s, u, b) => { const c = cua(b.id); kho.q('UPDATE conv SET an=? WHERE id=?').run(b.on ? Date.now() : 0, c.id); bao('nap'); return { ok: true }; },
    /* đọc ảnh, tin thoại, dịch */
    'POST docanh': (q, s, u, b) => soi.anh(b.r, b.i), 'POST thoai/chu': async (q, s, u, b) => ({ chu: await (b.tu ? soi.tu(b.r) : soi.tieng(b.r)) }),
    /* dịch: đoạn chữ rời, các tin của một cuộc, tin đang soạn, và ghi nhớ tiếng của từng cuộc */
    'POST dich': async (q, s, u, b) => ({ ds: await dich.doan1(M(b.ds), S(b.sang || 'vi'), b.conv ? cua(b.conv) : null, b.moi === true) }),
    'POST dich/tin': (q, s, u, b) => dich.tin(cua(b.id), rs(b), { sang: S(b.sang || ''), tu: b.tu === true }),
    'POST dich/soan': (q, s, u, b) => dich.soan(cua(b.id), b.chu, S(b.sang)),
    'POST dich/nho': (q, s, u, b) => { const c = cua(b.id); if (c.type > 1) throw LOI(400, 'Thư thì bấm dịch từng đoạn, không tự dịch được'); const { moi, ...nho } = dich.chon(c, b) || {}; if (!nho.toi) return {}; if (!nho.tat) dich.am(); return { nho, moi }; },
    /** Viết lại tin đang soạn. Trang đóng giữa chừng thì ngưng luôn cho đỡ tốn hạn mức. conv: đang soạn ở cuộc nào, acc: soạn thư từ hộp nào, r: thư đang trả lời hay chuyển tiếp (luồng đó tắt trợ lý thì chữ trong khung soạn lớn cũng không được đưa đi), nhac: tên những người đang @. */
    'POST vietlai': async (q, s, u, b) => {
      const goc = !b.conv && Number(b.r) ? kho.q('SELECT conv FROM msg WHERE r=?').get(Number(b.r))?.conv : '', c = b.conv || goc ? cua(b.conv || goc) : null, TK = kho.accs(), L = [...new Set([b.conv ? '' : S(b.acc), c?.acc].filter(Boolean))].map(i => TK.find(x => x.id === i)), a = L.find(x => x && !x.ai) || L[0]; if (!a || L.includes(undefined)) throw LOI(404, 'Không có tài khoản này'); if (!a.ai || (c && !c.ai)) throw LOI(403, c && a.ai ? 'Đang không cho trợ lý đọc cuộc trò chuyện này nên không nhờ viết lại được. Bật ở cột thông tin, mục Tuỳ chọn.' : `Đang không cho trợ lý đọc ${a.name} nên không nhờ viết lại được. Bật trong Cài đặt.`);
      const truoc = c && c.type < 2 && !c.kin /* trò chuyện đang ẩn thì chỉ chữ đang soạn được đưa đi, không kèm tin nào */ ? kho.q("SELECT self,text FROM msg WHERE conv=? AND kind='text' AND del=0 AND text<>'' ORDER BY ts DESC,r DESC LIMIT 8").all(c.id).reverse() : [], D = new AbortController(), cat = () => s.writableEnded || D.abort(); s.on?.('close', cat);
      try { return await vietLai({ claude: soi.tro.claude, model: soi.tro.ky }, { chu: b.chu, kieu: S(b.kieu), y: b.y, truoc, thu: c ? c.type === 2 : true, nhac: M(b.nhac).map(x => S(x).slice(0, 100)).filter(Boolean).slice(0, 50) }, { signal: D.signal }); }
      catch (e) { if (e.st) throw e; throw LOI(502, e.han ? 'Gói Claude đang chạm hạn mức nên chưa viết lại được, đợi hết giờ chờ.' : 'Chưa viết lại được, thử lại giúp.'); } finally { s.off?.('close', cat); }
    },
    /* tin */
    'POST xoaminh': async (q, s, u, b) => { const l = rs(b); let n = 0; for (const r of l) { const k = nTin(r, true); await zl(k.xoaMinh(r)); const m = kho.q('SELECT conv,x FROM msg WHERE r=?').get(r), x = JSON.parse(m.x); x.an = 1; kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify(x), r); bao('sua', { conv: m.conv, r }); n++; } return { n }; },
    'POST xoachung': (q, s, u, b) => tung(b.r, r => nTin(r, true).xoaChung(Number(r))),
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
    'POST khac': (q, s, u, b) => zl(nk(b.id, true).chuyenKhac(S(b.id), !!b.on)),
    'POST an': async (q, s, u, b) => { const r = await zl(nk(b.id, true).anDi(S(b.id), !!b.on, S(b.ma))); bao('nap'); return r; },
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
    /* tài khoản ngân hàng: danh sách của chủ nằm trong app, đọc thêm danh sách đã lưu bên Zalo. ds: các ngân hàng, tk: tài khoản đã lưu, goiY: số từng gửi mà chưa lưu, zalo: nick sửa được danh sách bên Zalo */
    'GET nganhang': () => { nh.quet().catch(() => {}); return nhTra({ ds: nh.nganHang() }); },
    /** Gửi. tk: mã các tài khoản trong danh sách, goi: số từng gửi chưa lưu, bin và so: một số gõ thẳng. Gửi lần lượt để thẻ tới đúng thứ tự. */
    'POST nganhang': async (q, s, u, b) => {
      const n = nk(b.id, true), L = [...M(b.tk).slice(0, 20).map(i => nh.mot(i)), ...M(b.goi).slice(0, 20).map(x => nh.soat(x))]; if (!L.length && (b.bin || b.so)) return zl(n.guiNganHang(S(b.id), b)); if (!L.length) throw LOI(400, 'Chọn tài khoản muốn gửi'); if (!n.guiNganHang) throw LOI(400, 'Chỉ gửi thẻ tài khoản ngân hàng qua Zalo được');
      let k = 0; for (const x of L) { try { await zl(n.guiNganHang(S(b.id), x)); } catch (e) { throw k ? LOI(e.st || 502, `Mới gửi được ${k} trong ${L.length} tài khoản. ${e.message}`) : e; } k++; if (x.id) nh.daDung(x.id); } return { ok: true, n: k };
    },
    /** Đã chép hay chèn vào khung soạn cũng tính là vừa dùng, để lần sau đứng trên */
    'POST nganhang/dung': (q, s, u, b) => { for (const i of M(b.tk).slice(0, 20)) nh.daDung(nh.mot(i).id); return { ok: true }; },
    'POST nganhang/zalo': async (q, s, u, b) => { const L = nh.nickCo(), kq = await Promise.allSettled(L.map(a => nh.dongBo(a, b.moi === true ? 0 : undefined))), loi = [...new Set(kq.filter(x => x.status === 'rejected').map(x => x.reason.message))]; return { ...nhTra({ ds: nh.nganHang() }), ...(loi.length ? { loi: loi.join(' ') } : {}) }; },
    /** Thêm, sửa. zalo: đưa luôn vào danh sách của các nick này bên Zalo. App lưu xong trước, Zalo không nhận thì báo chứ không mất. */
    'POST nganhang/luu': async (q, s, u, b) => { const Z = M(b.zalo).map(S).filter(a => nick[a]?.coNganHang); if (Z.length) bat(); const { tk, co } = nh.luu(b), loi = Z.length ? await nh.dua(tk.id, Z) : ''; return { id: tk.id, co, ...nhTra(), ...(loi ? { loi: `Đã lưu trong app, nhưng Zalo chưa nhận: ${loi}` } : {}) }; },
    'POST nganhang/xoa': async (q, s, u, b) => { if (b.goi) { nh.boGoi(b.goi.bin, b.goi.so, b.on !== false); return nhTra(); } if (b.zalo === true) bat(); const cu = await zl(nh.xoa(b.tk, b.zalo === true)); return { cu, ...nhTra() }; },
    'POST nganhang/md': (q, s, u, b) => { nh.datMD(nh.mot(b.tk).id, b.on !== false); return nhTra(); },
    /* bạn bè */
    'GET danhba': (q, s, u) => { const n = na(g(u, 'acc')); if (!n.danhBa) throw LOI(400, 'Tài khoản này không có danh bạ trong app'); return n.danhBa(); }, 'GET ban/chan': (q, s, u) => zl(na(g(u, 'acc')).dsChan()), 'GET ban/goiy': (q, s, u) => zl(na(g(u, 'acc')).goiY()), 'POST ban/goiy/bo': (q, s, u, b) => zl(na(b.acc, true).boGoiY(b.uid, b.src, b.type)), 'POST ban/ten': (q, s, u, b) => zl(na(b.acc).timTen(b.ten)),
    'GET ban/loimoi': (q, s, u) => zl(na(g(u, 'acc')).loiMoi()), 'POST ban/tim': (q, s, u, b) => zl(na(b.acc).timSdt(b.sdt)), 'POST ban/nguoi': (q, s, u, b) => zl(na(b.acc).nguoi(S(b.uid))), 'POST ban/mo': (q, s, u, b) => zl((async () => na(b.acc).moRieng(S(b.uid)))()),
    /** Người trên một danh thiếp. Danh thiếp cũ chỉ có số điện thoại thì hỏi Zalo một lần rồi nhớ. mo: mở luôn cuộc trò chuyện */
    'POST ban/the': async (q, s, u, b, sid) => {
      const m = kho.q("SELECT r,id,ts,conv,text,x FROM msg WHERE r=? AND kind='card' AND del=0").get(Number(b.r)); if (!m) throw LOI(404, 'Không còn danh thiếp này'); chanKin(m.conv, sid); const a = m.conv.split(':')[0], n = na(a), x = JSON.parse(m.x); let o = { uid: x.uid }; const an = kho.soDt.anCo(m.conv); /* danh thiếp nằm trong trò chuyện đang ẩn: số chỉ ở lại trong đó */ if (x.uid && x.phone && !an) n.giuSo?.(x.uid, x.phone, 'the');
      if (!x.uid) { if (!x.phone || !n.timSdt) throw LOI(400, 'Danh thiếp này chỉ còn lại cái tên nên app không biết là tài khoản nào.'); o = await zl(n.timSdt(x.phone, { cat: !an })); kho.thay(m.r, { id: m.id, ts: m.ts, kind: 'card', text: m.text, x: { ...x, uid: o.uid } }); }
      if (m.text && !kho.tenOf(a, o.uid)) kho.setTen(a, o.uid, m.text); if (b.mo === true) o.conv = (await zl(Promise.resolve(n.moRieng(o.uid)))).conv; return o;
    },
    'GET nguoi/them': (q, s, u) => { const n = na(g(u, 'acc')); if (!n.xemNguoi) throw LOI(400, 'Tài khoản này không xem được thông tin người'); return zl(n.xemNguoi(g(u, 'uid'))); },
    /** Ảnh đại diện cỡ to, trả mã k… để khung xem mở, tải, chép như mọi ảnh khác */
    'GET nguoi/anhto': (q, s, u) => anhTo.lay(g(u, 'id')),
    'POST nguoi/ten': async (q, s, u, b) => { const n = na(b.acc, true), t = S(b.ten).replace(/\s+/g, ' ').trim().slice(0, 60); if (!t) throw LOI(400, 'Tên trống'); if (!n.doiTenNguoi || !/^\d{5,}$/.test(S(b.uid))) throw LOI(400, 'Không đổi được tên người này'); await zl(n.doiTenNguoi(S(b.uid), t)); bao('nap'); return { ok: true, ten: t }; },
    /** Số điện thoại app giữ riêng về một người. bo: bỏ số này đi. nguon, ts, het: đưa lại đúng dòng vừa bỏ */
    'POST nguoi/so': (q, s, u, b, sid) => { const a = S(b.acc), v = `${a}:0:${S(b.uid)}`; na1(a); if (!/^z\d+$/.test(a) || !/^\d{5,}$/.test(S(b.uid))) throw LOI(400, 'Không lưu số cho người này được'); chanKin(v, sid); if (b.bo === true) kho.soDt.bo(v, b.so); else kho.soDt.ghi(v, b.so, { nguon: b.nguon, ts: b.ts, het: b.het, nick: S(kho.get(`${a}.uid`)) }); bao('gchu', { v, so: 1 }); return { giu: kho.soDt.cua(v) }; },
    'POST ban': (q, s, u, b) => zl(na(b.acc, true).ketBan(b.uid, b.viec, b.loi)), 'GET ban/quanhe': (q, s, u) => zl(nk(g(u, 'id')).quanHe(g(u, 'id'))),
    'GET banbe': (q, s, u) => { const a = g(u, 'acc'); na(a); return { ds: kho.q('SELECT id,zid,name,last_ts FROM conv WHERE acc=? AND type=0 ORDER BY last_ts DESC, norm').all(a).map(c => ({ uid: c.zid, ten: c.name, anh: kho.anh(a, 'u', c.zid), conv: c.id })) }; },
  };
}
