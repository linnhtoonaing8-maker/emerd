// EmerD shop — shop dashboard render plus the bulk-batch
// helpers and state. Step 5, extraction 6;
// Vite Step 3e: ES module. Only the bulk-legs list and the
// order-state copy run at load; everything else runs when called.

import { TS_DATA } from './config.js';
import { bulkTsByName, fee, nearestTownship, weightFee } from './pricing.js';
import { escapeHtml, fmtDate, n, renderPhotoStrip, sl, effectiveCap, avatarHtml, payType, payBadge, collectAmt } from './utils.js';
import { orders, users, notifs, counterpartCache } from './db.js';
import { heroAmounts, heroTimeline, kgSizeLine, orderPins, pinMode } from './biker.js';
import { msg, isErr, shopTab } from './main.js';
import { pixelMapHtml } from './pixelmap.js';

export var defaultForm={
  itemPrice:20000,distanceKm:2.2,isDowntown:false,weightKg:0,size:"သေး",
  pickupAddress:"",pickupTownship:"ဗဟန်း",puLat:16.8170,puLng:96.1560,
  dropoffAddress:"",dropoffTownship:"တာမွေ",doLat:16.8110,doLng:96.1740,
  customerName:"",customerPhone:"",
  // #7 (2026-12-08): optional ward/street — shown on the biker board
  // card (township + ward + street) so the biker can judge near/far.
  puWard:"",puStreet:"",doWard:"",doStreet:"",payType:"normal"
};
export var form=JSON.parse(JSON.stringify(defaultForm));
export function setForm(v){ form = v; }
// Location (live tracking + route view + shop auto-GPS).
export var formAutoGpsDone=false,formGpsNote="";
export function setFormAutoGpsDone(v){ formAutoGpsDone = v; }
export function setFormGpsNote(v){ formGpsNote = v; }
// Bulk (Part 11 / #4): flexible batches, any count 5-15 legs (2026-12-27).
// bulkTier = leg count. Stored batch_tier stays pricing tier (5 or 10)
// so Part 32 server triggers keep working without new SQL.
// Decided 2026-12-05: per-stop fee (#19), no PIN (#17), township
// only + name/phone in the form, full address on the voucher (#18),
// cutoff 14:00 + 2-day deadline (#12/#13), 20 kg bike cap (#16).
export var bulkTier=5, bulkOrigin="";
export function setBulkTier(v){ bulkTier = Math.max(5,Math.min(15,Number(v)||5)); }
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

