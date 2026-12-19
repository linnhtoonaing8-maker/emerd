// EmerD Pixel Map (Phase 1, Admin-only) — isometric 2.5D pixel
// Yangon township zone map driven by REAL orders (Supabase realtime
// via db.js). Township-level only: customer name/phone/address are
// never read or shown here. Layout/drawing adapted from the approved
// mockup (EmerD_Pixel_Mockup_25_r156.html).

import { orders, users } from './db.js';
import { escapeHtml, n, sl } from './utils.js';

// Zone keys MUST match order township strings (config.js TS_DATA).
// Mockup labels တောင်ဥက္ကလာ/မြောက်ဥက္ကလာ are aliases of the
// TS_DATA names တောင်ဥက္ကလာပ/မြောက်ဥက္ကလာပ (see ALIAS below).
var ZONES = [
  {name:'ရွှေပြည်သာ',        g:'west',   col:0,   row:1},
  {name:'လှိုင်သာယာ',         g:'west',   col:0,   row:3.2},
  {name:'မင်္ဂလာဒုံ',          g:'north',  col:4.2, row:0},
  {name:'အင်းစိန်',           g:'north',  col:2,   row:1},
  {name:'မြောက်ဥက္ကလာပ',     g:'north',  col:6.3, row:1, label:'မြောက်ဥက္ကလာ'},
  {name:'မရမ်းကုန်း',         g:'north',  col:3.2, row:2},
  {name:'လှိုင်',              g:'center', col:2,   row:3.2},
  {name:'ကမာရွတ်',            g:'center', col:3.2, row:4.1, hub:true},
  {name:'ရန်ကင်း',            g:'center', col:6.3, row:4},
  {name:'တောင်ဥက္ကလာပ',       g:'center', col:7.4, row:3, label:'တောင်ဥက္ကလာ'},
  {name:'စမ်းချောင်း',         g:'center', col:3.1, row:5.3},
  {name:'ဗဟန်း',              g:'center', col:5.3, row:5.15},
  {name:'မြောက်ဒဂုံ',         g:'east',   col:8.5, row:1},
  {name:'အရှေ့ဒဂုံ',          g:'east',   col:9.6, row:2.1},
  {name:'တောင်ဒဂုံ',          g:'east',   col:8.6, row:3.2},
  {name:'ဒဂုံဆိပ်ကမ်း',       g:'east',   col:9.6, row:4.3},
  {name:'သင်္ဃန်းကျွန်း',      g:'east',   col:7.6, row:5.2},
  {name:'ဒေါပုံ',             g:'east',   col:8.8, row:6.3},
  {name:'သာကေတ',            g:'east',   col:9.6, row:7.55},
  {name:'ကြည့်မြင်တိုင်',      g:'south',  col:0.9, row:6.3},
  {name:'အလုံ',               g:'south',  col:2.0, row:6.65, labelPos:'above'},
  {name:'ဒဂုံ',               g:'south',  col:3.3, row:6.5},
  {name:'တာမွေ',              g:'south',  col:6.6, row:5.35},
  {name:'မင်္ဂလာတောင်ညွန့်',   g:'south',  col:6.6, row:6.7},
  {name:'ပုဇွန်တောင်',        g:'south',  col:8.0, row:6.85, labelPos:'above'},
  {name:'လမ်းမတော်',          g:'south',  col:2.6, row:7.85},
  {name:'လသာ',               g:'south',  col:3.9, row:7.95},
  {name:'ပန်းဘဲတန်း',         g:'south',  col:5.05,row:8.1,  labelPos:'above'},
  {name:'ကျောက်တံတား',       g:'south',  col:6.25,row:8.05},
  {name:'ဗိုလ်တထောင်',        g:'south',  col:7.55,row:8.2,  labelPos:'above'}
];
var ALIAS = {'တောင်ဥက္ကလာ':'တောင်ဥက္ကလာပ','မြောက်ဥက္ကလာ':'မြောက်ဥက္ကလာပ'};
var GROUP_COLORS = {west:'#f59e0b',north:'#3b82f6',center:'#22c55e',east:'#a855f7',south:'#ec4899'};
var HUB = ZONES.filter(function(z){return z.hub;})[0];

