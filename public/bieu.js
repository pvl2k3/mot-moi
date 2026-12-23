/* Hình biểu cảm: mã cảm xúc của Zalo và bảng chọn. */
/** Sáu cảm xúc thả nhanh, theo thứ tự của Zalo */
export const NHANH = [['/-strong', '👍'], ['/-heart', '❤️'], [':>', '😆'], [':o', '😮'], [':-((', '😭'], [':-h', '😡']];
/** Mã Zalo ghi trong chữ, chỉ nhận loại có gạch chéo để không nhầm với chữ thường */
export const MA = { '/-heart': '❤️', '/-strong': '👍', '/-shit': '💩', '/-rose': '🌹', '/-break': '💔', '/-weak': '👎', '/-fade': '🥀', '/-li': '☀️', '/-bd': '🎂', '/-bome': '💣', '/-ok': '👌', '/-v': '✌️', '/-thanks': '🙏', '/-punch': '👊', '/-share': '🎁', '/-no': '🙅', '/-bad': '👎', '/-loveu': '🤟', '/-beer': '🍻' };
export const HINH = [
  ['Mặt', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😋 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 😐 😑 😶 😏 😒 🙄 😬 😔 😪 😴 😷 🤒 🤕 🤢 🤧 🥵 🥶 🥴 😵 🤯 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬'],
  ['Tay và tim', '👍 👎 👌 ✌️ 🤞 🤟 🤙 👈 👉 👆 👇 ☝️ ✋ 👋 🤝 👏 🙌 👐 🙏 💪 👊 ✊ ❤️ 🧡 💛 💚 💙 💜 🖤 💔 💕 💯'],
  ['Công việc', '✅ ❌ ⚠️ ❗ ❓ ⏰ 📅 📌 📎 📷 📞 💬 📧 📝 📄 📊 💰 💵 🧾 🏗️ 🔧 🔨 🔌 💡 ⚡ 🔋 🚚 🚗 🏍️ ✈️ 🏠 🏢 🎉 🎂 🎁 🌹 ☕ 🍻 🍜 ☀️ 🌧️ 🔥 ⭐'],
].map(([t, l]) => [t, l.split(' ')]);
