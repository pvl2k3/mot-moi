// Xoá các tin chỉ có bên Telegram rồi cho app đọc lại nhóm từ đầu. Dừng app trước khi chạy. Không đụng Telegram và không đụng kho của bot.
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { Kho } from '../lib/kho.mjs';
import { flat, timDuoc } from '../lib/norm.mjs';

const kho = new Kho(process.env.MM_DATA || path.join(os.homedir(), 'mot-moi-data')); let n = 0;
kho.tx(() => {
  for (const m of kho.db.prepare("SELECT m.r,m.text,m.x,m.who,c.text chu FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.id LIKE 'z1:tg%'").all()) {
    kho.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(m.r, timDuoc(m, JSON.parse(m.x)), flat(m.who), flat(m.chu || ''));
    for (const t of kho.q("SELECT path FROM tep WHERE r=? AND st='ok'").all(m.r)) fs.rmSync(t.path, { force: true });
    for (const b of ['msg', 'tep', 'chu', 'boc']) kho.q(`DELETE FROM ${b} WHERE r=?`).run(m.r); n++;
  }
  kho.q("DELETE FROM tep WHERE st='loi'").run(); kho.q("DELETE FROM kv WHERE k='tele.nhap'").run();
});
kho.q("INSERT INTO tim(tim) VALUES('integrity-check')").run(); console.log(`Đã xoá ${n} tin chỉ có bên Telegram, mở lại app để đọc lại.`); kho.close();
