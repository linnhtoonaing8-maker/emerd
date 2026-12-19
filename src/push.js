// EmerD push subscribe (Push Step 2): browser notification permission +
// Web Push subscription, stored in public.push_subscriptions (Part 16).
// No import from main.js (avoids a cycle); status is shown in this
// module's own fixed banner, which lives outside #app so render()
// never wipes it. The banner shows once per login session.
import { VAPID_PUBLIC_KEY } from './config.js';
import { cur, sb } from './db.js';

var pushBannerShown = false;
var pushBannerEl = null;

function urlB64ToU8(s) {
  var pad = '='.repeat((4 - (s.length % 4)) % 4);
  var b64 = (s + pad).replace(/-/g, '+').replace(/_/g, '/');
  var raw = atob(b64);
  var out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function hideBanner() {
  if (pushBannerEl) pushBannerEl.remove();
  pushBannerEl = null;
}

// Fresh login (same page, no reload): let the banner show again.
export function resetPushBanner() {
  pushBannerShown = false;
  hideBanner();
}

function showBanner(html) {
  hideBanner();
  var el = document.createElement('div');
  el.id = 'pushBanner';
  el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:76px;z-index:9999;background:#0f766e;color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.3);font-size:14px;line-height:1.5;';
  el.innerHTML = html;
  document.body.appendChild(el);
  pushBannerEl = el;
  return el;
}

async function saveSubscription(sub) {
  var u = cur();
  if (!u || !sb) return false;
  var j = sub.toJSON();
  var row = { user_id: u.id, endpoint: sub.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth };
  var res = await sb.from('push_subscriptions').upsert(row, { onConflict: 'user_id,endpoint' });
  if (res.error) { console.log('Push save failed:', res.error); return false; }
  return true;
}

export async function ensurePushSubscription() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    if (!cur() || !sb) return false;
    var reg = await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToU8(VAPID_PUBLIC_KEY) });
    }
    return await saveSubscription(sub);
  } catch (e) {
    console.log('Push subscribe failed:', e);
    return false;
  }
}

// Audit 2026-12-19: logout must remove this device's push
// subscription (row + browser subscription), or pushes for the
// previous account keep arriving on a shared phone. Call BEFORE
// signOut (RLS needs the session) with the outgoing user id.
export async function removePushSubscription(userId) {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    var reg = await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.getSubscription();
    if (sub) {
      if (sb && userId) {
        try { await sb.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', sub.endpoint); } catch (e) {}
      }
      try { await sub.unsubscribe(); } catch (e) {}
    }
  } catch (e) { console.log('Push remove failed:', e); }
  resetPushBanner();
}

export function initPush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    if (!cur()) return;
    if (pushBannerShown) return;
    if (Notification.permission === 'granted') {
      // Already allowed (e.g. granted earlier): make sure a subscription
      // is saved. Silent — no banner. Self-heals if Part 16 was run late.
      pushBannerShown = true;
      ensurePushSubscription();
      return;
    }
    if (Notification.permission !== 'default') return; // denied: browser blocks re-prompting
    pushBannerShown = true;
    var el = showBanner(
      '<div style="font-weight:700;margin-bottom:4px">🔔 Noti ဖွင့်မလား?</div>' +
      '<div style="font-size:13px;opacity:.95">အော်ဒါအသစ်လာရင် ဖုန်းမှာ ပေါ်မယ်။ App ဖွင့်ထားစရာ မလိုဘူး။</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button id="pushAllow" style="flex:1;padding:9px 0;border:0;border-radius:9px;background:#fff;color:#0f766e;font-weight:700;font-size:14px">ဖွင့်မယ်</button>' +
      '<button id="pushLater" style="flex:1;padding:9px 0;border:1px solid rgba(255,255,255,.6);border-radius:9px;background:transparent;color:#fff;font-weight:600;font-size:14px">နောက်မှ</button>' +
      '</div>'
    );
    el.querySelector('#pushLater').onclick = function () { hideBanner(); };
    el.querySelector('#pushAllow').onclick = async function () {
      var btn = el.querySelector('#pushAllow');
      btn.disabled = true; btn.textContent = 'စောင့်ပါ...';
      var perm = await Notification.requestPermission();
      if (perm === 'denied') {
        // Tell the user plainly instead of vanishing silently: they can
        // re-enable it in the browser's site settings.
        el.innerHTML = '<div style="font-weight:700">Noti ပိတ်ထားတယ်</div><div style="font-size:13px;opacity:.95">Browser setting &gt; Site settings &gt; Notifications မှာ ဖွင့်မှ ရမယ်။</div>';
        setTimeout(hideBanner, 4000);
        return;
      }
      if (perm !== 'granted') { hideBanner(); return; }
      var ok = await ensurePushSubscription();
      if (ok) {
        el.innerHTML = '<div style="font-weight:700">✅ Noti ဖွင့်ပြီးပြီ</div><div style="font-size:13px;opacity:.95">အော်ဒါအသစ်လာရင် ဖုန်းမှာ ပေါ်မယ်။</div>';
        setTimeout(hideBanner, 2500);
      } else {
        el.innerHTML = '<div style="font-weight:700">သိမ်းလို့ မရသေးဘူး</div><div style="font-size:13px;opacity:.95">အင်တာနက်စစ်ပြီး နောက် login မှာ ထပ်ကြိုးစားပါ။</div>';
        setTimeout(hideBanner, 3500);
      }
    };
  } catch (e) { console.log('initPush failed:', e); }
}
