// EmerD utils — pure shared helpers (Vite Step 3b, extracted from main.js).
// No app state, no DOM reads, no network — only maths, strings and
// browser APIs (FileReader/canvas in compressImage). Imported by the
// files that use them; main.js uses them via the import below.

export function sl(s){return{pending:"စောင့်ဆိုင်းဆဲ",accepted:"လက်ခံပြီး",arrived_shop:"ဆိုင်ရောက်",picked_up:"ပစ္စည်းယူပြီး",delivered:"ပို့ပြီး",returned:"ပစ္စည်းပြန်အမ်းပြီး",cancelled:"ပယ်ဖျက်ပြီး"}[s]||"—"}
// FIXED (XSS): escape every user-controlled value before it is put into innerHTML.

export function escapeHtml(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}

export function n(x){return Number(x).toLocaleString()}
// G-24 (2026-12-18): photo URLs go into img src/data-src attributes.
// Only allow inline images and https URLs; anything else (a stored
// string like x" onerror="...) renders as nothing. Callers also
// escapeHtml() the result — validation + escaping, both.
export function safePhotoUrl(u){
  var s=String(u==null?"":u);
  return (/^data:image\//i.test(s)||/^https:\/\//i.test(s)) ? s : "";
}
// #10: effective item-price cap for a shop. cap_limit (set by the admin
// cap raise) overrides the tier default; null means tier default
// (new 30,000 / trusted 100,000). Safe default 30,000 for unknown tiers.
export function effectiveCap(u){
  if(u && u.capLimit!=null && Number(u.capLimit)>0) return Number(u.capLimit);
  if(u && u.tier==="trusted") return 100000;
  return 30000;
}

// Prepaid order types (2026-12-31, Htoo approved, TEST first):
// normal = biker prepays item, customer pays item+fee.
// prepaid_all = item+fee already paid to shop; biker prepay 0,
//   customer collect 0, shop pays biker the fee at pickup.
// prepaid_item = item paid, fee unpaid; biker prepay 0,
//   customer collect = delivery fee only.
// total_amount stays item+fee (order value); collect/prepay derive here.
export function payType(o){var t=o&&(o.payType||o.pay_type);return (t==="prepaid_all"||t==="prepaid_item")?t:"normal";}
export function prepayAmt(o){return payType(o)==="normal"?Number(o.itemPrice||o.item_price)||0:0;}
export function collectAmt(o){
  var t=payType(o),fee=Number(o.deliveryFee!=null?o.deliveryFee:o.delivery_fee)||0;
  if(t==="prepaid_all")return 0;
  if(t==="prepaid_item")return fee;
  return (Number(o.itemPrice!=null?o.itemPrice:o.item_price)||0)+fee;
}
export function payBadge(o){
  var t=payType(o);
  if(t==="prepaid_all")return '<span class="badge" style="background:#ccfbf1;color:#115e59">✅ ငွေရပြီးသား</span>';
  if(t==="prepaid_item")return '<span class="badge" style="background:#fef3c7;color:#92400e">ပစ္စည်းဖိုး ရပြီး · ပို့ခ ကောက်ရန်</span>';
  return "";
}
export function fmtDate(ts){if(!ts)return"-";var d=new Date(ts);return d.toLocaleDateString("en-GB")}
// Wallet removed: the available-balance helper is deleted — shop side is direct cash only.

export function compressImage(file,maxDim,quality,cb){
  var reader=new FileReader();
  reader.onload=function(ev){
    var img=new Image();
    img.onload=function(){
      var w=img.width,h=img.height;
      if(w>maxDim||h>maxDim){
        if(w>h){h=Math.round(h*(maxDim/w));w=maxDim;}
        else{w=Math.round(w*(maxDim/h));h=maxDim;}
      }
      var canvas=document.createElement("canvas");
      canvas.width=w;canvas.height=h;
      var ctx=canvas.getContext("2d");
      ctx.drawImage(img,0,0,w,h);
      cb(canvas.toDataURL("image/jpeg",quality));
    };
    img.src=ev.target.result;
  };
  reader.readAsDataURL(file);
}

// Image compression before upload (2026-12-19, Htoo): phone photos
// are 2-8 MB; storage free tier is 1 GB. Resize to max 1280px,
// JPEG q0.8 (~150-300 KB). Small files and any failure upload the
// original unchanged. EXIF orientation honoured via createImageBitmap.
export async function compressImageBlob(file){
  try{
    if(!file || file.size < 300*1024) return file;
    var bmp = null;
    if(window.createImageBitmap){
      try{ bmp = await createImageBitmap(file, {imageOrientation:"from-image"}); }
      catch(e){ try{ bmp = await createImageBitmap(file); }catch(e2){} }
    }
    if(!bmp){
      bmp = await new Promise(function(res, rej){
        var img = new Image();
        img.onload = function(){ res(img); };
        img.onerror = rej;
        img.src = URL.createObjectURL(file);
      });
    }
    var w = bmp.width, h = bmp.height, maxDim = 1280;
    if(w > maxDim || h > maxDim){
      var scale = maxDim / Math.max(w, h);
      w = Math.round(w*scale); h = Math.round(h*scale);
    }
    var canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    var blob = await new Promise(function(res){ canvas.toBlob(res, "image/jpeg", 0.8); });
    if(!blob || blob.size >= file.size) return file;
    return blob;
  }catch(e){ return file; }
}

export function renderPhotoStrip(o){
  if(!o.pickupPhoto&&!o.deliveryPhoto&&!o.pickupPhotoPath&&!o.deliveryPhotoPath){
    // Proof photos auto-deleted 14 days after delivery (2026-12-19).
    var doneAt = o.deliveredAt ? new Date(o.deliveredAt).getTime() : 0;
    if((o.status==="delivered"||o.status==="returned") && doneAt && (Date.now()-doneAt) > 14*24*3600*1000)
      return '<p style="font-size:11px;color:#9ca3af;margin-top:6px">သက်သေပုံ သက်တမ်းကုန်ပြီ (၁၄ ရက်)</p>';
    return "";
  }
  var h='<div class="proof-strip">';
  // FIXED (M8): a Storage path is rendered with data-path and resolved to
  // a signed URL by resolveProofPhotos() after render (KYC pattern). The
  // 1px transparent src avoids a broken-image icon if the signed URL
  // cannot be made yet (storage policy SQL not run). Old local base64
  // photos still render directly.
  var px="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  function proofImg(path, photo, label, alt){
    if(path) return '<div class="proof-item"><img class="proof-thumb vphoto proof-photo" data-path="'+escapeHtml(path)+'" src="'+px+'" alt="'+alt+'"><div>'+label+'</div></div>';
    var safe=safePhotoUrl(photo);
    if(safe) return '<div class="proof-item"><img class="proof-thumb vphoto" data-src="'+escapeHtml(safe)+'" src="'+escapeHtml(safe)+'" alt="'+alt+'"><div>'+label+'</div></div>';
    return "";
  }
  h+=proofImg(o.pickupPhotoPath,o.pickupPhoto,"📦 ပစ္စည်းယူပုံ","Pickup");
  h+=proofImg(o.deliveryPhotoPath,o.deliveryPhoto,"✅ ပို့ပြီးပုံ","Delivered");
  return h+'</div>';
}