function zoneByName(name){
  var key = ALIAS[name] || name;
  return ZONES.filter(function(z){return z.name===key;})[0] || null;
}
function isToday(iso){
  if(!iso) return false;
  var d = new Date(iso), t = new Date();
  return d.getFullYear()===t.getFullYear() && d.getMonth()===t.getMonth() && d.getDate()===t.getDate();
}
function activeOrders(){
  return orders().filter(function(o){
    return ['pending','accepted','arrived_shop','picked_up'].indexOf(o.status)>=0;
  });
}
function todayOrders(){
  return orders().filter(function(o){ return isToday(o.createdAt); });
}
function userName(id, codeId, fallback){
  if(fallback) return fallback;
  var u = users().filter(function(x){return x.id===id;})[0];
  if(u) return u.shopName || u.name || u.codeId || codeId || '';
  return codeId || '';
}
function statusPill(o){
  var c = {pending:'#f59e0b',accepted:'#3b82f6',arrived_shop:'#3b82f6',picked_up:'#22c55e',
           delivered:'#16a34a',cancelled:'#9ca3af',returned:'#ef4444'}[o.status] || '#6b7280';
  return '<span style="background:'+c+';color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:10px;white-space:nowrap">'+escapeHtml(sl(o.status))+'</span>';
}

export function pixelMapHtml(){
  var today = todayOrders();
  var delivered = today.filter(function(o){return o.status==='delivered';});
  var feeSum = delivered.reduce(function(s,o){return s+(o.deliveryFee||0);},0);
  var h = '<div class="stat-grid" id="pixelStats">';
  h += statCard(today.length,'ဒီနေ့ အော်ဒါ','#2563eb');
  h += statCard(activeOrders().length,'ပို့နေဆဲ','#f59e0b');
  h += statCard(delivered.length,'ပို့ပြီး','#16a34a');
  h += statCard(n(feeSum)+' Ks','ပို့ခ စုစုပေါင်း','#9333ea');
  h += '</div>';
  h += '<div class="card" style="padding:0;overflow:hidden">';
  h += '<div style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-weight:700">📍 ရန်ကုန် · မြို့နယ် Zone Map</div>';
  h += '<canvas id="pixelCity" style="display:block;width:100%" role="img" aria-label="EmerD pixel မြို့နယ် live map"></canvas>';
  h += '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;padding:8px 6px;border-top:1px solid #e5e7eb;font-size:11px;font-weight:700">';
  h += '<span>🟡 စောင့်နေ</span><span>🔵 ဆိုင်ဆီသွားနေ</span><span>🟢 ပို့နေဆဲ</span><span>✅ ပို့ပြီး</span>';
  h += '</div></div>';
  h += '<div class="card"><h3 style="font-weight:700;margin-bottom:8px">🔴 အော်ဒါများ</h3><div id="pixelOrderList">'+orderListHtml()+'</div></div>';
  return h;
}
function statCard(num,lbl,color){
  return '<div class="stat"><p class="num" style="color:'+color+'">'+num+'</p><p class="lbl">'+lbl+'</p></div>';
}
function orderListHtml(){
  var list = activeOrders().concat(
    todayOrders().filter(function(o){return o.status==='delivered'||o.status==='cancelled'||o.status==='returned';})
  ).slice(0,15);
  if(!list.length) return '<p style="color:#6b7280;font-size:13px">ဒီနေ့ အော်ဒါ မရှိသေးပါ</p>';
  return list.map(function(o){
    var shop = userName(o.shopId,o.shopCodeId,o.shopName);
    var biker = o.bikerId ? userName(o.bikerId,o.bikerCodeId,o.bikerName) : '';
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #f3f4f6">'
      + '<div style="font-size:13px;min-width:0"><b>'+escapeHtml(shop||'ဆိုင်')+'</b> ('+escapeHtml(o.pickupTownship)+') → '+escapeHtml(o.dropoffTownship)
      + (biker?'<br><span style="color:#6b7280">🏍️ '+escapeHtml(biker)+'</span>':'')
      + '</div><div style="text-align:right"><div style="font-size:13px;font-weight:700">'+n(o.deliveryFee)+' Ks</div>'+statusPill(o)+'</div></div>';
  }).join('');
}

