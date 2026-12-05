/* Quantumult X: independent iacc.qq.com ad-response patch. No network, no storage. */
(function () {
  'use strict';
  const LIMIT = 4 * 1024 * 1024;
  const fail = () => { throw Error('invalid packet'); };
  const U = Uint8Array;
  const join = (...a) => { const r = new U(a.reduce((n,x)=>n+x.length,0)); let p=0; for(const x of a){r.set(x,p);p+=x.length;} return r; };
  const be = (n) => U.of(n>>>24,n>>>16,n>>>8,n);
  const le = (n) => U.of(n,n>>>8,n>>>16,n>>>24);
  const read32 = (b,p) => new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p);
  const ascii = (b,s) => { outer: for(let i=0;i<=b.length-s.length;i++){for(let j=0;j<s.length;j++)if(b[i+j]!==s.charCodeAt(j))continue outer;return true;}return false; };
  const crc = b => {let c=-1;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (~c)>>>0;};
  function unzip(b) {
    if(b.length<18||b[0]!==31||b[1]!==139||b[2]!==8||b[3]!==0)fail();
    const end=b.length-8, d=new DataView(b.buffer,b.byteOffset,b.length), size=d.getUint32(end+4,true);
    if(size>LIMIT)fail();
    const out=new U(size);let pos=80, op=0;
    const bits=n=>{if(pos+n>end*8)fail();let v=0;for(let i=0;i<n;i++,pos++)v|=((b[pos>>3]>>(pos&7))&1)<<i;return v;};
    function tree(lens){const count=Array(16).fill(0),next=Array(16).fill(0),dict=Array.from({length:16},()=>new Map());for(const l of lens){if(l>15)fail();if(l)count[l]++;}let c=0;for(let n=1;n<=15;n++){c=(c+count[n-1])<<1;if(c+count[n]>(1<<n))fail();next[n]=c;}lens.forEach((l,i)=>{if(l)dict[l].set(next[l]++,i);});return ()=>{let c=0;for(let n=1;n<=15;n++){c=(c<<1)|bits(1);if(dict[n].has(c))return dict[n].get(c);}fail();};}
    const put=v=>{if(op>=size)fail();out[op++]=v;};
    const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
    const db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
    let last;do{last=bits(1);const t=bits(2);if(t===0){pos=(pos+7)&~7;let n=bits(16);if((n^65535)!==bits(16))fail();while(n--)put(bits(8));continue;}let lit,dist;
      if(t===1){lit=tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));dist=tree(Array(32).fill(5));}
      else if(t===2){const nl=bits(5)+257,nd=bits(5)+1,nc=bits(4)+4,ord=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15],cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[ord[i]]=bits(3);const next=tree(cl),ls=[];while(ls.length<nl+nd){const v=next();if(v<16)ls.push(v);else{if(v===16&&!ls.length)fail();const n=v===16?bits(2)+3:v===17?bits(3)+3:bits(7)+11;const x=v===16?ls[ls.length-1]:0;for(let i=0;i<n;i++)ls.push(x);}if(ls.length>nl+nd)fail();}lit=tree(ls.slice(0,nl));dist=tree(ls.slice(nl));}else fail();
      for(;;){const x=lit();if(x<256){put(x);continue;}if(x===256)break;if(x>285)fail();const k=x-257,n=lb[k]+bits(k<8||k===28?0:((k-4)>>2));const y=dist();if(y>=30)fail();const delta=db[y]+bits(y<4?0:(y>>1)-1);if(delta>op)fail();for(let i=0;i<n;i++)put(out[op-delta]);}
    }while(!last);if(op!==size||Math.ceil(pos/8)!==end||crc(out)!==d.getUint32(end,true))fail();return out;
  }
  function zip(b){const chunks=[U.of(31,139,8,0,0,0,0,0,0,255)];for(let p=0;p<b.length||p===0;){const n=Math.min(65535,b.length-p),last=p+n===b.length;chunks.push(U.of(last?1:0,n,n>>8,~n,(~n)>>8),b.subarray(p,p+n));p+=n;if(last)break;}return join(...chunks,le(crc(b)),le(b.length));}
  function hdr(b,p){if(p>=b.length)fail();const x=b[p++];let tag=x>>4;if(tag===15){if(p>=b.length)fail();tag=b[p++];}return {tag,t:x&15,p};}
  function num(b,p){const h=hdr(b,p),d=new DataView(b.buffer,b.byteOffset,b.length);let n;switch(h.t){case 12:n=0;break;case 0:n=d.getInt8(h.p);h.p++;break;case 1:n=d.getInt16(h.p);h.p+=2;break;case 2:n=d.getInt32(h.p);h.p+=4;break;default:fail();}if(n<0||n>LIMIT)fail();return [n,h.p];}
  function field(b,s,depth=0){if(depth>40)fail();const h=hdr(b,s),v=h.p;let p=v,children=[],n=0,ds=v;
    if(h.t<=5)p+=[1,2,4,8,4,8][h.t];else if(h.t===6||h.t===7){n=h.t===6?b[p++]:read32(b,p);if(h.t===7)p+=4;ds=p;p+=n;}
    else if(h.t===8||h.t===9){[n,p]=num(b,p);if(n>100000)fail();for(let i=0;i<n*(h.t===8?2:1);i++){const f=field(b,p,depth+1);children.push(f);p=f.e;}}
    else if(h.t===10){for(;;){const f=field(b,p,depth+1);p=f.e;if(f.t===11)break;children.push(f);}}
    else if(h.t===13){const q=hdr(b,p);if(q.t!==0)fail();[n,p]=num(b,q.p);ds=p;p+=n;}else if(h.t!==11&&h.t!==12)fail();if(p>b.length||p<=s)fail();return {tag:h.tag,t:h.t,s,v,e:p,children,n,ds};}
  function fields(b,s,e){const fs=[];while(s<e){const f=field(b,s);fs.push(f);s=f.e;}if(s!==e)fail();return fs;}
  const head=(tag,t)=>tag<15?U.of(tag*16+t):U.of(240+t,tag);
  const integer=n=>n===0?U.of(12):n<128?U.of(0,n):n<32768?U.of(1,n>>8,n):join(U.of(2),be(n));
  const simple=(tag,data)=>join(head(tag,13),U.of(0),integer(data.length),data);
  const replace=(b,f,data)=>join(b.subarray(0,f.s),data,b.subarray(f.e));
  const empty=f=>join(head(f.tag,9),U.of(12));
  const is=(f,tag,t)=>f.tag===tag&&f.t===t;
  const decode=b=>decodeURIComponent(Array.from(b,x=>'%'+x.toString(16).padStart(2,'0')).join(''));
  const encode=s=>{const a=[];for(const c of encodeURIComponent(s).match(/%[0-9A-F]{2}|./g)||[])a.push(c[0]==='%'?parseInt(c.slice(1),16):c.charCodeAt(0));return U.from(a);};
  function edit(cmd,b){const fs=fields(b,0,b.length);
    if(cmd===129513){const f=fs.find(f=>is(f,1,7));if(!f)return null;const obj=JSON.parse(decode(b.subarray(f.ds,f.e))),s=obj.splashConfig;if(!s||typeof s!=='object'||Array.isArray(s))return null;const values={splashAdClose:true,enableHotLaunchSplashAd:false,isLandscapeHotStartSplashOpen:false,isSupportMergeLongTermSplashAd:false,disableLocalOrderSelection:true,enableNoCacheOnlineSelect:false,isSupportOnlineSelectCPD:false,enableParallelSelectLocalCPM:false,enableColdLaunchContinueSelectSpa:false,enableHotLaunchContinueSelectSpa:false,enableSplashFullScreenClick:false};if(typeof s.splashAdClose!=='boolean')return null;let changed=false;for(const k of Object.keys(values))if(typeof s[k]==='boolean'&&s[k]!==values[k]){s[k]=values[k];changed=true;}const feed=obj.feedAdConfig;if(feed&&typeof feed==='object'&&!Array.isArray(feed)&&feed.enableFilterCachedFeedsAd===false){feed.enableFilterCachedFeedsAd=true;changed=true;}if(!changed)return null;const j=encode(JSON.stringify(obj));return replace(b,f,join(head(f.tag,7),be(j.length),j));}
    if(cmd===126577){const f=fs.find(f=>is(f,1,8));if(!f)return null;const keep=[];let n=0;for(let i=0;i<f.children.length;i+=2){const k=f.children[i],v=f.children[i+1];if((k.t===6||k.t===7)&&decode(b.subarray(k.ds,k.e))==='4_operator_info')continue;keep.push(b.subarray(k.s,v.e));n++;}return n===f.n?null:replace(b,f,join(head(f.tag,8),integer(n),...keep));}
    if(cmd===129278||cmd===130273){const f=fs.find(f=>is(f,2,9)&&f.n>0);return f&&ascii(b.subarray(f.s,f.e),'livemsg')?replace(b,f,empty(f)):null;}
    if(cmd===129279){if(!ascii(b,'ad_splash')&&!ascii(b,'SpaServerData'))return null;const list=fs.filter(f=>f.tag>=2&&f.tag<=4&&f.t===9&&f.n>0);if(!list.length)return null;for(const f of list.reverse())b=replace(b,f,empty(f));return b;}
    if(cmd===129196){const w=fs.find(f=>is(f,1,10));if(!w)return null;const f=w.children.find(f=>is(f,1,13));if(!f)return null;const inner=b.subarray(f.ds,f.e),l=fields(inner,0,inner.length).find(f=>is(f,0,9)&&f.n>0);if(!l||!ascii(inner.subarray(l.s,l.e),'livemsg'))return null;return replace(b,f,simple(f.tag,replace(inner,l,empty(l))));}return null;
  }
  try{const input=$response.bodyBytes;if(!input){$done({});return;}const b=input instanceof U?input:new U(input);if(b.length<100||b.length>LIMIT||b[0]!==19||read32(b,1)!==b.length||b[b.length-1]!==3){$done({});return;}const cmd=(b[8]<<16)|(b[9]<<8)|b[10];if(![129513,126577,129278,130273,129279,129196].includes(cmd)){$done({});return;}let p=60;while(p<Math.min(140,b.length-3)&&!(b[p]===31&&b[p+1]===139&&b[p+2]===8))p++;if(p>=Math.min(140,b.length-3))fail();const z=unzip(b.subarray(p,b.length-1));if(z.length<18||read32(b,p-4)!==z.length||z[0]!==38||read32(z,1)!==z.length||z[z.length-1]!==40)fail();const f=fields(z,16,z.length-1).find(f=>is(f,1,13));if(!f)fail();const patch=edit(cmd,z.subarray(f.ds,f.e));if(!patch){$done({});return;}const newz=replace(z,f,simple(f.tag,patch));newz.set(be(newz.length),1);const prefix=b.slice(0,p);prefix.set(be(newz.length),p-4);const out=join(prefix,zip(newz),U.of(3));out.set(be(out.length),1);console.log('[TxvideoJce] patched '+cmd);$done({bodyBytes:out.buffer});}catch(_){console.log('[TxvideoJce] unchanged: unsupported packet');$done({});}
})();
