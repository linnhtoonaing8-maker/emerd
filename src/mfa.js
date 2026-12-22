// EmerD MFA (Admin extra code, item 3) — Supabase TOTP.
// Enroll from Admin header; login/boot gate when the account has a
// verified factor (AAL1 session, AAL2 required). The TOTP secret is
// kept in memory only for the enroll screen — never logged, never
// stored. Supabase TOTP has no recovery codes: if the tablet is
// lost, the factor must be removed from the Supabase dashboard.
import { sb } from './db.js';
import { escapeHtml } from './utils.js';

export var mfaGate = false;        // code screen blocks the app
export var mfaGateErr = "";
export var mfaModal = false;       // Admin enroll/manage modal
var mfaFactors = null;             // null = not loaded yet
var mfaEnroll = null;              // {factorId, qr, secret} while enrolling
var mfaErr = "";
var mfaBusy = false;

export function setMfaGate(v){ mfaGate = !!v; if(!v) mfaGateErr = ""; }
export function clearMfaState(){ mfaGate=false; mfaGateErr=""; mfaModal=false; mfaFactors=null; mfaEnroll=null; mfaErr=""; mfaBusy=false; }

// True when signed in at AAL1 but the account has a verified factor
// (next level AAL2) — the 6-digit code is still owed.
export async function mfaNeedsCode(){
  if(!sb) return false;
  try{
    var r = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if(r.error || !r.data) return false;
    return r.data.currentLevel === "aal1" && r.data.nextLevel === "aal2";
  }catch(e){ return false; }
}

async function verifiedTotpFactor(){
  var r = await sb.auth.mfa.listFactors();
  if(r.error) throw r.error;
  var totp = (r.data && r.data.totp) || [];
  return totp.find(function(f){ return f.status === "verified"; }) || null;
}

// Challenge + verify a 6-digit code against the verified factor
// (login gate). Returns {ok:true} or {ok:false,error}.
export async function mfaVerifyGateCode(code){
  try{
    var f = await verifiedTotpFactor();
    if(!f) return { ok:false, error:"Code ချိတ်ထားတာ မတွေ့ပါ" };
    var ch = await sb.auth.mfa.challenge({ factorId: f.id });
    if(ch.error) return { ok:false, error: ch.error.message };
    var v = await sb.auth.mfa.verify({ factorId: f.id, challengeId: ch.data.id, code: code });
    if(v.error) return { ok:false, error: v.error.message };
    return { ok:true };
  }catch(e){ return { ok:false, error: (e && e.message) || String(e) }; }
}

export async function mfaLoadFactors(){
  mfaErr = "";
  try{
    var r = await sb.auth.mfa.listFactors();
    if(r.error) throw r.error;
    mfaFactors = (r.data && r.data.totp) || [];
  }catch(e){ mfaFactors = []; mfaErr = "စစ်ဆေး၍ မရပါ — အင်တာနက် စစ်ပြီး ပြန်ဖွင့်ပါ"; }
}

export async function mfaStartEnroll(){
  if(mfaBusy) return;
  mfaBusy = true; mfaErr = "";
  try{
    // Clean up abandoned unverified factors first, or Supabase
    // accumulates half-finished enrollments.
    var r = await sb.auth.mfa.listFactors();
    var totp = (r.data && r.data.totp) || [];
    for(var i=0;i<totp.length;i++){
      if(totp[i].status !== "verified"){
        try{ await sb.auth.mfa.unenroll({ factorId: totp[i].id }); }catch(e){}
      }
    }
    var en = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "EmerD Admin" });
    if(en.error) throw en.error;
    mfaEnroll = {
      factorId: en.data.id,
      qr: (en.data.totp && en.data.totp.qr_code) || "",
      secret: (en.data.totp && en.data.totp.secret) || ""
    };
  }catch(e){ mfaErr = "Code ချိတ်၍ မရပါ: " + ((e && e.message) || e); }
  mfaBusy = false;
}

export async function mfaConfirmEnroll(code){
  if(!mfaEnroll || mfaBusy) return false;
  mfaBusy = true; mfaErr = "";
  try{
    var ch = await sb.auth.mfa.challenge({ factorId: mfaEnroll.factorId });
    if(ch.error) throw ch.error;
    var v = await sb.auth.mfa.verify({ factorId: mfaEnroll.factorId, challengeId: ch.data.id, code: code });
    if(v.error) throw v.error;
    mfaEnroll = null; // secret leaves memory here
    await mfaLoadFactors();
    mfaBusy = false;
    return true;
  }catch(e){
    mfaErr = "Code မမှန်ပါ — Authenticator app ထဲက လက်ရှိ ၆ လုံး code ကို ပြန်ရိုက်ပါ";
    mfaBusy = false;
    return false;
  }
}

export async function mfaCancelEnroll(){
  if(mfaEnroll){
    try{ await sb.auth.mfa.unenroll({ factorId: mfaEnroll.factorId }); }catch(e){}
    mfaEnroll = null;
  }
  mfaErr = "";
}

export async function mfaUnenroll(factorId){
  mfaErr = "";
  try{
    var r = await sb.auth.mfa.unenroll({ factorId: factorId });
    if(r.error) throw r.error;
    await mfaLoadFactors();
    return true;
  }catch(e){ mfaErr = "ဖြုတ်၍ မရပါ: " + ((e && e.message) || e); return false; }
}

export function openMfaModal(){ mfaModal = true; mfaFactors = null; mfaErr = ""; }
export function closeMfaModal(){ mfaModal = false; mfaEnroll = null; mfaErr = ""; }

// ---- Screens -------------------------------------------------------

