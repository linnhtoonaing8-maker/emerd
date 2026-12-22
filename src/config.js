// EmerD config — pure read-only constants (Step 5, extraction 1; Vite Step 3: ES module).
// Imported by the files that need each constant. No logic runs here.

export const SUPABASE_URL = "https://ebwmktazweyxytpbbprt.supabase.co";
export const SUPABASE_KEY = "sb_publishable_Ub5LjpxtpDwFkW3m_nOo6A_Zbt2lt7I";
export const USER_COLS = "id,code_id,name,phone,email,role,shop_name,address,tier,completed_orders,cancel_count,is_verified,is_suspended,sub_expiry,created_at,auth_user_id,nrc_photo_path,selfie_photo_path,nrc_back_photo_path,hold_nrc_photo_path,rating,dob,nrc,vehicle,lat,lng,admin_note";
// KYC signup photos (2026-12-15, Htoo): sign-up asks for NRC front + selfie
// only. The NRC-back and hold-NRC boxes are hidden while this is false;
// set it back to true to bring all 4 photos back. Existing users' photos
// and the DB columns are untouched either way.
export const KYC_EXTRA_PHOTOS = false;
// Captcha (G-14, 2026-12-22): Cloudflare Turnstile SITE key (public).
// Empty = captcha fully disabled in the app. Fill in ONLY together
// with the CSP widening in index.html, deploy live FIRST, and only
// then enable captcha protection in the Supabase dashboard with the
// SECRET key (secret never goes in this repo or in chat).
export const TURNSTILE_SITE_KEY = "0x4AAAAAAG72Zue_2i5xbf52";
export const DAY=86400000;
export const SEED=[];
export const TS_DATA=[
  {name:"ဗဟန်း",lat:16.8170,lng:96.1560},
  {name:"တာမွေ",lat:16.8110,lng:96.1740},
  {name:"စမ်းချောင်း",lat:16.8050,lng:96.1310},
  {name:"ကမာရွတ်",lat:16.8240,lng:96.1310},
  {name:"လှိုင်",lat:16.8450,lng:96.1250},
  {name:"မရမ်းကုန်း",lat:16.8660,lng:96.1380},
  {name:"အလုံ",lat:16.7890,lng:96.1260},
  {name:"ကြည့်မြင်တိုင်",lat:16.8040,lng:96.1190},
  {name:"ရန်ကင်း",lat:16.8350,lng:96.1680},
  {name:"တောင်ဥက္ကလာပ",lat:16.8480,lng:96.1850},
  {name:"မြောက်ဥက္ကလာပ",lat:16.8950,lng:96.1650},
  {name:"သင်္ဃန်းကျွန်း",lat:16.8280,lng:96.1980},
  {name:"ဒေါပုံ",lat:16.7930,lng:96.1860},
  {name:"သာကေတ",lat:16.7910,lng:96.2050},
  {name:"ပုဇွန်တောင်",lat:16.7790,lng:96.1750,dt:true},
  {name:"ဗိုလ်တထောင်",lat:16.7730,lng:96.1680,dt:true},
  {name:"လသာ",lat:16.7740,lng:96.1480,dt:true},
  {name:"ပန်းဘဲတန်း",lat:16.7750,lng:96.1550,dt:true},
  {name:"ကျောက်တံတား",lat:16.7740,lng:96.1610,dt:true},
  {name:"မင်္ဂလာတောင်ညွန့်",lat:16.7880,lng:96.1660},
  {name:"ဒဂုံ",lat:16.7890,lng:96.1480,dt:true},
  {name:"အင်းစိန်",lat:16.8980,lng:96.1050},
  {name:"မင်္ဂလာဒုံ",lat:16.9250,lng:96.1450},
  {name:"မြောက်ဒဂုံ",lat:16.8750,lng:96.2150},
  {name:"တောင်ဒဂုံ",lat:16.8350,lng:96.2350},
  {name:"လှိုင်သာယာ",lat:16.8650,lng:96.0650},
  {name:"လမ်းမတော်",lat:16.7780,lng:96.1440},
  {name:"ရွှေပြည်သာ",lat:16.9700,lng:96.0850},
  {name:"အရှေ့ဒဂုံ",lat:16.9210,lng:96.2330},
  {name:"ဒဂုံဆိပ်ကမ်း",lat:16.8370,lng:96.2770}
];
export const PAGE_SIZE=10;
// Push Step 2: VAPID PUBLIC key for Web Push subscriptions.
// Public by design — safe to ship in the app. The matching PRIVATE key
// is held outside the repo (goal hidden_files) for the Step 3 sender.
export const VAPID_PUBLIC_KEY="BAWG49g83knkUpS9so4cyNkjnwnVfupWReZQLL3P9aWSjipUckD4x9TvGPG5d7Xb3A5GrsnoiluHSnvLYRIPRHU";