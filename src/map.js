// EmerD Leaflet views — the order-form view, the shop live
// tracking view, the delivery-partner route view and the public
// tracking view. Step 5, extraction 9;
// Vite Step 3h: ES module. Nothing runs at load; everything
// runs when called.

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { calcRoadKm, nearestTownship } from './pricing.js';
import { sl, escapeHtml } from './utils.js';
import { loadTownshipData, searchAddress, ADDR_ICONS, ADDR_CAT_LABEL } from './address.js';
import { TS_DATA } from './config.js';
import { cur, orders, counterpartCache } from './db.js';
import { form, formAutoGpsDone, formGpsNote, setFormAutoGpsDone, setFormGpsNote } from './shop.js';
import { liveAgeText, liveLoc, pinMode, setLiveLoc } from './biker.js';
import { updateFeePreview, updatePinWarnings } from './main.js';


// Map style (2026-12-22, Htoo approved): teal-tinted tiles, route =
// orange dashed line with white casing (teal route blended into the
// teal base), circle markers shop/customer/biker-by-vehicle + name.
export function vehicleEmoji(v){
  if(v==="စက်ဘီး")return "🚲";
  if(v==="ကား")return "🚗";
  return "🛵";
}
function circleIcon(emoji,label,bg){
  return L.divIcon({html:'<div style="text-align:center"><div style="width:44px;height:44px;border-radius:50%;background:'+bg+';border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:23px;margin:0 auto">'+emoji+'</div><div style="display:inline-block;margin-top:2px;background:#111827;color:#fff;font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;white-space:nowrap">'+label+'</div></div>',className:"",iconSize:[64,62],iconAnchor:[32,31]});
}
function shopIcon(){return circleIcon("🏪","ဆိုင်","#0f766e");}
function custIcon(){return circleIcon("📍","Customer","#2563eb");}
function bikerIcon(o){
  var v=(o&&o.bikerId&&counterpartCache[o.bikerId])?counterpartCache[o.bikerId].vehicle:"";
  return circleIcon(vehicleEmoji(v),(o&&o.bikerName)?o.bikerName:"Biker","#f97316");
}
function addTiles(map){
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,className:"emerd-tiles",attribution:"EmerD Map · © OpenStreetMap contributors"}).addTo(map);
}
// Attribution (2026-12-23, Htoo): no "Leaflet" prefix, own brand first,
// OSM credit kept (ODbL requires it).
function makeMap(id){
  var m=L.map(id,{attributionControl:false});
  L.control.attribution({prefix:false}).addTo(m);
  // Medium teal tint (level 2): a multiply overlay above the tiles
  // (z 250, below route/markers) at 0.22 opacity — the exact level
  // from the approved mockup; dark road-name labels stay legible.
  var tint=document.createElement("div");
  tint.className="emerd-tint-overlay";
  m.getContainer().appendChild(tint);
  return m;
}
export function validMyanmarCoords(lat,lng){
  lat=Number(lat);lng=Number(lng);
  return isFinite(lat)&&isFinite(lng)&&lat>5&&lat<30&&lng>92&&lng<102;
}
function addRoute(map,pts){
  L.polyline(pts,{color:"#ffffff",weight:9,opacity:.95}).addTo(map);
  return L.polyline(pts,{color:"#f97316",weight:5,dashArray:"10,8"}).addTo(map);
}
// Address picker: move a form pin to searched coords and run the same
// sync as a manual drag (distance/fee/route/warning).
export function moveFormPin(side,lat,lng){
  var m=side==="pickup"?puMarker:doMarker;
  if(!m)return;
  m.setLatLng([lat,lng]);
  if(mapInst)mapInst.panTo([lat,lng]);
  m.fire("dragend");
}


