// EmerD delivery-partner side — dashboard render, accept and
// subscription rules, live location, the delivery PIN and the
// hero helpers. Step 5, extraction 7;
// Vite Step 3f: ES module. Nothing runs at load; everything
// runs when called.

import { DAY, TS_DATA } from './config.js';
import { calcRoadKm } from './pricing.js';
import { escapeHtml, fmtDate, n, renderPhotoStrip, sl, avatarHtml, payType, payBadge, collectAmt } from './utils.js';
import { cur, getStore, notifs, orders, saveOrders, sb, setStore, subReqs, unreadCount, users, counterpartCache } from './db.js';
import { HERO_STEPS, bulkCarNeeded, bulkDoneCount, bulkGroupStatus, bulkTotalKg, heroOrderId, shopGroups } from './shop.js';
import { bikerTab, isErr, msg, render, showMsg } from './main.js';
import { pixelMapHtml } from './pixelmap.js';

export var pinMode="dropoff";
export function setPinMode(v){ pinMode = v; }
// Shop-owner selfie avatar on order cards (2026-12-19).
export function shopAvatar(o,size){
  var su=users().find(function(x){return x.id===o.shopId;})||counterpartCache[o.shopId];
  return avatarHtml(su?(su.selfiePhotoPath||su.selfiePhoto||""):"",o.shopName,size||26);
}
export var liveWatchId=null,liveLoc=null,livePushTimer=null,livePushPaused=false,lastPushAt=0,lastPushLatLng=null;
export function setLiveLoc(v){ liveLoc = v; }
export function setLivePushPaused(v){ livePushPaused = v; }
export function cancelRate(u){
  var total=(u.completedOrders||0)+(u.cancelCount||0);
  if(total===0)return 0;
  return Math.round(((u.cancelCount||0)/total)*100);
}
export function canAcceptOrder(u){
  return cancelRate(u)<20;
}
// #7 (2026-12-08): biker available-board filter — chips
// [အားလုံး][အရေးပေါ်][အစုလိုက်] + pickup-township dropdown.
// Remembered in localStorage (yd6_bf) so it survives reload.
// အရေးပေါ် = same-day orders, အစုလိုက် = bulk batches.
export var bikerAvailChip="all", bikerAvailTw="all";
export function saveBikerAvailFilter(){
  try{ setStore("yd6_bf", JSON.stringify({chip:bikerAvailChip, tw:bikerAvailTw})); }catch(e){}
}
export function setBikerAvailChip(v){ bikerAvailChip = v; saveBikerAvailFilter(); }
export function setBikerAvailTw(v){ bikerAvailTw = v; saveBikerAvailFilter(); }
try{
  var __bf = JSON.parse(getStore("yd6_bf")||"null");
  if(__bf){
    // #11: "home" is remembered like the other chips. "nearby" is
    // NOT accepted on load — its position is session-only, so a
    // reloaded board falls back to "all".
    if(__bf.chip==="all"||__bf.chip==="urgent"||__bf.chip==="bulk"||__bf.chip==="home") bikerAvailChip = __bf.chip;
    if(typeof __bf.tw==="string" && (__bf.tw==="all" || TS_DATA.some(function(t){return t.name===__bf.tw;}))) bikerAvailTw = __bf.tw;
  }
}catch(e){}
// #11 (2026-12-08): home township + GPS nearby.
// nearbyPos is session-only — a fresh tap re-reads the position;
// it is never sent to the server and never stored.
export var nearbyPos=null;
// #11: distance from the biker's current position to an order's
// pickup pin. null when the pickup has no coordinates (old order)
// or there is no position yet. Reuses calcRoadKm — no second
// haversine.
export function pickupDistKm(o, pos){
  if(!pos||o.puLat==null||o.puLng==null) return null;
  return calcRoadKm(pos.lat,pos.lng,o.puLat,o.puLng);
}
// #11: distance for a board group — a bulk batch's pickup is its
// first leg's pickup.
export function nearbyDistOf(g){
  if(!nearbyPos) return null;
  if(g.kind==="same") return pickupDistKm(g.order, nearbyPos);
  return (g.legs[0]?pickupDistKm(g.legs[0],nearbyPos):null);
}
// #11: "return-route" badge — the dropoff heads toward the biker's
// home township when the dropoff centre is closer to the home
// centre than the pickup centre is. Township centres only (no
// boundary polygons exist). HINT ONLY — it never filters or hides.
// For a bulk batch there is no single dropoff, so no badge there.
export function isReturnRoute(o, homeTw){
  if(!homeTw) return false;
  var home=TS_DATA.find(function(t){return t.name===homeTw});
  var pu=TS_DATA.find(function(t){return t.name===o.pickupTownship});
  var doT=TS_DATA.find(function(t){return t.name===o.dropoffTownship});
  if(!home||!pu||!doT) return false;
  return calcRoadKm(doT.lat,doT.lng,home.lat,home.lng) < calcRoadKm(pu.lat,pu.lng,home.lat,home.lng);
}
export function returnBadgeHtml(){
  return '<span style="font-size:11px;background:#dbeafe;color:#1e40af;border-radius:999px;padding:2px 8px;font-weight:700;margin-left:6px">🔄 ပြန်လမ်း ✓</span>';
}
// #11: one-time geolocation read for the [📍 အနီးအနား] chip.
// On success the chip switches to "nearby"; on failure the chip
// stays where it was and the biker sees why.
export function requestNearbyBoard(){
  if(!navigator.geolocation){ showMsg("Location ဖွင့်မှ အနီးအနား ပြနိုင်မယ်", true); return; }
  try{
    navigator.geolocation.getCurrentPosition(function(pos){
      nearbyPos={lat:pos.coords.latitude,lng:pos.coords.longitude};
      setBikerAvailChip("nearby"); render();
    },function(){
      showMsg("Location ဖွင့်မှ အနီးအနား ပြနိုင်မယ်", true);
    },{timeout:6000,maximumAge:30000});
  }catch(e){ showMsg("Location ဖွင့်မှ အနီးအနား ပြနိုင်မယ်", true); }
}
// #7: board address text — "township · ward · street", falling back to
// township only when ward/street are empty. Never includes the house
// number, customer name or phone before acceptance.
export function boardAddrText(o, which){
  var tw = which==="pu" ? o.pickupTownship : o.dropoffTownship;
  var w = which==="pu" ? o.puWard : o.doWard;
  var s = which==="pu" ? o.puStreet : o.doStreet;
  var t = tw || "";
  if(w) t += (t ? " · " : "") + w;
  if(s) t += (t ? " · " : "") + s;
  return t;
}
// #7: coloured pill label for the pickup/dropoff lines (mockup v3:
// ယူရန် green, ပို့ရန် orange).
export function addrPill(label, bg, color){
  return '<span style="display:inline-block;background:'+bg+';color:'+color+';font-weight:700;border-radius:999px;padding:2px 8px;margin-right:6px">'+label+'</span>';
}
// #8 (2026-12-08): 5-hour rule — a same-day order must be delivered
// within 5 hours of ACCEPTANCE (clock starts at acceptedAt, not at
// posting). Bulk keeps its own 2-day deadline, so bulk legs are
// excluded here. Returns null when no countdown applies (old order
// without acceptedAt, bulk leg, or a status that is not in progress).
// No re-render timer: the countdown refreshes on navigation/realtime
// updates, so it can go stale for a few minutes on a static screen.
export function deadlineInfo(o){
  if(!o||!o.acceptedAt||o.batchCode)return null;
  if(o.status!=="accepted"&&o.status!=="arrived_shop"&&o.status!=="picked_up")return null;
  var acc=new Date(o.acceptedAt).getTime();
  if(!acc||isNaN(acc))return null;
  var dl=acc+5*60*60*1000;
  var d=new Date(dl);
  var hhmm=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
  // Show the date when the deadline is not today: "19:56" alone reads
  // as today, which is wrong for an order accepted days ago (e.g. a
  // Dec 6 deadline shown on Dec 8). Device-local time throughout.
  var nowD=new Date();
  var sameDay=d.getFullYear()===nowD.getFullYear()&&d.getMonth()===nowD.getMonth()&&d.getDate()===nowD.getDate();
  var at=sameDay?hhmm:(d.getDate()+" "+["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getMonth()]+" "+hhmm);
  var rem=dl-Date.now();
  if(rem>30*60*1000){
    var mins=Math.floor(rem/60000), hh=Math.floor(mins/60), mm=mins%60;
    var txt=(hh>0?hh+" နာရီ "+mm+" မိနစ်လို":mm+" မိနစ်လို")+" · အရောက် "+at;
    return {state:"ok",color:"#0f766e",text:txt,short:(hh>0?hh+" နာရီ "+mm+" မိနစ်လို":mm+" မိနစ်လို")};
  }
  if(rem>0){
    var left=Math.ceil(rem/60000);
    return {state:"near",color:"#b45309",text:"အချိန်နီးပြီ · "+left+" မိနစ်လို · အရောက် "+at,short:"အချိန်နီးပြီ · "+left+" မိနစ်လို"};
  }
  var over=Math.ceil(-rem/60000), oh=Math.floor(over/60), om=over%60;
  // Overdue by a day or more: show days, e.g. "၁ ရက် ၁၇ နာရီ
  // ကျော်သွားပြီ" instead of "၄၁ နာရီ ကျော်သွားပြီ".
  var od=Math.floor(oh/24), orh=oh%24, overTxt;
  if(od>0)overTxt=od+" ရက်"+(orh>0?" "+orh+" နာရီ":"")+(om>0?" "+om+" မိနစ်":"");
  else if(oh>0)overTxt=oh+" နာရီ"+(om>0?" "+om+" မိနစ်":"");
  else overTxt=om+" မိနစ်";
  return {state:"late",color:"#dc2626",text:"နောက်ကျနေပြီ · အရောက် "+at+" · "+overTxt+" ကျော်သွားပြီ",short:"နောက်ကျနေပြီ"};
}
// Full countdown line for the my-orders hero card ("" when it does
// not apply).
export function deadlineLine(o){
  var d=deadlineInfo(o);
  if(!d)return "";
  return '<p style="font-size:13px;font-weight:700;color:'+d.color+'">'+d.text+'</p>';
}
// Trial + plans: every biker gets 14 days free from account creation.
// New accounts get subExpiry set to the trial end at registration;
// older accounts whose subExpiry is still 0 get the trial from their
// created_at. A paid subscription (subExpiry beyond the trial) is
// never shortened by the trial. Plans: 7 days = 5,000 kyat,
// 30 days = 15,000 kyat.
export function trialUntil(u){return (u.createdAt?new Date(u.createdAt).getTime():0)+14*DAY;}
export function subEndTs(u){return Math.max(u.subExpiry||0,trialUntil(u));}
export function isSubActive(u){return subEndTs(u)>Date.now()}
export function onTrial(u){return isSubActive(u)&&(u.subExpiry||0)<=trialUntil(u)+DAY;}
export function trialDaysLeft(u){return Math.max(0,Math.ceil((subEndTs(u)-Date.now())/DAY));}
export function subLabel(u){
  if(!isSubActive(u))return "\u26a0\ufe0f Expired";
  if(onTrial(u))return "\ud83c\udf81 \u1021\u1001\u1019\u1005\u1039\u1000\u103a \u1005\u1005\u1039\u1019\u1030\u1038\u101e\u100a\u103a\u100a\u1031\u1014\u100a\u103a\u1015\u1039\u100a\u103a — "+trialDaysLeft(u)+" \u101b\u1000\u103a \u1000\u103b\u1014\u103a\u1015\u102b\u1006\u103a\u1015\u102b ("+fmtDate(subEndTs(u))+")";
  return "\u2705 Active ("+fmtDate(subEndTs(u))+")";
}
export function activeBikerOrders(){
  var u=cur();
  if(!u||u.role!=="biker")return [];
  return orders().filter(function(o){
    return o.bikerId===u.id&&(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up");
  });
}
export function liveAgeText(ts){
  if(!ts)return "";
  var s=Math.max(0,Math.round((Date.now()-new Date(ts).getTime())/1000));
  if(s<60)return "⏱️ Biker တည်နေရာ: "+s+" စက္ကန့်အကြာက";
  return "⏱️ Biker တည်နေရာ: "+Math.floor(s/60)+" မိနစ်အကြာက";
}
export function pushLiveLoc(){
  var u=cur();
  if(!u||u.role!=="biker"||!liveLoc||livePushPaused)return;
  var act=activeBikerOrders();
  if(!act.length)return;
  var now=new Date().toISOString();
  lastPushAt=Date.now();lastPushLatLng={lat:liveLoc.lat,lng:liveLoc.lng};
  act.forEach(function(o){
    o.bikerLat=liveLoc.lat;o.bikerLng=liveLoc.lng;o.bikerLocAt=now;
    if(sb){
      try{
        sb.from("orders").update({biker_lat:liveLoc.lat,biker_lng:liveLoc.lng,biker_loc_at:now}).eq("id",o.id).then(function(){},function(){});
      }catch(e){}
    }
  });
  saveOrders(orders());
}
export function manageLivePush(){
  var u=cur();
  var need=!!(u&&u.role==="biker"&&!livePushPaused&&activeBikerOrders().length>0);
  if(need&&liveWatchId==null&&navigator.geolocation){
    try{
      liveWatchId=navigator.geolocation.watchPosition(function(pos){
        liveLoc={lat:pos.coords.latitude,lng:pos.coords.longitude,at:Date.now()};
        var now=Date.now();
        if(now-lastPushAt>15000||!lastPushLatLng||calcRoadKm(lastPushLatLng.lat,lastPushLatLng.lng,liveLoc.lat,liveLoc.lng)>0.05)pushLiveLoc();
      },function(){},{enableHighAccuracy:true,maximumAge:5000,timeout:10000});
      livePushTimer=setInterval(function(){if(liveLoc)pushLiveLoc();},15000);
    }catch(e){}
  }else if(!need&&liveWatchId!=null){
    try{navigator.geolocation.clearWatch(liveWatchId);}catch(e){}
    liveWatchId=null;
    if(livePushTimer){clearInterval(livePushTimer);livePushTimer=null;}
  }
}
export var orderPins={};
export function genPin(){
  try{
    var a=new Uint32Array(1);
    crypto.getRandomValues(a);
    return String(1000+(a[0]%9000));
  }catch(e){ return String(Math.floor(1000+Math.random()*9000)); }
}
export async function saveOrderPin(orderId,pin){
  orderPins[orderId]=pin;
  if(!sb)return;
  try{await sb.from("order_pins").insert({order_id:orderId,pin:pin});}catch(e){}
}
export async function syncOrderPins(){
  if(!sb)return;
  try{
    var r=await sb.from("order_pins").select("order_id,pin");
    if(!r.error&&Array.isArray(r.data)){
      r.data.forEach(function(x){if(x.order_id&&x.pin)orderPins[x.order_id]=String(x.pin);});
    }
  }catch(e){}
}
// G-12 (2026-12-18): fail closed. Returns true (PIN ok), false
// (wrong PIN / locked), "offline" (provably no connection — the
// documented tradeoff: let the biker finish, server still gates
// on sync), or "error" (online but the check could not run —
// caller must NOT deliver). Previously any error returned true.
export async function verifyDeliveryPin(oid,pin){
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return "offline";
  if(!sb)return "error";
  try{
    var r=await sb.rpc("verify_delivery_pin",{p_order_id:oid,p_pin:pin||""});
    if(r&&r.error)return "error";
    return r.data===true;
  }catch(e){
    return (typeof navigator!=="undefined"&&navigator.onLine===false)?"offline":"error";
  }
}
// Hero-card helpers (biker design 1 / shop design A): 4-step timeline.
export var HERO_STEP_LABELS=["လက်ခံပြီး","ဆိုင်ရောက်","ပစ္စည်းယူပြီး","ပို့ပြီး"];
export function heroTimeline(o){
  var idx=HERO_STEPS.indexOf(o.status);
  if(idx<0)return "";
  var h='<div class="hero-tl">';
  HERO_STEPS.forEach(function(s,i){
    var cls=i<idx?" done":(i===idx?" now":"");
    h+='<div class="hero-step'+cls+'"><div class="dot">'+(i<idx?"✓":(i+1))+'</div><p>'+HERO_STEP_LABELS[i]+'</p></div>';
  });
  return h+'</div>';
}
export function heroAmounts(o){
  var t=payType(o);
  if(t==="prepaid_all")return '<div class="hero-amt"><div><div class="l">ပစ္စည်းဖိုး (ရပြီး)</div><div class="v">'+n(o.itemPrice)+'</div></div><div><div class="l">ပို့ခ — ဆိုင်က ကြိုပေး</div><div class="v">'+n(o.deliveryFee)+'</div></div><div class="tot"><div class="l">Customer ထပ်ပေးရန်</div><div class="v big">0 ကျပ်</div></div></div>';
  if(t==="prepaid_item")return '<div class="hero-amt"><div><div class="l">ပစ္စည်းဖိုး (ရပြီး)</div><div class="v">'+n(o.itemPrice)+'</div></div><div><div class="l">ပို့ခ 🔒</div><div class="v">'+n(o.deliveryFee)+'</div></div><div class="tot"><div class="l">Customer ဆီက ကောက်ရန် (ပို့ခ)</div><div class="v big">'+n(o.deliveryFee)+' ကျပ်</div></div></div>';
  return '<div class="hero-amt"><div><div class="l">ပစ္စည်းဖိုး</div><div class="v">'+n(o.itemPrice)+'</div></div><div><div class="l">ပို့ခ 🔒</div><div class="v">'+n(o.deliveryFee)+'</div></div><div class="tot"><div class="l">ကောက်ရန်</div><div class="v big">'+n(collectAmt(o))+' ကျပ်</div></div></div>';
}
// Weight surcharge (decided 2026-12-04): up to 4 kg free, then +500
// per kg over 4 kg (partial kg counts as a full kg, same ceil rule
// as the distance fee). The shop declares the kg; the biker verifies
// it at pickup (anti-lying rule A).
export function kgSizeLine(o){
  var kg=(o.weightKg!=null?Number(o.weightKg):0);
  var s=o.size||"";
  if(!kg&&!s)return "";
  var t='<p>⚖️ အလေးချိန်: <b>'+kg+' kg</b>';
  if(o.weightSurcharge>0)t+=' <span style="color:#92400e">(အပို +'+n(o.weightSurcharge)+' ကျပ်)</span>';
  if(s)t+=' · 📦 အရွယ်အစား: <b>'+escapeHtml(s)+'</b>';
  if(s==="ကြီး")t+=' <span style="color:#dc2626;font-weight:700">🚗 ကားလိုသည်</span>';
  return t+'</p>';
}
// ---- Biker UI declutter (2026-12-19, Htoo approved mockup) ----
// One screen, one job, mirroring the shop rebuild: board /
// my orders / earnings / profile are real separate screens;
// filter + notifications + subscription are full-screen pages
// with a back button. All existing functions preserved.
export function bikerGroupBucket(g){
  if(g.kind==="bulk"){
    if(g.legs.some(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";}))return "active";
    if(g.legs.some(function(l){return l.status==="delivered";}))return "done";
    return "returned";
  }
  var s=g.order.status;
  return s==="delivered"?"done":(s==="returned"||s==="cancelled")?"returned":"active";
}
function bikerHeader(u){
  return '<div class="header"><div style="display:flex;align-items:center;gap:10px;min-width:0">'
    +avatarHtml(u.selfiePhotoPath||u.selfiePhoto||"",u.name,42)
    +'<div style="min-width:0"><h1>'+escapeHtml(u.name)+'</h1><p><span class="id-chip">'+(u.codeId||"")+'</span> '
    +(u.isVerified?"✅ Delivery Partner":"⏳ Pending KYC")+'</p></div></div>'
    +'<button id="bell" style="background:none;font-size:20px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button></div>';
}
function bikerBackHeader(title){
  return '<div class="header"><button class="bikerBack" style="background:none;color:#fff;font-size:20px;padding:0 6px 0 0">←</button><div style="flex:1"><h1>'+title+'</h1></div></div>';
}
function bikerBottomNav(){
  return '<div class="bottom-nav">'
    +'<button class="'+(bikerTab==="available"?"active":"")+'" data-nav="avail">📦<br>ရနိုင်သော</button>'
    +'<button class="'+(bikerTab==="my"||bikerTab==="history"?"active":"")+'" data-nav="my">🛵<br>ကျွန်ုပ် အော်ဒါ</button>'
    +'<button class="'+(bikerTab==="earn"?"active":"")+'" data-nav="earn">💰<br>ဝင်ငွေ</button>'
    +'<button class="'+(bikerTab==="pixel"?"active":"")+'" data-nav="pixel">🎮<br>Pixel</button>'
    +'<button class="'+(bikerTab==="profile"?"active":"")+'" data-nav="profile">👤<br>ပရိုဖိုင်</button>'
    +'</div>';
}
function moneyBoxes(fee,prepay,feeLabel){
  return '<div style="display:flex;gap:8px;text-align:center;margin:10px 0">'
    +'<div style="flex:1;background:#f0fdf4;border-radius:10px;padding:8px 0"><div style="font-size:11px;color:#15803d">'+feeLabel+'</div><b style="color:#15803d;font-size:16px">'+n(fee)+'</b></div>'
    +'<div style="flex:1;background:#fff7ed;border-radius:10px;padding:8px 0"><div style="font-size:11px;color:#9a3412">ကြိုရှင်း</div><b style="color:#9a3412;font-size:16px">'+n(prepay)+'</b></div></div>';
}
// Full detail card for one of my order groups (hero). Code moved
// unchanged from the pre-declutter my-orders hero.
function bikerGroupDetail(g){
  var h='';
  if(g.kind==="bulk"){
    var bg=g;
    var bDone=bulkDoneCount(bg.legs);
    var bFee=bg.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
    var bPre=bg.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
    var bAllAccepted=bg.legs.every(function(l){return l.status==="accepted";});
      h+='<div class="card" style="border-left:4px solid #2563eb"><div class="oc-top"><span class="badge" style="background:#dbeafe;color:#1e40af">📦 အစုလိုက် '+bg.legs.length+' ခု</span><span class="oc-id">'+bg.code+'</span></div><div class="oc-route">'+escapeHtml(bg.legs[0].shopName)+'</div><div class="oc-chips">'+bg.legs.map(function(l){return '<span class="oc-chip">'+escapeHtml(l.dropoffTownship)+'</span>';}).join("")+'</div>';
    h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
    bg.legs.forEach(function(l){
      var legUnlocked=(l.status==="arrived_shop"||l.status==="picked_up"||l.status==="delivered"||l.status==="returned");
      h+='<p>'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+(legUnlocked&&l.customerName?' · '+escapeHtml(l.customerName):'')+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(l.customerPhone&&legUnlocked?' · <a href="tel:'+escapeHtml(l.customerPhone)+'" style="color:var(--primary);font-weight:700">'+escapeHtml(l.customerPhone)+'</a>':'')+'</p>';
      if(l.status==="arrived_shop")h+='<p><button class="btn-sm btn-purple bproof" data-id="'+l.id+'" data-s="picked_up" data-title="📸 ပစ္စည်းယူပြီး ဓာတ်ပုံတင်ရန်" style="padding:8px 10px;font-size:12px">📷 ဓာတ်ပုံဖြင့် ပစ္စည်းယူမည်</button> <button class="btn-sm btn-gray bbc" data-id="'+l.id+'" style="padding:8px 10px;font-size:12px">ပစ္စည်းမရှိ၍ ပယ်ဖျက်</button></p>';
      if(l.status==="picked_up")h+='<p><button class="btn-sm btn-green bproof" data-id="'+l.id+'" data-s="delivered" data-title="📸 ပို့ပြီးကြောင်း ဓာတ်ပုံတင်ရန်" style="padding:8px 10px;font-size:12px">📷 ဓာတ်ပုံဖြင့် ပို့ပြီးအတည်ပြုမည်</button> <button class="btn-sm btn-red bbr" data-id="'+l.id+'" style="padding:8px 10px;font-size:12px">Customer မယူ၍ ဆိုင်ပြန်အမ်း</button></p>';
    });
    h+='</div>';
    h+=moneyBoxes(bFee,bPre,"ပို့ခ ရမည် 🔒");
    h+='<div class="oc-row"><span>✅ ပို့ပြီး</span><b>'+bDone+' / '+bg.legs.length+'</b></div><p class="oc-meta">⚖️ စုစုပေါင်း '+(Math.round(bulkTotalKg(bg)*10)/10)+' kg'+(bulkCarNeeded(bg)?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+(bg.deadline?' · 📅 '+fmtDate(new Date(bg.deadline+"T00:00:00").getTime())+' နောက်ဆုံးထား':'')+'</p>';
    if(bAllAccepted)h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm btn-indigo bBulkArrived" data-code="'+bg.code+'" style="padding:10px 12px;font-size:13px">ဆိုင်ရောက်ပြီး ('+bg.legs.length+' ခု လုံး)</button><button class="btn-sm btn-blue bRoute" data-id="'+bg.legs[0].id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button></div>';
    else if(bg.legs.some(function(l){return l.status==="arrived_shop"||l.status==="picked_up";}))h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm btn-blue bRoute" data-id="'+bg.legs[0].id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button></div>';
    h+='</div>';
  }else{
  var o=g.order;
  var stepIdx=HERO_STEPS.indexOf(o.status);
  var heroTitle=(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")?"🚚 အခု ပို့နေဆဲ":"📌 အော်ဒါ အသေးစိတ်";
  var gmapPu=o.puLat?'https://www.google.com/maps/search/?api=1&query='+o.puLat+','+o.puLng:'';
  var gmapDo=o.doLat?'https://www.google.com/maps/search/?api=1&query='+o.doLat+','+o.doLng:'';
  h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin-bottom:8px">'+heroTitle+'</div>';
  h+='<div class="card" style="overflow:hidden"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">'+(stepIdx>=0?sl(o.status)+' · အဆင့် '+(stepIdx+1)+'/4':sl(o.status))+' '+payBadge(o)+'</div><p class="oid" style="margin-top:2px;display:flex;align-items:center;gap:6px">'+shopAvatar(o)+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p></div>';
  h+=heroTimeline(o);
  h+=heroAmounts(o);
  h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
  h+=deadlineLine(o);
  h+=kgSizeLine(o);
  if(o.status==="accepted"){
    // Part 42 (Htoo): after accept, exact shop address + shop phone
    // show so the biker can call "လာနေပြီ" and ask the exact place.
    h+='<p style="color:#3730a3;font-weight:500">📍 Pick-up: '+escapeHtml(o.pickupTownship)+(o.pickupAddress?' · '+escapeHtml(o.pickupAddress):'')+'</p>';
    if(o.shopPhone)h+='<p>📞 ဆိုင်ဖုန်း: <a href="tel:'+escapeHtml(o.shopPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.shopPhone)+'</a> <span style="font-size:11px;color:#6b7280">(လာနေပြီလို့ ဆက်ပြောပါ)</span></p>';
    if(o.shopOwnerName)h+='<p style="font-size:12px;color:#4b5563">ဆိုင်ရှင်: '+escapeHtml(o.shopOwnerName)+'</p>';
    if(gmapPu)h+='<p><a href="'+gmapPu+'" target="_blank" style="color:#2563eb;font-size:12px;text-decoration:underline">🗺️ Google Maps ဖြင့် ဆိုင်နေရာကြည့်ရန်</a></p>';
    h+='<p style="font-size:12px;color:#6b7280">Customer နာမည်/ဖုန်းက ဆိုင်ရောက်မှ ပေါ်မည်</p>';
  }
  else if(o.status==="arrived_shop"){
    h+='<p style="color:#3730a3;font-weight:500">📍 Pick-up: '+escapeHtml(o.pickupTownship)+' · '+escapeHtml(o.pickupAddress)+'</p>';
    if(o.shopPhone)h+='<p>📞 ဆိုင်ဖုန်း: <a href="tel:'+escapeHtml(o.shopPhone)+'" style="color:var(--primary);font-weight:700">'+escapeHtml(o.shopPhone)+'</a></p>';
    if(payType(o)==="prepaid_all")h+='<p style="background:#ecfdf5;padding:8px;border-radius:8px;font-size:12px;margin-top:6px">💰 ဆိုင်က ပို့ခ '+n(o.deliveryFee)+' ကျပ် ကြိုပေးမယ် — ကြိုရှင်း မလိုပါ၊ Customer ဆီက ငွေ ကောက်စရာ မရှိပါ</p>';
    else if(payType(o)==="prepaid_item")h+='<p style="background:#fff7ed;padding:8px;border-radius:8px;font-size:12px;margin-top:6px">💰 ကြိုရှင်း မလိုပါ — Customer ဆီက ပို့ခ '+n(o.deliveryFee)+' ကျပ် ပဲ ကောက်ပါ</p>';
    else h+='<p style="background:#ecfdf5;padding:8px;border-radius:8px;font-size:12px;margin-top:6px">💰 ဆိုင်ရှင်နှင့် တိုက်ရိုက် ငွေရှင်းပြီး ပစ္စည်းယူပါ</p>';
    if(gmapPu)h+='<p><a href="'+gmapPu+'" target="_blank" style="color:#2563eb;font-size:12px;text-decoration:underline">🗺️ Google Maps ဖြင့် ဆိုင်နေရာကြည့်ရန်</a></p>';
    // Part 42: customer name/phone/exact address unlock at arrived.
    if(o.customerName||o.customerPhone)h+='<p style="color:#2563eb;font-weight:600">📞 Customer: '+escapeHtml(o.customerName)+(o.customerPhone?' · <a href="tel:'+escapeHtml(o.customerPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.customerPhone)+'</a>':'')+'</p>';
    if(o.dropoffAddress)h+='<p style="color:#6b21a8;font-weight:500">📍 Drop-off: '+escapeHtml(o.dropoffTownship)+' · '+escapeHtml(o.dropoffAddress)+'</p>';
  }
  else if(o.status==="picked_up"||o.status==="delivered"||o.status==="returned"){
    h+='<p style="color:#6b21a8;font-weight:500">📍 Drop-off: '+escapeHtml(o.dropoffTownship)+' · '+escapeHtml(o.dropoffAddress)+'</p>';
    h+='<p style="color:#2563eb;font-weight:600">📞 Customer: '+escapeHtml(o.customerName)+' · <a href="tel:'+escapeHtml(o.customerPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.customerPhone)+'</a></p>';
    if(gmapDo)h+='<p><a href="'+gmapDo+'" target="_blank" style="color:#2563eb;font-size:12px;text-decoration:underline">🗺️ Google Maps ဖြင့် ပို့ရမည့်နေရာကြည့်ရန်</a></p>';
  }
  else h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+'</p>';
  h+='</div>';
  h+=renderPhotoStrip(o);
  h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap">';
  if(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")h+='<button class="btn-sm btn-blue bRoute" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button>';
  if(o.status==="accepted"){
    h+='<button class="btn-sm btn-indigo bs" data-id="'+o.id+'" data-s="arrived_shop" style="padding:10px 12px;font-size:13px">ဆိုင်ရောက်ပြီး</button>';
    h+='<button class="btn-sm btn-gray bbc" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">အော်ဒါပြန်လွှတ်မည်</button>';
  }
  if(o.status==="arrived_shop"){
    h+='<button class="btn-sm btn-purple bproof" data-id="'+o.id+'" data-s="picked_up" data-title="📸 ပစ္စည်းယူပြီး ဓာတ်ပုံတင်ရန်" style="padding:10px 12px;font-size:13px">📷 ဓာတ်ပုံဖြင့် ပစ္စည်းယူမည်</button>';
    h+='<button class="btn-sm btn-gray bbc" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">ပစ္စည်းမရှိ၍ ပယ်ဖျက်</button>';
  }
  if(o.status==="picked_up"){
    h+='<button class="btn-sm btn-green bproof" data-id="'+o.id+'" data-s="delivered" data-title="📸 ပို့ပြီးကြောင်း ဓာတ်ပုံတင်ရန်" style="padding:10px 12px;font-size:13px">📷 ဓာတ်ပုံဖြင့် ပို့ပြီးအတည်ပြုမည်</button>';
    h+='<button class="btn-sm btn-red bbr" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">Customer မယူ၍ ဆိုင်ပြန်အမ်း</button>';
  }
  h+='</div></div>';
  } // end single-order hero else
  // Dispute filing used to live on the history tab; it now sits on
  // the delivered/returned detail card (same .openDisp binding).
  if(g.kind==="same"&&(g.order.status==="delivered"||g.order.status==="returned"||g.order.status==="cancelled")){
    h+='<button class="btn-sm btn-red openDisp" data-id="'+g.order.id+'" style="margin:-4px 0 12px">Dispute တင်မည်</button>';
  }
  return h;
}
function bikerGroupRow(g){
  var bk=bikerGroupBucket(g);
  var bc=bk==="done"?"#16a34a":bk==="returned"?"#9ca3af":"#ea580c";
  if(g.kind==="bulk"){
    var d2=bulkDoneCount(g.legs);
    var f2=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
    return '<div class="mini-row bulkPick" data-code="'+g.code+'" style="border-left:4px solid '+(bk==="done"?"#16a34a":"#2563eb")+(bk==="done"?';background:#f0fdf4':'')+'"><div><div class="t1">📦 '+g.code+' · BULK '+g.legs.length+' ခု</div><div class="t2">ပို့ပြီး '+d2+'/'+g.legs.length+' · ပို့ခ '+n(f2)+' ကျပ် · '+escapeHtml(g.legs.map(function(l){return l.dropoffTownship;}).join("၊ "))+'</div></div><span class="badge badge-'+bulkGroupStatus(g)+'">'+(bk==="done"?'✅ ပို့ပြီး':sl(bulkGroupStatus(g)))+'</span></div>';
  }
  var x=g.order;
  var dc=deadlineInfo(x);
  var when=(x.status==="delivered"&&x.deliveredAt)?' · '+fmtDate(new Date(x.deliveredAt).getTime())+' '+new Date(x.deliveredAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' ရောက်':'';
  return '<div class="mini-row heroPick" data-id="'+x.id+'" style="border-left:4px solid '+bc+(bk==="done"?';background:#f0fdf4':'')+'"><div><div class="t1">'+x.id+' · '+escapeHtml(x.shopName)+'</div><div class="t2">'+escapeHtml(x.pickupTownship)+' → '+escapeHtml(x.dropoffTownship)+' · ပို့ခ '+n(x.deliveryFee)+' ကျပ်'+when+(dc?' · <span style="color:'+dc.color+';font-weight:700">'+dc.short+'</span>':'')+'</div></div><span class="badge badge-'+x.status+'">'+(x.status==="delivered"?'✅ ပို့ပြီး':sl(x.status))+'</span></div>';
}
export function rBiker(u){
  var all=orders(),my=all.filter(function(o){return o.bikerId===u.id});
  var avAll=all.filter(function(o){return o.status==="pending";});
  var avGroups=shopGroups(avAll).filter(function(g){
    if(g.kind==="same")return !(g.order.size==="ကြီး"&&u.vehicle!=="ကား");
    return !bulkCarNeeded(g)||u.vehicle==="ကား";
  });
  var subOk=isSubActive(u);
  var h='';

  // Full-screen filter page: home township + pickup township.
  if(bikerTab==="filter"){
    h+=bikerBackHeader("⚙ စစ်ထုတ်ရန်")+'<div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
    h+='<div class="card"><div class="form-group"><label>🏠 အိမ်မြို့နယ်</label><select id="homeTw"><option value="">— ရွေးပါ —</option>'
      +TS_DATA.map(function(t){return '<option value="'+escapeHtml(t.name)+'"'+(u.homeTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>';}).join("")+'</select>'
      +'<p style="font-size:11px;color:#6b7280;margin-top:4px">[🏠 အိမ်နား] chip နဲ့ အိမ်မြို့နယ်က အော်ဒါတွေ စစ်ကြည့်နိုင်တယ်</p></div>';
    h+='<div class="form-group"><label>🟢 Pickup မြို့နယ်</label><select id="bAvailTw"><option value="all">မြို့နယ်အားလုံး (pickup)</option>'
      +TS_DATA.map(function(t){return '<option value="'+escapeHtml(t.name)+'"'+(bikerAvailTw===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>';}).join("")+'</select></div>';
    h+='<button class="btn btn-orange bikerBack" style="width:100%">အသုံးပြုမည်</button></div>';
    return h+'</div>';
  }
  if(bikerTab==="notif"){
    h+=bikerBackHeader("🔔 အကြောင်းကြားချက်များ")+'<div class="container">';
    var nlist=notifs().filter(function(x){return x.role==="biker"});
    if(nlist.length===0)h+='<div class="card empty">အကြောင်းကြားချက် မရှိသေးပါ</div>';
    else nlist.forEach(function(x){
      h+='<div class="card" style="margin-bottom:8px;opacity:'+(x.read?0.6:1)+'"><p style="font-weight:600">'+escapeHtml(x.title)+'</p><p style="font-size:13px;color:#4b5563">'+escapeHtml(x.body)+'</p><p style="font-size:11px;color:#9ca3af">'+new Date(x.createdAt).toLocaleString()+'</p></div>';
    });
    return h+'</div>';
  }
  if(bikerTab==="sub"){
    h+=bikerBackHeader("💳 Subscription")+'<div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  var subOk=isSubActive(u);
  h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">Subscription အခြေအနေ</h3>';
  h+='<p style="font-size:14px">ကုန်ဆုံးရက်: <b>'+(subEndTs(u)?fmtDate(subEndTs(u)):"မရှိ")+'</b></p>';
  h+='<p style="margin-top:6px;color:'+(subOk?"#16a34a":"#dc2626")+';font-weight:600">'+subLabel(u)+'</p></div>';

  h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">သက်တမ်းတိုးရန်</h3>';
  h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">KPay / Wave ဖြင့် ငွေလွှဲပြီး နောက်ဆုံး ၄ လုံး ထည့်ပါ။ Admin အတည်ပြုမှ သက်တမ်းတိုးမည်။</p>';
  h+='<div class="form-group"><label>လက်ခံမည့် နံပါတ်</label><p style="font-weight:700;font-size:16px;color:var(--primary)">09796060769</p><p style="font-size:12px;color:#6b7280">Linn Htoo Naing</p></div>';
  h+='<div class="form-group"><label>ငွေပမာဏ (ကျပ်)</label><input id="subAmt" type="number" value="5000" placeholder="ဥပမာ 5000"></div>';
  h+='<div class="form-group"><label>လွှဲငွေ နောက်ဆုံး ၄ လုံး</label><input id="subLast4" type="text" maxlength="4" placeholder="XXXX"></div>';
  h+='<div class="form-group"><label>အမျိုးအစား</label><select id="subType"><option value="7">အပတ်စဉ် (၇ ရက်) - 5,000</option><option value="30">လစဉ် (၃၀ ရက်) - 15,000</option></select></div>';
  h+='<button class="btn btn-blue" id="submitSubReq">ငွေလွှဲ အတည်ပြုရန် တင်မည်</button></div>';

  var myReqs=subReqs().filter(function(r){return r.bikerId===u.id});
  h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">တင်ထားသော တောင်းဆိုမှု</h3>';
  if(myReqs.length===0)h+='<p style="color:#9ca3af;font-size:13px">မရှိသေးပါ</p>';
  else myReqs.forEach(function(r){
    var st=r.status==="approved"?"✅ အတည်ပြုပြီး":(r.status==="rejected"?"❌ ငြင်းပယ်":"⏳ စောင့်ဆိုင်းဆဲ");
    h+='<div class="tx-row"><div><p>'+r.days+' ရက် · '+n(r.amount)+' ကျပ် · နောက် ၄ လုံး: '+escapeHtml(r.last4)+'</p><p style="font-size:11px;color:#9ca3af">'+new Date(r.createdAt).toLocaleString()+'</p></div><span>'+st+'</span></div>';
  });
  h+='</div>';
    return h+'</div>';
  }

  h+=bikerHeader(u)+'<div class="container">';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  if(u.isSuspended){
    h+='<div class="sub-banner sub-exp"><span>🚫 သင့်အကောင့်ကို Admin မှ ယာယီ ရပ်ဆိုင်းထားပါသည်</span></div>';
  }else if(!u.isVerified){
    h+='<div class="sub-banner sub-exp"><span>⚠️ Admin မှ NRC/Selfie/Gmail Verify မလုပ်ရသေးပါ</span></div>';
  } else if(!subOk){
    h+='<div class="sub-banner sub-exp"><span>⚠️ Subscription သက်တမ်းကုန်ဆုံးနေပါသည်</span><button class="btn-sm btn-red goSub">သက်တမ်းတိုးရန်</button></div>';
  } else if(onTrial(u)){
    var tl=trialDaysLeft(u);
    if(tl<=3){
      h+='<div class="sub-banner" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a"><span>🎁 အခမဲ့ စမ်းသုံးနေသည် — '+tl+' ရက် ကျန်ပါတယ် (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span><button class="btn-sm btn-red goSub">သက်တမ်းတိုးရန်</button></div>';
    }else{
      h+='<div class="sub-banner sub-ok"><span>🎁 အခမဲ့ စမ်းသုံးနေသည် — '+tl+' ရက် ကျန်ပါတယ် (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span></div>';
    }
  } else {
    h+='<div class="sub-banner sub-ok"><span>✅ Subscription Active (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span></div>';
  }
  var cr=cancelRate(u);
  if(cr>=20){
    h+='<div class="sub-banner sub-exp"><span>⚠️ Cancel Rate '+cr+'% (20% ကျော်) — အော်ဒါ လက်ခံခွင့် ယာယီ ရပ်ဆိုင်း</span></div>';
  }else if(cr>=10){
    h+='<div class="sub-banner" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a"><span>⚠️ Cancel Rate '+cr+'% — သတိထားပါ</span></div>';
  }
  if(bikerTab==="my"||bikerTab==="history"){
    var myActive=my.filter(function(o){return o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up"});
    var myGroups=shopGroups(my);
    var myHeroGroup=myGroups.find(function(g){return (g.kind==="same"&&g.order.id===heroOrderId)||(g.kind==="bulk"&&g.code===heroOrderId);})
      ||myGroups.find(function(g){return bikerGroupBucket(g)==="active";})
      ||null;
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">ကျွန်ုပ် အော်ဒါများ</h2>';
    if(myActive.length>0){
      if(livePushPaused)h+='<div class="livebar paused"><span>⏸️ တည်နေရာ ပို့တာ ရပ်ထားသည်</span><button class="btn-sm btn-green" id="liveToggle">▶️ ပြန်ပို့မည်</button></div>';
      else h+='<div class="livebar"><span>● 📍 Live တည်နေရာ ပို့နေသည် — ပို့ဆောင်နေချိန်သာ</span><button class="btn-sm btn-gray" id="liveToggle">⏸️ ရပ်ရန်</button></div>';
    }
    if(my.length===0)h+='<div class="card empty">အော်ဒါ မရှိပါ</div>';
    else{
      var sections=[["active","🚚 ပို့နေဆဲ","#ea580c"],["done","✅ ပို့ပြီး","#15803d"],["returned","↩ ပြန်လာ / ပယ်ဖျက်","#6b7280"]];
      sections.forEach(function(sec){
        var list=myGroups.filter(function(g){return bikerGroupBucket(g)===sec[0];});
        if(list.length===0)return;
        h+='<h3 style="font-weight:700;font-size:14px;color:'+sec[2]+';margin:12px 0 8px">'+sec[1]+' ('+list.length+')</h3>';
        list.forEach(function(g){ h+=(g===myHeroGroup)?bikerGroupDetail(g):bikerGroupRow(g); });
      });
    }
  }else if(bikerTab==="pixel"){
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">🎮 Pixel Map — အော်ဒါ ရှိရာမြို့နယ်များ</h2>';
    h+=pixelMapHtml({role:"biker",user:u});
  }else if(bikerTab==="earn"){
    var delivered=my.filter(function(o){return o.status==="delivered";})
      .sort(function(a,b){return new Date(b.deliveredAt||b.createdAt||0)-new Date(a.deliveredAt||a.createdAt||0);});
    var now=new Date(), dayStart=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
    var dow=(now.getDay()+6)%7, weekStart=dayStart-dow*86400000;
    var sumToday=0,sumWeek=0,sumTotal=0;
    delivered.forEach(function(o){
      var t=new Date(o.deliveredAt||o.createdAt||0).getTime(), f=Number(o.deliveryFee||0);
      sumTotal+=f; if(t>=weekStart)sumWeek+=f; if(t>=dayStart)sumToday+=f;
    });
    h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">ဝင်ငွေ မှတ်တမ်း</h2>';
    h+='<div style="display:flex;gap:8px;margin-bottom:12px"><div class="stat" style="flex:1"><p class="num" style="font-size:18px">'+n(sumToday)+'</p><p class="lbl">ဒီနေ့</p></div><div class="stat" style="flex:1"><p class="num" style="font-size:18px">'+n(sumWeek)+'</p><p class="lbl">ဒီအပတ်</p></div><div class="stat" style="flex:1"><p class="num" style="font-size:18px;color:#15803d">'+n(sumTotal)+'</p><p class="lbl">စုစုပေါင်း</p></div></div>';
    if(delivered.length===0)h+='<div class="card empty">ပို့ပြီး အော်ဒါ မရှိသေးပါ</div>';
    else delivered.forEach(function(o){
      var t=o.deliveredAt||o.createdAt;
      h+='<div class="card" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:center"><div><p style="font-weight:600;font-size:13px">'+o.id+' ပို့ခ</p><p style="font-size:11px;color:#9ca3af">'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+(t?' · '+fmtDate(new Date(t).getTime())+' '+new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'')+'</p></div><b style="color:#15803d">+'+n(o.deliveryFee)+'</b></div></div>';
    });
  }else if(bikerTab==="profile"){
    h+='<div class="card" style="text-align:center;padding:20px 14px">'+avatarHtml(u.selfiePhotoPath||u.selfiePhoto||"",u.name,84);
    h+='<div style="margin-top:10px"><label for="selfieFile" style="display:inline-block;background:#0f766e;color:#fff;border-radius:999px;padding:8px 18px;font-size:13px;font-weight:700;cursor:pointer">📷 Selfie ပုံ ပြောင်းရန်</label><input type="file" id="selfieFile" accept="image/*" capture="user" style="display:none"><p style="font-size:11px;color:#6b7280;margin-top:6px">မျက်နှာပုံ အစစ်ပဲ တင်ပါ — တစ်ဖက်လူ မြင်ရမည်</p></div>';
    h+='<h2 style="font-weight:700;font-size:18px;margin-top:10px">'+escapeHtml(u.name)+'</h2>';
    h+='<p style="font-size:12px;color:#6b7280"><span class="id-chip">'+(u.codeId||"")+'</span> '+(u.isVerified?"✅ Delivery Partner":"⏳ Pending KYC")+' · ပြီးမြောက် '+(u.completedOrders||0)+' ကြောင်း</p>';
    if(u.phone)h+='<p style="font-size:13px;margin-top:6px">📞 '+escapeHtml(u.phone)+'</p>';
    if(u.vehicle)h+='<p style="font-size:13px">🛵 '+escapeHtml(u.vehicle)+'</p>';
    if(u.homeTownship)h+='<p style="font-size:13px">🏠 '+escapeHtml(u.homeTownship)+'</p>';
    h+='</div>';
    h+='<div class="card"><h3 style="font-weight:700;margin-bottom:6px">💳 Subscription</h3>';
    h+='<p style="color:'+(subOk?"#16a34a":"#dc2626")+';font-weight:600;font-size:14px">'+subLabel(u)+'</p>';
    h+='<button class="btn btn-orange goSub" style="width:100%;margin-top:10px">သက်တမ်း တိုးမည်</button></div>';
    h+='<div class="card" style="padding:4px 14px">';
    h+='<button type="button" class="openRateCard" style="display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #e5e7eb;padding:14px 0;font-size:15px;cursor:pointer">📋 ပို့ခဇယား</button>';
    h+='<button type="button" id="chgPw" style="display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #e5e7eb;padding:14px 0;font-size:15px;cursor:pointer">⚙ အကောင့် ဆက်တင် · စကားဝှက် ပြောင်းရန်</button>';
    h+='<button type="button" id="openTerms" style="display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #e5e7eb;padding:14px 0;font-size:15px;cursor:pointer">📜 စည်းကမ်းချက်များ</button>';
    h+='<button type="button" id="lo" style="display:block;width:100%;text-align:left;background:none;border:none;padding:14px 0;font-size:15px;color:#dc2626;cursor:pointer">🚪 ထွက်ရန်</button>';
    h+='</div>';
  }else{
    // Board (default "available")
    var unc=unreadCount("biker");
    if(unc>0){
      h+='<div class="card" id="availNotif" style="background:#fef2f2;border:1px solid #fecaca;cursor:pointer;margin-bottom:12px">'+
        '<p style="font-weight:700;color:#dc2626">🔔 အော်ဒါအသစ် '+unc+' ခု ရှိပါသည်</p>'+
        '<p style="font-size:12px;color:#991b1b">နှိပ်ပြီး ကြည့်ပါ</p></div>';
    }
    var act=activeBikerOrders();
    if(act.length>0){
      h+='<div class="card" id="activeAlert" style="background:#fff7ed;border:1px solid #fed7aa;border-left:5px solid #ea580c;cursor:pointer;margin-bottom:12px"><p style="font-weight:700;color:#9a3412">🚚 ပို့နေဆဲ အော်ဒါ ရှိတယ် — အဲဒါ ပြီးမှ နောက်တစ်ခု လက်ခံနိုင်မယ်</p><p style="font-size:12px;color:#9a3412;margin-top:2px">'+act[0].id+' · '+escapeHtml(act[0].pickupTownship)+' → '+escapeHtml(act[0].dropoffTownship)+' · နှိပ်ကြည့်ရန်</p></div>';
    }
    h+='<div style="display:flex;gap:6px;margin-bottom:10px;overflow-x:auto;padding-bottom:2px">'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="all"?" active":"")+'" data-chip="all" style="white-space:nowrap">အားလုံး</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="urgent"?" active":"")+'" data-chip="urgent" style="white-space:nowrap">⚡ အရေးပေါ်</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="bulk"?" active":"")+'" data-chip="bulk" style="white-space:nowrap">📦 အစုလိုက်</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="home"?" active":"")+'" data-chip="home" style="white-space:nowrap">🏠 အိမ်နား</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="nearby"?" active":"")+'" data-chip="nearby" style="white-space:nowrap">📍 အနီးအနား</button></div>';
    var avFiltered=avGroups.filter(function(g){
      if(bikerAvailChip==="urgent"&&g.kind!=="same")return false;
      if(bikerAvailChip==="bulk"&&g.kind!=="bulk")return false;
      if(bikerAvailChip==="home"&&u.homeTownship){
        var puTwH=g.kind==="same"?g.order.pickupTownship:(g.legs[0]?g.legs[0].pickupTownship:"");
        if(puTwH!==u.homeTownship)return false;
      }
      if(bikerAvailChip==="nearby"){
        if(!nearbyPos)return false;
        var dKm=nearbyDistOf(g);
        if(dKm==null||dKm>5)return false;
      }
      if(bikerAvailTw!=="all"){
        var puTw=g.kind==="same"?g.order.pickupTownship:(g.legs[0]?g.legs[0].pickupTownship:"");
        if(puTw!==bikerAvailTw)return false;
      }
      return true;
    });
    if(bikerAvailChip==="nearby"&&nearbyPos){
      avFiltered.sort(function(a,b){return nearbyDistOf(a)-nearbyDistOf(b);});
    }
    h+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span style="font-size:13px;color:#6b7280">ရနိုင်သော အော်ဒါ <b style="color:#111827">'+avFiltered.length+' ခု</b>'+(bikerAvailTw!=="all"?' · '+escapeHtml(bikerAvailTw):'')+'</span><button type="button" id="openFilter" style="font-size:12px;background:#fff;border:1px solid #e5e7eb;border-radius:999px;padding:6px 12px;cursor:pointer">⚙ စစ်ထုတ်ရန်</button></div>';
    if(avGroups.length===0)h+='<div class="card empty">လောလောဆယ် ရနိုင်သော အော်ဒါ မရှိပါ</div>';
    else if(avFiltered.length===0)h+='<div class="card empty">'+(bikerAvailChip==="nearby"?'၅ km အတွင်း အော်ဒါ မရှိသေးဘူး':(bikerAvailChip==="home"?'အိမ်မြို့နယ်'+(u.homeTownship?' ('+escapeHtml(u.homeTownship)+')':'')+' မှာ အော်ဒါ မရှိသေးဘူး':(bikerAvailTw!=="all"?'ဒီမြို့နယ်မှာ အော်ဒါ မရှိသေးဘူး':'ဒီအမျိုးအစား အော်ဒါ မရှိသေးပါ')))+'</div>';
    else avFiltered.forEach(function(g){
      if(g.kind==="same"){
        var o=g.order;
        var su=users().find(function(x){return x.id===o.shopId;})||counterpartCache[o.shopId];
        var puRest=[o.puWard,o.puStreet].filter(Boolean).join(" · ");
        var doRest=[o.doWard,o.doStreet].filter(Boolean).join(" · ");
        h+='<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div style="display:flex;align-items:center;gap:10px;min-width:0">'+shopAvatar(o,40)+'<div style="min-width:0"><p style="font-weight:700">'+escapeHtml(o.shopName)+'</p><p style="font-size:12px;color:#6b7280">'+(o.shopCodeId?o.shopCodeId:'')+(su?' · '+(su.tier==="trusted"?"⭐ Trusted":"New"):'')+'</p></div></div>';
        h+='<span style="background:#dcfce7;color:#15803d;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap">⚡ နေ့ချင်း</span>'+payBadge(o)+'</div>';
        h+='<div class="oc-leg"><span class="oc-pill" style="background:#dcfce7;color:#166534">ယူရန်</span><div><span class="tw">'+escapeHtml(o.pickupTownship)+'</span>'+(puRest?'<small>'+escapeHtml(puRest)+'</small>':'')+'</div></div>';
        h+='<div class="oc-leg"><span class="oc-pill" style="background:#ffedd5;color:#9a3412">ပို့ရန်</span><div><span class="tw">'+escapeHtml(o.dropoffTownship)+'</span><small>'+(doRest?escapeHtml(doRest)+' · ':'')+o.distanceKm+' km</small></div></div>';
        var nearKm=(bikerAvailChip==="nearby"&&nearbyPos)?pickupDistKm(o,nearbyPos):null;
        var isRet=isReturnRoute(o,u.homeTownship);
        if(nearKm!=null||isRet){
          h+='<p style="font-size:12px;font-weight:700;color:#1d4ed8;margin-top:8px">'+(nearKm!=null?'📍 ယူရမယ့်နေရာ ~'+nearKm+' km':'')+(isRet?returnBadgeHtml():'')+'</p>';
        }
        h+='<p class="oc-meta" style="margin-top:10px">⚖️ '+Number(o.weightKg||0)+' kg'+(o.size?' · 📦 '+escapeHtml(o.size):'')+(o.size==="ကြီး"?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+(o.weightSurcharge>0?' · <span style="color:#92400e">အပို +'+n(o.weightSurcharge)+' ကျပ်</span>':'')+' · ⏰ လက်ခံပြီး ၅ နာရီအတွင်း ပို့ရမယ်</p>';
        if(payType(o)==="prepaid_all"){
          h+=moneyBoxes(o.deliveryFee,0,"ပို့ခ ရမည် (ဆိုင်က ကြိုပေး)");
          h+='<p style="font-size:12px;font-weight:700;color:#166534;margin-bottom:6px">Customer ဆီက ငွေ ကောက်စရာ မရှိပါ</p>';
        }else if(payType(o)==="prepaid_item"){
          h+='<div style="display:flex;gap:8px;text-align:center;margin:10px 0"><div style="flex:1;background:#fff7ed;border-radius:10px;padding:8px 0"><div style="font-size:11px;color:#9a3412">ကြိုရှင်း</div><b style="color:#9a3412;font-size:16px">0</b></div><div style="flex:1;background:#fff7ed;border-radius:10px;padding:8px 0"><div style="font-size:11px;color:#9a3412">Customer ဆီက ကောက်ရန် (ပို့ခ)</div><b style="color:#c2410c;font-size:16px">'+n(o.deliveryFee)+'</b></div><div style="flex:1;background:#f0fdf4;border-radius:10px;padding:8px 0"><div style="font-size:11px;color:#15803d">ပို့ခ ရမည်</div><b style="color:#15803d;font-size:16px">'+n(o.deliveryFee)+'</b></div></div>';
          h+='<p style="font-size:12px;font-weight:700;color:#9a3412;margin-bottom:6px">ပစ္စည်းဖိုး ကောက်စရာ မရှိပါ — ပို့ခ '+n(o.deliveryFee)+' ကျပ် ပဲ ကောက်ပါ</p>';
        }else{
          h+=moneyBoxes(o.deliveryFee,o.itemPrice,"ပို့ခ ရမည် 🔒");
        }
        h+='<p style="font-size:11px;color:#9ca3af;margin-bottom:10px">လိပ်စာအတိအကျကို လက်ခံပြီးမှ တွေ့ရမည်</p>';
        h+='<button class="btn btn-orange ba" data-id="'+o.id+'" style="width:100%;font-size:16px;padding:14px">လက်ခံမည်</button></div>';
      }else{
        var bFee=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
        var bPre=g.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
        var bKg=bulkTotalKg(g),bCar=bulkCarNeeded(g);
        h+='<div class="card" style="border-left:4px solid #2563eb"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div style="display:flex;align-items:center;gap:10px;min-width:0">'+shopAvatar(g.legs[0],40)+'<div style="min-width:0"><p style="font-weight:700">'+escapeHtml(g.legs[0].shopName)+'</p><p style="font-size:12px;color:#6b7280">'+(g.legs[0].shopCodeId?g.legs[0].shopCodeId:'')+'</p></div></div>';
        h+='<span style="background:#dbeafe;color:#1e40af;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap">📦 အစုလိုက် '+g.legs.length+' ခု</span></div>';
        h+='<div class="oc-leg"><span class="oc-pill" style="background:#dcfce7;color:#166534">ယူရန်</span><div><span class="tw">'+escapeHtml(g.legs[0].pickupTownship)+'</span></div></div>';
        h+='<div class="oc-chips">'+g.legs.map(function(l){return '<span class="oc-chip">'+escapeHtml(l.dropoffTownship)+'</span>';}).join("")+'</div>';
        if(bikerAvailChip==="nearby"&&nearbyPos){
          var nearKmB=nearbyDistOf(g);
          if(nearKmB!=null)h+='<p style="font-size:12px;font-weight:700;color:#1d4ed8">📍 ယူရမယ့်နေရာ ~'+nearKmB+' km</p>';
        }
        h+=moneyBoxes(bFee,bPre,"ပို့ခ ရမည် 🔒");
        h+='<p class="oc-meta">⚖️ စုစုပေါင်း '+(Math.round(bKg*10)/10)+' kg'+(bCar?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+(g.deadline?' · 📅 '+fmtDate(new Date(g.deadline+"T00:00:00").getTime())+' နောက်ဆုံးထား':'')+'</p>';
        h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">မနက်ဖြန်/သန်ဘက်ခါ အရောက် · အကုန် တစ်ခါတည်း လက်ခံရမယ် · PIN မပါဘူး (ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်)</p>';
        h+='<button class="btn btn-orange bBulkAccept" data-code="'+g.code+'" style="width:100%;font-size:16px;padding:14px">အကုန် လက်ခံမည်</button></div>';
      }
    });
  }
  h+=bikerBottomNav();
  return h+'</div>';
}
