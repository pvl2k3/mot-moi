// Đọc link của Telegram: mở được trong app thì trả về tên hay mã nhóm, còn lại (link mời, bộ nhãn dán, trả tiền, mini app) trả null để mở bằng Telegram.
const TEN = /^[a-z]\w{3,31}$/i, DANH = new Set(['joinchat', 'addstickers', 'addemoji', 'addtheme', 'addlist', 'share', 'msg', 'proxy', 'socks', 'login', 'invoice', 'setlanguage', 'bg', 'iv', 'confirmphone', 'contact', 'giftcode', 'boost', 'nft', 'auction', 'call', 'm', 'username']);
export const TME = /^(?:https?:\/\/)?(?:[\w-]+\.)?(?:t\.me|telegram\.me|telegram\.dog)(?:[/?#]|$)|^tg:/i;
export function docTme(url) {
  let u; try { u = new URL(/^[a-z]+:/i.test(url) ? url : `https://${url}`); } catch { return null; }
  const q = u.searchParams, so = v => (/^\d{1,10}$/.test(v || '') ? Number(v) : 0), xong = (o, tin) => (tin ? { ...o, tin } : o); let p, ten;
  if (u.protocol === 'tg:') { if ((u.hostname || u.pathname.replace(/\//g, '')) !== 'resolve') return null; ten = q.get('domain') || ''; p = [ten, q.get('post') || '']; }
  else {
    const h = /^(?:(?:www\.)?|([\w-]+)\.)(?:t\.me|telegram\.me|telegram\.dog)$/i.exec(u.hostname); if (!h || !/^https?:$/.test(u.protocol)) return null; p = u.pathname.split('/').filter(Boolean); if (h[1]) p.unshift(h[1]); if (p[0] === 's' && p[1]) p.shift();
    if (p[0] === 'c') { const zid = so(p[1]); return zid ? xong({ zid: `-100${p[1]}` }, so(p.at(-1) !== p[1] ? p.at(-1) : '')) : null; } ten = p[0] || '';
  }
  if (!TEN.test(ten) || DANH.has(ten.toLowerCase()) || ['startgroup', 'startchannel', 'startapp', 'startattach', 'boost', 'appname', 'attach', 'voicechat', 'videochat', 'livestream', 'game', 'text', 'profile', 'direct'].some(k => q.has(k))) return null;
  const sau = p.slice(1).filter(Boolean); if (sau.some(v => !so(v)) || sau.length > 2) return null; if (q.has('start')) return /^[\w-]{0,64}$/.test(q.get('start')) ? (q.get('start') ? { ten, start: q.get('start') } : { ten }) : null; return xong({ ten }, so(sau.at(-1)));
}
