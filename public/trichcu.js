/* Tách phần thư cũ được chép lại ở cuối thư trả lời, để chỉ hiện phần mới viết. Không chắc thì để nguyên cả thư. */
const DAU = [
  /^[ \t]*(?:Vào|Lúc|Ngày|On|Le|Am)\b[^\n]{4,240}(?:\n[^\n]{0,160})?(?:đã viết|viết|wrote|schrieb|a écrit)\s*:[ \t]*$/im,
  /^[ \t]*-{2,}\s*(?:Original Message|Original Appointment|Thư gốc|Tin nhắn gốc|Tin gốc)\s*-{2,}[ \t]*$/im,
  /^[ \t]*(?:_{10,}[ \t]*\n+[ \t]*)?\*?(?:From|Từ|Người gửi)\s*:\*?[^\n]+\n+(?:[^\n]*\n+)?[ \t]*\*?(?:Sent|Date|Đã gửi|Ngày|Ngày gửi|To|Tới|Đến)\s*:/im,
];
/** Trả [phần mới, phần cũ]. Thư chuyển tiếp thì phần chép lại chính là nội dung nên không tách. */
export const tachCu = (chu, sub = '') => {
  chu = String(chu || ''); if (/^\s*(?:re:\s*)?(?:fwd?|chuyển tiếp)\s*:/i.test(sub) || /^[ \t]*-{4,}\s*(?:Forwarded message|Thư được chuyển tiếp|Thư đã chuyển tiếp)/im.test(chu)) return [chu, ''];
  const V = DAU.map(d => d.exec(chu)?.index).filter(i => i !== undefined), g = /(?:^|\n)[ \t]*>[^\n]*(?:\n[ \t]*(?:>[^\n]*)?)*\s*$/.exec(chu); if (g) V.push(g.index); if (!V.length) return [chu, ''];
  const i = Math.min(...V), moi = chu.slice(0, i).trimEnd(); return moi.trim() ? [moi, chu.slice(i).trim()] : [chu, ''];
};
