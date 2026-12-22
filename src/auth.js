// EmerD auth — auth helpers, auth state, auth screen renders and
// the boot session restore. Step 5, extraction 5;
// Vite Step 3d: ES module. Nothing runs at load except the plain
// registration-form object literal; the auth actions live inside bind() in
// main.js for now (see the script header).

import { TS_DATA, KYC_EXTRA_PHOTOS } from './config.js';
import { captchaSlotHtml } from './captcha.js';
import { escapeHtml } from './utils.js';
import { sb, users, saveUsers, cur, setCur, findProfileByEmail, mapUserRow, recoveryMode, showChangePass, setHasAuthSession } from './db.js';
import { render, msg, isErr, proofModal, viewPhotoUrl, detailUserId } from './main.js';

export function authRedirectUrl(){
  return window.location.origin + window.location.pathname + window.location.search;
}
export function authErrText(err){
  var m = (err && (err.message || err.msg)) || "မအောင်မြင်ပါ";
  if(/captcha/i.test(m)) return "လုံခြုံရေး စစ်ဆေးမှု မအောင်မြင်ပါ — ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ";
  if(/invalid login credentials/i.test(m)) return "စကားဝှက် မှားနေပါသည်";
  if(/email not confirmed/i.test(m)) return "Gmail ထဲက Confirm link ကို အရင်နှိပ်ပါ။ Inbox နဲ့ Spam ကို စစ်ပါ။";
  if(/already registered|already been registered/i.test(m)) return "ဒီ Gmail နဲ့ အကောင့် ရှိပြီးသားဖြစ်ပါသည်";
  if(/at least 6|weak_password|weak password/i.test(m)) return "စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ";
  if(/redirect/i.test(m)) return "Reset link အလုပ်မလုပ်ပါ — Admin ကို ဆက်သွယ်ပါ။";
  if(/invalid/i.test(m) && /email/i.test(m)) return "တကယ့် Gmail လိပ်စာပဲ သုံးလို့ရပါသည်";
  if(/different from the old password/i.test(m)) return "Password \u1021\u101e\u1005\u103a\u1000 \u1021\u101f\u1031\u102c\u1004\u103a\u1038\u1014\u1032\u1037 \u1010\u1030\u1019\u1014\u1031\u101b\u1015\u102b \u2014 \u1010\u1001\u103c\u102c\u1038 password \u1011\u102c\u1038\u1015\u102b";
  return m;
}
export async function clearStoredPassword(id){
  if(!sb || !id) return;
  try{ await sb.from("users").update({ password: null }).eq("id", id); }catch(e){}
  try{
    var us = users();
    var i = us.findIndex(function(x){ return x.id===id; });
    if(i>=0 && us[i].password){ delete us[i].password; saveUsers(us); }
  }catch(e){}
}
export var otpSending=false, otpCooldownSec=0, otpCooldownTimer=null;
export function setOtpSending(v){ otpSending = v; }
export function setOtpCooldownSec(v){ otpCooldownSec = v; }
export function setOtpCooldownTimer(v){ otpCooldownTimer = v; }
export var showForgotPass=false;
export function setShowForgotPass(v){ showForgotPass = v; }
export var forgotOtpSent="";
export var forgotPhone="";
export var forgotEmail="";
export var forgotOtpInput="";
export var forgotNewPass="";
export var forgotOtpStatus="";
export var forgotOtpSentTo="";
export function setForgotOtpSent(v){ forgotOtpSent = v; }
export function setForgotPhone(v){ forgotPhone = v; }
export function setForgotEmail(v){ forgotEmail = v; }
export function setForgotOtpInput(v){ forgotOtpInput = v; }
export function setForgotNewPass(v){ forgotNewPass = v; }
export function setForgotOtpStatus(v){ forgotOtpStatus = v; }
export function setForgotOtpSentTo(v){ forgotOtpSentTo = v; }
export var reg={
  role:"shop",
  shopName:"",
  name:"",
  phone:"",
  email:"",
  password:"",
  password2:"",
  dob:"",
  nrc:"",
  township:"ဗဟန်း",
  address:"",
  vehicle:"ဆိုင်ကယ်",
  nrcFile:null,
  nrcBackFile:null,
  selfieFile:null,
  holdNrcFile:null,
  nrcPreviewUrl:null,
  nrcBackPreviewUrl:null,
  selfiePreviewUrl:null,
  holdNrcPreviewUrl:null,
  nrcPhotoPath:"",
  nrcBackPhotoPath:"",
  selfiePhotoPath:"",
  holdNrcPhotoPath:"",
  otpSent:false,
  otpEmail:"",
  otpInput:"",
  otpVerified:false,
  agreed:false
};
export function setReg(v){ reg = v; }
export function rForgotModal(){
  if(!showForgotPass)return "";
  var statusBanner="";
  if(forgotOtpStatus==="sending"){
    statusBanner='<div class="msg" id="fpStatusBanner" style="margin-bottom:10px">⏳ <b>'+escapeHtml(forgotOtpSentTo)+'</b> သို့ reset link ပို့နေပါသည်...</div>';
  }else if(forgotOtpStatus==="sent"){
    statusBanner='<div class="otp-box" id="fpStatusBanner" style="margin-bottom:10px">✅ <b>'+escapeHtml(forgotOtpSentTo)+'</b> သို့ reset link ပို့ပြီးပါပြီ။ Gmail Inbox / Spam ထဲက link ကို နှိပ်ပြီး စကားဝှက်အသစ် ထားပါ။</div>';
  }else if(forgotOtpStatus==="error"){
    statusBanner='<div class="msg msg-err" id="fpStatusBanner" style="margin-bottom:10px">❌ Reset link ပို့၍ မရပါ။ Gmail လိပ်စာ မှန်မမှန် စစ်ပြီး ထပ်ကြိုးစားပါ။</div>';
  }
  return '<div class="modal-backdrop" id="forgotBackdrop"><div class="modal-card">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
    '<h3 style="font-weight:700;font-size:16px">🔑 စကားဝှက် ပြန်လည်သတ်မှတ်ရန်</h3>'+
    '<button class="btn-sm btn-gray" id="closeForgot">✕</button></div>'+
    '<p style="font-size:12px;color:#4b5563;margin-bottom:10px">ဖုန်းနံပါတ်နဲ့ Gmail ကိုက်ရင် reset link ပို့ပါမယ်။ စကားဝှက်အသစ်ကို app က တိုက်ရိုက်မသိမ်းပါ။</p>'+
    statusBanner+
    '<div class="form-group"><label>ဖုန်းနံပါတ် *</label><input id="fpPhone" type="text" value="'+escapeHtml(forgotPhone)+'" placeholder="09xxxxxxxxx" autocomplete="off"></div>'+
    '<div class="form-group"><label>Gmail လိပ်စာ *</label><input id="fpEmail" type="email" value="'+escapeHtml(forgotEmail)+'" placeholder="name@gmail.com" autocomplete="off"></div>'+
    captchaSlotHtml("captchaForgot")+
    '<button class="btn btn-green" id="fpSendReset">'+(forgotOtpStatus==="sending"?"ပို့နေသည်...":"Reset link ပို့မည်")+'</button>'+
    '</div></div>';
}
export function rChangePassModal(){
  if(!showChangePass)return "";
  return '<div class="modal-backdrop" id="changePassBackdrop"><div class="modal-card">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
    '<h3 style="font-weight:700;font-size:16px">စကားဝှက် ပြောင်းရန်</h3>'+
    '<button class="btn-sm btn-gray" id="closeChangePass">✕</button></div>'+
    '<p style="font-size:12px;color:#4b5563;margin-bottom:10px">စကားဝှက်အဟောင်း မှန်မှ အသစ်ကို လုံခြုံစွာ သိမ်းပေးပါမယ်။</p>'+
    '<div class="form-group"><label>စကားဝှက် အဟောင်း</label><input id="cpOld" type="password" placeholder="••••••••" autocomplete="current-password"></div>'+
    '<div class="form-group"><label>စကားဝှက် အသစ်</label><input id="cpNew" type="password" placeholder="အနည်းဆုံး ၆ လုံး" autocomplete="new-password"></div>'+
    captchaSlotHtml("captchaChangePass")+
    '<button class="btn btn-green" id="cpSave">သိမ်းမည်</button>'+
    '</div></div>';
}
export function rRecoveryModal(){
  if(!recoveryMode)return "";
  return '<div class="modal-backdrop" id="recoveryBackdrop"><div class="modal-card">'+
    '<h3 style="font-weight:700;font-size:16px;margin-bottom:8px">စကားဝှက် အသစ်ထားရန်</h3>'+
    '<p style="font-size:12px;color:#4b5563;margin-bottom:10px">Reset link ကနေ ဝင်လာတာပါ။ အသစ်ကို hash လုပ်ပြီး သိမ်းပါမယ်။</p>'+
    '<div class="form-group"><label>စကားဝှက် အသစ်</label><input id="rpNew" type="password" placeholder="အနည်းဆုံး ၆ လုံး" autocomplete="new-password"></div>'+
    '<button class="btn btn-green" id="rpSave">သတ်မှတ်မည်</button>'+
    '</div></div>';
}
export function rLogin(){
  return '<div class="login-wrap glass-login"><div class="login-card">'+
    '<h1>EmerD</h1><p class="sub">Emergency Delivery · Yangon</p>'+
    '<h2 style="text-align:center;font-size:18px;font-weight:700;margin-bottom:16px">အကောင့်ဝင်ရန်</h2>'+
    '<div class="form-group"><label for="lp">ဖုန်းနံပါတ်</label><input id="lp" type="text" placeholder="09xxxxxxxxx" inputmode="tel" autocomplete="tel"></div>'+
    '<div class="form-group"><label for="lw">စကားဝှက်</label><div class="pw-wrap"><input id="lw" type="password" placeholder="••••••••" autocomplete="current-password"><button type="button" class="pw-toggle" id="togglePw" aria-label="စကားဝှက်ပြရန်">👁️</button></div></div>'+
    '<div id="le" class="msg msg-err hidden"></div>'+
    captchaSlotHtml("captchaLogin")+
    '<button class="btn btn-blue" id="bl" style="margin-top:8px">ဝင်ရောက်ရန်</button>'+
    '<p class="glass-note" style="text-align:center;font-size:11px;margin-top:10px">🔒 စကားဝှက်ကို လုံခြုံစွာ သိမ်းဆည်းထားသည်။ Admin အပါအဝင် မည်သူမှ မြင်၍မရပါ။</p>'+
    '<p style="text-align:right;margin-top:6px"><button type="button" id="openForgotPass" class="glass-link" style="background:none;font-size:12px;text-decoration:underline">🔑 စကားဝှက် မေ့နေပါသလား?</button></p>'+
    '<div id="loginStatus" style="margin-top:8px;font-size:12px;color:#dc2626;text-align:center"></div>'+
    '<button class="btn glass-secondary" id="goReg" style="margin-top:8px">+ အကောင့်အသစ် ဖွင့်ရန် (Shop / Biker)</button>'+
    '<p style="text-align:center;margin-top:10px"><button type="button" id="openTerms" class="glass-link" style="background:none;font-size:12px;text-decoration:underline">📜 စည်းမျဉ်းစည်းကမ်းများ ဖတ်ရန်</button></p>'+
    '<p style="text-align:center;margin-top:6px"><button type="button" class="openRateCard glass-link" style="background:none;font-size:12px;text-decoration:underline">📋 ပို့ခဇယား ကြည့်ရန်</button></p>'+
    '</div></div>';
}
export function rRegister(){
  var isShop=reg.role==="shop";
  var h='<div class="login-wrap glass-login"><div class="login-card" style="max-width:460px">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">'+
    '<h1 style="font-size:19px;text-align:left">အကောင့်အသစ် ဖွင့်ရန်</h1>'+
    '<button id="backLogin" style="background:rgba(255,255,255,.22);color:#fff;border:1px solid rgba(255,255,255,.5);padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600">← Login သို့</button></div>';
  if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';

  h+='<div class="pin-mode-bar" style="margin-bottom:14px">'+
    '<button type="button" class="pin-btn'+(isShop?" active-pu":"")+'" id="regRoleShop">🏪 ဆိုင်ရှင် (Shop)</button>'+
    '<button type="button" class="pin-btn'+(!isShop?" active-do":"")+'" id="regRoleBiker">🏍️ Biker (ပို့ဆောင်သူ)</button></div>';

  if(isShop){
    h+='<div class="form-group"><label for="rShop">ဆိုင်အမည် *</label><input id="rShop" type="text" value="'+escapeHtml(reg.shopName)+'" placeholder="ဥပမာ - ရွှေဝါ Online Shop"></div>';
  }
  h+='<div class="form-group"><label for="rName">'+(isShop?"ဆိုင်ရှင် အမည် *":"Biker အမည် *")+'</label><input id="rName" type="text" value="'+escapeHtml(reg.name)+'" placeholder="အပြည့်အစုံ"></div>';

  h+='<div class="form-group"><label for="rPhone">ဖုန်းနံပါတ် *</label><input id="rPhone" type="text" value="'+escapeHtml(reg.phone)+'" placeholder="09xxxxxxxxx" inputmode="tel" autocomplete="tel"></div>';

  h+='<div class="form-group"><label for="rDob">မွေးသက္ကရာဇ် (DOB) *</label><input id="rDob" type="date" value="'+escapeHtml(reg.dob)+'">'+
    '<p class="upload-hint" style="font-size:11px;margin-top:4px">📅 ကယ်လင်ဒါကနေ နေ့ / လ / နှစ် ရွေးပါ</p></div>';

  h+='<div class="form-group"><label for="rNrc">မှတ်ပုံတင် (NRC) နံပါတ် *</label><input id="rNrc" type="text" value="'+escapeHtml(reg.nrc)+'" placeholder="ဥပမာ - 12/KAMAYA(N)123456"></div>';

  if(isShop){
    h+='<div class="row"><div class="form-group"><label for="rTs">မြို့နယ်</label><select id="rTs">'+TS_DATA.map(function(t){return '<option'+(reg.township===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>'+
      '<div class="form-group"><label for="rAddr">ဆိုင်လိပ်စာ</label><input id="rAddr" type="text" value="'+escapeHtml(reg.address)+'" placeholder="လမ်း၊ ရပ်ကွက်"></div></div>';
  }else{
    h+='<div class="form-group"><label for="rVeh">ယာဉ်အမျိုးအစား</label><select id="rVeh">'+
      '<option'+(reg.vehicle==="ဆိုင်ကယ်"?' selected':'')+'>ဆိုင်ကယ်</option>'+
      '<option'+(reg.vehicle==="E-Bike"?' selected':'')+'>E-Bike</option>'+
      '<option'+(reg.vehicle==="စက်ဘီး"?' selected':'')+'>စက်ဘီး</option>'+
      '<option'+(reg.vehicle==="ကား"?' selected':'')+'>ကား</option></select></div>';
  }

  h+='<div class="kyc-upload-box"><label>🪪 မှတ်ပုံတင် (NRC) — အရှေ့ဘက်ခြမ်း *</label>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
    '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="rNrcFileCam" accept="image/*" capture="environment" style="display:none"></label>'+
    '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="rNrcFileGal" accept="image/*" style="display:none"></label>'+
    '</div>'+
    '<p class="upload-hint" style="font-size:11px;margin-top:6px">'+
    (reg.nrcFile ? '✅ ရွေးပြီးပါပြီ: ' + escapeHtml(reg.nrcFile.name) : 'NRC အရှေ့ဘက်ခြမ်း ရိုက်ပါ · JPG / PNG') + '</p>'+
    (reg.nrcPreviewUrl ? '<img src="' + escapeHtml(reg.nrcPreviewUrl) + '" class="proof-thumb" style="margin-top:8px" alt="KYC">' : '') + '</div>';

  if(KYC_EXTRA_PHOTOS) h+='<div class="kyc-upload-box"><label>🪪 မှတ်ပုံတင် (NRC) — အနောက်ဘက်ခြမ်း *</label>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
    '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="rNrcBackFileCam" accept="image/*" capture="environment" style="display:none"></label>'+
    '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="rNrcBackFileGal" accept="image/*" style="display:none"></label>'+
    '</div>'+
    '<p class="upload-hint" style="font-size:11px;margin-top:6px">'+
    (reg.nrcBackFile ? '✅ ရွေးပြီးပါပြီ: ' + escapeHtml(reg.nrcBackFile.name) : 'NRC အနောက်ဘက်ခြမ်း ရိုက်ပါ · လိပ်စာ ပါတဲ့ ဘက်ခြမ်း') + '</p>'+
    (reg.nrcBackPreviewUrl ? '<img src="' + escapeHtml(reg.nrcBackPreviewUrl) + '" class="proof-thumb" style="margin-top:8px" alt="KYC">' : '') + '</div>';

  h+='<div class="kyc-upload-box"><label>🤳 ရုပ်ဓာတ်ပုံ (Selfie) *</label>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
    '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="rSelfieFileCam" accept="image/*" capture="user" style="display:none"></label>'+
    '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="rSelfieFileGal" accept="image/*" style="display:none"></label>'+
    '</div>'+
    '<p class="upload-hint" style="font-size:11px;margin-top:6px">'+
    (reg.selfieFile ? '✅ ရွေးပြီးပါပြီ: ' + escapeHtml(reg.selfieFile.name) : 'မျက်နှာ ရှင်းရှင်းလင်းလင်း မြင်ရအောင် ရိုက်ပါ') + '</p>'+
    (reg.selfiePreviewUrl ? '<img src="' + escapeHtml(reg.selfiePreviewUrl) + '" class="proof-thumb" style="margin-top:8px" alt="KYC">' : '') + '</div>';

  if(KYC_EXTRA_PHOTOS) h+='<div class="kyc-upload-box"><label>🤳 NRC ကိုင်ပြီး Selfie *</label>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
    '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="rHoldNrcFileCam" accept="image/*" capture="user" style="display:none"></label>'+
    '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="rHoldNrcFileGal" accept="image/*" style="display:none"></label>'+
    '</div>'+
    '<p class="upload-hint" style="font-size:11px;margin-top:6px">'+
    (reg.holdNrcFile ? '✅ ရွေးပြီးပါပြီ: ' + escapeHtml(reg.holdNrcFile.name) : 'NRC ကို မျက်နှာဘေးမှာ ကိုင်ပြီး ရိုက်ပါ — NRC နဲ့ မျက်နှာ နှစ်ခုလုံး ရှင်းရှင်း မြင်ရရမယ်') + '</p>'+
    (reg.holdNrcPreviewUrl ? '<img src="' + escapeHtml(reg.holdNrcPreviewUrl) + '" class="proof-thumb" style="margin-top:8px" alt="KYC">' : '') + '</div>';

  h+='<div class="form-group"><label for="rEmail">Gmail လိပ်စာ (OTP ပို့ရန်) *</label>'+
    '<input id="rEmail" type="email" value="'+escapeHtml(reg.email)+'" placeholder="name@gmail.com" autocomplete="email">'+
    captchaSlotHtml("captchaRegister")+
    '<button type="button" class="btn btn-blue" id="sendOtpBtn" style="margin-top:8px">OTP ပို့မည်</button></div>';

  if(reg.otpSent){
    h+='<div class="otp-box">📧 <b>'+escapeHtml(reg.otpEmail)+'</b> သို့ OTP ပို့ပြီးပါပြီ<br><span style="font-size:11px">Gmail Inbox (သို့မဟုတ် Spam) ထဲမှာ 6-digit Code ကို စစ်ပါ။ Code ကို ဒီစာမျက်နှာမှာ မပြပါ။</span></div>';
  }

  h+='<div class="form-group"><label for="rOtp">Gmail OTP Code *</label><input id="rOtp" type="text" value="'+escapeHtml(reg.otpInput)+'" placeholder="၆ လုံး Code" maxlength="6" inputmode="numeric" autocomplete="one-time-code">'+
    '<p class="upload-hint" style="font-size:11px;margin-top:4px">Gmail inbox ထဲက code ထည့်ပါ · မရောက်ရင် <button type="button" id="resendOtpLink" class="glass-link" style="background:none;text-decoration:underline;font-size:11px;padding:0">ပြန်ပို့ရန်</button></p></div>';

  h+='<div class="form-group"><label for="rPass">စကားဝှက် *</label><div class="pw-wrap"><input id="rPass" type="password" value="'+escapeHtml(reg.password)+'" placeholder="အနည်းဆုံး ၆ လုံး" autocomplete="new-password"><button type="button" class="pw-toggle" id="toggleRPass" aria-label="စကားဝှက်ပြရန်">👁️</button></div></div>';

  h+='<div class="form-group"><label for="rPass2">စကားဝှက် အတည်ပြုရန် *</label><div class="pw-wrap"><input id="rPass2" type="password" value="'+escapeHtml(reg.password2||"")+'" placeholder="စကားဝှက် ထပ်ရိုက်ပါ" autocomplete="new-password"><button type="button" class="pw-toggle" id="toggleRPass2" aria-label="စကားဝှက်ပြရန်">👁️</button></div>'+
    '<p class="upload-hint" style="font-size:11px;margin-top:4px">အနည်းဆုံး ၆ လုံး · အပေါ်က စကားဝှက်နဲ့ တူရမယ်</p></div>';

  h+='<div class="check-row" style="margin-top:12px;align-items:flex-start;background:rgba(255,255,255,.94);border-radius:10px;padding:10px 12px">'+
    '<input type="checkbox" id="agreeTerms" style="margin-top:3px;width:18px;height:18px;accent-color:#1e293b"'+(reg.agreed?' checked':'')+'>'+
    '<label for="agreeTerms" style="margin:0;font-size:12px;line-height:1.5;color:#431407">'+
    '<button type="button" id="openTerms" style="background:none;border:none;text-decoration:underline;font-size:12px;padding:0;color:#1d4ed8;font-weight:700;cursor:pointer">စည်းမျဉ်းစည်းကမ်းများ</button>'+
    ' ကို ဖတ်ရှုပြီး သဘောတူပါသည်။ <span style="color:#dc2626;font-weight:700">ကျော်ခွမှု / ကြေးမပေးဘဲ တိုက်ရိုက်ချိတ်ခြင်းကို လက်မခံပါ။</span></label></div>';
  h+='<button class="btn btn-blue" id="submitReg" style="margin-top:10px">OTP စစ်ဆေးပြီး အကောင့်ဖွင့်မည်</button>'+
    '</div></div>';
  return h;
}
export async function restoreAuthSession(){
  if(!sb) return;
  try{
    // FIXED (Dec 6): getSession() has no timeout -- on a flaky line the
    // token refresh can hang and boot waits on it. Race it 4 s; on
    // timeout return WITHOUT clearing the local user (the real
    // session may still arrive in the background, and the 5 s boot
    // race already renders the page).
    var res = await Promise.race([
      sb.auth.getSession(),
      new Promise(function(r){ setTimeout(function(){ r({data:{session:null}, timedOut:true}); }, 4000); })
    ]);
    var session = res.data && res.data.session;
    if(res.timedOut) return;
    setHasAuthSession(!!(session && session.user));
    var local = cur();
    if(!session){
      if(local) setCur(null);
      return;
    }
    var email = (session.user.email || "").toLowerCase();
    if(local && (local.email||"").toLowerCase()===email) return;
    var profiles = await findProfileByEmail(email);
    if(profiles.length===1){
      var u = mapUserRow(profiles[0]);
      delete u.password;
      var usLocal = users();
      var li = usLocal.findIndex(function(x){ return x.id===u.id; });
      if(li>=0){
        usLocal[li] = Object.assign({}, usLocal[li], u);
        delete usLocal[li].password;
        u = usLocal[li];
      } else usLocal.push(u);
      saveUsers(usLocal);
      setCur(u);
    } else if(!(local && (local.email||"").toLowerCase()===email)){
      setCur(null);
    }
    // If boot already rendered (e.g. via the 5 s race) while this
    // restore was slow, show the restored session now.
    if(cur() && !proofModal && !viewPhotoUrl && !detailUserId && !showForgotPass && !showChangePass && !recoveryMode) render();
  }catch(e){ console.log("restore session", e); }
}

// Boot must never wait forever on session restore: on a slow/flaky
// network getSession()/token refresh can hang, leaving the app stuck
// on "Loading App...". Render after 5 s at the latest; the restore
// still runs and the syncs re-render when they land.