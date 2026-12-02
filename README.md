# EmerD — ပြင်ထားတဲ့ Version (Fixed)

ဒီဖိုဒါထဲမှာ မူရင်း `emerd456_0_sheo.html` ကို မထိဘဲ၊ အရေးကြီးဆုံး ပြဿနာ ၃ ခုကို ပြင်ထားတဲ့ version ပါတယ်။

- `emerd-fixed.html` — ပြင်ထားတဲ့ app ဖိုင် (တစ်ခုတည်း)
- `emerd-rls.sql` — Supabase မှာ run ရမယ့် Row Level Security (RLS) SQL
- `README.md` — ဒီဖိုင်

## ဘာတွေ ပြင်ထားလဲ

### ၁။ Demo / Seed အကောင့်တွေ ဖြုတ်ထားတယ်

- မူရင်းဖိုင်ထဲက Admin / Shop / Biker demo အကောင့်တွေ (စကားဝှက်၊ NRC၊ ဖုန်းနံပါတ်တွေ plain text နဲ့ ပါဝင်နေတာ) ကို အကုန် ဖြုတ်ထားတယ်။
- `SEED` က အခု ဗလာ list ပဲ ဖြစ်သွားတယ်။ `seed()` က အကောင့်အသစ် တစ်ခုမှ မဖန်တီးတော့ဘူး။
- ဖုန်းနံပါတ် + စကားဝှက်နဲ့ local မှာ တိုက်ရိုက်ဝင်တဲ့ quick login handler ကို ဖြုတ်ထားတယ်။ Login ဝင်တာက Supabase Auth ကနေပဲ ရတယ်။
- Login စာမျက်နှာက စမ်းသပ်အကောင့် စာသားကိုလည်း ဖြုတ်ထားတယ်။
- အစစ်အမှန် user တွေက Supabase Auth နဲ့ အကောင့်ဖွင့်ပြီး သုံးလို့ရတယ်။ Demo အကောင့် မရှိတော့ဘူး။

### ၂။ XSS ကာကွယ်ထားတယ်

- `escapeHtml()` helper အသစ် ထည့်ထားတယ်။
- Shop နာမည်၊ Biker နာမည်၊ Customer နာမည်၊ လိပ်စာ၊ မြို့နယ်၊ Admin note၊ notification စာ၊ dispute စာ စတဲ့ user က ထည့်တဲ့ အချက်အလက်တွေ (နေရာ ၆၀ ကျော်) ကို `innerHTML` ထဲ မထည့်ခင် escape လုပ်ထားတယ်။
- ဥပမာ ဆိုင်နာမည်ထဲမှာ HTML / script ထည့်ထားရင်တောင် စာသားအဖြစ်ပဲ ပြမယ်၊ code အဖြစ် အလုပ်မလုပ်တော့ဘူး။
- ID, ဈေးနှုန်း, km, status လို system က ထုတ်တဲ့ တန်ဖိုးတွေကိုတော့ မထိထားဘူး။

### ၃။ Client-side OTP ကို ဖြုတ်ပြီး Supabase Auth OTP သုံးထားတယ်

- EmailJS config (service / template / key) ကို ဖိုင်ထဲက အကုန် ဖြုတ်ထားတယ်။ အဲဒီ key တွေကို ဒီဖိုဒါထဲမှာ ဘယ်နေရာမှ မကူးထားဘူး။
- Browser ထဲမှာ `Math.random()` နဲ့ OTP ထုတ်တာ၊ local မှာ code ကို သိမ်းပြီး နှိုင်းယှဉ်တာ၊ screen ပေါ်မှာ code ကို ပြတာတွေ အကုန် ဖြုတ်ထားတယ်။
- အစားထိုးထားတဲ့ flow:
  1. “OTP ပို့မည်” ကို နှိပ်ရင် `supabase.auth.signInWithOtp({email})` ကို ခေါ်တယ်။ Code ကို Supabase server ကပဲ ထုတ်ပြီး Gmail ကို ပို့တယ်။
  2. User က Gmail ထဲက 6-digit code ကို ထည့်ရင် `supabase.auth.verifyOtp({email, token, type:'email'})` နဲ့ server ဘက်မှာ စစ်တယ်။
  3. မှန်မှ profile ဖန်တီးတယ်။ Password ကို အဲဒီ Auth user ပေါ်မှာ `updateUser({password})` နဲ့ ထားတယ်။ `signUp` ကို ထပ်ခေါ်တာ မဟုတ်တော့ဘူး။
- **သတိပေးချက်:** ဒီ flow အလုပ်လုပ်ဖို့ Supabase Dashboard → Authentication → Providers → Email → **Enable Email OTP** ကို ဖွင့်ထားဖို့ လိုတယ်။ မဖွင့်ထားရင် OTP ပို့တဲ့အခါ error ပြပြီး ဖွင့်ဖို့ ညွှန်းစာပေါ်မယ်။

### ၄။ KYC ဓာတ်ပုံကို base64 အဖြစ် မသိမ်းတော့ဘူး

