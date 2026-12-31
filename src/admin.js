// EmerD admin side — dashboard render and the live map of
// active orders. Step 5, extraction 8;
// Vite Step 3g: ES module. Nothing runs at load; everything
// runs when called.

import L from 'leaflet';
import { escapeHtml, fmtDate, matchSearch, n, renderPhotoStrip, sl, effectiveCap, payType, payBadge, prepayAmt, collectAmt } from './utils.js';
import { blacklist, disputes, orders, subReqs, users } from './db.js';
import { bulkDoneCount, bulkGroupStatus, shopGroups } from './shop.js';
import { cancelRate, isSubActive, liveAgeText, orderPins, subLabel } from './biker.js';
import { pixelMapHtml } from './pixelmap.js';
import { adminTab, bikerFilter, bikerSearch, blacklistPrefill, isErr, msg, pagerHtml, pgPage, pgSlice, shopFilter, shopSearch } from './main.js';

export var adminLiveMapInst=null,adminLiveMarkers={};
export var adminExpandedBatch=null;
export function setAdminExpandedBatch(v){ adminExpandedBatch = v; }
export function adminLiveOrders(){
  return orders().filter(function(o){
    return (o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up") && o.bikerId;
  });
}
export function initAdminLiveMap(){
  var box=document.getElementById("adminLiveMapBox");
  if(!box)return;
  if(adminLiveMapInst){
    try{
      if(!document.contains(adminLiveMapInst.getContainer())){adminLiveMapInst.remove();adminLiveMapInst=null;adminLiveMarkers={};}
    }catch(e){adminLiveMapInst=null;adminLiveMarkers={};}
  }
  if(!adminLiveMapInst){
    adminLiveMapInst=L.map("adminLiveMapBox",{attributionControl:false});L.control.attribution({prefix:false}).addTo(adminLiveMapInst);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,className:"emerd-tiles",attribution:"EmerD Map · © OpenStreetMap contributors"}).addTo(adminLiveMapInst);
    adminLiveMapInst.setView([16.81,96.16],12);
  }
  updateAdminLiveMap(true);
  setTimeout(function(){if(adminLiveMapInst)adminLiveMapInst.invalidateSize()},200);
}
export function updateAdminLiveMap(fit){
  var act=adminLiveOrders();
  var list=document.getElementById("adminLiveList");
  if(list){
    if(act.length===0)list.innerHTML='<p style="color:#6b7280;font-size:13px">ပို့ဆောင်နေတဲ့ Biker မရှိသေးပါ</p>';
    else list.innerHTML=act.map(function(o){
      return '<p style="font-size:13px;margin:4px 0">🛵 <b>'+escapeHtml(o.bikerName||"Biker")+'</b> · '+escapeHtml(o.id)+' · '+sl(o.status)+' · '+(o.bikerLat!=null?(liveAgeText(o.bikerLocAt)||"တည်နေရာ ရရှိ"):"တည်နေရာ မရသေးပါ")+'</p>';
    }).join("");
  }
  if(!adminLiveMapInst)return;
  var seen={}, pts=[], changed=false;
  act.forEach(function(o){
    if(o.bikerLat==null)return;
    seen[o.id]=true;
    pts.push([o.bikerLat,o.bikerLng]);
    if(adminLiveMarkers[o.id]){adminLiveMarkers[o.id].setLatLng([o.bikerLat,o.bikerLng]);}
    else{
      var icon=L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🛵 '+escapeHtml(o.bikerName||"Biker")+'</div>',className:"",iconSize:[110,28],iconAnchor:[55,14]});
      adminLiveMarkers[o.id]=L.marker([o.bikerLat,o.bikerLng],{icon:icon}).addTo(adminLiveMapInst);
      changed=true;
    }
  });
  Object.keys(adminLiveMarkers).forEach(function(id){
    if(!seen[id]){try{adminLiveMapInst.removeLayer(adminLiveMarkers[id]);}catch(e){}delete adminLiveMarkers[id];changed=true;}
  });
  if((fit||changed)&&pts.length>1)adminLiveMapInst.fitBounds(L.latLngBounds(pts),{padding:[30,30]});
  else if((fit||changed)&&pts.length===1)adminLiveMapInst.setView(pts[0],14);
}
export function rAdmin(u){
  var us=users(),os=orders(),sh=us.filter(function(x){return x.role==="shop"}),bk=us.filter(function(x){return x.role==="biker"});
  var h='<div class="header"><div><h1><span class="id-chip">'+(u.codeId||"ADM-001")+'</span>Admin Dashboard</h1><p>ID + Search + KYC Detail + Orders</p></div><button id="bell" style="background:none;font-size:18px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button><button id="mfaOpen" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">🔐 Code</button><button id="chgPw" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">စကားဝှက်</button><button id="lo" style="color:#dc2626;font-size:13px;background:none;font-weight:600">ထွက်ရန်</button></div><div class="container">';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  h+='<div class="stat-grid">';
  h+='<div class="stat"><p class="num" style="color:#2563eb">'+os.length+'</p><p class="lbl">အော်ဒါစုစုပေါင်း</p></div>';
  h+='<div class="stat"><p class="num" style="color:#16a34a">'+os.filter(function(o){return o.status==="delivered"}).length+'</p><p class="lbl">ပို့ပြီး</p></div>';
  h+='<div class="stat"><p class="num" style="color:#f97316">'+sh.length+'</p><p class="lbl">Online Shops</p></div>';
  h+='<div class="stat"><p class="num" style="color:#9333ea">'+bk.length+'</p><p class="lbl">Bikers</p></div></div>';
  h+='<div class="tabs"><button class="tab'+(adminTab==="orders"?" active":"")+'" data-t="orders">အော်ဒါများ</button>';
  h+='<button class="tab'+(adminTab==="shops"?" active":"")+'" data-t="shops">Shop များ ('+sh.length+')</button>';
  h+='<button class="tab'+(adminTab==="bikers"?" active":"")+'" data-t="bikers">Biker များ ('+bk.length+')</button>';
  h+='<button class="tab'+(adminTab==="blacklist"?" active":"")+'" data-t="blacklist">🚫 Blacklist ('+blacklist().length+')</button>';
  h+='<button class="tab'+(adminTab==="subs"?" active":"")+'" data-t="subs">Subscription တောင်းဆိုမှု</button>';
  h+='<button class="tab'+(adminTab==="track"?" active":"")+'" data-t="track">Tracking</button>';h+='<button class="tab'+(adminTab==="livemap"?" active":"")+'" data-t="livemap">🗺️ Live Map</button>';h+='<button class="tab'+(adminTab==="pixel"?" active":"")+'" data-t="pixel">🎮 Pixel Map</button>';h+='<button class="tab'+(adminTab==="disp"?" active":"")+'" data-t="disp">Dispute</button></div>';
  h+='<p style="text-align:right;margin:8px 2px 0"><button type="button" class="openRateCard" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📋 ပို့ခဇယား ကြည့်ရန် ›</button></p>';

  if(adminTab==="orders"){
    var adminGroups=shopGroups(os);
    if(adminGroups.length===0)h+='<div class="card empty">အော်ဒါ မရှိပါ</div>';
    else{var op=pgPage("orders",adminGroups.length);pgSlice(adminGroups,op).forEach(function(g){
      if(g.kind==="same"){
        var o=g.order;
        h+='<div class="card"><div class="order-row"><div class="order-info"><p class="oid">'+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p>';
        h+='<p>Biker: <b>'+(o.bikerName?(o.bikerCodeId?'['+o.bikerCodeId+'] ':'')+escapeHtml(o.bikerName):"-")+'</b> · '+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' ('+o.distanceKm+' km)</p>';
        h+='<p>'+payBadge(o)+' ပစ္စည်းဖိုး: <b>'+n(o.itemPrice)+'</b> · ပို့ခ: <b>'+n(o.deliveryFee)+'</b> ကျပ်</p>';
        h+='<p style="font-size:12px;color:#4b5563">Biker ကြိုရှင်း: '+n(prepayAmt(o))+' · Customer ကောက်ရန်: '+n(collectAmt(o))+(payType(o)==="prepaid_all"?' · ဆိုင်က ပို့ခ ကြိုပေး':'')+' ကျပ်</p>';
        if(orderPins[o.id])h+='<p style="color:#92400e;font-weight:700">🔑 Delivery PIN: '+escapeHtml(orderPins[o.id])+'</p>';
        h+=renderPhotoStrip(o);
        h+='</div><span class="badge badge-'+o.status+'">'+sl(o.status)+'</span></div></div>';
      }else{
        var d4=bulkDoneCount(g.legs);
        var f4=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
        var p4=g.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
        var bk4=g.legs[0].bikerName||"-";
        var expanded=adminExpandedBatch===g.code;
        h+='<div class="card" style="border-left:4px solid #2563eb"><div class="order-row"><div class="order-info"><p class="oid">📦 '+g.code+' · BULK '+g.legs.length+' ခု · '+escapeHtml(g.legs[0].shopName)+'</p>';
        h+='<p>Biker: <b>'+escapeHtml(bk4)+'</b> · ပို့နေသည် '+d4+'/'+g.legs.length+' · ရောက်မည့်ရက်: '+(g.deadline?fmtDate(new Date(g.deadline+"T00:00:00").getTime()):"-")+'</p>';
        h+='<p>ပို့ခ: <b>'+n(f4)+'</b> ကျပ် · ပစ္စည်းဖိုး: <b>'+n(p4)+'</b> ကျပ်</p>';
        if(expanded){
          g.legs.forEach(function(l){
            h+='<p style="font-size:12px">'+(l.batchLegNo||"")+'. '+l.id+' · '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(orderPins[l.id]?' 🔑 '+escapeHtml(orderPins[l.id]):'')+'</p>';
          });
        }
        h+='</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d4===g.legs.length?'ပို့ပြီး':('ပို့နေသည် '+d4+'/'+g.legs.length))+'</span>';
        h+='<button class="btn-sm btn-blue bBulkExpand" data-code="'+g.code+'">'+(expanded?'▲ ပိတ်ရန်':'▼ အသေးစိတ် ('+g.legs.length+' ခု)')+'</button></div></div></div>';
      }
    });h+=pagerHtml("orders",op,adminGroups.length);}
  }

  if(adminTab==="shops"){
    h+='<div class="search-bar"><span class="search-icon">🔍</span><input id="shopSearchInput" type="text" value="'+escapeHtml(shopSearch)+'" placeholder="SHP-001, ဆိုင်အမည်, ဖုန်း, NRC ဖြင့် ရှာရန်..."></div>';
    h+='<div class="filter-row">'+
      '<button type="button" class="fchip'+(shopFilter==="all"?" active":"")+'" data-sf="all">အားလုံး ('+sh.length+')</button>'+
      '<button type="button" class="fchip'+(shopFilter==="pending"?" active":"")+'" data-sf="pending">Pending KYC ('+sh.filter(function(x){return !x.isVerified}).length+')</button>'+
      '<button type="button" class="fchip'+(shopFilter==="trusted"?" active":"")+'" data-sf="trusted">Trusted ('+sh.filter(function(x){return x.tier==="trusted"}).length+')</button>'+
      '<button type="button" class="fchip'+(shopFilter==="suspended"?" active":"")+'" data-sf="suspended">Suspended ('+sh.filter(function(x){return !!x.isSuspended}).length+')</button>'+
      '</div>';

    var filteredShops=sh.filter(function(s){
      if(shopFilter==="pending"&&s.isVerified)return false;
      if(shopFilter==="trusted"&&s.tier!=="trusted")return false;
      if(shopFilter==="suspended"&&!s.isSuspended)return false;
      return matchSearch(s,shopSearch);
    });

    if(filteredShops.length===0)h+='<div class="card empty">ရှာဖွေမှုနှင့် ကိုက်ညီသော Shop မရှိပါ</div>';
    else{var sp=pgPage("shops",filteredShops.length);pgSlice(filteredShops,sp).forEach(function(s){
      h+='<div class="card"><div class="order-row"><div class="order-info">';
      h+='<p class="oid"><span class="id-chip">'+(s.codeId||"")+'</span>'+escapeHtml(s.shopName)+(s.isVerified?" ✅":" ⏳")+(s.isSuspended?" 🚫":"")+'</p>';
      h+='<p>'+escapeHtml(s.name)+' · '+escapeHtml(s.phone)+(s.email?' · '+escapeHtml(s.email):'')+'</p>';
      h+='<p style="font-size:12px">DOB: <b>'+escapeHtml(s.dob||"-")+'</b> · NRC: <b>'+escapeHtml(s.nrc||"-")+'</b></p>';
      h+='<p>Tier: <b style="color:'+(s.tier==="trusted"?"#16a34a":"#f97316")+'">'+(s.tier||"new").toUpperCase()+'</b> · Cap '+n(effectiveCap(s))+' ကျပ် · ပြီးမြောက် '+(s.completedOrders||0)+'</p>';
      if(s.adminNote)h+='<p style="font-size:11px;color:#6b21a8">📝 '+escapeHtml(s.adminNote)+'</p>';
      h+='</div><div style="display:flex;flex-direction:column;gap:6px">';
      h+='<button class="btn-sm btn-indigo bdetail" data-id="'+s.id+'">အသေးစိတ်</button>';
      if(!s.isVerified)h+='<button class="btn-sm btn-blue bvs" data-id="'+s.id+'">Verify</button>';
      if(s.tier==="new")h+='<button class="btn-sm btn-green bt" data-id="'+s.id+'">Trusted</button>';
      h+='</div></div></div>';
    });h+=pagerHtml("shops",sp,filteredShops.length);}
  }

  if(adminTab==="bikers"){
    h+='<div class="search-bar"><span class="search-icon">🔍</span><input id="bikerSearchInput" type="text" value="'+escapeHtml(bikerSearch)+'" placeholder="BKR-001, နာမည်, ဖုန်း, NRC, ယာဉ် ဖြင့် ရှာရန်..."></div>';
    h+='<div class="filter-row">'+
      '<button type="button" class="fchip'+(bikerFilter==="all"?" active":"")+'" data-bf="all">အားလုံး ('+bk.length+')</button>'+
      '<button type="button" class="fchip'+(bikerFilter==="pending"?" active":"")+'" data-bf="pending">Pending KYC ('+bk.filter(function(x){return !x.isVerified}).length+')</button>'+
      '<button type="button" class="fchip'+(bikerFilter==="expired"?" active":"")+'" data-bf="expired">Sub Expired ('+bk.filter(function(x){return !isSubActive(x)}).length+')</button>'+
      '<button type="button" class="fchip'+(bikerFilter==="suspended"?" active":"")+'" data-bf="suspended">Suspended ('+bk.filter(function(x){return !!x.isSuspended}).length+')</button>'+
      '</div>';

    var filteredBikers=bk.filter(function(b){
      if(bikerFilter==="pending"&&b.isVerified)return false;
      if(bikerFilter==="expired"&&isSubActive(b))return false;
      if(bikerFilter==="suspended"&&!b.isSuspended)return false;
      return matchSearch(b,bikerSearch);
    });

    if(filteredBikers.length===0)h+='<div class="card empty">ရှာဖွေမှုနှင့် ကိုက်ညီသော Biker မရှိပါ</div>';
    else{var bp=pgPage("bikers",filteredBikers.length);pgSlice(filteredBikers,bp).forEach(function(b){
      var subOk=isSubActive(b);
      h+='<div class="card"><div class="order-row"><div class="order-info">';
      h+='<p class="oid"><span class="id-chip">'+(b.codeId||"")+'</span>'+escapeHtml(b.name)+(b.isVerified?" ✅":" ⏳")+(b.isSuspended?" 🚫":"")+'</p>';
      h+='<p>'+escapeHtml(b.phone)+(b.email?' · '+escapeHtml(b.email):'')+' · '+escapeHtml(b.vehicle||"")+'</p>';
      h+='<p style="font-size:12px">DOB: <b>'+escapeHtml(b.dob||"-")+'</b> · NRC: <b>'+escapeHtml(b.nrc||"-")+'</b></p>';
      
      h+='<p>Sub: <span style="color:'+(subOk?"#16a34a":"#dc2626")+';font-weight:600">'+subLabel(b)+'</span></p>';
      var cr=cancelRate(b);
      h+='<p>Cancel Rate: <b style="color:'+(cr>=20?"#dc2626":cr>=10?"#f97316":"#16a34a")+'">'+cr+'%</b> ('+(b.cancelCount||0)+' ကြောင်း)</p>';
      if(b.adminNote)h+='<p style="font-size:11px;color:#6b21a8">📝 '+escapeHtml(b.adminNote)+'</p>';
      h+='</div><div style="display:flex;flex-direction:column;gap:6px">';
      h+='<button class="btn-sm btn-indigo bdetail" data-id="'+b.id+'">အသေးစိတ်</button>';
      if(!b.isVerified)h+='<button class="btn-sm btn-blue bv" data-id="'+b.id+'">Verify</button>';
      h+='</div></div></div>';
    });h+=pagerHtml("bikers",bp,filteredBikers.length);}
  }

  // #9: in-app blacklist (Part 20). Admin-only: add an entry (phone
  // and/or NRC + reason) or unblock one. A match on either value
  // blocks registration; the reason is admin-only and is never
  // shown to the blocked person.
  if(adminTab==="blacklist"){
    var bl=blacklist();
    var pf=blacklistPrefill||{};
    h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">🚫 Blacklist</h2>';
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">Admin ပဲ ထည့်နိုင် / ဖြုတ်နိုင်သည်။ ဖုန်း (သို့) မှတ်ပုံတင် တစ်ခုနဲ့ ကိုက်ရင် အကောင့်ဖွင့်လို့ မရပါ။ အကြောင်းပြချက်ကို ပိတ်ခံရတဲ့သူ မမြင်ရပါ။</p>';
    h+='<div style="border:2px solid #dc2626;background:#fef2f2;border-radius:10px;padding:10px;margin-bottom:10px"><p style="font-weight:800;color:#991b1b;font-size:14px;margin-bottom:8px">➕ Blacklist ထည့်မည်</p>';
    if(pf.name)h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">ထည့်မည့်သူ: <b>'+escapeHtml(pf.name)+'</b>'+(pf.role?' ('+escapeHtml(pf.role)+')':'')+'</p>';
    h+='<div class="form-group"><label>ဖုန်းနံပါတ်</label><input id="blPhone" type="text" value="'+escapeHtml(pf.phone||"")+'" placeholder="09xxxxxxxxx"></div>';
    h+='<div class="form-group"><label>မှတ်ပုံတင် (NRC)</label><input id="blNrc" type="text" value="'+escapeHtml(pf.nrc||"")+'" placeholder="ဥပမာ - 12/KAMAYA(N)123456"></div>';
    h+='<div class="form-group"><label>အကြောင်းပြချက် (Admin ပဲ မြင်ရမယ်) *</label><input id="blReason" type="text" value="" placeholder="ဥပမာ — ပစ္စည်းဖိုး ယူပြီး ပျောက်သွား"></div>';
    h+='<p style="font-size:11px;color:#6b7280;margin-bottom:8px">ဖုန်း (သို့) မှတ်ပုံတင် တစ်ခု ပါရမယ် — နှစ်ခုလုံး ပါရင် ပိုကောင်းတယ်</p>';
    h+='<button class="btn btn-red" id="blAddBtn">🚫 Blacklist ထည့်မည်</button></div>';
    if(bl.length===0)h+='<div class="card empty">Blacklist ထဲမှာ မရှိသေးပါ</div>';
    else{var blp=pgPage("blacklist",bl.length);pgSlice(bl,blp).forEach(function(e){
      h+='<div class="card" style="margin-bottom:10px;border:1px solid #e5e7eb"><p class="oid">🚫 '+escapeHtml(e.phone||"—")+(e.nrc?' · NRC: '+escapeHtml(e.nrc):"")+'</p>';
      h+='<p>'+(e.name?escapeHtml(e.name)+" · ":"")+(e.role?escapeHtml(e.role)+" · ":"")+'အကြောင်းပြချက်: '+escapeHtml(e.reason||"-")+'</p>';
      h+='<p style="font-size:12px;color:#6b7280">'+(e.createdAt?fmtDate(new Date(e.createdAt).getTime()):"")+'</p>';
      h+='<button class="btn-sm btn-green blUnblock" data-id="'+e.id+'">🔓 ပြန်ဖွင့်မည်</button></div>';
    });h+=pagerHtml("blacklist",blp,bl.length);}
    h+='</div>';
  }

  if(adminTab==="subs"){
    var reqs=subReqs();
    h+='<div class="card"><h3 style="font-weight:700;margin-bottom:10px">Subscription တောင်းဆိုမှုများ</h3>';
    if(reqs.length===0)h+='<p style="color:#9ca3af">မရှိသေးပါ</p>';
    else reqs.forEach(function(r){
      h+='<div class="card" style="margin-bottom:10px;border:1px solid #e5e7eb">';
      h+='<p><b>'+(r.codeId||"")+'</b> '+escapeHtml(r.bikerName)+'</p>';
      h+='<p>'+r.days+' ရက် · '+n(r.amount)+' ကျပ် · နောက် ၄ လုံး: <b>'+escapeHtml(r.last4)+'</b></p>';
      h+='<p style="font-size:12px;color:#6b7280">'+new Date(r.createdAt).toLocaleString()+' · '+r.status+'</p>';
      if(r.status==="pending"){
        h+='<div style="display:flex;gap:8px;margin-top:8px">';
        h+='<button class="btn-sm btn-green approveSub" data-id="'+r.id+'">အတည်ပြု</button>';
        h+='<button class="btn-sm btn-red rejectSub" data-id="'+r.id+'">ငြင်းပယ်</button>';
        h+='</div>';
      }
      h+='</div>';
    });
    h+='</div>';
  }

  if(adminTab==="disp"){
    var ds=disputes();
    if(ds.length===0)h+='<div class="card empty">Dispute မရှိသေးပါ</div>';
    else ds.forEach(function(d){
      h+='<div class="card"><p class="oid">'+d.id+' · Order: '+escapeHtml(d.orderId)+'</p>';
      h+='<p>တင်သူ: '+escapeHtml(d.byName)+' ('+escapeHtml(d.byRole)+')</p>';
      h+='<p style="font-size:13px">'+escapeHtml(d.message)+'</p>';
      h+='<p style="font-size:12px;color:#6b7280">Status: <b>'+escapeHtml(d.status)+'</b></p>';
      if(d.status==="open"){
        h+='<button class="btn-sm btn-green resolveDisp" data-id="'+d.id+'">ဖြေရှင်းပြီး</button>';
      }
      h+='</div>';
    });
  }

  if(adminTab==="track"){
    h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">အော်ဒါ ခြေရာခံရန်</h3>';
    h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
    h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
    h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
    h+='<div id="trackResult" style="margin-top:12px"></div></div>';
  }
  if(adminTab==="livemap"){
    h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">🗺️ Biker Live Map</h3>';
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">ပို့ဆောင်နေတဲ့ Biker တွေရဲ့ တိုက်ရိုက် တည်နေရာ — Biker app ဖွင့်ထားပြီး ပို့ဆောင်နေချိန်မှ ပေါ်မည် (၁၅ စက္ကန့်တခါ အသစ်ဖြစ်မည်)</p>';
    h+='<div id="adminLiveMapBox"></div>';
    h+='<div id="adminLiveList" style="margin-top:10px"></div></div>';
  }

  if(adminTab==="pixel"){
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">🎮 အော်ဒါအခြေအနေအလိုက် pixel biker တွေ မြို့နယ်တစ်ခုမှ တစ်ခုသို့ ရွေ့နေတာ — realtime update ဖြစ်မည် (မြို့နယ်ပဲ ပြသည်၊ customer အချက်အလက် မပါ)</p>';
    h+=pixelMapHtml({role:"admin",user:u});
  }

  return h+'</div>';
}