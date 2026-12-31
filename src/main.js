







// EmerD main — render, bind() event handlers, modals, rate card,
// pagination, public tracking and boot. Step 5, extraction 10;
// Vite Step 3i: ES module (entry point).
import './style.css';
import { DAY, KYC_EXTRA_PHOTOS, PAGE_SIZE, TS_DATA, USER_COLS } from './config.js';
import { bulkFee5, bulkOrigins, bulkStopFee, bulkTsByName, calcRoadKm, fee, nearestTownship, weightFee } from './pricing.js';
import { sl, escapeHtml, n, fmtDate, compressImage, compressImageBlob, effectiveCap, safePhotoUrl, payType, collectAmt } from './utils.js';
import { addNotif, adoptRow, blacklist, cur, disputes, findProfileByEmail, hasAuthSession, initRealtime, initRetryWatch, isBlacklisted, notifs, orders, recoveryMode, retryUnsyncedOrders, saveBlacklist, saveDisputes, saveNotifs, saveOrders, saveSubReqs, saveUsers, sb, sbSaveDispute, sbResolveDispute, sbSaveOrder, sbCreateBulkBatch, sbSaveSubReq, sbResolveSubReq, sbSaveUser, sbUpdateUserFields, markNotifsRead, seed, setCur, setHasAuthSession, setRecoveryMode, setShowChangePass, showChangePass, subReqs, syncBlacklistFromSupabase, syncDisputesFromSupabase, syncNotifsFromSupabase, syncOrderCustomers, syncOrdersFromSupabase, syncSubReqsFromSupabase, syncUsersFromSupabase, unreadCount, users, delStore, counterpartCache } from './db.js';
import { authErrText, authRedirectUrl, clearStoredPassword, forgotEmail, forgotPhone, otpCooldownSec, otpCooldownTimer, otpSending, rChangePassModal, rForgotModal, rLogin, rRecoveryModal, rRegister, reg, restoreAuthSession, showForgotPass, setShowForgotPass, setOtpSending, setOtpCooldownSec, setOtpCooldownTimer, setForgotOtpSent, setForgotPhone, setForgotEmail, setForgotOtpInput, setForgotNewPass, setForgotOtpStatus, setForgotOtpSentTo, setReg } from './auth.js';
import { bulkCollectInfo, bulkDateISO, bulkLegs, bulkResizeLegs, bulkTier, defaultForm, form, rShop, setFormAutoGpsDone, setFormGpsNote, setBulkTier, setBulkOrigin, setForm, setBulkLegs, setHeroOrderId, setShopHeroOrderId, setShopOrderFilter } from './shop.js';
import { activeBikerOrders, canAcceptOrder, cancelRate, genPin, isSubActive, livePushPaused, manageLivePush, orderPins, pinMode, rBiker, requestNearbyBoard, saveOrderPin, setBikerAvailChip, setBikerAvailTw, subLabel, syncOrderPins, trialUntil, verifyDeliveryPin, setPinMode, setLivePushPaused } from './biker.js';
import { adminExpandedBatch, initAdminLiveMap, rAdmin, setAdminExpandedBatch } from './admin.js';
import { initPixelMap, stopPixelMap } from './pixelmap.js';
import { doMarker, initMap, moveFormPin, openMapPicker, initPublicTrackMap, initRouteMap, initTrackMap, mapInst, puMarker, publicTrackData, publicTrackFetching, publicTrackTimer, routeLine, routeMapInst, routeOrderId, trackMapInst, trackOrderId, setTrackMapInst, setTrackBikerMarker, setTrackMapFor, setTrackOrderId, setRouteMapInst, setRouteBikerMarker, setRouteMapFor, setRouteOrderId, setPublicTrackData, setPublicTrackFetching, setPublicTrackTimer } from './map.js';
import { initPush, resetPushBanner, removePushSubscription } from './push.js';
import { captchaSlotHtml, initCaptchaWidgets, requireCaptchaWait, captchaOpts, CAPTCHA_MISSING_MSG } from './captcha.js';
import { loadTownshipData, searchAddress, ADDR_ICONS, ADDR_CAT_LABEL } from './address.js';
import { mfaGate, setMfaGate, setMfaGateErr, clearMfaState, mfaNeedsCode, mfaVerifyGateCode, mfaLoadFactors, mfaStartEnroll, mfaConfirmEnroll, mfaCancelEnroll, mfaUnenroll, openMfaModal, closeMfaModal, rMfaGate, rMfaModal } from './mfa.js';

// PWA (Push Step 1): register the service worker (push + install prompt).
// Non-fatal: if registration fails, the app still works, just without push.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
  });
}

var __msgTimer=null;
export function showMsg(m,err){msg=m;isErr=!!err;if(__msgTimer)clearTimeout(__msgTimer);window.__lastEmerdMsg=msg;window.__lastEmerdErr=isErr;render();setTimeout(()=>{const el=document.querySelector(".msg,.alert,.err,.toast,[id*=msg]");if(el)el.scrollIntoView({behavior:"smooth",block:"center"});else window.scrollTo({top:0,behavior:"smooth"});},50);__msgTimer=setTimeout(function(){msg="";isErr=false;render()},3500)}