// ---- canvas animation ----
var rafId = null, canvasEl = null;

export function initPixelMap(){
  var c = document.getElementById('pixelCity');
  if(!c) return;
  canvasEl = c;
  if(rafId) cancelAnimationFrame(rafId);
  var frame = function(t){
    if(!canvasEl || !document.contains(canvasEl)){ stopPixelMap(); return; }
    draw(t||0);
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
}
export function stopPixelMap(){
  if(rafId) cancelAnimationFrame(rafId);
  rafId = null; canvasEl = null;
}
// Called from db.js realtime when admin is on the pixel tab:
// refresh stats + list in place (canvas reads orders() each frame).
export function refreshPixelMap(){
  var stats = document.getElementById('pixelStats');
  var list = document.getElementById('pixelOrderList');
  if(!stats && !list) return;
  var today = todayOrders();
  var delivered = today.filter(function(o){return o.status==='delivered';});
  var feeSum = delivered.reduce(function(s,o){return s+(o.deliveryFee||0);},0);
  if(stats) stats.innerHTML =
    statCard(today.length,'ဒီနေ့ အော်ဒါ','#2563eb') +
    statCard(activeOrders().length,'ပို့နေဆဲ','#f59e0b') +
    statCard(delivered.length,'ပို့ပြီး','#16a34a') +
    statCard(n(feeSum)+' Ks','ပို့ခ စုစုပေါင်း','#9333ea');
  if(list) list.innerHTML = orderListHtml();
}

function hashCode(s){ var h=0; for(var i=0;i<String(s).length;i++) h=(h*31+String(s).charCodeAt(i))>>>0; return h; }

function draw(t){
  var c = canvasEl, ctx = c.getContext('2d');
  var W = c.clientWidth || 360, H = Math.round(W*1.18);
  var dpr = Math.min(window.devicePixelRatio||1, 2);
  if(c.width !== W*dpr || c.height !== H*dpr){ c.width=W*dpr; c.height=H*dpr; c.style.height=H+'px'; }
  ctx.setTransform(dpr,0,0,dpr,0,0);

  // geometry: grid col 0..10.4, row 0..9
  var padX = W*0.055, padTop = H*0.045;
  var cw = (W-padX*2)/10.4, rh = (H-padTop-H*0.04)/9.2;
  function X(col){ return padX + col*cw; }
  function Y(row){ return padTop + row*rh; }

  // sky/land
  var grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#bbf7d0'); grad.addColorStop(1,'#86efac');
  ctx.fillStyle = grad; ctx.fillRect(0,0,W,H);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  for(var gx=0;gx<11;gx++) for(var gy=0;gy<10;gy++)
    if((gx+gy)%2===0) ctx.fillRect(X(gx)-cw/2, Y(gy)-rh/2, cw, rh);

  // river west + south
  ctx.strokeStyle = '#38bdf8'; ctx.lineCap='round';
  ctx.lineWidth = cw*0.55;
  ctx.beginPath();
  ctx.moveTo(X(-0.55), Y(-0.4));
  ctx.bezierCurveTo(X(-0.35),Y(2.5), X(-0.6),Y(5.5), X(0.1),Y(8.6));
  ctx.bezierCurveTo(X(2.5),Y(9.35), X(6.5),Y(9.35), X(9.2),Y(8.9));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.setLineDash([8,8]);
  ctx.beginPath();
  ctx.moveTo(X(-0.55), Y(-0.4));
  ctx.bezierCurveTo(X(-0.35),Y(2.5), X(-0.6),Y(5.5), X(0.1),Y(8.6));
  ctx.bezierCurveTo(X(2.5),Y(9.35), X(6.5),Y(9.35), X(9.2),Y(8.9));
  ctx.stroke(); ctx.setLineDash([]);

  // lakes
  drawLake(ctx,X(4.35),Y(4.55),cw*1.15,rh*0.62,'အင်းလျားကန်');
  drawLake(ctx,X(5.6),Y(6.15),cw*0.95,rh*0.55,'ကန်တော်ကြီး');
  // bridges
  drawBridge(ctx,X(-0.45),Y(3.2),X(0.55),Y(3.35));
  drawBridge(ctx,X(8.75),Y(7.7),X(9.6),Y(7.55));
  // airport
  ctx.save(); ctx.translate(X(4.9),Y(0.35)); ctx.rotate(-0.35);
  ctx.fillStyle='#475569'; ctx.fillRect(-cw*0.55,-4,cw*1.1,8);
  ctx.fillStyle='#fff'; for(var i=-2;i<=2;i++) ctx.fillRect(i*cw*0.22-3,-1,6,2);
  ctx.restore();
  ctx.font = Math.round(cw*0.5)+'px sans-serif'; ctx.textAlign='center';
  ctx.fillText('✈️', X(5.55), Y(0.15));

  var act = activeOrders();
  var glow = {}; // zone name -> color
  act.forEach(function(o){
    if(o.status==='pending') glow[o.pickupTownship] = '#f59e0b';
    else if(o.status==='picked_up') glow[o.dropoffTownship] = '#22c55e';
    else glow[o.pickupTownship] = '#3b82f6';
  });

  // paths under bikers
  act.forEach(function(o){
    var from = zoneByName(o.pickupTownship), to = zoneByName(o.dropoffTownship);
    if(!from || !to || from===to) return;
    ctx.strokeStyle = o.status==='picked_up' ? 'rgba(22,163,74,.75)' : 'rgba(37,99,235,.6)';
    ctx.lineWidth = 2; ctx.setLineDash([5,5]); ctx.lineDashOffset = -(t/60)%10;
    ctx.beginPath(); ctx.moveTo(X(from.col),Y(from.row));
    ctx.quadraticCurveTo((X(from.col)+X(to.col))/2, Math.min(Y(from.row),Y(to.row))-rh*0.5, X(to.col),Y(to.row));
    ctx.stroke(); ctx.setLineDash([]);
  });

  // zones
  ZONES.forEach(function(z,idx){
    drawZone(ctx,z,X(z.col),Y(z.row),cw,rh,t,idx,glow[z.name]);
  });

  // landmarks
  drawPagoda(ctx,X(4.35),Y(6.0),cw*0.85,'ရွှေတိဂုံ',true,t);
  drawPagoda(ctx,X(5.55),Y(7.55),cw*0.5,'ဆူးလေ',false,t);
  drawPagoda(ctx,X(7.9),Y(7.7),cw*0.5,'ဗိုလ်တထောင်',false,t);

  // pending parcels + bikers
  act.forEach(function(o){
    var from = zoneByName(o.pickupTownship), to = zoneByName(o.dropoffTownship);
    if(!from) return;
    var prog = ((t/7000) + (hashCode(o.id)%100)/100) % 1;
    if(o.status==='pending'){
      var bob = Math.sin(t/300 + hashCode(o.id))*3;
      ctx.font = Math.round(cw*0.62)+'px sans-serif'; ctx.textAlign='center';
      ctx.fillText('📦', X(from.col), Y(from.row)-rh*0.55+bob);
    } else if(to){
      var a, b;
      if(o.status==='picked_up'){ a=from; b=to; }
      else { a=HUB; b=from; } // accepted/arrived_shop: biker heading to shop
      if(a===b){ a=from; }
      var px = X(a.col)+(X(b.col)-X(a.col))*prog;
      var py = Y(a.row)+(Y(b.row)-Y(a.row))*prog - Math.sin(prog*Math.PI)*rh*0.25;
      ctx.font = Math.round(cw*0.66)+'px sans-serif'; ctx.textAlign='center';
      ctx.fillText('🏍️', px, py);
      var nm = userName(o.bikerId,o.bikerCodeId,o.bikerName);
      if(nm){
        ctx.font = '700 '+Math.max(9,Math.round(cw*0.3))+'px sans-serif';
        var tw = ctx.measureText(nm).width+8;
        ctx.fillStyle = o.status==='picked_up' ? '#16a34a' : '#2563eb';
        roundRect(ctx,px-tw/2,py-rh*0.62,tw,14,7); ctx.fill();
        ctx.fillStyle='#fff'; ctx.fillText(nm,px,py-rh*0.62+10.5);
      }
    }
  });

  // delivered / cancelled / returned popups (today, cycling fade)
  todayOrders().filter(function(o){
    return o.status==='delivered'||o.status==='cancelled'||o.status==='returned';
  }).slice(0,8).forEach(function(o){
    var to = zoneByName(o.dropoffTownship) || zoneByName(o.pickupTownship);
    if(!to) return;
    var cyc = ((t/5000) + (hashCode(o.id)%100)/100) % 1;
    var alpha = cyc<0.15 ? cyc/0.15 : (cyc>0.75 ? (1-cyc)/0.25 : 1);
    ctx.save(); ctx.globalAlpha = Math.max(0,alpha);
    var txt = o.status==='delivered' ? '✅ +'+n(o.deliveryFee)+' Ks'
            : (o.status==='returned' ? '↩ ပြန်လာ' : '✖ ပယ်ဖျက်');
    ctx.font = '800 '+Math.max(10,Math.round(cw*0.34))+'px sans-serif'; ctx.textAlign='center';
    var tw2 = ctx.measureText(txt).width+12;
    ctx.fillStyle = o.status==='delivered' ? '#16a34a' : (o.status==='returned' ? '#dc2626' : '#6b7280');
    roundRect(ctx,X(to.col)-tw2/2, Y(to.row)-rh*0.95-cyc*10, tw2, 17, 8); ctx.fill();
    ctx.fillStyle='#fff'; ctx.fillText(txt, X(to.col), Y(to.row)-rh*0.95-cyc*10+12.5);
    ctx.restore();
  });
}

function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
function drawLake(ctx,cx,cy,w,h,label){
  ctx.fillStyle='#7dd3fc';
  ctx.beginPath(); ctx.ellipse(cx,cy,w/2,h/2,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.ellipse(cx-w*0.15,cy-h*0.15,w/4,h/5,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#075985'; ctx.font='700 9px sans-serif'; ctx.textAlign='center';
  ctx.fillText(label,cx,cy+h/2+10);
}
function drawBridge(ctx,x1,y1,x2,y2){
  ctx.strokeStyle='#b45309'; ctx.lineWidth=5; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  ctx.strokeStyle='#fbbf24'; ctx.lineWidth=1.5; ctx.setLineDash([4,4]);
  ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); ctx.setLineDash([]);
}
function drawZone(ctx,z,cx,cy,cw,rh,t,idx,glowColor){
  var w = cw*0.92, h = rh*0.52;
  if(glowColor){
    var pulse = 0.55 + Math.sin(t/280+idx)*0.3;
    ctx.save(); ctx.globalAlpha = pulse;
    ctx.fillStyle = glowColor;
    ctx.beginPath(); ctx.ellipse(cx,cy,w*0.72,h*0.95,0,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
  // isometric diamond tile
  ctx.beginPath();
  ctx.moveTo(cx,cy-h/2); ctx.lineTo(cx+w/2,cy); ctx.lineTo(cx,cy+h/2); ctx.lineTo(cx-w/2,cy);
  ctx.closePath();
  ctx.fillStyle = GROUP_COLORS[z.g]+'33'; ctx.fill();
  ctx.strokeStyle = GROUP_COLORS[z.g]; ctx.lineWidth = 1.4; ctx.stroke();
  // mini buildings (deterministic per zone)
  var seed = hashCode(z.name);
  for(var i=0;i<3;i++){
    var bx = cx + ((seed>>(i*4))%17-8)/8*w*0.28;
    var bh = rh*(0.22+((seed>>(i*3))%10)/40);
    var bw = cw*0.16;
    ctx.fillStyle = ['#ffffff','#fef3c7','#dbeafe'][i%3];
    ctx.fillRect(bx-bw/2, cy-bh, bw, bh);
    ctx.fillStyle = GROUP_COLORS[z.g];
    ctx.beginPath();
    ctx.moveTo(bx-bw/2-1.5,cy-bh); ctx.lineTo(bx,cy-bh-rh*0.13); ctx.lineTo(bx+bw/2+1.5,cy-bh);
    ctx.closePath(); ctx.fill();
  }
  if(z.hub){
    ctx.font = Math.round(cw*0.42)+'px sans-serif'; ctx.textAlign='center';
    ctx.fillText('🏠', cx, cy-rh*0.32);
  }
  // label
  var label = z.label || z.name;
  var fs = Math.max(8.5, Math.min(11, cw*0.34));
  ctx.font = '700 '+fs+'px sans-serif';
  while(ctx.measureText(label).width > cw*1.25 && fs>7){ fs-=0.5; ctx.font='700 '+fs+'px sans-serif'; }
  var tw = ctx.measureText(label).width+7;
  var ly = z.labelPos==='above' ? cy-h/2-15 : cy+h/2+3;
  ctx.fillStyle = 'rgba(15,23,42,.82)';
  roundRect(ctx,cx-tw/2,ly,tw,13.5,6.5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign='center';
  ctx.fillText(label,cx,ly+10);
}
function drawPagoda(ctx,cx,baseY,size,label,glow,t){
  if(glow){
    var pulse = 0.35+Math.sin(t/400)*0.15;
    ctx.save(); ctx.globalAlpha=pulse; ctx.fillStyle='#fde68a';
    ctx.beginPath(); ctx.ellipse(cx,baseY-size*0.45,size*0.75,size*0.6,0,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
  var tiers = 5;
  for(var i=0;i<tiers;i++){
    var w = size*(1-i*0.16), y = baseY - i*(size*0.17), th = size*0.17;
    ctx.fillStyle = i%2 ? '#f59e0b' : '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx-w/2,y); ctx.lineTo(cx-w*0.32,y-th); ctx.lineTo(cx+w*0.32,y-th); ctx.lineTo(cx+w/2,y);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle='#b45309'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(cx,baseY-tiers*size*0.17); ctx.lineTo(cx,baseY-tiers*size*0.17-size*0.22); ctx.stroke();
  ctx.fillStyle='#dc2626';
  ctx.beginPath(); ctx.arc(cx,baseY-tiers*size*0.17-size*0.24,2.6,0,Math.PI*2); ctx.fill();
  ctx.font='700 9px sans-serif'; ctx.textAlign='center';
  var tw = ctx.measureText(label).width+7;
  ctx.fillStyle='rgba(120,53,15,.88)';
  roundRect(ctx,cx-tw/2,baseY+2,tw,13,6.5); ctx.fill();
  ctx.fillStyle='#fef3c7'; ctx.fillText(label,cx,baseY+11.5);
}