// Full-screen map picker (2026-12-23, Htoo chose Grab-style option 2):
// search box on top (street/landmark/YBS autocomplete, same bundled
// data), fixed centre pin — drag the map under it — bottom card with
// nearest township + confirm. Used for pickup and dropoff; confirm
// feeds moveFormPin so distance/fee/route/warnings sync as a drag.
var pickerMap=null,pickerSide=null,pickerName="";
// POI + YBS markers (2026-12-23, Htoo approved legend mockup):
// circular emoji markers, white border, category colour —
// 🚌 bus blue, 🛒 market orange, 🏥 hospital red, 🎓 school purple,
// 🛕 pagoda brown, 🏦 bank, 🏨 hotel. Bundled OSM landmark data;
// bus from zoom 15, POI from zoom 16, viewport-only, nearest-first,
// capped so dense downtown never floods the phone. Tap = name+type.
var POI_STYLE={
  market:{icon:"🛒",bg:"#f59e0b"},
  hospital:{icon:"🏥",bg:"#dc2626"},
  school:{icon:"🎓",bg:"#7c3aed"},
  pagoda:{icon:"🛕",bg:"#b45309"},
  bank:{icon:"🏦",bg:"#0369a1"},
  hotel:{icon:"🏨",bg:"#db2777"}
};
function poiIcon(cat){
  var st=POI_STYLE[cat]||{icon:"📍",bg:"#6b7280"};
  return L.divIcon({html:'<div class="poi-marker" style="background:'+st.bg+'" aria-label="'+escapeHtml(ADDR_CAT_LABEL[cat]||cat)+'">'+st.icon+'</div>',className:"poi-icon",iconSize:[28,28],iconAnchor:[14,14]});
}
function busStopIcon(){
  return L.divIcon({html:'<div class="bus-stop-marker" aria-label="YBS မှတ်တိုင်">🚌</div>',className:"bus-stop-icon",iconSize:[26,26],iconAnchor:[13,13]});
}
function attachPoiBusLayer(map){
  var layer=L.layerGroup().addTo(map), seq=0;
  function refresh(){
    var my=++seq, zoom=map.getZoom();
    if(zoom<15){layer.clearLayers();return;}
    var c=map.getCenter();
    var nearest=TS_DATA.slice().sort(function(a,b){
      var da=(a.lat-c.lat)*(a.lat-c.lat)+(a.lng-c.lng)*(a.lng-c.lng);
      var db=(b.lat-c.lat)*(b.lat-c.lat)+(b.lng-c.lng)*(b.lng-c.lng);
      return da-db;
    }).slice(0,3);
    Promise.all(nearest.map(function(t){return loadTownshipData(t.name);})).then(function(datasets){
      if(my!==seq||map.getZoom()<15)return;
      var bounds=map.getBounds().pad(0.1), seen={}, stops=[], pois=[];
      datasets.forEach(function(d){
        ((d&&d.b)||[]).forEach(function(s){
          var lat=Number(s[1]),lng=Number(s[2]);
          if(!validMyanmarCoords(lat,lng)||!bounds.contains([lat,lng]))return;
          var key="b|"+String(s[0]||"")+"|"+lat.toFixed(5)+"|"+lng.toFixed(5);
          if(seen[key])return; seen[key]=1;
          stops.push({name:s[0]||"YBS မှတ်တိုင်",lat:lat,lng:lng,dist:(lat-c.lat)*(lat-c.lat)+(lng-c.lng)*(lng-c.lng)});
        });
        if(zoom>=16)((d&&d.p)||[]).forEach(function(s){
          var lat=Number(s[1]),lng=Number(s[2]),cat=s[3];
          if(!POI_STYLE[cat]||!validMyanmarCoords(lat,lng)||!bounds.contains([lat,lng]))return;
          var key="p|"+cat+"|"+String(s[0]||"")+"|"+lat.toFixed(5)+"|"+lng.toFixed(5);
          if(seen[key])return; seen[key]=1;
          pois.push({name:s[0]||"",cat:cat,lat:lat,lng:lng,dist:(lat-c.lat)*(lat-c.lat)+(lng-c.lng)*(lng-c.lng)});
        });
      });
      stops.sort(function(a,b){return a.dist-b.dist;});
      pois.sort(function(a,b){return a.dist-b.dist;});
      layer.clearLayers();
      pois.slice(0,60).forEach(function(s){
        L.marker([s.lat,s.lng],{icon:poiIcon(s.cat),title:s.name,keyboard:false})
          .bindPopup('<b>'+POI_STYLE[s.cat].icon+' '+escapeHtml(s.name)+'</b><br>'+escapeHtml(ADDR_CAT_LABEL[s.cat]||s.cat))
          .addTo(layer);
      });
      stops.slice(0,80).forEach(function(s){
        L.marker([s.lat,s.lng],{icon:busStopIcon(),title:s.name,keyboard:false})
          .bindPopup('<b>🚌 '+escapeHtml(s.name)+'</b><br>YBS မှတ်တိုင်')
          .addTo(layer);
      });
    });
  }
  map.on("moveend zoomend",refresh);
  refresh();
  return layer;
}
export function openMapPicker(side,at){
  closeMapPicker();
  pickerSide=side; pickerName=side==="pickup"?(form.puStreet||""):(form.doStreet||"");
  var tsName=side==="pickup"?form.pickupTownship:form.dropoffTownship;
  var lat=side==="pickup"?form.puLat:form.doLat, lng=side==="pickup"?form.puLng:form.doLng;
  // Tapping the in-form map opens centred on the tapped point, so the
  // tap still means "this place" — confirm then sets the pin there.
  if(at&&validMyanmarCoords(at.lat,at.lng)){lat=at.lat;lng=at.lng;}
  if(!validMyanmarCoords(lat,lng)){lat=16.81;lng=96.16;}
  var ov=document.createElement("div");
  ov.id="mapPicker"; ov.className="map-picker";
  ov.innerHTML=
    '<div id="pickerMapBox"></div>'
    +'<div class="picker-centre-pin">'+(side==="pickup"?"🏪":"📍")+'</div>'
    +'<div class="picker-top">'
    +'<button type="button" class="picker-back" id="pickerBack" aria-label="ပြန်ချုံ့ရန်">✕</button>'
    +'<div class="addr-wrap" style="flex:1"><input id="pickerSearch" type="text" autocomplete="off" placeholder="🔍 လမ်း / ဈေး / ဆေးရုံ / YBS မှတ်တိုင် ရှာရန်" value="'+escapeHtml(pickerName)+'"><div class="addr-sug" id="pickerSug"></div></div>'
    +'</div>'
    +'<button type="button" class="picker-gps" id="pickerGps">📍 ကျွန်ုပ်နေရာ</button>'
    +'<div class="picker-bottom">'
    +'<div class="picker-title" id="pickerTitle"></div>'
    +'<div class="picker-sub">Pin ကို နေရာမှန်ရောက်အောင် မြေပုံကို ဆွဲရွှေ့ပါ</div>'
    +'<button type="button" class="btn btn-green" id="pickerConfirm">✅ ဒီနေရာ အတည်ပြုမယ်</button>'
    +'</div>';
  document.body.appendChild(ov);
  // Zoom 16 on open: OSM street-name labels sit on the roads and stay
  // legible under the medium teal tint; search/GPS go to 17/16.
  pickerMap=makeMap("pickerMapBox").setView([lat,lng],16);
  addTiles(pickerMap);
  attachPoiBusLayer(pickerMap);
  // Other pin for context (shop when picking dropoff and vice versa).
  var other=side==="pickup"?[form.doLat,form.doLng]:[form.puLat,form.puLng];
  if(validMyanmarCoords(other[0],other[1]))
    L.marker(other,{icon:side==="pickup"?custIcon():shopIcon()}).addTo(pickerMap);
  function syncTitle(){
    var c=pickerMap.getCenter(), near=nearestTownship(c.lat,c.lng);
    var t=document.getElementById("pickerTitle");
    if(t)t.textContent=(pickerName?pickerName+" · ":"")+near.name+"မြို့နယ်";
  }
  pickerMap.on("move",syncTitle); syncTitle();
  setTimeout(function(){if(pickerMap)pickerMap.invalidateSize();},150);
  document.getElementById("pickerBack").onclick=closeMapPicker;
  document.getElementById("pickerConfirm").onclick=function(){
    var c=pickerMap.getCenter(), sd=pickerSide, nm=pickerName;
    closeMapPicker();
    if(nm){
      if(sd==="pickup")form.puStreet=nm; else form.doStreet=nm;
      var st=document.getElementById(sd==="pickup"?"fpus":"fdos");
      if(st)st.value=nm;
    }
    moveFormPin(sd,c.lat,c.lng);
  };
  document.getElementById("pickerGps").onclick=function(){
    if(!navigator.geolocation)return;
    navigator.geolocation.getCurrentPosition(function(pos){
      if(pickerMap&&validMyanmarCoords(pos.coords.latitude,pos.coords.longitude))
        pickerMap.setView([pos.coords.latitude,pos.coords.longitude],16);
    },function(){},{timeout:8000});
  };
  var inp=document.getElementById("pickerSearch"), sug=document.getElementById("pickerSug"), timer=null;
  inp.addEventListener("input",function(){
    pickerName=inp.value.trim();
    clearTimeout(timer);
    timer=setTimeout(function(){
      loadTownshipData(tsName).then(function(d){
        if(!document.getElementById("pickerSug"))return;
        var hits=searchAddress(d,inp.value,8);
        if(!hits.length){sug.style.display="none";sug.innerHTML="";return;}
        sug.innerHTML=hits.map(function(h,i){
          return '<div data-i="'+i+'">'+ADDR_ICONS[h.cat]+' '+escapeHtml(h.name)+(h.en&&h.en!==h.name?' <span class="cat">'+escapeHtml(h.en)+'</span>':'')+' <span class="cat">· '+ADDR_CAT_LABEL[h.cat]+'</span></div>';
        }).join("");
        sug.style.display="block";
        Array.prototype.forEach.call(sug.children,function(div){
          div.onclick=function(){
            var h=hits[Number(div.dataset.i)];
            inp.value=h.name; pickerName=h.name; sug.style.display="none";
            if(pickerMap)pickerMap.setView([h.lat,h.lng],17);
          };
        });
      });
    },180);
  });
}
export function closeMapPicker(){
  if(pickerMap){try{pickerMap.remove();}catch(e){}pickerMap=null;}
  var ov=document.getElementById("mapPicker");
  if(ov)ov.remove();
  pickerSide=null;
}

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
  var box=document.getElementById("pubTrackMapBox"); if(!box)return;
  if(pubTrackMapInst&&pubTrackMapFor===o.id&&pubTrackMapBoxEl===box){ updatePubTrackMarker(o); return; }
  if(pubTrackMapInst){ try{pubTrackMapInst.remove();}catch(e){} pubTrackMapInst=null; pubTrackBikerMarker=null; }
  pubTrackMapFor=o.id; pubTrackMapBoxEl=box;
  var pts=[];
  if(o.pu_lat!=null)pts.push([Number(o.pu_lat),Number(o.pu_lng)]);
  if(o.do_lat!=null)pts.push([Number(o.do_lat),Number(o.do_lng)]);
  if(o.biker_lat!=null)pts.push([Number(o.biker_lat),Number(o.biker_lng)]);
  if(pts.length===0){ box.innerHTML='<p style="padding:20px;text-align:center;color:#6b7280">မြေပုံ မရသေးပါ</p>'; return; }
  pubTrackMapInst=makeMap("pubTrackMapBox");
  if(pts.length>1)pubTrackMapInst.fitBounds(L.latLngBounds(pts),{padding:[30,30]});
  else pubTrackMapInst.setView(pts[0],13);
  addTiles(pubTrackMapInst);
  var puIcon=shopIcon();
  var doIcon=custIcon();
  if(o.pu_lat!=null)L.marker([Number(o.pu_lat),Number(o.pu_lng)],{icon:puIcon}).addTo(pubTrackMapInst);
  if(o.do_lat!=null)L.marker([Number(o.do_lat),Number(o.do_lng)],{icon:doIcon}).addTo(pubTrackMapInst);
  updatePubTrackMarker(o);
  setTimeout(function(){ if(pubTrackMapInst)pubTrackMapInst.invalidateSize(); },200);
}
export function updatePubTrackMarker(o){
  if(!pubTrackMapInst||o.biker_lat==null)return;
  var bkIcon=bikerIcon(o);
  if(pubTrackBikerMarker)pubTrackBikerMarker.setLatLng([Number(o.biker_lat),Number(o.biker_lng)]);
  else pubTrackBikerMarker=L.marker([Number(o.biker_lat),Number(o.biker_lng)],{icon:bkIcon}).addTo(pubTrackMapInst);
}


