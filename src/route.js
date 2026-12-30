// EmerD biker route recording (2026-12-23, Htoo approved).
// During an active delivery only, with the biker's consent:
// record a position point every 10s into route_points
// (order_id + lat/lng + speed + accuracy + time; NO name/phone)
// to build EmerD's own Yangon map data. Declining never blocks
// delivery. If the route_points table does not exist yet
// (Part 40 SQL not run) or the phone is offline, points queue
// on-device (capped) and flush later — silently.
import { sb, getStore, setStore } from './db.js';

var CONSENT_KEY = "yd6_route_consent";   // "yes" once allowed
var QUEUE_KEY = "yd6_route_queue";
var QUEUE_CAP = 1000;

var watchId = null, tickTimer = null, wakeLock = null;
var latest = null;            // last geolocation fix
var recordingOrderId = null;  // order currently being recorded
var declinedOrderId = null;
var currentOrderId = null;   // "နောက်မှ" for this order — ask again next order
export var routeModalOpen = false;
export var routeRecording = false;
var renderCb = null;

function consentGiven(){ try{ return getStore(CONSENT_KEY) === "yes"; }catch(e){ return false; } }
function loadQueue(){ try{ var q = JSON.parse(getStore(QUEUE_KEY) || "[]"); return Array.isArray(q) ? q : []; }catch(e){ return []; } }
function saveQueue(q){ try{ setStore(QUEUE_KEY, JSON.stringify(q.slice(-QUEUE_CAP))); }catch(e){} }

var flushing = false;
export function flushRouteQueue(){
  if(flushing || !sb) return;
  var q = loadQueue();
  if(!q.length) return;
  if(typeof navigator !== "undefined" && navigator.onLine === false) return;
  flushing = true;
  var batch = q.slice(0, 100);
  try{
    sb.from("route_points").insert(batch).then(function(res){
      flushing = false;
      if(res && !res.error){
        saveQueue(loadQueue().slice(batch.length));
        if(loadQueue().length) flushRouteQueue();
      }
      // On error (table missing / RLS / offline): keep the queue
      // and retry on the next tick. Never surface to the biker.
    }, function(){ flushing = false; });
  }catch(e){ flushing = false; }
}

function enqueuePoint(){
  if(!recordingOrderId || !latest) return;
  if(Date.now() - latest.at > 30000) return; // stale fix — skip
  var q = loadQueue();
  q.push({
    order_id: recordingOrderId,
    lat: Math.round(latest.lat * 1e6) / 1e6,
    lng: Math.round(latest.lng * 1e6) / 1e6,
    speed: latest.speed == null ? null : Math.round(latest.speed * 3.6 * 10) / 10, // m/s -> km/h
    accuracy: latest.accuracy == null ? null : Math.round(latest.accuracy),
    recorded_at: new Date().toISOString()
  });
  saveQueue(q);
  flushRouteQueue();
}

function requestWakeLock(){
  try{
    if(navigator.wakeLock && !wakeLock){
      navigator.wakeLock.request("screen").then(function(wl){
        wakeLock = wl;
        wl.addEventListener("release", function(){ wakeLock = null; });
      }).catch(function(){});
    }
  }catch(e){}
}
function releaseWakeLock(){
  try{ if(wakeLock) wakeLock.release(); }catch(e){}
  wakeLock = null;
}
if(typeof document !== "undefined" && !window.__emerdRouteVis){
  window.__emerdRouteVis = true;
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "visible" && routeRecording) requestWakeLock();
  });
  window.addEventListener("online", function(){ flushRouteQueue(); });
}

