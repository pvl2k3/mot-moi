// Dòng thông báo ai vào nhóm, ai rời nhóm, đổi tên nhóm… Zalo không gửi những dòng này thành tin, chỉ báo một sự kiện để máy nào cũng tự viết câu.
const GOI = 3, hoa = s => s.charAt(0).toLocaleUpperCase('vi') + s.slice(1);
/** Tên nhiều người trong một câu: "An, Bình, Chi và 2 người khác" */
const ke = L => (L.length <= GOI + 1 ? L.join(', ') : `${L.slice(0, GOI).join(', ')} và ${L.length - GOI} người khác`);
/**
 * Câu thông báo cho một sự kiện, '' là sự kiện không cần dòng nào.
 * d: phần Zalo gửi { sourceId: người làm, creatorId: trưởng nhóm, updateMembers: [{ id, dName }], groupName, groupType }
 * ten(uid, tên Zalo): tên hiện trong app, chính mình là "Bạn". cu: tên nhóm app đang có.
 */
export function cauNhom(loai, d, { ten, toi = '', cu = '' }) {
  const L = (Array.isArray(d.updateMembers) ? d.updateMembers : []).filter(m => m?.id), ai = String(d.sourceId || ''), nhom = Number(d.groupType) === 2 ? 'cộng đồng' : 'nhóm', goi = (u, n) => (u === toi ? 'bạn' : ten(u, n) || 'Người chưa rõ tên');
  // Mình có trong danh sách thì đứng đầu câu, như Zalo
  const ds = [...L].sort((a, b) => (String(b.id) === toi) - (String(a.id) === toi)), ho = ke(ds.map(m => goi(String(m.id), String(m.dName || '')))), nguoi = ai && ai !== '0' ? goi(ai, String(L.find(m => String(m.id) === ai)?.dName || '')) : '', tu = ds.length === 1 && String(ds[0].id) === ai, bang = nguoi && !tu;
  switch (loai) {
    case 'join': if (!ho || (tu && ai === String(d.creatorId || ''))) return ''; return hoa(bang ? `${ho} được ${nguoi} thêm vào ${nhom}` : `${ho} đã tham gia ${nhom}`); // trưởng nhóm "vào" nhóm mình vừa lập: Zalo cũng không ghi
    case 'leave': return ho && hoa(`${ho} đã rời ${nhom}`);
    case 'remove_member': return ho && hoa(bang ? `${ho} bị ${nguoi} mời ra khỏi ${nhom}` : `${ho} bị mời ra khỏi ${nhom}`);
    case 'block_member': return ho && hoa(bang ? `${ho} bị ${nguoi} chặn khỏi ${nhom}` : `${ho} bị chặn khỏi ${nhom}`);
    case 'add_admin': return ho && hoa(`${ho} trở thành phó ${nhom}`);
    case 'remove_admin': return ho && hoa(`${ho} không còn là phó ${nhom}`);
    case 'update': { const moi = String(d.groupName || '').trim(); return moi && moi !== cu ? hoa(`${nguoi || 'có người'} đã đổi tên ${nhom} thành ${moi}`) : ''; }
    case 'update_avatar': return nguoi ? hoa(`${nguoi} đã đổi ảnh đại diện ${nhom}`) : '';
    default: return '';
  }
}
const NH = '(?:nhóm|cộng đồng)', VIEC = Object.entries({ duoi: '(?:mời|đưa|xoá|xóa) .{0,40}khỏi|mời ra khỏi', chan: 'chặn .{0,40}khỏi|chặn khỏi', roi: `rời (?:khỏi )?${NH}`, bopho: `không còn là (?:phó|trưởng) ${NH}`, pho: `(?:phó|trưởng) ${NH}`, ten: `tên ${NH}`, anh: `ảnh đại diện (?:của )?${NH}`, vao: `tham gia (?:bằng link |vào |qua link )?${NH}|vào ${NH}` }).map(([k, r]) => [k, new RegExp(r, 'i')]);
/** Câu này báo việc gì về người ra vào nhóm: 'vao', 'roi', 'duoi'… '' là câu nói chuyện khác */
const viecNhom = t => (/ghim|bình chọn|nhắc hẹn|gửi tin nhắn|\blink tham gia\b/i.test(t || '') ? '' : VIEC.find(([, r]) => r.test(t || ''))?.[0] || '');
export const laRaVao = t => !!viecNhom(t);
/** Những người mà câu nói tới, lấy từ phần đứng trước "được", "bị", "đã"… */
const nguoiNhom = t => String(t).normalize('NFC').toLocaleLowerCase('vi').split(/ (?:được|bị|đã|vừa|trở thành|không còn|tham gia|rời|đổi) /)[0].split(/, | và /).map(s => s.trim()).filter(s => s && s !== 'người chưa rõ tên' && !/^\d+ người khác$/.test(s));
const tuViet = id => /^[^:]+:sk/.test(id);
/**
 * Việc trong câu này app đã có dòng báo chưa. Hai bên phải một là dòng app tự viết, một là câu của Zalo, cùng một việc và cùng người, lệch không quá 5 giây.
 * Hai câu của Zalo thì luôn là hai việc khác nhau, kể cả khi tới cùng lúc. Không chắc là trùng thì giữ cả hai: thừa một dòng còn hơn mất một dòng.
 */
export function coRaVao(kho, conv, ts, id, { kind, text }) {
  const v = kind === 'other' && viecNhom(text), ai = v ? nguoiNhom(text) : []; if (!ai.length) return false;
  return kho.q("SELECT id,text FROM msg WHERE conv=? AND ts BETWEEN ? AND ? AND kind='other' AND del=0").all(conv, ts - 5000, ts + 5000).some(m => tuViet(m.id) !== tuViet(id) && viecNhom(m.text) === v && nguoiNhom(m.text).some(n => ai.includes(n)));
}