- NRC / Selfie ဓာတ်ပုံကို localStorage ထဲမှာ base64 data URL အဖြစ် သိမ်းတာ ရပ်ထားတယ်။ File ရွေးတဲ့အခါ preview ပဲ `URL.createObjectURL()` နဲ့ ပြတယ်၊ သိမ်းတာ မဟုတ်ဘူး။
- အကောင့်ဖွင့်တဲ့အခါ `uploadKycPhoto(file, userId, kind)` က ဓာတ်ပုံကို Supabase Storage ရဲ့ private `kyc` bucket ထဲကို upload လုပ်ပြီး storage path ပဲ ပြန်ယူတယ်။ အဲဒီ path ပဲ user record ထဲမှာ သိမ်းတယ်။
- Admin က KYC ဓာတ်ပုံ ကြည့်တဲ့အခါ `renderKycPhotos()` က storage path ကနေ `createSignedUrl()` နဲ့ ၁ နာရီစာ signed URL ထုတ်ပြီး ပြတယ်။ Bucket မရှိရင် / မချိတ်ရသေးရင် “Storage မှာ မတွေ့ပါ” ဆိုတဲ့ စာပဲ ပြမယ်။
- အဟောင်း base64 တန်ဖိုး (`data:` နဲ့ စတာ) ကျန်နေရင် render မလုပ်တော့ဘူး။

### ၅။ RLS SQL ပါဝင်တယ်

- `emerd-rls.sql` မှာ `users`, `orders`, `notifications` table တွေမှာ RLS ဖွင့်ပြီး policy တွေ ရေးထားတယ်။
- **အရေးကြီးတဲ့ အချက်:** အခု app က profile id ကို `shop_...` / `biker_...` ဆိုတဲ့ custom id သုံးထားတယ်၊ `auth.uid()` မဟုတ်ဘူး။ ဒါကြောင့် SQL မှာ `users.auth_user_id` column အသစ် ထည့်ပြီး profile တစ်ခုချင်းစီကို သူ့ရဲ့ Auth user နဲ့ ချိတ်ဖို့ ညွှန်ထားတယ်။ မချိတ်ရသေးတဲ့ profile က data ဘာမှ မြင်ရမှာ မဟုတ်ဘူး (တမင်သက်သက် fail closed လုပ်ထားတာ)။
- `is_verified`, `tier`, `is_suspended`, `sub_expiry`, `walletBalance` စတဲ့ အရေးကြီး field တွေကို browser ကနေ သာမန် user က ပြောင်းလို့မရအောင် trigger တစ်ခု ပါဝင်တယ်။ Admin အလုပ်တွေကို Edge Function (service-role key သုံး) ကနေပဲ လုပ်ရမယ်။ Service-role key ကို HTML ဖိုင်ထဲ ဘယ်တော့မှ မထည့်ပါနဲ့ — ဒီဖိုင်ထဲမှာလည်း မပါဘူး။

## ကိုယ်တိုင် လုပ်ရမယ့် အလုပ်တွေ (Supabase Dashboard မှာ)

ဒီအပိုင်းတွေက code နဲ့ အလိုအလျောက် ပြင်လို့မရဘူး၊ Dashboard ထဲမှာ ကိုယ်တိုင် လုပ်ရမယ်။

1. **RLS ဖွင့်ပြီး SQL run ပါ**
   - Supabase Dashboard → SQL Editor → `emerd-rls.sql` ထဲက အကြောင်းအရာကို ကူးထည့်ပြီး Run ပါ။
   - အရင် `users.auth_user_id` column ထည့်တဲ့ အပိုင်းနဲ့ policy တွေ run ပါ။
   - ပြီးရင် SQL ဖိုင်ထဲက Section 2 က SELECT ကို အရင် run ပြီး profile နဲ့ Auth user email ကိုက်မကိုက် လက်နဲ့ စစ်ပါ။ မှန်မှ UPDATE နဲ့ ချိတ်ပါ။ Email တူတဲ့ profile ၂ ခု ရှိရင် အလိုအလျောက် မချိတ်ပါနဲ့။

2. **Demo user တွေ ဖျက်ပါ**
   - Supabase `users` table ထဲက demo / seed profile တွေကို ဖျက်ပါ။ သူတို့အတွက် Auth user ဖန်တီးထားရင်လည်း Authentication → Users ထဲက ဖျက်ပါ။
   - Browser ရဲ့ localStorage ထဲမှာ demo data ကျန်နေရင် app ကို ဖွင့်ပြီး logout လုပ်တာ၊ ဒါမှမဟုတ် browser data ရှင်းတာ လုပ်ပါ။

3. **Private `kyc` bucket ဖန်တီးပါ**
   - Storage → Create bucket → နာမည် `kyc` → **Private** ရွေးပါ။ Public မလုပ်ပါနဲ့။
   - ပြီးရင် `emerd-rls.sql` ထဲက Section 8 က Storage policy တွေကို run ပါ။ Bucket မဖန်တီးရသေးရင် KYC upload က အလုပ်မလုပ်ဘူး၊ app က “bucket ဖန်တီးပါ” ဆိုတဲ့ error ပြမယ်။

