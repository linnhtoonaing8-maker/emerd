// EmerD pricing — pure price / distance / township helpers (Step 5, extraction 2; Vite Step 3: ES module).
// Imports the township table from config.js.
// No state, no DOM, no network — only maths and lookups.

import { TS_DATA } from './config.js';

// Flexible bulk (2026-12-27): tier = leg count 5-15. Exactly 5 = 5-tier price;
// 6-15 = 10-tier price (500 less per stop, same-township unchanged).
export function bulkStopFee(o,d,tier){var f=bulkFee5(o,d);if(tier>=6&&o.name!==d.name)f-=500;return f;}
export function bulkTsByName(n){return TS_DATA.find(function(t){return t.name===n})||TS_DATA[0];}
export function calcRoadKm(lat1,lon1,lat2,lon2){
  var R=6371,dLat=(lat2-lat1)*Math.PI/180,dLon=(lon2-lon1)*Math.PI/180;
  var a=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)*Math.sin(dLon/2);
  var c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  var straight=R*c;
  return Math.max(0.5,Math.round(straight*1.25*10)/10);
}
export function nearestTownship(lat,lng){
  var best=TS_DATA[0],minD=999999;
  TS_DATA.forEach(function(t){
    var d=(t.lat-lat)*(t.lat-lat)+(t.lng-lng)*(t.lng-lng);
    if(d<minD){minD=d;best=t;}
  });
  return best;
}
export function fee(km,dt){var f=4000;if(km>2.5)f+=Math.ceil(km-2.5)*500;return f}
export const BULK_TS_EXTRA=[]; // Item #5 (2026-12-05): the 4 townships are now in TS_DATA with verified coordinates.
export function bulkOrigins(){ return TS_DATA.concat(BULK_TS_EXTRA); }
export function bulkFee5(o,d){
  if(o.name===d.name)return {"လသာ":4500,"အင်းစိန်":4500,"ရွှေပြည်သာ":4500}[o.name]||4000;
  if(d.dt)return 5000;
  var km=calcRoadKm(o.lat,o.lng,d.lat,d.lng);
  return km<=18?5000:(km<=22?5500:6000);
}
export function weightFee(kg){kg=Number(kg)||0;if(kg<=4)return 0;return Math.ceil(kg-4)*500;}