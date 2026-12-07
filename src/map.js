// EmerD Leaflet views — the order-form view, the shop live
// tracking view, the delivery-partner route view and the public
// tracking view. Step 5, extraction 9;
// Vite Step 3h: ES module. Nothing runs at load; everything
// runs when called.

import { calcRoadKm, nearestTownship } from './pricing.js';
import { sl } from './utils.js';
import { cur, orders } from './db.js';
import { form, formAutoGpsDone, formGpsNote, setFormAutoGpsDone, setFormGpsNote } from './shop.js';
import { liveAgeText, liveLoc, pinMode, setLiveLoc } from './biker.js';
import { updateFeePreview } from './main.js';

export var mapInst=null,puMarker=null,doMarker=null,routeLine=null;
export var trackOrderId=null;
export function setTrackOrderId(v){ trackOrderId = v; }
export var routeOrderId=null;
export function setRouteOrderId(v){ routeOrderId = v; }
export var trackMapInst=null,trackBikerMarker=null,trackMapFor=null,trackRouteLine=null;
export function setTrackMapInst(v){ trackMapInst = v; }
export function setTrackBikerMarker(v){ trackBikerMarker = v; }
export function setTrackMapFor(v){ trackMapFor = v; }
export var routeMapInst=null,routeBikerMarker=null,routeMapFor=null,routeLine2=null;
export function setRouteMapInst(v){ routeMapInst = v; }
export function setRouteBikerMarker(v){ routeBikerMarker = v; }
export function setRouteMapFor(v){ routeMapFor = v; }
export var publicTrackData=null, publicTrackFetching=false, publicTrackTimer=null;
export function setPublicTrackData(v){ publicTrackData = v; }
export function setPublicTrackFetching(v){ publicTrackFetching = v; }
export function setPublicTrackTimer(v){ publicTrackTimer = v; }
export var pubTrackMapInst=null, pubTrackMapFor=null, pubTrackMapBoxEl=null, pubTrackBikerMarker=null;
export function initPublicTrackMap(){
  var o=publicTrackData; if(!o||o.error||o.notfound)return;
  var box=document.getElementById("pubTrackMapBox"); if(!box||typeof window.L==="undefined")return;
  if(pubTrackMapInst&&pubTrackMapFor===o.id&&pubTrackMapBoxEl===box){ updatePubTrackMarker(o); return; }
  if(pubTrackMapInst){ try{pubTrackMapInst.remove();}catch(e){} pubTrackMapInst=null; pubTrackBikerMarker=null; }
  pubTrackMapFor=o.id; pubTrackMapBoxEl=box;
  var pts=[];
  if(o.pu_lat!=null)pts.push([Number(o.pu_lat),Number(o.pu_lng)]);
  if(o.do_lat!=null)pts.push([Number(o.do_lat),Number(o.do_lng)]);
  if(o.biker_lat!=null)pts.push([Number(o.biker_lat),Number(o.biker_lng)]);
  if(pts.length===0){ box.innerHTML='<p style="padding:20px;text-align:center;color:#6b7280">မြေပုံ မရသေးပါ</p>'; return; }
  pubTrackMapInst=window.L.map("pubTrackMapBox");
  if(pts.length>1)pubTrackMapInst.fitBounds(window.L.latLngBounds(pts),{padding:[30,30]});
  else pubTrackMapInst.setView(pts[0],13);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(pubTrackMapInst);
  var puIcon=window.L.divIcon({html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">ဆိုင်</div>',className:"",iconSize:[60,28],iconAnchor:[30,14]});
  var doIcon=window.L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">သင့် နေရာ</div>',className:"",iconSize:[66,28],iconAnchor:[33,14]});
  if(o.pu_lat!=null)window.L.marker([Number(o.pu_lat),Number(o.pu_lng)],{icon:puIcon}).addTo(pubTrackMapInst);
  if(o.do_lat!=null)window.L.marker([Number(o.do_lat),Number(o.do_lng)],{icon:doIcon}).addTo(pubTrackMapInst);
  updatePubTrackMarker(o);
  setTimeout(function(){ if(pubTrackMapInst)pubTrackMapInst.invalidateSize(); },200);
}
export function updatePubTrackMarker(o){
  if(!pubTrackMapInst||o.biker_lat==null)return;
  var bkIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">Biker</div>',className:"",iconSize:[70,28],iconAnchor:[35,14]});
  if(pubTrackBikerMarker)pubTrackBikerMarker.setLatLng([Number(o.biker_lat),Number(o.biker_lng)]);
  else pubTrackBikerMarker=window.L.marker([Number(o.biker_lat),Number(o.biker_lng)],{icon:bkIcon}).addTo(pubTrackMapInst);
}


// Rate card (📋 ပို့ခဇယား) — modal with 2 tabs. Same-day tables use the
// live fee()/weightFee(); bulk fees use the band rule over TS_DATA
// (30 townships; item #5 added the last 4 with verified coordinates).
export function initMap(){
  var box=document.getElementById("mapBox");
  if(!box)return;
  if(typeof window.L==="undefined"){
    box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map ပုံရိပ် မပေါ်နိုင်ပါ။<br>မြို့နယ် ရွေးချယ်ရုံဖြင့် အကွာအဝေးကို အလိုအလျောက် တွက်ချက်ပေးပါမည်။</div>';
    return;
  }
  if(mapInst){try{mapInst.remove();}catch(e){}mapInst=null;}
  mapInst=window.L.map("mapBox").setView([form.doLat,form.doLng],13);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,attribution:"© OpenStreetMap"
  }).addTo(mapInst);

  var puIcon=window.L.divIcon({
    html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪 ဆိုင်</div>',
    className:"",iconSize:[60,28],iconAnchor:[30,14]
  });
  var doIcon=window.L.divIcon({
    html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 ပို့ရန်</div>',
    className:"",iconSize:[66,28],iconAnchor:[33,14]
  });

  puMarker=window.L.marker([form.puLat,form.puLng],{icon:puIcon,draggable:true}).addTo(mapInst);
  doMarker=window.L.marker([form.doLat,form.doLng],{icon:doIcon,draggable:true}).addTo(mapInst);
  routeLine=window.L.polyline([[form.puLat,form.puLng],[form.doLat,form.doLng]],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(mapInst);

  function syncFromPins(movedWhich){
    var p1=puMarker.getLatLng(),p2=doMarker.getLatLng();
    form.puLat=p1.lat;form.puLng=p1.lng;
    form.doLat=p2.lat;form.doLng=p2.lng;
    routeLine.setLatLngs([[p1.lat,p1.lng],[p2.lat,p2.lng]]);

    if(movedWhich==="pickup"){
      var t1=nearestTownship(p1.lat,p1.lng);
      form.pickupTownship=t1.name;
      var sel1=document.getElementById("fpt");if(sel1)sel1.value=t1.name;
    }else{
      var t2=nearestTownship(p2.lat,p2.lng);
      form.dropoffTownship=t2.name;
      form.isDowntown=!!t2.dt;
      var sel2=document.getElementById("fdt");if(sel2)sel2.value=t2.name;
      var chk=document.getElementById("fdn");if(chk)chk.checked=form.isDowntown;
    }

    var km=calcRoadKm(p1.lat,p1.lng,p2.lat,p2.lng);
    form.distanceKm=km;
    var fk=document.getElementById("fk");if(fk)fk.value=km;
    updateFeePreview();

    fetch("https://router.project-osrm.org/route/v1/driving/"+p1.lng+","+p1.lat+";"+p2.lng+","+p2.lat+"?overview=full&geometries=geojson")
      .then(function(r){return r.json()})
      .then(function(d){
        if(d&&d.routes&&d.routes[0]){
          var roadKm=Math.max(0.5,Math.round((d.routes[0].distance/1000)*10)/10);
          form.distanceKm=roadKm;
          var fk2=document.getElementById("fk");if(fk2)fk2.value=roadKm;
          var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
          if(routeLine)routeLine.setLatLngs(coords);
          updateFeePreview();
        }
      }).catch(function(){});
  }

  puMarker.on("dragend",function(){syncFromPins("pickup")});
  doMarker.on("dragend",function(){syncFromPins("dropoff")});

  mapInst.on("click",function(e){
    if(pinMode==="pickup"){
      puMarker.setLatLng(e.latlng);
      syncFromPins("pickup");
    }else{
      doMarker.setLatLng(e.latlng);
      syncFromPins("dropoff");
    }
  });

  // Auto-GPS (shop): when the order form opens, read the shop's current
  // GPS once. If it is near the saved shop location, snap the pickup pin
  // to it (more accurate than the saved pin). If the owner is far from
  // the shop, keep the saved pin and show a note — the pickup must stay
  // at the shop, not wherever the owner happens to be.
  if(!formAutoGpsDone){
    setFormAutoGpsDone(true);
    try{
      var su=cur();
      if(navigator.geolocation&&su&&su.lat&&su.lng){
        navigator.geolocation.getCurrentPosition(function(pos){
          var lat=pos.coords.latitude,lng=pos.coords.longitude;
          if(calcRoadKm(lat,lng,su.lat,su.lng)<=1.5){
            form.puLat=lat;form.puLng=lng;
            if(puMarker)puMarker.setLatLng([lat,lng]);
            if(mapInst)mapInst.setView([lat,lng],14);
            syncFromPins("pickup");
          }else{
            setFormGpsNote("📍 သင် အခု ဆိုင်နဲ့ "+calcRoadKm(lat,lng,su.lat,su.lng)+" km ကွာနေတယ် — Pickup pin ကို ဆိုင်နေရာအတိုင်း ထားထားပါတယ်။");
            var gn=document.getElementById("gpsNote");
            if(gn)gn.textContent=formGpsNote;
          }
        },function(){},{timeout:6000,maximumAge:30000});
      }
    }catch(e){}
  }
  setTimeout(function(){if(mapInst)mapInst.invalidateSize()},200);
}

// Location: live tracking (shop watches the biker) + route view
// (biker sees the road to the next stop) + live push (biker sends
// their position while an order is active). The push only runs while
// the app is open and an order is active — a plain web page cannot
// track in the background, and nothing is sent when idle.
export function initTrackMap(){
  var o=orders().find(function(x){return x.id===trackOrderId});
  var box=document.getElementById("trackMapBox");
  if(!o||!box)return;
  if(trackMapInst&&trackMapFor===o.id)return;
  if(trackMapInst){try{trackMapInst.remove();}catch(e){}trackMapInst=null;}
  trackMapFor=o.id;
  if(typeof window.L==="undefined"){box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map မပေါ်နိုင်ပါ</div>';return;}
  var center=[16.81,96.16];
  if(o.bikerLat!=null)center=[o.bikerLat,o.bikerLng];
  else if(o.puLat!=null)center=[o.puLat,o.puLng];
  trackMapInst=window.L.map("trackMapBox");
  var tPts=[];
  if(o.puLat!=null)tPts.push([o.puLat,o.puLng]);
  if(o.doLat!=null)tPts.push([o.doLat,o.doLng]);
  if(o.bikerLat!=null)tPts.push([o.bikerLat,o.bikerLng]);
  if(tPts.length>1)trackMapInst.fitBounds(window.L.latLngBounds(tPts),{padding:[30,30]});
  else trackMapInst.setView(center,13);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(trackMapInst);
  var puIcon=window.L.divIcon({html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪 ဆိုင်</div>',className:"",iconSize:[60,28],iconAnchor:[30,14]});
  var doIcon=window.L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 ပို့ရန်</div>',className:"",iconSize:[66,28],iconAnchor:[33,14]});
  var bkIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏍️ Biker</div>',className:"",iconSize:[70,28],iconAnchor:[35,14]});
  if(o.puLat!=null)window.L.marker([o.puLat,o.puLng],{icon:puIcon}).addTo(trackMapInst);
  if(o.doLat!=null)window.L.marker([o.doLat,o.doLng],{icon:doIcon}).addTo(trackMapInst);
  if(o.puLat!=null&&o.doLat!=null){
    trackRouteLine=window.L.polyline([[o.puLat,o.puLng],[o.doLat,o.doLng]],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(trackMapInst);
    fetch("https://router.project-osrm.org/route/v1/driving/"+o.puLng+","+o.puLat+";"+o.doLng+","+o.doLat+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
      if(d&&d.routes&&d.routes[0]&&trackRouteLine){
        var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
        trackRouteLine.setLatLngs(coords);
      }
    }).catch(function(){});
  }
  if(o.bikerLat!=null)trackBikerMarker=window.L.marker([o.bikerLat,o.bikerLng],{icon:bkIcon}).addTo(trackMapInst);
  updateTrackMarker(o);
  setTimeout(function(){if(trackMapInst)trackMapInst.invalidateSize()},200);
}
export function updateTrackMarker(o){
  var age=document.getElementById("trackLiveAge");
  if(age)age.textContent=liveAgeText(o.bikerLocAt)||(o.bikerLat!=null?"":"Biker တည်နေရာ မရသေးပါ — Biker app ဖွင့်ထားပြီး ပို့ဆောင်နေချိန်မှ ပေါ်မည်");
  var lbl=document.getElementById("trackLiveLabel");
  if(lbl)lbl.textContent="Biker: "+(o.bikerName||"—")+" · "+sl(o.status);
  if(!trackMapInst||o.bikerLat==null)return;
  var bkIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏍️ Biker</div>',className:"",iconSize:[70,28],iconAnchor:[35,14]});
  if(trackBikerMarker)trackBikerMarker.setLatLng([o.bikerLat,o.bikerLng]);
  else trackBikerMarker=window.L.marker([o.bikerLat,o.bikerLng],{icon:bkIcon}).addTo(trackMapInst);
}
// Admin live map: every biker with an active order, plotted from the
// biker_lat/biker_lng the biker app pushes every ~15s. Same Leaflet/OSM
// stack as the shop track map.
export function initRouteMap(){
  var o=orders().find(function(x){return x.id===routeOrderId});
  var box=document.getElementById("routeMapBox");
  if(!o||!box)return;
  if(routeMapInst&&routeMapFor===o.id)return;
  if(routeMapInst){try{routeMapInst.remove();}catch(e){}routeMapInst=null;}
  routeMapFor=o.id;
  if(typeof window.L==="undefined"){box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map မပေါ်နိုင်ပါ</div>';return;}
  var myPos=(liveLoc&&Date.now()-liveLoc.at<600000)?{lat:liveLoc.lat,lng:liveLoc.lng}:null;
  var center=[16.81,96.16];
  if(myPos)center=[myPos.lat,myPos.lng];
  else if(o.puLat!=null)center=[o.puLat,o.puLng];
  routeMapInst=window.L.map("routeMapBox");
  var rPts=[];
  if(myPos)rPts.push([myPos.lat,myPos.lng]);
  if(o.puLat!=null)rPts.push([o.puLat,o.puLng]);
  if(o.doLat!=null)rPts.push([o.doLat,o.doLng]);
  if(rPts.length>1)routeMapInst.fitBounds(window.L.latLngBounds(rPts),{padding:[30,30]});
  else routeMapInst.setView(center,13);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(routeMapInst);
  var puIcon=window.L.divIcon({html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪 ဆိုင်</div>',className:"",iconSize:[60,28],iconAnchor:[30,14]});
  var doIcon=window.L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 ပို့ရန်</div>',className:"",iconSize:[66,28],iconAnchor:[33,14]});
  var meIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 သင်</div>',className:"",iconSize:[56,28],iconAnchor:[28,14]});
  if(o.puLat!=null)window.L.marker([o.puLat,o.puLng],{icon:puIcon}).addTo(routeMapInst);
  if(o.doLat!=null)window.L.marker([o.doLat,o.doLng],{icon:doIcon}).addTo(routeMapInst);
  var target=null;
  if(o.status==="picked_up"&&o.doLat!=null)target=[o.doLat,o.doLng];
  else if(o.puLat!=null)target=[o.puLat,o.puLng];
  if(myPos){
    routeBikerMarker=window.L.marker([myPos.lat,myPos.lng],{icon:meIcon}).addTo(routeMapInst);
    if(target){
      routeLine2=window.L.polyline([[myPos.lat,myPos.lng],target],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(routeMapInst);
      fetch("https://router.project-osrm.org/route/v1/driving/"+myPos.lng+","+myPos.lat+";"+target[1]+","+target[0]+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
        if(d&&d.routes&&d.routes[0]&&routeLine2){
          var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
          routeLine2.setLatLngs(coords);
        }
      }).catch(function(){});
    }
  }else if(o.puLat!=null&&o.doLat!=null){
    routeLine2=window.L.polyline([[o.puLat,o.puLng],[o.doLat,o.doLng]],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(routeMapInst);
    fetch("https://router.project-osrm.org/route/v1/driving/"+o.puLng+","+o.puLat+";"+o.doLng+","+o.doLat+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
      if(d&&d.routes&&d.routes[0]&&routeLine2){
        var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
        routeLine2.setLatLngs(coords);
      }
    }).catch(function(){});
    if(navigator.geolocation){
      navigator.geolocation.getCurrentPosition(function(pos){
        setLiveLoc({lat:pos.coords.latitude,lng:pos.coords.longitude,at:Date.now()});
        if(routeMapInst&&routeMapFor===o.id){
          if(routeBikerMarker)routeBikerMarker.setLatLng([liveLoc.lat,liveLoc.lng]);
          else routeBikerMarker=window.L.marker([liveLoc.lat,liveLoc.lng],{icon:meIcon}).addTo(routeMapInst);
          var rPts2=[[liveLoc.lat,liveLoc.lng]];
          if(o.puLat!=null)rPts2.push([o.puLat,o.puLng]);
          if(o.doLat!=null)rPts2.push([o.doLat,o.doLng]);
          if(rPts2.length>1)routeMapInst.fitBounds(window.L.latLngBounds(rPts2),{padding:[30,30]});
        }
      },function(){},{timeout:8000});
    }
  }
  setTimeout(function(){if(routeMapInst)routeMapInst.invalidateSize()},200);
}

// Delivery PIN: a 4-digit code generated when the shop posts an order.
// The shop tells it to the customer; the biker must enter it (as told
// by the customer) to complete delivery. The PIN itself lives in the
// order_pins table, which the biker can NEVER select — they only get a
// true/false answer from the verify_delivery_pin RPC. So the PIN is
// not sitting in the biker's local data. Orders created before PINs
// have no pin row and the RPC lets them through (legacy).