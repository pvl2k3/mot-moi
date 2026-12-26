/* Hình biểu cảm: mã cảm xúc của Zalo và bảng chọn. */
/** Sáu cảm xúc thả nhanh, theo thứ tự của Zalo */
export const NHANH = [['/-strong', '👍'], ['/-heart', '❤️'], [':>', '😆'], [':o', '😮'], [':-((', '😭'], [':-h', '😡']];
/** Mã biểu cảm của Zalo → hình, đủ bộ mã của Zalo. Máy chủ cũng dùng bảng này cho cảm xúc thả vào tin. */
export const MA = {
  '/-strong': '👍', '/-heart': '❤️', ':>': '😆', ':o': '😮', ':-((': '😭', ':-h': '😡', ':)': '🙂', ':~': '🥴', ':b': '😍', ":')": '😂', '8-)': '😎', ':$': '😊', ':3': '☺️', ':z': '😴', ':((': '😢', '&-(': '😰', ':p': '😜', ':d': '😁', ':(': '🙁', ';-)': '😏', '--b': '😓', ':))': '😄', ':-*': '😘',
  ';p': '🤭', ';-d': '😌', '/-showlove': '☺️', ';d': '🤔', ';o': '🙄', ';g': '😋', '|-)': '😪', ':!': '😰', ':l': '😒', ':;': '😎', ';f': '😤', ':wipe': '😅', ':-dig': '😏', ':handclap': '👏', ':hanclap': '👏', 'b-)': '😁', ':-r': '😤', ':-l': '😤', ':-<': '😒', ':-o': '🥱', ';-s': '🤬', ';?': '🤨', ';-x': '🤫', ':-f': '😵',
  '8*)': '😳', ';!': '🌚', ';-!': '💀', ';xx': '🤕', ':-bye': '👋', '>-|': '😠', 'p-(': '🥺', ':--|': '😞', ':q': '😫', 'x-)': '😈', ':*': '😚', ';-a': '😱', '8*': '🥺', ':|': '😐', ':x': '🤐', ':t': '🤮', ';-/': '😖', '$-)': '🤑', ';8': '😫', ':-|': '😓', ':+': '🦹', '_()_': '🙏',
  '/-beer': '🍺', '/-coffee': '☕', '/-rose': '🌹', '/-fade': '🥀', '/-bd': '🔪', '/-bome': '💣', '/-cake': '🎂', '/-break': '💔', '/-shit': '💩', '/-li': '⚡', '/-flag': '🇻🇳', '/-weak': '👎', '/-ok': '👌', '/-v': '✌️', '/-thanks': '🙏', '/-punch': '✊', '/-share': '🤝', '/-no': '☝️', '/-bad': '👎', '/-loveu': '🤟',
};
/** ":v" không có trong bộ hình của máy nên tự vẽ. Trong chữ thường (thông báo, chép chữ) thì để nguyên ":v". */
export const VE = '\uF8F6', veV = '<span class="bcv"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 10 18.300 5.400A9.500 9.500 0 1 0 18.300 14.600z" fill="#ffd21f" stroke="#c98a00" stroke-width="1"/><circle cx="10.500" cy="5" r="1.500" fill="#4a2c00"/></svg><span>:v</span></span>';
/* Zalo chỉ nhận mã khi nó đứng riêng: hai đầu là khoảng trắng, đầu tin, cuối tin, hoặc một mã khác. Nhờ vậy giờ giấc (8:30), liên kết và đoạn mã không bị đổi nhầm. */
const LOC = [...Object.keys(MA), ':v'].sort((x, y) => y.length - x.length).map(x => x.replace(/[$()*+.?|^\\]/g, '\\$&').replace('/', '\\/')).join('|'), MOT = new RegExp(LOC, 'gi'), RIENG = new RegExp(`(^|\\s)((?:${LOC})+)(?=\\s|$)`, 'gi');
const zl = conv => /^z\d/.test(conv || '');
/** Đổi mã thành hình. conv: mã cuộc trò chuyện chứa chữ này, chỉ cuộc của Zalo mới đổi đủ bộ. Nơi khác chỉ đổi loại có "/-", vì chữ như ":d" ở đó người ta gõ sao thì hiện vậy. Mã có "/-" nhận cả khi dính liền sau chữ: Zalo trên điện thoại chèn thẳng vào đó. */
export const doiMa = (s, conv, v = ':v') => { s = String(s ?? ''); if (zl(conv)) s = s.replace(RIENG, (_, d, m) => d + m.replace(MOT, x => MA[x.toLowerCase()] || (v === ':v' ? x : v))); return s.replace(/\/-[a-z]+/g, u => MA[u] || u); };
/** Như doiMa, kèm dời chỗ các đoạn chữ có kiểu (đậm, nghiêng…) theo độ dài mới */
export const doiMaKieu = (text, st, conv) => { const t = doiMa(text, conv); if (!text || t === text || !Array.isArray(st)) return { text: text && t, st }; const v = p => { const k = text[p] ?? ''; return doiMa(text.slice(0, p) + k, conv).length - k.length; }; return { text: t, st: st.map(([p, n, k]) => [v(p), v(p + n) - v(p), k]) }; };
export const HINH = [
  ['Mặt', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😋 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 😐 😑 😶 😏 😒 🙄 😬 😔 😪 😴 😷 🤒 🤕 🤢 🤧 🥵 🥶 🥴 😵 🤯 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬'],
  ['Tay và tim', '👍 👎 👌 ✌️ 🤞 🤟 🤙 👈 👉 👆 👇 ☝️ ✋ 👋 🤝 👏 🙌 👐 🙏 💪 👊 ✊ ❤️ 🧡 💛 💚 💙 💜 🖤 💔 💕 💯'],
  ['Công việc', '✅ ❌ ⚠️ ❗ ❓ ⏰ 📅 📌 📎 📷 📞 💬 📧 📝 📄 📊 💰 💵 🧾 🏗️ 🔧 🔨 🔌 💡 ⚡ 🔋 🚚 🚗 🏍️ ✈️ 🏠 🏢 🎉 🎂 🎁 🌹 ☕ 🍻 🍜 ☀️ 🌧️ 🔥 ⭐'],
].map(([t, l]) => [t, l.split(' ')]);
