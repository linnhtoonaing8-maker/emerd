// EmerD captcha (G-14, 2026-12-22): Cloudflare Turnstile integration,
// DISABLED until TURNSTILE_SITE_KEY in config.js is filled in.
// Empty site key = no widget, no provider script loaded, and every
// auth call behaves exactly as before. The matching SECRET key must
// never live here — it goes only into the Supabase dashboard
// (Authentication -> Bot and Abuse Protection) when Htoo enables it.
//
// Supabase Auth checks a captcha token (when protection is enabled)
// on signUp, signInWithPassword, signInWithOtp and
// resetPasswordForEmail. Tokens are single-use and live ~300 s, so
// requireCaptcha() hands out the current token once and resets the
// widget to mint a fresh one for the next attempt.
import { TURNSTILE_SITE_KEY } from './config.js';

export var CAPTCHA_MISSING_MSG = "လုံခြုံရေး စစ်ဆေးမှု မပြီးသေးပါ — ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ";

export function captchaEnabled(){ return !!(TURNSTILE_SITE_KEY && TURNSTILE_SITE_KEY.trim()); }

// Slot HTML for a form. Renders nothing while disabled, so login /
// register / modal layouts are unchanged until the key is set.
export function captchaSlotHtml(id){
  if(!captchaEnabled()) return "";
  return '<div class="emerd-captcha" id="'+id+'" style="margin:10px 0;display:flex;justify-content:center"></div>';
}

var __token = "";
var __widgetId = null;
var __scriptLoading = false;
var __waiters = [];

function notifyWaiters(){
  var w = __waiters; __waiters = [];
  w.forEach(function(fn){ try{ fn(); }catch(e){} });
}

function renderWidgets(){
  if(!captchaEnabled() || typeof document === "undefined") return;
  if(!window.turnstile) return;
  document.querySelectorAll(".emerd-captcha").forEach(function(el){
    if(el.getAttribute("data-ts-rendered")) return;
    el.setAttribute("data-ts-rendered","1");
    try{
      __widgetId = window.turnstile.render(el, {
        sitekey: TURNSTILE_SITE_KEY.trim(),
        theme: "light",
        retry: "auto",
        "refresh-expired": "auto",
        callback: function(t){ __token = t || ""; if(__token) notifyWaiters(); },
        "expired-callback": function(){ __token = ""; },
        // FIXED (2026-12-22): surface the error code instead of
        // swallowing it — a stuck "Verifying..." spinner is otherwise
        // undiagnosable. retry:"auto" lets Turnstile re-attempt.
        "error-callback": function(code){
          __token = "";
          try{ window.__emerdCaptchaError = code; console.warn("Turnstile error", code); }catch(e){}
        },
        "timeout-callback": function(){ __token = ""; resetCaptcha(); }
      });
    }catch(e){ /* widget failed to render; requireCaptcha reports missing */ }
  });
}

// Called from bind() after every render. No-op while disabled.
// NOTE: enabling needs the CSP in index.html widened first
// (script-src + frame-src https://challenges.cloudflare.com),
// otherwise the provider script is blocked and no token is minted.
export function initCaptchaWidgets(){
  if(!captchaEnabled() || typeof document === "undefined") return;
  if(window.turnstile){ renderWidgets(); return; }
  if(__scriptLoading) return;
  __scriptLoading = true;
  var s = document.createElement("script");
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.async = true;
  s.onload = function(){ __scriptLoading = false; renderWidgets(); };
  s.onerror = function(){ __scriptLoading = false; };
  document.head.appendChild(s);
}

export function resetCaptcha(){
  __token = "";
  try{ if(window.turnstile && __widgetId !== null) window.turnstile.reset(__widgetId); }catch(e){}
}

// { ok:true, token } when disabled (token undefined — auth calls pass
// no captchaToken, unchanged behaviour) or when a fresh token is
// ready. { ok:false } when enabled but the widget has not produced
// a token yet — caller shows CAPTCHA_MISSING_MSG and aborts.
// Taking a token consumes it and resets the widget for the next one.
export function requireCaptcha(){
  if(!captchaEnabled()) return { ok:true, token:undefined };
  if(!__token) return { ok:false, token:undefined };
  var t = __token;
  resetCaptcha();
  return { ok:true, token:t };
}

// FIXED (2026-12-22): on slow mobile data the widget can still be
// "Verifying..." when the user taps submit. Wait briefly for the
// token instead of failing instantly.
export function requireCaptchaWait(ms){
  var first = requireCaptcha();
  if(first.ok || !captchaEnabled()) return Promise.resolve(first);
  return new Promise(function(resolve){
    var done = false;
    var timer = setTimeout(function(){
      if(done) return; done = true;
      resolve(requireCaptcha());
    }, ms || 12000);
    __waiters.push(function(){
      if(done) return; done = true;
      clearTimeout(timer);
      resolve(requireCaptcha());
    });
  });
}

// Options object for supabase-js auth calls, or undefined while
// disabled so the call shape is identical to before.
export function captchaOpts(cap){
  return (cap && cap.token) ? { captchaToken: cap.token } : undefined;
}