function startRecording(orderId){
  if(recordingOrderId === orderId && watchId != null) return;
  stopRecording(true);
  if(!navigator.geolocation) return;
  recordingOrderId = orderId;
  try{
    watchId = navigator.geolocation.watchPosition(function(pos){
      latest = {
        lat: pos.coords.latitude, lng: pos.coords.longitude,
        speed: pos.coords.speed, accuracy: pos.coords.accuracy,
        at: Date.now()
      };
      if(!routeRecording){ routeRecording = true; if(renderCb) renderCb(); }
    }, function(){
      // Permission denied / no fix: stop quietly, delivery continues.
      stopRecording();
      if(renderCb) renderCb();
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
  }catch(e){ recordingOrderId = null; return; }
  tickTimer = setInterval(enqueuePoint, 10000);
  requestWakeLock();
  flushRouteQueue();
}

export function stopRecording(keepQueueFlush){
  if(watchId != null){ try{ navigator.geolocation.clearWatch(watchId); }catch(e){} watchId = null; }
  if(tickTimer){ clearInterval(tickTimer); tickTimer = null; }
  releaseWakeLock();
  recordingOrderId = null;
  latest = null;
  routeRecording = false;
  if(!keepQueueFlush) flushRouteQueue();
}

// Called from render() with the biker's active orders (or []).
// Shows the consent modal once per order until allowed; starts
// recording when consent is given; stops on completion/logout.
export function manageRouteRecording(activeOrders, renderFn){
  renderCb = renderFn || renderCb;
  var act = activeOrders || [];
  if(!act.length){
    var wasOpen = routeModalOpen;
    routeModalOpen = false;
    if(recordingOrderId || watchId != null) stopRecording();
    else flushRouteQueue();
    if(wasOpen && renderCb) renderCb();
    return;
  }
  var orderId = act[0].id;
  currentOrderId = orderId;
  if(consentGiven()){
    if(routeModalOpen){ routeModalOpen = false; if(renderCb) renderCb(); }
    startRecording(orderId);
  }else if(declinedOrderId !== orderId){
    if(!routeModalOpen){ routeModalOpen = true; if(renderCb) renderCb(); }
  }
}

export function rRouteModal(){
  if(!routeModalOpen) return "";
  return '<div class="modal-backdrop" id="routeBackdrop" style="z-index:3100"><div class="modal-card">' +
    '<h2 style="font-weight:700;margin-bottom:10px">📍 လမ်းကြောင်း မှတ်ရန်</h2>' +
    '<p style="font-size:14px;line-height:1.8;color:#374151">ပို့နေချိန် လမ်းကြောင်း မှတ်ပါမယ် — မြေပုံ တိကျဖို့ပါ၊ နာမည်/ဖုန်း မပါပါ။<br>' +
    'အော်ဒါပို့နေတဲ့အချိန်မှာပဲ ၁၀ စက္ကန့်တစ်ခါ မှတ်ပြီး အော်ဒါပြီးရင် အလိုအလျောက် ရပ်ပါမယ်။ ' +
    'ခွင့်မပြုလည်း အော်ဒါ ပို့လို့ ရပါတယ်။</p>' +
    '<div style="display:flex;gap:8px;margin-top:14px">' +
    '<button class="btn btn-green" id="routeAllow" style="flex:1">ခွင့်ပြုမယ်</button>' +
    '<button class="btn btn-gray" id="routeLater" style="flex:1">နောက်မှ</button></div>' +
    '</div></div>';
}

export function routeIndicatorHtml(){
  if(!routeRecording) return "";
  return '<div style="position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2500;pointer-events:none;' +
    'background:#111827;color:#fff;font-size:12px;font-weight:700;border-radius:999px;padding:6px 14px;' +
    'box-shadow:0 4px 14px rgba(0,0,0,.3)"><span style="color:#f87171">●</span> လမ်းကြောင်း မှတ်နေသည်</div>';
}

// Modal buttons via delegation (survives re-renders).
if(typeof document !== "undefined" && !window.__emerdRouteDelegation){
  window.__emerdRouteDelegation = true;
  document.addEventListener("click", function(e){
    var t = e.target && e.target.closest ? e.target.closest("#routeAllow,#routeLater") : null;
    if(!t) return;
    if(t.id === "routeAllow"){
      try{ setStore(CONSENT_KEY, "yes"); }catch(err){}
      routeModalOpen = false;
      // Geolocation permission prompt follows from startRecording
      // on the next render; render now to trigger it.
      if(renderCb) renderCb();
    }else{
      routeModalOpen = false;
      // Remember only for the current order; ask again next order.
      declinedOrderId = currentOrderId;
      if(renderCb) renderCb();
    }
  });
}
