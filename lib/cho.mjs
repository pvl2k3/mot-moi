// Ai thật sự đang chờ trả lời. Luật xét trước và không tốn lượt trợ lý, chỗ nào luật chưa chắc mới gom lại hỏi Claude bản nhỏ một lần.
import { flat, gio, laBao } from './norm.mjs';

/** Loại: 1 cần trả lời, 2 không cần trả lời nhưng nên xem, 3 không cần để ý. Nguồn: luat (chắc), doan (luật đoán, đợi trợ lý xét lại), ai, tay (người dùng tự chỉnh) */
export const CAN = 1, XEM = 2, THOI = 3;
const PHUT = 6e4, NGU = ms => new Promise(r => { setTimeout(r, ms).unref?.(); });
const tap = s => new Set(s.split(' '));

/* ---------- luật ---------- */
const DA = tap('da vang ok oke okie okay okela oki okey uh uhm um u uk uki uh roi duoc dc dk nhan cam on thanks thank you tks ty yes yep ngon tot good hihi haha hehe hihihi kk kkk dung chuan chinh xac hieu biet xong clear noted done tuyet hay de luon thoi'), TL = tap('co khong ko k kh hong hong hk het hang chua san'), /* Tiếng Trung trên WeChat, viết liền không có khoảng trắng */ DA_TRUNG = /^(好的?|好滴|好吧|行|可以|收到|谢谢你?您?|谢了|多谢|感谢|嗯+|哦+|哈+|是的?|对的?|没问题|知道了?|明白了?|了解|辛苦了?|不客气|早上好|早安|晚安|再见|拜拜|ok|了|啊|呀|哈|哒)+$/i,
  DEM = tap('a anh chi em e c co chu bac sep ong ba ban minh m t b nha nhe nhen nhen nghen ah ak a oi hen voi rat nhieu cua cho lam qua thi la ben hien hien tai gio may ca va mr ms ad shop vay ne day do nua di');
