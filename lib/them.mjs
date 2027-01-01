// Các lối gọi cho phần sổ tay, đọc ảnh, dịch, nhóm và bạn bè. Tách khỏi server.mjs cho dễ đọc.
import { vietLai } from './viet-lai.mjs';
import { hinhLk as hinhLk1 } from './hinh-lk.mjs';
import { GanDay } from './gan-day.mjs';
const LOI = (st, m) => Object.assign(new Error(m), { st });

/** zl: đổi lỗi Zalo thành lời báo cho người dùng. bat(): ném lỗi khi đang tắt gửi tin. */
export function loiThem({ kho, nick, so, mau, hang, soi, dich, zl, tung, bat, bao, nhan, phan, xoaApp, chanKin, ghiNg, anhTo, nh, nhomChung = () => [] }) {
  const gan = new GanDay({ kho }), nho = (b, v, p) => p.then(r => { if (b.nho === true && !r.me) gan.nho(S(b.acc), r.uid, v); return r; }); // nho: gõ tay trong bảng Tìm người thì nhớ lại cho lần sau
  /** Người lạ mời kết bạn, người được gợi ý: kèm tên các nhóm chung app đang thấy, để biết quen từ đâu. Không hỏi Zalo thêm. */
  const kemChung = (a, L) => L.map(u => { const c = nhomChung(a, u.uid); return c.length ? { ...u, chung: { n: c.length, ten: c.slice(0, 2).map(x => x.name) } } : u; });
  const nvMa = new Map(), S = x => String(x ?? ''), g = (u, k) => u.searchParams.get(k) || '', M = x => [].concat(x ?? []);
  const cua = id => { const c = kho.conv(S(id)); if (!c) throw LOI(404, 'Không có cuộc trò chuyện này'); return c; };
  /** Nick của một cuộc trò chuyện. ghi: việc này làm thay đổi trên Zalo nên cần đang bật gửi tin. */
  const nk = (id, ghi = false) => { const n = nick[cua(id).acc]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const na = (a, ghi = false) => { const n = nick[S(a)]; if (!n) throw LOI(400, 'Tài khoản này không làm được việc này trong app'); if (ghi) bat(); return n; };
  const na1 = a => { if (!kho.q('SELECT 1 FROM acc WHERE id=?').get(a)) throw LOI(404, 'Không có tài khoản này'); };
  const rs = b => M(b.r).slice(0, 100).map(Number).filter(Boolean);
  const nhTra = (o = {}) => ({ ...o, tk: nh.ds(), goiY: nh.goiY(), zalo: kho.get('gui', false) ? nh.nickCo() : [], chua: Object.keys(nick).filter(a => nick[a].guiNganHang && nick[a].tt?.st === 'ok' && !nick[a].coNganHang) }); // chua: nick Zalo đang nối mà app chưa đọc được danh sách bên Zalo
  /** Một việc cho một hay nhiều thành viên. Zalo nhận cả danh sách một lần, nơi khác thì làm lần lượt. */
  const nhieuTV = async (b, viec, ...o) => { const n = nk(b.id, true), L = [...new Set(M(b.uids ?? b.uid).map(S))].filter(Boolean).slice(0, 50); if (!L.length) throw LOI(400, 'Chưa chọn ai'); if (L.length < 2) return n[viec](S(b.id), L[0], ...o); if (S(b.id)[0] === 'z') return n[viec](S(b.id), L, ...o); for (const u of L) await n[viec](S(b.id), u, ...o); return { ok: true }; };
  /** Ảnh nhỏ trong khung xem trước link, trả thẳng trong câu trả lời vì trang không được tự tải ảnh ở nơi khác */
  const hinhLk = u => hinhLk1(mau.tep, u);
  /** Tin nhanh, kèm tên các nick Zalo ghi lên được */
  const mauRa = () => ({ ds: mau.ds(), zalo: kho.get('gui', false) ? Object.keys(nick).filter(a => nick[a].coMauZalo) : [] });
  const nTin = (r, ghi) => { const m = kho.q('SELECT conv FROM msg WHERE r=?').get(Number(r)); if (!m) throw LOI(404, 'Tin này không còn'); return nk(m.conv, ghi); };
  return {
    /* việc và nhắc hẹn */
    'GET nv': (q, s, u) => ({ ds: so.viec({ conv: g(u, 'conv') }), xong: g(u, 'conv') ? [] : so.viec({ xong: true }), hen: hang.dsHen().filter(h => !g(u, 'conv') || h.conv === g(u, 'conv')), dem: so.dem() }),
    'POST nv': (q, s, u, b) => { if (b.id) return so.sua(b.id, b); const ma = typeof b.ma === 'string' && b.ma.slice(0, 40), cu = ma && nvMa.get(ma); if (cu) return cu; const v = so.them(b); if (ma) { nvMa.set(ma, v); if (nvMa.size > 50) nvMa.delete(nvMa.keys().next().value); } return v; }, // ma: mã của lần thêm, bấm lại vì mất mạng thì trả việc đã thêm chứ không thêm nữa
    'POST nv/xong': (q, s, u, b) => so.xong(b.id, b.on !== false, !!b.reo), 'POST nv/hoan': (q, s, u, b) => so.hoan(b.id, b.at), 'POST nv/xoa': (q, s, u, b) => so.xoa(b.id), 'POST nv/lai': (q, s, u, b) => so.lai(b.v),
    'POST nhan': (q, s, u, b) => nhan.bat(S(b.k), b.on === true),
    'POST hen/doi': (q, s, u, b) => hang.doiHen(b.id, b.at),
    /* tin nhanh, nhãn, đánh dấu, nháp, lưu trữ */
    'GET mau': () => mauRa(), 'POST mau/dung': (q, s, u, b) => mau.dung(b.id, b.i),
    /** zalo: các nick Zalo cũng nhận tin nhanh này. Lưu trong app xong rồi mới đưa đi, Zalo từ chối thì vẫn còn bản trong app. */
    'POST mau': async (q, s, u, b) => { const Z = M(b.zalo).map(S).filter(a => nick[a]?.coMauZalo); if (Z.length) bat(); const id = mau.luu(b), loi = Z.length ? await mau.dua(id, Z.map(a => nick[a])) : ''; return { id, ...mauRa(), ...(loi ? { loi: `Đã lưu trong app, nhưng Zalo chưa nhận: ${loi}` } : {}) }; },
    'POST mau/xoa': async (q, s, u, b) => { const { x, tat } = mau.dong(b.id), loi = []; if (b.zalo === true) { bat(); for (const [a, ma] of Object.entries(x.z || {})) if (!nick[a]?.coMauZalo) { const o = kho.accs().find(o => o.id === a); if (o?.src) loi.push(`${o.name} đang mất kết nối`); } else await zl(nick[a].xoaMauZalo(ma, tat)).catch(e => loi.push(e.message)); } mau.xoa(b.id); return { ...mauRa(), ...(loi.length ? { loi: `Đã xoá trong app, trên Zalo thì chưa: ${loi[0]}` } : {}) }; },
    'POST mau/zalo': async (q, s, u, b) => ({ ...await zl(mau.nhap(na(b.acc), M(b.lay).map(S))), ...mauRa() }),
    /** Nói thay gõ: nghe đoạn vừa ghi rồi trả chữ, xong là bỏ đoạn ghi */
    'POST soangiong': async (q, s, u, b) => { const t = hang.tep(S(b.tep)); if (!t) throw LOI(400, 'Đoạn ghi âm không còn, ghi lại giúp.'); try { if (!soi.may?.coTieng) throw LOI(400, 'Máy chủ chưa có bộ nghe tiếng nói.'); return { chu: String(await soi.may.nghe(t.path, soi.tam, true) || '').trim() }; } finally { hang.xoa(t.id); } },
    /** Khung xem trước của một địa chỉ web đang soạn gửi qua Zalo */
    'GET linkxem': async (q, s, u) => { const n = nk(g(u, 'id')), url = g(u, 'u'); if (!/^https?:\/\/\S+$/i.test(url) || url.length > 2000) throw LOI(400, 'Địa chỉ không đúng'); const x = n.doLink ? await n.doLink(url).catch(() => null) : null; return { xem: x && { ...x, hinh: await hinhLk(x.hinh) } }; },
    /** Biểu cảm và nhãn dán vừa dùng, chung cho mọi máy */
    'GET ganday': () => ({ hinh: kho.get('hinh.gan') || [], dan: kho.get('dan.gan') || [] }), 'POST ganday': (q, s, u, b) => { const L = M(b.hinh).map(S).filter(h => h && h.length <= 16 && !/[<>&"'\s]/.test(h)).slice(0, 24); kho.set('hinh.gan', L); return { ok: true }; },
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
    'GET poll': (q, s, u) => zl(nk(g(u, 'id')).xemPoll(g(u, 'p'))), 'POST poll': (q, s, u, b) => zl(nk(b.id, true).taoPoll(S(b.id), b)), 'POST poll/bo': (q, s, u, b) => zl(nk(b.id, true).boPoll(b.p, M(b.lua))), 'POST poll/them': (q, s, u, b) => zl(nk(b.id, true).themLua(b.p, b.chu, b.chon === true)), 'POST poll/dong': (q, s, u, b) => zl(nk(b.id, true).dongPoll(b.p)),
    'POST ghichu': (q, s, u, b) => zl(nk(b.id, true).taoGhiChu(S(b.id), b.chu, b.ghim)),
    'GET henzalo': async (q, s, u) => ({ ds: await zl(nk(g(u, 'id')).dsHen(g(u, 'id'))) }), 'POST henzalo': (q, s, u, b) => zl(nk(b.id, true).taoHen(S(b.id), b)), 'POST henzalo/xoa': (q, s, u, b) => zl(nk(b.id, true).xoaHen(S(b.id), b.h)),
    'GET henzalo/ai': (q, s, u) => { const n = nk(g(u, 'id')); if (!n.traHen) throw LOI(400, 'Tài khoản này không có phần này'); return zl(n.traHen(g(u, 'id'), g(u, 'h'))); },
    /* nhóm */
    'POST nhom': (q, s, u, b) => zl((async () => { const t = b.tep ? hang.tep(b.tep) : null; if (b.tep && !t?.anh) throw LOI(400, 'Ảnh nhóm không còn trên máy chủ, chọn lại giúp.'); const r = await na(b.acc, true).taoNhom(b.ten, M(b.uids), t?.path); if (t) hang.xoa(t.id); return r; })()), 'POST nhom/them': (q, s, u, b) => zl(nk(b.id, true).themTV(S(b.id), M(b.uids).slice(0, 50))), 'POST nhom/xoa': (q, s, u, b) => zl(nhieuTV(b, 'xoaTV')),
    'POST nhom/pho': (q, s, u, b) => zl(nhieuTV(b, 'phoNhom', !!b.on)), 'POST nhom/truong': (q, s, u, b) => zl(nk(b.id, true).truongNhom(S(b.id), b.uid)),
    'POST nhom/ten': async (q, s, u, b) => { const t = S(b.ten).replace(/\s+/g, ' ').trim().slice(0, 100); if (!t) throw LOI(400, 'Tên trống'); await zl(nk(b.id, true).tenNhom(S(b.id), t)); bao('nap'); return { ok: true }; },
    'POST nhom/anh': async (q, s, u, b) => { const n = nk(b.id, true), t = hang.tep(b.tep); if (!t?.anh) throw LOI(400, 'Chọn một tấm ảnh'); await zl(n.anhNhom(S(b.id), t.path)); hang.xoa(t.id); return { ok: true }; },
    'GET nhom/link': (q, s, u) => zl(nk(g(u, 'id')).linkNhom(g(u, 'id'))), 'POST nhom/link': (q, s, u, b) => zl(nk(b.id, true).linkNhom(S(b.id), b.on === 'doi' ? 'doi' : !!b.on)),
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
    /** Hỏi lại Zalo một nhóm: còn khoá gửi tin của thành viên không */
    'POST nhom/hoi': async (q, s, u, b, sid) => { const id = S(b.id), n = nk(id); chanKin(id, sid); if (!n.napMot || id.split(':')[1] !== '1') throw LOI(400, 'Chỉ hỏi được nhóm Zalo'); await zl(n.napMot([id.split(':')[2]])); return { khoa: !!kho.khoaNhom(id) }; },
    'POST ghimtin': (q, s, u, b) => zl(nTin(b.r, true).ghimTin(Number(b.r))), 'POST ghimtin/bo': (q, s, u, b) => zl(nk(b.id, true).boGhim(S(b.id), S(b.m))), 'POST ghimtin/thay': (q, s, u, b) => { const n = nk(b.id, true); if (!n.thayGhim) throw LOI(400, 'Tài khoản này không có việc này'); return zl(n.thayGhim(S(b.id), S(b.m), Number(b.r))); },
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
    'GET danhba': (q, s, u) => { const n = na(g(u, 'acc')); if (!n.danhBa) throw LOI(400, 'Tài khoản này không có danh bạ trong app'); const d = n.danhBa(), T = so.theNhieu(g(u, 'acc')); for (const x of [...(d.ban || []), ...(d.nhom || [])]) if (T.has(x.conv)) x.the = T.get(x.conv); return d; }, 'GET ban/chan': (q, s, u) => zl(na(g(u, 'acc')).dsChan()), 'GET ban/goiy': async (q, s, u) => { const a = g(u, 'acc'), r = await zl(na(a).goiY()); return { ...r, ds: kemChung(a, r.ds) }; }, 'GET ban/nhom': (q, s, u) => { const n = na(g(u, 'acc')); return n.nhomBan ? n.nhomBan() : {}; }, 'POST ban/goiy/bo': (q, s, u, b) => zl(na(b.acc, true).boGoiY(b.uid, b.src, b.type)), 'POST ban/ten': (q, s, u, b) => nho(b, `@${S(b.ten).trim().replace(/^@/, '')}`, zl(na(b.acc).timTen(b.ten))),
    'GET ban/loimoi': async (q, s, u) => { const a = g(u, 'acc'), r = await zl(na(a).loiMoi()); return { ...r, nhan: kemChung(a, r.nhan), gui: kemChung(a, r.gui) }; }, 'POST ban/tim': (q, s, u, b) => nho(b, b.sdt, zl(na(b.acc).timSdt(b.sdt))), 'GET ban/timgan': (q, s, u) => { na1(g(u, 'acc')); return { ds: gan.ds(g(u, 'acc')) }; }, 'POST ban/timgan/xoa': (q, s, u, b) => { na1(S(b.acc)); gan.quen(S(b.acc), S(b.uid)); return { ds: gan.ds(S(b.acc)) }; }, 'POST ban/nguoi': (q, s, u, b) => zl(na(b.acc).nguoi(S(b.uid))), 'POST ban/mo': (q, s, u, b) => zl((async () => na(b.acc).moRieng(S(b.uid)))()),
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
    /** Người để chọn trong các bảng. so: mọi số điện thoại app biết của họ, hien: số đầu là số Zalo đang cho xem, the: nhãn của cuộc */
    'GET banbe': (q, s, u) => { const a = g(u, 'acc'), n = na(a), T = so.theNhieu(a), sdt = n.sdtBan, giu = kho.soDt?.theoNick(n.maNick); return { ds: kho.q('SELECT id,zid,name,last_ts,kin FROM conv WHERE acc=? AND type=0 ORDER BY last_ts DESC, norm').all(a).map(c => { const z = sdt?.get?.(c.zid), l = [...new Set([z, ...((!c.kin && giu?.get(c.zid)) || [])].filter(Boolean))]; return { uid: c.zid, ten: c.name, anh: kho.anh(a, 'u', c.zid), conv: c.id, so: l.length ? l : undefined, hien: z ? 1 : undefined, the: T.get(c.id) }; }) }; },
  };
}
