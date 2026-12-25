// Đối chiếu phép tính với bộ mã hoá gốc mà Zalo Web dùng: MM_ZLS=<tệp libsignal-protocol.static.js của chat.zalo.me>. Không có tệp thì bỏ qua.
import test from 'node:test';
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto'; import assert from 'node:assert/strict';
import * as M from '../lib/ma-kin.mjs';

test('mã hoá khớp từng tin với bộ gốc của Zalo Web, hai chiều, tin tới lộn thứ tự, đổi khoá', { skip: !process.env.MM_ZLS && 'cần MM_ZLS' }, async () => {
const src=fs.readFileSync(process.env.MM_ZLS,'utf8');
const w={ crypto: crypto.webcrypto, console, setTimeout, clearTimeout, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, Int8Array, Int16Array, Int32Array, Uint16Array, Uint32Array, Float32Array, Float64Array, DataView, Promise, Math, Object, Array, Error, TypeError, String, Number, JSON, Map, Set, Date, performance, atob, btoa, WebAssembly, document: { currentScript: null }, location: { href: '' }, navigator: { userAgent: '' } }; w.window=w; w.self=w; w.globalThis=w;
vm.createContext(w); vm.runInContext(src,w); const ls=w.libsignal;
const ab=b=>new Uint8Array(b).buffer, bf=x=>typeof x==='string'?Buffer.from(x,'binary'):Buffer.from(new Uint8Array(x));
class Kho { constructor(){this.s={};this.Direction={SENDING:1,RECEIVING:2};} async getIdentityKeyPair(){return this.ik;} async getLocalRegistrationId(){return this.id;} async isTrustedIdentity(){return true;} async loadIdentityKey(){} async saveIdentity(){return false;} async loadPreKey(i){return this.s['p'+i];} async storePreKey(i,k){this.s['p'+i]=k;} async removePreKey(i){delete this.s['p'+i];} async loadSignedPreKey(i){return this.s['s'+i];} async storeSignedPreKey(i,k){this.s['s'+i]=k;} async loadSession(a){return this.s['x'+a];} async storeSession(a,r){this.s['x'+a]=r;} async removeSession(a){delete this.s['x'+a];} getSessionTs(){} }
async function banGoc(){ const k=new Kho(), H=ls.KeyHelper; k.ik=await H.generateIdentityKeyPair(); k.id=H.generateRegistrationId(); const spk=await H.generateSignedPreKey(k.ik,k.id+1), opk=await H.generatePreKey(k.id+3); await k.storeSignedPreKey(spk.keyId,spk.keyPair); await k.storePreKey(opk.keyId,opk.keyPair); return {k,spk,opk}; }
const chu=(t,b)=>Buffer.concat([Buffer.from([t]),bf(b)]).toString('base64');
const roundTrip=async(minhTruoc)=>{
  const g=await banGoc(), toi=M.capKhoa(), idT=777, spk=M.capKhoa(), opk=M.capKhoa(), ops=new Map([[780,opk]]), khoa={toi,spk:i=>i===778?spk:null,opk:i=>ops.get(i),xoaOpk:i=>ops.delete(i)}, ho={ph:[]};
  const A=new ls.SignalProtocolAddress('u1_1',1); const cip=new ls.SessionCipher(g.k,A);
  if(!minhTruoc) await new ls.SessionBuilder(g.k,A).processPreKey({registrationId:idT,identityKey:ab(toi.c),signedPreKey:{keyId:778,publicKey:ab(spk.c),signature:ab(M.ky(toi.r,spk.c))},preKey:{keyId:780,publicKey:ab(opk.c)}});
  else M.moPhien(ho,toi,{id:g.k.id,ik:bf(g.k.ik.pubKey),spk:{id:g.spk.keyId,k:bf(g.spk.keyPair.pubKey),ky:bf(g.spk.signature)},opk:{id:g.opk.keyId,k:bf(g.opk.keyPair.pubKey)}});
  const gocGui=async s=>{const r=await cip.encrypt(new TextEncoder().encode(s).buffer);return chu(r.type,r.body);};
  const gocNhan=async s=>{const b=Buffer.from(s,'base64'),x=b.subarray(1);const r=b[0]===3?await cip.decryptPreKeyWhisperMessage(x.toString('binary'),'binary'):await cip.decryptWhisperMessage(x.toString('binary'),'binary');return bf(r).toString();};
  let hA=[],hB=[],n=0,mat=0; const bat=()=>crypto.randomInt(100); if(minhTruoc){ assert.equal(await gocNhan(M.maHoa(ho,toi,idT,'mo dau')),'mo dau'); } else { assert.equal(M.giaiMa(ho,khoa,await gocGui('mở đầu 😀')).toString(),'mở đầu 😀'); assert.equal(ops.size,0); }
  for(let i=0;i<260;i++){ const x=bat();
    if(x<30) hA.push(['a'+i+' tiếng Việt',await gocGui('a'+i+' tiếng Việt')]); else if(x<60) hB.push(['b'+i,M.maHoa(ho,toi,idT,'b'+i)]);
    else if(x<80&&hA.length){ const [c,e]=hA.splice(crypto.randomInt(hA.length),1)[0]; assert.equal(M.giaiMa(ho,khoa,e).toString(),c); n++; assert.throws(()=>M.giaiMa(ho,khoa,e)); }
    else if(hB.length&&x<96){ const [c,e]=hB.splice(crypto.randomInt(hB.length),1)[0]; assert.equal(await gocNhan(e),c); n++; } else if (x>=98){ (hA.pop(),mat++); }
  }
  for(const [c,e] of hA) assert.equal(M.giaiMa(ho,khoa,e).toString(),c); for(const [c,e] of hB) assert.equal(await gocNhan(e),c); return n+hA.length+hB.length+'/mất '+mat;
};
for (const m of [false,true,false,true,false,true]) await roundTrip(m);
{ const k=M.capKhoa(), s=M.ky(k.r,Buffer.from('abc')); assert.ok(M.dungKy(k.c,Buffer.from('abc'),s)); assert.ok(!M.dungKy(k.c,Buffer.from('abd'),s)); const e=await ls.Curve.async.verifySignature(ab(k.c),ab(Buffer.from('abc')),ab(s)).then(r=>r,x=>x.message); console.log('gốc kiểm chữ ký:',e, 'pub khớp', bf((await ls.Curve.async.createKeyPair(ab(k.r))).pubKey).equals(k.c)); }
});