export var msg="", isErr=false;
export var shopTab="home";
// Shop home CTAs via delegation (2026-12-20 bug: bulk button
// unresponsive on Htoo's phone): a document-level listener
// survives re-renders and any bind() failure before the tf/tfb
// onclick assignments, so the buttons always respond. The
// onclick handlers in bind() remain; both paths are idempotent.
if(typeof document!=="undefined"&&!window.__emerdCtaDelegation){
  window.__emerdCtaDelegation=true;
  document.addEventListener("click",function(e){
    var t=e.target&&e.target.closest?e.target.closest("#tf,#tfb"):null;
    if(!t)return;
    var u=cur();
    if(u&&u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားသဖြင့် အော်ဒါတင်၍ မရပါ",true);return;}
    if(t.id==="tfb"){
      if(shopTab==="bulk")return;
      shopTab="bulk";render();window.scrollTo(0,0);updateBulkFeePreview();
    }else{
      if(shopTab==="form")return;
      if(u&&u.lat){
        form.puLat=u.lat;form.puLng=u.lng;
        var t1=nearestTownship(u.lat,u.lng);form.pickupTownship=t1.name;
        form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
      }
      setFormAutoGpsDone(false);setFormGpsNote("");
      shopTab="form";render();window.scrollTo(0,0);
    }
  });
}
export var bikerTab="available";
export var showNotif=false,showTerms=false,showRateCard=false,rateCardTab="same",rateCardOrigin="လှိုင်သာယာ";
export var adminTab="orders";
// #9: prefill for the Blacklist tab add form, set by the
// "⛔ Blacklist ထည့်မည်" button on a user detail view.
export var blacklistPrefill=null;
export var authMode="login";
export var shopSearch="", bikerSearch="";
export var pgOrders=1,pgShops=1,pgBikers=1,pgBlacklist=1;
export var shopFilter="all", bikerFilter="all";
export var detailUserId=null;


// FIXED (M1): OTP resend-cooldown state must live at module scope. It used
// to be declared inside bind(), so every render() reset it to false/0 and
// the 30s resend cooldown could be bypassed.

export var btnCooldown=false;
export function withCooldown(fn, ms){
  ms=ms||1200;
  return function(){
    if(btnCooldown)return;
    btnCooldown=true;
    var self=this;
    var args=arguments;
    setTimeout(function(){btnCooldown=false;}, ms);
    return fn.apply(self, args);
  };
}
export var proofModal=null;
export var viewPhotoUrl=null;
// FIXED (photo viewer): signed URLs used to live only on the img elements
// (data-src, set asynchronously after each render). A tap in the gap
// between a re-render and the async resolve read an empty data-src, so no
// viewer opened and the thumbnails stayed blank. Cache them here (valid
// 50 min; Supabase signs them for 60 min) so re-renders refill thumbnails
// instantly and taps always have a URL to open.
export var kycUrlCache={};
export function cachedSignedUrl(path){var e=kycUrlCache[path];if(e&&Date.now()-e.ts<3000000)return e.url;return null;}
export function storeSignedUrl(path,url){kycUrlCache[path]={url:url,ts:Date.now()};}


// In-app confirm (replaces native confirm()): native dialogs never
// surface in some browsers/automation, silently cancelling the action.
// This modal uses the same .modal-backdrop/.modal-card pattern as the
// terms modal, so it works everywhere (fix2, 2026-12-05).
export var confirmMsg="", confirmCb=null;
export function askConfirm(msg,cb){confirmMsg=msg;confirmCb=cb;render();}
export function rConfirmModal(){
  if(!confirmCb)return "";
  return '<div class="modal-backdrop" id="confirmBackdrop" style="z-index:3000"><div class="modal-card">'+
    '<h2 style="font-weight:700;margin-bottom:10px">အတည်ပြုပါ</h2>'+
    '<p style="font-size:14px;line-height:1.8;color:#374151;white-space:pre-line">'+escapeHtml(confirmMsg)+'</p>'+
    '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-green" id="confirmYes" style="flex:1">အတည်ပြုမည်</button><button class="btn btn-gray" id="confirmNo" style="flex:1">မလုပ်သေးဘူး</button></div>'+
    '</div></div>';
}





export function nextCodeId(role,allUsers){
  var prefix=(role==="shop")?"SHP-":"BKR-";
  var maxNum=0;
  allUsers.forEach(function(u){
    if(u.codeId&&u.codeId.indexOf(prefix)===0){
      var num=parseInt(u.codeId.slice(prefix.length),10);
      if(!isNaN(num)&&num>maxNum)maxNum=num;
    }
  });
  var next=maxNum+1;
  return prefix+String(next).padStart(3,"0");
}

// FIXED (N3): short random suffix so ids created in the same millisecond
// cannot collide. Always 4 chars (padded) — Math.random().toString(36)
// can otherwise be shorter than 4 chars.
export function randSuffix(){ return (Math.random().toString(36)+"0000").slice(2,6); }



// FIXED (KYC): upload a KYC photo to the private 'kyc' Storage bucket and return only the storage path.
// Never store a base64 data URL in localStorage or in the users table.
export async function uploadKycPhoto(file, userId, kind){
  if(!file||!sb) throw new Error("KYC Storage မချိတ်ရသေးပါ");
  var ext=(file.name&&file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
  // G-09 (2026-12-18): KYC uploads happen before the profile row
  // exists, so the storage policy cannot check a profile folder.
  // Upload under pending/<auth.uid()>/ instead — the policy allows
  // exactly that prefix for the caller, own profile folder, and
  // proofs/<own order>/; everything else is rejected server-side.
  var sess=await sb.auth.getSession();
  var uid=sess&&sess.data&&sess.data.session&&sess.data.session.user&&sess.data.session.user.id;
  if(!uid) throw new Error("KYC upload အတွက် login session လိုအပ်ပါသည်");
  var toUpload=await compressImageBlob(file);
  if(toUpload!==file)ext="jpg";
  var path="pending/"+uid+"/"+kind+"-"+Date.now()+"."+ext;
  var up=await sb.storage.from("kyc").upload(path, toUpload, {cacheControl:"3600", upsert:false, contentType:toUpload.type||"image/jpeg"});
  if(up.error) throw new Error(up.error.message||"KYC upload မအောင်မြင်ပါ");
  return path;
}
// FIXED (KYC): resolve storage paths to short-lived signed URLs after render.
export async function resolveKycPhotos(){
  if(!sb) return;
  var imgs=document.querySelectorAll("img.kyc-photo[data-path]");
  for(var i=0;i<imgs.length;i++){
    (function(img){
      var path=img.getAttribute("data-path");
      if(!path) return;
      img.onerror=function(){ img.remove(); };
      var cached=cachedSignedUrl(path);
      if(cached){ img.src=cached; img.setAttribute("data-src",cached); return; }
      sb.storage.from("kyc").createSignedUrl(path, 3600).then(function(res){
        if(res.data&&res.data.signedUrl){ storeSignedUrl(path,res.data.signedUrl); img.src=res.data.signedUrl; img.setAttribute("data-src",res.data.signedUrl); }
      }).catch(function(){});
    })(imgs[i]);
  }
}
// FIXED (M8): proof photos go to the private 'kyc' Storage bucket (same
// authenticated-only insert policy as KYC photos) under proofs/<orderId>/,
// and only the path is stored on the order. Signed URLs are resolved by
// resolveProofPhotos() after render, exactly like KYC photos.
export function dataUrlToBlob(dataUrl){
  var parts=String(dataUrl).split(",");
  var mime=(parts[0].match(/:(.*?);/)||[])[1]||"image/jpeg";
  var bin=atob(parts[1]||"");
  var len=bin.length, arr=new Uint8Array(len);
  for(var i=0;i<len;i++)arr[i]=bin.charCodeAt(i);
  return new Blob([arr],{type:mime});
}
export async function uploadProofPhoto(blob, orderId, kind){
  if(!sb) throw new Error("Storage မချိတ်ရသေးပါ");
  var ext="jpg";
  var m=blob&&blob.type?/^image\/([a-z0-9]+)/i.exec(blob.type):null;
  if(m)ext=(m[1].toLowerCase().replace(/[^a-z0-9]/g,""))||"jpg";
  var toUpload=await compressImageBlob(blob);
  if(toUpload!==blob)ext="jpg";
  var path="proofs/"+orderId+"/"+kind+"-"+Date.now()+"."+ext;
  var up=await sb.storage.from("kyc").upload(path, toUpload, {cacheControl:"3600", upsert:false, contentType:(toUpload&&toUpload.type)||"image/jpeg"});
  if(up.error) throw new Error(up.error.message||"Proof upload မအောင်မြင်ပါ");
  return path;
}
// Upload a proof photo (base64 data URL) to Storage. Returns
// {path,url} on success, {path:null} on failure (caller keeps the local
// base64 as a fallback). Upload failure never blocks the status change.
// If the value is already a URL (old data), it is returned as-is.
export async function storeProofPhoto(o, kind, photoDataUrl){
  if(!photoDataUrl) return {path:null};
  if(String(photoDataUrl).indexOf("data:")!==0) return {path:null, url:photoDataUrl, alreadyUrl:true};
  if(!sb) return {path:null};
  try{
    var path=await uploadProofPhoto(dataUrlToBlob(photoDataUrl), o.id, kind);
    var url=null;
    try{
      var s=await sb.storage.from("kyc").createSignedUrl(path, 3600);
      if(s.data&&s.data.signedUrl)url=s.data.signedUrl;
    }catch(e){}
    return {path:path, url:url};
  }catch(e){ console.log("Proof upload failed:",e); return {path:null}; }
}
// FIXED (M8): mirror of resolveKycPhotos() for proof photos.
export async function resolveProofPhotos(){
  if(!sb) return;
  var imgs=document.querySelectorAll("img.proof-photo[data-path]");
  for(var i=0;i<imgs.length;i++){
    (function(img){
      var path=img.getAttribute("data-path");
      if(!path) return;
      var cached=cachedSignedUrl(path);
      if(cached){ img.src=cached; img.setAttribute("data-src",cached); return; }
      sb.storage.from("kyc").createSignedUrl(path, 3600).then(function(res){
        if(res.data&&res.data.signedUrl){ storeSignedUrl(path,res.data.signedUrl); img.src=res.data.signedUrl; img.setAttribute("data-src",res.data.signedUrl); }
      }).catch(function(){});
    })(imgs[i]);
  }
}




// Part 42 GPS arrival check: "ဆိုင်ရောက်ပြီး" verifies the biker is
// within 200 m of the shop pin. Farther: first tap is blocked with
// the distance shown; a second tap within 60 s confirms anyway
// (GPS can be wrong / pin can be off — never hard-block a delivery).
// GPS unavailable/denied: same two-tap confirm. No shop pin: allow.
var __gpsConfirm={};
export function gpsArrivalCheck(order){
  return new Promise(function(resolve){
    if(!order||order.puLat==null||order.puLng==null){resolve(true);return;}
    var key=order.batchCode||order.id;
    function secondTap(msg){
      var now=Date.now();
      if(__gpsConfirm[key]&&now-__gpsConfirm[key]<60000){delete __gpsConfirm[key];resolve(true);return;}
      __gpsConfirm[key]=now; showMsg(msg,true); resolve(false);
    }
    if(!navigator.geolocation){secondTap("GPS မရပါ — တကယ်ဆိုင်ရောက်ပြီဆိုရင် ခလုတ်ကို နောက်တစ်ခါ နှိပ်ပါ");return;}
    navigator.geolocation.getCurrentPosition(function(pos){
      var R=6371000,dLa=(pos.coords.latitude-order.puLat)*Math.PI/180,dLo=(pos.coords.longitude-order.puLng)*Math.PI/180;
      var a=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(order.puLat*Math.PI/180)*Math.cos(pos.coords.latitude*Math.PI/180)*Math.sin(dLo/2)*Math.sin(dLo/2);
      var dist=Math.round(2*R*Math.asin(Math.sqrt(a)));
      if(dist<=200){delete __gpsConfirm[key];resolve(true);}
      else secondTap("ဆိုင်နဲ့ "+(dist>=1000?(Math.round(dist/100)/10)+" km":dist+" m")+" ဝေးနေသေးတယ် — ဆိုင်နားရောက်မှ နှိပ်ပါ။ တကယ်ရောက်ပြီဆိုရင် နောက်တစ်ခါ နှိပ်ပါ");
    },function(){secondTap("GPS မရပါ — တကယ်ဆိုင်ရောက်ပြီဆိုရင် ခလုတ်ကို နောက်တစ်ခါ နှိပ်ပါ");},
    {timeout:8000,maximumAge:30000});
  });
}
export async function applyOrderStatus(oid,ns,photoDataUrl,extra){
  var u=cur(),os=orders(),o=os.find(function(x){return x.id===oid});
  if(!o)return false;
  var photoWarn=false;
  // Audit 2026-12-19: snapshot for rollback — if the server update
  // fails, local state must revert instead of silently flipping
  // back on the next sync.
  var __old={status:o.status,pickedUpAt:o.pickedUpAt,deliveredAt:o.deliveredAt,
    pickupPhotoPath:o.pickupPhotoPath,deliveryPhotoPath:o.deliveryPhotoPath,
    pickupPhoto:o.pickupPhoto,deliveryPhoto:o.deliveryPhoto,
    bikerId:o.bikerId,bikerCodeId:o.bikerCodeId,bikerName:o.bikerName};
  var __shopOld=null;
  function __rollback(){
    o.status=__old.status;o.pickedUpAt=__old.pickedUpAt;o.deliveredAt=__old.deliveredAt;
    o.pickupPhotoPath=__old.pickupPhotoPath;o.deliveryPhotoPath=__old.deliveryPhotoPath;
    o.pickupPhoto=__old.pickupPhoto;o.deliveryPhoto=__old.deliveryPhoto;
    o.bikerId=__old.bikerId;o.bikerCodeId=__old.bikerCodeId;o.bikerName=__old.bikerName;
    if(__shopOld){
      var us2=users();var si2=us2.findIndex(function(x){return x.id===o.shopId});
      if(si2>=0){us2[si2].completedOrders=__shopOld.completedOrders;us2[si2].tier=__shopOld.tier;saveUsers(us2);}
    }
    saveOrders(os);
    showMsg("အင်တာနက် ပြဿနာကြောင့် အခြေအနေ မပြောင်းနိုင်ပါ — အရင်အတိုင်း ပြန်ထားလိုက်ပါပြီ။ ချိတ်ဆက်မှု စစ်ပြီး ထပ်ကြိုးစားပါ",true);
    render();
  }
  o.status=ns;
  if(ns==="picked_up"){
    o.pickedUpAt=new Date().toISOString();
    if(photoDataUrl){
      var pp=await storeProofPhoto(o,"pickup",photoDataUrl);
      if(pp.path){ o.pickupPhotoPath=pp.path; if(pp.url)o.pickupPhoto=pp.url; }
      else if(pp.alreadyUrl){ o.pickupPhoto=pp.url; }
      else { o.pickupPhoto=photoDataUrl; photoWarn=true; }
    }
    // Wallet removed: no in-app lock any more. The biker still prepays
    // the shop IN PERSON at pickup (cash rule), but the app no longer
    // tracks it as a locked balance.
  }
  if(ns==="delivered"){
    o.deliveredAt=new Date().toISOString();
    if(photoDataUrl){
      var dp=await storeProofPhoto(o,"delivery",photoDataUrl);
      if(dp.path){ o.deliveryPhotoPath=dp.path; if(dp.url)o.deliveryPhoto=dp.url; }
      else if(dp.alreadyUrl){ o.deliveryPhoto=dp.url; }
      else { o.deliveryPhoto=photoDataUrl; photoWarn=true; }
    }
    var us=users();var i=us.findIndex(function(x){return x.id===u.id});us[i]=u;
    var si=us.findIndex(function(x){return x.id===o.shopId});
    if(si>=0){__shopOld={completedOrders:us[si].completedOrders,tier:us[si].tier};us[si].completedOrders=(us[si].completedOrders||0)+1;if(us[si].completedOrders>=5&&us[si].tier==="new")us[si].tier="trusted"}
    saveUsers(us);
    // The shop's completed-orders/tier bump goes via the bump_shop_completed RPC below —
    // RLS does not let a biker update the shop's row directly.
    setCur(u);
  }
  saveOrders(os);
  // Button fix (2026-12-04): show the new status at once from the
  // phone's own data — do not wait for the Supabase round-trip (1-3 s
  // on 4G), or the tap looks dead and the user taps again. The sync
  // below still runs; its error path is unchanged.
  render();
  if(sb){
    try{
      if(ns==="pending"&&extra&&extra.biker_id===null){
        // FIXED (C2): a release must clear biker_id too, but RLS forbids a biker
        // clearing their own biker_id, so it goes via the release_order RPC.
        var rr=await sb.rpc("release_order",{p_order_id:o.id});
        if(rr&&rr.error){
          if(/PGRST202|Could not find the function/i.test(rr.error.message||"")){
            // RPC not installed yet (SQL not run) — fall back to a plain status push.
            var fb=await sb.from("orders").update({status:ns}).eq("id",o.id);
            if(fb&&fb.error){ __rollback(); return false; }
          }else{ __rollback(); return false; }
        }else if(!rr||rr.data!==true){ __rollback(); return false; }
      }else{
        var upd={status:ns}; if(extra){for(var k in extra)upd[k]=extra[k];}
        // FIXED (M5): push the pickup/delivery timestamps and proof-photo
        // paths too, so another device sees them. If the columns do not
        // exist yet (SQL not run), retry with the status only.
        if(ns==="picked_up"){ if(o.pickedUpAt)upd.picked_up_at=o.pickedUpAt; if(o.pickupPhotoPath)upd.pickup_photo_path=o.pickupPhotoPath; }
        if(ns==="delivered"){ if(o.deliveredAt)upd.delivered_at=o.deliveredAt; if(o.deliveryPhotoPath)upd.delivery_photo_path=o.deliveryPhotoPath; }
        var res=await sb.from("orders").update(upd).eq("id",o.id);
        if(res&&res.error&&/PGRST204|does not exist/i.test(res.error.message||"")){
          var upd2={status:ns}; if(extra){for(var k in extra)upd2[k]=extra[k];}
          res=await sb.from("orders").update(upd2).eq("id",o.id);
        }
        if(res&&res.error){ __rollback(); return false; }
      }
      if(ns==="delivered"){
        // FIXED (C1): bump the shop's completed-orders/tier via RPC (see above).
        // A missing RPC (SQL not run yet) is ignored — the local state is still right.
        try{ await sb.rpc("bump_shop_completed",{p_shop_id:o.shopId}); }catch(e){}
      }
    }catch(e){ __rollback(); return false; }
  }
  // Audit 2026-12-19: arrived/delivered shop notifications. The
  // send_notification RPC allow-list gains these titles in Part 38;
  // until Htoo runs it the RPC rejects and addNotif only logs —
  // the status flow is never blocked.
  if(ns==="arrived_shop")addNotif("shop","Biker ဆိုင်ရောက်ပြီ",o.id+" အတွက် Biker ဆိုင်ရောက်ပါပြီ",o.id);
  if(ns==="arrived_shop"||ns==="picked_up"){try{await syncOrderCustomers();render();}catch(e){}}
  if(ns==="delivered")addNotif("shop","ပို့ပြီးပါပြီ",o.id+" ကို ပို့ပြီးပါပြီ",o.id);
  showMsg("အခြေအနေ: "+sl(ns)+" (ဓာတ်ပုံသက်သေ မှတ်တမ်းတင်ပြီး)"+(photoWarn?" — ဓာတ်ပုံကို အွန်လိုင်းသို့ မတင်နိုင်ပါ၊ ဖုန်းထဲမှာပဲ သိမ်းထားသည်":""));
  return true;
}


export function renderKycPhotos(x){
  if(!x.nrcPhotoPath&&!x.selfiePhotoPath&&!x.nrcBackPhotoPath&&!x.holdNrcPhotoPath&&!x.nrcPhoto&&!x.selfiePhoto&&!x.nrcBackPhoto&&!x.holdNrcPhoto)return '<p style="font-size:11px;color:#9ca3af;margin-top:6px">KYC ဓာတ်ပုံ မရှိသေးပါ</p>';
  // FIXED: KYC photos are Storage paths, not base64 data URLs. Signed URLs are resolved by resolveKycPhotos() after render.
  // Any old base64 value (starting with data:) is never rendered.
  var h='<div class="proof-strip">';
  function kycImg(path,label,alt){
    if(!path||String(path).indexOf("data:")===0) return "";
    return '<div class="proof-item"><img class="proof-thumb vphoto kyc-photo" data-path="'+escapeHtml(path)+'" src="" alt="'+alt+'"><div>'+label+'</div></div>';
  }
  h+=kycImg(x.nrcPhotoPath||x.nrcPhoto||"","🪪 NRC အရှေ့","NRC");
  h+=kycImg(x.nrcBackPhotoPath||x.nrcBackPhoto||"","🪪 NRC အနောက်","NRC back");
  h+=kycImg(x.selfiePhotoPath||x.selfiePhoto||"","🤳 Selfie","Selfie");
  h+=kycImg(x.holdNrcPhotoPath||x.holdNrcPhoto||"","🤳 NRC ကိုင်ပြီး Selfie","Hold NRC");
  if(h.indexOf("kyc-photo")===-1) return '<p style="font-size:11px;color:#9ca3af;margin-top:6px">KYC ဓာတ်ပုံ မတွေ့ပါ။</p>';
  return h+'</div>';
}

export function rDetailModal(){
  if(!detailUserId)return "";
  var target=users().find(function(x){return x.id===detailUserId});
  if(!target)return "";
  var os=orders();
  var relOrders=target.role==="shop"
    ?os.filter(function(o){return o.shopId===target.id})
    :os.filter(function(o){return o.bikerId===target.id});

  var h='<div class="modal-backdrop" id="detailBackdrop"><div class="modal-card">'+
    '<div style="display:flex;justify-content:space-between;align-items:center">'+
    '<div><span class="id-chip">'+escapeHtml(target.codeId||target.id)+'</span><strong style="font-size:16px">'+escapeHtml(target.role==="shop"?target.shopName:target.name)+'</strong></div>'+
    '<button class="btn-sm btn-gray" id="closeDetail">✕</button></div>';

  h+='<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">'+
    '<span class="badge '+(target.isVerified?"badge-delivered":"badge-pending")+'">'+(target.isVerified?"✅ Verified KYC":"⏳ Pending KYC")+'</span>'+
    (target.isSuspended?'<span class="badge badge-suspended">🚫 Suspended</span>':'<span class="badge badge-accepted">Active</span>')+
    (target.role==="shop"?'<span class="badge badge-arrived_shop">Tier: '+(target.tier||"new").toUpperCase()+'</span>':'')+
    '</div>';

  h+='<div class="detail-kv">'+
    '<p><b>ID နံပါတ်:</b> '+(target.codeId||target.id)+'</p>'+
    (target.role==="shop"
      ?'<p><b>ဆိုင်အမည်:</b> '+escapeHtml(target.shopName)+'</p><p><b>ဆိုင်ရှင်အမည်:</b> '+escapeHtml(target.name)+'</p><p><b>လိပ်စာ:</b> '+escapeHtml(target.address||"-")+'</p>'
      :'<p><b>Biker အမည်:</b> '+escapeHtml(target.name)+'</p><p><b>ယာဉ်:</b> '+escapeHtml(target.vehicle||"-")+'</p>')+
    '<p><b>ဖုန်းနံပါတ်:</b> '+escapeHtml(target.phone)+'</p>'+
    '<p><b>Gmail:</b> '+escapeHtml(target.email||"-")+'</p>'+
    '<p><b>မွေးသက္ကရာဇ် (DOB):</b> '+escapeHtml(target.dob||"-")+'</p>'+
    '<p><b>မှတ်ပုံတင် (NRC):</b> '+escapeHtml(target.nrc||"-")+'</p>'+
    '<p><b>စကားဝှက်:</b> <span style="color:#065f46">လုံခြုံစွာ သိမ်းထားသည် · မြင်၍မရပါ</span></p>'+
    (target.role==="shop"
      ?'<p><b>ပြီးမြောက်အော်ဒါ:</b> '+(target.completedOrders||0)+' ကြောင်း</p>'
      :'<p><b>Subscription:</b> '+subLabel(target)+'</p>')+
    '<p><b>သက်ဆိုင်ရာ အော်ဒါ:</b> '+relOrders.length+' ကြောင်း</p>'+
    '</div>';

  h+='<p style="font-size:12px;font-weight:600;color:#374151">KYC ဓာတ်ပုံများ (နှိပ်၍ အကြီးကြည့်နိုင်သည်)</p>';
  h+=renderKycPhotos(target);

  var viewer=cur();
  var isAdmin=!!(viewer && viewer.role==="admin");
  if(isAdmin){
    h+='<div class="form-group" style="margin-top:12px"><label>Admin မှတ်ချက် (Internal Note)</label>'+
      '<textarea id="dNote" rows="2" placeholder="မှတ်ချက် ရေးထားရန်...">'+escapeHtml(target.adminNote||"")+'</textarea>'+
      '<button class="btn-sm btn-indigo" id="saveDNote" data-id="'+target.id+'" style="margin-top:6px">မှတ်ချက် သိမ်းမည်</button></div>';

    h+='<div style="margin-top:10px;padding-top:10px;border-top:1px dashed #e5e7eb">'+
      '<label style="font-size:12px;font-weight:600;color:#374151">စကားဝှက် ပြန်သတ်မှတ်ရန်</label>'+
      '<p style="font-size:12px;color:#6b7280;margin:4px 0 8px">Admin က စကားဝှက်ကို မမြင်၊ မသတ်မှတ်နိုင်ပါ။ User ရဲ့ Gmail သို့ reset link ပို့ပါ။</p>'+
      captchaSlotHtml("captchaAdminReset")+
      '<button class="btn-sm btn-orange" id="resetDPass" data-email="'+escapeHtml(target.email||"")+'" style="white-space:nowrap">Reset link ပို့မည်</button>'+
      '</div>';

    h+='<div style="display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid #e5e7eb;padding-top:12px;margin-top:10px">';
    // #10: item-price cap + admin raise (shops only).
    if(target.role==="shop"){
      var cap=effectiveCap(target);
      var co=target.completedOrders||0;
      h+='<div style="width:100%;padding:10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;margin-bottom:4px">';
      h+='<p style="font-size:13px;margin:0"><b>Cap:</b> '+n(cap)+' ကျပ် · ပြီးမြောက် '+co+' ကြောင်း</p>';
      if(target.tier==="trusted"){
        if(cap>=200000){
          h+='<p style="font-size:12px;color:#6b7280;margin:6px 0 0">အများဆုံး ၂ သိန်းရောက်ပြီ</p>';
        }else{
          var need=cap<150000?5:10;
          if(co>=need){
            h+='<button class="btn-sm btn-green dCapRaise" data-id="'+target.id+'" style="margin-top:8px">＋ ၅ သောင်း တိုးမည် → '+n(Math.min(cap+50000,200000))+' ကျပ်</button>';
          }else{
            h+='<button class="btn-sm" disabled style="margin-top:8px">＋ ၅ သောင်း တိုးမည်</button>';
            h+='<p style="font-size:12px;color:#6b7280;margin:6px 0 0">'+need+' ကြောင်း ပြည့်မှ တိုးနိုင်မယ် (နောက် '+(need-co)+' ကြောင်း လိုသေးတယ်)</p>';
          }
        }
      }else{
        h+='<p style="font-size:12px;color:#6b7280;margin:6px 0 0">Trusted ဖြစ်မှ cap တိုးနိုင်မယ်</p>';
      }
      h+='</div>';
    }
    if(!target.isVerified){
      h+='<button class="btn-sm btn-blue dVerify" data-id="'+target.id+'">✅ Verify KYC</button>';
    }
    if(target.role==="shop"&&target.tier==="new"){
      h+='<button class="btn-sm btn-green dTrust" data-id="'+target.id+'">⭐ Trusted လုပ်မည်</button>';
    }
    h+='<button class="btn-sm '+(target.isSuspended?"btn-green":"btn-red")+' dSusp" data-id="'+target.id+'">'+(target.isSuspended?"🔓 ပြန်ဖွင့်မည်":"🚫 Suspend လုပ်မည်")+'</button>';
    h+='<button class="btn-sm btn-red dBlacklist" data-id="'+target.id+'">⛔ Blacklist ထည့်မည်</button>';
    h+='</div>';
  }
  h+='</div></div>';
  return h;
}




export function rModals(){
  var h="";
  if(proofModal){
    h+='<div class="modal-backdrop" id="proofBackdrop"><div class="modal-card">'+
      '<h3 style="font-weight:700;font-size:16px">'+proofModal.title+'</h3>'+
      '<p style="font-size:12px;color:#6b7280;margin-top:4px">အော်ဒါ '+escapeHtml(proofModal.orderId)+' အတွက် ဓာတ်ပုံသက်သေ တင်ပေးပါ</p>'+
      '<div style="margin-top:12px">'+
        '<p style="font-size:12px;color:#4b5563;margin-bottom:8px">📷 ကင်မရာဖြင့် ရိုက်ရန် သို့မဟုတ် 📁 Gallery မှ ရွေးရန်</p>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
          '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="proofFileCam" accept="image/*" capture="environment" style="display:none"></label>'+
          '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="proofFileGal" accept="image/*" style="display:none"></label>'+
        '</div>'+
        '<input type="file" id="proofFile" accept="image/*" style="margin-top:8px;width:100%">'+
      '</div>'+
      (safePhotoUrl(proofModal.tempPhoto)?'<img class="modal-preview" src="'+escapeHtml(safePhotoUrl(proofModal.tempPhoto))+'" alt="Preview">':'<div class="modal-preview" style="display:flex;align-items:center;justify-content:center;height:130px;color:#9ca3af;font-size:13px">ဓာတ်ပုံ ရွေးချယ်ထားခြင်း မရှိသေးပါ</div>')+
      (proofModal.targetStatus==="delivered"?'<div class="form-group" style="margin-top:12px"><label>🔑 Delivery PIN (Customer ပြောတဲ့ ၄ လုံး)</label><input id="proofPin" type="text" inputmode="numeric" maxlength="4" placeholder="ဥပမာ - 4821" value="'+escapeHtml(proofModal.pin||"")+'"><p style="font-size:11px;color:#6b7280;margin-top:4px">PIN မရှိတဲ့ အော်ဒါအဟောင်းဆို ဖြည့်စရာ မလိုပါ</p></div>':'')+
      '<div class="row" style="margin-top:12px">'+
      '<button class="btn-sm btn-gray" id="cancelProof" style="flex:1;padding:11px">မလုပ်တော့ပါ</button>'+
      '<button class="btn-sm btn-green" id="confirmProof" style="flex:1.4;padding:11px">ဓာတ်ပုံဖြင့် အတည်ပြုမည်</button>'+
      '</div></div></div>';
  }
  if(viewPhotoUrl){
    h+='<div class="modal-backdrop" id="viewPhotoBackdrop" style="z-index:3000"><div class="modal-card" style="text-align:center">'+
      '<h3 style="font-weight:700;font-size:15px;margin-bottom:8px">ဓာတ်ပုံ ကြည့်ရန်</h3>'+
      '<img src="'+escapeHtml(safePhotoUrl(viewPhotoUrl))+'" style="width:100%;max-height:65vh;object-fit:contain;border-radius:12px" alt="Full">'+
      '<button class="btn btn-blue" id="closeViewPhoto" style="margin-top:12px">ပိတ်ရန်</button>'+
      '</div></div>';
  }
  if(trackOrderId){
    var tOrd=orders().find(function(x){return x.id===trackOrderId});
    h+='<div class="modal-backdrop" id="trackBackdrop"><div class="modal-card" style="text-align:left;max-width:520px">'+
      '<h3 style="font-weight:700;font-size:15px;margin-bottom:4px">📍 Live ခြေရာခံခြင်း — '+(tOrd?escapeHtml(tOrd.id):"")+'</h3>'+
      '<p id="trackLiveLabel" style="font-size:12px;color:#6b7280;margin-bottom:8px">'+(tOrd?("Biker: "+escapeHtml(tOrd.bikerName||"—")+" · "+sl(tOrd.status)):"")+'</p>'+
      '<div class="map-wrap"><div id="trackMapBox" style="height:320px"></div></div>'+
      '<p id="trackLiveAge" style="font-size:12px;color:#6b7280;margin-top:8px"></p>'+
      '<button class="btn btn-blue" id="closeTrackMap" style="margin-top:12px">ပိတ်ရန်</button>'+
      '</div></div>';
  }
  if(routeOrderId){
    var rOrd=orders().find(function(x){return x.id===routeOrderId});
    h+='<div class="modal-backdrop" id="routeBackdrop"><div class="modal-card" style="text-align:left;max-width:520px">'+
      '<h3 style="font-weight:700;font-size:15px;margin-bottom:4px">🗺️ လမ်းကြောင်း — '+(rOrd?escapeHtml(rOrd.id):"")+'</h3>'+
      '<p style="font-size:12px;color:#6b7280;margin-bottom:8px">'+(rOrd?("🏪 "+escapeHtml(rOrd.pickupTownship)+" → 📍 "+escapeHtml(rOrd.dropoffTownship)):"")+'</p>'+
      '<div class="map-wrap"><div id="routeMapBox" style="height:320px"></div></div>'+
      '<button class="btn btn-blue" id="closeRouteMap" style="margin-top:12px">ပိတ်ရန်</button>'+
      '</div></div>';
  }
  h+=rDetailModal();
  h+=rForgotModal();
  h+=rChangePassModal();
  h+=rRecoveryModal();
  return h;
}

// Audit 2026-12-19: form inputs were lost on re-render (realtime
// sync / showMsg timer rebuilds #app while the user is typing).
// Track fields the user actually typed in; snapshot their values
// before the rebuild and restore them after. Fields that vanish
// (submit success, tab switch away) are forgotten, so stale values
// never resurrect. Password/file fields are never preserved.
var __dirtyInputs={};
if(!window.__emerdDirtyTracked){
  window.__emerdDirtyTracked=true;
  document.addEventListener("input",function(e){
    var t=e.target;
    if(t&&t.id&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT")&&t.type!=="password"&&t.type!=="file")__dirtyInputs[t.id]=true;
  },true);
  document.addEventListener("change",function(e){
    var t=e.target;
    if(t&&t.id&&t.tagName==="SELECT")__dirtyInputs[t.id]=true;
  },true);
}
export function render(){
  var u=cur();
  var app=document.getElementById("app");
  var __snap={},__focusId=null,__selStart=null,__selEnd=null;
  try{
    Object.keys(__dirtyInputs).forEach(function(id){
      var el=document.getElementById(id);
      if(el)__snap[id]=(el.type==="checkbox"||el.type==="radio")?{checked:el.checked}:{value:el.value};
    });
    var ae=document.activeElement;
    if(ae&&ae.id&&__snap[ae.id]){__focusId=ae.id;try{__selStart=ae.selectionStart;__selEnd=ae.selectionEnd;}catch(e){}}
  }catch(e){}
  // ?track= link wins over session boot: a shop/biker/admin opening a
  // customer tracking link sees the public tracking page, not their home.
  // "← EmerD ပင်မသို့" strips the query and returns to the app.
  var pubTrack=!!publicTrackId();
  document.body.className = (!pubTrack&&u) ? ("theme-" + u.role) : "";
  var html="";
  if(pubTrack)html=rPublicTrack();
  else if(mfaGate)html=rMfaGate();
  else if(!u)html=(authMode==="register"?rRegister():rLogin());
  else if(u.role==="shop")html=rShop(u);
  else if(u.role==="biker")html=rBiker(u);
  else if(u.role==="admin")html=rAdmin(u);
  if(pubTrack&&publicTrackData===null&&!publicTrackFetching){setPublicTrackFetching(true);fetchPublicTrack();}
  app.innerHTML=pubTrack?html:((showTerms?rTermsModal():"")+(showRateCard?rRateCardModal():"")+rConfirmModal()+(u&&!mfaGate?rNotifPanel(u.role):"")+html+(mfaGate?"":rModals()+rMfaModal()));
  try{
    Object.keys(__snap).forEach(function(id){
      var el=document.getElementById(id);
      if(!el){delete __dirtyInputs[id];return;}
      if("checked" in __snap[id])el.checked=__snap[id].checked;
      else if(el.value!==__snap[id].value)el.value=__snap[id].value;
    });
    if(__focusId){
      var fel=document.getElementById(__focusId);
      if(fel){fel.focus();try{if(__selStart!=null)fel.setSelectionRange(__selStart,__selEnd);}catch(e){}}
    }
  }catch(e){}
  bind();
  resolveKycPhotos();
  resolveProofPhotos();
  if(!pubTrack&&u&&u.role==="shop"&&shopTab==="form"&&!proofModal&&!viewPhotoUrl&&!detailUserId)initMap();
  if(!pubTrack&&trackOrderId)initTrackMap();
  if(pubTrack&&publicTrackData&&!publicTrackData.error&&!publicTrackData.notfound)initPublicTrackMap();
  if(!pubTrack&&routeOrderId)initRouteMap();
  if(!pubTrack&&u&&u.role==="admin"&&adminTab==="livemap")initAdminLiveMap();
  if(!pubTrack&&u&&!mfaGate&&u.role==="admin"&&adminTab==="pixel")initPixelMap(); else stopPixelMap();
  manageLivePush();
}


export function rTermsModal(){
  if(!showTerms)return "";
  return '<div class="modal-backdrop" id="termsBackdrop"><div class="modal-card">'+
    '<h2 style="font-weight:700;margin-bottom:10px">စည်းမျဉ်းစည်းကမ်းများ</h2>'+
    '<div style="font-size:13px;line-height:1.55;color:#374151;max-height:55vh;overflow-y:auto">'+
    '<p style="margin-bottom:8px"><b>၁။ Platform အသုံးပြုခြင်း</b><br>EmerD သည် ရန်ကုန်မြို့ same-day delivery ချိတ်ဆက်ပေးတဲ့ platform ဖြစ်ပါတယ်။ ဆိုင်ရှင်၊ Biker နှင့် Admin သုံးမျိုး ရှိပါတယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၂။ အကောင့်ဖွင့်ခြင်း နှင့် KYC</b><br>အကောင့်ဖွင့်တဲ့အခါ ဖုန်း + Gmail OTP နဲ့ အတည်ပြုရမယ်။ မှတ်ပုံတင် (NRC) အရှေ့ဘက် ဓာတ်ပုံ နှင့် မျက်နှာ Selfie တင်ရမယ်။ Selfie ပုံကို တစ်ဖက်လူ (ဆိုင်/Biker) က profile ပုံအဖြစ် မြင်ရမယ်။ Admin က အတည်ပြုပြီးမှ အလုပ်လုပ်လို့ ရမယ်။ အချက်အလက် အမှား/အတု တင်ရင် အကောင့် ပိတ်နိုင်တယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၃။ Biker Subscription</b><br>Biker အကောင့်အသစ်တိုင်း <b>၁၄ ရက် အခမဲ့</b> စမ်းသုံးနိုင်တယ်။ ပြီးရင် တစ်ပတ် <b>၅,၀၀၀ ကျပ်</b> (၇ ရက်) ဒါမှမဟုတ် တစ်လ <b>၁၅,၀၀၀ ကျပ်</b> (၃၀ ရက်) ပေးရမယ်။ သက်တမ်းကုန်ရင် အော်ဒါ အသစ် လက်ခံလို့ မရဘူး (လက်ခံပြီးသား အော်ဒါတွေတော့ ဆက်ပို့လို့ ရတယ်)။ ဆိုင်ဘက်က လက်ရှိ အခမဲ့ သုံးနိုင်တယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၄။ ပို့ခ</b><br><b>Same-day:</b> ၂.၅ km အထိ ၄,၀၀၀ ကျပ်၊ နောက် km တိုင်း +၅၀၀ ကျပ် (km အပြည့် မဟုတ်လည်း အပြည့် တွက်တယ်)။ ၄ kg ကျော်ရင် kg တိုင်း +၅၀၀ ကျပ်။ ပို့ခကို တင်ချိန်မှာ တွက်ပြီး <b>သော့ခတ်ထားတယ်</b> — ပို့ဆောင်နေစဉ် ဈေး လုံးဝ မပြောင်းဘူး။ <b>Bulk:</b> မြို့နယ်အလိုက် ဈေးအသေ (ပို့ခဇယား ကြည့်ပါ)။ မြို့ထဲ အပိုကြေး မရှိဘူး။</p>'+
    '<p style="margin-bottom:8px"><b>၅။ ငွေပေးချေမှု နှင့် ကြိုရှင်း</b><br>Biker က ဆိုင်မှာ ပစ္စည်းဖိုး <b>ကြိုရှင်း</b>ပေးရမယ်။ ဖောက်သည်ဆီက ပစ္စည်းဖိုး + ပို့ခ ပြန်ကောက်မယ်။ နေ့ချင်းအော်ဒါမှာ ဆိုင်၏ ကြိုရှင်း ကန့်သတ်ပမာဏ (ဆိုင်အသစ် <b>၃၀,၀၀၀ ကျပ်</b>၊ ယုံကြည်ရတဲ့ဆိုင် <b>၁၀၀,၀၀၀ ကျပ်</b>၊ Admin က တိုးပေးပါက <b>၂၀၀,၀၀၀ ကျပ်</b> အထိ) အတွင်းသာ တင်နိုင်တယ်။ အစုလိုက် (Bulk) အော်ဒါမှာ ပမာဏ ကန့်သတ်ချက် မရှိဘူး။ ငွေကို ဆိုင်နှင့် Biker တိုက်ရိုက် ပေးကြတယ် — EmerD က ငွေ ကိုင်မထားဘူး။ <b>ငွေရပြီးသား</b> အော်ဒါမှာ Biker ကြိုရှင်း မလိုဘူး၊ Customer ထပ်ပေးစရာ မရှိဘူး၊ ဆိုင်က ပို့ခကို Biker ပစ္စည်းလာယူချိန် ကြိုပေးရမယ်။ <b>ပစ္စည်းဖိုး ရပြီး</b> အော်ဒါမှာ Customer က ပို့ခပဲ ပေးရမယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၆။ ပစ္စည်း စစ်ဆေးခြင်း</b><br>Biker က ကောက်တဲ့အခါ ပစ္စည်း ဖွင့်စစ်ရမယ်။ ဆိုင်က စစ်ဆေးခွင့် မပေးရင် <b>အော်ဒါကို မယူရဘူး</b>။ ဖော်ပြထားတဲ့ အလေးချိန်/အရွယ်အစား နှင့် မကိုက်ရင် အော်ဒါ ပြန်အပ်မယ် / တိုင်လို့ ရမယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၇။ Delivery PIN</b><br>Same-day အော်ဒါတိုင်း PIN ၄ လုံး ပါတယ်။ ဆိုင်က ဖောက်သည်ကို PIN ပြောပေးရမယ်။ Biker က ဖောက်သည် ပြောတဲ့ PIN ကိုက်မှ ပို့ပြီးလို့ သတ်မှတ်မယ်။ Bulk (၅/၁၀ ခု) မှာ PIN မပါဘူး — ဓာတ်ပုံ သက်သေနဲ့ အတည်ပြုမယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၈။ ဓာတ်ပုံ သက်သေ</b><br>ကောက်တဲ့အခါ နှင့် ပို့တဲ့အခါ ဓာတ်ပုံ ရိုက်ရမယ်။ ဓာတ်ပုံ မရှိရင် ပို့ပြီးလို့ မသတ်မှတ်ဘူး။ <b>အငြင်းပွားမှုကို ပို့ပြီး ၁၄ ရက်အတွင်း တင်ရမယ်</b> — သက်သေဓာတ်ပုံတွေကို ပို့ပြီး ၁၄ ရက် ကျော်ရင် အလိုအလျောက် ဖျက်ပါတယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၉။ ပြန်အမ်းခြင်း (Return)</b><br>ဖောက်သည် လက်မခံရင် နောက်နေ့ ပြန်ပို့မယ်။ ပြန်လာတဲ့ ပစ္စည်း: ဆိုင်က ပစ္စည်းဖိုး <b>အပြည့် ပြန်အမ်းရမယ်</b>၊ ပြန်ပို့ခကို ဆိုင်က <b>တစ်ဝက်</b> ပေးရမယ်။ အစုလိုက် (Bulk) မှာ ပြန်လာတဲ့ ပစ္စည်းအတွက် အဲဒီနေရာ၏ ပို့ခ တစ်ဝက်ကို ဆိုင်က ပေးရမယ်၊ ပစ္စည်းဖိုး အပြည့် ပြန်အမ်းရမယ်။</p>'+
    '<p style="margin-bottom:8px"><b>၁၀။ အစုလိုက် (Bulk)</b><br>၅ ခု / ၁၀ ခု။ ဒီနေ့ ကောက်၊ မနက်ဖြန် သို့မဟုတ် တဘက်ခါ ရောက်။ Same-day မပါဘူး။ ပို့ခ မြို့နယ်အလိုက် ဈေးအသေ (ပို့ခဇယား ကြည့်ပါ)။ Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းမယ်။ ဆိုင်မှာ လိပ်စာ အတည်ပြုနိုင်တဲ့ အိမ်/ဆိုင် ရှိရမယ်။ ဖောက်သည် လက်မခံရင် ဆိုင်က ပစ္စည်းဖိုး အပြည့် ပြန်အမ်းရမယ်။</p>'+
    '<p style="margin-bottom:8px;background:#fef2f2;padding:10px;border-radius:8px;border-left:4px solid #dc2626"><b>၁၁။ ကာကွယ်မှု (Protection) — အရေးကြီး</b><br>App ထဲက တင်တဲ့ အော်ဒါမှာ ပြဿနာ ဖြစ်ရင် EmerD က ကူညီမယ်: Biker/ဆိုင် ရဲ့ အတည်ပြုထားတဲ့ အချက်အလက် (နာမည်၊ ဖုန်း) ပေးမယ်၊ Admin က ကြားဝင် ညှိနှိုင်းပေးမယ်၊ မှားတဲ့ Biker/ဆိုင် ကို ရပ်ဆိုင်းမယ် / အကောင့် ပိတ်မယ်၊ ဓာတ်ပုံ + PIN သက်သေနဲ့ ဘယ်သူ မှားလဲ ဆုံးဖြတ်မယ်။<br><br><b>ငွေ အပြည့် ပြန်လျော်ပေးတာ မဟုတ်ဘူး</b> — ကူညီမှု၊ သတင်းအချက်အလက်၊ ကြားဝင်ဖြေရှင်းမှုနှင့် အရေးယူမှုသာ ဖြစ်တယ်။ App အပြင်မှာ တိုက်ရိုက် ချိတ်ပြီး ပြဿနာ ဖြစ်ရင် EmerD က ဘာမှ ကူညီပေးလို့ မရဘူး။</p>'+
    '<p style="margin-bottom:8px"><b>၁၂။ တားမြစ်ချက်များ</b><br>အချက်အလက် အတု တင်ခြင်း၊ သူများ အကောင့် သုံးခြင်း၊ ခြိမ်းခြောက်ခြင်း၊ လိမ်လည်ခြင်း မလုပ်ရဘူး။ Platform က ရတဲ့ ဆိုင်/ဖောက်သည် အချက်အလက်ကို App အပြင်မှာ အမြဲ ချိတ်ဆက်ဖို့ သုံးရင် အဲဒီအော်ဒါတွေ EmerD ကာကွယ်မှု မရဘူး (အချက် ၁၁ ကြည့်ပါ)။</p>'+
    '<p style="margin-bottom:8px"><b>၁၃။ သဘောတူခြင်း</b><br>အကောင့်ဖွင့်ခြင်း / App သုံးခြင်း = ဒီစည်းမျဉ်းတွေ ဖတ်ပြီး သဘောတူပြီးသား လို့ သတ်မှတ်တယ်။ EmerD က စည်းမျဉ်းကို လိုအပ်ရင် ပြင်နိုင်တယ် — ပြင်ရင် အကြောင်းကြားမယ်။</p>'+
    '</div>'+
    '<button class="btn btn-blue" id="closeTerms" style="margin-top:14px">ပိတ်ရန်</button>'+
    '</div></div>';
}



export function rNotifPanel(role){
  if(!showNotif)return "";
  var list=notifs().filter(function(n){return n.role===role});
  var h='<div class="modal-backdrop" id="notifBackdrop"><div class="modal-card" style="max-height:70vh">'+
    '<h3 style="font-weight:700;margin-bottom:10px">🔔 အကြောင်းကြားချက်</h3>'+
    '<div style="max-height:50vh;overflow-y:auto">';
  if(list.length===0)h+='<p style="color:#9ca3af;text-align:center;padding:20px">မရှိသေးပါ</p>';
  else list.forEach(function(n){
    h+='<div class="card" style="margin-bottom:8px;border:1px solid #e5e7eb;opacity:'+(n.read?0.6:1)+'">'+
      '<p style="font-weight:600">'+escapeHtml(n.title)+'</p>'+
      '<p style="font-size:13px;color:#4b5563">'+escapeHtml(n.body)+'</p>'+
      '<p style="font-size:11px;color:#9ca3af">'+new Date(n.createdAt).toLocaleString()+'</p></div>';
  });
  h+='</div><button class="btn btn-blue" id="closeNotif" style="margin-top:12px">ပိတ်ရန်</button></div></div>';
  return h;
}
export function rTrack(){
  var h='<div class="login-wrap"><div class="login-card" style="max-width:460px">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">'+
    '<h1 style="font-size:19px;text-align:left">အော်ဒါ ခြေရာခံရန်</h1>'+
    '<button id="backFromTrack" style="background:#f3f4f6;color:#374151;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600">← နောက်သို့</button></div>';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
  h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
  h+='<div class="form-group"><label>Customer ဖုန်းနံပါတ်</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
  h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
  h+='<div id="trackResult" style="margin-top:16px"></div>';
  h+='</div></div>';
  return h;
}

export function renderTrackResult(o){
  if(!o)return '<div class="card" style="background:#fef2f2;color:#991b1b">အော်ဒါ မတွေ့ပါ သို့မဟုတ် ဖုန်းနံပါတ် မကိုက်ညီပါ</div>';
  var steps=["pending","accepted","arrived_shop","picked_up","delivered"];
  var labels={"pending":"အော်ဒါတင်ပြီး","accepted":"Biker လက်ခံပြီး","arrived_shop":"ဆိုင်ရောက်","picked_up":"ပစ္စည်းယူပြီး","delivered":"ပို့ပြီး"};
  var curIdx=steps.indexOf(o.status);
  var h='<div class="card"><p class="oid" style="font-weight:700;font-size:16px">'+o.id+'</p>';
  h+='<p style="margin:4px 0">'+escapeHtml(o.shopName)+'</p>';
  h+='<p style="font-size:13px">ပစ္စည်း: '+n(o.itemPrice)+' · ပို့ခ: '+n(o.deliveryFee)+' · ကောက်ရန်: <b>'+n(collectAmt(o))+'</b> ကျပ်</p>';
  h+='<div style="margin:12px 0">';
  steps.forEach(function(s,i){
    var done=i<=curIdx;
    var icon=done?"✅":"⬜";
    var color=done?"#16a34a":"#9ca3af";
    h+='<p style="margin:4px 0;color:'+color+'">'+icon+' '+labels[s]+'</p>';
  });
  if(o.status==="returned")h+='<p style="color:#ea580c">⚠️ ပစ္စည်းပြန်အမ်းပြီး</p>';
  if(o.status==="cancelled")h+='<p style="color:#dc2626">❌ ပယ်ဖျက်ပြီး</p>';
  h+='</div>';
  if(o.bikerName)h+='<p style="font-size:13px">Biker: <b>'+escapeHtml(o.bikerName)+'</b></p>';
  h+='<p style="font-size:12px;color:#6b7280;margin-top:8px">လိပ်စာ: '+escapeHtml(o.dropoffTownship)+' (အသေးစိတ် မပြပါ)</p>';
  h+='</div>';
  return h;
}


// Customer tracking link (?track=ORD...): public, login-free view.
// Data comes ONLY from the track_order RPC (safe fields: no customer
// phone, no PIN, no other orders). Polls every 20s while open.
export function publicTrackId(){ try{ var m=window.location.search.match(/[?&]track=([A-Za-z0-9]+)/); return m?m[1]:null; }catch(e){ return null; } }
export function trackLinkFor(id){ return window.location.origin+window.location.pathname+"?track="+id; }
export function fetchPublicTrack(){
  var id=publicTrackId(); if(!id)return;
  sb.rpc("track_order",{p_order_id:id}).then(function(res){
    if(res.error)setPublicTrackData({error:res.error.message||"rpc"});
    else if(!res.data)setPublicTrackData({notfound:true});
    else { var d=res.data; delete d.biker_phone; delete d.pu_lat; delete d.pu_lng; delete d.do_lat; delete d.do_lng; delete d.biker_lat; delete d.biker_lng; delete d.biker_loc_at; setPublicTrackData(d); }
    setPublicTrackFetching(false);
    if(!publicTrackTimer)setPublicTrackTimer(setInterval(function(){ if(publicTrackId())fetchPublicTrack(); },20000));
    render();
  }).catch(function(){ setPublicTrackData({error:"net"}); setPublicTrackFetching(false); render(); });
}
export function pubTrackMsg(s){
  return {"pending":"Biker စောင့်နေပါတယ် — မကြာခင် လက်ခံပါလိမ့်မယ်","accepted":"Biker လက်ခံပြီးပါပြီ — ဆိုင်ကို သွားနေပါတယ်","arrived_shop":"Biker ဆိုင်ရောက်ပါပြီ — ပစ္စည်း ယူနေပါတယ်","picked_up":"ပစ္စည်း ယူပြီးပါပြီ — သင့်ဆီ လာနေပါတယ်","delivered":"ပစ္စည်း ရောက်ရှိပါပြီ — ကျေးဇူးတင်ပါတယ်","returned":"ပစ္စည်း ပြန်အမ်းပြီး — ဆိုင်ကို ဆက်သွယ်ပါ","cancelled":"ဒီအော်ဒါကို ပယ်ဖျက်လိုက်ပါပြီ"}[s]||"";
}
export function rPublicTrack(){
  var id=publicTrackId();
  var h='<div class="login-wrap"><div class="login-card" style="max-width:460px;text-align:left">';
  h+='<h1 style="font-size:19px;text-align:left">သင့်ပစ္စည်း ဘယ်ရောက်နေပြီလဲ?</h1>';
  if(publicTrackData===null){
    h+='<p style="color:#6b7280;margin-top:12px">ရှာနေသည်…</p>';
  } else if(publicTrackData.error){
    h+='<div class="card" style="background:#fef2f2;color:#991b1b;margin-top:12px">Tracking စနစ် မဖွင့်ရသေးပါ — ဆိုင်ကို မေးကြည့်ပါ</div>';
  } else if(publicTrackData.expired){
    h+='<div class="card" style="background:#fef3c7;color:#92400e;margin-top:12px">ဒီ tracking link သက်တမ်းကုန်ပါပြီ — မေးစရာ ရှိရင် ဆိုင်ကို ဆက်သွယ်ပါ</div>';
  } else if(publicTrackData.notfound){
    h+='<div class="card" style="background:#fef2f2;color:#991b1b;margin-top:12px">အော်ဒါ မတွေ့ပါ — Link စစ်ကြည့်ပါ</div>';
  } else {
    var o=publicTrackData;
    h+='<p style="font-size:12px;color:#6b7280;margin-top:4px">'+escapeHtml(o.id||id)+' · '+escapeHtml(o.shop_name||"")+'</p>';
    var active=(o.status==="pending"||o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up");
    h+='<div style="background:#dcfce7;border:1px solid #86efac;border-radius:10px;padding:10px 12px;margin-top:12px"><div style="font-size:14px;color:#166534;font-weight:700">'+escapeHtml(pubTrackMsg(o.status))+'</div></div>';
    var steps=["accepted","arrived_shop","picked_up","delivered"];
    var labels={"accepted":"လက်ခံပြီး","arrived_shop":"ဆိုင်ရောက်","picked_up":"ပစ္စည်းယူပြီး","delivered":"ပို့ပြီး"};
    var curIdx=steps.indexOf(o.status);
    var pct=o.status==="delivered"?100:(curIdx<0?8:[33,55,75][curIdx]);
    h+='<div style="display:flex;justify-content:space-between;font-size:12px;color:#6b7280;margin-top:12px">';
    steps.forEach(function(s,i){ h+='<span style="'+(i<=curIdx?"color:#16a34a;font-weight:700":"")+'">'+labels[s]+(i<=curIdx?" ✓":"")+'</span>'; });
    h+='</div><div style="height:8px;background:#f3f4f6;border-radius:6px;margin-top:8px;overflow:hidden"><div style="width:'+pct+'%;height:100%;background:#16a34a"></div></div>';
    h+='<div style="font-size:15px;font-weight:700;text-align:center;margin-top:14px">🏪 '+escapeHtml(o.pickup_township||"")+' → 📍 '+escapeHtml(o.dropoff_township||"")+'</div>';
    if(o.status!=="delivered"&&o.status!=="cancelled"&&o.status!=="returned"){
      if(o.pay_type==="prepaid_all"){
        h+='<div style="background:#dcfce7;border:1px solid #86efac;border-radius:10px;padding:10px 12px;margin-top:12px"><div style="font-size:14px;color:#166534"><b>✅ ငွေရပြီးသား — ထပ်ပေးစရာ မရှိပါ</b></div></div>';
      }else if(o.pay_type==="prepaid_item"){
        h+='<div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;margin-top:12px"><div style="font-size:14px;color:#92400e"><b>ပေးရမယ့် ငွေ: '+n(Number(o.delivery_fee)||0)+' ကျပ် (ပို့ခပဲ)</b></div><div style="font-size:12px;color:#92400e;margin-top:3px">ပစ္စည်းဖိုး ပေးပြီးသား — ပို့ခပဲ ငွေသား ပြင်ထားပေးပါ</div></div>';
      }else{
        h+='<div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;margin-top:12px"><div style="font-size:14px;color:#92400e"><b>ပေးရမယ့် ငွေ: '+n(Number(o.total_amount)||0)+' ကျပ်</b></div><div style="font-size:12px;color:#92400e;margin-top:3px">ပစ္စည်းဖိုး '+n(Number(o.item_price)||0)+' + ပို့ခ '+n(Number(o.delivery_fee)||0)+' — ငွေသား ပြင်ထားပေးပါ</div></div>';
      }
    }
    if(o.biker_name){
      h+='<div style="text-align:center;padding:10px 0;border-radius:9px;border:1px solid #e5e7eb;font-size:13px;margin-top:12px">🛵 Biker: '+escapeHtml(o.biker_name)+(o.biker_vehicle?' · '+escapeHtml(o.biker_vehicle):'')+'</div>';
    }
    if(active)h+='<div style="font-size:13px;background:#f3f4f6;border-radius:9px;padding:10px 12px;margin-top:12px">Biker ရောက်ရင် <b>ဆိုင်က ပြောတဲ့ PIN ၄ လုံး</b> ပြောပေးပါ</div>';
    h+='<p style="font-size:12px;color:#6b7280;margin-top:12px;text-align:center">မေးစရာ ရှိရင် '+escapeHtml(o.shop_name||"ဆိုင်")+' ဆိုင်ကို ဆက်သွယ်ပါ</p>';
  }
  h+='<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-blue" id="pubTrackRefresh" style="flex:1">↻ ပြန်ကြည့်ရန်</button><button class="btn glass-secondary" id="pubTrackHome" style="flex:1">← EmerD ပင်မသို့</button></div>';
  h+='</div></div>';
  return h;
}
export function rcTable(rows){
  var h='<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:10px">';
  rows.forEach(function(r,i){
    h+='<tr style="'+(i===0?'background:#eff6ff;font-weight:700;':'')+'"><td style="padding:7px 8px;border:1px solid #e5e7eb">'+r[0]+'</td><td style="padding:7px 8px;border:1px solid #e5e7eb;text-align:right">'+r[1]+'</td></tr>';
  });
  return h+'</table>';
}
export function rcSameHtml(){
  var kms=[2.5,3,4,5,6,7,8,9,10,12,15,18,20];
  var rows=[["အကွာအဝေး","ပို့ခ"]];
  kms.forEach(function(km){ rows.push([(km===2.5?"2.5 km အထိ":km+" km"),n(fee(km,false))+" ကျပ်"]); });
  var h='<h3 style="font-weight:700;margin-bottom:6px">အကွာအဝေးအလိုက် ပို့ခ</h3>'+rcTable(rows);
  h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">2.5 km ကျော်ရင် 1 km တိုင်း 500 ကျပ် ထပ်ပေါင်းမယ် (km အစိတ်အပိုင်း ကျန်ရင် 1 km အပြည့် တွက်မယ်)။</p>';
  var kgs=[4,5,6,8,10,15,18];
  var wrows=[["အလေးချိန်","ထပ်ပေါင်း"]];
  kgs.forEach(function(kg){ wrows.push([(kg===4?"4 kg အထိ":kg+" kg"),(weightFee(kg)===0?"—":("+"+n(weightFee(kg))+" ကျပ်"))]); });
  h+='<h3 style="font-weight:700;margin-bottom:6px">အလေးချိန် ထပ်ပေါင်း</h3>'+rcTable(wrows);
  h+='<p style="font-size:12px;color:#6b7280;margin-bottom:6px">4 kg ကျော်ရင် 1 kg တိုင်း 500 ကျပ် ထပ်ပေါင်းမယ် (kg အစိတ်အပိုင်း ကျန်ရင် 1 kg အပြည့် တွက်မယ်)။</p>';
  h+='<div style="background:#eff6ff;border-radius:8px;padding:10px 12px;font-size:13px;margin-top:8px"><b>ဥပမာ:</b> 5 km + 8 kg = 5,500 + 2,000 = <b>7,500 ကျပ်</b></div>';
  h+='<p style="font-size:12px;color:#6b7280;margin-top:10px">🔒 ပို့ခကို အော်ဒါတင်ချိန်က ဈေးအတိုင်း သော့ခတ်ထားသည် — လမ်းမှာ ဈေး မပြောင်းပါ။ မြို့ထဲ ထပ်ပေါင်း မရှိပါ။</p>';
  return h;
}
export function rcBulkHtml(){
  var origins=bulkOrigins();
  var o=origins.find(function(t){return t.name===rateCardOrigin})||origins[origins.length-1];
  var h='<div class="form-group"><label>ဆိုင်ရှိရာ မြို့နယ်</label><select id="rcOrigin">'+origins.map(function(t){return '<option'+(t.name===o.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>';}).join("")+'</select></div>';
  var sp=bulkFee5(o,o);
  h+='<p style="margin-bottom:8px"><b>ကိုယ့်မြို့နယ်ထဲကိုယ်:</b> '+n(sp)+' ကျပ် <span style="color:#6b7280;font-size:12px">(၅ ခုရော ၁၀ ခုရော အတူတူ)</span></p>';
  var groups={5000:[],5500:[],6000:[]};
  origins.forEach(function(d){ if(d.name!==o.name)groups[bulkFee5(o,d)].push(d.name); });
  [5000,5500,6000].forEach(function(b){
    h+='<p style="margin-bottom:8px"><b>'+n(b)+' ကျပ်</b> <span style="color:#6b7280;font-size:12px">(၁၀ ခု: '+n(b-500)+')</span><br><span style="font-size:13px">'+(groups[b].length?escapeHtml(groups[b].join("၊ ")):"— မရှိ")+'</span></p>';
  });
  h+='<div style="background:#eff6ff;border-radius:8px;padding:10px 12px;font-size:13px;margin-top:8px">ဒီနေ့ကောက် → <b>မနက်ဖန် ဒါမှမဟုတ် တဘက်ခါ ရောက်</b> · နေ့ချင်း မပါဘူး<br>Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းပေးမည်</div>';
  return h;
}
export function rRateCardModal(){
  if(!showRateCard)return "";
  var h='<div class="modal-backdrop" id="rateCardBackdrop"><div class="modal-card" style="max-width:520px">'+
    '<h2 style="font-weight:700;margin-bottom:10px">📋 ပို့ခဇယား</h2>'+
    '<div class="pin-mode-bar" style="margin-bottom:12px">'+
    '<button type="button" class="pin-btn rcTab'+(rateCardTab==="same"?" active-pu":"")+'" data-rc="same">အရေးပေါ် (ဒီနေ့ရောက်)</button>'+
    '<button type="button" class="pin-btn rcTab'+(rateCardTab==="bulk"?" active-pu":"")+'" data-rc="bulk">အစုလိုက် (၅/၁၀ ခု)</button></div>'+
    '<div style="font-size:13px;line-height:1.55;color:#374151;max-height:55vh;overflow-y:auto">'+
    (rateCardTab==="same"?rcSameHtml():rcBulkHtml())+
    '</div>'+
    '<button class="btn btn-blue" id="closeRateCard" style="margin-top:14px">ပိတ်ရန်</button>'+
    '</div></div>';
  return h;
}






// Pagination (style A, numbered pages): 10 rows per page.
export function pgCount(total){return Math.max(1,Math.ceil(total/PAGE_SIZE));}
export function pgPage(key,total){
  var pages=pgCount(total),p=1;
  if(key==="orders")p=pgOrders; else if(key==="shops")p=pgShops; else if(key==="blacklist")p=pgBlacklist; else p=pgBikers;
  p=Math.max(1,Math.min(pages,p));
  if(key==="orders")pgOrders=p; else if(key==="shops")pgShops=p; else if(key==="blacklist")pgBlacklist=p; else pgBikers=p;
  return p;
}
export function pgSlice(arr,page){return arr.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);}
export function pgNums(page,pages){
  var nums=[],i;
  if(pages<=7){for(i=1;i<=pages;i++)nums.push(i);}
  else{
    nums.push(1);
    var s=Math.max(2,page-1),e=Math.min(pages-1,page+1);
    if(s>2)nums.push(0);
    for(i=s;i<=e;i++)nums.push(i);
    if(e<pages-1)nums.push(0);
    nums.push(pages);
  }
  return nums;
}
export function pagerHtml(key,page,total){
  var pages=pgCount(total);
  if(total<=PAGE_SIZE)return "";
  var h='<div class="pager" style="display:flex;gap:6px;align-items:center;justify-content:center;margin:14px 0 6px;flex-wrap:wrap">';
  h+='<button class="pg-btn" data-pg="'+key+'" data-p="'+(page-1)+'"'+(page<=1?' disabled':'')+'>« အရင်</button>';
  pgNums(page,pages).forEach(function(n){
    if(n===0)h+='<span style="color:#9ca3af;font-size:13px">…</span>';
    else h+='<button class="pg-btn'+(n===page?' active':'')+'" data-pg="'+key+'" data-p="'+n+'">'+n+'</button>';
  });
  h+='<button class="pg-btn" data-pg="'+key+'" data-p="'+(page+1)+'"'+(page>=pages?' disabled':'')+'>နောက် »</button>';
  h+='</div><p style="text-align:center;font-size:12px;color:#6b7280">စာမျက်နှာ '+page+' / '+pages+' · တစ်မျက်နှာ '+PAGE_SIZE+' ခု · စုစုပေါင်း '+total+' ခု</p>';
  return h;
}

export function syncRegInputs(){
  var el;
  el=document.getElementById("rShop");if(el)reg.shopName=el.value;
  el=document.getElementById("rName");if(el)reg.name=el.value;
  el=document.getElementById("rPhone");if(el)reg.phone=el.value;
  el=document.getElementById("rDob");if(el)reg.dob=el.value;
  el=document.getElementById("rNrc");if(el)reg.nrc=el.value;
  el=document.getElementById("rTs");if(el)reg.township=el.value;
  el=document.getElementById("rAddr");if(el)reg.address=el.value;
  el=document.getElementById("rVeh");if(el)reg.vehicle=el.value;
  el=document.getElementById("rEmail");if(el)reg.email=el.value;
  el=document.getElementById("rOtp");if(el)reg.otpInput=el.value;
  el=document.getElementById("rPass");if(el)reg.password=el.value;
  el=document.getElementById("rPass2");if(el)reg.password2=el.value;
  el=document.getElementById("agreeTerms");if(el)reg.agreed=el.checked;
}


// Address picker (2026-12-22): township -> ward dropdown -> street /
// landmark / YBS-stop autocomplete -> pin drops (draggable, fee
// recalcs via map sync). Mismatch warning is non-blocking.
export function updatePinWarnings(){
  [["puWarn",form.pickupTownship,form.puLat,form.puLng],["doWarn",form.dropoffTownship,form.doLat,form.doLng]].forEach(function(x){
    var el=document.getElementById(x[0]); if(!el)return;
    var near=nearestTownship(x[2],x[3]);
    var sel=TS_DATA.find(function(t){return t.name===x[1];});
    var far=sel?calcRoadKm(x[2],x[3],sel.lat,sel.lng):0;
    if(near.name!==x[1]&&far>2.5){
      el.textContent="⚠️ ရွေးထားတာ "+x[1]+"၊ pin က "+near.name+" ဘက် ရောက်နေတယ် — စစ်ကြည့်ပါ";
      el.style.display="block";
    }else el.style.display="none";
  });
}
function fillWardOptions(selId,tsName,current){
  var sel=document.getElementById(selId); if(!sel)return;
  loadTownshipData(tsName).then(function(d){
    if(!document.getElementById(selId)||!d)return;
    var cur2=sel.value||current||"";
    sel.innerHTML='<option value="">— ရပ်ကွက် ရွေးပါ —</option>'+(d.w||[]).map(function(w){
      return '<option value="'+escapeHtml(w[0])+'" data-lat="'+w[1]+'" data-lng="'+w[2]+'"'+(w[0]===cur2?' selected':'')+'>'+escapeHtml(w[0])+'</option>';
    }).join("");
  });
}
function setupAddrPicker(side){
  var tsId=side==="pickup"?"fpt":"fdt", wardSelId=side==="pickup"?"fpuwSel":"fdowSel",
      wardTxtId=side==="pickup"?"fpuw":"fdow", stId=side==="pickup"?"fpus":"fdos", sugId=stId+"Sug";
  var tsEl=document.getElementById(tsId), wardSel=document.getElementById(wardSelId),
      wardTxt=document.getElementById(wardTxtId), st=document.getElementById(stId), sug=document.getElementById(sugId);
  if(!tsEl||!st)return;
  fillWardOptions(wardSelId,tsEl.value,side==="pickup"?form.puWard:form.doWard);
  if(wardSel)wardSel.onchange=function(){
    var opt=wardSel.options[wardSel.selectedIndex];
    if(wardTxt)wardTxt.value=wardSel.value;
    if(side==="pickup")form.puWard=wardSel.value; else form.doWard=wardSel.value;
    if(opt&&opt.dataset.lat)moveFormPin(side,Number(opt.dataset.lat),Number(opt.dataset.lng));
  };
  var timer=null;
  st.addEventListener("input",function(){
    if(side==="pickup")form.puStreet=st.value; else form.doStreet=st.value;
    clearTimeout(timer);
    timer=setTimeout(function(){
      loadTownshipData(tsEl.value).then(function(d){
        if(!sug||document.getElementById(stId)!==st)return;
        var hits=searchAddress(d,st.value,8);
        if(!hits.length){sug.style.display="none";sug.innerHTML="";return;}
        sug.innerHTML=hits.map(function(h,i){
          return '<div data-i="'+i+'">'+ADDR_ICONS[h.cat]+' '+escapeHtml(h.name)+(h.en&&h.en!==h.name?' <span class="cat">'+escapeHtml(h.en)+'</span>':'')+' <span class="cat">· '+ADDR_CAT_LABEL[h.cat]+'</span></div>';
        }).join("");
        sug.style.display="block";
        Array.prototype.forEach.call(sug.children,function(div){
          div.onclick=function(){
            var h=hits[Number(div.dataset.i)];
            st.value=h.name;
            if(side==="pickup")form.puStreet=h.name; else form.doStreet=h.name;
            sug.style.display="none";
            moveFormPin(side,h.lat,h.lng);
          };
        });
      });
    },180);
  });
  st.addEventListener("blur",function(){setTimeout(function(){if(sug)sug.style.display="none";},200);});
}

export function updateFeePreview(){
  var fp=document.getElementById("fp"),fk=document.getElementById("fk"),fkg=document.getElementById("fkg");
  if(!fp||!fk)return;
  var p=Number(fp.value)||0,k=Number(fk.value)||0,kg=fkg?Number(fkg.value)||0:0;
  var fd=fee(k),fw=weightFee(kg),f=fd+fw;
  document.getElementById("lblItem").textContent=n(p)+" ကျပ်";
  // Prepaid types (2026-12-31): labels follow the chosen pay type.
  var pt=form.payType||"normal";
  var lp=document.getElementById("lblPrepay");
  var lpt=document.getElementById("lblPrepayTitle"),lpn=document.getElementById("lblPrepayNote"),lcap=document.getElementById("lblCapLine");
  var lil=document.getElementById("lblItemLabel"),ltl=document.getElementById("lblTotalLabel");
  if(pt==="prepaid_all"){
    if(lpt)lpt.textContent="💰 ဆိုင်က Biker ကို ပို့ခ ကြိုပေးရမယ်";
    if(lp)lp.textContent=n(f)+" ကျပ်";
    if(lpn)lpn.textContent="ပစ္စည်းဖိုး + ပို့ခ Customer ပေးပြီးသား — Biker ကြိုရှင်း မလိုပါ";
    if(lcap)lcap.style.display="none";
    if(lil)lil.textContent="ပစ္စည်းတန်ဖိုး (ရပြီး)";
    if(ltl)ltl.textContent="Customer ထပ်ပေးရန်";
  }else if(pt==="prepaid_item"){
    if(lpt)lpt.textContent="💰 Biker ကြိုရှင်းရမယ်";
    if(lp)lp.textContent="0 ကျပ်";
    if(lpn)lpn.textContent="ပစ္စည်းဖိုး ရပြီးသား — Customer က ပို့ခပဲ ပေးမယ်";
    if(lcap)lcap.style.display="none";
    if(lil)lil.textContent="ပစ္စည်းတန်ဖိုး (ရပြီး)";
    if(ltl)ltl.textContent="Customer ထံမှ ကောက်ခံမည့်ငွေ (ပို့ခပဲ)";
  }else{
    if(lpt)lpt.textContent="💰 Biker ကြိုရှင်းရမယ်";
    if(lp)lp.textContent=n(p)+" ကျပ်";
    if(lpn)lpn.textContent="Biker က ဆိုင်မှာ ကြိုရှင်းပြီး ဝယ်သူဆီက ပြန်ကောက်မယ်";
    if(lcap)lcap.style.display="";
    if(lil)lil.textContent="ပစ္စည်းတန်ဖိုး (Biker ကြိုရှင်းမည်)";
    if(ltl)ltl.textContent="Customer ထံမှ ကောက်ခံမည့်ငွေ";
  }
  var lkm=document.getElementById("lblKm");if(lkm)lkm.textContent=k;
  document.getElementById("lblFee").textContent=n(fd)+" ကျပ်";
  var lwr=document.getElementById("lblWRow");if(lwr)lwr.style.display=fw>0?"":"none";
  var lkg=document.getElementById("lblKg");if(lkg)lkg.textContent=kg;
  var lwf=document.getElementById("lblWFee");if(lwf)lwf.textContent=n(fw)+" ကျပ်";
  document.getElementById("lblTotal").textContent=n(pt==="prepaid_all"?0:pt==="prepaid_item"?f:p+f)+" ကျပ်";
}
// Bulk form live fee preview: per-stop table fee per leg, summed.
export function updateBulkFeePreview(){
  var oEl=document.getElementById("blkOrigin");
  if(!oEl)return;
  var oTs=bulkTsByName(oEl.value);
  var totalFee=0,totalPrepay=0,totalKg=0,needCar=false,carWhy="";
  for(var i=0;i<bulkTier;i++){
    var pEl=document.getElementById("blk_p"+i),kgEl=document.getElementById("blk_kg"+i),szEl=document.getElementById("blk_sz"+i),dtEl=document.getElementById("blk_dt"+i);
    var price=pEl?Number(pEl.value)||0:0,kg=kgEl?Number(kgEl.value)||0:0,sz=szEl?szEl.value:"သေး",dest=dtEl?dtEl.value:"";
    var feeEl=document.getElementById("blkFee"+i);
    if(feeEl){
      if(dest){var f=bulkStopFee(oTs,bulkTsByName(dest),bulkTier);feeEl.textContent=n(f)+" ကျပ်";totalFee+=f;}
      else feeEl.textContent="";
    }
    totalPrepay+=price;totalKg+=kg;
    if(sz==="ကြီး"){needCar=true;carWhy="ကြီး ပစ္စည်း ပါတယ်";}
  }
  if(totalKg>20){needCar=true;carWhy="စုစုပေါင်း "+(Math.round(totalKg*10)/10)+" kg (20 kg ကျော်သည်)";}
  var ft=document.getElementById("blkFeeTotal");if(ft)ft.textContent=n(totalFee)+" ကျပ်";
  var pt=document.getElementById("blkPrepayTotal");if(pt)pt.textContent=n(totalPrepay)+" ကျပ်";
  var wt=document.getElementById("blkWeightTotal");if(wt)wt.textContent=(Math.round(totalKg*10)/10)+" kg";
  var cr=document.getElementById("blkCarRow");if(cr)cr.style.display=needCar?"":"none";
  var cw=document.getElementById("blkCarWhy");if(cw)cw.textContent=carWhy;
  var gt=document.getElementById("blkGrandTotal");if(gt)gt.textContent=n(totalPrepay+totalFee)+" ကျပ်";
}

// MFA gate: profile row waiting for the 6-digit code after a
// password+captcha login (null when the gate came from boot restore).
var mfaPendingRow=null;
// Login completion shared by plain login and post-MFA-code login:
// sync everything, adopt the full synced profile, enter the app.
export async function finishLogin(row){
  setHasAuthSession(true);
  await clearStoredPassword(row.id);
  await syncUsersFromSupabase();
  await syncOrdersFromSupabase();
  await syncOrderPins();
  await syncDisputesFromSupabase();
  await syncSubReqsFromSupabase();
  await syncBlacklistFromSupabase();
  retryUnsyncedOrders();
  // G-04 (Part 27): profile_for_phone returns only id/email/role —
  // adopt the full synced profile, not the shrunk RPC row.
  var syncedMe = users().find(function(x){return x.id===row.id});
  if(syncedMe){ setCur(syncedMe); render(); } else adoptRow(row);
  resetPushBanner();
  initPush();
}

export function bind(){
  initCaptchaWidgets(); // G-14: no-op while TURNSTILE_SITE_KEY empty
  // MFA gate screen (Admin extra code)
  var mfaVerify=document.getElementById("mfaVerify");
  if(mfaVerify)mfaVerify.onclick=async function(){
    var code=(document.getElementById("mfaCode").value||"").trim();
    if(!/^\d{6}$/.test(code)){ setMfaGateErr("၆ လုံး code အပြည့် ရိုက်ထည့်ပါ"); render(); return; }
    mfaVerify.disabled=true; mfaVerify.textContent="စစ်ဆေးနေသည်...";
    var res=await mfaVerifyGateCode(code);
    if(!res.ok){
      setMfaGateErr("Code မမှန်ပါ — Authenticator app ထဲက လက်ရှိ code ကို ပြန်ရိုက်ပါ");
      render(); return;
    }
    setMfaGate(false);
    var row=mfaPendingRow; mfaPendingRow=null;
    if(row){ await finishLogin(row); }
    else{
      // Gate came from boot restore: session is AAL2 now, sync + enter.
      await syncUsersFromSupabase(); await syncOrdersFromSupabase();
      render(); initPush();
    }
  };
  var mfaCancel=document.getElementById("mfaCancel");
  if(mfaCancel)mfaCancel.onclick=async function(){
    try{ if(sb) await sb.auth.signOut(); }catch(e){}
    try{ if(sb) await sb.removeAllChannels(); }catch(e){}
    mfaPendingRow=null; clearMfaState();
    setHasAuthSession(false); setCur(null);
    ["yd6_u","yd6_o","yd6_t","yd6_sr","yd6_disp","yd6_n","yd6_bl","yd6_bf"].forEach(function(k){delStore(k);});
    render();
  };
  // Admin MFA enroll/manage modal
  var mfaOpen=document.getElementById("mfaOpen");
  if(mfaOpen)mfaOpen.onclick=async function(){ openMfaModal(); render(); await mfaLoadFactors(); render(); };
  var mfaClose=document.getElementById("mfaClose");
  if(mfaClose)mfaClose.onclick=function(){ closeMfaModal(); render(); };
  var mfaBackdrop=document.getElementById("mfaBackdrop");
  if(mfaBackdrop)mfaBackdrop.onclick=function(e){ if(e.target===mfaBackdrop){ mfaCancelEnroll().then(function(){ closeMfaModal(); render(); }); } };
  var mfaEnrollStart=document.getElementById("mfaEnrollStart");
  if(mfaEnrollStart)mfaEnrollStart.onclick=async function(){
    mfaEnrollStart.disabled=true; mfaEnrollStart.textContent="ပြင်ဆင်နေသည်...";
    await mfaStartEnroll(); render();
  };
  var mfaEnrollConfirm=document.getElementById("mfaEnrollConfirm");
  if(mfaEnrollConfirm)mfaEnrollConfirm.onclick=async function(){
    var code=(document.getElementById("mfaEnrollCode").value||"").trim();
    if(!/^\d{6}$/.test(code)){ alert("၆ လုံး code အပြည့် ရိုက်ထည့်ပါ"); return; }
    mfaEnrollConfirm.disabled=true; mfaEnrollConfirm.textContent="စစ်ဆေးနေသည်...";
    var ok=await mfaConfirmEnroll(code);
    render();
    if(ok)showMsg("🔐 Code ချိတ်ပြီးပါပြီ — နောက် login တိုင်း code တောင်းပါမယ်");
  };
  var mfaEnrollCancel=document.getElementById("mfaEnrollCancel");
  if(mfaEnrollCancel)mfaEnrollCancel.onclick=async function(){ await mfaCancelEnroll(); render(); };
  document.querySelectorAll(".mfaUnenroll").forEach(function(b){
    b.onclick=function(){
      askConfirm("Code ချိတ်ထားတာကို ဖြုတ်မှာလား?\nဖြုတ်ပြီးရင် Admin login မှာ စကားဝှက် + Captcha ပဲ လိုတော့မယ်။",async function(){
        var ok=await mfaUnenroll(b.getAttribute("data-id"));
        render();
        if(ok)showMsg("Code ဖြုတ်ပြီးပါပြီ");
      });
    };
  });
  var bl=document.getElementById("bl");
  var tp=document.getElementById("togglePw");
  if(tp)tp.onclick=function(){
    var w=document.getElementById("lw");
    if(!w)return;
    if(w.type==="password"){w.type="text";tp.textContent="🙈";tp.setAttribute("aria-label","စကားဝှက်ဖျောက်ရန်");}
    else{w.type="password";tp.textContent="👁️";tp.setAttribute("aria-label","စကားဝှက်ပြရန်");}
  };
  function bindPwToggle(btnId,inputId){
    var b=document.getElementById(btnId);
    if(!b)return;
    b.onclick=function(){
      var w=document.getElementById(inputId);
      if(!w)return;
      if(w.type==="password"){w.type="text";b.textContent="🙈";b.setAttribute("aria-label","စကားဝှက်ဖျောက်ရန်");}
      else{w.type="password";b.textContent="👁️";b.setAttribute("aria-label","စကားဝှက်ပြရန်");}
    };
  }
  bindPwToggle("toggleRPass","rPass");
  bindPwToggle("toggleRPass2","rPass2");
  if(bl)bl.onclick=async function(){
    var p=document.getElementById("lp").value.trim(),w=document.getElementById("lw").value;
    if(!sb){
      alert("App မတင်နိုင်ပါ — အင်တာနက် စစ်ပြီး ပြန်ဖွင့်ပါ");
      return;
    }
    if(!p||!w){ alert("ဖုန်းနံပါတ်နှင့် စကားဝှက် ထည့်ပါ"); return; }
    bl.disabled=true;
    bl.textContent="စစ်ဆေးနေသည်...";
    try{
      // FIXED (RLS login): look up by phone while signed out, RLS returns 0 rows.
      // Use the security-definer RPC profile_for_phone first (run emerd-login-rpc.sql),
      // fall back to the direct select if the RPC is not installed yet.
      var row=null;
      try{
        var rpcRes = await sb.rpc("profile_for_phone", {p_phone: p});
        if(!rpcRes.error && rpcRes.data){ row = rpcRes.data; }
      }catch(e){}
      if(!row){
        var r = await sb.from("users").select(USER_COLS).eq("phone", p);
        if(r.error){ alert("အမှား ဖြစ်သွားပါတယ်: "+r.error.message); return; }
        var rows=r.data||[];
        if(rows.length===0){ alert("User မတွေ့ပါ (phone: "+p+")"); return; }
        row=rows[0];
      }
      var email=(row.email||"").trim().toLowerCase();
      if(!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /\.local$/i.test(email)){
        alert("ဒီအကောင့်မှာ တကယ့် Gmail မရှိသေးပါ။");
        return;
      }
      var capLogin=await requireCaptchaWait(12000);
      if(!capLogin.ok){ bl.disabled=false; bl.textContent="ဝင်ရောက်ရန်"; alert(CAPTCHA_MISSING_MSG); return; }
      var sign = await sb.auth.signInWithPassword({ email: email, password: w, options: captchaOpts(capLogin) });
      if(!sign.error && sign.data && sign.data.session){
        // MFA (Admin extra code): account with a verified factor is
        // only AAL1 after password+captcha — owe the 6-digit code
        // before any sync/entering the app. No factor = unaffected.
        if(await mfaNeedsCode()){
          mfaPendingRow=row;
          setHasAuthSession(true);
          setMfaGate(true);
          render();
          return;
        }
        await finishLogin(row);
        return;
      }
      var msgText=(sign.error && sign.error.message) || "";
      if(/email not confirmed/i.test(msgText)){
        alert("စကားဝှက်ကို Auth ထဲ ရွှေ့ပြီးပါပြီ။ Gmail ထဲက Confirm link ကို နှိပ်ပြီးမှ ပြန်ဝင်ပါ။");
        return;
      }
      if(!/invalid login credentials/i.test(msgText)){
        alert(authErrText(sign.error));
        return;
      }
      alert(authErrText(sign.error));
      // FIXED (M4): the legacy password-migration block that used to follow
      // here (findProfileByEmail + signUp) was unreachable behind a bare
      // return, so it is deleted. A profile row with no Auth user now
      // simply fails login with the wrong-password message; recovery is
      // via the forgot-password (reset link) flow.
    }catch(err){
      alert("Error: "+(err && err.message ? err.message : err));
    }finally{
      var btn=document.getElementById("bl");
      if(btn){ btn.disabled=false; btn.textContent="ဝင်ရောက်ရန်"; }
    }
  };
  var goReg=document.getElementById("goReg");
  if(goReg)goReg.onclick=function(){authMode="register";msg="";isErr=false;render();};
  var availNotif=document.getElementById("availNotif");
  if(availNotif)availNotif.onclick=function(){
    bikerTab="notif";
    var u=cur();
    if(u)markNotifsRead(u.role);
    render();
  };
  var bell=document.getElementById("bell");
  if(bell)bell.onclick=function(){
    var bu=cur();
    if(bu&&bu.role==="shop")shopTab="notif";else if(bu&&bu.role==="biker")bikerTab="notif";else showNotif=true;
    var u=cur();
    if(u)markNotifsRead(u.role);
    if(window.Notification && Notification.permission==="default"){
      Notification.requestPermission();
    }
    render();
  };
  var closeNotif=document.getElementById("closeNotif");
  if(closeNotif)closeNotif.onclick=function(){showNotif=false;render();};
  var notifBackdrop=document.getElementById("notifBackdrop");
  if(notifBackdrop)notifBackdrop.onclick=function(e){if(e.target===notifBackdrop){showNotif=false;render();}};
  // Update badge
  var u=cur();
  if(u){
    var c=unreadCount(u.role);
    var badge=document.getElementById("bellBadge");
    if(badge){badge.textContent=c;badge.style.display=c>0?"inline":"none";}
  }
  var backFromTrack=document.getElementById("backFromTrack");
  if(backFromTrack)backFromTrack.onclick=function(){authMode="login";msg="";render();};
  document.querySelectorAll(".bCopyTrack").forEach(function(b){
    b.onclick=function(){
      var url=trackLinkFor(b.getAttribute("data-id"));
      var done=function(){ b.textContent="✅ ကူးယူပြီးပြီ"; setTimeout(function(){ render(); },1500); };
      if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(url).then(done,function(){ window.prompt("Link ကူးယူရန်:",url); }); }
      else window.prompt("Link ကူးယူရန်:",url);
    };
  });
  var pubTrackRefresh=document.getElementById("pubTrackRefresh");
  if(pubTrackRefresh)pubTrackRefresh.onclick=function(){ fetchPublicTrack(); };
  var pubTrackHome=document.getElementById("pubTrackHome");
  if(pubTrackHome)pubTrackHome.onclick=function(){ window.location.href=window.location.pathname; };
  var shopTrackBtn=document.getElementById("shopTrackBtn");
  if(shopTrackBtn)shopTrackBtn.onclick=function(){
    var box=document.getElementById("shopTrackBox");
    if(box)box.style.display=box.style.display==="none"?"block":"none";
  };
  var doTrack=document.getElementById("doTrack");
  if(doTrack)doTrack.onclick=function(){
    var oid=(document.getElementById("trackId").value||"").trim();
    var phone=(document.getElementById("trackPhone").value||"").trim();
    var os=orders();
    var o=os.find(function(x){return x.id===oid && x.customerPhone===phone});
    var box=document.getElementById("trackResult");
    if(box)box.innerHTML=renderTrackResult(o);
    if(!o)showMsg("အော်ဒါ မတွေ့ပါ",true);
  };
  document.querySelectorAll("#openTerms").forEach(function(b){
    b.onclick=function(e){e.preventDefault();showTerms=true;render();};
  });
  document.querySelectorAll(".openRateCard").forEach(function(b){
    b.onclick=function(e){e.preventDefault();showRateCard=true;render();};
  });
  var closeRateCard=document.getElementById("closeRateCard");
  if(closeRateCard)closeRateCard.onclick=function(){showRateCard=false;render();};
  var rcBackdrop=document.getElementById("rateCardBackdrop");
  if(rcBackdrop)rcBackdrop.onclick=function(e){if(e.target===rcBackdrop){showRateCard=false;render();}};
  document.querySelectorAll(".rcTab").forEach(function(b){
    b.onclick=function(){rateCardTab=b.getAttribute("data-rc");render();};
  });
  var rcOrigin=document.getElementById("rcOrigin");
  if(rcOrigin)rcOrigin.onchange=function(){rateCardOrigin=rcOrigin.value;render();};
  var closeTerms=document.getElementById("closeTerms");
  if(closeTerms)closeTerms.onclick=function(){showTerms=false;render();};
  var termsBackdrop=document.getElementById("termsBackdrop");
  if(termsBackdrop)termsBackdrop.onclick=function(e){if(e.target===termsBackdrop){showTerms=false;render();}};
  var backLogin=document.getElementById("backLogin");
  if(backLogin)backLogin.onclick=function(){authMode="login";msg="";isErr=false;render();};

  var rRoleShop=document.getElementById("regRoleShop"),rRoleBiker=document.getElementById("regRoleBiker");
  if(rRoleShop)rRoleShop.onclick=function(){syncRegInputs();reg.role="shop";render();};
  if(rRoleBiker)rRoleBiker.onclick=function(){syncRegInputs();reg.role="biker";render();};

  function bindKycPhoto(inputId,field,previewField){
    var el=document.getElementById(inputId);
    if(!el)return;
    el.onchange=function(){
      if(!el.files||!el.files[0])return;
      syncRegInputs();
      reg[field]=el.files[0];
      if(reg[previewField]){try{URL.revokeObjectURL(reg[previewField]);}catch(e){}}
      reg[previewField]=URL.createObjectURL(reg[field]);
      render();
    };
  }
  bindKycPhoto("rNrcFileCam","nrcFile","nrcPreviewUrl");
  bindKycPhoto("rNrcFileGal","nrcFile","nrcPreviewUrl");
  bindKycPhoto("rNrcBackFileCam","nrcBackFile","nrcBackPreviewUrl");
  bindKycPhoto("rNrcBackFileGal","nrcBackFile","nrcBackPreviewUrl");
  bindKycPhoto("rSelfieFileCam","selfieFile","selfiePreviewUrl");
  bindKycPhoto("rSelfieFileGal","selfieFile","selfiePreviewUrl");
  bindKycPhoto("rHoldNrcFileCam","holdNrcFile","holdNrcPreviewUrl");
  bindKycPhoto("rHoldNrcFileGal","holdNrcFile","holdNrcPreviewUrl");

  // FIXED: EmailJS removed. OTP is now sent by Supabase Auth (signInWithOtp). No third-party email key in this file.
  // (M1: otpSending / otpCooldownSec / otpCooldownTimer now live at module scope.)
  function startOtpCooldown(sec){
    setOtpCooldownSec( sec || 30);
    if(otpCooldownTimer) clearInterval(otpCooldownTimer);
    setOtpCooldownTimer( setInterval(function(){
      setOtpCooldownSec(otpCooldownSec - 1);
      var btn = document.getElementById("sendOtpBtn");
      if(otpCooldownSec <= 0){
        clearInterval(otpCooldownTimer);
        setOtpCooldownTimer( null);
        setOtpCooldownSec( 0);
        if(btn && !otpSending){
          btn.disabled = false;
          btn.style.opacity = "1";
          btn.textContent = "OTP ပို့မည်";
        }
      }else if(btn && !otpSending){
        btn.disabled = true;
        btn.style.opacity = "0.65";
        btn.textContent = "ပြန်ပို့ရန် (" + otpCooldownSec + "s)";
      }
    }, 1000));
  }

  var resendOtp=document.getElementById("resendOtpLink");
  if(resendOtp)resendOtp.onclick=function(){var b=document.getElementById("sendOtpBtn");if(b)b.click();};
  var sendOtpBtn=document.getElementById("sendOtpBtn");
  if(sendOtpBtn){
    if(otpSending){
      sendOtpBtn.disabled = true;
      sendOtpBtn.style.opacity = "0.65";
      sendOtpBtn.textContent = "ပို့နေသည်...";
    }else if(otpCooldownSec > 0){
      sendOtpBtn.disabled = true;
      sendOtpBtn.style.opacity = "0.65";
      sendOtpBtn.textContent = "ပြန်ပို့ရန် (" + otpCooldownSec + "s)";
    }
    sendOtpBtn.onclick=async function(){
      if(otpSending || otpCooldownSec > 0) return;
      syncRegInputs();
      var em=reg.email.trim().toLowerCase();
      if(!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){
        showMsg("မှန်ကန်သော Gmail လိပ်စာ ထည့်ပေးပါ",true);
        return;
      }
      // #9: blacklist — stop before the OTP is sent. The phone check
      // runs pre-login, so isBlacklisted() uses the SECURITY DEFINER
      // RPC (boolean only, no data leaks). The DB trigger is the
      // backstop if this check is ever skipped.
      if(reg.phone.trim()){
        var blPh=await isBlacklisted(reg.phone.trim(), null);
        if(blPh){ showMsg("⛔ ဒီဖုန်းနံပါတ်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ",true); render(); return; }
      }
      if(!sb){ showMsg("ချိတ်ဆက်၍ မရပါ — အင်တာနက် စစ်ပါ",true); return; }
      var capOtp=await requireCaptchaWait(12000);
      if(!capOtp.ok){ showMsg(CAPTCHA_MISSING_MSG,true); render(); return; }
      setOtpSending( true);
      sendOtpBtn.disabled = true;
      sendOtpBtn.style.opacity = "0.65";
      sendOtpBtn.textContent = "ပို့နေသည်...";
      try{
        // FIXED: OTP is generated and sent server-side by Supabase Auth. No code is created in this file.
        var res = await sb.auth.signInWithOtp({email: em, options: captchaOpts(capOtp)});
        setOtpSending( false);
        if(res.error){ showMsg(authErrText(res.error),true); render(); return; }
        reg.otpSent = true;
        reg.otpEmail = em;
        reg.otpVerified = false;
        startOtpCooldown(30);
        showMsg("OTP Code ကို "+em+" သို့ ပို့ပြီးပါပြီ! Inbox / Spam စစ်ပါ။");
      }catch(err){
        setOtpSending( false);
        showMsg("Network error: Gmail ပို့၍ မရပါ",true);
      }
      render();
    };
  }

  var submitReg=document.getElementById("submitReg");
  if(submitReg)submitReg.onclick=async function(){
    syncRegInputs();
    var agree=document.getElementById("agreeTerms");
    if(!agree||!agree.checked){alert("စည်းမျဉ်းစည်းကမ်းများကို ဖတ်ပြီး သဘောတူရန် လိုအပ်ပါသည်"); showMsg("စည်းမျဉ်းစည်းကမ်းများကို ဖတ်ပြီး သဘောတူရန် လိုအပ်ပါသည်", true);return;}
    var name=reg.name.trim(),phone=reg.phone.trim(),email=reg.email.trim().toLowerCase(),pass=reg.password;
    var dob=reg.dob.trim(),nrc=reg.nrc.trim(),shopName=reg.shopName.trim();
    if(reg.role==="shop"&&!shopName){alert("ဆိုင်အမည် ထည့်ပေးပါ"); showMsg("ဆိုင်အမည် ထည့်ပေးပါ", true);return;}
    if(!name||!phone||!email||!pass||!dob||!nrc){alert("လိုအပ်သော အချက်အလက်များ အပြည့်အစုံ ဖြည့်ပါ"); showMsg("လိုအပ်သော အချက်အလက်များ အပြည့်အစုံ ဖြည့်ပါ", true);return;}
    // #9: blacklist — phone + NRC, checked before the OTP is
    // verified (the phone was already checked at OTP-send time;
    // this re-check covers the minutes in between).
    if(await isBlacklisted(phone, null)){alert("⛔ ဒီဖုန်းနံပါတ်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ"); showMsg("⛔ ဒီဖုန်းနံပါတ်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ", true);return;}
    if(await isBlacklisted(null, nrc)){alert("⛔ ဒီ မှတ်ပုံတင်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ"); showMsg("⛔ ဒီ မှတ်ပုံတင်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ", true);return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /\.local$/i.test(email)){alert("တကယ့် Gmail လိပ်စာ ထည့်ပါ"); showMsg("တကယ့် Gmail လိပ်စာ ထည့်ပါ", true);return;}
    if(pass.length<6){alert("စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ"); showMsg("စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ", true);return;}
    if(pass!==reg.password2){alert("စကားဝှက် ၂ ခု မတူပါ — ထပ်စစ်ပေးပါ"); showMsg("စကားဝှက် ၂ ခု မတူပါ — ထပ်စစ်ပေးပါ", true);return;}
    if(KYC_EXTRA_PHOTOS){
      if(!reg.nrcFile||!reg.nrcBackFile||!reg.selfieFile||!reg.holdNrcFile){alert("KYC ဓာတ်ပုံ ၄ ပုံ လုံး တင်ပေးပါ — NRC အရှေ့၊ NRC အနောက်၊ Selfie၊ NRC ကိုင်ပြီး Selfie"); showMsg("KYC ဓာတ်ပုံ ၄ ပုံ လုံး တင်ပေးပါ — NRC အရှေ့၊ NRC အနောက်၊ Selfie၊ NRC ကိုင်ပြီး Selfie", true);return;}
    }else if(!reg.nrcFile||!reg.selfieFile){
      alert("KYC ဓာတ်ပုံ ၂ ပုံ တင်ပေးပါ — NRC အရှေ့နဲ့ Selfie"); showMsg("KYC ဓာတ်ပုံ ၂ ပုံ တင်ပေးပါ — NRC အရှေ့နဲ့ Selfie", true);return;
    }
    if(!reg.otpSent||reg.otpEmail!==email){alert("Gmail အတွက် OTP Code အရင်ပို့ပါ"); showMsg("Gmail အတွက် OTP Code အရင်ပို့ပါ", true);return;}
    if(!reg.otpInput.trim()){alert("Gmail OTP Code ထည့်ပါ"); showMsg("Gmail OTP Code ထည့်ပါ", true);return;}
    if(!sb){alert("ချိတ်ဆက်၍ မရပါ — အင်တာနက် စစ်ပါ"); showMsg("ချိတ်ဆက်၍ မရပါ — အင်တာနက် စစ်ပါ", true);return;}
    // Audit 2026-12-19: duplicate phone/email checks run BEFORE the
    // OTP is verified — verifying consumes the code, so discovering
    // a duplicate afterwards burned the OTP and left a live session
    // with no profile. (Signed-out RLS may hide rows; the DB unique
    // constraints remain the backstop, handled by abortAfterOtp.)
    var usPre=users();
    if(usPre.some(function(x){return x.phone===phone})){alert("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်"); showMsg("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်", true);return;}
    try{
      var remotePhonePre = await sb.from("users").select("id").eq("phone", phone);
      if(remotePhonePre.data && remotePhonePre.data.length){alert("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်"); showMsg("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်", true);return;}
      var sameEmailPre = await findProfileByEmail(email);
      if(sameEmailPre.length){alert("ဒီ Gmail နဲ့ အကောင့်ရှိပြီးသား ဖြစ်ပါသည်။ Gmail တစ်ခုကို အကောင့်တစ်ခုပဲ သုံးပါ။"); showMsg("ဒီ Gmail နဲ့ အကောင့်ရှိပြီးသား ဖြစ်ပါသည်။ Gmail တစ်ခုကို အကောင့်တစ်ခုပဲ သုံးပါ။", true);return;}
    }catch(e){}
    // FIXED: OTP is verified server-side by Supabase Auth. The code is never generated or compared in this file.
    var otpRes = await sb.auth.verifyOtp({email: email, token: reg.otpInput.trim(), type: "email"});
    if(otpRes.error){alert("Gmail OTP Code မှားနေပါသည်"); showMsg("Gmail OTP Code မှားနေပါသည်", true);return;}
    reg.otpVerified = true;
    setHasAuthSession( !!(otpRes.data && otpRes.data.session));
    var us=users();
    submitReg.disabled=true;
    // Audit 2026-12-19: any abort after OTP verification signs the
    // leftover session out and resets OTP state, so a retry starts
    // clean (fresh OTP) instead of a half-registered session.
    async function abortAfterOtp(m){
      try{ await sb.auth.signOut(); }catch(e){}
      setHasAuthSession(false);
      reg.otpVerified=false; reg.otpSent=false; reg.otpInput="";
      alert(m); showMsg(m, true); render();
    }
    try{

      // FIXED (N3): refresh the user list from Supabase before picking the
      // next SHP-/BKR- code — the local list was loaded at page load (while
      // signed out) and can be empty/stale, so two devices could otherwise
      // issue the same code. Residual risk: two registrations at the exact
      // same moment can still collide; only a DB unique constraint on
      // code_id would close that last gap.
      if(sb){ try{ await syncUsersFromSupabase(); us=users(); }catch(e){} }
      var codeId=nextCodeId(reg.role,us);
      // FIXED (Batch D, item 4): if the computed code is somehow already
      // taken in the fresh list, bump the number until it is free. (The
      // real guard is the new users_code_id_unique constraint in
      // emerd-audit-fixes.sql Part 3B — this loop only covers the
      // same-list case; two devices registering at the exact same moment
      // are caught by the database instead, and registration then aborts
      // with an error instead of creating a duplicate code.)
      var codeGuard=0;
      while(us.some(function(x){return x.codeId===codeId}) && codeGuard<100){
        codeGuard++;
        var cm=/^(SHP-|BKR-)(\d+)$/.exec(codeId);
        if(!cm) break;
        codeId=cm[1]+String(Number(cm[2])+1).padStart(3,"0");
      }
      var newId=(reg.role==="shop"?"shop_":"biker_")+Date.now()+"_"+randSuffix();
      // FIXED: KYC photos are uploaded to private Supabase Storage, not stored as base64.
      var nrcPath="", nrcBackPath="", selfiePath="", holdNrcPath="";
      try{
        nrcPath = await uploadKycPhoto(reg.nrcFile, newId, "nrc");
        if(reg.nrcBackFile) nrcBackPath = await uploadKycPhoto(reg.nrcBackFile, newId, "nrc_back");
        selfiePath = await uploadKycPhoto(reg.selfieFile, newId, "selfie");
        if(reg.holdNrcFile) holdNrcPath = await uploadKycPhoto(reg.holdNrcFile, newId, "hold_nrc");
      }catch(e){
        await abortAfterOtp("KYC ဓာတ်ပုံ တင်၍ မရပါ: "+(e&&e.message?e.message:String(e))+" — OTP အသစ် ပြန်တောင်းပြီး ထပ်ကြိုးစားပါ");
        return;
      }
      // FIXED: verifyOtp above already created the Auth user and session. Do not call signUp again.
      // Set the password on that Auth user instead.
      var sign = {data: otpRes.data, error: null};
      if(hasAuthSession){
        var pwRes = await sb.auth.updateUser({password: pass});
        if(pwRes.error){await abortAfterOtp(authErrText(pwRes.error));return;}
      } else {
        // Fallback only if Email OTP returned no session (sign-in-only OTP setup).
        var capSu=await requireCaptchaWait(12000);
        if(!capSu.ok){await abortAfterOtp(CAPTCHA_MISSING_MSG+" — OTP အသစ် ပြန်တောင်းပြီး ထပ်ကြိုးစားပါ");return;}
        var suOpts={data:{profile_id:newId, phone:phone, role:reg.role, name:name}};
        if(capSu.token)suOpts.captchaToken=capSu.token;
        var su = await sb.auth.signUp({email: email, password: pass, options:suOpts});
        if(su.error){await abortAfterOtp(authErrText(su.error));return;}
        sign = su;
      }

      var newUser;
      if(reg.role==="shop"){
        var tsObj=TS_DATA.find(function(t){return t.name===reg.township})||TS_DATA[0];
        newUser={
          id:newId,codeId:codeId,name:name,shopName:shopName,phone:phone,email:email,
          role:"shop",dob:dob,nrc:nrc,
          address:reg.address.trim()||(tsObj.name+"၊ ရန်ကုန်"),
          homeTownship:reg.township,
          lat:tsObj.lat,lng:tsObj.lng,tier:"new",completedOrders:0,isVerified:false,isSuspended:false,adminNote:"",
          nrcPhoto:nrcPath,nrcBackPhoto:nrcBackPath,selfiePhoto:selfiePath,holdNrcPhoto:holdNrcPath,nrcPhotoPath:nrcPath,nrcBackPhotoPath:nrcBackPath,selfiePhotoPath:selfiePath,holdNrcPhotoPath:holdNrcPath
        };
      }else{
        newUser={
          id:newId,codeId:codeId,name:name,phone:phone,email:email,
          role:"biker",dob:dob,nrc:nrc,
          vehicle:reg.vehicle,createdAt:new Date().toISOString(),
          homeTownship:reg.township,
          rating:5.0,isVerified:false,isSuspended:false,subExpiry:Date.now()+14*DAY,adminNote:"", // 14-day free trial from registration
          nrcPhoto:nrcPath,nrcBackPhoto:nrcBackPath,selfiePhoto:selfiePath,holdNrcPhoto:holdNrcPath,nrcPhotoPath:nrcPath,nrcBackPhotoPath:nrcBackPath,selfiePhotoPath:selfiePath,holdNrcPhotoPath:holdNrcPath
        };
      }
      var authUserId = (otpRes.data && otpRes.data.user && otpRes.data.user.id) || "";
      if(!authUserId && sb){ try{ var gu = await sb.auth.getUser(); if(gu.data && gu.data.user) authUserId = gu.data.user.id; }catch(e){} }
      newUser.authUserId = authUserId;
      // #9: final blacklist re-check immediately before the users
      // INSERT (defense in depth — the DB trigger is the last
      // backstop if this check is ever skipped).
      if(await isBlacklisted(phone, null)){await abortAfterOtp("⛔ ဒီဖုန်းနံပါတ်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ");return;}
      if(await isBlacklisted(null, nrc)){await abortAfterOtp("⛔ ဒီ မှတ်ပုံတင်နဲ့ အကောင့်ဖွင့်လို့ မရပါဘူး — Admin ကို ဆက်သွယ်ပါ");return;}
      us.push(newUser);saveUsers(us);
      var profileSaved=await sbSaveUser(newUser);
      if(!profileSaved){
        // FIXED (Dec 6, scale prep): two devices registering at the
        // same moment can pick the same SHP-/BKR- code; the DB
        // users_code_id_unique constraint rejects the second save.
        // Retry ONCE automatically with a fresh code from a fresh
        // server list instead of making the user start over.
        // (Safe: sbSaveUser upserts by id, so a retry never
        // duplicates the row.)
        try{ await syncUsersFromSupabase(); us=users(); }catch(e){}
        var retryCode=nextCodeId(reg.role,us),cg2=0;
        while(us.some(function(x){return x.codeId===retryCode}) && cg2<100){
          cg2++;
          var cm2=/^(SHP-|BKR-)(\d+)$/.exec(retryCode);
          if(!cm2) break;
          retryCode=cm2[1]+String(Number(cm2[2])+1).padStart(3,"0");
        }
        if(retryCode!==codeId){
          codeId=retryCode; newUser.codeId=retryCode;
          var li2=us.findIndex(function(x){return x.id===newUser.id});
          if(li2>=0) us[li2].codeId=retryCode;
          saveUsers(us);
          profileSaved=await sbSaveUser(newUser);
        }
      }
      if(!profileSaved){
        // Remove the phantom local row so the admin list never shows
        // a shop/biker that was never saved on the server.
        var li3=us.findIndex(function(x){return x.id===newUser.id});
        if(li3>=0){ us.splice(li3,1); saveUsers(us); }
        await abortAfterOtp("Profile သိမ်းမရပါ — ID/ဖုန်း/Gmail တူနေလို့ ဖြစ်နိုင်ပါတယ်။ OTP အသစ် ပြန်တောင်းပြီး ထပ်ကြိုးစားပါ");
        return;
      }
      setReg({role:"shop",shopName:"",name:"",phone:"",email:"",password:"",password2:"",dob:"",nrc:"",township:"ဗဟန်း",address:"",vehicle:"ဆိုင်ကယ်",nrcFile:null,nrcBackFile:null,selfieFile:null,holdNrcFile:null,nrcPreviewUrl:null,nrcBackPreviewUrl:null,selfiePreviewUrl:null,holdNrcPreviewUrl:null,nrcPhotoPath:"",nrcBackPhotoPath:"",selfiePhotoPath:"",holdNrcPhotoPath:"",otpSent:false,otpEmail:"",otpInput:"",otpVerified:false,agreed:false});
      if(sign.data && sign.data.session){
        setHasAuthSession(true);
        authMode="login";
        setCur(newUser);
        showMsg("အကောင့်ဖွင့်ပြီးပါပြီ! ID "+codeId+" · စကားဝှက်ကို hash လုပ်ပြီးပါပြီ။");
        render();
    alert("အကောင့်ဖွင့်ပြီးပါပြီ! ID "+codeId+" · စကားဝှက်ကို hash လုပ်ပြီးပါပြီ။");
  }else{
    authMode="login";
    setCur(null);
    showMsg("အကောင့်ဖွင့်ပြီးပါပြီ! ID "+codeId+"။ စကားဝှက်ကို hash လုပ်ပြီးပါပြီ။ Gmail ထဲက Confirm link ကို နှိပ်ပြီးမှ ဝင်ပါ။");
    render();
  }
  }catch(err){
    // Audit 2026-12-19: never leave a profile-less session behind.
    try{ if(!cur()){ await sb.auth.signOut(); setHasAuthSession(false); reg.otpVerified=false; reg.otpSent=false; reg.otpInput=""; } }catch(e){}
    var em="အကောင့်ဖွင့်ရာတွင် Error ဖြစ်ပါသည်: "+(err&&err.message?err.message:String(err));
    alert(em);
    showMsg(em, true);
  }finally{
        var btn=document.getElementById("submitReg");
      if(btn) btn.disabled=false;
    }
  };

  // FIXED: Quick demo login removed. Login is only through Supabase Auth.
  var lo=document.getElementById("lo");
  if(lo)lo.onclick=async function(){
    // Audit 2026-12-19: remove this device's push subscription while
    // the session still exists (RLS), or the previous account's
    // pushes keep arriving on a shared phone.
    try{ var __me=cur(); if(__me)await removePushSubscription(__me.id); }catch(e){}
    try{ if(sb) await sb.auth.signOut(); }catch(e){}
    try{ if(sb) await sb.removeAllChannels(); }catch(e){}
    try{ Object.keys(counterpartCache).forEach(function(k){delete counterpartCache[k];}); }catch(e){}
    try{ setForm(JSON.parse(JSON.stringify(defaultForm))); setBulkLegs([]); Object.keys(kycUrlCache).forEach(function(k){delete kycUrlCache[k];}); Object.keys(orderPins).forEach(function(k){delete orderPins[k];}); }catch(e){}
    setHasAuthSession(false);
    clearMfaState(); mfaPendingRow=null;
    setCur(null);shopTab="home";
    // N-1 (2026-12-18): clear cached users/orders/notifications from
    // this phone on logout — a shared phone must not leak the last
    // account's data to the next person. Fresh data syncs on login.
    ["yd6_u","yd6_o","yd6_t","yd6_sr","yd6_disp","yd6_n","yd6_bl","yd6_bf"].forEach(function(k){delStore(k);});
    render();
  };

  var tf=document.getElementById("tf");
  if(tf)tf.onclick=function(){
    var u=cur();
    if(u&&u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားသဖြင့် အော်ဒါတင်၍ မရပါ",true);return;}
    if(u&&u.lat){
      form.puLat=u.lat;form.puLng=u.lng;
      var t1=nearestTownship(u.lat,u.lng);form.pickupTownship=t1.name;
      form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
    }
    setFormAutoGpsDone(false);setFormGpsNote("");
    shopTab="form";render();window.scrollTo(0,0);
  };

  var tfb=document.getElementById("tfb");
  if(tfb)tfb.onclick=function(){
    var u=cur();
    if(u&&u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားသဖြင့် အော်ဒါတင်၍ မရပါ",true);return;}
    shopTab="bulk";render();window.scrollTo(0,0);
    updateBulkFeePreview();
  };
  document.querySelectorAll(".shopBack").forEach(function(b){
    b.onclick=function(){shopTab="home";render();window.scrollTo(0,0);};
  });
  var statDone=document.getElementById("statDone");
  if(statDone)statDone.onclick=function(){setShopOrderFilter("done");shopTab="orders";render();window.scrollTo(0,0);};
  document.querySelectorAll(".blkTier").forEach(function(b){
    b.onclick=function(){setBulkTier(Number(b.getAttribute("data-tier"))||5);bulkResizeLegs();render();updateBulkFeePreview();};
  });
  var blkO=document.getElementById("blkOrigin");
  if(blkO)blkO.onchange=function(){setBulkOrigin(blkO.value);updateBulkFeePreview();};
  for(var bi2=0;bi2<10;bi2++){
    (function(idx){
      var p=document.getElementById("blk_p"+idx),kg=document.getElementById("blk_kg"+idx),sz=document.getElementById("blk_sz"+idx),dt=document.getElementById("blk_dt"+idx),cn=document.getElementById("blk_cn"+idx),cp=document.getElementById("blk_cp"+idx);
      if(p)p.oninput=function(){bulkLegs[idx].price=Number(p.value)||0;updateBulkFeePreview();};
      if(kg)kg.oninput=function(){bulkLegs[idx].kg=Number(kg.value)||0;updateBulkFeePreview();};
      if(sz)sz.onchange=function(){bulkLegs[idx].size=sz.value;updateBulkFeePreview();};
      if(dt)dt.onchange=function(){bulkLegs[idx].dest=dt.value;updateBulkFeePreview();};
      if(cn)cn.oninput=function(){bulkLegs[idx].cn=cn.value;};
      if(cp)cp.oninput=function(){bulkLegs[idx].cp=cp.value;};
      var wd=document.getElementById("blk_ward"+idx),st=document.getElementById("blk_street"+idx),hs=document.getElementById("blk_house"+idx);
      if(wd)wd.oninput=function(){bulkLegs[idx].ward=wd.value;};
      if(st)st.oninput=function(){bulkLegs[idx].street=st.value;};
      if(hs)hs.oninput=function(){bulkLegs[idx].house=hs.value;};
    })(bi2);
  }

  var btnPu=document.getElementById("btnPinPu"),btnDo=document.getElementById("btnPinDo"),btnGps=document.getElementById("btnMyLoc");
  if(btnPu)btnPu.onclick=function(){setPinMode("pickup");btnPu.className="pin-btn active-pu";btnDo.className="pin-btn";openMapPicker("pickup");};
  if(btnDo)btnDo.onclick=function(){setPinMode("dropoff");btnDo.className="pin-btn active-do";btnPu.className="pin-btn";openMapPicker("dropoff");};
  if(btnGps)btnGps.onclick=function(){
    if(!navigator.geolocation){showMsg("GPS အသုံးပြု၍ မရပါ",true);return;}
    navigator.geolocation.getCurrentPosition(function(pos){
      var lat=pos.coords.latitude,lng=pos.coords.longitude;
      if(pinMode==="pickup"){
        form.puLat=lat;form.puLng=lng;
        var t1=nearestTownship(lat,lng);form.pickupTownship=t1.name;
        if(puMarker)puMarker.setLatLng([lat,lng]);
        // Save shop pin for reuse on next orders (users.lat/lng).
        try{localStorage.setItem("yd6_shop_gps",JSON.stringify({lat:lat,lng:lng}));}catch(e){}
        var me=cur(); if(me){me.lat=lat;me.lng=lng;sbUpdateUserFields(me.id,{lat:lat,lng:lng});}
      }else{
        form.doLat=lat;form.doLng=lng;
        var t2=nearestTownship(lat,lng);form.dropoffTownship=t2.name;form.isDowntown=!!t2.dt;
        if(doMarker)doMarker.setLatLng([lat,lng]);
      }
      form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
      if(mapInst)mapInst.setView([lat,lng],14);
      render();
    },function(){showMsg("GPS တည်နေရာ ဖွင့်ပေးပါ",true);});
  };

  var fp=document.getElementById("fp"),fk=document.getElementById("fk"),fdn=document.getElementById("fdn"),fpt=document.getElementById("fpt"),fdt=document.getElementById("fdt");
  if(fp)fp.oninput=function(){form.itemPrice=Number(fp.value)||0;updateFeePreview()};
  if(fk)fk.oninput=function(){form.distanceKm=Number(fk.value)||0;updateFeePreview()};
  var fkg=document.getElementById("fkg");if(fkg)fkg.oninput=function(){form.weightKg=Number(fkg.value)||0;updateFeePreview()};
  var fsz=document.getElementById("fsz");if(fsz)fsz.onchange=function(){form.size=fsz.value;};
  document.querySelectorAll(".pay-opt").forEach(function(b){b.onclick=function(){form.payType=b.getAttribute("data-pay")||"normal";document.querySelectorAll(".pay-opt").forEach(function(x){x.classList.toggle("sel",x===b);});updateFeePreview();};});
  // #7: keep typed ward/street in the form copy so a re-render (e.g. GPS
  // tap) does not wipe them — same pattern as fp/fkg above.
  var fpuw=document.getElementById("fpuw");if(fpuw)fpuw.oninput=function(){form.puWard=fpuw.value;};
  var fpus=document.getElementById("fpus");if(fpus)fpus.oninput=function(){form.puStreet=fpus.value;};
  var fdow=document.getElementById("fdow");if(fdow)fdow.oninput=function(){form.doWard=fdow.value;};
  var fdos=document.getElementById("fdos");if(fdos)fdos.oninput=function(){form.doStreet=fdos.value;};
  if(fdn)fdn.onchange=function(){form.isDowntown=fdn.checked;updateFeePreview()};
  if(fpt)fpt.onchange=function(){
    var found=TS_DATA.find(function(x){return x.name===fpt.value});
    if(found){
      form.pickupTownship=found.name;form.puLat=found.lat;form.puLng=found.lng;
      form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
      document.getElementById("fk").value=form.distanceKm;
      if(puMarker)puMarker.setLatLng([found.lat,found.lng]);
      if(routeLine)routeLine.setLatLngs([[form.puLat,form.puLng],[form.doLat,form.doLng]]);
      if(mapInst)mapInst.panTo([found.lat,found.lng]);
      updateFeePreview();fillWardOptions("fpuwSel",found.name,"");updatePinWarnings();
    }
  };
  if(fdt)fdt.onchange=function(){
    var found=TS_DATA.find(function(x){return x.name===fdt.value});
    if(found){
      form.dropoffTownship=found.name;form.doLat=found.lat;form.doLng=found.lng;
      form.isDowntown=!!found.dt;
      form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
      document.getElementById("fk").value=form.distanceKm;
      if(doMarker)doMarker.setLatLng([found.lat,found.lng]);
      if(routeLine)routeLine.setLatLngs([[form.puLat,form.puLng],[form.doLat,form.doLng]]);
      if(mapInst)mapInst.panTo([found.lat,found.lng]);
      updateFeePreview();fillWardOptions("fdowSel",found.name,"");updatePinWarnings();
    }
  };

  setupAddrPicker("pickup");setupAddrPicker("dropoff");updatePinWarnings();
  var co=document.getElementById("co");
  if(co)co.onclick=async function(){
    if(window.__coAt && Date.now()-window.__coAt<4000) return; window.__coAt=Date.now();
    var u=cur();
    if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);return;}
    var price=Number(document.getElementById("fp").value);
    var km=Number(document.getElementById("fk").value);
    var dt=false; // Downtown surcharge removed 2026-12-04
    var pu=document.getElementById("fpu").value.trim();
    var dfo=document.getElementById("fdo").value.trim();
    // #7: optional ward/street (may be empty — card falls back to township).
    var puw=((document.getElementById("fpuw")||{}).value||"").trim();
    var pus=((document.getElementById("fpus")||{}).value||"").trim();
    var dow=((document.getElementById("fdow")||{}).value||"").trim();
    var dos=((document.getElementById("fdos")||{}).value||"").trim();
    var cp=document.getElementById("fcp").value.trim();
    var cn=document.getElementById("fcn").value.trim();
    var pt=document.getElementById("fpt").value;
    var dt2=document.getElementById("fdt").value;
    if(price<=0||km<=0){showMsg("ပစ္စည်းတန်ဖိုးနှင့် အကွာအဝေး မှန်ကန်စွာ ဖြည့်ပါ",true);return}
    // #10: one check against the effective cap (tier default, or the
    // admin-raised cap_limit). Hard block, as before.
    var payT=form.payType||"normal";
    if(payT!=="prepaid_all"&&payT!=="prepaid_item")payT="normal";
    // Cap checks the biker prepay amount only: prepaid types prepay 0.
    var cap=effectiveCap(u);
    if(payT==="normal"&&price>cap){showMsg((u.tier==="trusted"?"Trusted ဆိုင်များသည် ":"ဆိုင်အသစ်များသည် ")+n(cap)+" ကျပ်အောက်သာ တင်နိုင်ပါသည်",true);return}
    if(!pu||!dfo||!cp){showMsg("လိပ်စာနှင့် Customer ဖုန်း အပြည့်အစုံ ဖြည့်ပါ",true);return}
    var fkgEl=document.getElementById("fkg");var kg=fkgEl?Number(fkgEl.value)||0:0;
    var fszEl=document.getElementById("fsz");var sz=fszEl?fszEl.value||"သေး":"သေး";
    if(kg<=0){showMsg("အလေးချိန် (kg) ဖြည့်ပါ",true);return}
    var f=fee(km,dt)+weightFee(kg);
    var o={id:"ORD"+Date.now().toString().slice(-6)+randSuffix().toUpperCase(),shopId:u.id,shopCodeId:u.codeId||"",shopName:u.shopName,shopPhone:u.phone||"",shopOwnerName:u.name||"",itemPrice:price,deliveryFee:f,totalAmount:price+f,
      pickupAddress:pu,pickupTownship:pt,puLat:form.puLat,puLng:form.puLng,
      puWard:puw,puStreet:pus,doWard:dow,doStreet:dos,
      dropoffAddress:dfo,dropoffTownship:dt2,doLat:form.doLat,doLng:form.doLng,
      customerPhone:cp,customerName:cn||"Customer",
      distanceKm:km,isDowntown:dt,weightKg:kg,size:sz,weightSurcharge:weightFee(kg),status:"pending",payType:payT,createdAt:new Date().toISOString()};
    var os=orders();os.unshift(o);saveOrders(os);
    // FIXED (M7): await the Supabase insert instead of swallowing its
    // error. If it fails, the order stays local-only and is marked
    // unsynced — the shop is told bikers cannot see it yet, instead of
    // a false "တင်ပြီးပါပြီ!".
    if(sb){
      var orderSaved=false;
      try{ orderSaved=await sbSaveOrder(o); }catch(e){ orderSaved=false; }
      if(!orderSaved){
        o.unsynced=true;saveOrders(os);
        setForm(JSON.parse(JSON.stringify(defaultForm)));
        shopTab="home";
        showMsg(payT!=="normal"?"ငွေရပြီးသား အော်ဒါ စနစ် မဖွင့်ရသေးပါ — အော်ဒါ မတင်ရသေးပါ။ ခဏနေမှ ပြန်တင်ပါ။":"အော်ဒါ "+o.id+" ကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ ဆာဗာသို့ မပို့နိုင်သေးပါ။ Biker တွေ မမြင်ရသေးပါ။ အင်တာနက် စစ်ပြီး စာမျက်နှာ ပြန်ဖွင့်ပါ။",true);
        return;
      }
    }
    setForm(JSON.parse(JSON.stringify(defaultForm)));
    // FIXED (Dec 6, Part 12): prefer DB-side PIN generation
    // (create_order_pin) so the browser never chooses the secret.
    // Falls back to the local crypto PIN if Part 12 is not run yet.
    var pin="";
    if(sb){
      try{
        var pr=await sb.rpc("create_order_pin",{p_order_id:o.id});
        if(pr && !pr.error && pr.data) pin=String(pr.data);
      }catch(e){}
    }
    if(pin){ orderPins[o.id]=pin; }
    else { pin=genPin(); await saveOrderPin(o.id,pin); }
    shopTab="home";showMsg("အော်ဒါ "+o.id+" တင်ပြီးပါပြီ! 🔑 Delivery PIN: "+pin+" — Customer ကို ပြောထားပါ");addNotif("biker","အော်ဒါအသစ်",o.shopName+" · "+o.pickupTownship+" → "+o.dropoffTownship,o.id);addNotif("admin","အော်ဒါအသစ်",o.id+" တင်ပြီး",o.id);
  };

  var cob=document.getElementById("cob");
  if(cob)cob.onclick=async function(){
    if(window.__cobAt && Date.now()-window.__cobAt<4000) return; window.__cobAt=Date.now();
    var u=cur();
    if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);return;}
    // Part 44 gate: bulk needs verified shop OR 5+ completed
    // orders (SHP-001 pending KYC but trusted/completed passes).
    if(!u.isVerified && (u.completedOrders||0)<5){showMsg("အစုလိုက် တင်ရန် ဆိုင် အတည်ပြုပြီး ဖြစ်ရမည် (ဒါမှမဟုတ် အော်ဒါ ၅ ကြောင်း ပြီးရမည်) — Admin ကို ဆက်သွယ်ပါ",true);return;}
    var originEl=document.getElementById("blkOrigin");
    var originName=originEl?originEl.value:"";
    var oTs=bulkTsByName(originName);
    var info=bulkCollectInfo();
    var deadlineISO=bulkDateISO(info.deadline);
    var legs=[];
    for(var i=0;i<bulkTier;i++){
      var price=Number((document.getElementById("blk_p"+i)||{}).value)||0;
      var kg=Number((document.getElementById("blk_kg"+i)||{}).value)||0;
      var sz=(document.getElementById("blk_sz"+i)||{}).value||"သေး";
      var dest=(document.getElementById("blk_dt"+i)||{}).value||"";
      var cn=((document.getElementById("blk_cn"+i)||{}).value||"").trim();
      var cp=((document.getElementById("blk_cp"+i)||{}).value||"").trim();
      var ward=((document.getElementById("blk_ward"+i)||{}).value||"").trim();
      var street=((document.getElementById("blk_street"+i)||{}).value||"").trim();
      var house=((document.getElementById("blk_house"+i)||{}).value||"").trim();
      if(price<=0||kg<=0||!dest||!cn||!cp||!ward||!street){showMsg("ပစ္စည်း "+(i+1)+" အတွက် တန်ဖိုး၊ အလေးချိန်၊ မြို့နယ်၊ ရပ်ကွက်၊ လမ်း၊ Customer နာမည်/ဖုန်း အကုန် ဖြည့်ပါ",true);return;}
      legs.push({price:price,kg:kg,size:sz,dest:dest,cn:cn,cp:cp,ward:ward,street:street,house:house});
    }
    // Part 44 cap: batch item total (biker prepay) limited.
    var bulkCap=(u.tier==="trusted")?500000:200000;
    var bulkTotalPrice=legs.reduce(function(a,l){return a+l.price;},0);
    if(bulkTotalPrice>bulkCap){showMsg("အစုလိုက် ပစ္စည်းဖိုး စုစုပေါင်း "+n(bulkTotalPrice)+" ကျပ် — သင့်ဆိုင် ကန့်သတ်ချက် "+n(bulkCap)+" ကျပ် ထက် ကျော်နေပါတယ်။ ပစ္စည်းဖိုး လျှော့ပါ ဒါမှမဟုတ် ခွဲတင်ပါ",true);return;}
    // Idempotent batch key: retry of the same form reuses it.
    var batchCode=window.__bulkBatchCode||("BLK-"+Date.now().toString().slice(-6)+randSuffix().toUpperCase());
    window.__bulkBatchCode=batchCode;
    var totalFee=0,totalPrepay=0,totalKg=0,needCar=false;
    var made=[];
    legs.forEach(function(leg,idx){
      var dTs=bulkTsByName(leg.dest);
      var stopFee=bulkStopFee(oTs,dTs,bulkTier);
      totalFee+=stopFee;totalPrepay+=leg.price;totalKg+=leg.kg;
      if(leg.size==="ကြီး")needCar=true;
      made.push({id:"ORD"+Date.now().toString().slice(-6)+randSuffix().toUpperCase()+idx,shopId:u.id,shopCodeId:u.codeId||"",shopName:u.shopName,shopPhone:u.phone||"",shopOwnerName:u.name||"",
        itemPrice:leg.price,deliveryFee:stopFee,totalAmount:leg.price+stopFee,
        pickupAddress:u.address||"",pickupTownship:oTs.name,puLat:oTs.lat,puLng:oTs.lng,
        dropoffAddress:[leg.house,leg.street,leg.ward,leg.dest].filter(Boolean).join("၊ "),dropoffTownship:leg.dest,doLat:dTs.lat,doLng:dTs.lng,
        customerPhone:leg.cp,customerName:leg.cn,
        distanceKm:calcRoadKm(oTs.lat,oTs.lng,dTs.lat,dTs.lng),isDowntown:false,weightKg:leg.kg,size:leg.size,weightSurcharge:0,status:"pending",createdAt:new Date().toISOString(),
        batchCode:batchCode,batchTier:bulkTier,batchLegNo:idx+1,batchDeadline:deadlineISO});
    });
    if(totalKg>20)needCar=true;
    var os=orders();made.forEach(function(m){os.unshift(m);});saveOrders(os);
    var savedCount=0;
    if(sb){
      // Part 44: atomic RPC first. Only when the SQL has not
      // run yet (missing) fall back to leg-by-leg; a real
      // server rejection (cap/gate) stops here, no bypass.
      var bulkRes=await sbCreateBulkBatch(batchCode,made);
      if(bulkRes.ok){ savedCount=made.length; }
      else if(!bulkRes.missing){
        showMsg("အစုလိုက် တင်မရပါ — "+bulkRes.error,true);render();return;
      } else {
        for(var si=0;si<made.length;si++){
          try{ if(await sbSaveOrder(made[si]))savedCount++; }catch(e){}
        }
      }
      if(savedCount<made.length){
        made.forEach(function(m){m.unsynced=true;});saveOrders(os);
        setBulkLegs([]);bulkResizeLegs();window.__bulkBatchCode=null;
        shopTab="home";
        showMsg("အစုလိုက် "+batchCode+" ကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ ဆာဗာသို့ ("+savedCount+"/"+made.length+" ခု) သာ ပို့နိုင်ခဲ့သည်။ Biker တွေ အကုန် မမြင်ရသေးပါ။ အင်တာနက် စစ်ပြီး စာမျက်နှာ ပြန်ဖွင့်ပါ။",true);
        render();return;
      }
    }
    setBulkLegs([]);bulkResizeLegs();window.__bulkBatchCode=null;
    shopTab="home";
    showMsg("အစုလိုက် အော်ဒါ "+batchCode+" တင်ပြီးပါပြီ! ("+bulkTier+" ခု · ပို့ခ "+n(totalFee)+" ကျပ် · Biker ကြိုရှင်းမည် "+n(totalPrepay)+" ကျပ်)"+(needCar?" · 🚗 ကားလိုသည်":"")+" — PIN မပါဘူး, ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်");
    addNotif("biker","အစုလိုက် အော်ဒါအသစ်",u.shopName+" · "+batchCode+" ("+bulkTier+" ခု)",made[0].id);
    addNotif("admin","အစုလိုက် အော်ဒါ အသစ်",batchCode+" တင်ပြီး",made[0].id);
    render();
  };

  document.querySelectorAll(".bsc").forEach(function(b){
    // FIXED (Batch D leftover): shop order-cancel used to push the status
    // fire-and-forget — a failed push looked successful and the next sync
    // silently revived the order. Now the push is awaited; on failure the
    // local status is restored and an error is shown.
    b.onclick=async function(){
      var os=orders(),o=os.find(function(x){return x.id===b.getAttribute("data-id")});
      if(o&&o.status==="pending"){
        var oldStatus=o.status;o.status="cancelled";saveOrders(os);
        var ok=true;
        if(sb){
          try{
            var res=await sb.from("orders").update({status:"cancelled"}).eq("id",o.id);
            if(res&&res.error)ok=false;
          }catch(e){ok=false;}
        }
        if(ok){showMsg("အော်ဒါ "+o.id+" ကို ပယ်ဖျက်ပြီးပါပြီ");render();}
        else{o.status=oldStatus;saveOrders(os);showMsg("Order ပယ်ဖျက်ရာတွင် အမှားရှိနေသည် — ထပ်ကြိုးစားပါ",true);render();}
      }
    };
  });

  // Tabs: one document-level listener (attached once), so a tap is
  // never lost when a re-render replaces the tab node mid-tap. The
  // old per-node binding could miss exactly that tap.
  if(!window.__emerdTabDelegated){
    window.__emerdTabDelegated=true;
    document.addEventListener("click",function(e){
      var pg=e.target&&e.target.closest?e.target.closest(".pg-btn"):null;
      if(pg){
        if(pg.disabled)return;
        var key=pg.getAttribute("data-pg"),p=parseInt(pg.getAttribute("data-p"),10)||1;
        if(key==="orders")pgOrders=p; else if(key==="shops")pgShops=p; else if(key==="bikers")pgBikers=p; else if(key==="blacklist")pgBlacklist=p;
        render();window.scrollTo(0,0);return;
      }
      var t=e.target&&e.target.closest?e.target.closest(".tab"):null;
      if(!t)return;
      var tt=t.getAttribute("data-t"),u2=cur();
      if(!u2)return;
      if(u2.role==="biker"){bikerTab=tt;render();}
      else if(u2.role==="admin"){adminTab=tt;render();}
    });
  }
  document.querySelectorAll(".bottom-nav button[data-nav]").forEach(function(b){
    b.onclick=function(){
      var nav=b.getAttribute("data-nav"), u=cur();
      if(!u)return;
      if(u.role==="shop"){
        // Shop UI declutter (2026-12-19): real separate screens.
        if(nav==="home"||nav==="orders"||nav==="track"||nav==="profile"){shopTab=nav;render();window.scrollTo(0,0);}
      }else if(u.role==="biker"){
        // Biker UI declutter (2026-12-19): real separate screens.
        if(nav==="avail"){bikerTab="available";render();window.scrollTo(0,0);}
        else if(nav==="my"){bikerTab="my";render();window.scrollTo(0,0);}
        else if(nav==="earn"){bikerTab="earn";render();window.scrollTo(0,0);}
        else if(nav==="profile"){bikerTab="profile";render();window.scrollTo(0,0);}
      }
    };
  });
  document.querySelectorAll(".bikerBack").forEach(function(b){
    b.onclick=function(){bikerTab=(bikerTab==="sub"?"profile":"available");render();window.scrollTo(0,0);};
  });
  var openFilter=document.getElementById("openFilter");
  if(openFilter)openFilter.onclick=function(){bikerTab="filter";render();window.scrollTo(0,0);};
  var activeAlert=document.getElementById("activeAlert");
  if(activeAlert)activeAlert.onclick=function(){bikerTab="my";render();window.scrollTo(0,0);};
  document.querySelectorAll(".goSub").forEach(function(b){b.onclick=function(){bikerTab="sub";render()};});
  // Location: shop live-tracking + biker route view + live-push toggle.
  var ct=document.getElementById("closeTrackMap");
  if(ct)ct.onclick=function(){if(trackMapInst){try{trackMapInst.remove();}catch(e){}setTrackMapInst(null);}setTrackBikerMarker(null);setTrackMapFor(null);setTrackOrderId(null);render();};
  var crm=document.getElementById("closeRouteMap");
  if(crm)crm.onclick=function(){if(routeMapInst){try{routeMapInst.remove();}catch(e){}setRouteMapInst(null);}setRouteBikerMarker(null);setRouteMapFor(null);setRouteOrderId(null);render();};
  var lt=document.getElementById("liveToggle");
  if(lt)lt.onclick=function(){setLivePushPaused(!livePushPaused);manageLivePush();render();};
  document.querySelectorAll(".bTrackLive").forEach(function(b){b.onclick=function(){setTrackOrderId(b.getAttribute("data-id"));render();};});
  document.querySelectorAll(".bRoute").forEach(function(b){b.onclick=function(){setRouteOrderId(b.getAttribute("data-id"));render();};});

  var submitSubReq=document.getElementById("submitSubReq");
  if(submitSubReq)submitSubReq.onclick=async function(){
    if(window.__subReqAt && Date.now()-window.__subReqAt<4000) return; window.__subReqAt=Date.now();
    var u=cur();
    var amt=Number(document.getElementById("subAmt").value)||0;
    var last4=(document.getElementById("subLast4").value||"").trim();
    var days=Number(document.getElementById("subType").value)||7;
    // Fixed plans: 7 days = 5,000 kyat, 30 days = 15,000 kyat. Reject a
    // request whose amount does not match its plan.
    var expectAmt=days===30?15000:5000;
    if(amt!==expectAmt){showMsg("ငွေပမာဏ မကိုက်ညီပါ — ၁ ပတ် (၇ ရက်) = ၅,၀၀၀ ကျပ်၊ ၁ လ (၃၀ ရက်) = ၁၅,၀၀၀ ကျပ်",true);return;}
    if(amt<=0||last4.length!==4){showMsg("ငွေပမာဏ နှင့် နောက်ဆုံး ၄ လုံး မှန်ကန်စွာ ထည့်ပါ",true);return;}
    var reqs=subReqs();
    // FIXED (Batch D, item 2): push the request to Supabase too — it
    // used to live only in this phone's localStorage, so the admin
    // never saw it.
    var nr={id:"SR"+Date.now(),bikerId:u.id,bikerName:u.name,codeId:u.codeId,amount:amt,last4:last4,days:days,status:"pending",createdAt:new Date().toISOString()};
    reqs.unshift(nr);
    saveSubReqs(reqs);
    var reqOk=await sbSaveSubReq(nr);
    if(!reqOk){nr.unsynced=true;saveSubReqs(reqs);}
    if(reqOk)showMsg("သက်တမ်းတိုး တောင်းဆိုမှု တင်ပြီးပါပြီ။ Admin အတည်ပြုစောင့်ပါ။");
    else showMsg("တောင်းဆိုမှုကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ ဆာဗာသို့ မပို့နိုင်သေးပါ။",true);
    bikerTab="sub";
  };

  // Plan amount auto-fills when the plan changes (7 days = 5,000; 30 days = 15,000).
  var subType=document.getElementById("subType");
  if(subType)subType.onchange=function(){var a=document.getElementById("subAmt");if(a)a.value=(Number(subType.value)===30?15000:5000);};

  document.querySelectorAll(".ba").forEach(function(b){
    b.onclick=async function(){
      var u=cur(),oid=b.getAttribute("data-id");
      b.disabled=true;
      b.style.opacity="0.5";
      b.textContent="စစ်ဆေးနေ...";
      if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);return}
      if(!u.isVerified){showMsg("Admin မှ Verify မလုပ်ရသေးပါ",true);return}
      if(!isSubActive(u)){showMsg("Subscription သက်တမ်းကုန်နေပါသည်။ Subscription တွင် သက်တမ်းတိုးပါ",true);return}
      if(!canAcceptOrder(u)){showMsg("Cancel Rate 20% ကျော်နေပါသည်။ အော်ဒါ လက်ခံခွင့် ယာယီ ရပ်ဆိုင်းထားပါသည်",true);return}
      // One active order (2026-12-08): a biker with a job still in
      // progress (accepted / arrived_shop / picked_up) cannot accept
      // another. The server claim_order() enforces the same rule;
      // this client check shows the specific reason instead of the
      // generic "already taken" message.
      if(activeBikerOrders().length>0){showMsg("ပို့နေဆဲ အော်ဒါ ရှိသေးတယ် — အဲဒါ ပြီးမှ နောက်တစ်ခု လက်ခံနိုင်မယ်",true);return}
      var os=orders(),o=os.find(function(x){return x.id===oid});
      if(!o||o.status!=="pending"){
        showMsg("ဒီအော်ဒါကို တခြားသူ လက်ခံပြီးပါပြီ",true);
        render();
        return;
      }
      // FIXED (C4): claim the order in Supabase FIRST, with a conditional
      // update that only succeeds while the order is still pending. Two
      // bikers on different phones used to both pass the local check above
      // (it only reads this device's copy) and both see success. If the
      // claim returns 0 rows, another biker took it first — do NOT mark it
      // accepted locally, just re-sync and tell the user.
      if(sb){
        try{
          // FIXED (Part 5): claim via the security-definer claim_order
          // RPC. A direct conditional UPDATE can never succeed: the
          // orders UPDATE policy only allows updating a row where
          // shop_id or biker_id is already the caller, and a pending
          // order has biker_id NULL, so RLS filters it out and the
          // update affects 0 rows — which the app mistook for
          // "another biker took it". If the RPC is not installed yet
          // (SQL not run), fall back to the direct update.
          var claimed=false;
          var rc=await sb.rpc("claim_order",{p_order_id:o.id});
          if(rc&&rc.error&&/PGRST202|Could not find the function/i.test(rc.error.message||"")){
            var claim=await sb.from("orders").update({status:"accepted",biker_id:u.id,accepted_at:new Date().toISOString()}).eq("id",o.id).eq("status","pending").select("id");
            if(claim.error&&/PGRST204|does not exist/i.test(claim.error.message||"")){
              claim=await sb.from("orders").update({status:"accepted",biker_id:u.id}).eq("id",o.id).eq("status","pending").select("id");
            }
            if(claim.error){ showMsg("အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true); render(); return; }
            claimed=!!(claim.data&&claim.data.length>0);
          }else if(rc&&rc.error){ showMsg("အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true); render(); return; }
          else claimed=rc.data===true;
          if(!claimed){
            showMsg("ဒီအော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
            try{ await syncOrdersFromSupabase(); }catch(e){}
            render();
            return;
          }
        }catch(e){ showMsg("အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true); render(); return; }
      }
      o.status="accepted";o.bikerId=u.id;o.bikerCodeId=u.codeId||"";o.bikerName=u.name;o.acceptedAt=new Date().toISOString();
      if(!o.shopPhone){
        var shopU=users().find(function(x){return x.id===o.shopId});
        if(shopU){o.shopPhone=shopU.phone||"";o.shopOwnerName=shopU.name||"";}
      }
      saveOrders(os);
      setCur(u);bikerTab="my";showMsg("အော်ဒါ "+o.id+" လက်ခံပြီးပါပြီ");addNotif("shop","Biker လက်ခံပြီး",o.id+" ကို "+u.name+" လက်ခံပါပြီ",o.id);addNotif("admin","အော်ဒါလက်ခံ",o.id+" လက်ခံပြီး",o.id);
      // G-05 (Part 25): now assigned — pull private contact data.
      try{await syncOrderCustomers();}catch(e){}
      render();
    };
  });

  async function bulkAcceptGo(code){
    var u=cur();
    var os=orders(),allLegs=os.filter(function(x){return x.batchCode===code;});
    // Audit 2026-12-19: a cancelled leg must not block the whole
    // batch. Claim the pending legs; cancelled legs are skipped
    // (claim_batch in Part 38 does the same server-side). A leg
    // taken by another biker still blocks — all-or-nothing.
    var legs=allLegs.filter(function(l){return l.status==="pending";});
    var cancelledCount=allLegs.filter(function(l){return l.status==="cancelled";}).length;
    if(legs.length===0||allLegs.some(function(l){return l.status!=="pending"&&l.status!=="cancelled";})){
      showMsg("ဒီအစုလိုက်အော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
      try{await syncOrdersFromSupabase();}catch(e){}
      render();return;
    }
    var pre=legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
    var claimed=true;
    if(sb){
      try{
        var rc=await sb.rpc("claim_batch",{p_batch_code:code});
        if(rc&&rc.error&&/PGRST202|Could not find the function/i.test(rc.error.message||"")){
          // RPC not installed yet (Part 11 not run) — claim legs one
          // by one via claim_order; roll back on failure so the batch
          // is never half-claimed.
          var done=[];
          for(var i=0;i<legs.length;i++){
            var r1=await sb.rpc("claim_order",{p_order_id:legs[i].id});
            if(r1&&r1.data===true){done.push(legs[i].id);continue;}
            break;
          }
          if(done.length===legs.length)claimed=true;
          else{
            for(var j=0;j<done.length;j++){try{await sb.rpc("release_order",{p_order_id:done[j]});}catch(e){}}
            claimed=false;
          }
        }else if(rc&&rc.error){showMsg("အစုလိုက် အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true);render();return;}
        else claimed=rc.data===true;
      }catch(e){showMsg("အစုလိုက် အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true);render();return;}
    }
    if(!claimed){
      // Until Part 38 runs, claim_batch still rejects batches with a
      // cancelled leg — say so plainly instead of "already taken".
      if(cancelledCount>0)showMsg("ဒီအစုလိုက်မှာ ပယ်ဖျက်ထားတဲ့ ပစ္စည်း "+cancelledCount+" ခု ပါနေလို့ လက်ခံလို့ မရသေးပါ — ဆိုင်ကို အသစ် ပြန်တင်ခိုင်းပါ",true);
      else showMsg("ဒီအစုလိုက်အော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
      try{await syncOrdersFromSupabase();}catch(e){}
      render();return;
    }
    legs.forEach(function(l){l.status="accepted";l.bikerId=u.id;l.bikerCodeId=u.codeId||"";l.bikerName=u.name;l.acceptedAt=new Date().toISOString();});
    if(!legs[0].shopPhone){
      var shopU=users().find(function(x){return x.id===legs[0].shopId});
      if(shopU){legs.forEach(function(l){l.shopPhone=shopU.phone||"";l.shopOwnerName=shopU.name||"";});}
    }
    saveOrders(os);
    setCur(u);bikerTab="my";showMsg("အစုလိုက် "+code+" ("+legs.length+" ခု) လက်ခံပြီးပါပြီ — ကြိုရှင်းမည် "+n(pre)+" ကျပ်");
    addNotif("shop","Biker လက်ခံပြီး",code+" ကို "+u.name+" လက်ခံပါပြီ",legs[0].id);
    addNotif("admin","အစုလိုက် အော်ဒါလက်ခံ",code+" လက်ခံပြီး",legs[0].id);
    // G-05 (Part 25): now assigned — pull private contact data.
    try{await syncOrderCustomers();}catch(e){}
    render();
  }
  document.querySelectorAll(".bBulkAccept").forEach(function(b){
    b.onclick=async function(){
      var u=cur(),code=b.getAttribute("data-code");
      b.disabled=true;b.style.opacity="0.5";b.textContent="စစ်ဆေးနေ...";
      if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);render();return;}
      if(!u.isVerified){showMsg("Admin မှ Verify မလုပ်ရသေးပါ",true);render();return;}
      if(!isSubActive(u)){showMsg("Subscription သက်တမ်းကုန်နေပါသည်။ Subscription တွင် သက်တမ်းတိုးပါ",true);render();return;}
      if(!canAcceptOrder(u)){showMsg("Cancel Rate 20% ကျော်နေပါသည်။ အော်ဒါ လက်ခံခွင့် ယာယီ ရပ်ဆိုင်းထားပါသည်",true);render();return;}
      // One active order (2026-12-08): same rule as the same-day
      // accept — a bulk batch counts as one active job, so a biker
      // with any job in progress cannot take a batch. Checked here
      // (before the confirm dialog) and enforced by claim_batch().
      if(activeBikerOrders().length>0){showMsg("ပို့နေဆဲ အော်ဒါ ရှိသေးတယ် — အဲဒါ ပြီးမှ နောက်တစ်ခု လက်ခံနိုင်မယ်",true);render();return;}
      var os=orders(),allLegs2=os.filter(function(x){return x.batchCode===code;});
      var legs=allLegs2.filter(function(l){return l.status==="pending";});
      if(legs.length===0||allLegs2.some(function(l){return l.status!=="pending"&&l.status!=="cancelled";})){
        showMsg("ဒီအစုလိုက်အော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
        try{await syncOrdersFromSupabase();}catch(e){}
        render();return;
      }
      var fee=legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
      var pre=legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
      var dl=legs[0].batchDeadline?fmtDate(new Date(legs[0].batchDeadline+"T00:00:00").getTime()):"-";
      askConfirm("အစုလိုက် "+code+" ("+legs.length+" ခု) ကို အကုန်လုံး ယူမလား?\nBiker ကြိုရှင်းမည်: "+n(pre)+" ကျပ်\nပို့ခ: "+n(fee)+" ကျပ်\nရောက်မည့်ရက်: "+dl+" နောက်ဆုံးထား",function(){bulkAcceptGo(code);});
    };
  });
  document.querySelectorAll(".bBulkArrived").forEach(function(b){
    b.onclick=async function(){
      var code=b.getAttribute("data-code");
      b.disabled=true;
      var os=orders(),legs=os.filter(function(x){return x.batchCode===code&&x.status==="accepted";});
      if(legs.length===0)return;
      if(!(await gpsArrivalCheck(legs[0]))){b.disabled=false;return;}
      legs.forEach(function(l){l.status="arrived_shop";});saveOrders(os);render();
      var __failed=[];
      if(sb){
        for(var i=0;i<legs.length;i++){
          try{var res=await sb.from("orders").update({status:"arrived_shop"}).eq("id",legs[i].id);if(res&&res.error)__failed.push(legs[i]);}catch(e){__failed.push(legs[i]);}
        }
      }
      if(__failed.length){
        // Audit 2026-12-19: roll back legs the server rejected.
        __failed.forEach(function(l){l.status="accepted";});saveOrders(os);render();
        showMsg("အင်တာနက် ပြဿနာကြောင့် "+__failed.length+" ခု အခြေအနေ မပြောင်းနိုင်ပါ — ထပ်ကြိုးစားပါ",true);
        return;
      }
      addNotif("shop","Biker ဆိုင်ရောက်ပြီ",code+" အတွက် Biker ဆိုင်ရောက်ပါပြီ",legs[0].id);
      try{await syncOrderCustomers();render();}catch(e){}
      showMsg("ဆိုင်ရောက်ပြီး — "+legs.length+" ခု");
    };
  });
  document.querySelectorAll(".bulkPick").forEach(function(el){
    el.onclick=function(){setHeroOrderId(el.getAttribute("data-code"));render();};
  });
  document.querySelectorAll(".bBulkExpand").forEach(function(el){
    el.onclick=function(){var c=el.getAttribute("data-code");setAdminExpandedBatch(adminExpandedBatch===c?null:c);render();};
  });
  var cy=document.getElementById("confirmYes");
  if(cy)cy.onclick=function(){var cb=confirmCb;confirmCb=null;confirmMsg="";render();if(cb)cb();};
  var cn=document.getElementById("confirmNo");
  if(cn)cn.onclick=function(){confirmCb=null;confirmMsg="";render();};
  var cbd=document.getElementById("confirmBackdrop");
  if(cbd)cbd.onclick=function(e){if(e.target===cbd){confirmCb=null;confirmMsg="";render();}};

  document.querySelectorAll(".bs").forEach(function(b){
    b.onclick=withCooldown(async function(){
      var oid=b.getAttribute("data-id"),ns=b.getAttribute("data-s");
      if(ns==="arrived_shop"){
        var oo=orders().find(function(x){return x.id===oid});
        if(!(await gpsArrivalCheck(oo)))return;
      }
      b.disabled=true;b.textContent="လုပ်ဆောင်နေသည်…";
      applyOrderStatus(oid,ns,null);
    });
  });
  document.querySelectorAll(".heroPick").forEach(function(el){
    el.onclick=function(){setHeroOrderId(el.getAttribute("data-id"));render();};
  });
  document.querySelectorAll(".shopHeroPick").forEach(function(el){
    el.onclick=function(){setShopHeroOrderId(el.getAttribute("data-id"));render();};
  });
  document.querySelectorAll(".bulkHeroPick").forEach(function(el){
    el.onclick=function(){setShopHeroOrderId(el.getAttribute("data-code"));render();};
  });
  document.querySelectorAll(".shopFchip").forEach(function(el){
    el.onclick=function(){setShopOrderFilter(el.getAttribute("data-f"));render();};
  });
  // #7: biker available-board filter — chips + pickup-township dropdown.
  // #11: [🏠 အိမ်နား] needs a home township set, [📍 အနီးအနား] needs
  // a live location read — both leave the chip unchanged on failure.
  document.querySelectorAll(".bAvailChip").forEach(function(el){
    el.onclick=function(){
      var chip=el.getAttribute("data-chip");
      if(chip==="home"){
        var me=cur();
        if(!me||!me.homeTownship){showMsg("အိမ်မြို့နယ် မထားရသေးဘူး — ⚙ စစ်ထုတ်ရန် မှာ ရွေးပေးပါ",true);return;}
        setBikerAvailChip("home");render();return;
      }
      if(chip==="nearby"){requestNearbyBoard();return;}
      setBikerAvailChip(chip);render();
    };
  });
  var bAvailTw=document.getElementById("bAvailTw");
  if(bAvailTw)bAvailTw.onchange=function(){setBikerAvailTw(bAvailTw.value);render();};
  // #11: home township select on the biker board. Follows the dSusp
  // pattern: optimistic local save, server call, revert on failure.
  var homeTw=document.getElementById("homeTw");
  if(homeTw)homeTw.onchange=async function(){
    var me=cur();if(!me)return;
    var us=users();var idx=us.findIndex(function(x){return x.id===me.id});
    if(idx<0)return;
    var old=us[idx].homeTownship||"";
    us[idx].homeTownship=homeTw.value||"";saveUsers(us);
    var ok=await sbUpdateUserFields(us[idx].id,{home_township:us[idx].homeTownship||null});
    if(ok){showMsg("အိမ်မြို့နယ် သိမ်းပြီးပါပြီ");render();}
    else{us[idx].homeTownship=old;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး ထပ်ကြိုးစားပါ။",true);}
  };
  async function bulkCancelGo(code){
    var os=orders(),legs=os.filter(function(x){return x.batchCode===code&&x.status==="pending";});
    if(legs.length===0)return;
    var olds=legs.map(function(l){return l.status;});
    legs.forEach(function(l){l.status="cancelled";});saveOrders(os);
    var ok=true;
    if(sb){
      for(var i=0;i<legs.length;i++){
        try{var res=await sb.from("orders").update({status:"cancelled"}).eq("id",legs[i].id);if(res&&res.error)ok=false;}catch(e){ok=false;}
      }
    }
    if(ok){showMsg("အစုလိုက် "+code+" ကို ပယ်ဖျက်ပြီးပါပြီ");render();}
    else{legs.forEach(function(l,ix){l.status=olds[ix];});saveOrders(os);showMsg("ပယ်ဖျက်ရာတွင် အမှားရှိနေသည် — ထပ်ကြိုးစားပါ",true);render();}
  }
  document.querySelectorAll(".bBulkCancel").forEach(function(b){
    b.onclick=function(){
      var code=b.getAttribute("data-code");
      var os=orders(),legs=os.filter(function(x){return x.batchCode===code&&x.status==="pending";});
      if(legs.length===0)return;
      askConfirm("အစုလိုက် "+code+" ("+legs.length+" ခု) ကို ပယ်ဖျက်မလား?",function(){bulkCancelGo(code);});
    };
  });
  document.querySelectorAll(".bproof").forEach(function(b){
    b.onclick=withCooldown(function(){
      proofModal={
        orderId:b.getAttribute("data-id"),
        targetStatus:b.getAttribute("data-s"),
        title:b.getAttribute("data-title"),
        tempPhoto:null
      };
      render();
    });
  });

  function handleProofFile(file){
    if(!file||!proofModal)return;
    compressImage(file,800,0.72,function(dataUrl){
      if(proofModal){proofModal.tempPhoto=dataUrl;render();}
    });
  }
  var pf=document.getElementById("proofFile");
  if(pf)pf.onchange=function(){if(pf.files&&pf.files[0])handleProofFile(pf.files[0]);};
  var pfCam=document.getElementById("proofFileCam");
  if(pfCam)pfCam.onchange=function(){if(pfCam.files&&pfCam.files[0])handleProofFile(pfCam.files[0]);};
  var pfGal=document.getElementById("proofFileGal");
  if(pfGal)pfGal.onchange=function(){if(pfGal.files&&pfGal.files[0])handleProofFile(pfGal.files[0]);};

  var cancelProof=document.getElementById("cancelProof");
  if(cancelProof)cancelProof.onclick=function(){proofModal=null;render();};

  var pinInputEl=document.getElementById("proofPin");
  if(pinInputEl)pinInputEl.oninput=function(){if(proofModal)proofModal.pin=pinInputEl.value;};
  var confirmProof=document.getElementById("confirmProof");
  if(confirmProof)confirmProof.onclick=withCooldown(async function(){
    if(!proofModal||!proofModal.tempPhoto){showMsg("ဓာတ်ပုံ တင်ပေးပါ",true);return;}
    confirmProof.disabled=true;confirmProof.textContent="စစ်ဆေးနေသည်…";
    try{
      var oid=proofModal.orderId,ns=proofModal.targetStatus,photo=proofModal.tempPhoto;
      if(ns==="delivered"){
        var pinEl=document.getElementById("proofPin");
        var pin=(proofModal.pin||(pinEl?pinEl.value:"")||"").replace(/[^0-9]/g,"").slice(0,4);
        var ok=await verifyDeliveryPin(oid,pin);
        if(ok==="error"){showMsg("PIN စစ်ရန် Internet လိုအပ်ပါတယ် — ချိတ်ဆက်မှု စစ်ပြီး ထပ်ကြိုးစားပါ",true);return;}
        if(ok!==true&&ok!=="offline"){showMsg("PIN မကိုက်ညီပါ — Customer ကို ပြန်မေးပါ",true);return;}
      }
      proofModal=null;
      applyOrderStatus(oid,ns,photo);
    }finally{
      confirmProof.disabled=false;confirmProof.textContent="ဓာတ်ပုံဖြင့် အတည်ပြုမည်";
    }
  });

  document.querySelectorAll(".vphoto").forEach(function(img){
    img.onclick=function(){
      var path=img.getAttribute("data-path");
      // data-src first, then the in-memory cache, then a real https src.
      // (Never fall back to a placeholder/data: src — proof thumbs start
      // as a 1px transparent gif, which would open an empty viewer.)
      var u=img.getAttribute("data-src")||(path?cachedSignedUrl(path):null);
      if(!u){var s=img.getAttribute("src")||"";if(s.indexOf("http")===0)u=s;}
      if(u){viewPhotoUrl=u;render();return;}
      // URL not ready yet (signed URL still being fetched): fetch it now
      // and open the viewer as soon as it arrives, instead of opening
      // nothing and blanking the thumbnails with a re-render.
      if(path&&sb){
        sb.storage.from("kyc").createSignedUrl(path, 3600).then(function(res){
          if(res.data&&res.data.signedUrl){storeSignedUrl(path,res.data.signedUrl);viewPhotoUrl=res.data.signedUrl;render();}
        }).catch(function(){});
      }
    };
  });
  var closeViewPhoto=document.getElementById("closeViewPhoto");
  if(closeViewPhoto)closeViewPhoto.onclick=function(){viewPhotoUrl=null;render();};

  // Admin search & filters
  var ssi=document.getElementById("shopSearchInput");
  if(ssi)ssi.oninput=function(){
    shopSearch=ssi.value;pgShops=1;
    render();
    var el=document.getElementById("shopSearchInput");
    if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}
  };
  var bsi=document.getElementById("bikerSearchInput");
  if(bsi)bsi.oninput=function(){
    bikerSearch=bsi.value;pgBikers=1;
    render();
    var el=document.getElementById("bikerSearchInput");
    if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}
  };
  document.querySelectorAll(".fchip[data-sf]").forEach(function(b){
    b.onclick=function(){shopFilter=b.getAttribute("data-sf");pgShops=1;render();};
  });
  document.querySelectorAll(".fchip[data-bf]").forEach(function(b){
    b.onclick=function(){bikerFilter=b.getAttribute("data-bf");pgBikers=1;render();};
  });

  // Open Detail Modal
  document.querySelectorAll(".bdetail").forEach(function(b){
    b.onclick=function(){detailUserId=b.getAttribute("data-id");render();};
  });
  var closeDetail=document.getElementById("closeDetail");
  if(closeDetail)closeDetail.onclick=function(){detailUserId=null;render();};

  var saveDNote=document.getElementById("saveDNote");
  if(saveDNote)saveDNote.onclick=async function(){
    var uid=saveDNote.getAttribute("data-id");
    var noteVal=document.getElementById("dNote").value.trim();
    var us=users();var idx=us.findIndex(function(x){return x.id===uid});
    // FIXED (C1): push the note to Supabase, or the next sync wipes it.
    if(idx>=0){var __oldNote=us[idx].adminNote;us[idx].adminNote=noteVal;saveUsers(us);var ok=await sbUpdateUserFields(us[idx].id,{admin_note:noteVal||null});if(ok)showMsg("Admin မှတ်ချက် သိမ်းပြီးပါပြီ");else{us[idx].adminNote=__oldNote;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — မှတ်ချက် မသိမ်းရသေးပါ။ ထပ်ကြိုးစားပါ",true);}}
  };

  var resetDPass=document.getElementById("resetDPass");
  if(resetDPass)resetDPass.onclick=async function(){
    var em=(resetDPass.getAttribute("data-email")||"").trim().toLowerCase();
    if(!em || !sb){showMsg("Gmail မရှိပါ",true);return;}
    var capAdmin=await requireCaptchaWait(12000);
    if(!capAdmin.ok){showMsg(CAPTCHA_MISSING_MSG,true);return;}
    resetDPass.disabled=true;
    var res=await sb.auth.resetPasswordForEmail(em, Object.assign({ redirectTo: authRedirectUrl() }, captchaOpts(capAdmin)||{}));
    resetDPass.disabled=false;
    if(res.error){showMsg(authErrText(res.error),true);return;}
    showMsg(em+" သို့ စကားဝှက် reset link ပို့ပြီးပါပြီ");
  };

  function syncForgotInputs(){
    var elPh=document.getElementById("fpPhone");
    var elEm=document.getElementById("fpEmail");
    if(elPh)setForgotPhone(elPh.value.trim());
    if(elEm)setForgotEmail(elEm.value.trim().toLowerCase());
  }
  function resetForgotModalState(){
    setShowForgotPass(false);
    setForgotOtpSent("");
    setForgotPhone("");
    setForgotEmail("");
    setForgotOtpInput("");
    setForgotNewPass("");
    setForgotOtpStatus("");
    setForgotOtpSentTo("");
  }
  var openForgotPass=document.getElementById("openForgotPass");
  if(openForgotPass)openForgotPass.onclick=function(){
    resetForgotModalState();
    setForgotOtpStatus("");
    setShowForgotPass(true);
    render();
  };
  var closeForgot=document.getElementById("closeForgot");
  if(closeForgot)closeForgot.onclick=function(){resetForgotModalState();render();};
  var forgotBackdrop=document.getElementById("forgotBackdrop");
  if(forgotBackdrop)forgotBackdrop.onclick=function(e){if(e.target===forgotBackdrop){resetForgotModalState();render();}};

  var fpSendReset=document.getElementById("fpSendReset");
  if(fpSendReset)fpSendReset.onclick=async function(){
    syncForgotInputs();
    var ph=forgotPhone;
    var em=forgotEmail;
    if(!ph || !em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){
      setForgotOtpStatus("error");
      render();
      return;
    }
    if(!sb){ alert("ချိတ်ဆက်၍ မရပါ — အင်တာနက် စစ်ပါ"); return; }
    setForgotOtpStatus("sending");
    setForgotOtpSentTo(em);
    render();
    var btn=document.getElementById("fpSendReset");
    // FIXED (M2): look up by email via the security-definer RPC first —
    // findProfileByEmail runs while signed out, so RLS returns 0 rows and
    // a valid account was told "not found". Falls back to the direct
    // select if the RPC is not installed yet (SQL not run).
    // G-04 (Part 27): pair-match boolean RPC — the server confirms
    // email+phone belong to one account without returning the
    // profile. Falls back to the old 1-arg shape until Part 27 runs.
    var match=null;
    try{
      var rpcRes=await sb.rpc("profile_for_email",{p_email:em,p_phone:ph});
      if(!rpcRes.error && rpcRes.data===true){ match={}; }
      else if(rpcRes.error){
        var oldRes=await sb.rpc("profile_for_email",{p_email:em});
        if(!oldRes.error && oldRes.data && (oldRes.data.phone||"")===ph){ match=oldRes.data; }
      }
    }catch(e){}
    if(!match){
      var profiles=await findProfileByEmail(em);
      match=profiles.find(function(x){ return (x.phone||"")===ph; });
    }
    if(!match){
      setForgotOtpStatus("error");
      render();
      alert("ဖုန်းနံပါတ်နှင့် Gmail ကိုက်ညီသော အကောင့် မတွေ့ပါ");
      return;
    }
    var capFp=await requireCaptchaWait(12000);
    if(!capFp.ok){
      setForgotOtpStatus("error");
      render();
      alert(CAPTCHA_MISSING_MSG);
      return;
    }
    var res=await sb.auth.resetPasswordForEmail(em, Object.assign({ redirectTo: authRedirectUrl() }, captchaOpts(capFp)||{}));
    if(res.error){
      setForgotOtpStatus("error");
      render();
      alert(authErrText(res.error));
      return;
    }
    setForgotOtpStatus("sent");
    setForgotOtpSentTo(em);
    render();
    if(btn){}
  };

  var selfieFile=document.getElementById("selfieFile");
  if(selfieFile)selfieFile.onchange=async function(){
    var f=selfieFile.files&&selfieFile.files[0];
    if(!f)return;
    var u=cur();
    try{
      showMsg("Selfie ပုံ တင်နေပါသည်...");
      var path=await uploadKycPhoto(f,u.id,"selfie");
      var r=await sb.from("users").update({selfie_photo_path:path}).eq("id",u.id);
      if(r.error)throw new Error(r.error.message);
      u.selfiePhotoPath=path;u.selfiePhoto=path;
      var us=users();var me=us.find(function(x){return x.id===u.id;});
      if(me){me.selfiePhotoPath=path;me.selfiePhoto=path;saveUsers(us);}
      showMsg("✅ Selfie ပုံ ပြောင်းပြီးပါပြီ");
      render();
    }catch(e){ showMsg("Selfie ပုံ တင်၍ မရပါ — "+(e&&e.message?e.message:e),true); }
  };
  var chgPw=document.getElementById("chgPw");
  if(chgPw)chgPw.onclick=function(){
    if(!hasAuthSession){
      showMsg("တကယ့်အကောင့်ဖြင့် ဝင်ထားမှ စကားဝှက် ပြောင်းလို့ရပါသည်။ Demo အကောင့်မှာ မရပါ။", true);
      return;
    }
    setShowChangePass(true);
    render();
  };
  var closeChangePass=document.getElementById("closeChangePass");
  if(closeChangePass)closeChangePass.onclick=function(){setShowChangePass(false);render();};
  var changePassBackdrop=document.getElementById("changePassBackdrop");
  if(changePassBackdrop)changePassBackdrop.onclick=function(e){if(e.target===changePassBackdrop){setShowChangePass(false);render();}};
  var cpSave=document.getElementById("cpSave");
  if(cpSave)cpSave.onclick=async function(){
    var oldp=(document.getElementById("cpOld").value||"");
    var newp=(document.getElementById("cpNew").value||"");
    if(newp.length<6){showMsg("စကားဝှက်အသစ် အနည်းဆုံး ၆ လုံး ထားပါ",true);return;}
    cpSave.disabled=true;
    try{
    var sessionRes=await sb.auth.getSession();
    var email=sessionRes.data && sessionRes.data.session && sessionRes.data.session.user && sessionRes.data.session.user.email;
    if(!email){cpSave.disabled=false;showMsg("Session မရှိတော့ပါ။ ပြန်ဝင်ပါ။",true);return;}
    var capCp=await requireCaptchaWait(12000);
    if(!capCp.ok){ cpSave.disabled=false; showMsg(CAPTCHA_MISSING_MSG,true); return; }
    var re=await sb.auth.signInWithPassword({ email: email, password: oldp, options: captchaOpts(capCp) });
    if(re.error){ cpSave.disabled=false; showMsg("စကားဝှက်အဟောင်း မှားနေပါသည်",true); return; }
    var up=await sb.auth.updateUser({ password: newp });
    cpSave.disabled=false;
    if(up.error){ showMsg(authErrText(up.error),true); return; }
    var me=cur();
    if(me) await clearStoredPassword(me.id);
    setShowChangePass(false);
    showMsg("စကားဝှက် ပြောင်းပြီးပါပြီ။ Database ထဲမှာ မသိမ်းပါ။");
    }catch(e){ cpSave.disabled=false; showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး ပြန်ကြိုးစားပါ",true); }
  };

  var rpSave=document.getElementById("rpSave");
  if(rpSave)rpSave.onclick=async function(){
    var np=(document.getElementById("rpNew").value||"");
    if(np.length<6){showMsg("စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ",true);return;}
    rpSave.disabled=true;rpSave.textContent="\u101e\u102d\u1019\u103a\u1038\u1014\u1031\u101e\u100a\u103a...";
    var up;
    try{
      up=await Promise.race([sb.auth.updateUser({ password: np }),new Promise(function(res){setTimeout(function(){res({error:{message:"__timeout__"}});},20000);})]);
    }catch(e){
      up={error:e};
    }finally{
      rpSave.disabled=false;rpSave.textContent="\u101e\u1010\u103a\u1019\u103e\u1010\u103a\u1019\u100a\u103a";
    }
    if(up.error){if(up.error.message==="__timeout__"){alert("\u101c\u102d\u102f\u1004\u103a\u1038 \u1014\u103e\u1031\u1038\u1014\u1031\u101c\u102d\u102f\u1037 \u1019\u101e\u102d\u1019\u103a\u1038\u1014\u102d\u102f\u1004\u103a\u101e\u1031\u1038\u1015\u102b \u2014 WiFi/Data \u1005\u1005\u103a\u1015\u103c\u102e\u1038 \u1015\u103c\u1014\u103a\u1014\u103e\u102d\u1015\u103a\u1015\u102b");showMsg("\u101c\u102d\u102f\u1004\u103a\u1038 \u1014\u103e\u1031\u1038\u1014\u1031\u101c\u102d\u102f\u1037 \u1019\u101e\u102d\u1019\u103a\u1038\u1014\u102d\u102f\u1004\u103a\u101e\u1031\u1038\u1015\u102b \u2014 WiFi/Data \u1005\u1005\u103a\u1015\u103c\u102e\u1038 \u1015\u103c\u1014\u103a\u1014\u103e\u102d\u1015\u103a\u1015\u102b",true);return;}alert(authErrText(up.error));showMsg(authErrText(up.error),true);return;}
    setRecoveryMode(false);
    try{
      if(window.history && window.history.replaceState){
        window.history.replaceState(null, "", window.location.pathname+window.location.search);
      }
    }catch(e){}
    setHasAuthSession(true);
    showMsg("စကားဝှက် အသစ် သတ်မှတ်ပြီးပါပြီ။");
    try{
    var sessionRes=await sb.auth.getSession();
    var email=sessionRes.data && sessionRes.data.session && sessionRes.data.session.user && sessionRes.data.session.user.email;
    var profiles=email ? await findProfileByEmail(email) : [];
    if(profiles.length===1){
      await clearStoredPassword(profiles[0].id);
      adoptRow(profiles[0]);
    }
    }catch(e){}
  };

  var dVerify=document.querySelector(".dVerify");
  if(dVerify)dVerify.onclick=async function(){
    var uid=dVerify.getAttribute("data-id");
    var us=users();var idx=us.findIndex(function(x){return x.id===uid});
    if(idx<0)return;
    // FIXED (Batch D, item 1): push through sbSaveUser and revert on
    // failure — the old fire-and-forget update could fail silently and
    // the next sync would undo the Verify without telling the admin.
    // (RLS + the Part 1B trigger let an admin change is_verified.)
    us[idx].isVerified=true;saveUsers(us);
    var ok=await sbUpdateUserFields(us[idx].id,{is_verified:true});
    if(ok){showMsg("["+(us[idx].codeId||uid)+"] ကို KYC Verify လုပ်ပြီးပါပြီ");}
    else{us[idx].isVerified=false;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Verify မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
  };

  var dTrust=document.querySelector(".dTrust");
  if(dTrust)dTrust.onclick=async function(){
    var uid=dTrust.getAttribute("data-id");
    var us=users();var idx=us.findIndex(function(x){return x.id===uid});
    if(idx<0)return;
    // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
    var oldTier=us[idx].tier;
    us[idx].tier="trusted";saveUsers(us);
    var ok=await sbUpdateUserFields(us[idx].id,{tier:"trusted"});
    if(ok){showMsg("["+(us[idx].codeId||uid)+"] ကို Trusted ပြောင်းပြီးပါပြီ");}
    else{us[idx].tier=oldTier;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Trusted ပြောင်းမအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
  };

  // #10: admin cap raise — +50,000 per raise, max 200,000. Manual only.
  // Eligibility: 5 completed orders unlocks the raise to 150,000;
  // 10 completed orders unlocks the raise to 200,000.
  var dCap=document.querySelector(".dCapRaise");
  if(dCap)dCap.onclick=async function(){
    var uid=dCap.getAttribute("data-id");
    var us=users();var idx=us.findIndex(function(x){return x.id===uid});
    if(idx<0)return;
    var s=us[idx];
    if(s.role!=="shop"||s.tier!=="trusted")return;
    var cap=effectiveCap(s);
    if(cap>=200000){showMsg("အများဆုံး ၂ သိန်းရောက်ပြီ",true);return;}
    var need=cap<150000?5:10;
    if((s.completedOrders||0)<need){showMsg(need+" ကြောင်း ပြည့်မှ တိုးနိုင်မယ်",true);return;}
    // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
    var oldCap=s.capLimit;
    var next=Math.min(cap+50000,200000);
    s.capLimit=next;saveUsers(us);
    var ok=await sbUpdateUserFields(s.id,{cap_limit:next});
    if(ok){showMsg("["+(s.codeId||uid)+"] ရဲ့ cap ကို "+n(next)+" ကျပ် တိုးပေးပြီးပါပြီ");}
    else{s.capLimit=oldCap;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Cap တိုးမအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
  };

  // Wallet removed: admin Top-up deleted — shop side is direct cash only.
  var dSusp=document.querySelector(".dSusp");
  if(dSusp)dSusp.onclick=async function(){
    var uid=dSusp.getAttribute("data-id");
    var us=users();var idx=us.findIndex(function(x){return x.id===uid});
    if(idx<0)return;
    // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
    var newVal=!us[idx].isSuspended;
    us[idx].isSuspended=newVal;saveUsers(us);
    var ok=await sbUpdateUserFields(us[idx].id,{is_suspended:newVal});
    if(ok){showMsg("["+(us[idx].codeId||uid)+"] ကို "+(newVal?"Suspend လုပ်ပြီး":"ပြန်ဖွင့်ပြီး")+"ပါပြီ");}
    else{us[idx].isSuspended=!newVal;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး ထပ်ကြိုးစားပါ။",true);}
  };

  // #9: jump to the Blacklist tab with this user's phone + NRC
  // prefilled in the add form (the admin still types the reason).
  var dBlacklist=document.querySelector(".dBlacklist");
  if(dBlacklist)dBlacklist.onclick=function(){
    var uid=dBlacklist.getAttribute("data-id");
    var t=users().find(function(x){return x.id===uid});
    if(!t)return;
    blacklistPrefill={phone:t.phone||"",nrc:t.nrc||"",name:(t.role==="shop"?t.shopName:t.name)||"",role:t.role||""};
    detailUserId=null;adminTab="blacklist";render();
  };

  // #9: Blacklist tab — add entry + unblock. Follows the dSusp
  // pattern: optimistic local update, server call, revert on
  // failure. Unblock deletes the row only; it does NOT
  // auto-unsuspend — the admin unsuspends separately if wanted.
  var blAddBtn=document.getElementById("blAddBtn");
  if(blAddBtn)blAddBtn.onclick=async function(){
    var u=cur();
    if(!u||u.role!=="admin")return;
    var ph=((document.getElementById("blPhone")||{}).value||"").trim();
    var nr=((document.getElementById("blNrc")||{}).value||"").trim();
    var rs=((document.getElementById("blReason")||{}).value||"").trim();
    if(!ph&&!nr){showMsg("ဖုန်း (သို့) မှတ်ပုံတင် တစ်ခု ထည့်ပေးပါ",true);return;}
    if(!rs){showMsg("အကြောင်းပြချက် ထည့်ပေးပါ",true);return;}
    var bid=null;
    try{ bid=window.crypto.randomUUID(); }catch(e){ bid=null; }
    if(!bid){showMsg("Browser က ID မထုတ်နိုင်ပါ — Chrome/Safari အသစ် သုံးပါ",true);return;}
    var entry={id:bid,phone:ph||"",nrc:nr||"",name:(blacklistPrefill&&blacklistPrefill.name)||"",role:(blacklistPrefill&&blacklistPrefill.role)||"",reason:rs,createdBy:u.id,createdAt:new Date().toISOString()};
    var bl=blacklist();bl.unshift(entry);saveBlacklist(bl);
    var ok=true;
    if(sb){
      try{
        var res=await sb.from("blacklist").insert({id:entry.id,phone:entry.phone||null,nrc:entry.nrc||null,name:entry.name||null,role:entry.role||null,reason:entry.reason,created_by:entry.createdBy});
        if(res&&res.error)ok=false;
      }catch(e){ok=false;}
    }
    if(!ok){
      saveBlacklist(blacklist().filter(function(x){return x.id!==entry.id;}));
      showMsg("Blacklist သိမ်းမရပါ — ထပ်ကြိုးစားပါ",true);render();return;
    }
    blacklistPrefill=null;
    // #9 (approved): blacklisting an existing user ALSO suspends
    // their account, so the old account stops too.
    var us=users(),hit=null,suspNote="";
    if(ph)hit=us.find(function(x){return x.phone===ph});
    if(!hit&&nr)hit=us.find(function(x){return x.nrc===nr});
    if(hit&&!hit.isSuspended){
      hit.isSuspended=true;saveUsers(us);
      var suspOk=true;
      try{ suspOk=await sbUpdateUserFields(hit.id,{is_suspended:true}); }catch(e){ suspOk=false; }
      if(suspOk)suspNote=" — ["+(hit.codeId||hit.id)+"] ကို Suspend လည်း လုပ်ပြီးပါပြီ";
      else{hit.isSuspended=false;saveUsers(us);}
    }
    showMsg("Blacklist ထည့်ပြီးပါပြီ"+suspNote);
    render();
  };
  document.querySelectorAll(".blUnblock").forEach(function(b){
    b.onclick=async function(){
      var id=b.getAttribute("data-id");
      var bl0=blacklist(),idx=bl0.findIndex(function(x){return x.id===id});
      if(idx<0)return;
      var removed=bl0[idx];
      bl0.splice(idx,1);saveBlacklist(bl0);
      var ok2=true;
      if(sb){ try{ var r2=await sb.from("blacklist").delete().eq("id",id); if(r2&&r2.error)ok2=false; }catch(e){ok2=false;} }
      if(!ok2){ var bl1=blacklist();bl1.unshift(removed);saveBlacklist(bl1); showMsg("ပြန်ဖွင့်မရပါ — ထပ်ကြိုးစားပါ",true); }
      else showMsg("Blacklist ကနေ ဖြုတ်ပြီးပါပြီ (အကောင့် Suspend ကတော့ သပ်သပ် ပြန်ဖွင့်ရမယ်)");
      render();
    };
  });

  document.querySelectorAll(".bbc").forEach(function(b){
    b.onclick=withCooldown(async function(){
      var u=cur(),oid=b.getAttribute("data-id");
      var os=orders(),o=os.find(function(x){return x.id===oid});
      if(!o)return;
      // FIXED (C2): push the release to Supabase via applyOrderStatus (the
      // release_order RPC clears biker_id), or the next sync reverts it.
      var orderOk=await applyOrderStatus(oid,"pending",null,{biker_id:null});
      if(!orderOk){render();return;}
      o.status="pending";delete o.bikerId;delete o.bikerCodeId;delete o.bikerName;saveOrders(os);
      u.cancelCount=(u.cancelCount||0)+1;
      var us2=users();var i2=us2.findIndex(function(x){return x.id===u.id});if(i2>=0)us2[i2]=u;saveUsers(us2);
      // FIXED (C1): push the cancel-count change, or the next sync wipes it.
      var userOk=await sbUpdateUserFields(u.id,{cancel_count:u.cancelCount||0});
      setCur(u);
      if(orderOk&&userOk)showMsg("အော်ဒါ "+o.id+" ပြန်လွှတ်ပြီးပါပြီ (Cancel Rate: "+cancelRate(u)+"%)");
    });
  });

  document.querySelectorAll(".openDisp").forEach(function(b){
    b.onclick=async function(){
      var oid=b.getAttribute("data-id");
      var msg=prompt("Dispute အကြောင်းအရာ ရေးပါ");
      if(!msg||!msg.trim())return;
      var u=cur();
      var ds=disputes();
      // FIXED (Batch D, item 2): push the dispute to Supabase too — it
      // used to live only in this phone's localStorage, so the admin on
      // another device never saw it.
      var nd={id:"DSP"+Date.now()+randSuffix().toUpperCase(),orderId:oid,byId:u.id,byName:u.name,byRole:u.role,message:msg.trim(),status:"open",createdAt:new Date().toISOString()};
      ds.unshift(nd);
      saveDisputes(ds);
      var dispOk=await sbSaveDispute(nd);
      if(!dispOk){nd.unsynced=true;saveDisputes(ds);}
      addNotif("admin","Dispute အသစ်",oid+" အတွက် Dispute တင်ထားပါသည်",oid);
      if(dispOk)showMsg("Dispute တင်ပြီးပါပြီ");
      else showMsg("Dispute ကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ ဆာဗာသို့ မပို့နိုင်သေးပါ။",true);
    };
  });
  document.querySelectorAll(".resolveDisp").forEach(function(b){
    b.onclick=async function(){
      var did=b.getAttribute("data-id");
      var ds=disputes();
      var d=ds.find(function(x){return x.id===did});
      if(!d)return;
      // FIXED (Batch D, item 2): push the resolve to Supabase + revert
      // on failure, or the next sync would reopen the dispute silently.
      // Use a pure UPDATE (sbResolveDispute), not sbSaveDispute's upsert:
      // the upsert's INSERT policy requires by_id = caller, so an admin
      // resolving someone else's dispute was always blocked.
      d.status="resolved";saveDisputes(ds);
      var ok=await sbResolveDispute(did);
      if(ok){showMsg("Dispute ဖြေရှင်းပြီးပါပြီ");}
      else{d.status="open";saveDisputes(ds);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Dispute ဖြေရှင်းမှု မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };
  });

  document.querySelectorAll(".bbr").forEach(function(b){
    b.onclick=withCooldown(async function(){
      var u=cur(),oid=b.getAttribute("data-id");
      var os=orders(),o=os.find(function(x){return x.id===oid});
      if(!o)return;
      var retFee=Math.round(o.deliveryFee*0.5);
      // FIXED (C2): push the return to Supabase, or the next sync reverts it to picked_up.
      var orderOk=await applyOrderStatus(oid,"returned");
      if(!orderOk){render();return;}
      o.status="returned";
      saveOrders(os);setCur(u);
      if(orderOk)showMsg("ဆိုင်သို့ ပစ္စည်းပြန်အမ်းပြီး Return Fee "+n(retFee)+" ကျပ် ရရှိပါသည်");
    });
  });

  // Wallet removed: biker self Top-up deleted — shop side is direct cash only.
  // Wallet removed: wallet-paid subscription deleted — subscription is
  // only via bank transfer + last4 request, approved by admin.
  document.querySelectorAll(".bt").forEach(function(b){
    b.onclick=async function(){
      var us=users();var s=us.find(function(x){return x.id===b.getAttribute("data-id")});
      if(!s)return;
      // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
      var oldTier=s.tier;
      s.tier="trusted";saveUsers(us);
      var ok=await sbUpdateUserFields(s.id,{tier:"trusted"});
      if(ok){showMsg(s.shopName+" ကို Trusted လုပ်ပြီးပါပြီ");}
      else{s.tier=oldTier;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Trusted ပြောင်းမအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };
  });
  document.querySelectorAll(".bvs").forEach(function(b){
    b.onclick=async function(){
      var us=users();var s=us.find(function(x){return x.id===b.getAttribute("data-id")});
      if(!s)return;
      // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
      s.isVerified=true;saveUsers(us);
      var ok=await sbUpdateUserFields(s.id,{is_verified:true});
      if(ok){showMsg(s.shopName+" KYC ကို Verify လုပ်ပြီးပါပြီ");}
      else{s.isVerified=false;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Verify မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };
  });
  document.querySelectorAll(".bv").forEach(function(b){
    b.onclick=async function(){
      var us=users();var bk=us.find(function(x){return x.id===b.getAttribute("data-id")});
      if(!bk)return;
      // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
      bk.isVerified=true;saveUsers(us);
      var ok=await sbUpdateUserFields(bk.id,{is_verified:true});
      if(ok){showMsg(bk.name+" KYC ကို Verify လုပ်ပြီးပါပြီ");}
      else{bk.isVerified=false;saveUsers(us);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Verify မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };
  });
  // Wallet removed: admin list Top-up deleted — shop side is direct cash only.
  document.querySelectorAll(".approveSub").forEach(function(b){
    b.onclick=async function(){
      var rid=b.getAttribute("data-id");
      var reqs=subReqs();
      var r=reqs.find(function(x){return x.id===rid});
      if(!r||r.status!=="pending")return;
      r.status="approved";
      saveSubReqs(reqs);
      var us=users();
      var bk=us.find(function(x){return x.id===r.bikerId});
      var oldExpiry=bk?bk.subExpiry:0;
      if(bk){
        // Trial accounts have subExpiry 0 but are active via created_at,
        // so extend from the effective end (trial or paid), never from 0.
        var base=isSubActive(bk)?Math.max(bk.subExpiry||0,trialUntil(bk)):Date.now();
        bk.subExpiry=base + r.days * DAY;
        saveUsers(us);
      }
      // FIXED (Batch D, item 2): push the approval AND the biker's new
      // subExpiry through the checked save helpers — both used to be
      // fire-and-forget, so a failed push silently reverted on sync.
      var reqOk=await sbResolveSubReq(r.id, "approved");
      var userOk=bk?await sbUpdateUserFields(bk.id,{sub_expiry:bk.subExpiry}):true;
      if(reqOk&&userOk){showMsg(r.bikerName+" ၏ Subscription "+r.days+" ရက် တိုးပြီးပါပြီ");}
      else{
        r.status="pending";saveSubReqs(reqs);
        if(bk){bk.subExpiry=oldExpiry;saveUsers(us);}
        showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး Subscription တိုးမှု မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);
      }
    };
  });
  document.querySelectorAll(".rejectSub").forEach(function(b){
    b.onclick=async function(){
      var rid=b.getAttribute("data-id");
      var reqs=subReqs();
      var r=reqs.find(function(x){return x.id===rid});
      if(!r)return;
      // FIXED (Batch D, item 2): push the rejection + revert on failure.
      r.status="rejected";saveSubReqs(reqs);
      var ok=await sbResolveSubReq(r.id, "rejected");
      if(ok){showMsg("ငြင်းပယ်ပြီးပါပြီ");}
      else{r.status="pending";saveSubReqs(reqs);showMsg("ပို့၍ မရသေးပါ — အင်တာနက် စစ်ပြီး ငြင်းပယ်မှု မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };
  });
}

export var __booted=false;
export function __boot(){
  if(__booted)return;__booted=true;
  seed();
  render();
  // Splash: keep the EmerD lockup visible ~1.8s so the words can be read, then fade.
  // (Before: hidden the instant the app rendered, so the words flashed by too fast.)
  setTimeout(function(){ if(typeof hideSplash==="function")hideSplash(); }, 1800);
  initRealtime();
  initRetryWatch();
  initPush(); // Push Step 2: banner / re-subscribe when logged in.
  Promise.all([syncUsersFromSupabase(), syncOrdersFromSupabase(), syncNotifsFromSupabase(), syncDisputesFromSupabase(), syncSubReqsFromSupabase(), syncBlacklistFromSupabase()]).then(function(){
    if((cur() || publicTrackId()) && !proofModal && !viewPhotoUrl && !detailUserId && !showForgotPass && !showChangePass && !recoveryMode) render();
  });
}
// MFA gate on boot: a restored AAL1 session with a verified factor
// still owes the 6-digit code before the app opens.
restoreAuthSession().then(async function(){
  try{ if(await mfaNeedsCode()){ setMfaGate(true); if(__booted)render(); } }catch(e){}
  __boot();
});
setTimeout(__boot,5000);