export function rMfaGate(){
  var h = '<div class="login-wrap glass-login"><div class="login-card" style="max-width:420px">';
  h += '<h1>EmerD</h1><p class="sub">Emergency Delivery · Yangon</p>';
  h += '<h2 style="text-align:center;font-size:18px;font-weight:700;margin-bottom:8px">🔐 Code ထည့်ရန်</h2>';
  h += '<p style="font-size:13px;line-height:1.7;text-align:center;margin-bottom:14px">Authenticator app ထဲက EmerD ရဲ့ <b>၆ လုံး code</b> ကို ရိုက်ထည့်ပါ။<br>Code က ၃၀ စက္ကန့်တိုင်း ပြောင်းပါတယ်။</p>';
  if(mfaGateErr) h += '<div class="msg msg-err">'+escapeHtml(mfaGateErr)+'</div>';
  h += '<div class="form-group"><label for="mfaCode">၆ လုံး Code</label>'+
    '<input id="mfaCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" style="text-align:center;font-size:22px;letter-spacing:6px"></div>';
  h += '<button class="btn btn-blue" id="mfaVerify" style="margin-top:8px">အတည်ပြုမည်</button>';
  h += '<button class="btn btn-gray" id="mfaCancel" style="margin-top:8px">မဝင်တော့ပါ (ထွက်မည်)</button>';
  h += '</div></div>';
  return h;
}

export function rMfaModal(){
  if(!mfaModal) return "";
  var h = '<div class="modal-backdrop" id="mfaBackdrop" style="z-index:2500"><div class="modal-card" style="max-width:440px">';
  h += '<h3 style="font-weight:700;font-size:16px;margin-bottom:8px">🔐 Code ချိတ်ရန် (Authenticator)</h3>';
  if(mfaErr) h += '<div class="msg msg-err">'+escapeHtml(mfaErr)+'</div>';

  if(mfaEnroll){
    h += '<p style="font-size:13px;line-height:1.7">၁။ Tablet က <b>Google Authenticator</b> app ဖွင့်ပါ<br>၂။ <b>+</b> နှိပ်ပြီး အောက်က QR ကို scan ဖတ်ပါ<br>၃။ App မှာ ပေါ်တဲ့ <b>၆ လုံး code</b> ကို ဒီမှာ ရိုက်ထည့်ပါ</p>';
    if(/^data:image\//.test(mfaEnroll.qr)){
      h += '<div style="text-align:center;margin:12px 0"><img src="'+escapeHtml(mfaEnroll.qr)+'" alt="QR" style="width:200px;height:200px;background:#fff;border-radius:12px;padding:8px"></div>';
    }
    if(mfaEnroll.secret){
      h += '<p style="font-size:12px;color:#6b7280;line-height:1.6">QR scan မရရင် Authenticator ထဲမှာ ဒီ code ကို လက်နဲ့ ရိုက်ထည့်ပါ:<br><code style="font-size:13px;word-break:break-all;color:#111827">'+escapeHtml(mfaEnroll.secret)+'</code></p>';
    }
    h += '<div class="form-group" style="margin-top:10px"><label for="mfaEnrollCode">၆ လုံး Code</label>'+
      '<input id="mfaEnrollCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" style="text-align:center;font-size:22px;letter-spacing:6px"></div>';
    h += '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-gray" id="mfaEnrollCancel" style="flex:1">မလုပ်တော့ပါ</button>'+
      '<button class="btn btn-green" id="mfaEnrollConfirm" style="flex:1.4">ချိတ်မည်</button></div>';
  } else if(mfaFactors === null){
    h += '<p style="font-size:13px;color:#6b7280;padding:12px 0">စစ်ဆေးနေပါတယ်…</p>';
  } else {
    var verified = mfaFactors.filter(function(f){ return f.status === "verified"; });
    if(verified.length){
      h += '<p style="font-size:13px;line-height:1.7">✅ <b>Code ချိတ်ထားပြီးပါပြီ။</b><br>Admin login ဝင်တိုင်း စကားဝှက် + Captcha ပြီးရင် ၆ လုံး code ထပ်တောင်းပါမယ်။</p>';
      verified.forEach(function(f){
        h += '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding:10px;border:1px solid #e5e7eb;border-radius:10px">'+
          '<span style="font-size:13px">📱 '+escapeHtml(f.friendly_name || "Authenticator")+'</span>'+
          '<button class="btn-sm btn-gray mfaUnenroll" data-id="'+escapeHtml(f.id)+'">ဖြုတ်မည်</button></div>';
      });
    } else {
      h += '<p style="font-size:13px;line-height:1.7">Admin အကောင့်ကို သော့ ၂ ထပ် ခတ်တာပါ။ ချိတ်ပြီးရင် login ဝင်တိုင်း Tablet က Authenticator app ထဲက <b>၆ လုံး code</b> ထပ်တောင်းပါမယ်။ စကားဝှက် ပေါက်သွားရင်တောင် Tablet မရှိဘဲ ဝင်မရတော့ပါ။</p>';
      h += '<button class="btn btn-green" id="mfaEnrollStart" style="margin-top:12px">🔐 Code စချိတ်မည်</button>';
    }
    h += '<p style="font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:10px;margin-top:14px;line-height:1.7">⚠️ Tablet ပျောက်ရင် / Authenticator app ပျက်ရင် code ထည့်လို့ မရတော့ပါ။ အဲဒီအခါ <b>Supabase dashboard</b> ကနေ ပြန်ဖွင့်ရပါမယ်။</p>';
    h += '<button class="btn btn-blue" id="mfaClose" style="margin-top:12px">ပိတ်ရန်</button>';
  }
  h += '</div></div>';
  return h;
}

export function setMfaGateErr(v){ mfaGateErr = v || ""; }
