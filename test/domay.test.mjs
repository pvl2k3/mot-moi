import fs from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doMay } from '../lib/mail.mjs';

const khong = async () => { throw new Error('ENOTFOUND'); };
/** DNS giả: chỉ khai cái có, còn lại coi như không tìm thấy */
const dns = ({ mx, srv = {}, au }) => ({ resolveMx: mx ? async () => mx.map((exchange, priority) => ({ exchange, priority })) : khong, resolveSrv: async t => srv[t] || khong(), resolveCname: au ? async () => [au] : khong });
/** Mạng giả: { 'tên:cổng': true khớp chứng chỉ | [các tên trong chứng chỉ] } */
const go = m => async (h, p) => { const v = m[`${h}:${p}`]; return v ? { khop: v === true, ten: v === true ? [h] : v } : null; };

test('mail chạy trên Google hoặc Microsoft thì báo đúng hãng', async () => {
  assert.deepEqual(await doMay('a@cty.vn', { dns: dns({ mx: ['aspmx.l.google.com', 'alt1.aspmx.l.google.com'] }), go: go({}) }), { hang: 'google' });
  assert.deepEqual(await doMay('a@cty.vn', { dns: dns({ mx: ['cty-vn.mail.protection.outlook.com'] }), go: go({}) }), { hang: 'microsoft' });
  assert.deepEqual(await doMay('a@cty.vn', { dns: dns({ mx: ['loc.thurac.vn'], au: 'autodiscover.outlook.com' }), go: go({}) }), { hang: 'microsoft' });
  assert.equal((await doMay('a@cty.vn', { dns: dns({ mx: ['google.com.gia.vn'] }), go: go({}) })).hang, undefined);
});
test('mail máy chủ riêng: lấy tên có chứng chỉ khớp, kể cả tên của nhà cung cấp', async () => {
  assert.deepEqual(await doMay('a@CTY.vn ', { dns: dns({ mx: ['mx.cty.vn'] }), go: go({ 'mail.cty.vn:993': true, 'mail.cty.vn:465': true }) }), { host: 'mail.cty.vn', smtp: 'mail.cty.vn', sport: 465 });
  assert.deepEqual(await doMay('a@cty.vn', { dns: dns({ mx: ['mail.cty.vn'] }), go: go({ 'mail.cty.vn:993': ['pro28.nhacungcap.vn', '*.nhacungcap.vn'], 'pro28.nhacungcap.vn:993': true, 'pro28.nhacungcap.vn:587': true }) }), { host: 'pro28.nhacungcap.vn', smtp: 'pro28.nhacungcap.vn', sport: 587 });
  assert.deepEqual(await doMay('a@cty.vn', { dns: dns({ srv: { '_imaps._tcp.cty.vn': [{ name: 'thu.khac.vn', port: 993 }] } }), go: go({ 'thu.khac.vn:993': true, 'mail.cty.vn:993': true }) }), { host: 'thu.khac.vn' });
});
test('không dò được thì trả rỗng, địa chỉ sai thì báo', async () => {
  assert.deepEqual(await doMay('a@cty.vn', { dns: dns({}), go: go({ 'mail.cty.vn:993': ['khac.vn'] }) }), {});
  for (const x of ['', 'abc', 'a@b', 'a@b c.vn', 'a@cty.vn/x']) await assert.rejects(doMay(x, { dns: dns({}), go: go({}) }), /chưa đúng/);
});

test('trình xem PDF: số bản ghi trong màn hình khớp với bản cài trên máy chủ', () => {
  const doc = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8'), ban = /BAN = '([\d.]+)'/.exec(doc('../public/xem.js'))[1]; assert.equal(JSON.parse(doc('../package.json')).dependencies['pdfjs-dist'], ban); assert.equal(JSON.parse(doc('../node_modules/pdfjs-dist/package.json')).version, ban);
});
