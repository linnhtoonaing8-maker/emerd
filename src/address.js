// EmerD address picker data (2026-12-22, Htoo approved incl. landmarks
// + YBS bus stops). Ward/street/POI/bus-stop lists are extracted from
// OpenStreetMap (ODbL, © OpenStreetMap contributors) and bundled as
// lazy-loaded JSON per township under public/addr/ — the app never
// calls Overpass live. Each file: {w:[[name,lat,lng,en],...] wards,
// s:[...] streets, p:[[name,lat,lng,cat,en],...] landmarks,
// b:[...] bus stops}. Free-text entry always stays available.
import { TS_DATA } from './config.js';

export var ADDR_ICONS = { street:"🛣️", market:"🛒", hospital:"🏥", school:"🎓", pagoda:"🛕", bank:"🏦", hotel:"🏨", bus:"🚌" };
export var ADDR_CAT_LABEL = { street:"လမ်း", market:"ဈေး", hospital:"ဆေးရုံ", school:"ကျောင်း", pagoda:"ဘုရား/ကျောင်း", bank:"ဘဏ်", hotel:"ဟိုတယ်", bus:"YBS မှတ်တိုင်" };

var cache = {};
export function loadTownshipData(name){
  var idx = TS_DATA.findIndex(function(t){ return t.name===name; });
  if(idx<0) return Promise.resolve(null);
  if(cache[idx]) return cache[idx];
  cache[idx] = fetch(import.meta.env.BASE_URL + "addr/ts"+idx+".json")
    .then(function(r){ return r.ok ? r.json() : null; })
    .catch(function(){ return null; });
  return cache[idx];
}
export function normQ(s){
  return String(s||"").toLowerCase().replace(/[\s\-_.,()\/]/g,"");
}
// Search streets + landmarks + bus stops of one township by Burmese
// name or English/romanized name. Returns up to `limit` hits ranked
// prefix-first. Pure function (unit-testable without DOM/network).
export function searchAddress(data, q, limit){
  if(!data) return [];
  var nq = normQ(q);
  if(nq.length<2) return [];
  var hits = [];
  function scan(list, catOf){
    (list||[]).forEach(function(it){
      var name=it[0], en=it[3]&&catOf==="p"?it[4]:(it[3]||"");
      var nn=normQ(name), ne=normQ(en);
      var score=-1;
      if(nn.indexOf(nq)===0||ne.indexOf(nq)===0) score=0;
      else if(nn.indexOf(nq)>=0||ne.indexOf(nq)>=0) score=1;
      if(score>=0) hits.push({name:name,en:en,lat:it[1],lng:it[2],cat:catOf==="p"?it[3]:catOf,score:score});
    });
  }
  scan(data.s,"street"); scan(data.p,"p"); scan(data.b,"bus");
  hits.sort(function(a,b){ return a.score-b.score || a.name.length-b.name.length; });
  // De-dupe same name+cat (a street can appear in segments).
  var seen={}, out=[];
  hits.forEach(function(h){
    var k=h.cat+"|"+h.name;
    if(seen[k])return; seen[k]=1; out.push(h);
  });
  return out.slice(0, limit||8);
}
