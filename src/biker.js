// EmerD delivery-partner side — dashboard render, accept and
// subscription rules, live location, the delivery PIN and the
// hero helpers. Step 5, extraction 7;
// Vite Step 3f: ES module. Nothing runs at load; everything
// runs when called.

import { DAY, TS_DATA } from './config.js';
import { calcRoadKm } from './pricing.js';
import { escapeHtml, fmtDate, n, renderPhotoStrip, sl, avatarHtml } from './utils.js';
import { cur, getStore, orders, saveOrders, sb, setStore, subReqs, unreadCount, users } from './db.js';
import { HERO_STEPS, bulkCarNeeded, bulkDoneCount, bulkGroupActive, bulkGroupStatus, bulkTotalKg, heroOrderId, shopGroups } from './shop.js';
import { bikerTab, isErr, msg, render, showMsg } from './main.js';

export var pinMode="dropoff";
export function setPinMode(v){ pinMode = v; }
// Shop-owner selfie avatar on order cards (2026-12-19).
export function shopAvatar(o,size){
  var su=users().find(function(x){return x.id===o.shopId;});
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
  return '<div class="hero-amt"><div><div class="l">ပစ္စည်းဖိုး</div><div class="v">'+n(o.itemPrice)+'</div></div><div><div class="l">ပို့ခ</div><div class="v">'+n(o.deliveryFee)+'</div></div><div><div class="l">ကောက်ရန်</div><div class="v big">'+n(o.totalAmount)+' ကျပ်</div></div></div><div style="text-align:center;font-size:11px;color:#065f46;background:#ecfdf5;padding:5px 0;border-top:1px solid #d1fae5">🔒 ပို့ခ သော့ခတ်ပြီး — တင်ချိန်က ဈေးအတိုင်း</div>';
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
export function rBiker(u){
  var all=orders(),av=all.filter(function(o){return o.status==="pending"&&!(o.size==="ကြီး"&&u.vehicle!=="ကား")}),my=all.filter(function(o){return o.bikerId===u.id});
var avAll=all.filter(function(o){return o.status==="pending";});
var avGroups=shopGroups(avAll).filter(function(g){
  if(g.kind==="same")return !(g.order.size==="ကြီး"&&u.vehicle!=="ကား");
  return !bulkCarNeeded(g)||u.vehicle==="ကား";
});
  var subOk=isSubActive(u);
  var h='<div class="header"><div style="display:flex;align-items:center;gap:10px">'+avatarHtml(u.selfiePhotoPath||u.selfiePhoto||"",u.name,40)+'<div><h1><span class="id-chip">'+(u.codeId||"")+'</span>'+escapeHtml(u.name)+(u.isVerified?" ✅":" ⏳")+'</h1><p>Delivery Partner</p></div></div><button id="bell" style="background:none;font-size:18px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button><button id="chgPw" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">စကားဝှက်</button><button id="lo" style="color:#dc2626;font-size:13px;background:none;font-weight:600">ထွက်ရန်</button></div><div class="container">';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';

  if(u.isSuspended){
    h+='<div class="sub-banner sub-exp"><span>🚫 သင့်အကောင့်ကို Admin မှ ယာယီ ရပ်ဆိုင်းထားပါသည်</span></div>';
  }else if(!u.isVerified){
    h+='<div class="sub-banner sub-exp"><span>⚠️ Admin မှ NRC/Selfie/Gmail Verify မလုပ်ရသေးပါ</span></div>';
  } else if(!subOk){
    h+='<div class="sub-banner sub-exp"><span>⚠️ Subscription သက်တမ်းကုန်ဆုံးနေပါသည်</span><button class="btn-sm btn-red" id="goSub">သက်တမ်းတိုးရန်</button></div>';
  } else if(onTrial(u)){
    var tl=trialDaysLeft(u);
    if(tl<=3){
      h+='<div class="sub-banner" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a"><span>🎁 အခမဲ့ စမ်းသုံးနေသည် — '+tl+' ရက် ကျန်ပါတယ် (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span><button class="btn-sm btn-red" id="goSub">သက်တမ်းတိုးရန်</button></div>';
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

  h+='<div class="tabs"><button class="tab'+(bikerTab==="available"?" active":"")+'" data-t="available">ရနိုင်သော အော်ဒါ ('+avGroups.length+')</button>';
  h+='<button class="tab'+(bikerTab==="my"?" active":"")+'" data-t="my">ကျွန်ုပ်၏ အော်ဒါ ('+my.length+')</button></div>';
  h+='<p style="text-align:right;margin:8px 2px 0"><button type="button" class="openRateCard" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📋 ပို့ခဇယား ကြည့်ရန် ›</button></p>';

  if(bikerTab==="available"){
    var unc=unreadCount("biker");
    if(unc>0){
      h+='<div class="card" id="availNotif" style="background:#fef2f2;border:1px solid #fecaca;cursor:pointer;margin-bottom:12px">'+
        '<p style="font-weight:700;color:#dc2626">🔔 အော်ဒါအသစ် '+unc+' ခု ရှိပါသည်</p>'+
        '<p style="font-size:12px;color:#991b1b">နှိပ်ပြီး ကြည့်ပါ</p></div>';
    }
    // One active order (2026-12-08): tell the biker up front when a
    // job is still in progress — new accepts are blocked until it is
    // delivered / returned / cancelled / released.
    if(activeBikerOrders().length>0){
      h+='<div class="card" style="background:#fffbeb;border:1px solid #fde68a;margin-bottom:12px"><p style="font-weight:700;color:#92400e">🚚 ပို့နေဆဲ အော်ဒါ ရှိတယ် — အဲဒါ ပြီးမှ နောက်တစ်ခု လက်ခံနိုင်မယ်</p></div>';
    }
    // #11: home township — the biker sets/changes it here (there is
    // no separate profile-edit screen); the [🏠 အိမ်နား] chip below
    // filters by it.
    h+='<div style="display:flex;align-items:center;gap:6px;margin-bottom:8px"><span style="font-size:13px;font-weight:700;white-space:nowrap">🏠 အိမ်မြို့နယ်:</span><select id="homeTw" style="flex:1;padding:8px;border-radius:8px;border:1px solid #e5e7eb"><option value="">— ရွေးပါ —</option>'
      +TS_DATA.map(function(t){return '<option value="'+escapeHtml(t.name)+'"'+(u.homeTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>';}).join("")+'</select></div>';
    // #7: filter UI (chips + pickup-township dropdown), remembered
    // in localStorage; count + empty state for the filtered list.
    // #11: [🏠 အိမ်နား] filters to the home township, [📍 အနီးအနား]
    // shows pickups within 5 km of the live position, nearest first.
    h+='<div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap">'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="all"?" active":"")+'" data-chip="all">အားလုံး</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="urgent"?" active":"")+'" data-chip="urgent">အရေးပေါ်</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="bulk"?" active":"")+'" data-chip="bulk">အစုလိုက်</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="home"?" active":"")+'" data-chip="home">🏠 အိမ်နား</button>'
      +'<button type="button" class="fchip bAvailChip'+(bikerAvailChip==="nearby"?" active":"")+'" data-chip="nearby">📍 အနီးအနား</button></div>';
    h+='<select id="bAvailTw" style="width:100%;padding:8px;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:8px"><option value="all">မြို့နယ်အားလုံး (pickup)</option>'
      +TS_DATA.map(function(t){return '<option value="'+escapeHtml(t.name)+'"'+(bikerAvailTw===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>';}).join("")+'</select>';
    var avFiltered=avGroups.filter(function(g){
      if(bikerAvailChip==="urgent"&&g.kind!=="same")return false;
      if(bikerAvailChip==="bulk"&&g.kind!=="bulk")return false;
      // #11: [🏠 အိမ်နား] — pickup township is the home township.
      // No home set means no filter here (the tap handler already
      // warns the biker); never default to a wrong township.
      if(bikerAvailChip==="home"&&u.homeTownship){
        var puTwH=g.kind==="same"?g.order.pickupTownship:(g.legs[0]?g.legs[0].pickupTownship:"");
        if(puTwH!==u.homeTownship)return false;
      }
      // #11: [📍 အနီးအနား] — pickup within 5 km of the live
      // position. Orders without pickup coordinates cannot be
      // ranked, so they are excluded from this view only (they
      // still appear under [အားလုံး]).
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
    // #11: nearby view sorts nearest first.
    if(bikerAvailChip==="nearby"&&nearbyPos){
      avFiltered.sort(function(a,b){return nearbyDistOf(a)-nearbyDistOf(b);});
    }
    h+='<p style="font-size:12px;color:#6b7280;margin:0 2px 8px">'+avFiltered.length+' ခု တွေ့တယ်</p>';
    if(avGroups.length===0)h+='<div class="card empty">လောလောဆယ် ရနိုင်သော အော်ဒါ မရှိပါ</div>';
    else if(avFiltered.length===0)h+='<div class="card empty">'+(bikerAvailChip==="nearby"?'၅ km အတွင်း အော်ဒါ မရှိသေးဘူး':(bikerAvailChip==="home"?'အိမ်မြို့နယ်'+(u.homeTownship?' ('+escapeHtml(u.homeTownship)+')':'')+' မှာ အော်ဒါ မရှိသေးဘူး':(bikerAvailTw!=="all"?'ဒီမြို့နယ်မှာ အော်ဒါ မရှိသေးဘူး':'ဒီအမျိုးအစား အော်ဒါ မရှိသေးပါ')))+'</div>';
    else avFiltered.forEach(function(g){
      if(g.kind==="same"){
        var o=g.order;
        h+='<div class="card"><div class="order-row"><div class="order-info"><p class="oid" style="display:flex;align-items:center;gap:6px">'+shopAvatar(o)+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p>';
        h+='<p>'+addrPill("ယူရန်","#dcfce7","#166534")+escapeHtml(boardAddrText(o,"pu"))+'</p>';
        h+='<p>'+addrPill("ပို့ရန်","#ffedd5","#9a3412")+escapeHtml(boardAddrText(o,"do"))+' (<b>'+o.distanceKm+' km</b>)</p>';
        // #11: nearby view shows the pickup distance; the return-route
        // badge is a hint only (never filters). It also shows on other
        // views when it happens to apply.
        var nearKm=(bikerAvailChip==="nearby"&&nearbyPos)?pickupDistKm(o,nearbyPos):null;
        var isRet=isReturnRoute(o,u.homeTownship);
        if(nearKm!=null||isRet){
          h+='<p style="font-size:12px;font-weight:700;color:#1d4ed8">'+(nearKm!=null?'📍 ယူရမယ့်နေရာ ~'+nearKm+' km':'')+(isRet?returnBadgeHtml():'')+'</p>';
        }
        h+=kgSizeLine(o);
        h+='<div class="fee-box" style="margin:8px 0 0"><div class="line"><span>ပို့ခ 🔒</span><span><b style="color:#16a34a">'+n(o.deliveryFee)+'</b> ကျပ်</span></div><div class="line"><span>ကြိုရှင်း</span><span><b>'+n(o.itemPrice)+'</b> ကျပ်</span></div></div>';
        h+='<p style="font-size:12px;color:#0f766e;font-weight:700;margin-top:6px">⏰ လက်ခံပြီး ၅ နာရီအတွင်း ပို့ရမယ်</p>';
        h+='<p style="font-size:11px;color:#9ca3af">လိပ်စာအတိအကျကို လက်ခံပြီးမှ တွေ့ရမည်</p></div>';
        h+='<button class="btn-sm btn-orange ba" data-id="'+o.id+'">လက်ခံမည်</button></div></div>';
      }else{
        var bFee=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
        var bPre=g.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
        var bKg=bulkTotalKg(g),bCar=bulkCarNeeded(g);
        // #7: bulk pickup shows the shop's profile address when usable,
        // else township only. Bulk legs stay township-only (#18).
        var bPuText=g.legs[0].pickupTownship+((g.legs[0].pickupAddress)?" · "+g.legs[0].pickupAddress:"");
        h+='<div class="card" style="border-left:4px solid #2563eb"><div class="order-row"><div class="order-info"><p class="oid">📦 '+g.code+' · BULK '+g.tier+' ခု · '+escapeHtml(g.legs[0].shopName)+'</p>';
        h+='<p>'+addrPill("ယူရန်","#dcfce7","#166534")+escapeHtml(bPuText)+'</p>';
        h+='<p>'+addrPill("ပို့ရန်","#ffedd5","#9a3412")+'မြို့နယ် '+g.legs.length+' ခု ('+escapeHtml(g.legs.map(function(l){return l.dropoffTownship;}).join("၊ "))+')</p>';
        // #11: nearby view shows the batch pickup distance. No
        // return-route badge for a batch — it has many dropoffs in
        // different directions, so one badge would mislead.
        if(bikerAvailChip==="nearby"&&nearbyPos){
          var nearKmB=nearbyDistOf(g);
          if(nearKmB!=null)h+='<p style="font-size:12px;font-weight:700;color:#1d4ed8">📍 ယူရမယ့်နေရာ ~'+nearKmB+' km</p>';
        }
        g.legs.forEach(function(l){
          h+='<p style="font-size:12px">'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+n(l.deliveryFee)+' ကျပ် · '+(Math.round(Number(l.weightKg||0)*10)/10)+' kg'+(l.size==="ကြီး"?' · 🚗':'')+'</p>';
        });
        h+='<div class="fee-box" style="margin:8px 0 0"><div class="line"><span>ပို့ခ ('+g.legs.length+' နေရာ) 🔒</span><span><b style="color:#16a34a">'+n(bFee)+'</b> ကျပ်</span></div><div class="line"><span>ကြိုရှင်း (စုစုပေါင်း)</span><span><b>'+n(bPre)+'</b> ကျပ်</span></div></div>';
        h+='<p>စုစုပေါင်း အလေးချိန်: '+(Math.round(bKg*10)/10)+' kg'+(bCar?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+'</p>';
        h+='<p style="font-size:12px;color:#1d4ed8">📅 ရောက်မည့်ရက်: '+(g.deadline?fmtDate(new Date(g.deadline+"T00:00:00").getTime()):"-")+' နောက်ဆုံးထား</p>';
        h+='<p style="font-size:11px;color:#9ca3af">အကုန်လုံး တစ်ခါတည်း ယူရမည် — တစ်ဝက်ပဲ ယူလို့ မရပါ · PIN မပါဘူး (ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်)</p></div>';
        h+='<button class="btn-sm btn-orange bBulkAccept" data-code="'+g.code+'">အကုန်လုံး ယူမည် ('+g.tier+' ခု)</button></div></div>';
      }
    });
  }

  if(bikerTab==="my"){
    var myActive=my.filter(function(o){return o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up"});
    // Hero card (design 1): one order in full detail, the rest as
    // compact rows. Tap a row to make that order the hero.
    var myGroups=shopGroups(my);
    var myHeroGroup=myGroups.find(function(g){return (g.kind==="same"&&g.order.id===heroOrderId)||(g.kind==="bulk"&&g.code===heroOrderId);})
      ||myGroups.find(function(g){return g.kind==="bulk"?bulkGroupActive(g):(g.order.status==="accepted"||g.order.status==="arrived_shop"||g.order.status==="picked_up");})
      ||myGroups[0]||null;
    var hero=myHeroGroup?(myHeroGroup.kind==="same"?myHeroGroup.order:null):null;
    if(myHeroGroup&&myActive.length>0){
      if(livePushPaused)h+='<div class="livebar paused"><span>⏸️ တည်နေရာ ပို့တာ ရပ်ထားသည်</span><button class="btn-sm btn-green" id="liveToggle">▶️ ပြန်ပို့မည်</button></div>';
      else h+='<div class="livebar"><span>● 📍 Live တည်နေရာ ပို့နေသည် — ပို့ဆောင်နေချိန်သာ</span><button class="btn-sm btn-gray" id="liveToggle">⏸️ ရပ်ရန်</button></div>';
    }
    if(my.length===0)h+='<div class="card empty">အော်ဒါ မရှိပါ</div>';
    else if(myHeroGroup){
      if(myHeroGroup.kind==="bulk"){
        var bg=myHeroGroup;
        var bDone=bulkDoneCount(bg.legs);
        var bFee=bg.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
        var bPre=bg.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
        var bAllAccepted=bg.legs.every(function(l){return l.status==="accepted";});
        h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin-bottom:8px">📦 အစုလိုက် ပို့နေဆဲ</div>';
        h+='<div class="card" style="overflow:hidden;border-left:4px solid #2563eb"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">BULK · '+bg.tier+' ခု · ပို့နေသည် '+bDone+'/'+bg.legs.length+'</div><p class="oid" style="margin-top:2px">'+bg.code+' · '+escapeHtml(bg.legs[0].shopName)+' · ရောက်မည့်ရက်: '+(bg.deadline?fmtDate(new Date(bg.deadline+"T00:00:00").getTime()):"-")+'</p></div>';
        h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
        bg.legs.forEach(function(l){
          h+='<p>'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(l.customerPhone&&(l.status==="picked_up"||l.status==="delivered"||l.status==="returned")?' · <a href="tel:'+escapeHtml(l.customerPhone)+'" style="color:var(--primary);font-weight:700">'+escapeHtml(l.customerPhone)+'</a>':'')+'</p>';
          if(l.status==="arrived_shop")h+='<p><button class="btn-sm btn-purple bproof" data-id="'+l.id+'" data-s="picked_up" data-title="📸 ပစ္စည်းယူပြီး ဓာတ်ပုံတင်ရန်" style="padding:8px 10px;font-size:12px">📷 ဓာတ်ပုံဖြင့် ပစ္စည်းယူမည်</button> <button class="btn-sm btn-gray bbc" data-id="'+l.id+'" style="padding:8px 10px;font-size:12px">ပစ္စည်းမရှိ၍ ပယ်ဖျက်</button></p>';
          if(l.status==="picked_up")h+='<p><button class="btn-sm btn-green bproof" data-id="'+l.id+'" data-s="delivered" data-title="📸 ပို့ပြီးကြောင်း ဓာတ်ပုံတင်ရန်" style="padding:8px 10px;font-size:12px">📷 ဓာတ်ပုံဖြင့် ပို့ပြီးအတည်ပြုမည်</button> <button class="btn-sm btn-red bbr" data-id="'+l.id+'" style="padding:8px 10px;font-size:12px">Customer မယူ၍ ဆိုင်ပြန်အမ်း</button></p>';
        });
        h+='</div>';
        h+='<div style="padding:10px 14px;font-size:13px;border-top:1px solid #f3f4f6"><p>ပို့ခ စုစုပေါင်း: <b>'+n(bFee)+' ကျပ်</b> · ကြိုရှင်းပြီး: <b>'+n(bPre)+' ကျပ်</b> · အလေးချိန်: '+(Math.round(bulkTotalKg(bg)*10)/10)+' kg'+(bulkCarNeeded(bg)?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+'</p></div>';
        if(bAllAccepted)h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm btn-indigo bBulkArrived" data-code="'+bg.code+'" style="padding:10px 12px;font-size:13px">ဆိုင်ရောက်ပြီး ('+bg.legs.length+' ခု လုံး)</button><button class="btn-sm btn-blue bRoute" data-id="'+bg.legs[0].id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button></div>';
        else if(bg.legs.some(function(l){return l.status==="arrived_shop"||l.status==="picked_up";}))h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm btn-blue bRoute" data-id="'+bg.legs[0].id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button></div>';
        h+='</div>';
      }else{
      var o=hero;
      var stepIdx=HERO_STEPS.indexOf(o.status);
      var heroTitle=(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")?"🚚 အခု ပို့နေဆဲ":"📌 အော်ဒါ အသေးစိတ်";
      var gmapPu=o.puLat?'https://www.google.com/maps/search/?api=1&query='+o.puLat+','+o.puLng:'';
      var gmapDo=o.doLat?'https://www.google.com/maps/search/?api=1&query='+o.doLat+','+o.doLng:'';
      h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin-bottom:8px">'+heroTitle+'</div>';
      h+='<div class="card" style="overflow:hidden"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">'+(stepIdx>=0?sl(o.status)+' · အဆင့် '+(stepIdx+1)+'/4':sl(o.status))+'</div><p class="oid" style="margin-top:2px;display:flex;align-items:center;gap:6px">'+shopAvatar(o)+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p></div>';
      h+=heroTimeline(o);
      h+=heroAmounts(o);
      h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
      h+=deadlineLine(o);
      h+=kgSizeLine(o);
      if(o.status==="accepted"){
        h+='<p style="color:#6366f1">📍 '+escapeHtml(o.pickupTownship)+' (ဆိုင်ရောက်ကြောင်း နှိပ်မှ လိပ်စာအတိအကျ ပေါ်မည်)</p>';
        if(o.shopPhone)h+='<p>📞 ဆိုင်ဖုန်း: <a href="tel:'+escapeHtml(o.shopPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.shopPhone)+'</a> <span style="font-size:11px;color:#6b7280">(ရောက်ကြောင်း အတည်ပြုရန် ခေါ်ပါ)</span></p>';
        if(o.shopOwnerName)h+='<p style="font-size:12px;color:#4b5563">ဆိုင်ရှင်: '+escapeHtml(o.shopOwnerName)+'</p>';
      }
      else if(o.status==="arrived_shop"){
        h+='<p style="color:#3730a3;font-weight:500">📍 Pick-up: '+escapeHtml(o.pickupTownship)+' · '+escapeHtml(o.pickupAddress)+'</p>';
        if(o.shopPhone)h+='<p>📞 ဆိုင်ဖုန်း: <a href="tel:'+escapeHtml(o.shopPhone)+'" style="color:var(--primary);font-weight:700">'+escapeHtml(o.shopPhone)+'</a></p>';
        h+='<p style="background:#ecfdf5;padding:8px;border-radius:8px;font-size:12px;margin-top:6px">💰 ဆိုင်ရှင်နှင့် တိုက်ရိုက် ငွေရှင်းပြီး ပစ္စည်းယူပါ</p>';
        if(gmapPu)h+='<p><a href="'+gmapPu+'" target="_blank" style="color:#2563eb;font-size:12px;text-decoration:underline">🗺️ Google Maps ဖြင့် ဆိုင်နေရာကြည့်ရန်</a></p>';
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
      var myOtherGroups=myGroups.filter(function(g){return g!==myHeroGroup;});
      if(myOtherGroups.length>0){
        h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin:14px 0 8px">အခြား အော်ဒါများ</div>';
        myOtherGroups.forEach(function(g){
          if(g.kind==="bulk"){
            var d3=bulkDoneCount(g.legs);
            var f3=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
            h+='<div class="mini-row bulkPick" data-code="'+g.code+'" style="border-left:4px solid #2563eb"><div><div class="t1">📦 '+g.code+' · BULK '+g.tier+' ခု</div><div class="t2">ပို့နေသည် '+d3+'/'+g.legs.length+' · ပို့ခ '+n(f3)+' ကျပ်</div></div><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d3===g.legs.length?'ပို့ပြီး':sl(bulkGroupStatus(g)))+'</span></div>';
          }else{
            var x=g.order;
            var dc=deadlineInfo(x);
            h+='<div class="mini-row heroPick" data-id="'+x.id+'" style="border-left:4px solid #16a34a"><div><div class="t1">'+x.id+' · '+escapeHtml(x.shopName)+'</div><div class="t2">'+escapeHtml(x.pickupTownship)+' → '+escapeHtml(x.dropoffTownship)+' · '+n(x.totalAmount)+' ကျပ်'+(dc?' · <span style="color:'+dc.color+';font-weight:700">'+dc.short+'</span>':'')+'</div></div><span class="badge badge-'+x.status+'">'+sl(x.status)+'</span></div>';
          }
        });
      }
    }
  }

  if(bikerTab==="history"){
    var hist=orders().filter(function(o){return o.bikerId===u.id && (o.status==="delivered"||o.status==="returned"||o.status==="cancelled")});
    if(hist.length===0)h+='<div class="card empty">မှတ်တမ်း မရှိသေးပါ</div>';
    else hist.forEach(function(o){
      h+='<div class="card"><p class="oid">'+o.id+' · '+escapeHtml(o.shopName)+'</p>';
      h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' · <span class="badge badge-'+o.status+'">'+sl(o.status)+'</span></p>';
      h+='<p style="font-size:12px;color:#6b7280">'+n(o.itemPrice)+' + '+n(o.deliveryFee)+' = '+n(o.totalAmount)+' ကျပ်</p>';
      h+='<button class="btn-sm btn-red openDisp" data-id="'+o.id+'" style="margin-top:6px">Dispute တင်မည်</button>';
      h+='</div>';
    });
  }

  if(bikerTab==="sub"){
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
  }
  h+='<div class="bottom-nav">'+
    '<button class="'+(bikerTab==="available"?"active":"")+'" data-nav="avail">📦<br>ရနိုင်သော</button>'+
    '<button class="'+(bikerTab==="my"?"active":"")+'" data-nav="my">📋<br>ကျွန်ုပ်</button>'+
    '<button class="'+(bikerTab==="history"?"active":"")+'" data-nav="history">📜<br>မှတ်တမ်း</button>'+
    '<button class="'+(bikerTab==="sub"?"active":"")+'" data-nav="sub">💳<br>ကြေး</button>'+
    '</div>';
  return h+'</div>';
}