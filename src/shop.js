// EmerD shop — shop dashboard render plus the bulk-batch
// helpers and state. Step 5, extraction 6;
// Vite Step 3e: ES module. Only the bulk-legs list and the
// order-state copy run at load; everything else runs when called.

import { TS_DATA } from './config.js';
import { bulkTsByName, fee, nearestTownship, weightFee } from './pricing.js';
import { escapeHtml, fmtDate, n, renderPhotoStrip, sl, effectiveCap } from './utils.js';
import { orders } from './db.js';
import { heroAmounts, heroTimeline, kgSizeLine, orderPins, pinMode } from './biker.js';
import { msg, isErr, shopTab } from './main.js';

export var defaultForm={
  itemPrice:20000,distanceKm:2.2,isDowntown:false,weightKg:0,size:"သေး",
  pickupAddress:"",pickupTownship:"ဗဟန်း",puLat:16.8170,puLng:96.1560,
  dropoffAddress:"",dropoffTownship:"တာမွေ",doLat:16.8110,doLng:96.1740,
  customerName:"",customerPhone:"",
  // #7 (2026-12-08): optional ward/street — shown on the biker board
  // card (township + ward + street) so the biker can judge near/far.
  puWard:"",puStreet:"",doWard:"",doStreet:""
};
export var form=JSON.parse(JSON.stringify(defaultForm));
export function setForm(v){ form = v; }
// Location (live tracking + route view + shop auto-GPS).
export var formAutoGpsDone=false,formGpsNote="";
export function setFormAutoGpsDone(v){ formAutoGpsDone = v; }
export function setFormGpsNote(v){ formGpsNote = v; }
// Bulk tier (Part 11 / #4): shop bulk batches, 5 or 10 legs.
// Decided 2026-12-05: per-stop fee (#19), no PIN (#17), township
// only + name/phone in the form, full address on the voucher (#18),
// cutoff 14:00 + 2-day deadline (#12/#13), 20 kg bike cap (#16).
export var bulkTier=5, bulkOrigin="";
export function setBulkTier(v){ bulkTier = v; }
export function setBulkOrigin(v){ bulkOrigin = v; }
export function bulkEmptyLeg(){return {price:0,kg:0,size:"\u101e\u1031\u1038",dest:"",cn:"",cp:""};}
export var bulkLegs=[bulkEmptyLeg(),bulkEmptyLeg(),bulkEmptyLeg(),bulkEmptyLeg(),bulkEmptyLeg()];
export function setBulkLegs(v){ bulkLegs = v; }
export function bulkResizeLegs(){while(bulkLegs.length<bulkTier)bulkLegs.push(bulkEmptyLeg());while(bulkLegs.length>bulkTier)bulkLegs.pop();}
export function bulkCollectInfo(){var now=new Date();var collect=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(now.getHours()>=14)collect.setDate(collect.getDate()+1);var dl=new Date(collect);dl.setDate(dl.getDate()+2);return {collect:collect,deadline:dl,today:now.getHours()<14};}
export function bulkDateISO(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
export function shopGroups(list){
  var groups=[],byCode={};
  list.forEach(function(o){
    if(o.batchCode){
      var g=byCode[o.batchCode];
      if(!g){g={kind:"bulk",code:o.batchCode,tier:o.batchTier||5,legs:[],deadline:o.batchDeadline||""};byCode[o.batchCode]=g;groups.push(g);}
      g.legs.push(o);
      if(o.batchTier)g.tier=o.batchTier;
      if(o.batchDeadline)g.deadline=o.batchDeadline;
    }else groups.push({kind:"same",order:o});
  });
  groups.forEach(function(g){if(g.kind==="bulk")g.legs.sort(function(a,b){return (a.batchLegNo||0)-(b.batchLegNo||0);});});
  return groups;
}
export function bulkDoneCount(legs){return legs.filter(function(l){return l.status==="delivered";}).length;}
export function bulkGroupActive(g){return g.kind==="bulk"&&g.legs.some(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";});}
export function bulkGroupStatus(g){
  if(g.kind!=="bulk")return "";
  var d=bulkDoneCount(g.legs);
  if(d===g.legs.length)return "delivered";
  if(g.legs.some(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";}))return "picked_up";
  if(g.legs.every(function(l){return l.status==="cancelled";}))return "cancelled";
  return "pending";
}
export var shopOrderFilter="all";
export function setShopOrderFilter(v){ shopOrderFilter = v; }
export function bulkTotalKg(g){return g.legs.reduce(function(a,l){return a+Number(l.weightKg||0);},0);}
export function bulkCarNeeded(g){return bulkTotalKg(g)>20||g.legs.some(function(l){return l.size==="ကြီး";});}
export var HERO_STEPS=["accepted","arrived_shop","picked_up","delivered"];
export var heroOrderId=null,shopHeroOrderId=null;
export function setHeroOrderId(v){ heroOrderId = v; }
export function setShopHeroOrderId(v){ shopHeroOrderId = v; }
export function rShop(u){
  var os=orders().filter(function(o){return o.shopId===u.id});
  var fd=fee(form.distanceKm,form.isDowntown);var fw=weightFee(form.weightKg);var f=fd+fw;
  var h='<div class="header"><div><h1><span class="id-chip">'+(u.codeId||"")+'</span>'+escapeHtml(u.shopName)+'</h1><p>'+(u.isVerified?"✅ Verified":"⏳ Pending KYC")+' · '+(u.tier==="trusted"?"Trusted":"New")+' · ပြီးမြောက် '+(u.completedOrders||0)+' ကြောင်း</p></div><button id="bell" style="background:none;font-size:18px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button><button id="chgPw" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">စကားဝှက်</button><button id="lo" style="color:#dc2626;font-size:13px;background:none;font-weight:600">ထွက်ရန်</button></div><div class="container">';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  if(u.isSuspended){
    h+='<div class="sub-banner sub-exp"><span>🚫 သင့်အကောင့်ကို Admin မှ ယာယီ ရပ်ဆိုင်းထားပါသည်</span></div>';
  }else if(!u.isVerified){
    h+='<div class="sub-banner sub-exp"><span>⏳ သင့်အကောင့် (NRC/Selfie/Gmail) ကို Admin မှ စစ်ဆေးနေဆဲ ဖြစ်ပါသည် (New Shop Limit ၃၀,၀၀၀ ကျပ်ဖြင့် စမ်းသပ်တင်နိုင်သည်)</span></div>';
  }
  var shopActiveCount=os.filter(function(o){return o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up"}).length;
  var shopDoneCount=os.filter(function(o){return o.status==="delivered"}).length;
  h+='<div style="display:flex;gap:8px;margin-bottom:10px"><div class="stat" style="flex:1"><p class="num">'+os.length+'</p><p class="lbl">အော်ဒါစုစုပေါင်း</p></div><div class="stat" style="flex:1"><p class="num" style="color:#4f46e5">'+shopActiveCount+'</p><p class="lbl">ပို့နေဆဲ</p></div><div class="stat" style="flex:1"><p class="num" style="color:#16a34a">'+shopDoneCount+'</p><p class="lbl">ပို့ပြီး</p></div></div>';
  var _bgAll=shopGroups(os).filter(function(g){return g.kind==="bulk";});
  var _bgAct=_bgAll.filter(function(g){return bulkGroupActive(g);});
  if(_bgAll.length>0)h+='<p style="font-size:12px;color:#1d4ed8;margin:-4px 2px 10px">📦 အစုလိုက်: '+_bgAll.length+' စုံ · ပို့နေသည် '+_bgAct.length+' စုံ</p>';
  h+='<button class="btn btn-green" id="tf" style="margin-bottom:8px;font-size:15px;padding:13px">'+(shopTab==="form"?"✕ ပိတ်ရန်":"+ အော်ဒါအသစ် တင်ရန် (အရေးပေါ် · ဒီနေ့ ရောက်)")+'</button>';
  h+='<button class="btn btn-blue" id="tfb" style="margin-bottom:8px;font-size:15px;padding:13px">'+(shopTab==="bulk"?"✕ ပိတ်ရန်":"📦 အစုလိုက် အော်ဒါ တင်ရန် (၅/၁၀ ခု · မနက်ဖြန် ရောက်)")+'</button>';
  h+='<p style="display:flex;justify-content:space-between;margin:0 2px 14px"><button type="button" class="openRateCard" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📋 ပို့ခဇယား</button><button id="shopTrackBtn" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📦 အော်ဒါ ခြေရာခံရန် ›</button></p>';
  h+='<div id="shopTrackBox" class="card" style="display:none;margin-bottom:14px">';
  h+='<h3 style="font-weight:700;margin-bottom:8px">အော်ဒါ ခြေရာခံရန်</h3>';
  h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
  h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
  h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
  h+='<div id="trackResult" style="margin-top:12px"></div></div>';
  if(shopTab==="form"){
    h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">မြေပုံပေါ်တွင် နေရာထောက်ပါ</h2>';
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">မြေပုံပေါ် နှိပ်၍ (သို့) Pin ကို လက်ဖြင့် ဆွဲရွှေ့ပြီး အကွာအဝေး တွက်ပါ</p>';
    h+='<div class="pin-mode-bar">';
    h+='<button type="button" class="pin-btn'+(pinMode==="pickup"?" active-pu":"")+'" id="btnPinPu">🏪 ဆိုင်နေရာ (Pick-up)</button>';
    h+='<button type="button" class="pin-btn'+(pinMode==="dropoff"?" active-do":"")+'" id="btnPinDo">📍 ပို့ရမည့်နေရာ (Drop-off)</button>';
    h+='<button type="button" class="pin-btn" id="btnMyLoc" style="flex:0.7">🎯 GPS</button>';
    h+='</div>';
    h+='<div class="map-wrap"><div id="mapBox"></div></div>';
    h+='<p id="gpsNote" style="font-size:12px;color:#6b7280;margin:2px 0 8px">'+escapeHtml(formGpsNote)+'</p>';

    // Color-coded sections (approved mockup): green = shop, blue = biker/delivery, orange = customer.
    h+='<div style="border:1px solid #bbf7d0;border-left:3px solid #16a34a;border-radius:10px;padding:10px;background:#f0fdf4;margin-bottom:10px">';
    h+='<div style="font-weight:700;font-size:13px;color:#166534;margin-bottom:8px">ဆိုင်ဘက် — ယူရမယ့်နေရာ</div>';
    h+='<div class="form-group"><label>ယူရမည့် လိပ်စာ</label><select id="fpt">'+TS_DATA.map(function(t){return '<option'+(form.pickupTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
    h+='<div class="form-group"><label>လာယူရမယ့် လိပ်စာ အတိအကျ</label><input id="fpu" type="text" value="'+escapeHtml(form.pickupAddress||u.address||"")+'" placeholder="ဆိုင်လိပ်စာ"></div>';
    h+='<div class="row"><div class="form-group"><label>ရပ်ကွက် (ဆိုင်ဘက်)</label><input id="fpuw" type="text" value="'+escapeHtml(form.puWard)+'" placeholder="ဥပမာ ၁၈ ရပ်ကွက်"></div>';
    h+='<div class="form-group"><label>လမ်း (ဆိုင်ဘက်)</label><input id="fpus" type="text" value="'+escapeHtml(form.puStreet)+'" placeholder="ဥပမာ စက်မှုလမ်း"></div></div>';
    h+='</div>';
    h+='<div style="border:1px solid #bfdbfe;border-left:3px solid #2563eb;border-radius:10px;padding:10px;background:#eff6ff;margin-bottom:10px">';
    h+='<div style="font-weight:700;font-size:13px;color:#1e40af;margin-bottom:8px">ပစ္စည်း + ပို့ခ — Biker သိရမယ်</div>';
    h+='<div class="row"><div class="form-group"><label>ပစ္စည်းတန်ဖိုး (ကျပ်)</label><input id="fp" type="number" value="'+form.itemPrice+'"></div>';
    h+='<div class="form-group"><label>အကွာအဝေး (km - Auto)</label><input id="fk" type="number" step="0.1" value="'+form.distanceKm+'" style="background:#eff6ff;font-weight:700;color:#1d4ed8"></div></div>';
    h+='<div class="row"><div class="form-group"><label>အလေးချိန် (kg) *</label><input id="fkg" type="number" step="0.1" min="0" value="'+(form.weightKg||"")+'" placeholder="ဥပမာ 2.5"></div>';
    h+='<div class="form-group"><label>အရွယ်အစား</label><select id="fsz"><option'+(form.size==="သေး"?' selected':'')+'>သေး</option><option'+(form.size==="အလတ်"?' selected':'')+'>အလတ်</option><option'+(form.size==="ကြီး"?' selected':'')+'>ကြီး</option></select></div></div>';
    h+='<p style="font-size:11px;color:#6b7280;margin-top:-8px;margin-bottom:10px">4 kg အထိ ပုံမှန်ဈေး · ကျော်ရင် 1 kg ကို 500 ကျပ် ထပ်ပေါင်းမယ် · ကြီး (တီဗီ/ပရိဘောဂ) ဆို ကား Biker ပဲ မြင်ရမယ်</p>';
    // #10: clear prepay + cap display (blue section, before the fee box).
    var shopCap=effectiveCap(u), shopCo=u.completedOrders||0, capLine;
    if(u.tier==="new"){
      capLine='သင့် cap: <b>'+n(shopCap)+' ကျပ်</b> (ဆိုင်အသစ်) · ပြီးမြောက် '+shopCo+' ကြောင်း — 5 ကြောင်း ပြည့်ရင် Trusted (1 သိန်း) ဖြစ်မယ်';
    }else{
      capLine='သင့် cap: <b>'+n(shopCap)+' ကျပ်</b> (Trusted) · ပြီးမြောက် '+shopCo+' ကြောင်း';
      if(shopCap>=200000){ capLine+=' — အများဆုံး ၂ သိန်း ရောက်ပြီ'; }
      else if((shopCap<150000&&shopCo>=5)||(shopCap>=150000&&shopCo>=10)){ capLine+=' — 5 ကြောင်း ပြည့်ပြီးပြီ၊ Admin က cap တိုးပေးနိုင်ပါတယ်'; }
    }
    h+='<div style="border:2px solid #2563eb;background:#eff6ff;border-radius:10px;padding:10px;margin-bottom:10px">';
    h+='<div style="font-size:14px;font-weight:800;color:#1e40af">💰 Biker ကြိုရှင်းရမယ်: <span id="lblPrepay">'+n(form.itemPrice)+' ကျပ်</span></div>';
    h+='<div style="font-size:12px;color:#374151;margin-top:2px">Biker က ဆိုင်မှာ ကြိုရှင်းပြီး ဝယ်သူဆီက ပြန်ကောက်မယ်</div>';
    h+='<div style="font-size:12px;color:#374151;margin-top:4px">'+capLine+'</div>';
    h+='</div>';
    h+='<div class="fee-box"><div class="line"><span>ပစ္စည်းတန်ဖိုး (Biker ကြိုရှင်းမည်)</span><span id="lblItem">'+n(form.itemPrice)+' ကျပ်</span></div>';
    h+='<div class="line"><span>ပို့ခ (<span id="lblKm">'+form.distanceKm+'</span> km)</span><span id="lblFee">'+n(fd)+' ကျပ်</span></div>';
    h+='<div class="line" id="lblWRow" style="'+(fw>0?'':'display:none')+'"><span>အလေးချိန် ထပ်ပေါင်း (<span id="lblKg">'+(form.weightKg||0)+'</span> kg)</span><span id="lblWFee">'+n(fw)+' ကျပ်</span></div>';
    h+='<div class="total"><span>Customer ထံမှ ကောက်ခံမည့်ငွေ</span><span id="lblTotal">'+n(Number(form.itemPrice)+f)+' ကျပ်</span></div></div>';
    h+='</div>';
    h+='<div style="border:1px solid #fed7aa;border-left:3px solid #ea580c;border-radius:10px;padding:10px;background:#fff7ed;margin-bottom:10px">';
    h+='<div style="font-weight:700;font-size:13px;color:#9a3412;margin-bottom:8px">ဝယ်သူဘက် — ပို့ရမယ့်နေရာ</div>';
    h+='<div class="form-group"><label>ပို့ပေးရမယ့် လိပ်စာ</label><select id="fdt">'+TS_DATA.map(function(t){return '<option'+(form.dropoffTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
    h+='<div class="form-group"><label>ပို့ပေးရမယ့် လိပ်စာ အတိအကျ</label><input id="fdo" type="text" value="'+escapeHtml(form.dropoffAddress)+'" placeholder="အိမ်နံပါတ်၊ လမ်း၊ ရပ်ကွက်"></div>';
    h+='<div class="row"><div class="form-group"><label>ရပ်ကွက် (ပို့ရမယ့်ဘက်)</label><input id="fdow" type="text" value="'+escapeHtml(form.doWard)+'" placeholder="ဥပမာ ၁၈ ရပ်ကွက်"></div>';
    h+='<div class="form-group"><label>လမ်း (ပို့ရမယ့်ဘက်)</label><input id="fdos" type="text" value="'+escapeHtml(form.doStreet)+'" placeholder="ဥပမာ စက်မှုလမ်း"></div></div>';
    h+='<p style="font-size:11px;color:#6b7280;margin-top:-8px;margin-bottom:10px">ရပ်ကွက်/လမ်း ဖြည့်ထားရင် Biker က နီးလား ဝေးလား ဆုံးဖြတ်လို့ ရမယ် (မဖြည့်လဲ ရတယ် — မြို့နယ်ပဲ ပြမယ်)</p>';
    h+='<div class="row"><div class="form-group"><label>Customer နာမည်</label><input id="fcn" type="text" value="'+escapeHtml(form.customerName)+'" placeholder="အမည်"></div>';
    h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="fcp" type="text" value="'+escapeHtml(form.customerPhone)+'" placeholder="09xxxxxxxxx"></div></div>';
    h+='</div>';
    h+='<button class="btn btn-green" id="co">အော်ဒါတင်မည်</button></div>';
  }
  if(shopTab==="bulk"){
    var bOrigin=bulkTsByName(bulkOrigin||(u.lat!=null?nearestTownship(u.lat,u.lng).name:form.pickupTownship));
    var bInfo=bulkCollectInfo();
    h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">📦 အစုလိုက် အော်ဒါ တင်ရန် (Bulk)</h2>';
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">ဒီနေ့ ကောက် → မနက်ဖန် ဒါမှမဟုတ် တဘက်ခါ ရောက် · နေ့ချင်း မပါဘူး · Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းပေးမည် · 💰 ငွေ cap မရှိ · PIN မပါဘူး (ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်)</p>';
    h+='<div style="border:2px solid #16a34a;background:#f0fdf4;border-radius:10px;padding:10px;margin-bottom:10px"><p style="font-weight:800;color:#15803d;font-size:14px;margin-bottom:8px">🟢 ဆိုင်ဘက် — ထွက်ခွာမယ့်နေရာ</p>';
    h+='<div style="display:flex;gap:8px;margin-bottom:10px"><button type="button" class="blkTier" data-tier="5" style="flex:1;padding:12px;border-radius:10px;border:2px solid '+(bulkTier===5?'#16a34a':'#e5e7eb')+';background:'+(bulkTier===5?'#dcfce7':'#fff')+';font-weight:700;font-size:15px">၅ ခု</button><button type="button" class="blkTier" data-tier="10" style="flex:1;padding:12px;border-radius:10px;border:2px solid '+(bulkTier===10?'#16a34a':'#e5e7eb')+';background:'+(bulkTier===10?'#dcfce7':'#fff')+';font-weight:700;font-size:15px">၁၀ ခု</button></div>';
    h+='<div class="form-group"><label>ဆိုင်ရှိရာ မြို့နယ် (ထွက်ခွာ)</label><select id="blkOrigin">'+TS_DATA.map(function(t){return '<option'+(bOrigin.name===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
    h+='<p style="font-size:12px;color:#1d4ed8;margin-bottom:0">📅 '+(bInfo.today?'ဒီနေ့':'မနက်ဖြန်')+' ကောက်မည် (၁၄:၀၀ နောက်ဆုံး) · ရောက်မည့်ရက်: '+fmtDate(bInfo.deadline.getTime())+' နောက်ဆုံးထား</p></div>';
    for(var bi=0;bi<bulkTier;bi++){
      var lg=bulkLegs[bi];
      h+='<div style="border:1px solid #e5e7eb;border-radius:10px;padding:10px;margin-bottom:10px"><p style="font-weight:700;margin-bottom:8px">ပစ္စည်း '+(bi+1)+' <span id="blkFee'+bi+'" style="float:right;color:#1d4ed8"></span></p>';
      h+='<div style="border:2px solid #2563eb;background:#eff6ff;border-radius:8px;padding:8px;margin-bottom:8px"><p style="font-weight:700;color:#1d4ed8;font-size:12px;margin-bottom:6px">🔵 ပစ္စည်း — Biker သိရမယ်</p>';
      h+='<div class="row"><div class="form-group"><label>ပစ္စည်းတန်ဖိုး (ကျပ်) *</label><input id="blk_p'+bi+'" type="number" value="'+(lg.price||"")+'" placeholder="ဥပမာ 20000"></div>';
      h+='<div class="form-group"><label>အလေးချိန် (kg) *</label><input id="blk_kg'+bi+'" type="number" step="0.1" min="0" value="'+(lg.kg||"")+'" placeholder="ဥပမာ 2.5"></div></div>';
      h+='<div class="row"><div class="form-group"><label>အရွယ်အစား</label><select id="blk_sz'+bi+'"><option'+(lg.size==="သေး"?' selected':'')+'>သေး</option><option'+(lg.size==="အလတ်"?' selected':'')+'>အလတ်</option><option'+(lg.size==="ကြီး"?' selected':'')+'>ကြီး</option></select></div></div>';
      h+='</div>';
      h+='<div style="border:2px solid #ea580c;background:#fff7ed;border-radius:8px;padding:8px"><p style="font-weight:700;color:#c2410c;font-size:12px;margin-bottom:6px">🟠 ဝယ်သူဘက် — ပို့ရမယ့်နေရာ</p>';
      h+='<div class="row"><div class="form-group"><label>ပို့ရမည့် မြို့နယ် *</label><select id="blk_dt'+bi+'"><option value="">— ရွေးပါ —</option>'+TS_DATA.map(function(t){return '<option'+(lg.dest===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div></div>';
      h+='<div class="row"><div class="form-group"><label>Customer နာမည် *</label><input id="blk_cn'+bi+'" type="text" value="'+escapeHtml(lg.cn)+'" placeholder="အမည်"></div>';
      h+='<div class="form-group"><label>Customer ဖုန်း *</label><input id="blk_cp'+bi+'" type="text" value="'+escapeHtml(lg.cp)+'" placeholder="09xxxxxxxxx"></div></div>';
      h+='</div>';
      h+='</div>';
    }
    h+='<div style="border:2px solid #2563eb;background:#eff6ff;border-radius:10px;padding:10px;margin-bottom:10px"><p style="font-weight:800;color:#1d4ed8;font-size:14px;margin-bottom:8px">🔵 ပစ္စည်း + ပို့ခ — Biker သိရမယ်</p>';
    h+='<div class="fee-box"><div class="line"><span>ပို့ခ စုစုပေါင်း (<span id="blkLegCount">'+bulkTier+'</span> နေရာ)</span><span id="blkFeeTotal">0 ကျပ်</span></div>';
    h+='<div class="line"><span>ပစ္စည်းဖိုး စုစုပေါင်း (Biker ကြိုရှင်းမည်)</span><span id="blkPrepayTotal">0 ကျပ်</span></div>';
    h+='<div class="line"><span>စုစုပေါင်း အလေးချိန်</span><span id="blkWeightTotal">0 kg</span></div>';
    h+='<div class="line" id="blkCarRow" style="display:none"><span style="color:#dc2626;font-weight:700">🚗 ကားလိုသည်</span><span id="blkCarWhy" style="color:#dc2626;font-size:12px"></span></div>';
    h+='<div class="total"><span>Customer များ ထံမှ ကောက်ခံမည့်ငွေ စုစုပေါင်း</span><span id="blkGrandTotal">0 ကျပ်</span></div></div></div>';
    h+='<p style="font-size:11px;color:#6b7280;margin-bottom:10px">လိပ်စာ အတိအကျ ဖြည့်စရာ မလိုပါ — ပစ္စည်းပေါ်က ဘောင်ချာမှာ လိပ်စာ အပြည့်အစုံ ပါတယ်။ Biker က ဆိုင်ရောက်မှ ဘောင်ချာဖတ်ပြီး ပို့မည်။ မြို့နယ် မကိုက်ရင် အဲဒီ တစ်လက် ပဲ ပယ်မည်။</p>';
    h+='<button class="btn btn-blue" id="cob">အစုလိုက် အော်ဒါ တင်မည် ('+bulkTier+' ခု)</button></div>';
  }
  if(os.length>0)h+='<div style="display:flex;gap:6px;margin-bottom:10px"><button type="button" class="fchip shopFchip'+(shopOrderFilter==="all"?" active":"")+'" data-f="all">အားလုံး</button><button type="button" class="fchip shopFchip'+(shopOrderFilter==="same"?" active":"")+'" data-f="same">အရေးပေါ်</button><button type="button" class="fchip shopFchip'+(shopOrderFilter==="bulk"?" active":"")+'" data-f="bulk">အစုလိုက်</button></div>';
  var shopGroupsAll=shopGroups(os);
  var sgList=shopGroupsAll.filter(function(g){return shopOrderFilter==="all"||(shopOrderFilter==="same"&&g.kind==="same")||(shopOrderFilter==="bulk"&&g.kind==="bulk");});
  var heroGroup=sgList.find(function(g){return (g.kind==="same"&&g.order.id===shopHeroOrderId)||(g.kind==="bulk"&&g.code===shopHeroOrderId);})
    ||sgList.find(function(g){return g.kind==="bulk"?bulkGroupActive(g):(g.order.status==="accepted"||g.order.status==="arrived_shop"||g.order.status==="picked_up");})
    ||sgList.find(function(g){return g.kind==="bulk"?g.legs.every(function(l){return l.status==="pending";}):g.order.status==="pending";})
    ||sgList[0]||null;
  if(sgList.length===0){
    h+='<div class="card empty">'+(os.length===0?'အော်ဒါ မရှိသေးပါ':'ဒီအမျိုးအစား အော်ဒါ မရှိသေးပါ')+'</div>';
  }else if(heroGroup){
    if(heroGroup.kind==="bulk"){
      var bg=heroGroup;
      var bDone=bulkDoneCount(bg.legs);
      var bFee=bg.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
      var bPre=bg.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
      var bActiveLeg=bg.legs.find(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";});
      var bPendingLegs=bg.legs.filter(function(l){return l.status==="pending";});
      h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">📦 အစုလိုက် အော်ဒါ</h2>';
      h+='<div class="card" style="overflow:hidden;border-left:4px solid #2563eb"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">BULK · '+bg.tier+' ခု · ပို့နေသည် '+bDone+'/'+bg.legs.length+'</div><p class="oid" style="margin-top:2px">'+bg.code+' · ရောက်မည့်ရက်: '+(bg.deadline?fmtDate(new Date(bg.deadline+"T00:00:00").getTime()):"-")+'</p></div>';
      h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
      bg.legs.forEach(function(l){
        h+='<p>'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(l.bikerName?' · '+escapeHtml(l.bikerName):'')+' <button class="btn-sm btn-blue bCopyTrack" data-id="'+l.id+'" style="padding:2px 8px;font-size:12px">🔗</button></p>';
      });
      h+='</div>';
      h+='<div style="padding:10px 14px;font-size:13px;border-top:1px solid #f3f4f6"><p>ပို့ခ စုစုပေါင်း: <b>'+n(bFee)+' ကျပ်</b> · Biker ကြိုရှင်းမည်: <b>'+n(bPre)+' ကျပ်</b></p></div>';
      h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="badge badge-'+bulkGroupStatus(bg)+'">'+(bDone===bg.legs.length?'ပို့ပြီး':('ပို့နေသည် '+bDone+'/'+bg.legs.length))+'</span>';
      if(bPendingLegs.length===bg.legs.length)h+='<button class="btn-sm btn-red bBulkCancel" data-code="'+bg.code+'" style="padding:10px 12px;font-size:13px">ပယ်ဖျက်</button>';
      if(bActiveLeg)h+='<button class="btn-sm btn-blue bTrackLive" data-id="'+bActiveLeg.id+'" style="padding:10px 12px;font-size:13px">📍 Live ကြည့်ရန်</button>';
      h+='</div></div>';
    }else{
    var o=heroGroup.order;
    var stepIdx=HERO_STEPS.indexOf(o.status);
    var heroTitle=(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")?"🚚 အခု ပို့နေဆဲ":"📌 အော်ဒါ အသေးစိတ်";
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">'+heroTitle+'</h2>';
    h+='<div class="card" style="overflow:hidden;border-left:4px solid #16a34a"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">'+(stepIdx>=0?sl(o.status)+' · အဆင့် '+(stepIdx+1)+'/4':sl(o.status))+'</div><p class="oid" style="margin-top:2px">'+o.id+' · '+escapeHtml(o.customerName)+'</p></div>';
    h+=heroTimeline(o);
    h+=heroAmounts(o);
    h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
    h+=kgSizeLine(o);
    h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' (<b>'+o.distanceKm+' km</b>)</p>';
    if(o.bikerName)h+='<p style="color:#2563eb;font-weight:500">Biker: '+(o.bikerCodeId?'['+o.bikerCodeId+'] ':'')+escapeHtml(o.bikerName)+'</p>';
    if(o.customerPhone)h+='<p>📞 Customer: '+escapeHtml(o.customerName)+' · <a href="tel:'+escapeHtml(o.customerPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.customerPhone)+'</a></p>';
    if(orderPins[o.id])h+='<p style="color:#92400e;font-weight:700">🔑 Delivery PIN: '+escapeHtml(orderPins[o.id])+' <span style="font-weight:400;font-size:12px">(Customer ကို ပြောထားပါ)</span></p>';
    if(o.status==="returned")h+='<p style="color:#dc2626;font-size:12px">⚠️ Customer ပစ္စည်းငြင်းပယ်၍ Return Fee ('+n(Math.round(o.deliveryFee*0.5))+' ကျပ်) ပေးချေရမည်</p>';
    h+='</div>';
    h+=renderPhotoStrip(o);
    h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="badge badge-'+o.status+'">'+sl(o.status)+'</span>';
    if(o.unsynced)h+='<span class="badge" style="background:#fef3c7;color:#92400e">⚠️ အွန်လိုင်းသို့ မပို့ရသေး</span>';
    if(o.status==="pending")h+='<button class="btn-sm btn-red bsc" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">ပယ်ဖျက်</button>';
    if(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")h+='<button class="btn-sm btn-blue bTrackLive" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">📍 Live ကြည့်ရန်</button>';
    if(o.status!=="cancelled")h+='<button class="btn-sm btn-blue bCopyTrack" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">🔗 Tracking Link ကူးယူရန်</button>';
    h+='</div></div>';
    } // end same-day hero else
    var shopOtherGroups=sgList.filter(function(g){return g!==heroGroup;});
    if(shopOtherGroups.length>0){
      h+='<h2 style="font-weight:700;font-size:16px;margin:14px 0 10px">အော်ဒါမှတ်တမ်း ('+sgList.length+')</h2>';
      shopOtherGroups.forEach(function(g){
        if(g.kind==="bulk"){
          var d2=bulkDoneCount(g.legs);
          var f2=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
          h+='<div class="mini-row bulkHeroPick" data-code="'+g.code+'" style="border-left:4px solid #2563eb"><div><div class="t1">📦 '+g.code+' · BULK '+g.tier+' ခု</div><div class="t2">ပို့နေသည် '+d2+'/'+g.legs.length+' · ပို့ခ '+n(f2)+' ကျပ် · '+escapeHtml(g.legs.map(function(l){return l.dropoffTownship;}).join("၊ "))+'</div></div><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d2===g.legs.length?'ပို့ပြီး':sl(bulkGroupStatus(g)))+'</span></div>';
        }else{
          var x=g.order;
          h+='<div class="mini-row shopHeroPick" data-id="'+x.id+'" style="border-left:4px solid #16a34a"><div><div class="t1">'+x.id+' · '+escapeHtml(x.customerName)+'</div><div class="t2">'+escapeHtml(x.pickupTownship)+' → '+escapeHtml(x.dropoffTownship)+' · '+n(x.totalAmount)+' ကျပ်</div></div><span class="badge badge-'+x.status+'">'+sl(x.status)+'</span></div>';
        }
      });
    }
  }
  h+='<div class="bottom-nav">'+
    '<button class="'+(shopTab==="list"?"active":"")+'" data-nav="home">🏠<br>ပင်မ</button>'+
    '<button class="'+(shopTab==="form"?"active":"")+'" data-nav="orders">➕<br>အော်ဒါတင်</button>'+
    '<button data-nav="track">🔍<br>ခြေရာခံ</button>'+
    '<button data-nav="profile">👤<br>ပရိုဖိုင်</button>'+
    '</div>';
  return h+'</div>';
}