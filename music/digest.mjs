// SHA-256 for file integrity. Prefer Web Crypto; the portable path also lets a
// local HTTP preview verify files without disabling checks. No secret-key use.
const primes=[];for(let n=2;primes.length<64;n++){if(primes.every(p=>n%p))primes.push(n)}
const K=primes.map(p=>Math.floor((Math.cbrt(p)%1)*2**32)>>>0);
const INITIAL=primes.slice(0,8).map(p=>Math.floor((Math.sqrt(p)%1)*2**32)>>>0);
const rotr=(x,n)=>(x>>>n)|(x<<(32-n));
export function portableSHA256(buffer){
 const input=new Uint8Array(buffer),length=Math.ceil((input.length+9)/64)*64,padded=new Uint8Array(length);padded.set(input);padded[input.length]=0x80;
 const view=new DataView(padded.buffer);view.setBigUint64(length-8,BigInt(input.length)*8n);const hash=INITIAL.slice(),w=new Uint32Array(64);
 for(let offset=0;offset<length;offset+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(offset+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2],s0=rotr(a,7)^rotr(a,18)^(a>>>3),s1=rotr(b,17)^rotr(b,19)^(b>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;}
  let [a,b,c,d,e,f,g,h]=hash;
  for(let i=0;i<64;i++){const s1=rotr(e,6)^rotr(e,11)^rotr(e,25),ch=(e&f)^(~e&g),t1=(h+s1+ch+K[i]+w[i])>>>0,s0=rotr(a,2)^rotr(a,13)^rotr(a,22),maj=(a&b)^(a&c)^(b&c),t2=(s0+maj)>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
  for(const [i,v] of [a,b,c,d,e,f,g,h].entries())hash[i]=(hash[i]+v)>>>0;
 }
 return hash.map(v=>v.toString(16).padStart(8,'0')).join('');
}
export async function sha256(buffer){if(globalThis.crypto?.subtle){const d=await crypto.subtle.digest('SHA-256',buffer);return [...new Uint8Array(d)].map(v=>v.toString(16).padStart(2,'0')).join('')}return portableSHA256(buffer)}