export function matchSearch(obj,q){
  if(!q)return true;
  var s=q.toLowerCase();
  var hay=[
    obj.codeId||"",
    obj.id||"",
    obj.shopName||"",
    obj.name||"",
    obj.phone||"",
    obj.email||"",
    obj.nrc||"",
    obj.address||"",
    obj.vehicle||""
  ].join(" ").toLowerCase();
  return hay.indexOf(s)!==-1;
}

// Profile avatar = KYC selfie (2026-12-19, Htoo): circular photo
// with an initial-letter fallback behind it. The img carries
// class kyc-photo + data-path so resolveKycPhotos() fills the
// signed URL after render; if that fails (no selfie, or storage
// policy not yet allowing counterpart reads) the letter shows.
export function avatarHtml(path, name, size){
  size=size||40;
  var letter=escapeHtml(String(name||"?").trim().charAt(0)||"?");
  var img=path?'<img class="kyc-photo" data-path="'+escapeHtml(path)+'" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%">':'';
  return '<span style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:'+size+'px;height:'+size+'px;min-width:'+size+'px;border-radius:50%;background:#0f766e;color:#fff;font-weight:700;font-size:'+Math.round(size*0.45)+'px;overflow:hidden;vertical-align:middle">'+letter+img+'</span>';
}
