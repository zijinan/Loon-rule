/* JD-Clean v3 | QX | 2026-12-06
 * Independent guarded implementation. Module identifiers cross-checked against
 * fmz200/wool_scripts/Scripts/jingdong/jingdong.js (奶思) and
 * zbsdsb/loon-adblock-plugins/JD_remove_ads_v2.js.
 * Plain JSON / Base64 JSON; no remote requests, persistent storage or logging.
 * Unknown layouts, payment, account and security payloads pass through.
 */
(function () {
  "use strict";
  const LIMIT = 2000000;
  const ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const record = o => o !== null && typeof o === "object" && !Array.isArray(o);
  const HOME = new Set(["bottomXview","float","photoCeiling","ruleFloat","searchIcon","topRotate","tabBarAtmosphere","recommend"]);
  // Home floor types from zirawell/R-Store/Res/Scripts/AntiAd/jd.js.
  // Apply allowlist only to a positively identified full layout with both core floors.
  const HOME_KEEP = new Set(["topTab","searchC","dynamicIcon","locPermission","login","hybrid","recommend"]);
  const PERSONAL = new Set(["bigSaleFloor","buyOften","newAttentionCard","newBigSaleFloor","newStyleAttentionCard","newsFloor","noticeFloor","recommendfloor"]);
  const ORDER = new Set(["bannerFloor","bpDynamicFloor","plusFloor"]);
  const LOGISTICS = new Set(["banner","jdDeliveryBanner"]);
  const AUX = new Set(["秒杀","外卖","新品","特价","买车养车","看病买药","酒店","拍拍二手","领京豆","京东点评","京喜严选","直播","短视频","领红包","现金抽抽乐","京东农场","宠汪汪"]);
  const KNOWN = new Set(["start","startup","welcomeHome","getTabHomeInfo","myOrderInfo","personinfoBusiness","deliverLayer","orderTrackBusiness","hotWords","hotSearchTerms","delivery_component","queryPagePopWindow","weGameIcon","isUserFollow","babelGetGuideTips"]);
  const readFn = str => {
    if (typeof str !== "string" || str.length > LIMIT) return "";
    const m = /(?:^|[?&])functionId=([^&#]+)/.exec(str);
    if (m) { try { return decodeURIComponent(m[1]); } catch (_) { return ""; } }
    if (str.trim().charAt(0)==="{") {
      try { const o=JSON.parse(str); return typeof o.functionId==="string"?o.functionId:""; } catch (_) {}
    }
    return "";
  };
  function decode64(str) {
    const s=str.trim();
    if (!s.length || s.length%4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s)) return null;
    const bytes=[]; let acc=0,bits=0;
    for (const c of s) {
      if(c==="=") break;
      acc=(acc<<6)|ALPH.indexOf(c); bits+=6;
      if(bits>=8){bits-=8;bytes.push((acc>>>bits)&255);}
    }
    let enc="";
    for (let i=0;i<bytes.length;i++) enc+="%"+bytes[i].toString(16).padStart(2,"0");
    try { return decodeURIComponent(enc); } catch (_) { return null; }
  }
  function encode64(str) {
    const pct=encodeURIComponent(str),a=[];
    for(let i=0;i<pct.length;i++){
      if(pct[i]==="%"){a.push(parseInt(pct.slice(i+1,i+3),16));i+=2;}
      else a.push(pct.charCodeAt(i));
    }
    let out="";
    for(let i=0;i<a.length;i+=3){
      const x=a[i], y=i+1<a.length?a[i+1]:0,z=i+2<a.length?a[i+2]:0;
      out+=ALPH[x>>2]+ALPH[((x&3)<<4)|(y>>4)]+(i+1<a.length?ALPH[((y&15)<<2)|(z>>6)]:"=")+(i+2<a.length?ALPH[z&63]:"=");
    }
    return out;
  }
  function parsePayload(raw) {
    if(typeof raw!=="string" || !raw.length || raw.length>LIMIT)return null;
    let o;try{o=JSON.parse(raw);if(record(o))return {o,b64:false};}catch(_){}
    const s=decode64(raw);if(s===null)return null;
    try{o=JSON.parse(s);return record(o)?{o,b64:true}:null;}catch(_){return null;}
  }
  function clean(p,fn) {
    if(!record(p))return false;
    let changed=false;
    const del=(o,k)=>{if(record(o)&&own(o,k)){delete o[k];changed=true;}};
    const empty=(o,k)=>{if(record(o)&&Array.isArray(o[k])&&o[k].length){o[k]=[];changed=true;}};
    const zero=(o,k)=>{if(record(o)&&own(o,k)&&(typeof o[k]==="number"||typeof o[k]==="string")&&String(o[k])!=="0"){o[k]=typeof o[k]==="string"?"0":0;changed=true;}};
    const filter=(o,k,drop,nonempty=false)=>{
      if(!record(o)||!Array.isArray(o[k]))return;
      const a=o[k],b=a.filter(x=>!drop(x));
      if(b.length!==a.length&&(!nonempty||b.length)){o[k]=b;changed=true;}
    };
    // Exact marketing component codes and shapes observed in the JD 16.x HAR.
    // Never remove unrelated delivery components or change transaction/security APIs.
    if(fn==="delivery_component"){
      filter(p,"compInfoList",x=>record(x)&&["jutou_ad_dialog","jutou_umc_dialog"].includes(x.compCode));
    }
    if(fn==="queryPagePopWindow"){
      const m=p.stayWindowModule;
      if(record(m)&&m.compType===1&&record(m.floor)&&m.floor.template==="customcode"&&m.floor.channel==="h5"&&String(m.floor.bizId)==="31")del(p,"stayWindowModule");
    }
    if(fn==="weGameIcon"){
      const icon=p.iconVo;
      if(record(icon)&&typeof icon.state==="number"&&typeof icon.channelTag==="string"){
        const values={state:0,show:false,text:"",newText:"",countdown:0,popupFlag:0,animatedFlag:0,showInfo:null,jumpUrl:null};
        for(const k of Object.keys(values)){
          if(own(icon,k)&&icon[k]!==values[k]){icon[k]=values[k];changed=true;}
        }
      }
    }
    if(fn==="isUserFollow"&&p.themeName==="单单返"&&own(p,"themeText")){
      for(const k of ["showFirstToast","showTips","showFollow"])zero(p,k);
    }
    if(fn==="babelGetGuideTips"&&own(p,"activityId")&&own(p,"channelPoint"))zero(p,"isShow");
    const splash=(fn==="start"||fn==="startup"||(!fn&&own(p,"showTimesDaily")))&&Array.isArray(p.images);
    if(splash){empty(p,"images");zero(p,"showTimesDaily");}
    const types=Array.isArray(p.floorList)?p.floorList.filter(record).map(x=>x.type):[];
    const fullHome=types.includes("topTab")&&types.includes("searchC");
    const home=fn==="welcomeHome"||(!fn&&(fullHome||types.some(x=>HOME.has(x))));
    if(home){
      filter(p,"floorList",x=>record(x)&&(HOME.has(x.type)||(fullHome&&typeof x.type==="string"&&!HOME_KEEP.has(x.type))));
      del(p,"promotionTabs");
      empty(p,"webViewFloorList");
      // Only inspect named navigation arrays on a positively identified Home response.
      for(const k of ["channelList","tabList","navigationList","iconList","shortcutList"]){
        filter(p,k,x=>record(x)&&[x.title,x.name,x.tabName,x.channelName,x.text].some(v=>typeof v==="string"&&AUX.has(v.trim())),true);
      }
    }
    const pageFloors=Array.isArray(p.floors)?p.floors:[];
    const ids=pageFloors.filter(record).map(x=>x.mId);
    const personal=fn==="personinfoBusiness"||(!fn&&ids.some(x=>["basefloorinfo","orderIdFloor","iconToolFloor","newWalletIdFloor"].includes(x)));
    const order=fn==="myOrderInfo"||(!fn&&ids.some(x=>["customerServiceFloor","virtualServiceCenter"].includes(x)));
    const logistics=fn==="deliverLayer"||fn==="orderTrackBusiness"||(!fn&&ids.includes("jdDeliveryBanner"));
    if(personal||order||logistics){
      filter(p,"floors",x=>record(x)&&((personal&&PERSONAL.has(x.mId))||(order&&ORDER.has(x.mId))||(logistics&&LOGISTICS.has(x.mId))));
      for(const f of Array.isArray(p.floors)?p.floors:[]){
        if(!record(f)||!record(f.data))continue;
        const d=f.data;
        if(personal&&f.mId==="basefloorinfo"){
          for(const k of ["commonPopup","commonPopup_dynamic","floatLayer"])del(d,k);
          for(const k of ["commonTips","commonWindows"])empty(d,k);
        }
        if(personal&&f.mId==="userinfo")del(d,"newPlusBlackCard");
        if(personal&&f.mId==="orderIdFloor"&&record(d.commentRemindInfo))empty(d.commentRemindInfo,"infos");
        if(order&&f.mId==="virtualServiceCenter"&&Array.isArray(d.virtualServiceCenters)){
          for(const s of d.virtualServiceCenters)filter(s,"serviceList",x=>record(x)&&x.serviceTitle==="精选特惠");
        }
      }
      if(logistics)del(p,"bannerInfo");
    }
    if(fn==="getTabHomeInfo"&&record(p.result)){del(p.result,"iconInfo");del(p.result,"roofTop");}
    if(!fn&&record(p.result)&&own(p.result,"iconInfo")&&own(p.result,"roofTop")){del(p.result,"iconInfo");del(p.result,"roofTop");}
    if(fn==="hotWords"||fn==="hotSearchTerms"){
      for(const k of ["hotWords","hotSearchTerms","hotWordList","hotSearchList","hotWordsList","hotSearchTermsList"])empty(p,k);
    }
    return changed;
  }
  try {
    const url=String($request.url||"");
    if(!/^https?:\/\/api\.m\.jd\.com\/(?:client\.action|api)(?:\?[^#]*)?$/.test(url)){ $done({});return; }
    const fn=readFn(url)||readFn($request.body);
    if(fn&&!KNOWN.has(fn)){ $done({});return; }
    if(/^https?:\/\/api\.m\.jd\.com\/api(?:\?|$)/.test(url)&&!["weGameIcon","isUserFollow","delivery_component","queryPagePopWindow","babelGetGuideTips","welcomeHome"].includes(fn)){ $done({});return; }
    const parsed=parsePayload($response.body);
    if(!parsed){ $done({});return; }
    const root=parsed.o;
    let changed=clean(root,fn);
    for(const k of (fn==="welcomeHome"?["data","others","result"]:["data","others"])){
      if(record(root[k]))changed=clean(root[k],fn)||changed;
      else if(k==="data"&&typeof root[k]==="string"){
        const sub=parsePayload(root[k]);
        if(sub&&clean(sub.o,fn)){const js=JSON.stringify(sub.o);root[k]=sub.b64?encode64(js):js;changed=true;}
      }
    }
    if(!changed){ $done({});return; }
    const json=JSON.stringify(root);
    const headers=Object.assign({},$response.headers||{});
    for(const k of Object.keys(headers))if(["content-length","content-md5","etag"].includes(k.toLowerCase()))delete headers[k];
    $done({body:parsed.b64?encode64(json):json,headers});
  } catch (_) { $done({}); }
})();
