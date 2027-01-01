// Những việc Zalo Web làm được mà thư viện zca-js chưa có: danh sách chặn, ghim tin, cài đặt nhóm, xoá bảng tin.
// Đường gọi và tên tham số lấy từ mã Zalo Web ngày 22/12/2026. Tệp này dùng chung cho app và cho cổng trong bot, nên không gọi tới phần nào khác của app.
import { guiTepLon, mucTep, thoiTep } from './rieng-tep.mjs';
import { batDauAnh, guiAnh, hoiGoi, mucAnh } from './rieng-anh.mjs';

const J = JSON.stringify;
/** tên việc: [cách gọi, máy chủ, đường, dựng tham số từ mã máy và yêu cầu]. Cách gọi URL: gửi POST mà tham số nằm trên địa chỉ. */
export const VIEC_RIENG = {
  mmKinNhan: ['POST', 'chat_e2e', '/api/e2ee/pc/t/message/delivered', (m, p) => ({ msgInfos: J({ seen: 0, data: p.ds }) })],
  mmChan: ['GET', 'friend', '/api/friend/blocklistv2', (m, p) => ({ page: p.trang || 1, count: 50, avatar: 75 })],
  mmBoGoiY: ['POST', 'friend', '/api/friend/recommendsv2/remove', (m, p) => ({ uid: p.uid, src: p.src, type: p.type })],
  mmDsGhim: ['GET', 'group_board', '/api/board/pin/list', (m, p) => ({ groupId: p.id, boardVersion: 0, imei: m })],
  mmGhimMoi: ['POST', 'group_board', '/api/board/topic/createv2', (m, p) => ({ grid: p.id, type: 2, color: -16777216, emoji: '', startTime: -1, duration: -1, params: J(p.tin), repeat: 0, src: -1, imei: m, pinAct: 1 })],
  mmGhimLai: ['GET', 'group_board', '/api/board/pinv2', (m, p) => ({ grid: p.id, topicId: p.muc, type: p.loai })],
  mmBoGhim: ['GET', 'group_board', '/api/board/multi_unpin', (m, p) => ({ grid: p.id, topics: [{ topicId: p.muc, topicType: p.loai }], boardVersion: p.ver })],
  mmXoaMuc: ['POST', 'group_board', '/api/board/topic/remove', (m, p) => ({ grid: p.id, topicId: p.muc, imei: m })],
  mmCaiNhom: ['GET', 'group', '/api/group/setting/update', (m, p) => ({ ...p.dat, blocked_members: [], grid: p.id, imei: m })],
  mmGhimRieng: ['GET', 'friend_board', '/api/friendboard/create', (m, p) => ({ conversationId: p.id, topic: { color: -16777216, duration: -1, emoji: '', params: J(p.tin), repeat: 0, startTime: -1, type: 2, src: -1, pinAct: 1 }, version: 0, lang: 'vi' })],
  mmBoGhimRieng: ['GET', 'friend_board', '/api/friendboard/multi_unpin', (m, p) => ({ conversationId: p.id, topics: [{ topicId: p.muc, topicType: p.loai }], version: p.ver, lang: 'vi' })],
  mmGoiDan: ['GET', 'sticker', '/api/message/sticker/suggest/stickers', (m, p) => ({ keyword: p.q, gif: 1, guggy: 0, imei: m })],
  mmDanToi: ['GET', 'sticker', '/api/message/sticker/personalized/list', m => ({ imei: m })],
  mmTimGif: ['GET', 'sticker', '/api/message/giphy/search', (m, p) => ({ keyword: p.q, offset: p.tu || 0, limit: p.n || 20 })],
  mmDsGif: ['GET', 'sticker', '/api/message/giphy/trending', (m, p) => ({ offset: p.tu || 0, limit: p.n || 20, imei: m })],
  // Danh sách tài khoản ngân hàng đã lưu của nick và các ngân hàng Zalo nhận. Tham số theo zca-js 2.4 (getListBankAccount, createBankAccount…), viết ở đây để bot chạy bản thư viện nào cũng có.
  mmNhDs: ['GET', 'zimsg', '/api/transfer/list', (m, p) => ({ page: p.trang || 0, limit: p.n || 20 })],
  mmNhTen: ['GET', 'zimsg', '/api/transfer/conf', () => ({})],
  mmNhThem: ['POST', 'zimsg', '/api/transfer/create', (m, p) => ({ bin: p.bin, bank_number: p.so, holder_name: p.ten, language: 'vi' })],
  mmNhSua: ['POST', 'zimsg', '/api/transfer/update', (m, p) => ({ account_id: p.ma, bin: p.bin, bank_number: p.so, holder_name: p.ten, language: 'vi' })],
  mmNhXoa: ['POST', 'zimsg', '/api/transfer/delete', (m, p) => ({ account_id: p.ma, is_default: !!p.md, language: 'vi' })],
  mmGuiGif: ['URL', 'file', p => `/api/${p.nhom ? 'group' : 'message'}/gif`, (m, p) => ({ thumb: p.nho, width: p.w, height: p.h, msg: '', type: 0, href: p.url, contentId: p.gif, src: -1, clientId: String(Date.now()), ttl: Number(p.ttl) || 0, ...(p.nhom ? { grid: p.id, visibility: 0 } : { toid: p.id }) })],
};
/** Gắn các việc trên vào một đường nối của zca-js. Thư viện lo mã hoá, cookie và đọc lỗi. */
export function themRieng(api) {
  if (typeof api?.custom !== 'function') return api;
  if (typeof api.mmToi !== 'function') api.custom('mmToi', async ({ ctx }) => String(ctx.loginInfo?.send2me_id || '')); // số của ô Cloud của tôi
  if (typeof api.mmMucTep !== 'function') api.custom('mmMucTep', async ({ ctx }) => mucTep(ctx));
  if (typeof api.mmTepLon !== 'function') api.custom('mmTepLon', ({ ctx, utils, props }) => guiTepLon(api, ctx, utils, props));
  if (typeof api.mmThoiTep !== 'function') api.custom('mmThoiTep', async ({ props }) => thoiTep(props?.ma));
  if (typeof api.mmGuiAnh !== 'function') { batDauAnh(api); api.custom('mmMucAnh', async ({ ctx, utils }) => { await hoiGoi(api, ctx, utils); return mucAnh(api, ctx); }); api.custom('mmGuiAnh', ({ ctx, utils, props }) => guiAnh(api, ctx, utils, props)); }
  for (const [ten, [kieu, may, duong, dung]] of Object.entries(VIEC_RIENG)) if (typeof api[ten] !== 'function') api.custom(ten, async ({ ctx, utils, props }) => {
    const goc = api.zpwServiceMap?.[may]?.[0]; if (!goc) throw new Error('Zalo không cho nick này dùng chức năng này'); const params = utils.encodeAES(J(dung(ctx.imei, props || {}))); if (!params) throw new Error('Không mã hoá được yêu cầu');
    const url = goc + (typeof duong === 'function' ? duong(props || {}) : duong);
    return utils.resolve(kieu !== 'POST' ? await utils.request(utils.makeURL(url, { params }), { method: kieu === 'GET' ? 'GET' : 'POST' }) : await utils.request(utils.makeURL(url), { method: 'POST', body: new URLSearchParams({ params }) }));
  });
  return api;
}