/** Hỏi thẳng: có dấu hỏi, hoặc câu kết thúc bằng tiếng để hỏi. Nhờ vả: có chữ nhờ, giúp, gửi cho, xác nhận... */
const HOI = /[?？]|[吗呢嘛][\s。！~]*$|什么|怎么|多少|几点|几个|哪里|哪个|何时|是不是|有没有|能不能|可不可以|\b(sao roi|the nao|nhu nao|ra sao|bao nhieu|bao gio|khi nao|luc nao|may gio|o dau|cho nao|cai nao|la gi|gi vay|lam gi|phai khong|dung khong|duoc khong|dc ko|dc khong|co khong|chua vay)\b|\b(khong|ko|hong|hok|chua|ha|hả|nhi|ta|sao|gi|dau|may|nao)( (a|anh|chi|em|e|c|ban|sep|vay|da|ban oi|a oi|em oi|e oi|anh oi|chi oi|nhi))*[\s.!~)]*$/m;
const NHO = /请(问|你|您|帮|发|确认|看|回)|帮(我|忙|个忙)|麻烦|发给我|发我|给我(看|发)|尽快|急用|\b(giup|gium|dum|nho (a|anh|chi|em|c|e|sep|ban)|xem (lai|giup|ho|dum)|check|kiem tra|xac nhan|confirm|xin (duyet|y kien|anh|sep|xac nhan)|duyet (giup|cho|dum)|ky (giup|cho|dum)|phan hoi|tra loi|goi (lai|cho|em|e|chi|c|anh|a|minh)\b|chuyen khoan|thanh toan (giup|cho|som)|bao (lai )?(em|e|chi|c|minh|ben em)|cho (em|e|chi|c|minh|ben em) (xin|biet|hoi|them|gap|muon)|gui (lai |giup |gium |dum )?(cho )?(em|e|chi|c|minh|ben em)|tranh thu|alo|gap (nha|nhe|a|anh))\b/;
/** Đang đợi mình. Phải xét chữ có dấu, vì bỏ dấu thì "chờ" lẫn với "cho". "Đợi em xíu" là họ xin mình đợi nên không tính. */
const GOI = /^(\S+ ){0,2}oi[\s.!~]*$/, DOI = /(?<!\p{L})(chờ|đợi)(?!\p{L}|\s+(em|e|mình|chị|xíu|chút|tí|tý|xí|bên em|hàng|nó|họ|khách)(?!\p{L}))/iu;
const TUDONG = /^\s*\[?(tin nhan tu dong|tra loi tu dong|auto ?reply)\]?|ban vua ket ban voi|da tro thanh ban be|is now your friend|hien toi dang nghi ngoi|se tra loi lai sau|se phan hoi (lai )?(ban |anh chi |quy khach )?(som|trong thoi gian)|logging-?in zalo/, SINHNHAT = /birthday|sinh nhat/;
const GUITUDONG = /no-?_?reply|do-?not-?reply|notif|newsletter|marketing|mailer|mailing|news@|promo|alerts?@|account-?(update|info)|security@|billing@|offers?@|support@|info@|hello@|team@|@(.*\.)?(facebookmail|accounts\.google|google|shopee|lazada|tiki|samsung|vietcombank|linkedin|zalo)\b/i, THUTUDONG = /unsubscribe|huy (dang ky|nhan)|do not reply|khong (tra loi|phan hoi) (lai )?(thu|email|mail)( nay)?|(thu|email|mail) (nay )?(duoc )?(gui )?tu dong/;
const HOI_TRUNG = /[吗呢嘛][\s。！~]*$|什么|怎么|多少|几点|几个|哪里|哪个|何时|是不是|有没有|能不能|可不可以|请|麻烦|帮我/;
const tiengDa = (t, ten) => { const w = flat(t).replace(/https?:\S+/g, ' x0x ').replace(/[^\p{L}\p{N}\s]+/gu, ' ').split(/\s+/).filter(x => x && !ten.has(x)); return { w, da: w.some(x => DA.has(x) || DA_TRUNG.test(x)), tl: w.some(x => TL.has(x)), het: w.every(x => DA.has(x) || DEM.has(x) || DA_TRUNG.test(x)), hetTl: w.every(x => DA.has(x) || DEM.has(x) || TL.has(x) || DA_TRUNG.test(x)) }; };
const NHAN = { photo: 'ảnh', file: 'tệp', video: 'video', voice: 'tin thoại', card: 'danh thiếp', loc: 'vị trí', link: 'link', poll: 'bình chọn', mail: 'thư' }, gon = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trim()}…` : s; };
const y1 = (m, ten) => (m.kind === 'file' ? `Gửi tệp ${gon(m.x.name || m.text, 70)}` : NHAN[m.kind] && !m.text ? `Gửi ${NHAN[m.kind]}` : gon(ten ? m.text.replaceAll(`@${ten}`, ' ') : m.text, 110));

/**
 * Xét một cuộc bằng luật. L: tin của họ từ sau lượt cuối của mình, cũ trước. T: vài tin cuối của chính mình trước đó. tenMinh: tên mình trên tài khoản này.
 * Trả { loai, y, r, chac }: y là một câu ngắn họ cần gì, r là tin quyết định, chac là khỏi hỏi trợ lý.
 */
export function xetLuat({ type, L, T = [], tenMinh = '', thu = null }) {
  const ra = (loai, y, m, chac) => ({ loai, y, r: m?.r || L.at(-1)?.r || 0, chac: !!chac }); L = L.filter(m => !m.del && m.kind !== 'undo');
  if (type === 2) {
    const m = L.at(-1); if (!m) return ra(THOI, '', null, true); const f = flat(m.text.slice(-3000)); if (GUITUDONG.test(thu?.tu || '') || THUTUDONG.test(f)) return ra(THOI, 'Thư tự động', m, true);
    const y = gon(String(thu?.sub || '').replace(/^\s*((re|fw|fwd|tr)\s*:\s*)+/i, ''), 110); return thu?.cc ? ra(XEM, y, m) : ra(HOI.test(flat(m.text.slice(0, 1500))) || NHO.test(flat(m.text.slice(0, 1500))) ? CAN : XEM, y, m);
  }
  // Đã nghe máy thì những gì nhắn trước cuộc gọi coi như đã nói chuyện xong
  const goi = m => m.kind === 'call', nho = m => goi(m) && /nhỡ|không ai nghe|từ chối/i.test(m.text), i = L.findLastIndex(m => goi(m) && !nho(m)), nghe = i >= 0 && L[i]; if (nghe) L = L.slice(i + 1);
  const N = L.filter(nho); if (N.length && goi(L.at(-1))) return ra(CAN, N.length > 1 ? `Gọi nhỡ ${N.length} lần` : 'Gọi nhỡ', N.at(-1), true);
  const bo = m => goi(m) || ['sticker', 'note', 'undo'].includes(m.kind) || (m.kind === 'other' && !!m.x?.ht) || laBao(m) || (!m.text.trim() && (m.kind === 'text' || (m.kind === 'other' && !m.x?.zi && !m.x?.url && (m.x?.type || 'webchat') === 'webchat'))) /* tin Zalo không kèm nội dung nào */ || TUDONG.test(flat(m.text)), R = L.filter(m => !bo(m));
  if (!R.length) return ra(THOI, nghe && !L.length ? nghe.text.replace(/^Cuộc gọi (video )?đến/, 'Đã nghe máy') : L.some(m => m.kind === 'note' && SINHNHAT.test(flat(m.text))) ? 'Báo sinh nhật' : L.some(m => m.kind === 'sticker') && L.every(m => m.kind === 'sticker') ? 'Chỉ gửi nhãn dán' : 'Tin tự động', nghe && !L.length ? nghe : L.at(-1), true);
  const cuoi = R.at(-1), chu = R.filter(m => m.kind === 'text'), ten = new Set(flat(tenMinh).split(/\s+/)), D = chu.map(m => ({ ...tiengDa(m.text, ten), hoi: /[?？]/.test(m.text) || HOI_TRUNG.test(m.text) || GOI.test(flat(m.text)) }));
  if (chu.length === R.length && D.every(d => !d.hoi && d.w.length <= 9)) {
    if (D.every(d => !d.w.length || (d.het && (d.da || d.w.length <= 2)))) return ra(THOI, 'Chỉ xác nhận', cuoi, true);
    if (T.length && T.at(-1).kind !== 'call' && HOI.test(flat(T.at(-1).text)) && D.every(d => !d.w.length || (d.hetTl && !/\bchua\b.*\bchua\b/.test(d.w.join(' '))))) return ra(THOI, 'Trả lời câu mình hỏi', cuoi, true);
  }
  // Câu hỏi hay kết thúc bằng tên mình ("có ra không Nam"), bỏ tên ở cuối rồi mới xét
  const duoi = [...ten].filter(Boolean).map(t => t.replace(/[^\p{L}\p{N}]/gu, '\\$&')), DUOI = duoi.length ? new RegExp(`(\\s(${duoi.join('|')}))+(?=[\\s.!~)]*$)`, 'gm') : null, boTen = s => (DUOI ? s.replace(DUOI, '') : s);
  const hoi = R.findLast(m => m.kind === 'text' || m.text ? HOI.test(boTen(flat(m.text))) || NHO.test(flat(m.text)) || GOI.test(flat(m.text)) || DOI.test(m.text.normalize('NFC')) : false); if (hoi) return ra(CAN, y1(hoi, tenMinh), hoi);
  const tep = R.findLast(m => ['file', 'photo', 'video', 'card', 'loc', 'link'].includes(m.kind)); if (tep) return ra(XEM, y1(tep, tenMinh), tep);
  if (cuoi.kind === 'voice') return ra(CAN, 'Gửi tin thoại', cuoi);
  return ra(type === 1 || cuoi.text.length > 30 || /\d/.test(cuoi.text) ? XEM : THOI, y1(cuoi, tenMinh), cuoi);
}

/* ---------- hỏi trợ lý ---------- */
const json = s => { const m = /\{[\s\S]*\}/.exec(s); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } };
export class ChoTraLoi {
  /** yen: đợi cuộc trò chuyện im bao lâu mới xét, vì người ta hay nhắn liền mấy tin */
  constructor({ kho, claude, model = () => 'claude-haiku-5-5', luat = '', goi = () => 'anh', log = console.log, bao = () => {}, yen = PHUT, nay = Date.now, nghiLuot = 3000 }) { Object.assign(this, { kho, claude, model, luat, goi, log, bao, yen, nay, nghiLuot }); this.lan = 0; }
  /** Một cuộc viết gọn: mấy tin cuối của hai bên, tin của họ sau lượt cuối của mình thì đánh dấu > */
  than(c, i) {
    const { L, T, thu } = this.kho.choTin(c), d = (m, k) => `${k}${m.self ? 'CHỦ' : c.type === 1 ? m.who || 'HỌ' : 'HỌ'}: ${gon(m.kind === 'text' ? m.text : [`[${NHAN[m.kind] || (m.kind === 'call' ? m.text : m.kind)}${m.x.name ? ` ${m.x.name}` : ''}]`, m.kind === 'call' ? '' : m.text].filter(Boolean).join(' '), c.type === 2 ? 420 : 170)}`;
    return `#${i} ${c.type === 1 ? `Nhóm ${gon(c.name, 50)}` : c.type === 2 ? `Thư "${gon(thu?.sub || c.name, 90)}" từ ${gon(thu?.tu || '', 60)}${thu?.cc ? ', CHỦ chỉ được cc' : ''}` : `Riêng ${gon(c.name, 40)}`}, ${gio(c.moc)}\n${[...T.slice(-2).map(m => d(m, '  ')), ...L.filter(m => !m.del && !['undo', 'sticker', 'note'].includes(m.kind) && !laBao(m)).slice(-4).map(m => d(m, '> '))].join('\n')}`;
  }
  /** Hỏi một lượt cho mọi cuộc luật còn đang đoán. nghi: ít nhất bao nhiêu phút từ lần hỏi trước, để đỡ tốn hạn mức. */
  async xet(nghi = 10) {
    const { kho, claude } = this, t = this.nay(); if (this.dang || this.tat || !claude?.co || !kho.get('cho.ai', true) || t < (this.han || 0) || t - this.lan < nghi * PHUT) return 0;
    const C = kho.choDoan(40).filter(c => t - c.moc >= this.yen); if (!C.length) return 0; this.dang = true; this.lan = t;
    try {
      const day = kho.get('cho.day', []).slice(-8), r = await claude.hoi({ model: this.model(), suc: 'low', han: 90_000, system: `Bạn lọc tin cho ${this.goi()}, người gọi là CHỦ. ${this.luat} Chỉ trả về một JSON, không giải thích.`,
        prompt: `Bây giờ ${gio(t)}. Dưới đây là ${C.length} cuộc mà tin cuối chưa phải của CHỦ. Dòng có > là tin họ gửi sau lượt cuối của CHỦ. Xếp mỗi cuộc vào một loại:\n1 = họ đang đợi CHỦ trả lời hoặc làm gì đó: hỏi CHỦ, nhờ, xin duyệt, xin thông tin, báo vướng cần CHỦ quyết, đề nghị hẹn, đòi tiền, giao việc cho CHỦ.\n2 = không đợi trả lời nhưng CHỦ nên xem: họ gửi báo giá, hoá đơn, tệp, giá, lịch, hoặc báo tin có ích cho việc của CHỦ.\n3 = không cần để ý: dạ, ok, cảm ơn, chào, đùa, khen chê, trả lời xong là hết chuyện, từ chối vì hết hàng, quảng cáo, thông báo tự động, chuyện đã nói xong.\nHọ nói "em gửi", "để em hỏi lại", "em sẽ báo" thì việc nằm ở phía họ, không phải loại 1. Câu hỏi đùa hoặc hỏi cho có thì loại 3. Nhóm có nhắc tên CHỦ chỉ để báo tin thì loại 2.\nChữ viết tắt: a anh, e em, c chị; người nào cũng có thể là CHỦ, nên "e check hộ c" là họ nhờ CHỦ kiểm tra, loại 1.\n${day.length ? `CHỦ từng tự chỉnh lại như sau, hãy theo ý đó:\n${day.map(x => `- "${x.chu}" là loại ${x.loai}`).join('\n')}\n` : ''}\n${C.map((c, i) => this.than(c, i + 1)).join('\n\n')}\n\nTrả về {"k":[[số cuộc, loại, "loại 1 và 2: tối đa 12 từ, họ cần gì hay gửi gì, nêu đúng tên hàng, số tiền, mã nếu có, gọi CHỦ là ${this.goi()}. Loại 3: rỗng"], ...]} đủ ${C.length} cuộc.` });
      let n = 0; const k = json(r.text)?.k; if (!Array.isArray(k)) throw new Error('trả về sai dạng');
      kho.tx(() => { for (const x of k) { const c = C[Number(x?.[0]) - 1], l = Number(x?.[1]); if (c && [CAN, XEM, THOI].includes(l)) n += kho.choGhi(c.id, c.moc, l, gon(String(x[2] ?? '').replace(/CHỦ/g, this.goi()).replace(/\.$/, ''), 120), 'ai'); } });
      this.log(`[chờ trả lời] trợ lý xét ${C.length} cuộc, ghi ${n}`); if (n) this.bao(); return n;
    } catch (e) { this.han = t + (e.han ? 30 : 5) * PHUT; this.log(`[chờ trả lời] ${e.message}`); return 0; } finally { this.dang = false; }
  }
  /** Lúc mới chạy có thể còn cả trăm cuộc chưa xét: xét từng lượt cho hết */
  async het() { while (await this.xet(0)) await NGU(this.nghiLuot); }
}