// Rate card (📋 ပို့ခဇယား) — modal with 2 tabs. Same-day tables use the
// live fee()/weightFee(); bulk fees use the band rule over TS_DATA
// (30 townships; item #5 added the last 4 with verified coordinates).
export function initMap(){
  var box=document.getElementById("mapBox");
  if(!box)return;
  if(mapInst){try{mapInst.remove();}catch(e){}mapInst=null;}
  mapInst=makeMap("mapBox").setView([form.doLat,form.doLng],13);
  addTiles(mapInst);
  attachPoiBusLayer(mapInst);

  var puIcon=shopIcon();
  var doIcon=custIcon();

  puMarker=L.marker([form.puLat,form.puLng],{icon:puIcon,draggable:true}).addTo(mapInst);
  doMarker=L.marker([form.doLat,form.doLng],{icon:doIcon,draggable:true}).addTo(mapInst);
  routeLine=addRoute(mapInst,[[form.puLat,form.puLng],[form.doLat,form.doLng]]);

  function syncFromPins(movedWhich){
    var p1=puMarker.getLatLng(),p2=doMarker.getLatLng();
    form.puLat=p1.lat;form.puLng=p1.lng;
    form.doLat=p2.lat;form.doLng=p2.lng;
    routeLine.setLatLngs([[p1.lat,p1.lng],[p2.lat,p2.lng]]);

    // Address picker (2026-12-22): dragging/searching a pin no longer
    // silently switches the selected township — mismatch shows a
    // non-blocking warning instead (shop may know better than centres).
    if(updatePinWarnings)updatePinWarnings();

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

  // Tap the in-form map -> full-screen picker (2026-12-31, Htoo:
  // small map is hard to see; tap to open full, confirm/back shrinks).
  // Opens for the active pin mode (default dropoff), centred on the
  // tapped point. A drag-pan must not open it: ignore clicks that
  // travelled >12px from pointerdown. Zoom +/- and attribution are
  // Leaflet controls with click propagation disabled, so they never
  // reach this handler.
  var downX=null,downY=null;
  box.addEventListener("pointerdown",function(ev){downX=ev.clientX;downY=ev.clientY;});
  mapInst.on("click",function(e){
    var oe=e.originalEvent;
    if(oe&&downX!=null&&Math.hypot(oe.clientX-downX,oe.clientY-downY)>12)return;
    openMapPicker(pinMode==="pickup"?"pickup":"dropoff",e.latlng);
  });
  puMarker.on("click",function(){openMapPicker("pickup");});
  doMarker.on("click",function(){openMapPicker("dropoff");});

  // Auto-GPS (shop): when the order form opens, read the shop's current
  // GPS once. If it is near the saved shop location, snap the pickup pin
  // to it (more accurate than the saved pin). If the owner is far from
  // the shop, keep the saved pin and show a note — the pickup must stay
  // at the shop, not wherever the owner happens to be.
  if(!formAutoGpsDone){
    setFormAutoGpsDone(true);
    try{
      var su=cur();
      if(navigator.geolocation&&su&&validMyanmarCoords(su.lat,su.lng)){
        navigator.geolocation.getCurrentPosition(function(pos){
          var lat=pos.coords.latitude,lng=pos.coords.longitude;
          // Guard (2026-12-23): bad GPS / stale shop coords produced a
          // nonsense "660 km away" note. Only trust sane Myanmar coords,
          // decent accuracy, and a plausible distance; otherwise stay silent.
          if(!validMyanmarCoords(lat,lng)||(pos.coords.accuracy&&pos.coords.accuracy>5000))return;
          var distKm=calcRoadKm(lat,lng,su.lat,su.lng);
          if(distKm<=1.5){
            form.puLat=lat;form.puLng=lng;
            if(puMarker)puMarker.setLatLng([lat,lng]);
            if(mapInst)mapInst.setView([lat,lng],14);
            syncFromPins("pickup");
          }else if(distKm<=100){
            setFormGpsNote("📍 သင် အခု ဆိုင်နဲ့ "+distKm+" km ကွာနေတယ် — Pickup pin ကို ဆိုင်နေရာအတိုင်း ထားထားပါတယ်။");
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
  var center=[16.81,96.16];
  if(o.bikerLat!=null)center=[o.bikerLat,o.bikerLng];
  else if(o.puLat!=null)center=[o.puLat,o.puLng];
  trackMapInst=makeMap("trackMapBox");
  var tPts=[];
  if(o.puLat!=null)tPts.push([o.puLat,o.puLng]);
  if(o.doLat!=null)tPts.push([o.doLat,o.doLng]);
  if(o.bikerLat!=null)tPts.push([o.bikerLat,o.bikerLng]);
  if(tPts.length>1)trackMapInst.fitBounds(L.latLngBounds(tPts),{padding:[30,30]});
  else trackMapInst.setView(center,13);
  addTiles(trackMapInst);
  var puIcon=shopIcon();
  var doIcon=custIcon();
  var bkIcon=bikerIcon(o);
  if(o.puLat!=null)L.marker([o.puLat,o.puLng],{icon:puIcon}).addTo(trackMapInst);
  if(o.doLat!=null)L.marker([o.doLat,o.doLng],{icon:doIcon}).addTo(trackMapInst);
  if(o.puLat!=null&&o.doLat!=null){
    trackRouteLine=addRoute(trackMapInst,[[o.puLat,o.puLng],[o.doLat,o.doLng]]);
    fetch("https://router.project-osrm.org/route/v1/driving/"+o.puLng+","+o.puLat+";"+o.doLng+","+o.doLat+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
      if(d&&d.routes&&d.routes[0]&&trackRouteLine){
        var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
        trackRouteLine.setLatLngs(coords);
      }
    }).catch(function(){});
  }
  if(o.bikerLat!=null)trackBikerMarker=L.marker([o.bikerLat,o.bikerLng],{icon:bkIcon}).addTo(trackMapInst);
  updateTrackMarker(o);
  setTimeout(function(){if(trackMapInst)trackMapInst.invalidateSize()},200);
}
export function updateTrackMarker(o){
  var age=document.getElementById("trackLiveAge");
  if(age)age.textContent=liveAgeText(o.bikerLocAt)||(o.bikerLat!=null?"":"Biker တည်နေရာ မရသေးပါ — Biker app ဖွင့်ထားပြီး ပို့ဆောင်နေချိန်မှ ပေါ်မည်");
  var lbl=document.getElementById("trackLiveLabel");
  if(lbl)lbl.textContent="Biker: "+(o.bikerName||"—")+" · "+sl(o.status);
  if(!trackMapInst||o.bikerLat==null)return;
  var bkIcon=bikerIcon(o);
  if(trackBikerMarker)trackBikerMarker.setLatLng([o.bikerLat,o.bikerLng]);
  else trackBikerMarker=L.marker([o.bikerLat,o.bikerLng],{icon:bkIcon}).addTo(trackMapInst);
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
  var myPos=(liveLoc&&Date.now()-liveLoc.at<600000)?{lat:liveLoc.lat,lng:liveLoc.lng}:null;
  var center=[16.81,96.16];
  if(myPos)center=[myPos.lat,myPos.lng];
  else if(o.puLat!=null)center=[o.puLat,o.puLng];
  routeMapInst=makeMap("routeMapBox");
  var rPts=[];
  if(myPos)rPts.push([myPos.lat,myPos.lng]);
  if(o.puLat!=null)rPts.push([o.puLat,o.puLng]);
  if(o.doLat!=null)rPts.push([o.doLat,o.doLng]);
  if(rPts.length>1)routeMapInst.fitBounds(L.latLngBounds(rPts),{padding:[30,30]});
  else routeMapInst.setView(center,13);
  addTiles(routeMapInst);
  attachPoiBusLayer(routeMapInst);
  var puIcon=shopIcon();
  var doIcon=custIcon();
  var meIcon=circleIcon(vehicleEmoji((cur()||{}).vehicle),"သင်","#f97316");
  if(o.puLat!=null)L.marker([o.puLat,o.puLng],{icon:puIcon}).addTo(routeMapInst);
  if(o.doLat!=null)L.marker([o.doLat,o.doLng],{icon:doIcon}).addTo(routeMapInst);
  var target=null;
  if(o.status==="picked_up"&&o.doLat!=null)target=[o.doLat,o.doLng];
  else if(o.puLat!=null)target=[o.puLat,o.puLng];
  if(myPos){
    routeBikerMarker=L.marker([myPos.lat,myPos.lng],{icon:meIcon}).addTo(routeMapInst);
    if(target){
      routeLine2=addRoute(routeMapInst,[[myPos.lat,myPos.lng],target]);
      fetch("https://router.project-osrm.org/route/v1/driving/"+myPos.lng+","+myPos.lat+";"+target[1]+","+target[0]+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
        if(d&&d.routes&&d.routes[0]&&routeLine2){
          var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
          routeLine2.setLatLngs(coords);
        }
      }).catch(function(){});
    }
  }else if(o.puLat!=null&&o.doLat!=null){
    routeLine2=addRoute(routeMapInst,[[o.puLat,o.puLng],[o.doLat,o.doLng]]);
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
          else routeBikerMarker=L.marker([liveLoc.lat,liveLoc.lng],{icon:meIcon}).addTo(routeMapInst);
          var rPts2=[[liveLoc.lat,liveLoc.lng]];
          if(o.puLat!=null)rPts2.push([o.puLat,o.puLng]);
          if(o.doLat!=null)rPts2.push([o.doLat,o.doLng]);
          if(rPts2.length>1)routeMapInst.fitBounds(L.latLngBounds(rPts2),{padding:[30,30]});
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