// ---- Shop UI declutter (2026-12-19, Htoo approved mockup) ----
// One screen, one job: home / orders / track / profile are real
// separate screens; same-day + bulk forms are full-screen pages
// with a back button; bell opens a notifications screen.
export function shopGroupBucket(g){
  if(g.kind==="bulk"){
    var st=bulkGroupStatus(g);
    return st==="pending"?"waiting":st==="delivered"?"done":st==="cancelled"?"returned":"active";
  }
  var s=g.order.status;
  return s==="pending"?"waiting":s==="delivered"?"done":(s==="returned"||s==="cancelled")?"returned":"active";
}
function shopHeader(u){
  return '<div class="header"><div style="display:flex;align-items:center;gap:10px;min-width:0">'
    +avatarHtml(u.selfiePhotoPath||u.selfiePhoto||"",u.shopName||u.name,40)
    +'<div style="min-width:0"><h1>'+escapeHtml(u.shopName)+'</h1><p><span class="id-chip">'+(u.codeId||"")+'</span> '
    +(u.isVerified?"✅ Verified":"⏳ Pending KYC")+' · '+(u.tier==="trusted"?"Trusted":"New")+' · ပြီးမြောက် '+(u.completedOrders||0)+' ကြောင်း</p></div></div>'
    +'<button id="bell" style="background:none;font-size:20px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button></div>';
}
function shopBackHeader(title,color){
  return '<div class="header" style="background:'+color+'"><button class="shopBack" style="background:none;color:#fff;font-size:20px;padding:0 6px 0 0">←</button><div style="flex:1"><h1>'+title+'</h1></div></div>';
}
function shopBottomNav(){
  return '<div class="bottom-nav">'
    +'<button class="'+(shopTab==="home"?"active":"")+'" data-nav="home">🏠<br>ပင်မ</button>'
    +'<button class="'+(shopTab==="orders"?"active":"")+'" data-nav="orders">📋<br>အော်ဒါများ</button>'
    +'<button class="'+(shopTab==="track"?"active":"")+'" data-nav="track">🔍<br>ခြေရာခံ</button>'
    +'<button class="'+(shopTab==="pixel"?"active":"")+'" data-nav="pixel">🎮<br>Pixel</button>'
    +'<button class="'+(shopTab==="profile"?"active":"")+'" data-nav="profile">👤<br>ပရိုဖိုင်</button>'
    +'</div>';
}
function shopBanner(u){
  if(u.isSuspended)return '<div class="sub-banner sub-exp"><span>🚫 သင့်အကောင့်ကို Admin မှ ယာယီ ရပ်ဆိုင်းထားပါသည်</span></div>';
  if(!u.isVerified)return '<div class="sub-banner sub-exp"><span>⏳ သင့်အကောင့် (NRC/Selfie/Gmail) ကို Admin မှ စစ်ဆေးနေဆဲ ဖြစ်ပါသည် (New Shop Limit ၃၀,၀၀၀ ကျပ်ဖြင့် စမ်းသပ်တင်နိုင်သည်)</span></div>';
  return '';
}
function shopGroupCard(g){
  var h='';
  if(g.kind==="bulk"){
      var bg=g;
      var bDone=bulkDoneCount(bg.legs);
      var bFee=bg.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
      var bPre=bg.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
      var bActiveLeg=bg.legs.find(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";});
      var bPendingLegs=bg.legs.filter(function(l){return l.status==="pending";});
      var bGoing=bg.legs.filter(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";}).length;
      var bPu=bg.legs[0]?bg.legs[0].pickupTownship:"";
      h+='<div class="card" style="border-left:4px solid #2563eb">';
      h+='<div class="oc-top"><span class="badge" style="background:#dbeafe;color:#1e40af">📦 အစုလိုက် '+bg.legs.length+' ခု</span><span class="oc-id">'+bg.code+'</span></div>';
      h+='<div class="oc-route">'+escapeHtml(bPu)+'က ယူပြီး '+bg.legs.length+' နေရာ ပို့ရမယ်</div>';
      h+='<div class="oc-chips">'+bg.legs.map(function(l){return '<span class="oc-chip">'+escapeHtml(l.dropoffTownship)+'</span>';}).join("")+'</div>';
      h+='<div class="hero-amt"><div><div class="l">ပစ္စည်းဖိုး စုစုပေါင်း</div><div class="v">'+n(bPre)+'</div></div><div><div class="l">ပို့ခ စုစုပေါင်း 🔒</div><div class="v">'+n(bFee)+'</div></div><div class="tot"><div class="l">ကောက်ရန်</div><div class="v big">'+n(bPre+bFee)+'</div></div></div>';
      h+='<div class="oc-row"><span>✅ ပို့ပြီး</span><b>'+bDone+' / '+bg.legs.length+'</b></div>';
      h+='<div class="oc-row"><span>🛵 ပို့နေဆဲ</span><b>'+bGoing+' ခု</b></div>';
      if(bg.deadline)h+='<div class="oc-row"><span>📅 ရောက်မည့်ရက်</span><b>'+fmtDate(new Date(bg.deadline+"T00:00:00").getTime())+'</b></div>';
      h+='<details class="oc-detail"><summary>အသေးစိတ် ကြည့်ရန် ▾</summary><div style="font-size:13px;line-height:2">';
      bg.legs.forEach(function(l){
        h+='<p>'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(l.bikerName?' · '+escapeHtml(l.bikerName):'')+' <button class="btn-sm btn-blue bCopyTrack" data-id="'+l.id+'" style="padding:2px 8px;font-size:12px">🔗</button></p>';
      });
      h+='</div></details>';
      h+='<div class="oc-actions"><span class="badge badge-'+bulkGroupStatus(bg)+'">'+(bDone===bg.legs.length?'ပို့ပြီး':('ပို့နေသည် '+bDone+'/'+bg.legs.length))+'</span>';
      if(bActiveLeg)h+='<button class="btn-sm btn-blue bTrackLive grow" data-id="'+bActiveLeg.id+'" style="padding:12px;font-size:14px">📍 Live ကြည့်ရန်</button>';
      if(bPendingLegs.length===bg.legs.length)h+='<button class="oc-ghost bBulkCancel" data-code="'+bg.code+'">ပယ်ဖျက်</button>';
      h+='</div></div>';
  }else{
    var o=g.order;
    h+='<div class="card" style="border-left:4px solid '+(o.status==="delivered"?'#16a34a':o.status==="pending"?'#d97706':(o.status==="returned"||o.status==="cancelled")?'#9ca3af':'#2563eb')+(o.status==="delivered"?';background:#f0fdf4':'')+'">';
    h+='<div class="oc-top"><span class="badge badge-'+o.status+'">'+(o.status==="pending"?'⏳ ':o.status==="delivered"?'✅ ':'')+sl(o.status)+'</span>'+payBadge(o)+'<span class="oc-id">'+o.id+'</span></div>';
    h+='<div class="oc-route">'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+'</div>';
    h+='<div class="oc-meta">'+o.distanceKm+' km'+(o.weightKg!=null&&Number(o.weightKg)>0?' · '+Number(o.weightKg)+' kg':'')+(o.size?' · အရွယ်အစား '+escapeHtml(o.size):'')+(o.weightSurcharge>0?' · <span style="color:#92400e">အပို +'+n(o.weightSurcharge)+' ကျပ်</span>':'')+(o.size==="ကြီး"?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+'</div>';
    h+=heroTimeline(o);
    h+=heroAmounts(o);
    if(payType(o)==="prepaid_all"&&(o.status==="pending"||o.status==="accepted"||o.status==="arrived_shop"))h+='<p style="background:#f0fdf4;color:#166534;font-weight:700;font-size:13px;padding:8px;border-radius:8px;margin-top:8px">Biker ပစ္စည်းလာယူချိန် ပို့ခ '+n(o.deliveryFee)+' ကျပ် ပေးပါ</p>';
    if(payType(o)==="prepaid_item")h+='<p style="background:#fff7ed;color:#9a3412;font-weight:700;font-size:13px;padding:8px;border-radius:8px;margin-top:8px">Customer က ပို့ခ '+n(o.deliveryFee)+' ကျပ် ပဲ ပေးရမယ် — ပစ္စည်းဖိုး ရပြီးသား</p>';
    if(o.bikerName){var _bk=users().find(function(x){return x.id===o.bikerId;})||counterpartCache[o.bikerId];h+='<div class="oc-row"><span style="display:flex;align-items:center;gap:8px">'+avatarHtml(_bk?(_bk.selfiePhotoPath||_bk.selfiePhoto||""):"",o.bikerName,28)+'🛵 '+(o.bikerCodeId?'['+o.bikerCodeId+'] ':'')+escapeHtml(o.bikerName)+'</span></div>';}
    h+='<div class="oc-row"><span>👤 '+escapeHtml(o.customerName)+'</span>'+(o.customerPhone?'<a class="oc-call" href="tel:'+escapeHtml(o.customerPhone)+'">📞 ခေါ်ရန်</a>':'')+'</div>';
    if(orderPins[o.id])h+='<div class="oc-row"><span>🔑 Delivery PIN <span style="font-size:12px;color:#6b7280">(Customer ကို ပြောထားပါ)</span></span><span class="oc-pin">'+escapeHtml(orderPins[o.id])+'</span></div>';
    if(o.status==="delivered"&&o.deliveredAt)h+='<div class="oc-row" style="color:#15803d;font-weight:700"><span>✅ ပို့ပြီး</span><span>'+fmtDate(new Date(o.deliveredAt).getTime())+' '+new Date(o.deliveredAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' ရောက်</span></div>';
    if(o.status==="returned")h+='<p style="color:#dc2626;font-size:13px;margin-top:8px">⚠️ Customer ပစ္စည်းငြင်းပယ်၍ Return Fee ('+n(Math.round(o.deliveryFee*0.5))+' ကျပ်) ပေးချေရမည်</p>';
    if(o.unsynced)h+='<p style="margin-top:8px"><span class="badge" style="background:#fef3c7;color:#92400e">⚠️ အွန်လိုင်းသို့ မပို့ရသေး</span></p>';
    h+=renderPhotoStrip(o);
    h+='<div class="oc-actions">';
    if(o.status!=="cancelled")h+='<button class="btn-sm btn-blue bCopyTrack grow" data-id="'+o.id+'" style="padding:13px;font-size:15px">🔗 Tracking Link ကူးယူရန်</button>';
    if(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")h+='<button class="btn-sm btn-blue bTrackLive" data-id="'+o.id+'" style="padding:12px;font-size:14px">📍 Live</button>';
    if(o.status==="pending")h+='<button class="oc-ghost bsc" data-id="'+o.id+'">ပယ်ဖျက်</button>';
    // Audit 2026-12-19: shops could not file disputes (only bikers
    // had the button). RLS already allows any reporter (by_id =
    // caller), so this is UI-only.
    if(o.status==="delivered"||o.status==="returned"||o.status==="picked_up")h+='<button class="oc-ghost openDisp" data-id="'+o.id+'">Dispute တင်မည်</button>';
    h+='</div></div>';
  }
  return h;
}
function shopGroupRow(g){
  if(g.kind==="bulk"){
    var d2=bulkDoneCount(g.legs);
    var f2=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
    var bk=shopGroupBucket(g);
    var bc=bk==="done"?"#16a34a":bk==="waiting"?"#d97706":bk==="returned"?"#9ca3af":"#2563eb";
    return '<div class="mini-row bulkHeroPick" data-code="'+g.code+'" style="border-left:4px solid '+bc+(bk==="done"?';background:#f0fdf4':'')+'"><div><div class="t1">📦 '+g.code+' · BULK '+g.legs.length+' ခု</div><div class="t2">ပို့ပြီး '+d2+'/'+g.legs.length+' · ပို့ခ '+n(f2)+' ကျပ် · '+escapeHtml(g.legs.map(function(l){return l.dropoffTownship;}).join("၊ "))+'</div></div><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d2===g.legs.length?'✅ ပို့ပြီး':sl(bulkGroupStatus(g)))+'</span></div>';
  }
  var x=g.order;
  var bk2=shopGroupBucket(g);
  var bc2=bk2==="done"?"#16a34a":bk2==="waiting"?"#d97706":bk2==="returned"?"#9ca3af":"#2563eb";
  var when=(x.status==="delivered"&&x.deliveredAt)?' · '+fmtDate(new Date(x.deliveredAt).getTime())+' '+new Date(x.deliveredAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' ရောက်':'';
  return '<div class="mini-row shopHeroPick" data-id="'+x.id+'" style="border-left:4px solid '+bc2+(bk2==="done"?';background:#f0fdf4':'')+'"><div><div class="t1">'+x.id+' · '+escapeHtml(x.customerName)+'</div><div class="t2">'+escapeHtml(x.pickupTownship)+' → '+escapeHtml(x.dropoffTownship)+' · ကောက်ရန် '+n(collectAmt(x))+' ကျပ်'+when+'</div></div><span class="badge badge-'+x.status+'">'+(x.status==="delivered"?'✅ ပို့ပြီး':sl(x.status))+'</span></div>';
}
export function rShop(u){
  var os=orders().filter(function(o){return o.shopId===u.id});
  var fd=fee(form.distanceKm,form.isDowntown);var fw=weightFee(form.weightKg);var f=fd+fw;
  var groups=shopGroups(os);
  var h='';
  if(shopTab==="form"){
    h+=shopBackHeader("နေ့ချင်း အော်ဒါအသစ်","#16a34a")+'<div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  if(shopTab==="form"){
    h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">မြေပုံပေါ်တွင် နေရာထောက်ပါ</h2>';
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">🏪 / 📍 ခလုတ် နှိပ်ရင် မြေပုံအပြည့် ဖွင့်ပြီး နေရာရွေးနိုင်တယ် · မြေပုံပေါ် နှိပ်၍ Pin ဆွဲရွှေ့လို့လည်း ရတယ်</p>';
    h+='<div class="pin-mode-bar">';
    h+='<button type="button" class="pin-btn'+(pinMode==="pickup"?" active-pu":"")+'" id="btnPinPu">🏪 ဆိုင်နေရာ (Pick-up)</button>';
    h+='<button type="button" class="pin-btn'+(pinMode==="dropoff"?" active-do":"")+'" id="btnPinDo">📍 ပို့ရမည့်နေရာ (Drop-off)</button>';
    h+='<button type="button" class="pin-btn" id="btnMyLoc" style="flex:0.9">📍 ကျွန်ုပ်နေရာ</button>';
    h+='</div>';
    h+='<div class="map-wrap"><div id="mapBox"></div></div>';
    h+='<p id="gpsNote" style="font-size:12px;color:#6b7280;margin:2px 0 8px">'+escapeHtml(formGpsNote)+'</p>';

    // Color-coded sections (approved mockup): green = shop, blue = biker/delivery, orange = customer.
    h+='<div style="border:1px solid #bbf7d0;border-left:3px solid #16a34a;border-radius:10px;padding:10px;background:#f0fdf4;margin-bottom:10px">';
    h+='<div style="font-weight:700;font-size:13px;color:#166534;margin-bottom:8px">ဆိုင်ဘက် — ယူရမယ့်နေရာ</div>';
    h+='<div class="form-group"><label>ယူရမည့် လိပ်စာ</label><select id="fpt">'+TS_DATA.map(function(t){return '<option'+(form.pickupTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
    h+='<div class="form-group"><label>လာယူရမယ့် လိပ်စာ အတိအကျ</label><input id="fpu" type="text" value="'+escapeHtml(form.pickupAddress||u.address||"")+'" placeholder="ဆိုင်လိပ်စာ"></div>';
    h+='<div class="row"><div class="form-group"><label>ရပ်ကွက် (ဆိုင်ဘက်)</label><select id="fpuwSel"><option value="">— ရွေးပါ —</option></select><input id="fpuw" type="text" value="'+escapeHtml(form.puWard)+'" placeholder="ရပ်ကွက် ကိုယ်တိုင်ရေးရန်" style="margin-top:6px"></div>';
    h+='<div class="form-group"><label>လမ်း / အထင်ကရနေရာ / YBS မှတ်တိုင်</label><div class="addr-wrap"><input id="fpus" type="text" value="'+escapeHtml(form.puStreet)+'" placeholder="ဥပမာ စက်မှုလမ်း၊ ဈေး၊ မှတ်တိုင်" autocomplete="off"><div class="addr-sug" id="fpusSug"></div></div></div></div>';
    h+='<div class="pin-warn" id="puWarn"></div>';
    h+='</div>';
    h+='<div style="border:1px solid #bfdbfe;border-left:3px solid #2563eb;border-radius:10px;padding:10px;background:#eff6ff;margin-bottom:10px">';
    h+='<div style="font-weight:700;font-size:13px;color:#1e40af;margin-bottom:8px">ပစ္စည်း + ပို့ခ — Biker သိရမယ်</div>';
    h+='<div class="row"><div class="form-group"><label>ပစ္စည်းတန်ဖိုး (ကျပ်)</label><input id="fp" type="number" value="'+form.itemPrice+'"></div>';
    h+='<div class="form-group"><label>အကွာအဝေး (km - Auto)</label><input id="fk" type="number" step="0.1" value="'+form.distanceKm+'" style="background:#eff6ff;font-weight:700;color:#1d4ed8"></div></div>';
    h+='<div class="row"><div class="form-group"><label>အလေးချိန် (kg) *</label><input id="fkg" type="number" step="0.1" min="0" value="'+(form.weightKg||"")+'" placeholder="ဥပမာ 2.5"></div>';
    h+='<div class="form-group"><label>အရွယ်အစား</label><select id="fsz"><option'+(form.size==="သေး"?' selected':'')+'>သေး</option><option'+(form.size==="အလတ်"?' selected':'')+'>အလတ်</option><option'+(form.size==="ကြီး"?' selected':'')+'>ကြီး</option></select></div></div>';
    h+='<p style="font-size:11px;color:#6b7280;margin-top:-8px;margin-bottom:10px">4 kg အထိ ပုံမှန်ဈေး · ကျော်ရင် 1 kg ကို 500 ကျပ် ထပ်ပေါင်းမယ် · ကြီး (တီဗီ/ပရိဘောဂ) ဆို ကား Biker ပဲ မြင်ရမယ်</p>';
    h+='<div class="form-group"><label>ငွေပေးချေမှု အမျိုးအစား</label><select id="fpay">'
      +'<option value="normal"'+(form.payType==="normal"?' selected':'')+'>ပုံမှန် — Biker ကြိုရှင်း၊ Customer အကုန်ပေး</option>'
      +'<option value="prepaid_all"'+(form.payType==="prepaid_all"?' selected':'')+'>✅ ငွေရပြီးသား — ဆိုင်က ပို့ခ ကြိုပေး၊ Customer 0</option>'
      +'<option value="prepaid_item"'+(form.payType==="prepaid_item"?' selected':'')+'>ပစ္စည်းဖိုး ရပြီး — Customer က ပို့ခပဲ ပေး</option>'
      +'</select></div>';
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
    h+='<div style="font-size:14px;font-weight:800;color:#1e40af"><span id="lblPrepayTitle">💰 Biker ကြိုရှင်းရမယ်</span>: <span id="lblPrepay">'+n(form.itemPrice)+' ကျပ်</span></div>';
    h+='<div id="lblPrepayNote" style="font-size:12px;color:#374151;margin-top:2px">Biker က ဆိုင်မှာ ကြိုရှင်းပြီး ဝယ်သူဆီက ပြန်ကောက်မယ်</div>';
    h+='<div id="lblCapLine" style="font-size:12px;color:#374151;margin-top:4px">'+capLine+'</div>';
    h+='</div>';
    h+='<div class="fee-box"><div class="line"><span id="lblItemLabel">ပစ္စည်းတန်ဖိုး (Biker ကြိုရှင်းမည်)</span><span id="lblItem">'+n(form.itemPrice)+' ကျပ်</span></div>';
    h+='<div class="line"><span>ပို့ခ (<span id="lblKm">'+form.distanceKm+'</span> km)</span><span id="lblFee">'+n(fd)+' ကျပ်</span></div>';
    h+='<div class="line" id="lblWRow" style="'+(fw>0?'':'display:none')+'"><span>အလေးချိန် ထပ်ပေါင်း (<span id="lblKg">'+(form.weightKg||0)+'</span> kg)</span><span id="lblWFee">'+n(fw)+' ကျပ်</span></div>';
    h+='<div class="total"><span id="lblTotalLabel">Customer ထံမှ ကောက်ခံမည့်ငွေ</span><span id="lblTotal">'+n(Number(form.itemPrice)+f)+' ကျပ်</span></div></div>';
    h+='</div>';
    h+='<div style="border:1px solid #fed7aa;border-left:3px solid #ea580c;border-radius:10px;padding:10px;background:#fff7ed;margin-bottom:10px">';
    h+='<div style="font-weight:700;font-size:13px;color:#9a3412;margin-bottom:8px">ဝယ်သူဘက် — ပို့ရမယ့်နေရာ</div>';
    h+='<div class="form-group"><label>ပို့ပေးရမယ့် လိပ်စာ</label><select id="fdt">'+TS_DATA.map(function(t){return '<option'+(form.dropoffTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
    h+='<div class="form-group"><label>ပို့ပေးရမယ့် လိပ်စာ အတိအကျ</label><input id="fdo" type="text" value="'+escapeHtml(form.dropoffAddress)+'" placeholder="အိမ်နံပါတ်၊ လမ်း၊ ရပ်ကွက်"></div>';
    h+='<div class="row"><div class="form-group"><label>ရပ်ကွက် (ပို့ရမယ့်ဘက်)</label><select id="fdowSel"><option value="">— ရွေးပါ —</option></select><input id="fdow" type="text" value="'+escapeHtml(form.doWard)+'" placeholder="ရပ်ကွက် ကိုယ်တိုင်ရေးရန်" style="margin-top:6px"></div>';
    h+='<div class="form-group"><label>လမ်း / အထင်ကရနေရာ / YBS မှတ်တိုင်</label><div class="addr-wrap"><input id="fdos" type="text" value="'+escapeHtml(form.doStreet)+'" placeholder="ဥပမာ စက်မှုလမ်း၊ ဈေး၊ မှတ်တိုင်" autocomplete="off"><div class="addr-sug" id="fdosSug"></div></div></div></div>';
    h+='<div class="pin-warn" id="doWarn"></div>';
    h+='<p style="font-size:11px;color:#6b7280;margin-top:-8px;margin-bottom:10px">မြို့နယ် ရွေးရင် ရပ်ကွက်စာရင်း ပေါ်လာမယ် · လမ်း/ဈေး/ဆေးရုံ/YBS မှတ်တိုင် ရိုက်ရှာရင် pin အလိုအလျောက် ကျမယ် · pin ကို ဆွဲပြီး နေရာမှန် ပြင်နိုင်တယ် (မြေပုံအချက်အလက် © OpenStreetMap contributors)</p>';
    h+='<div class="row"><div class="form-group"><label>Customer နာမည်</label><input id="fcn" type="text" value="'+escapeHtml(form.customerName)+'" placeholder="အမည်"></div>';
    h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="fcp" type="text" value="'+escapeHtml(form.customerPhone)+'" placeholder="09xxxxxxxxx"></div></div>';
    h+='</div>';
    h+='<button class="btn btn-green" id="co">အော်ဒါတင်မည်</button></div>';
  }
    return h+'</div>';
  }
  if(shopTab==="bulk"){
    h+=shopBackHeader("အစုလိုက် အော်ဒါအသစ်","#2563eb")+'<div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  if(shopTab==="bulk"){
    var bOrigin=bulkTsByName(bulkOrigin||(u.lat!=null?nearestTownship(u.lat,u.lng).name:form.pickupTownship));
    var bInfo=bulkCollectInfo();
    h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">📦 အစုလိုက် အော်ဒါ တင်ရန် (Bulk)</h2>';
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">ဒီနေ့ ကောက် → မနက်ဖန် ဒါမှမဟုတ် တဘက်ခါ ရောက် · နေ့ချင်း မပါဘူး · Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းပေးမည် · 💰 ငွေ cap မရှိ · PIN မပါဘူး (ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်)</p>';
    h+='<div style="border:2px solid #16a34a;background:#f0fdf4;border-radius:10px;padding:10px;margin-bottom:10px"><p style="font-weight:800;color:#15803d;font-size:14px;margin-bottom:8px">🟢 ဆိုင်ဘက် — ထွက်ခွာမယ့်နေရာ</p>';
    h+='<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><button type="button" class="blkCount" data-d="-1" style="width:52px;height:52px;border-radius:12px;border:2px solid #e5e7eb;background:#fff;font-size:24px;font-weight:800">−</button><div style="flex:1;text-align:center"><div style="font-size:24px;font-weight:800">'+bulkTier+' ခု</div><div style="font-size:12px;color:#6b7280">၅ ခုကနေ ၁၅ ခုအထိ ကြိုက်သလောက်</div></div><button type="button" class="blkCount" data-d="1" style="width:52px;height:52px;border-radius:12px;border:2px solid #16a34a;background:#dcfce7;font-size:24px;font-weight:800">+</button></div>';
    h+='<p style="font-size:12px;color:'+(bulkTier===5?'#6b7280':'#15803d')+';margin-bottom:10px;text-align:center">'+(bulkTier===5?'၅ ခု = ပုံမှန်ဈေး · ၆ ခုကနေ တစ်နေရာ ၅၀၀ လျော့မယ်':'🎉 ၆ ခုနဲ့အထက် — တစ်နေရာ ၅၀၀ လျော့ဈေး ရပြီ (မြို့နယ်တူရင် မလျော့ပါ)')+'</p>';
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
    return h+'</div>';
  }
  if(shopTab==="notif"){
    h+=shopBackHeader("🔔 အကြောင်းကြားချက်များ","#0f766e")+'<div class="container">';
    var list=notifs().filter(function(x){return x.role==="shop"});
    if(list.length===0)h+='<div class="card empty">အကြောင်းကြားချက် မရှိသေးပါ</div>';
    else list.forEach(function(x){
      h+='<div class="card" style="margin-bottom:8px;opacity:'+(x.read?0.6:1)+'"><p style="font-weight:600">'+escapeHtml(x.title)+'</p><p style="font-size:13px;color:#4b5563">'+escapeHtml(x.body)+'</p><p style="font-size:11px;color:#9ca3af">'+new Date(x.createdAt).toLocaleString()+'</p></div>';
    });
    return h+'</div>';
  }
  h+=shopHeader(u)+'<div class="container">';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  if(shopTab==="orders"){
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">ကျွန်ုပ် အော်ဒါများ</h2>';
    var chips=[["all","အားလုံး"],["waiting","⏳ စောင့်နေဆဲ"],["active","🛵 ပို့နေဆဲ"],["done","✅ ပို့ပြီး"],["returned","↩ ပြန်လာ/ပယ်ဖျက်"]];
    h+='<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">'+chips.map(function(c){
      return '<button type="button" class="fchip shopFchip'+(shopOrderFilter===c[0]?" active":"")+'" data-f="'+c[0]+'">'+c[1]+'</button>';
    }).join("")+'</div>';
    var sections=[["waiting","⏳ စောင့်နေဆဲ","#d97706"],["active","🛵 ပို့နေဆဲ","#2563eb"],["done","✅ ပို့ပြီး","#15803d"],["returned","↩ ပြန်လာ / ပယ်ဖျက်","#6b7280"]];
    var shown=0;
    sections.forEach(function(sec){
      if(shopOrderFilter!=="all"&&shopOrderFilter!==sec[0])return;
      var list=groups.filter(function(g){return shopGroupBucket(g)===sec[0];});
      if(list.length===0)return;
      shown+=list.length;
      h+='<h3 style="font-weight:700;font-size:14px;color:'+sec[2]+';margin:12px 0 8px">'+sec[1]+' ('+list.length+')</h3>';
      list.forEach(function(g){
        var sel=(g.kind==="same"&&g.order.id===shopHeroOrderId)||(g.kind==="bulk"&&g.code===shopHeroOrderId);
        h+=sel?shopGroupCard(g):shopGroupRow(g);
      });
    });
    if(shown===0)h+='<div class="card empty">'+(os.length===0?'အော်ဒါ မရှိသေးပါ':'ဒီအခြေအနေ အော်ဒါ မရှိသေးပါ')+'</div>';
  }else if(shopTab==="pixel"){
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">🎮 Pixel Map — ကျွန်ုပ် အော်ဒါများ</h2>';
    h+=pixelMapHtml({role:"shop",user:u});
  }else if(shopTab==="track"){
    h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">အော်ဒါ ခြေရာခံရန်</h3>';
    h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
    h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
    h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
    h+='<div id="trackResult" style="margin-top:12px"></div></div>';
  }else if(shopTab==="profile"){
    h+='<div class="card" style="text-align:center;padding:20px 14px">'+avatarHtml(u.selfiePhotoPath||u.selfiePhoto||"",u.shopName||u.name,84);
    h+='<div style="margin-top:10px"><label for="selfieFile" style="display:inline-block;background:#0f766e;color:#fff;border-radius:999px;padding:8px 18px;font-size:13px;font-weight:700;cursor:pointer">📷 Selfie ပုံ ပြောင်းရန်</label><input type="file" id="selfieFile" accept="image/*" capture="user" style="display:none"><p style="font-size:11px;color:#6b7280;margin-top:6px">မျက်နှာပုံ အစစ်ပဲ တင်ပါ — တစ်ဖက်လူ မြင်ရမည်</p></div>';
    h+='<h2 style="font-weight:700;font-size:18px;margin-top:10px">'+escapeHtml(u.shopName)+'</h2>';
    h+='<p style="font-size:12px;color:#6b7280"><span class="id-chip">'+(u.codeId||"")+'</span> '+(u.isVerified?"✅ Verified":"⏳ Pending KYC")+' · '+(u.tier==="trusted"?"Trusted":"New")+' · ပြီးမြောက် '+(u.completedOrders||0)+' ကြောင်း</p>';
    if(u.name)h+='<p style="font-size:13px;margin-top:6px">ဆိုင်ရှင်: '+escapeHtml(u.name)+'</p>';
    if(u.phone)h+='<p style="font-size:13px">📞 '+escapeHtml(u.phone)+'</p>';
    if(u.address)h+='<p style="font-size:13px;color:#4b5563">'+escapeHtml(u.address)+'</p>';
    h+='</div>';
    h+=shopBanner(u);
    h+='<div class="card" style="padding:4px 14px">';
    h+='<button type="button" class="openRateCard" style="display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #e5e7eb;padding:14px 0;font-size:15px;cursor:pointer">📋 ပို့ခဇယား</button>';
    h+='<button type="button" id="chgPw" style="display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #e5e7eb;padding:14px 0;font-size:15px;cursor:pointer">⚙ အကောင့် ဆက်တင် · စကားဝှက် ပြောင်းရန်</button>';
    h+='<button type="button" id="openTerms" style="display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #e5e7eb;padding:14px 0;font-size:15px;cursor:pointer">📜 စည်းကမ်းချက်များ</button>';
    h+='<button type="button" id="lo" style="display:block;width:100%;text-align:left;background:none;border:none;padding:14px 0;font-size:15px;color:#dc2626;cursor:pointer">🚪 ထွက်ရန်</button>';
    h+='</div>';
  }else{
    // Home (default; also catches legacy "list")
    h+=shopBanner(u);
    var shopActiveCount=os.filter(function(o){return o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up"}).length;
    var shopDoneCount=os.filter(function(o){return o.status==="delivered"}).length;
    h+='<div style="display:flex;gap:8px;margin-bottom:12px"><div class="stat" style="flex:1"><p class="num">'+os.length+'</p><p class="lbl">စုစုပေါင်း</p></div><div class="stat" style="flex:1"><p class="num" style="color:#2563eb">'+shopActiveCount+'</p><p class="lbl">ပို့နေဆဲ</p></div><button type="button" class="stat" id="statDone" style="flex:1;background:#f0fdf4;border:1px solid #bbf7d0;cursor:pointer"><p class="num" style="color:#16a34a">'+shopDoneCount+'</p><p class="lbl" style="color:#15803d">✅ ပို့ပြီး</p></button></div>';
    h+='<button type="button" class="btn btn-green" id="tf" style="margin-bottom:10px;font-size:17px;padding:18px">+ နေ့ချင်း အော်ဒါတင်ရန်<div style="font-size:12px;font-weight:400;opacity:.9">အရေးပေါ် · ဒီနေ့ ရောက်</div></button>';
    h+='<button type="button" class="btn btn-blue" id="tfb" style="margin-bottom:14px;font-size:17px;padding:18px">📦 အစုလိုက် အော်ဒါတင်ရန်<div style="font-size:12px;font-weight:400;opacity:.9">၅–၁၅ ခု ကြိုက်သလောက် · မနက်ဖြန် ရောက်</div></button>';
    var _bgAll=groups.filter(function(g){return g.kind==="bulk";});
    var _bgAct=_bgAll.filter(function(g){return bulkGroupActive(g);});
    if(_bgAll.length>0)h+='<p style="font-size:12px;color:#1d4ed8;margin:-6px 2px 10px">📦 အစုလိုက်: '+_bgAll.length+' စုံ · ပို့နေသည် '+_bgAct.length+' စုံ</p>';
    var activeGroups=groups.filter(function(g){return shopGroupBucket(g)==="active";});
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">🛵 ပို့နေဆဲ အော်ဒါ</h2>';
    if(activeGroups.length===0)h+='<div class="card empty">လက်ရှိ ပို့နေဆဲ အော်ဒါ မရှိပါ</div>';
    else activeGroups.forEach(function(g){h+=shopGroupCard(g);});
  }
  h+=shopBottomNav();
  return h+'</div>';
}