4. **Email OTP ဖွင့်ပါ**
   - Authentication → Providers → Email → **Enable Email OTP** ကို ဖွင့်ပါ။ ဒါမှ အကောင့်အသစ် ဖွင့်တဲ့အခါ OTP ပို့လို့ရမယ်။
   - Email template / sender လိုအပ်ရင် Supabase ရဲ့ Email setting မှာ စစ်ပါ။

5. **EmailJS key ကို rotate လုပ်ပါ**
   - မူရင်းဖိုင်ထဲမှာ ပါခဲ့တဲ့ EmailJS key က ဖိုင်နဲ့အတူ ပေါက်ကြားခဲ့ပြီးသား ဖြစ်နိုင်တယ်။ EmailJS Dashboard မှာ အဲဒီ key ကို revoke / rotate လုပ်ပါ။ ပြင်ထားတဲ့ version မှာ EmailJS ကို လုံးဝ မသုံးတော့ဘူး။

## စမ်းသပ်နည်း

1. `emerd-fixed.html` ကို browser (Chrome / Safari) မှာ ဖွင့်ပါ။ Internet ရှိဖို့ လိုတယ် (Supabase, Leaflet, OSRM သုံးထားလို့ပါ)။
2. အကောင့်အသစ် ဖွင့်ကြည့်ပါ:
   - Shop / Biker ရွေးပါ၊ NRC နဲ့ Selfie ဓာတ်ပုံ တင်ပါ၊ Gmail ထည့်ပြီး “OTP ပို့မည်” နှိပ်ပါ။
   - Gmail Inbox / Spam ထဲက 6-digit code ကို ထည့်ပါ။ Code ကို screen ပေါ်မှာ ပြမယ် မဟုတ်ဘူး — Gmail ထဲမှာပဲ ကြည့်ရမယ်။
   - စကားဝှက် ထားပြီး အကောင့်ဖွင့်ပါ။ KYC ဓာတ်ပုံတွေ Storage `kyc` bucket ထဲ ရောက်မရောက် Dashboard မှာ စစ်ပါ။
3. Login ဝင်ကြည့်ပါ — Supabase Auth နဲ့ပဲ ဝင်လို့ရတယ်။ Demo အကောင့် မရှိတော့ဘူး။
4. XSS စမ်းပါ — ဆိုင်နာမည်မှာ `<img src=x onerror=alert(1)>` လို့ ထည့်ကြည့်ပါ။ စာသားအဖြစ်ပဲ ပြရမယ်၊ alert ပေါ်မလာရဘူး။
5. RLS စမ်းပါ — Shop အကောင့်နဲ့ ဝင်ပြီး ကိုယ့်အော်ဒါပဲ မြင်ရလား စစ်ပါ။ Logout လုပ်ပြီး data ဘာမှ မပေါ်ဘူးလား စစ်ပါ။
6. Admin KYC စမ်းပါ — Admin အကောင့်နဲ့ ဝင်ပြီး user detail ဖွင့်ကြည့်ပါ။ KYC ဓာတ်ပုံက signed URL နဲ့ ပေါ်ရမယ်။ Bucket မရှိရင် fallback စာပဲ ပေါ်မယ်။

## မပြင်ရသေးတာတွေ (သိထားဖို့)

- Biker ၂ ယောက် အော်ဒါတစ်ခုတည်း တစ်ပြိုင်တည်း လက်ခံတဲ့ race၊ wallet / subscription ကို server ဘက်မှာ တစ်နေရာတည်းက တွက်တာ၊ fee ကို server မှာ ပြန်စစ်တာ — ဒါတွေက ဒီ version မှာ မပါသေးဘူး။ နောက်အဆင့်မှာ Edge Function / Postgres function နဲ့ လုပ်ဖို့ လိုတယ်။
- Login flow ထဲမှာ `return` ပြီးနောက် ရောက်မလာတော့တဲ့ dead code အနည်းငယ် ကျန်နေသေးတယ်။ အလုပ်မလုပ်တဲ့ အပိုင်းဖြစ်လို့ အရေးမကြီးပေမဲ့ နောက်မှ ရှင်းတာ ကောင်းမယ်။
- Supabase ရဲ့ publishable key က HTML ဖိုင်ထဲမှာ ဆက်ရှိနေတယ်။ ဒါက Supabase ရဲ့ ပုံမှန် anon / publishable key ဖြစ်ပြီး RLS နဲ့အတူ သုံးဖို့ ဒီဇိုင်းလုပ်ထားတာပါ။ ဒါပေမဲ့ RLS မဖွင့်ဘဲ ဒီ key နဲ့ data ကို ကာကွယ်လို့မရဘူး — ဒါကြောင့် အပေါ်က အဆင့် ၁ ကို မဖြစ်မနေ လုပ်ပါ။
- မူရင်းဖိုင်ကို မထိထားဘူး။ ပြဿနာတက်ရင် မူရင်းဖိုင်ကို ပြန်သုံးလို့ရတယ်၊ ဒါပေမဲ့ production မှာ မူရင်းဖိုင်ကို မသုံးပါနဲ့။
