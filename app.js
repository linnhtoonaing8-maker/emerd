
(function(){
  var SUPABASE_URL = "https://ebwmktazweyxytpbbprt.supabase.co";
  var SUPABASE_KEY = "sb_publishable_Ub5LjpxtpDwFkW3m_nOo6A_Zbt2lt7I";
  var sb = null;
  var hasAuthSession = false;
  var recoveryMode = false;
  var showChangePass = false;
  var USER_COLS = "id,code_id,name,phone,email,role,shop_name,address,tier,completed_orders,cancel_count,is_verified,is_suspended,sub_expiry,created_at,auth_user_id,nrc_photo_path,selfie_photo_path,nrc_back_photo_path,hold_nrc_photo_path,rating,dob,nrc,vehicle,lat,lng,admin_note";
  function authRedirectUrl(){
    return window.location.origin + window.location.pathname + window.location.search;
  }
  function authErrText(err){
    var m = (err && (err.message || err.msg)) || "မအောင်မြင်ပါ";
    if(/invalid login credentials/i.test(m)) return "စကားဝှက် မှားနေပါသည်";
    if(/email not confirmed/i.test(m)) return "Gmail ထဲက Confirm link ကို အရင်နှိပ်ပါ။ Inbox နဲ့ Spam ကို စစ်ပါ။";
    if(/already registered|already been registered/i.test(m)) return "ဒီ Gmail နဲ့ အကောင့် ရှိပြီးသားဖြစ်ပါသည်";
    if(/at least 6|weak_password|weak password/i.test(m)) return "စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ";
    if(/redirect/i.test(m)) return "Reset link ကို ဒီစာမျက်နှာကို ပြန်မပို့နိုင်ပါ။ Supabase Dashboard → Authentication → URL Configuration မှာ ဒီ site လိပ်စာကို Redirect URLs ထဲ ထည့်ပါ။";
    if(/invalid/i.test(m) && /email/i.test(m)) return "တကယ့် Gmail လိပ်စာပဲ သုံးလို့ရပါသည်";
    if(/different from the old password/i.test(m)) return "Password \u1021\u101e\u1005\u103a\u1000 \u1021\u101f\u1031\u102c\u1004\u103a\u1038\u1014\u1032\u1037 \u1010\u1030\u1019\u1014\u1031\u101b\u1015\u102b \u2014 \u1010\u1001\u103c\u102c\u1038 password \u1011\u102c\u1038\u1015\u102b";
    return m;
  }
  try{
    if(window.supabase && window.supabase.createClient){
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      sb.auth.onAuthStateChange(function(event, session){
        hasAuthSession = !!(session && session.user);
        if(event==="PASSWORD_RECOVERY"){
          recoveryMode = true;
          showForgotPass = false;
          showChangePass = false;
          render();
        }
        if(event==="SIGNED_OUT") hasAuthSession = false;
      });
    }
  }catch(e){ console.log("Supabase init error", e); }

  async function clearStoredPassword(id){
    if(!sb || !id) return;
    try{ await sb.from("users").update({ password: null }).eq("id", id); }catch(e){}
    try{
      var us = users();
      var i = us.findIndex(function(x){ return x.id===id; });
      if(i>=0 && us[i].password){ delete us[i].password; saveUsers(us); }
    }catch(e){}
  }

  // Supabase helpers
  async function sbUsers(){
    var r = await sb.from("users").select(USER_COLS);
    return r.data || [];
  }
  // FIXED (C1): saves the full profile row. If the new columns do not exist
  // yet (emerd-audit-fixes.sql not run), it retries with only the original
  // columns, then with only the non-sensitive columns. Never throws —
  // returns true when the row was saved, false otherwise (and shows a
  // brief message on total failure).
  async function sbSaveUser(u){
    if(!sb) return false;
    var row = {
      id: u.id, code_id: u.codeId, name: u.name, phone: u.phone,
      email: u.email, role: u.role,
      shop_name: u.shopName, address: u.address, tier: u.tier,
      auth_user_id: u.authUserId || null,
      nrc_photo_path: u.nrcPhotoPath || null, selfie_photo_path: u.selfiePhotoPath || null,
      nrc_back_photo_path: u.nrcBackPhotoPath || null, hold_nrc_photo_path: u.holdNrcPhotoPath || null,
      completed_orders: u.completedOrders||0, cancel_count: u.cancelCount||0,
      is_verified: !!u.isVerified, is_suspended: !!u.isSuspended,
      sub_expiry: u.subExpiry||0,
      rating: (u.rating!=null?u.rating:5.0),
      dob: u.dob||null, nrc: u.nrc||null, vehicle: u.vehicle||null,
      lat: (u.lat!=null?u.lat:null), lng: (u.lng!=null?u.lng:null),
      admin_note: u.adminNote||null
    };
    try{
      var res = await sb.from("users").upsert(row);
      if(res && res.error){
        var legacy = {
          id: u.id, code_id: u.codeId, name: u.name, phone: u.phone,
          email: u.email, role: u.role,
          shop_name: u.shopName, address: u.address, tier: u.tier,
          auth_user_id: u.authUserId || null,
          nrc_photo_path: u.nrcPhotoPath || null, selfie_photo_path: u.selfiePhotoPath || null,
          completed_orders: u.completedOrders||0, cancel_count: u.cancelCount||0,
          is_verified: !!u.isVerified, is_suspended: !!u.isSuspended,
          sub_expiry: u.subExpiry||0
        };
        var res2 = await sb.from("users").upsert(legacy);
        if(res2 && res2.error){
          var safe = {
            id: u.id, code_id: u.codeId, name: u.name, phone: u.phone,
            email: u.email, role: u.role,
            shop_name: u.shopName, address: u.address,
            auth_user_id: u.authUserId || null,
            nrc_photo_path: u.nrcPhotoPath || null, selfie_photo_path: u.selfiePhotoPath || null,
            dob: u.dob||null, nrc: u.nrc||null, vehicle: u.vehicle||null,
            lat: (u.lat!=null?u.lat:null), lng: (u.lng!=null?u.lng:null),
            admin_note: u.adminNote||null
          };
          var res3 = await sb.from("users").upsert(safe);
          if(res3 && res3.error){ showMsg("Profile သိမ်းရာတွင် အမှားရှိနေသည်", true); return false; }
          return true;
        }
        return true;
      }
      return true;
    }catch(e){ showMsg("Profile သိမ်းရာတွင် အမှားရှိနေသည်", true); return false; }
  }
  async function sbOrders(){
    var r = await sb.from("orders").select("*").order("created_at",{ascending:false});
    return (r.data||[]).map(function(o){
      return {
        id:o.id, shopId:o.shop_id, shopName:o.shop_name, bikerId:o.biker_id,
        status:o.status, itemPrice:o.item_price, deliveryFee:o.delivery_fee,
        totalAmount:o.total_amount, pickupTownship:o.pickup_township,
        dropoffTownship:o.dropoff_township, pickupAddress:o.pickup_address,
        dropoffAddress:o.dropoff_address, customerName:o.customer_name,
        customerPhone:o.customer_phone
      };
    });
  }
  // FIXED (M5/M7): save the pins, shop phone/name, timestamps and proof
  // paths too, so another device sees them. Same try-full-then-fallback
  // pattern as sbSaveUser: if the new columns do not exist yet (SQL not
  // run), retry with the old column set. Returns true only if the row
  // actually reached Supabase.
  async function sbSaveOrder(o){
    if(!sb) return false;
    var row = {
      id:o.id, shop_id:o.shopId, shop_code_id:o.shopCodeId||null, shop_name:o.shopName,
      biker_id:o.bikerId||null, biker_code_id:o.bikerCodeId||null, biker_name:o.bikerName||null,
      status:o.status, item_price:o.itemPrice, delivery_fee:o.deliveryFee,
      total_amount:o.totalAmount, pickup_township:o.pickupTownship,
      dropoff_township:o.dropoffTownship, pickup_address:o.pickupAddress,
      dropoff_address:o.dropoffAddress, customer_name:o.customerName,
      customer_phone:o.customerPhone, distance_km:o.distanceKm||null,
      is_downtown:!!o.isDowntown,
      pu_lat:(o.puLat!=null?o.puLat:null), pu_lng:(o.puLng!=null?o.puLng:null),
      do_lat:(o.doLat!=null?o.doLat:null), do_lng:(o.doLng!=null?o.doLng:null),
      shop_phone:o.shopPhone||null, shop_owner_name:o.shopOwnerName||null,
      accepted_at:o.acceptedAt||null, picked_up_at:o.pickedUpAt||null,
      delivered_at:o.deliveredAt||null,
      pickup_photo_path:o.pickupPhotoPath||null, delivery_photo_path:o.deliveryPhotoPath||null,
      biker_lat:(o.bikerLat!=null?o.bikerLat:null), biker_lng:(o.bikerLng!=null?o.bikerLng:null),
      biker_loc_at:o.bikerLocAt||null,
      weight_kg:(o.weightKg!=null?o.weightKg:0), size:(o.size||null), weight_surcharge:(o.weightSurcharge||0),
      batch_code:(o.batchCode||null), batch_tier:(o.batchTier||null), batch_leg_no:(o.batchLegNo||null), batch_deadline:(o.batchDeadline||null)
    };
    try{
      var res = await sb.from("orders").upsert(row);
      if(res && res.error){
        var legacy = {
          id:o.id, shop_id:o.shopId, shop_name:o.shopName, biker_id:o.bikerId||null,
          status:o.status, item_price:o.itemPrice, delivery_fee:o.deliveryFee,
          total_amount:o.totalAmount, pickup_township:o.pickupTownship,
          dropoff_township:o.dropoffTownship, pickup_address:o.pickupAddress,
          dropoff_address:o.dropoffAddress, customer_name:o.customerName,
          customer_phone:o.customerPhone
        };
        var res2 = await sb.from("orders").upsert(legacy);
        if(res2 && res2.error) return false;
      }
      return true;
    }catch(e){ return false; }
  }

  // FIXED (Batch D, item 2): disputes + subscription requests now sync
  // to Supabase — they used to live only in this phone's localStorage,
  // so an admin on another device never saw them. Same upsert pattern
  // as sbSaveOrder; returns true only if the row reached Supabase. If
  // the tables do not exist yet (Part 3A not run), the upsert fails and
  // the caller keeps the local copy and warns instead of pretending.
  function mapDisputeRow(d){
    return {
      id:d.id, orderId:d.order_id||"", byId:d.by_id||"", byName:d.by_name||"",
      byRole:d.by_role||"", message:d.message||"", status:d.status||"open",
      createdAt:d.created_at||new Date().toISOString()
    };
  }
  async function sbSaveDispute(d){
    if(!sb) return false;
    try{
      var res = await sb.from("disputes").upsert({
        id:d.id, order_id:d.orderId||null, by_id:d.byId||null, by_name:d.byName||null,
        by_role:d.byRole||null, message:d.message||"", status:d.status||"open"
      });
      return !(res && res.error);
    }catch(e){ return false; }
  }
  function mapSubReqRow(r){
    return {
      id:r.id, bikerId:r.biker_id||"", bikerName:r.biker_name||"",
      codeId:r.code_id||"", amount:Number(r.amount)||0, last4:r.last4||"",
      days:Number(r.days)||0, status:r.status||"pending",
      createdAt:r.created_at||new Date().toISOString()
    };
  }
  async function sbSaveSubReq(r){
    if(!sb) return false;
    try{
      var res = await sb.from("subscription_requests").upsert({
        id:r.id, biker_id:r.bikerId||null, biker_name:r.bikerName||null,
        code_id:r.codeId||null, amount:r.amount||0, last4:r.last4||"",
        days:r.days||0, status:r.status||"pending"
      });
      return !(res && res.error);
    }catch(e){ return false; }
  }

  var rtChannel = null;
  function mapOrderRow(o){
    return {
      id:o.id, shopId:o.shop_id, shopCodeId:o.shop_code_id||"", shopName:o.shop_name,
      bikerId:o.biker_id||"", bikerCodeId:o.biker_code_id||"", bikerName:o.biker_name||"",
      status:o.status, itemPrice:Number(o.item_price)||0, deliveryFee:Number(o.delivery_fee)||0,
      totalAmount:Number(o.total_amount)||0, pickupTownship:o.pickup_township||"",
      dropoffTownship:o.dropoff_township||"", pickupAddress:o.pickup_address||"",
      dropoffAddress:o.dropoff_address||"", customerName:o.customer_name||"",
      customerPhone:o.customer_phone||"", distanceKm:Number(o.distance_km)||0,
      isDowntown:!!o.is_downtown, createdAt:o.created_at||new Date().toISOString(),
      puLat:(o.pu_lat==null?null:Number(o.pu_lat)), puLng:(o.pu_lng==null?null:Number(o.pu_lng)),
      doLat:(o.do_lat==null?null:Number(o.do_lat)), doLng:(o.do_lng==null?null:Number(o.do_lng)),
      shopPhone:o.shop_phone||"", shopOwnerName:o.shop_owner_name||"",
      acceptedAt:o.accepted_at||"", pickedUpAt:o.picked_up_at||"", deliveredAt:o.delivered_at||"",
      pickupPhotoPath:o.pickup_photo_path||"", deliveryPhotoPath:o.delivery_photo_path||"",
      bikerLat:(o.biker_lat==null?null:Number(o.biker_lat)), bikerLng:(o.biker_lng==null?null:Number(o.biker_lng)),
      bikerLocAt:o.biker_loc_at||"",
      weightKg:Number(o.weight_kg)||0, size:o.size||"", weightSurcharge:Number(o.weight_surcharge)||0,
      batchCode:o.batch_code||"", batchTier:Number(o.batch_tier)||0, batchLegNo:Number(o.batch_leg_no)||0, batchDeadline:o.batch_deadline||""
    };
  }
  // FIXED (M5): merge a remote order row over the local copy, but keep the
  // local value when the remote one is empty (a row created before the new
  // columns existed carries NULLs that must not wipe the local pins/phone).
  // A remote row exists, so the order reached Supabase — clear any unsynced
  // flag set when creation failed to push (M7).
  function mergeOrderRow(lo, so){
    var m = Object.assign({}, lo, so);
    if(m.puLat==null&&lo.puLat!=null)m.puLat=lo.puLat;
    if(m.puLng==null&&lo.puLng!=null)m.puLng=lo.puLng;
    if(m.doLat==null&&lo.doLat!=null)m.doLat=lo.doLat;
    if(m.doLng==null&&lo.doLng!=null)m.doLng=lo.doLng;
    if(!m.shopPhone&&lo.shopPhone)m.shopPhone=lo.shopPhone;
    if(!m.shopOwnerName&&lo.shopOwnerName)m.shopOwnerName=lo.shopOwnerName;
    if(!m.acceptedAt&&lo.acceptedAt)m.acceptedAt=lo.acceptedAt;
    if(!m.pickedUpAt&&lo.pickedUpAt)m.pickedUpAt=lo.pickedUpAt;
    if(!m.deliveredAt&&lo.deliveredAt)m.deliveredAt=lo.deliveredAt;
    if(!m.pickupPhotoPath&&lo.pickupPhotoPath)m.pickupPhotoPath=lo.pickupPhotoPath;
    if(!m.deliveryPhotoPath&&lo.deliveryPhotoPath)m.deliveryPhotoPath=lo.deliveryPhotoPath;
    if(!m.pickupPhoto&&lo.pickupPhoto)m.pickupPhoto=lo.pickupPhoto;
    if(!m.deliveryPhoto&&lo.deliveryPhoto)m.deliveryPhoto=lo.deliveryPhoto;
    if(m.bikerLat==null&&lo.bikerLat!=null)m.bikerLat=lo.bikerLat;
    if(m.bikerLng==null&&lo.bikerLng!=null)m.bikerLng=lo.bikerLng;
    if(!m.bikerLocAt&&lo.bikerLocAt)m.bikerLocAt=lo.bikerLocAt;
    delete m.unsynced;
    return m;
  }
  async function syncOrdersFromSupabase(){
    if(!sb)return;
    try{
      var r = await sb.from("orders").select("*").order("created_at",{ascending:false});
      if(!r.error && Array.isArray(r.data)){
        var mapped = r.data.map(mapOrderRow);
        var local = orders();
        // Merge Supabase orders with local-only fields (photos, lat/lng)
        var merged = mapped.map(function(so){
          var lo = local.find(function(x){return x.id===so.id});
          return lo ? mergeOrderRow(lo, so) : so;
        });
        local.forEach(function(lo){
          if(!merged.some(function(m){return m.id===lo.id})) merged.push(lo);
        });
        saveOrders(merged);
      }
    }catch(e){ console.log("Sync orders err", e); }
    // FIXED (Batch D, item 3): re-push anything that failed to upload
    // before — order creation marks it unsynced instead of pretending.
    retryUnsyncedOrders();
  }
  // FIXED (Batch D, item 2): pull disputes + subscription requests from
  // Supabase after login, merged remote-wins over the local cache (same
  // pattern as syncOrdersFromSupabase). Local-only rows are kept, and a
  // row that reached Supabase clears any unsynced flag.
  async function syncDisputesFromSupabase(){
    if(!sb)return;
    try{
      var r = await sb.from("disputes").select("*").order("created_at",{ascending:false});
      if(!r.error && Array.isArray(r.data)){
        var mapped = r.data.map(mapDisputeRow);
        var local = disputes();
        var merged = mapped.map(function(sd){
          var ld = local.find(function(x){return x.id===sd.id});
          if(!ld) return sd;
          var m = Object.assign({}, ld, sd);
          delete m.unsynced;
          return m;
        });
        local.forEach(function(ld){
          if(!merged.some(function(m){return m.id===ld.id})) merged.push(ld);
        });
        saveDisputes(merged);
      }
    }catch(e){ console.log("Sync disputes err", e); }
  }
  async function syncSubReqsFromSupabase(){
    if(!sb)return;
    try{
      var r = await sb.from("subscription_requests").select("*").order("created_at",{ascending:false});
      if(!r.error && Array.isArray(r.data)){
        var mapped = r.data.map(mapSubReqRow);
        var local = subReqs();
        var merged = mapped.map(function(sr){
          var lr = local.find(function(x){return x.id===sr.id});
          if(!lr) return sr;
          var m = Object.assign({}, lr, sr);
          delete m.unsynced;
          return m;
        });
        local.forEach(function(lr){
          if(!merged.some(function(m){return m.id===lr.id})) merged.push(lr);
        });
        saveSubReqs(merged);
      }
    }catch(e){ console.log("Sync subreqs err", e); }
  }
  // FIXED (Batch D, item 3): an order whose first push failed used to sit
  // with an unsynced badge forever — nothing ever re-pushed it. This
  // retries every unsynced order (and dispute / subscription request) via
  // the normal save helpers. Called at the end of syncOrdersFromSupabase
  // and once after login. A retry that still fails stays flagged and
  // silent — no error spam.
  async function retryUnsyncedOrders(){
    if(!sb) return;
    var os=orders(), changed=false;
    for(var i=0;i<os.length;i++){
      if(!os[i].unsynced) continue;
      try{ if(await sbSaveOrder(os[i])){ delete os[i].unsynced; changed=true; } }catch(e){}
    }
    if(changed) saveOrders(os);
    var ds=disputes(), dc=false;
    for(var j=0;j<ds.length;j++){
      if(!ds[j].unsynced) continue;
      try{ if(await sbSaveDispute(ds[j])){ delete ds[j].unsynced; dc=true; } }catch(e){}
    }
    if(dc) saveDisputes(ds);
    var rs=subReqs(), rc=false;
    for(var k=0;k<rs.length;k++){
      if(!rs[k].unsynced) continue;
      try{ if(await sbSaveSubReq(rs[k])){ delete rs[k].unsynced; rc=true; } }catch(e){}
    }
    if(rc) saveSubReqs(rs);
  }
  // FIXED: retry unsynced rows while the app stays open — previously the
  // retry only ran on login/sync, so a failed push sat flagged until the
  // next login. Now: re-push every 60s while online, and sync once
  // immediately when the browser reports the connection back.
  function initRetryWatch(){
    if(window.__emerdRetryWatch) return;
    window.__emerdRetryWatch = true;
    setInterval(function(){
      if(navigator.onLine === false) return;
      retryUnsyncedOrders();
    }, 60000);
    window.addEventListener("online", function(){
      syncOrdersFromSupabase();
    });
  }
  function mapUserRow(u){
    return {
      id: u.id, codeId: u.code_id || "", name: u.name || "", phone: u.phone || "",
      email: u.email || "", role: u.role || "shop",
      shopName: u.shop_name || "", address: u.address || "", tier: u.tier || "new",
      completedOrders: Number(u.completed_orders) || 0, cancelCount: Number(u.cancel_count) || 0,
      isVerified: !!u.is_verified, isSuspended: !!u.is_suspended,
      subExpiry: Number(u.sub_expiry) || 0,
      authUserId: u.auth_user_id || "",
      nrcPhotoPath: u.nrc_photo_path || "", selfiePhotoPath: u.selfie_photo_path || "", nrcBackPhotoPath: u.nrc_back_photo_path || "", holdNrcPhotoPath: u.hold_nrc_photo_path || "",
      nrcPhoto: u.nrc_photo_path || "", selfiePhoto: u.selfie_photo_path || "", nrcBackPhoto: u.nrc_back_photo_path || "", holdNrcPhoto: u.hold_nrc_photo_path || "",
      dob: u.dob || "", nrc: u.nrc || "", vehicle: u.vehicle || "",
      lat: (u.lat==null?null:Number(u.lat)), lng: (u.lng==null?null:Number(u.lng)),
      createdAt: u.created_at || "",
      rating: Number(u.rating) || 5.0, adminNote: u.admin_note || ""
    };
  }
  function adoptRow(row){
    var u = mapUserRow(row);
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
    render();
  }
  async function findProfileByEmail(email){
    var want = (email||"").trim().toLowerCase();
    if(!want || !sb) return [];
    var r = await sb.from("users").select(USER_COLS);
    return (r.data||[]).filter(function(x){ return (x.email||"").trim().toLowerCase()===want; });
  }
  async function syncUsersFromSupabase(){
    if(!sb)return;
    try{
      var r = await sb.from("users").select(USER_COLS);
      if(!r.error && Array.isArray(r.data)){
        var local = users();
        var mapped = r.data.map(function(row){
          var su = mapUserRow(row);
          var lu = local.find(function(x){return x.id===su.id});
          var merged = lu ? Object.assign({}, lu, su) : su;
          // FIXED (C1): the new columns were never saved before, so a remote row
          // may still carry defaults (0/""/null) while this device holds the real
          // value (e.g. a newer local edit). Keep the local value when the remote
          // one is empty, until the next push saves it to Supabase.
          if(lu){
            if(!su.dob&&lu.dob)merged.dob=lu.dob;
            if(!su.nrc&&lu.nrc)merged.nrc=lu.nrc;
            if(!su.vehicle&&lu.vehicle)merged.vehicle=lu.vehicle;
            if(su.lat==null&&lu.lat!=null)merged.lat=lu.lat;
            if(su.lng==null&&lu.lng!=null)merged.lng=lu.lng;
            if(!su.adminNote&&lu.adminNote)merged.adminNote=lu.adminNote;
          }
          delete merged.password;
          return merged;
        });
        local.forEach(function(lu){
          if(!mapped.some(function(m){return m.id===lu.id})){
            delete lu.password;
            mapped.push(lu);
          }
        });
        saveUsers(mapped);
      }
    }catch(e){ console.log("Sync users err", e); }
  }
  async function syncNotifsFromSupabase(){
    if(!sb)return;
    try{
      var r = await sb.from("notifications").select("*").order("created_at",{ascending:false}).limit(50);
      if(!r.error && Array.isArray(r.data)){
        var mapped = r.data.map(function(n){
          return {
            id:String(n.id), role:n.role||"biker", title:n.title||"", body:n.body||"",
            orderId:n.order_id||"", read:!!n.read, createdAt:n.created_at||new Date().toISOString()
          };
        });
        if(mapped.length>0) saveNotifs(mapped);
      }
    }catch(e){ console.log("Sync notifs err", e); }
  }
  function initRealtime(){
    if(!sb || rtChannel)return;
    try{
      rtChannel = sb.channel("emerd-live-channel")
        .on("postgres_changes", {event:"*", schema:"public", table:"orders"}, function(payload){
          if(payload.eventType==="DELETE" && payload.old){
            var os = orders().filter(function(x){return x.id!==payload.old.id});
            saveOrders(os);
          }else if(payload.new){
            var incoming = mapOrderRow(payload.new);
            var os2 = orders();
            var idx = os2.findIndex(function(x){return x.id===incoming.id});
            if(idx>=0) os2[idx] = mergeOrderRow(os2[idx], incoming);
            else os2.unshift(incoming);
            saveOrders(os2);
          }
          if(trackOrderId){
            var tOrd=orders().find(function(x){return x.id===trackOrderId});
            if(tOrd)updateTrackMarker(tOrd);
          }else if(cur()&&cur().role==="admin"&&adminTab==="livemap"&&document.getElementById("adminLiveMapBox")){
            updateAdminLiveMap(false);
          }else if(!proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
        })
        .on("postgres_changes", {event:"INSERT", schema:"public", table:"notifications"}, function(payload){
          if(payload.new){
            var n = payload.new;
            var ns = notifs();
            if(!ns.some(function(x){return String(x.id)===String(n.id)})){
              ns.unshift({
                id:String(n.id), role:n.role||"biker", title:n.title||"အကြောင်းကြားချက်",
                body:n.body||"", orderId:n.order_id||"", read:false,
                createdAt:n.created_at||new Date().toISOString()
              });
              saveNotifs(ns.slice(0,50));
              var u = cur();
              if(u && u.role===n.role){
                showMsg("🔔 " + (n.title||"") + ": " + (n.body||""));
              }
            }
          }
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"users"}, function(payload){
          if(payload.new){
            syncUsersFromSupabase().then(function(){
              if(!proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
            }).catch(function(){});
          }
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"disputes"}, function(payload){
          if(payload.new){
            syncDisputesFromSupabase().then(function(){
              if(!proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
            }).catch(function(){});
          }
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"subscription_requests"}, function(payload){
          if(payload.new){
            syncSubReqsFromSupabase().then(function(){
              if(!proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
            }).catch(function(){});
          }
        })
        .subscribe();
    }catch(e){ console.log("Realtime subscribe error", e); }
  }

  var MEM={};
  function getStore(k){try{var v=window.localStorage.getItem(k);if(v!==null)return v;}catch(e){}return MEM.hasOwnProperty(k)?MEM[k]:null;}
  function setStore(k,v){MEM[k]=v;try{window.localStorage.setItem(k,v);}catch(e){}}
  function delStore(k){delete MEM[k];try{window.localStorage.removeItem(k);}catch(e){}}

  var NOW=Date.now(),DAY=86400000;
  // FIXED: Demo/seed accounts removed. No plain-text demo users, passwords, NRC or phones in this file.
  // Real users are created only through Supabase Auth. seed() below seeds empty arrays.
  var SEED=[];

  var TS_DATA=[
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

  var msg="",isErr=false,showNotif=false,authMode="login",showTerms=false,showRateCard=false,rateCardTab="same",rateCardOrigin="လှိုင်သာယာ",shopTab="list",bikerTab="available",adminTab="orders";
  var shopSearch="",bikerSearch="";
  var pgOrders=1,pgShops=1,pgBikers=1;var PAGE_SIZE=10;
  var shopFilter="all",bikerFilter="all";
  var detailUserId=null;
  var pinMode="dropoff";
  var mapInst=null,puMarker=null,doMarker=null,routeLine=null;
  // Location (live tracking + route view + shop auto-GPS).
  var trackOrderId=null,routeOrderId=null;
  var trackMapInst=null,trackBikerMarker=null,trackMapFor=null,trackRouteLine=null;
  var routeMapInst=null,routeBikerMarker=null,routeMapFor=null,routeLine2=null;
  var adminLiveMapInst=null,adminLiveMarkers={};
  var liveWatchId=null,liveLoc=null,livePushTimer=null,livePushPaused=false,lastPushAt=0,lastPushLatLng=null;
  var formAutoGpsDone=false,formGpsNote="";


  // FIXED (M1): OTP resend-cooldown state must live at module scope. It used
  // to be declared inside bind(), so every render() reset it to false/0 and
  // the 30s resend cooldown could be bypassed.
  var otpSending=false, otpCooldownSec=0, otpCooldownTimer=null;

  var btnCooldown=false;
  function withCooldown(fn, ms){
    ms=ms||1200;
    return function(){
      if(btnCooldown)return;
      btnCooldown=true;
      var self=this;
      var args=arguments;
      setTimeout(function(){btnCooldown=false;}, ms);
      return fn.apply(self, args);
    };
  }
  var proofModal=null;
  var viewPhotoUrl=null;
  // FIXED (photo viewer): signed URLs used to live only on the img elements
  // (data-src, set asynchronously after each render). A tap in the gap
  // between a re-render and the async resolve read an empty data-src, so no
  // viewer opened and the thumbnails stayed blank. Cache them here (valid
  // 50 min; Supabase signs them for 60 min) so re-renders refill thumbnails
  // instantly and taps always have a URL to open.
  var kycUrlCache={};
  function cachedSignedUrl(path){var e=kycUrlCache[path];if(e&&Date.now()-e.ts<3000000)return e.url;return null;}
  function storeSignedUrl(path,url){kycUrlCache[path]={url:url,ts:Date.now()};}
  var showForgotPass=false;
  var forgotOtpSent="";
  var forgotPhone="";
  var forgotEmail="";
  var forgotOtpInput="";
  var forgotNewPass="";
  var forgotOtpStatus="";
  var forgotOtpSentTo="";

  var reg={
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

  var defaultForm={
    itemPrice:20000,distanceKm:2.2,isDowntown:false,weightKg:0,size:"သေး",
    pickupAddress:"",pickupTownship:"ဗဟန်း",puLat:16.8170,puLng:96.1560,
    dropoffAddress:"",dropoffTownship:"တာမွေ",doLat:16.8110,doLng:96.1740,
    customerName:"",customerPhone:""
  };
  var form=JSON.parse(JSON.stringify(defaultForm));
  // Bulk tier (Part 11 / #4): shop bulk batches, 5 or 10 legs.
  // Decided 2026-12-05: per-stop fee (#19), no PIN (#17), township
  // only + name/phone in the form, full address on the voucher (#18),
  // cutoff 14:00 + 2-day deadline (#12/#13), 20 kg bike cap (#16).
  var bulkTier=5, bulkOrigin="";
  function bulkEmptyLeg(){return {price:0,kg:0,size:"\u101e\u1031\u1038",dest:"",cn:"",cp:""};}
  var bulkLegs=[bulkEmptyLeg(),bulkEmptyLeg(),bulkEmptyLeg(),bulkEmptyLeg(),bulkEmptyLeg()];
  function bulkResizeLegs(){while(bulkLegs.length<bulkTier)bulkLegs.push(bulkEmptyLeg());while(bulkLegs.length>bulkTier)bulkLegs.pop();}
  function bulkStopFee(o,d,tier){var f=bulkFee5(o,d);if(tier===10&&o.name!==d.name)f-=500;return f;}
  function bulkTsByName(n){return TS_DATA.find(function(t){return t.name===n})||TS_DATA[0];}
  function bulkCollectInfo(){var now=new Date();var collect=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(now.getHours()>=14)collect.setDate(collect.getDate()+1);var dl=new Date(collect);dl.setDate(dl.getDate()+2);return {collect:collect,deadline:dl,today:now.getHours()<14};}
  function bulkDateISO(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
  function isBulkLeg(o){return !!o.batchCode;}
  function shopGroups(list){
    var groups=[],byCode={};
    list.forEach(function(o){
      if(o.batchCode){
        var g=byCode[o.batchCode];
        if(!g){g={kind:"bulk",code:o.batchCode,tier:o.batchTier||5,legs:[],deadline:o.batchDeadline||""};byCode[o.batchCode]=g;groups.push(g);}
        g.legs.push(o);
        if(o.batchTier)g.tier=o.batchTier;
        if(o.batchDeadline)g.deadline=o.batchDeadline;
      }else groups.push({kind:"same",order:o});
    });
    groups.forEach(function(g){if(g.kind==="bulk")g.legs.sort(function(a,b){return (a.batchLegNo||0)-(b.batchLegNo||0);});});
    return groups;
  }
  function bulkDoneCount(legs){return legs.filter(function(l){return l.status==="delivered";}).length;}
  function bulkGroupActive(g){return g.kind==="bulk"&&g.legs.some(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";});}
  function bulkGroupStatus(g){
    if(g.kind!=="bulk")return "";
    var d=bulkDoneCount(g.legs);
    if(d===g.legs.length)return "delivered";
    if(g.legs.some(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";}))return "picked_up";
    if(g.legs.every(function(l){return l.status==="cancelled";}))return "cancelled";
    return "pending";
  }
  var shopOrderFilter="all";
  var adminExpandedBatch=null;
  // In-app confirm (replaces native confirm()): native dialogs never
  // surface in some browsers/automation, silently cancelling the action.
  // This modal uses the same .modal-backdrop/.modal-card pattern as the
  // terms modal, so it works everywhere (fix2, 2026-12-05).
  var confirmMsg="", confirmCb=null;
  function askConfirm(msg,cb){confirmMsg=msg;confirmCb=cb;render();}
  function rConfirmModal(){
    if(!confirmCb)return "";
    return '<div class="modal-backdrop" id="confirmBackdrop" style="z-index:3000"><div class="modal-card">'+
      '<h2 style="font-weight:700;margin-bottom:10px">အတည်ပြုပါ</h2>'+
      '<p style="font-size:14px;line-height:1.8;color:#374151;white-space:pre-line">'+escapeHtml(confirmMsg)+'</p>'+
      '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-green" id="confirmYes" style="flex:1">အတည်ပြုမည်</button><button class="btn btn-gray" id="confirmNo" style="flex:1">မလုပ်သေးဘူး</button></div>'+
      '</div></div>';
  }
  function bulkTotalKg(g){return g.legs.reduce(function(a,l){return a+Number(l.weightKg||0);},0);}
  function bulkCarNeeded(g){return bulkTotalKg(g)>20||g.legs.some(function(l){return l.size==="ကြီး";});}

  function L(k,f){try{var v=getStore(k);return v?JSON.parse(v):f}catch(e){return f}}
  var __saveWarnAt=0;
  // FIXED (M8): S() used to swallow storage failures silently — a few proof
  // photos could fill the ~5 MB localStorage quota and the status change
  // would silently fail to persist. Now it returns success and warns the
  // user (throttled to once per 10s) instead of failing quietly.
  function S(k,d){try{setStore(k,JSON.stringify(d));return true;}catch(e){console.log("EmerD save failed:",k,e);var now=Date.now();if(now-__saveWarnAt>10000){__saveWarnAt=now;showMsg("⚠️ ဖုန်းထဲမှာ မသိမ်းနိုင်ပါ (memory ပြည့်နေနိုင်သည်)",true);}return false;}}



  function disputes(){return L("yd6_disp",[])}
  function saveDisputes(d){S("yd6_disp",d)}
  function notifs(){return L("yd6_n",[])}
  function saveNotifs(n){S("yd6_n",n)}
  function addNotif(role, title, body, orderId){
    var nid="N"+Date.now();
    var ns=notifs();
    ns.unshift({id:nid,role:role,title:title,body:body,orderId:orderId||"",read:false,createdAt:new Date().toISOString()});
    if(ns.length>50)ns=ns.slice(0,50);
    saveNotifs(ns);
    if(sb){
      // FIXED (M7): a failed notification push used to vanish silently. It
      // is still a non-critical side effect (no user-facing alert), but the
      // failure is now logged instead of swallowed.
      sb.from("notifications").insert({
        id:nid, role:role, title:title, body:body, order_id:orderId||"", read:false
      }).then(function(res){ if(res&&res.error)console.log("Notif push failed:",res.error); }).catch(function(e){ console.log("Notif push failed:",e); });
    }
    if(window.Notification && Notification.permission==="granted"){
      try{new Notification(title,{body:body});}catch(e){}
    }
  }
  function unreadCount(role){
    return notifs().filter(function(n){return n.role===role && !n.read}).length;
  }
  function subReqs(){return L("yd6_sr",[])}
  function saveSubReqs(r){S("yd6_sr",r)}
  function seed(){if(!getStore("yd6_u"))S("yd6_u",SEED);if(!getStore("yd6_o"))S("yd6_o",[]);if(!getStore("yd6_t"))S("yd6_t",[]);if(!getStore("yd6_sr"))S("yd6_sr",[])}
  function users(){seed();return L("yd6_u",SEED)}
  function saveUsers(u){S("yd6_u",u)}
  function orders(){seed();return L("yd6_o",[])}
  function saveOrders(o){S("yd6_o",o)}
  // Wallet removed: the transaction helpers are deleted — every
  // transaction type belonged to the wallet system.
  function cur(){var r=getStore("yd6_c");if(!r)return null;try{var id=JSON.parse(r).id;return users().find(function(u){return u.id===id})||null}catch(e){return null}}
  function setCur(u){if(u)setStore("yd6_c",JSON.stringify({id:u.id}));else delStore("yd6_c")}

  function nextCodeId(role,allUsers){
    var prefix=(role==="shop")?"SHP-":"BKR-";
    var maxNum=0;
    allUsers.forEach(function(u){
      if(u.codeId&&u.codeId.indexOf(prefix)===0){
        var num=parseInt(u.codeId.slice(prefix.length),10);
        if(!isNaN(num)&&num>maxNum)maxNum=num;
      }
    });
    var next=maxNum+1;
    return prefix+String(next).padStart(3,"0");
  }

  // FIXED (N3): short random suffix so ids created in the same millisecond
  // cannot collide. Always 4 chars (padded) — Math.random().toString(36)
  // can otherwise be shorter than 4 chars.
  function randSuffix(){ return (Math.random().toString(36)+"0000").slice(2,6); }

  function calcRoadKm(lat1,lon1,lat2,lon2){
    var R=6371,dLat=(lat2-lat1)*Math.PI/180,dLon=(lon2-lon1)*Math.PI/180;
    var a=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)*Math.sin(dLon/2);
    var c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    var straight=R*c;
    return Math.max(0.5,Math.round(straight*1.25*10)/10);
  }

  function nearestTownship(lat,lng){
    var best=TS_DATA[0],minD=999999;
    TS_DATA.forEach(function(t){
      var d=(t.lat-lat)*(t.lat-lat)+(t.lng-lng)*(t.lng-lng);
      if(d<minD){minD=d;best=t;}
    });
    return best;
  }

  function fee(km,dt){var f=4000;if(km>2.5)f+=Math.ceil(km-2.5)*500;return f}
  function sl(s){return{pending:"စောင့်ဆိုင်းဆဲ",accepted:"လက်ခံပြီး",arrived_shop:"ဆိုင်ရောက်",picked_up:"ပစ္စည်းယူပြီး",delivered:"ပို့ပြီး",returned:"ပစ္စည်းပြန်အမ်းပြီး",cancelled:"ပယ်ဖျက်ပြီး"}[s]||s}
  // FIXED (XSS): escape every user-controlled value before it is put into innerHTML.
  function escapeHtml(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  // FIXED (KYC): upload a KYC photo to the private 'kyc' Storage bucket and return only the storage path.
  // Never store a base64 data URL in localStorage or in the users table.
  async function uploadKycPhoto(file, userId, kind){
    if(!file||!sb) throw new Error("KYC Storage မချိတ်ရသေးပါ");
    var ext=(file.name&&file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
    var path=userId+"/"+kind+"-"+Date.now()+"."+ext;
    var up=await sb.storage.from("kyc").upload(path, file, {cacheControl:"3600", upsert:false, contentType:file.type||"image/jpeg"});
    if(up.error) throw new Error(up.error.message||"KYC upload မအောင်မြင်ပါ");
    return path;
  }
  // FIXED (KYC): resolve storage paths to short-lived signed URLs after render.
  async function resolveKycPhotos(){
    if(!sb) return;
    var imgs=document.querySelectorAll("img.kyc-photo[data-path]");
    for(var i=0;i<imgs.length;i++){
      (function(img){
        var path=img.getAttribute("data-path");
        if(!path) return;
        var cached=cachedSignedUrl(path);
        if(cached){ img.src=cached; img.setAttribute("data-src",cached); return; }
        sb.storage.from("kyc").createSignedUrl(path, 3600).then(function(res){
          if(res.data&&res.data.signedUrl){ storeSignedUrl(path,res.data.signedUrl); img.src=res.data.signedUrl; img.setAttribute("data-src",res.data.signedUrl); }
        }).catch(function(){});
      })(imgs[i]);
    }
  }
  // FIXED (M8): proof photos go to the private 'kyc' Storage bucket (same
  // authenticated-only insert policy as KYC photos) under proofs/<orderId>/,
  // and only the path is stored on the order. Signed URLs are resolved by
  // resolveProofPhotos() after render, exactly like KYC photos.
  function dataUrlToBlob(dataUrl){
    var parts=String(dataUrl).split(",");
    var mime=(parts[0].match(/:(.*?);/)||[])[1]||"image/jpeg";
    var bin=atob(parts[1]||"");
    var len=bin.length, arr=new Uint8Array(len);
    for(var i=0;i<len;i++)arr[i]=bin.charCodeAt(i);
    return new Blob([arr],{type:mime});
  }
  async function uploadProofPhoto(blob, orderId, kind){
    if(!sb) throw new Error("Storage မချိတ်ရသေးပါ");
    var ext="jpg";
    var m=blob&&blob.type?/^image\/([a-z0-9]+)/i.exec(blob.type):null;
    if(m)ext=(m[1].toLowerCase().replace(/[^a-z0-9]/g,""))||"jpg";
    var path="proofs/"+orderId+"/"+kind+"-"+Date.now()+"."+ext;
    var up=await sb.storage.from("kyc").upload(path, blob, {cacheControl:"3600", upsert:false, contentType:(blob&&blob.type)||"image/jpeg"});
    if(up.error) throw new Error(up.error.message||"Proof upload မအောင်မြင်ပါ");
    return path;
  }
  // Upload a proof photo (base64 data URL) to Storage. Returns
  // {path,url} on success, {path:null} on failure (caller keeps the local
  // base64 as a fallback). Upload failure never blocks the status change.
  // If the value is already a URL (old data), it is returned as-is.
  async function storeProofPhoto(o, kind, photoDataUrl){
    if(!photoDataUrl) return {path:null};
    if(String(photoDataUrl).indexOf("data:")!==0) return {path:null, url:photoDataUrl, alreadyUrl:true};
    if(!sb) return {path:null};
    try{
      var path=await uploadProofPhoto(dataUrlToBlob(photoDataUrl), o.id, kind);
      var url=null;
      try{
        var s=await sb.storage.from("kyc").createSignedUrl(path, 3600);
        if(s.data&&s.data.signedUrl)url=s.data.signedUrl;
      }catch(e){}
      return {path:path, url:url};
    }catch(e){ console.log("Proof upload failed:",e); return {path:null}; }
  }
  // FIXED (M8): mirror of resolveKycPhotos() for proof photos.
  async function resolveProofPhotos(){
    if(!sb) return;
    var imgs=document.querySelectorAll("img.proof-photo[data-path]");
    for(var i=0;i<imgs.length;i++){
      (function(img){
        var path=img.getAttribute("data-path");
        if(!path) return;
        var cached=cachedSignedUrl(path);
        if(cached){ img.src=cached; img.setAttribute("data-src",cached); return; }
        sb.storage.from("kyc").createSignedUrl(path, 3600).then(function(res){
          if(res.data&&res.data.signedUrl){ storeSignedUrl(path,res.data.signedUrl); img.src=res.data.signedUrl; img.setAttribute("data-src",res.data.signedUrl); }
        }).catch(function(){});
      })(imgs[i]);
    }
  }
  function n(x){return Number(x).toLocaleString()}
  function showMsg(m,err){msg=m;isErr=!!err;window.__lastEmerdMsg=msg;window.__lastEmerdErr=isErr;render();setTimeout(()=>{const el=document.querySelector(".msg,.alert,.err,.toast,[id*=msg]");if(el)el.scrollIntoView({behavior:"smooth",block:"center"});else window.scrollTo({top:0,behavior:"smooth"});},50);setTimeout(function(){msg="";isErr=false;render()},3500)}

  function cancelRate(u){
    var total=(u.completedOrders||0)+(u.cancelCount||0);
    if(total===0)return 0;
    return Math.round(((u.cancelCount||0)/total)*100);
  }
  function canAcceptOrder(u){
    return cancelRate(u)<20;
  }
  // Trial + plans: every biker gets 14 days free from account creation.
  // New accounts get subExpiry set to the trial end at registration;
  // older accounts whose subExpiry is still 0 get the trial from their
  // created_at. A paid subscription (subExpiry beyond the trial) is
  // never shortened by the trial. Plans: 7 days = 5,000 kyat,
  // 30 days = 15,000 kyat.
  function trialUntil(u){return (u.createdAt?new Date(u.createdAt).getTime():0)+14*DAY;}
  function subEndTs(u){return Math.max(u.subExpiry||0,trialUntil(u));}
  function isSubActive(u){return subEndTs(u)>Date.now()}
  function onTrial(u){return isSubActive(u)&&(u.subExpiry||0)<=trialUntil(u)+DAY;}
  function trialDaysLeft(u){return Math.max(0,Math.ceil((subEndTs(u)-Date.now())/DAY));}
  function subLabel(u){
    if(!isSubActive(u))return "\u26a0\ufe0f Expired";
    if(onTrial(u))return "\ud83c\udf81 \u1021\u1001\u1019\u1005\u1039\u1000\u103a \u1005\u1005\u1039\u1019\u1030\u1038\u101e\u100a\u103a\u100a\u1031\u1014\u100a\u103a\u1015\u1039\u100a\u103a — "+trialDaysLeft(u)+" \u101b\u1000\u103a \u1000\u103b\u1014\u103a\u1015\u102b\u1006\u103a\u1015\u102b ("+fmtDate(subEndTs(u))+")";
    return "\u2705 Active ("+fmtDate(subEndTs(u))+")";
  }
  function fmtDate(ts){if(!ts)return"-";var d=new Date(ts);return d.toLocaleDateString("en-GB")}
  // Wallet removed: the available-balance helper is deleted — shop side is direct cash only.

  function compressImage(file,maxDim,quality,cb){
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

  async function applyOrderStatus(oid,ns,photoDataUrl,extra){
    var u=cur(),os=orders(),o=os.find(function(x){return x.id===oid});
    if(!o)return false;
    var photoWarn=false;
    o.status=ns;
    if(ns==="picked_up"){
      o.pickedUpAt=new Date().toISOString();
      if(photoDataUrl){
        var pp=await storeProofPhoto(o,"pickup",photoDataUrl);
        if(pp.path){ o.pickupPhotoPath=pp.path; if(pp.url)o.pickupPhoto=pp.url; }
        else if(pp.alreadyUrl){ o.pickupPhoto=pp.url; }
        else { o.pickupPhoto=photoDataUrl; photoWarn=true; }
      }
      // Wallet removed: no in-app lock any more. The biker still prepays
      // the shop IN PERSON at pickup (cash rule), but the app no longer
      // tracks it as a locked balance.
    }
    if(ns==="delivered"){
      o.deliveredAt=new Date().toISOString();
      if(photoDataUrl){
        var dp=await storeProofPhoto(o,"delivery",photoDataUrl);
        if(dp.path){ o.deliveryPhotoPath=dp.path; if(dp.url)o.deliveryPhoto=dp.url; }
        else if(dp.alreadyUrl){ o.deliveryPhoto=dp.url; }
        else { o.deliveryPhoto=photoDataUrl; photoWarn=true; }
      }
      var us=users();var i=us.findIndex(function(x){return x.id===u.id});us[i]=u;
      var si=us.findIndex(function(x){return x.id===o.shopId});
      if(si>=0){us[si].completedOrders=(us[si].completedOrders||0)+1;if(us[si].completedOrders>=5&&us[si].tier==="new")us[si].tier="trusted"}
      saveUsers(us);
      // The shop's completed-orders/tier bump goes via the bump_shop_completed RPC below —
      // RLS does not let a biker update the shop's row directly.
      setCur(u);
    }
    saveOrders(os);
    // Button fix (2026-12-04): show the new status at once from the
    // phone's own data — do not wait for the Supabase round-trip (1-3 s
    // on 4G), or the tap looks dead and the user taps again. The sync
    // below still runs; its error path is unchanged.
    render();
    if(sb){
      try{
        if(ns==="pending"&&extra&&extra.biker_id===null){
          // FIXED (C2): a release must clear biker_id too, but RLS forbids a biker
          // clearing their own biker_id, so it goes via the release_order RPC.
          var rr=await sb.rpc("release_order",{p_order_id:o.id});
          if(rr&&rr.error){
            if(/PGRST202|Could not find the function/i.test(rr.error.message||"")){
              // RPC not installed yet (SQL not run) — fall back to a plain status push.
              var fb=await sb.from("orders").update({status:ns}).eq("id",o.id);
              if(fb&&fb.error){ showMsg("Order ပြန်လွှတ်ရာတွင် အမှားရှိနေသည်",true); return false; }
            }else{ showMsg("Order ပြန်လွှတ်ရာတွင် အမှားရှိနေသည်",true); return false; }
          }else if(!rr||rr.data!==true){ showMsg("Order ပြန်လွှတ်ရာတွင် အမှားရှိနေသည်",true); return false; }
        }else{
          var upd={status:ns}; if(extra){for(var k in extra)upd[k]=extra[k];}
          // FIXED (M5): push the pickup/delivery timestamps and proof-photo
          // paths too, so another device sees them. If the columns do not
          // exist yet (SQL not run), retry with the status only.
          if(ns==="picked_up"){ if(o.pickedUpAt)upd.picked_up_at=o.pickedUpAt; if(o.pickupPhotoPath)upd.pickup_photo_path=o.pickupPhotoPath; }
          if(ns==="delivered"){ if(o.deliveredAt)upd.delivered_at=o.deliveredAt; if(o.deliveryPhotoPath)upd.delivery_photo_path=o.deliveryPhotoPath; }
          var res=await sb.from("orders").update(upd).eq("id",o.id);
          if(res&&res.error&&/PGRST204|does not exist/i.test(res.error.message||"")){
            var upd2={status:ns}; if(extra){for(var k in extra)upd2[k]=extra[k];}
            res=await sb.from("orders").update(upd2).eq("id",o.id);
          }
          if(res&&res.error){ showMsg("Order အခြေအနေ သိမ်းရာတွင် အမှားရှိနေသည်",true); return false; }
        }
        if(ns==="delivered"){
          // FIXED (C1): bump the shop's completed-orders/tier via RPC (see above).
          // A missing RPC (SQL not run yet) is ignored — the local state is still right.
          try{ await sb.rpc("bump_shop_completed",{p_shop_id:o.shopId}); }catch(e){}
        }
      }catch(e){ showMsg("Order အခြေအနေ သိမ်းရာတွင် အမှားရှိနေသည်",true); return false; }
    }
    showMsg("အခြေအနေ: "+sl(ns)+" (ဓာတ်ပုံသက်သေ မှတ်တမ်းတင်ပြီး)"+(photoWarn?" — ဓာတ်ပုံကို အွန်လိုင်းသို့ မတင်နိုင်ပါ၊ ဖုန်းထဲမှာပဲ သိမ်းထားသည်":""));
    return true;
  }

  function renderPhotoStrip(o){
    if(!o.pickupPhoto&&!o.deliveryPhoto&&!o.pickupPhotoPath&&!o.deliveryPhotoPath)return "";
    var h='<div class="proof-strip">';
    // FIXED (M8): a Storage path is rendered with data-path and resolved to
    // a signed URL by resolveProofPhotos() after render (KYC pattern). The
    // 1px transparent src avoids a broken-image icon if the signed URL
    // cannot be made yet (storage policy SQL not run). Old local base64
    // photos still render directly.
    var px="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    function proofImg(path, photo, label, alt){
      if(path) return '<div class="proof-item"><img class="proof-thumb vphoto proof-photo" data-path="'+escapeHtml(path)+'" src="'+px+'" alt="'+alt+'"><div>'+label+'</div></div>';
      if(photo) return '<div class="proof-item"><img class="proof-thumb vphoto" data-src="'+photo+'" src="'+photo+'" alt="'+alt+'"><div>'+label+'</div></div>';
      return "";
    }
    h+=proofImg(o.pickupPhotoPath,o.pickupPhoto,"📦 ပစ္စည်းယူပုံ","Pickup");
    h+=proofImg(o.deliveryPhotoPath,o.deliveryPhoto,"✅ ပို့ပြီးပုံ","Delivered");
    return h+'</div>';
  }

  function renderKycPhotos(x){
    if(!x.nrcPhotoPath&&!x.selfiePhotoPath&&!x.nrcBackPhotoPath&&!x.holdNrcPhotoPath&&!x.nrcPhoto&&!x.selfiePhoto&&!x.nrcBackPhoto&&!x.holdNrcPhoto)return '<p style="font-size:11px;color:#9ca3af;margin-top:6px">KYC ဓာတ်ပုံ မရှိသေးပါ</p>';
    // FIXED: KYC photos are Storage paths, not base64 data URLs. Signed URLs are resolved by resolveKycPhotos() after render.
    // Any old base64 value (starting with data:) is never rendered.
    var h='<div class="proof-strip">';
    function kycImg(path,label,alt){
      if(!path||String(path).indexOf("data:")===0) return "";
      return '<div class="proof-item"><img class="proof-thumb vphoto kyc-photo" data-path="'+escapeHtml(path)+'" src="" alt="'+alt+'"><div>'+label+'</div></div>';
    }
    h+=kycImg(x.nrcPhotoPath||x.nrcPhoto||"","🪪 NRC အရှေ့","NRC");
    h+=kycImg(x.nrcBackPhotoPath||x.nrcBackPhoto||"","🪪 NRC အနောက်","NRC back");
    h+=kycImg(x.selfiePhotoPath||x.selfiePhoto||"","🤳 Selfie","Selfie");
    h+=kycImg(x.holdNrcPhotoPath||x.holdNrcPhoto||"","🤳 NRC ကိုင်ပြီး Selfie","Hold NRC");
    if(h.indexOf("kyc-photo")===-1) return '<p style="font-size:11px;color:#9ca3af;margin-top:6px">KYC ဓာတ်ပုံကို Storage မှာ မတွေ့ပါ။ Supabase မှာ private \'kyc\' bucket ရှိမရှိ စစ်ပါ။</p>';
    return h+'</div>';
  }

  function rDetailModal(){
    if(!detailUserId)return "";
    var target=users().find(function(x){return x.id===detailUserId});
    if(!target)return "";
    var os=orders();
    var relOrders=target.role==="shop"
      ?os.filter(function(o){return o.shopId===target.id})
      :os.filter(function(o){return o.bikerId===target.id});

    var h='<div class="modal-backdrop" id="detailBackdrop"><div class="modal-card">'+
      '<div style="display:flex;justify-content:space-between;align-items:center">'+
      '<div><span class="id-chip">'+escapeHtml(target.codeId||target.id)+'</span><strong style="font-size:16px">'+escapeHtml(target.role==="shop"?target.shopName:target.name)+'</strong></div>'+
      '<button class="btn-sm btn-gray" id="closeDetail">✕</button></div>';

    h+='<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">'+
      '<span class="badge '+(target.isVerified?"badge-delivered":"badge-pending")+'">'+(target.isVerified?"✅ Verified KYC":"⏳ Pending KYC")+'</span>'+
      (target.isSuspended?'<span class="badge badge-suspended">🚫 Suspended</span>':'<span class="badge badge-accepted">Active</span>')+
      (target.role==="shop"?'<span class="badge badge-arrived_shop">Tier: '+target.tier.toUpperCase()+'</span>':'')+
      '</div>';

    h+='<div class="detail-kv">'+
      '<p><b>ID နံပါတ်:</b> '+(target.codeId||target.id)+'</p>'+
      (target.role==="shop"
        ?'<p><b>ဆိုင်အမည်:</b> '+escapeHtml(target.shopName)+'</p><p><b>ဆိုင်ရှင်အမည်:</b> '+escapeHtml(target.name)+'</p><p><b>လိပ်စာ:</b> '+escapeHtml(target.address||"-")+'</p>'
        :'<p><b>Biker အမည်:</b> '+escapeHtml(target.name)+'</p><p><b>ယာဉ်:</b> '+escapeHtml(target.vehicle||"-")+'</p>')+
      '<p><b>ဖုန်းနံပါတ်:</b> '+escapeHtml(target.phone)+'</p>'+
      '<p><b>Gmail:</b> '+escapeHtml(target.email||"-")+'</p>'+
      '<p><b>မွေးသက္ကရာဇ် (DOB):</b> '+escapeHtml(target.dob||"-")+'</p>'+
      '<p><b>မှတ်ပုံတင် (NRC):</b> '+escapeHtml(target.nrc||"-")+'</p>'+
      '<p><b>စကားဝှက်:</b> <span style="color:#065f46">Supabase Auth မှာ hash လုပ်ထားသည် · မြင်၍မရပါ</span></p>'+
      (target.role==="shop"
        ?'<p><b>ပြီးမြောက်အော်ဒါ:</b> '+(target.completedOrders||0)+' ကြောင်း</p>'
        :'<p><b>Subscription:</b> '+subLabel(target)+'</p>')+
      '<p><b>သက်ဆိုင်ရာ အော်ဒါ:</b> '+relOrders.length+' ကြောင်း</p>'+
      '</div>';

    h+='<p style="font-size:12px;font-weight:600;color:#374151">KYC ဓာတ်ပုံများ (နှိပ်၍ အကြီးကြည့်နိုင်သည်)</p>';
    h+=renderKycPhotos(target);

    var viewer=cur();
    var isAdmin=!!(viewer && viewer.role==="admin");
    if(isAdmin){
      h+='<div class="form-group" style="margin-top:12px"><label>Admin မှတ်ချက် (Internal Note)</label>'+
        '<textarea id="dNote" rows="2" placeholder="မှတ်ချက် ရေးထားရန်...">'+escapeHtml(target.adminNote||"")+'</textarea>'+
        '<button class="btn-sm btn-indigo" id="saveDNote" data-id="'+target.id+'" style="margin-top:6px">မှတ်ချက် သိမ်းမည်</button></div>';

      h+='<div style="margin-top:10px;padding-top:10px;border-top:1px dashed #e5e7eb">'+
        '<label style="font-size:12px;font-weight:600;color:#374151">စကားဝှက် ပြန်သတ်မှတ်ရန်</label>'+
        '<p style="font-size:12px;color:#6b7280;margin:4px 0 8px">Admin က စကားဝှက်ကို မမြင်၊ မသတ်မှတ်နိုင်ပါ။ User ရဲ့ Gmail သို့ Supabase reset link ပို့ပါ။</p>'+
        '<button class="btn-sm btn-orange" id="resetDPass" data-email="'+escapeHtml(target.email||"")+'" style="white-space:nowrap">Reset link ပို့မည်</button>'+
        '</div>';

      h+='<div style="display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid #e5e7eb;padding-top:12px;margin-top:10px">';
      if(!target.isVerified){
        h+='<button class="btn-sm btn-blue dVerify" data-id="'+target.id+'">✅ Verify KYC</button>';
      }
      if(target.role==="shop"&&target.tier==="new"){
        h+='<button class="btn-sm btn-green dTrust" data-id="'+target.id+'">⭐ Trusted လုပ်မည်</button>';
      }
      h+='<button class="btn-sm '+(target.isSuspended?"btn-green":"btn-red")+' dSusp" data-id="'+target.id+'">'+(target.isSuspended?"🔓 ပြန်ဖွင့်မည်":"🚫 Suspend လုပ်မည်")+'</button>';
      h+='</div>';
    }
    h+='</div></div>';
    return h;
  }

  function rForgotModal(){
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
      '<button class="btn btn-green" id="fpSendReset">'+(forgotOtpStatus==="sending"?"ပို့နေသည်...":"Reset link ပို့မည်")+'</button>'+
      '</div></div>';
  }

  function rChangePassModal(){
    if(!showChangePass)return "";
    return '<div class="modal-backdrop" id="changePassBackdrop"><div class="modal-card">'+
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
      '<h3 style="font-weight:700;font-size:16px">စကားဝှက် ပြောင်းရန်</h3>'+
      '<button class="btn-sm btn-gray" id="closeChangePass">✕</button></div>'+
      '<p style="font-size:12px;color:#4b5563;margin-bottom:10px">အဟောင်းကို စစ်ပြီးမှ အသစ်ကို Supabase Auth ထဲ hash လုပ်သိမ်းပါမယ်။</p>'+
      '<div class="form-group"><label>စကားဝှက် အဟောင်း</label><input id="cpOld" type="password" placeholder="••••••••" autocomplete="current-password"></div>'+
      '<div class="form-group"><label>စကားဝှက် အသစ်</label><input id="cpNew" type="password" placeholder="အနည်းဆုံး ၆ လုံး" autocomplete="new-password"></div>'+
      '<button class="btn btn-green" id="cpSave">သိမ်းမည်</button>'+
      '</div></div>';
  }

  function rRecoveryModal(){
    if(!recoveryMode)return "";
    return '<div class="modal-backdrop" id="recoveryBackdrop"><div class="modal-card">'+
      '<h3 style="font-weight:700;font-size:16px;margin-bottom:8px">စကားဝှက် အသစ်ထားရန်</h3>'+
      '<p style="font-size:12px;color:#4b5563;margin-bottom:10px">Reset link ကနေ ဝင်လာတာပါ။ အသစ်ကို hash လုပ်ပြီး သိမ်းပါမယ်။</p>'+
      '<div class="form-group"><label>စကားဝှက် အသစ်</label><input id="rpNew" type="password" placeholder="အနည်းဆုံး ၆ လုံး" autocomplete="new-password"></div>'+
      '<button class="btn btn-green" id="rpSave">သတ်မှတ်မည်</button>'+
      '</div></div>';
  }

  function rModals(){
    var h="";
    if(proofModal){
      h+='<div class="modal-backdrop" id="proofBackdrop"><div class="modal-card">'+
        '<h3 style="font-weight:700;font-size:16px">'+proofModal.title+'</h3>'+
        '<p style="font-size:12px;color:#6b7280;margin-top:4px">အော်ဒါ '+escapeHtml(proofModal.orderId)+' အတွက် ဓာတ်ပုံသက်သေ တင်ပေးပါ</p>'+
        '<div style="margin-top:12px">'+
          '<p style="font-size:12px;color:#4b5563;margin-bottom:8px">📷 ကင်မရာဖြင့် ရိုက်ရန် သို့မဟုတ် 📁 Gallery မှ ရွေးရန်</p>'+
          '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
            '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="proofFileCam" accept="image/*" capture="environment" style="display:none"></label>'+
            '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="proofFileGal" accept="image/*" style="display:none"></label>'+
          '</div>'+
          '<input type="file" id="proofFile" accept="image/*" style="margin-top:8px;width:100%">'+
        '</div>'+
        (proofModal.tempPhoto?'<img class="modal-preview" src="'+proofModal.tempPhoto+'" alt="Preview">':'<div class="modal-preview" style="display:flex;align-items:center;justify-content:center;height:130px;color:#9ca3af;font-size:13px">ဓာတ်ပုံ ရွေးချယ်ထားခြင်း မရှိသေးပါ</div>')+
        (proofModal.targetStatus==="delivered"?'<div class="form-group" style="margin-top:12px"><label>🔑 Delivery PIN (Customer ပြောတဲ့ ၄ လုံး)</label><input id="proofPin" type="text" inputmode="numeric" maxlength="4" placeholder="ဥပမာ - 4821" value="'+escapeHtml(proofModal.pin||"")+'"><p style="font-size:11px;color:#6b7280;margin-top:4px">PIN မရှိတဲ့ အော်ဒါအဟောင်းဆို ဖြည့်စရာ မလိုပါ</p></div>':'')+
        '<div class="row" style="margin-top:12px">'+
        '<button class="btn-sm btn-gray" id="cancelProof" style="flex:1;padding:11px">မလုပ်တော့ပါ</button>'+
        '<button class="btn-sm btn-green" id="confirmProof" style="flex:1.4;padding:11px">ဓာတ်ပုံဖြင့် အတည်ပြုမည်</button>'+
        '</div></div></div>';
    }
    if(viewPhotoUrl){
      h+='<div class="modal-backdrop" id="viewPhotoBackdrop" style="z-index:3000"><div class="modal-card" style="text-align:center">'+
        '<h3 style="font-weight:700;font-size:15px;margin-bottom:8px">ဓာတ်ပုံ ကြည့်ရန်</h3>'+
        '<img src="'+viewPhotoUrl+'" style="width:100%;max-height:65vh;object-fit:contain;border-radius:12px" alt="Full">'+
        '<button class="btn btn-blue" id="closeViewPhoto" style="margin-top:12px">ပိတ်ရန်</button>'+
        '</div></div>';
    }
    if(trackOrderId){
      var tOrd=orders().find(function(x){return x.id===trackOrderId});
      h+='<div class="modal-backdrop" id="trackBackdrop"><div class="modal-card" style="text-align:left;max-width:520px">'+
        '<h3 style="font-weight:700;font-size:15px;margin-bottom:4px">📍 Live ခြေရာခံခြင်း — '+(tOrd?escapeHtml(tOrd.id):"")+'</h3>'+
        '<p id="trackLiveLabel" style="font-size:12px;color:#6b7280;margin-bottom:8px">'+(tOrd?("Biker: "+escapeHtml(tOrd.bikerName||"—")+" · "+sl(tOrd.status)):"")+'</p>'+
        '<div class="map-wrap"><div id="trackMapBox" style="height:320px"></div></div>'+
        '<p id="trackLiveAge" style="font-size:12px;color:#6b7280;margin-top:8px"></p>'+
        '<button class="btn btn-blue" id="closeTrackMap" style="margin-top:12px">ပိတ်ရန်</button>'+
        '</div></div>';
    }
    if(routeOrderId){
      var rOrd=orders().find(function(x){return x.id===routeOrderId});
      h+='<div class="modal-backdrop" id="routeBackdrop"><div class="modal-card" style="text-align:left;max-width:520px">'+
        '<h3 style="font-weight:700;font-size:15px;margin-bottom:4px">🗺️ လမ်းကြောင်း — '+(rOrd?escapeHtml(rOrd.id):"")+'</h3>'+
        '<p style="font-size:12px;color:#6b7280;margin-bottom:8px">'+(rOrd?("🏪 "+escapeHtml(rOrd.pickupTownship)+" → 📍 "+escapeHtml(rOrd.dropoffTownship)):"")+'</p>'+
        '<div class="map-wrap"><div id="routeMapBox" style="height:320px"></div></div>'+
        '<button class="btn btn-blue" id="closeRouteMap" style="margin-top:12px">ပိတ်ရန်</button>'+
        '</div></div>';
    }
    h+=rDetailModal();
    h+=rForgotModal();
    h+=rChangePassModal();
    h+=rRecoveryModal();
    return h;
  }

  function render(){
    var u=cur();
    var app=document.getElementById("app");
    document.body.className = u ? ("theme-" + u.role) : "";
    var html="";
    if(!u&&publicTrackId())html=rPublicTrack();
    else if(!u)html=(authMode==="register"?rRegister():rLogin());
    else if(u.role==="shop")html=rShop(u);
    else if(u.role==="biker")html=rBiker(u);
    else if(u.role==="admin")html=rAdmin(u);
    if(!u&&publicTrackId()&&publicTrackData===null&&!publicTrackFetching){publicTrackFetching=true;fetchPublicTrack();}
    app.innerHTML=(showTerms?rTermsModal():"")+(showRateCard?rRateCardModal():"")+rConfirmModal()+(u?rNotifPanel(u.role):"")+html+rModals();
    bind();
    resolveKycPhotos();
    resolveProofPhotos();
    if(u&&u.role==="shop"&&shopTab==="form"&&!proofModal&&!viewPhotoUrl&&!detailUserId)initMap();
    if(trackOrderId)initTrackMap();
    if(!u&&publicTrackId()&&publicTrackData&&!publicTrackData.error&&!publicTrackData.notfound)initPublicTrackMap();
    if(routeOrderId)initRouteMap();
    if(u&&u.role==="admin"&&adminTab==="livemap")initAdminLiveMap();
    manageLivePush();
  }


  function rTermsModal(){
    if(!showTerms)return "";
    return '<div class="modal-backdrop" id="termsBackdrop"><div class="modal-card">'+
      '<h2 style="font-weight:700;margin-bottom:10px">စည်းမျဉ်းစည်းကမ်းများ</h2>'+
      '<div style="font-size:13px;line-height:1.55;color:#374151;max-height:55vh;overflow-y:auto">'+
      '<p style="margin-bottom:8px"><b>၁။ Platform အသုံးပြုခြင်း</b><br>EmerD သည် ရန်ကုန်မြို့ same-day delivery ချိတ်ဆက်ပေးတဲ့ platform ဖြစ်ပါတယ်။ ဆိုင်ရှင်၊ Biker နှင့် Admin သုံးမျိုး ရှိပါတယ်။</p>'+
      '<p style="margin-bottom:8px"><b>၂။ အကောင့်ဖွင့်ခြင်း နှင့် KYC</b><br>အကောင့်ဖွင့်တဲ့အခါ ဖုန်း + Gmail OTP နဲ့ အတည်ပြုရမယ်။ NRC ဓာတ်ပုံ (အရှေ့ + အနောက်) နှင့် Selfie တင်ရမယ်။ Admin က အတည်ပြုပြီးမှ အလုပ်လုပ်လို့ ရမယ်။ အချက်အလက် အမှား/အတု တင်ရင် အကောင့် ပိတ်နိုင်တယ်။</p>'+
      '<p style="margin-bottom:8px"><b>၃။ Biker Subscription</b><br>Biker အကောင့်အသစ်တိုင်း <b>၁၄ ရက် အခမဲ့</b> စမ်းသုံးနိုင်တယ်။ ပြီးရင် တစ်ပတ် <b>၅,၀၀၀ ကျပ်</b> (၇ ရက်) ဒါမှမဟုတ် တစ်လ <b>၁၅,၀၀၀ ကျပ်</b> (၃၀ ရက်) ပေးရမယ်။ သက်တမ်းကုန်ရင် အော်ဒါ အသစ် လက်ခံလို့ မရဘူး (လက်ခံပြီးသား အော်ဒါတွေတော့ ဆက်ပို့လို့ ရတယ်)။ ဆိုင်ဘက်က အခမဲ့ သုံးနိုင်တယ် (Bulk subscription က နောက်မှ — Pilot အရင် free)။</p>'+
      '<p style="margin-bottom:8px"><b>၄။ ပို့ခ</b><br><b>Same-day:</b> ၂.၅ km အထိ ၄,၀၀၀ ကျပ်၊ နောက် km တိုင်း +၅၀၀ ကျပ် (km အပြည့် မဟုတ်လည်း အပြည့် တွက်တယ်)။ ၄ kg ကျော်ရင် kg တိုင်း +၅၀၀ ကျပ်။ ပို့ခကို တင်ချိန်မှာ တွက်ပြီး <b>သော့ခတ်ထားတယ်</b> — ပို့ဆောင်နေစဉ် ဈေး လုံးဝ မပြောင်းဘူး။ <b>Bulk:</b> မြို့နယ်အလိုက် ဈေးအသေ (ပို့ခဇယား ကြည့်ပါ)။ မြို့ထဲ အပိုကြေး မရှိဘူး။</p>'+
      '<p style="margin-bottom:8px"><b>၅။ ငွေပေးချေမှု နှင့် ကြိုရှင်း</b><br>Biker က ဆိုင်မှာ ပစ္စည်းဖိုး <b>ကြိုရှင်း</b>ပေးရမယ်။ ဖောက်သည်ဆီက ပစ္စည်းဖိုး + ပို့ခ ပြန်ကောက်မယ်။ ပစ္စည်း တန်ဖိုး <b>၁၀၀,၀၀၀ ကျပ်နှင့် အထက်</b> အော်ဒါများ လက်မခံပါ။ ငွေကို ဆိုင်နှင့် Biker တိုက်ရိုက် ပေးကြတယ် — EmerD က ငွေ ကိုင်မထားဘူး။</p>'+
      '<p style="margin-bottom:8px"><b>၆။ ပစ္စည်း စစ်ဆေးခြင်း</b><br>Biker က ကောက်တဲ့အခါ ပစ္စည်း ဖွင့်စစ်ရမယ်။ ဆိုင်က စစ်ဆေးခွင့် မပေးရင် <b>အော်ဒါကို မယူရဘူး</b>။ ဖော်ပြထားတဲ့ အလေးချိန်/အရွယ်အစား နှင့် မကိုက်ရင် အော်ဒါ ပြန်အပ်မယ် / တိုင်လို့ ရမယ်။</p>'+
      '<p style="margin-bottom:8px"><b>၇။ Delivery PIN</b><br>Same-day အော်ဒါတိုင်း PIN ၄ လုံး ပါတယ်။ ဆိုင်က ဖောက်သည်ကို PIN ပြောပေးရမယ်။ Biker က ဖောက်သည် ပြောတဲ့ PIN ကိုက်မှ ပို့ပြီးလို့ သတ်မှတ်မယ်။ Bulk (၅/၁၀ ခု) မှာ PIN မပါဘူး — ဓာတ်ပုံ သက်သေနဲ့ အတည်ပြုမယ်။</p>'+
      '<p style="margin-bottom:8px"><b>၈။ ဓာတ်ပုံ သက်သေ</b><br>ကောက်တဲ့အခါ နှင့် ပို့တဲ့အခါ ဓာတ်ပုံ ရိုက်ရမယ်။ ဓာတ်ပုံ မရှိရင် ပို့ပြီးလို့ မသတ်မှတ်ဘူး။</p>'+
      '<p style="margin-bottom:8px"><b>၉။ ပြန်အမ်းခြင်း (Return)</b><br>ဖောက်သည် လက်မခံရင် နောက်နေ့ ပြန်ပို့မယ်။ ပြန်လာတဲ့ ပစ္စည်း: ဆိုင်က ပစ္စည်းဖိုး <b>အပြည့် ပြန်အမ်းရမယ်</b>၊ ပြန်ပို့ခကို ဆိုင်က <b>တစ်ဝက်</b> ပေးရမယ်။ (Bulk ပြန်ပို့ခ — ဆုံးဖြတ်ဖို့ ကျန်တယ်။)</p>'+
      '<p style="margin-bottom:8px"><b>၁၀။ အစုလိုက် (Bulk)</b><br>၅ ခု / ၁၀ ခု။ ဒီနေ့ ကောက်၊ မနက်ဖြန် သို့မဟုတ် တဘက်ခါ ရောက်။ Same-day မပါဘူး။ ပို့ခ မြို့နယ်အလိုက် ဈေးအသေ (ပို့ခဇယား ကြည့်ပါ)။ Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းမယ်။ ဆိုင်မှာ လိပ်စာ အတည်ပြုနိုင်တဲ့ အိမ်/ဆိုင် ရှိရမယ်။ ဖောက်သည် လက်မခံရင် ဆိုင်က ပစ္စည်းဖိုး အပြည့် ပြန်အမ်းရမယ်။</p>'+
      '<p style="margin-bottom:8px;background:#fef2f2;padding:10px;border-radius:8px;border-left:4px solid #dc2626"><b>၁၁။ ကာကွယ်မှု (Protection) — အရေးကြီး</b><br>App ထဲက တင်တဲ့ အော်ဒါမှာ ပြဿနာ ဖြစ်ရင် EmerD က ကူညီမယ်: Biker/ဆိုင် ရဲ့ အတည်ပြုထားတဲ့ အချက်အလက် (နာမည်၊ ဖုန်း) ပေးမယ်၊ Admin က ကြားဝင် ညှိနှိုင်းပေးမယ်၊ မှားတဲ့ Biker/ဆိုင် ကို ရပ်ဆိုင်းမယ် / အကောင့် ပိတ်မယ်၊ ဓာတ်ပုံ + PIN သက်သေနဲ့ ဘယ်သူ မှားလဲ ဆုံးဖြတ်မယ်။<br><br><b>ငွေ အပြည့် ပြန်လျော်ပေးတာ မဟုတ်ဘူး</b> — ကူညီမှု၊ သတင်းအချက်အလက်၊ ကြားဝင်ဖြေရှင်းမှုနှင့် အရေးယူမှုသာ ဖြစ်တယ်။ App အပြင်မှာ တိုက်ရိုက် ချိတ်ပြီး ပြဿနာ ဖြစ်ရင် EmerD က ဘာမှ ကူညီပေးလို့ မရဘူး။</p>'+
      '<p style="margin-bottom:8px"><b>၁၂။ တားမြစ်ချက်များ</b><br>အချက်အလက် အတု တင်ခြင်း၊ သူများ အကောင့် သုံးခြင်း၊ ခြိမ်းခြောက်ခြင်း၊ လိမ်လည်ခြင်း မလုပ်ရဘူး။ Platform က ရတဲ့ ဆိုင်/ဖောက်သည် အချက်အလက်ကို App အပြင်မှာ အမြဲ ချိတ်ဆက်ဖို့ သုံးရင် အဲဒီအော်ဒါတွေ EmerD ကာကွယ်မှု မရဘူး (အချက် ၁၁ ကြည့်ပါ)။</p>'+
      '<p style="margin-bottom:8px"><b>၁၃။ သဘောတူခြင်း</b><br>အကောင့်ဖွင့်ခြင်း / App သုံးခြင်း = ဒီစည်းမျဉ်းတွေ ဖတ်ပြီး သဘောတူပြီးသား လို့ သတ်မှတ်တယ်။ EmerD က စည်းမျဉ်းကို လိုအပ်ရင် ပြင်နိုင်တယ် — ပြင်ရင် အကြောင်းကြားမယ်။</p>'+
      '</div>'+
      '<button class="btn btn-blue" id="closeTerms" style="margin-top:14px">ပိတ်ရန်</button>'+
      '</div></div>';
  }



  function rNotifPanel(role){
    if(!showNotif)return "";
    var list=notifs().filter(function(n){return n.role===role});
    var h='<div class="modal-backdrop" id="notifBackdrop"><div class="modal-card" style="max-height:70vh">'+
      '<h3 style="font-weight:700;margin-bottom:10px">🔔 အကြောင်းကြားချက်</h3>'+
      '<div style="max-height:50vh;overflow-y:auto">';
    if(list.length===0)h+='<p style="color:#9ca3af;text-align:center;padding:20px">မရှိသေးပါ</p>';
    else list.forEach(function(n){
      h+='<div class="card" style="margin-bottom:8px;border:1px solid #e5e7eb;opacity:'+(n.read?0.6:1)+'">'+
        '<p style="font-weight:600">'+escapeHtml(n.title)+'</p>'+
        '<p style="font-size:13px;color:#4b5563">'+escapeHtml(n.body)+'</p>'+
        '<p style="font-size:11px;color:#9ca3af">'+new Date(n.createdAt).toLocaleString()+'</p></div>';
    });
    h+='</div><button class="btn btn-blue" id="closeNotif" style="margin-top:12px">ပိတ်ရန်</button></div></div>';
    return h;
  }
  function rTrack(){
    var h='<div class="login-wrap"><div class="login-card" style="max-width:460px">'+
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">'+
      '<h1 style="font-size:19px;text-align:left">အော်ဒါ ခြေရာခံရန်</h1>'+
      '<button id="backFromTrack" style="background:#f3f4f6;color:#374151;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600">← နောက်သို့</button></div>';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
    h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
    h+='<div class="form-group"><label>Customer ဖုန်းနံပါတ်</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
    h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
    h+='<div id="trackResult" style="margin-top:16px"></div>';
    h+='</div></div>';
    return h;
  }

  function renderTrackResult(o){
    if(!o)return '<div class="card" style="background:#fef2f2;color:#991b1b">အော်ဒါ မတွေ့ပါ သို့မဟုတ် ဖုန်းနံပါတ် မကိုက်ညီပါ</div>';
    var steps=["pending","accepted","arrived_shop","picked_up","delivered"];
    var labels={"pending":"အော်ဒါတင်ပြီး","accepted":"Biker လက်ခံပြီး","arrived_shop":"ဆိုင်ရောက်","picked_up":"ပစ္စည်းယူပြီး","delivered":"ပို့ပြီး"};
    var curIdx=steps.indexOf(o.status);
    var h='<div class="card"><p class="oid" style="font-weight:700;font-size:16px">'+o.id+'</p>';
    h+='<p style="margin:4px 0">'+escapeHtml(o.shopName)+'</p>';
    h+='<p style="font-size:13px">ပစ္စည်း: '+n(o.itemPrice)+' · ပို့ခ: '+n(o.deliveryFee)+' · စုစုပေါင်း: <b>'+n(o.totalAmount)+'</b> ကျပ်</p>';
    h+='<div style="margin:12px 0">';
    steps.forEach(function(s,i){
      var done=i<=curIdx;
      var icon=done?"✅":"⬜";
      var color=done?"#16a34a":"#9ca3af";
      h+='<p style="margin:4px 0;color:'+color+'">'+icon+' '+labels[s]+'</p>';
    });
    if(o.status==="returned")h+='<p style="color:#ea580c">⚠️ ပစ္စည်းပြန်အမ်းပြီး</p>';
    if(o.status==="cancelled")h+='<p style="color:#dc2626">❌ ပယ်ဖျက်ပြီး</p>';
    h+='</div>';
    if(o.bikerName)h+='<p style="font-size:13px">Biker: <b>'+escapeHtml(o.bikerName)+'</b></p>';
    h+='<p style="font-size:12px;color:#6b7280;margin-top:8px">လိပ်စာ: '+escapeHtml(o.dropoffTownship)+' (အသေးစိတ် မပြပါ)</p>';
    h+='</div>';
    return h;
  }


  // Customer tracking link (?track=ORD...): public, login-free view.
  // Data comes ONLY from the track_order RPC (safe fields: no customer
  // phone, no PIN, no other orders). Polls every 20s while open.
  var publicTrackData=null, publicTrackFetching=false, publicTrackTimer=null;
  var pubTrackMapInst=null, pubTrackMapFor=null, pubTrackMapBoxEl=null, pubTrackBikerMarker=null;
  function publicTrackId(){ try{ var m=window.location.search.match(/[?&]track=([A-Za-z0-9]+)/); return m?m[1]:null; }catch(e){ return null; } }
  function trackLinkFor(id){ return window.location.origin+window.location.pathname+"?track="+id; }
  function fetchPublicTrack(){
    var id=publicTrackId(); if(!id)return;
    sb.rpc("track_order",{p_order_id:id}).then(function(res){
      if(res.error)publicTrackData={error:res.error.message||"rpc"};
      else if(!res.data)publicTrackData={notfound:true};
      else publicTrackData=res.data;
      publicTrackFetching=false;
      if(!publicTrackTimer)publicTrackTimer=setInterval(function(){ if(publicTrackId())fetchPublicTrack(); },20000);
      render();
    }).catch(function(){ publicTrackData={error:"net"}; publicTrackFetching=false; render(); });
  }
  function pubTrackMsg(s){
    return {"pending":"Biker စောင့်နေပါတယ် — မကြာခင် လက်ခံပါလိမ့်မယ်","accepted":"Biker လက်ခံပြီးပါပြီ — ဆိုင်ကို သွားနေပါတယ်","arrived_shop":"Biker ဆိုင်ရောက်ပါပြီ — ပစ္စည်း ယူနေပါတယ်","picked_up":"ပစ္စည်း ယူပြီးပါပြီ — သင့်ဆီ လာနေပါတယ်","delivered":"ပစ္စည်း ရောက်ရှိပါပြီ — ကျေးဇူးတင်ပါတယ်","returned":"ပစ္စည်း ပြန်အမ်းပြီး — ဆိုင်ကို ဆက်သွယ်ပါ","cancelled":"ဒီအော်ဒါကို ပယ်ဖျက်လိုက်ပါပြီ"}[s]||"";
  }
  function rPublicTrack(){
    var id=publicTrackId();
    var h='<div class="login-wrap"><div class="login-card" style="max-width:460px;text-align:left">';
    h+='<h1 style="font-size:19px;text-align:left">သင့်ပစ္စည်း ဘယ်ရောက်နေပြီလဲ?</h1>';
    if(publicTrackData===null){
      h+='<p style="color:#6b7280;margin-top:12px">ရှာနေသည်…</p>';
    } else if(publicTrackData.error){
      h+='<div class="card" style="background:#fef2f2;color:#991b1b;margin-top:12px">Tracking စနစ် မဖွင့်ရသေးပါ — ဆိုင်ကို မေးကြည့်ပါ</div>';
    } else if(publicTrackData.notfound){
      h+='<div class="card" style="background:#fef2f2;color:#991b1b;margin-top:12px">အော်ဒါ မတွေ့ပါ — Link စစ်ကြည့်ပါ</div>';
    } else {
      var o=publicTrackData;
      h+='<p style="font-size:12px;color:#6b7280;margin-top:4px">'+escapeHtml(o.id||id)+' · '+escapeHtml(o.shop_name||"")+'</p>';
      var active=(o.status==="pending"||o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up");
      h+='<div style="background:#dcfce7;border:1px solid #86efac;border-radius:10px;padding:10px 12px;margin-top:12px"><div style="font-size:14px;color:#166534;font-weight:700">'+escapeHtml(pubTrackMsg(o.status))+'</div></div>';
      var steps=["accepted","arrived_shop","picked_up","delivered"];
      var labels={"accepted":"လက်ခံပြီး","arrived_shop":"ဆိုင်ရောက်","picked_up":"ပစ္စည်းယူပြီး","delivered":"ပို့ပြီး"};
      var curIdx=steps.indexOf(o.status);
      var pct=o.status==="delivered"?100:(curIdx<0?8:[33,55,75][curIdx]);
      h+='<div style="display:flex;justify-content:space-between;font-size:12px;color:#6b7280;margin-top:12px">';
      steps.forEach(function(s,i){ h+='<span style="'+(i<=curIdx?"color:#16a34a;font-weight:700":"")+'">'+labels[s]+(i<=curIdx?" ✓":"")+'</span>'; });
      h+='</div><div style="height:8px;background:#f3f4f6;border-radius:6px;margin-top:8px;overflow:hidden"><div style="width:'+pct+'%;height:100%;background:#16a34a"></div></div>';
      h+='<div class="map-wrap" style="margin-top:12px"><div id="pubTrackMapBox" style="height:280px"></div></div>';
      if(o.status!=="delivered"&&o.status!=="cancelled"&&o.status!=="returned"){
        h+='<div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;margin-top:12px"><div style="font-size:14px;color:#92400e"><b>ပေးရမယ့် ငွေ: '+n(Number(o.total_amount)||0)+' ကျပ်</b></div><div style="font-size:12px;color:#92400e;margin-top:3px">ပစ္စည်းဖိုး '+n(Number(o.item_price)||0)+' + ပို့ခ '+n(Number(o.delivery_fee)||0)+' — ငွေသား ပြင်ထားပေးပါ</div></div>';
      }
      if(o.biker_name){
        h+='<div style="display:flex;gap:8px;margin-top:12px"><span style="flex:1;text-align:center;padding:10px 0;border-radius:9px;border:1px solid #e5e7eb;font-size:13px">Biker: '+escapeHtml(o.biker_name)+'</span>';
        if(o.biker_phone)h+='<a href="tel:'+escapeHtml(o.biker_phone)+'" style="flex:1;text-align:center;padding:10px 0;border-radius:9px;background:#16a34a;color:#fff;font-size:13px;font-weight:700;text-decoration:none">Biker ကို ဖုန်းဆက်ရန်</a>';
        h+='</div>';
      }
      if(active)h+='<div style="font-size:13px;background:#f3f4f6;border-radius:9px;padding:10px 12px;margin-top:12px">Biker ရောက်ရင် <b>ဆိုင်က ပြောတဲ့ PIN ၄ လုံး</b> ပြောပေးပါ</div>';
      h+='<p style="font-size:12px;color:#6b7280;margin-top:12px;text-align:center">မေးစရာ ရှိရင် '+escapeHtml(o.shop_name||"ဆိုင်")+' ဆိုင်ကို ဆက်သွယ်ပါ</p>';
    }
    h+='<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-blue" id="pubTrackRefresh" style="flex:1">↻ ပြန်ကြည့်ရန်</button><button class="btn glass-secondary" id="pubTrackHome" style="flex:1">← EmerD ပင်မသို့</button></div>';
    h+='</div></div>';
    return h;
  }
  function initPublicTrackMap(){
    var o=publicTrackData; if(!o||o.error||o.notfound)return;
    var box=document.getElementById("pubTrackMapBox"); if(!box||typeof window.L==="undefined")return;
    if(pubTrackMapInst&&pubTrackMapFor===o.id&&pubTrackMapBoxEl===box){ updatePubTrackMarker(o); return; }
    if(pubTrackMapInst){ try{pubTrackMapInst.remove();}catch(e){} pubTrackMapInst=null; pubTrackBikerMarker=null; }
    pubTrackMapFor=o.id; pubTrackMapBoxEl=box;
    var pts=[];
    if(o.pu_lat!=null)pts.push([Number(o.pu_lat),Number(o.pu_lng)]);
    if(o.do_lat!=null)pts.push([Number(o.do_lat),Number(o.do_lng)]);
    if(o.biker_lat!=null)pts.push([Number(o.biker_lat),Number(o.biker_lng)]);
    if(pts.length===0){ box.innerHTML='<p style="padding:20px;text-align:center;color:#6b7280">မြေပုံ မရသေးပါ</p>'; return; }
    pubTrackMapInst=window.L.map("pubTrackMapBox");
    if(pts.length>1)pubTrackMapInst.fitBounds(window.L.latLngBounds(pts),{padding:[30,30]});
    else pubTrackMapInst.setView(pts[0],13);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(pubTrackMapInst);
    var puIcon=window.L.divIcon({html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">ဆိုင်</div>',className:"",iconSize:[60,28],iconAnchor:[30,14]});
    var doIcon=window.L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">သင့် နေရာ</div>',className:"",iconSize:[66,28],iconAnchor:[33,14]});
    if(o.pu_lat!=null)window.L.marker([Number(o.pu_lat),Number(o.pu_lng)],{icon:puIcon}).addTo(pubTrackMapInst);
    if(o.do_lat!=null)window.L.marker([Number(o.do_lat),Number(o.do_lng)],{icon:doIcon}).addTo(pubTrackMapInst);
    updatePubTrackMarker(o);
    setTimeout(function(){ if(pubTrackMapInst)pubTrackMapInst.invalidateSize(); },200);
  }
  function updatePubTrackMarker(o){
    if(!pubTrackMapInst||o.biker_lat==null)return;
    var bkIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">Biker</div>',className:"",iconSize:[70,28],iconAnchor:[35,14]});
    if(pubTrackBikerMarker)pubTrackBikerMarker.setLatLng([Number(o.biker_lat),Number(o.biker_lng)]);
    else pubTrackBikerMarker=window.L.marker([Number(o.biker_lat),Number(o.biker_lng)],{icon:bkIcon}).addTo(pubTrackMapInst);
  }


  // Rate card (📋 ပို့ခဇယား) — modal with 2 tabs. Same-day tables use the
  // live fee()/weightFee(); bulk fees use the band rule over TS_DATA
  // (30 townships; item #5 added the last 4 with verified coordinates).
  var BULK_TS_EXTRA=[]; // Item #5 (2026-12-05): the 4 townships are now in TS_DATA with verified coordinates.
  function bulkOrigins(){ return TS_DATA.concat(BULK_TS_EXTRA); }
  function bulkFee5(o,d){
    if(o.name===d.name)return {"လသာ":4500,"အင်းစိန်":4500,"ရွှေပြည်သာ":4500}[o.name]||4000;
    if(d.dt)return 5000;
    var km=calcRoadKm(o.lat,o.lng,d.lat,d.lng);
    return km<=18?5000:(km<=22?5500:6000);
  }
  function rcTable(rows){
    var h='<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:10px">';
    rows.forEach(function(r,i){
      h+='<tr style="'+(i===0?'background:#eff6ff;font-weight:700;':'')+'"><td style="padding:7px 8px;border:1px solid #e5e7eb">'+r[0]+'</td><td style="padding:7px 8px;border:1px solid #e5e7eb;text-align:right">'+r[1]+'</td></tr>';
    });
    return h+'</table>';
  }
  function rcSameHtml(){
    var kms=[2.5,3,4,5,6,7,8,9,10,12,15,18,20];
    var rows=[["အကွာအဝေး","ပို့ခ"]];
    kms.forEach(function(km){ rows.push([(km===2.5?"2.5 km အထိ":km+" km"),n(fee(km,false))+" ကျပ်"]); });
    var h='<h3 style="font-weight:700;margin-bottom:6px">အကွာအဝေးအလိုက် ပို့ခ</h3>'+rcTable(rows);
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">2.5 km ကျော်ရင် 1 km တိုင်း 500 ကျပ် ထပ်ပေါင်းမယ် (km အစိတ်အပိုင်း ကျန်ရင် 1 km အပြည့် တွက်မယ်)။</p>';
    var kgs=[4,5,6,8,10,15,18];
    var wrows=[["အလေးချိန်","ထပ်ပေါင်း"]];
    kgs.forEach(function(kg){ wrows.push([(kg===4?"4 kg အထိ":kg+" kg"),(weightFee(kg)===0?"—":("+"+n(weightFee(kg))+" ကျပ်"))]); });
    h+='<h3 style="font-weight:700;margin-bottom:6px">အလေးချိန် ထပ်ပေါင်း</h3>'+rcTable(wrows);
    h+='<p style="font-size:12px;color:#6b7280;margin-bottom:6px">4 kg ကျော်ရင် 1 kg တိုင်း 500 ကျပ် ထပ်ပေါင်းမယ် (kg အစိတ်အပိုင်း ကျန်ရင် 1 kg အပြည့် တွက်မယ်)။</p>';
    h+='<div style="background:#eff6ff;border-radius:8px;padding:10px 12px;font-size:13px;margin-top:8px"><b>ဥပမာ:</b> 5 km + 8 kg = 5,500 + 2,000 = <b>7,500 ကျပ်</b></div>';
    h+='<p style="font-size:12px;color:#6b7280;margin-top:10px">🔒 ပို့ခကို အော်ဒါတင်ချိန်က ဈေးအတိုင်း သော့ခတ်ထားသည် — လမ်းမှာ ဈေး မပြောင်းပါ။ မြို့ထဲ ထပ်ပေါင်း မရှိပါ။</p>';
    return h;
  }
  function rcBulkHtml(){
    var origins=bulkOrigins();
    var o=origins.find(function(t){return t.name===rateCardOrigin})||origins[origins.length-1];
    var h='<div class="form-group"><label>ဆိုင်ရှိရာ မြို့နယ်</label><select id="rcOrigin">'+origins.map(function(t){return '<option'+(t.name===o.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>';}).join("")+'</select></div>';
    var sp=bulkFee5(o,o);
    h+='<p style="margin-bottom:8px"><b>ကိုယ့်မြို့နယ်ထဲကိုယ်:</b> '+n(sp)+' ကျပ် <span style="color:#6b7280;font-size:12px">(၅ ခုရော ၁၀ ခုရော အတူတူ)</span></p>';
    var groups={5000:[],5500:[],6000:[]};
    origins.forEach(function(d){ if(d.name!==o.name)groups[bulkFee5(o,d)].push(d.name); });
    [5000,5500,6000].forEach(function(b){
      h+='<p style="margin-bottom:8px"><b>'+n(b)+' ကျပ်</b> <span style="color:#6b7280;font-size:12px">(၁၀ ခု: '+n(b-500)+')</span><br><span style="font-size:13px">'+(groups[b].length?escapeHtml(groups[b].join("၊ ")):"— မရှိ")+'</span></p>';
    });
    h+='<div style="background:#eff6ff;border-radius:8px;padding:10px 12px;font-size:13px;margin-top:8px">ဒီနေ့ကောက် → <b>မနက်ဖန် ဒါမှမဟုတ် တဘက်ခါ ရောက်</b> · နေ့ချင်း မပါဘူး<br>Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းပေးမည်</div>';
    h+='<p style="font-size:12px;color:#6b7280;margin-top:10px">✅ မြို့နယ် ၄ ခု (လမ်းမတော်၊ ရွှေပြည်သာ၊ အရှေ့ဒဂုံ၊ ဒဂုံဆိပ်ကမ်း) coordinate အတည်ပြုပြီး။</p>';
    return h;
  }
  function rRateCardModal(){
    if(!showRateCard)return "";
    var h='<div class="modal-backdrop" id="rateCardBackdrop"><div class="modal-card" style="max-width:520px">'+
      '<h2 style="font-weight:700;margin-bottom:10px">📋 ပို့ခဇယား</h2>'+
      '<div class="pin-mode-bar" style="margin-bottom:12px">'+
      '<button type="button" class="pin-btn rcTab'+(rateCardTab==="same"?" active-pu":"")+'" data-rc="same">အရေးပေါ် (ဒီနေ့ရောက်)</button>'+
      '<button type="button" class="pin-btn rcTab'+(rateCardTab==="bulk"?" active-pu":"")+'" data-rc="bulk">အစုလိုက် (၅/၁၀ ခု)</button></div>'+
      '<div style="font-size:13px;line-height:1.55;color:#374151;max-height:55vh;overflow-y:auto">'+
      (rateCardTab==="same"?rcSameHtml():rcBulkHtml())+
      '</div>'+
      '<button class="btn btn-blue" id="closeRateCard" style="margin-top:14px">ပိတ်ရန်</button>'+
      '</div></div>';
    return h;
  }

  function rLogin(){
    return '<div class="login-wrap glass-login"><div class="login-card">'+
      '<h1>EmerD</h1><p class="sub">Emergency Delivery · Yangon</p>'+
      '<h2 style="text-align:center;font-size:18px;font-weight:700;margin-bottom:16px">အကောင့်ဝင်ရန်</h2>'+
      '<div class="form-group"><label for="lp">ဖုန်းနံပါတ်</label><input id="lp" type="text" placeholder="09xxxxxxxxx" inputmode="tel" autocomplete="tel"></div>'+
      '<div class="form-group"><label for="lw">စကားဝှက်</label><div class="pw-wrap"><input id="lw" type="password" placeholder="••••••••" autocomplete="current-password"><button type="button" class="pw-toggle" id="togglePw" aria-label="စကားဝှက်ပြရန်">👁️</button></div></div>'+
      '<div id="le" class="msg msg-err hidden"></div>'+
      '<button class="btn btn-blue" id="bl" style="margin-top:8px">ဝင်ရောက်ရန်</button>'+
      '<p class="glass-note" style="text-align:center;font-size:11px;margin-top:10px">🔒 စကားဝှက်ကို လုံခြုံစွာ သိမ်းဆည်းထားသည်။ Admin အပါအဝင် မည်သူမှ မြင်၍မရပါ။</p>'+
      '<p style="text-align:right;margin-top:6px"><button type="button" id="openForgotPass" class="glass-link" style="background:none;font-size:12px;text-decoration:underline">🔑 စကားဝှက် မေ့နေပါသလား?</button></p>'+
      '<div id="loginStatus" style="margin-top:8px;font-size:12px;color:#dc2626;text-align:center"></div>'+
      '<button class="btn glass-secondary" id="goReg" style="margin-top:8px">+ အကောင့်အသစ် ဖွင့်ရန် (Shop / Biker)</button>'+
      '<p style="text-align:center;margin-top:10px"><button type="button" id="openTerms" class="glass-link" style="background:none;font-size:12px;text-decoration:underline">📜 စည်းမျဉ်းစည်းကမ်းများ ဖတ်ရန်</button></p>'+
      '<p style="text-align:center;margin-top:6px"><button type="button" class="openRateCard glass-link" style="background:none;font-size:12px;text-decoration:underline">📋 ပို့ခဇယား ကြည့်ရန်</button></p>'+
      '</div></div>';
  }

  function rRegister(){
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

    h+='<div class="kyc-upload-box"><label>🪪 မှတ်ပုံတင် (NRC) — အနောက်ဘက်ခြမ်း *</label>'+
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

    h+='<div class="kyc-upload-box"><label>🤳 NRC ကိုင်ပြီး Selfie *</label>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
      '<label class="btn-sm btn-indigo" style="display:inline-block;cursor:pointer">📷 ကင်မရာ<input type="file" id="rHoldNrcFileCam" accept="image/*" capture="user" style="display:none"></label>'+
      '<label class="btn-sm btn-gray" style="display:inline-block;cursor:pointer">📁 Gallery<input type="file" id="rHoldNrcFileGal" accept="image/*" style="display:none"></label>'+
      '</div>'+
      '<p class="upload-hint" style="font-size:11px;margin-top:6px">'+
      (reg.holdNrcFile ? '✅ ရွေးပြီးပါပြီ: ' + escapeHtml(reg.holdNrcFile.name) : 'NRC ကို မျက်နှာဘေးမှာ ကိုင်ပြီး ရိုက်ပါ — NRC နဲ့ မျက်နှာ နှစ်ခုလုံး ရှင်းရှင်း မြင်ရရမယ်') + '</p>'+
      (reg.holdNrcPreviewUrl ? '<img src="' + escapeHtml(reg.holdNrcPreviewUrl) + '" class="proof-thumb" style="margin-top:8px" alt="KYC">' : '') + '</div>';

    h+='<div class="form-group"><label for="rEmail">Gmail လိပ်စာ (OTP ပို့ရန်) *</label>'+
      '<input id="rEmail" type="email" value="'+escapeHtml(reg.email)+'" placeholder="name@gmail.com" autocomplete="email">'+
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

  function initMap(){
    var box=document.getElementById("mapBox");
    if(!box)return;
    if(typeof window.L==="undefined"){
      box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map ပုံရိပ် မပေါ်နိုင်ပါ။<br>မြို့နယ် ရွေးချယ်ရုံဖြင့် အကွာအဝေးကို အလိုအလျောက် တွက်ချက်ပေးပါမည်။</div>';
      return;
    }
    if(mapInst){try{mapInst.remove();}catch(e){}mapInst=null;}
    mapInst=window.L.map("mapBox").setView([form.doLat,form.doLng],13);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
      maxZoom:19,attribution:"© OpenStreetMap"
    }).addTo(mapInst);

    var puIcon=window.L.divIcon({
      html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪 ဆိုင်</div>',
      className:"",iconSize:[60,28],iconAnchor:[30,14]
    });
    var doIcon=window.L.divIcon({
      html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 ပို့ရန်</div>',
      className:"",iconSize:[66,28],iconAnchor:[33,14]
    });

    puMarker=window.L.marker([form.puLat,form.puLng],{icon:puIcon,draggable:true}).addTo(mapInst);
    doMarker=window.L.marker([form.doLat,form.doLng],{icon:doIcon,draggable:true}).addTo(mapInst);
    routeLine=window.L.polyline([[form.puLat,form.puLng],[form.doLat,form.doLng]],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(mapInst);

    function syncFromPins(movedWhich){
      var p1=puMarker.getLatLng(),p2=doMarker.getLatLng();
      form.puLat=p1.lat;form.puLng=p1.lng;
      form.doLat=p2.lat;form.doLng=p2.lng;
      routeLine.setLatLngs([[p1.lat,p1.lng],[p2.lat,p2.lng]]);

      if(movedWhich==="pickup"){
        var t1=nearestTownship(p1.lat,p1.lng);
        form.pickupTownship=t1.name;
        var sel1=document.getElementById("fpt");if(sel1)sel1.value=t1.name;
      }else{
        var t2=nearestTownship(p2.lat,p2.lng);
        form.dropoffTownship=t2.name;
        form.isDowntown=!!t2.dt;
        var sel2=document.getElementById("fdt");if(sel2)sel2.value=t2.name;
        var chk=document.getElementById("fdn");if(chk)chk.checked=form.isDowntown;
      }

      var km=calcRoadKm(p1.lat,p1.lng,p2.lat,p2.lng);
      form.distanceKm=km;
      var fk=document.getElementById("fk");if(fk)fk.value=km;
      updateFeePreview();

      fetch("https://router.project-osrm.org/route/v1/driving/"+p1.lng+","+p1.lat+";"+p2.lng+","+p2.lat+"?overview=full&geometries=geojson")
        .then(function(r){return r.json()})
        .then(function(d){
          if(d&&d.routes&&d.routes[0]){
            var roadKm=Math.max(0.5,Math.round((d.routes[0].distance/1000)*10)/10);
            form.distanceKm=roadKm;
            var fk2=document.getElementById("fk");if(fk2)fk2.value=roadKm;
            var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
            if(routeLine)routeLine.setLatLngs(coords);
            updateFeePreview();
          }
        }).catch(function(){});
    }

    puMarker.on("dragend",function(){syncFromPins("pickup")});
    doMarker.on("dragend",function(){syncFromPins("dropoff")});

    mapInst.on("click",function(e){
      if(pinMode==="pickup"){
        puMarker.setLatLng(e.latlng);
        syncFromPins("pickup");
      }else{
        doMarker.setLatLng(e.latlng);
        syncFromPins("dropoff");
      }
    });

    // Auto-GPS (shop): when the order form opens, read the shop's current
    // GPS once. If it is near the saved shop location, snap the pickup pin
    // to it (more accurate than the saved pin). If the owner is far from
    // the shop, keep the saved pin and show a note — the pickup must stay
    // at the shop, not wherever the owner happens to be.
    if(!formAutoGpsDone){
      formAutoGpsDone=true;
      try{
        var su=cur();
        if(navigator.geolocation&&su&&su.lat&&su.lng){
          navigator.geolocation.getCurrentPosition(function(pos){
            var lat=pos.coords.latitude,lng=pos.coords.longitude;
            if(calcRoadKm(lat,lng,su.lat,su.lng)<=1.5){
              form.puLat=lat;form.puLng=lng;
              if(puMarker)puMarker.setLatLng([lat,lng]);
              if(mapInst)mapInst.setView([lat,lng],14);
              syncFromPins("pickup");
            }else{
              formGpsNote="📍 သင် အခု ဆိုင်နဲ့ "+calcRoadKm(lat,lng,su.lat,su.lng)+" km ကွာနေတယ် — Pickup pin ကို ဆိုင်နေရာအတိုင်း ထားထားပါတယ်။";
              var gn=document.getElementById("gpsNote");
              if(gn)gn.textContent=formGpsNote;
            }
          },function(){},{timeout:6000,maximumAge:30000});
        }
      }catch(e){}
    }
    setTimeout(function(){if(mapInst)mapInst.invalidateSize()},200);
  }

  // Location: live tracking (shop watches the biker) + route view
  // (biker sees the road to the next stop) + live push (biker sends
  // their position while an order is active). The push only runs while
  // the app is open and an order is active — a plain web page cannot
  // track in the background, and nothing is sent when idle.
  function activeBikerOrders(){
    var u=cur();
    if(!u||u.role!=="biker")return [];
    return orders().filter(function(o){
      return o.bikerId===u.id&&(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up");
    });
  }
  function liveAgeText(ts){
    if(!ts)return "";
    var s=Math.max(0,Math.round((Date.now()-new Date(ts).getTime())/1000));
    if(s<60)return "⏱️ Biker တည်နေရာ: "+s+" စက္ကန့်အကြာက";
    return "⏱️ Biker တည်နေရာ: "+Math.floor(s/60)+" မိနစ်အကြာက";
  }
  function pushLiveLoc(){
    var u=cur();
    if(!u||u.role!=="biker"||!liveLoc||livePushPaused)return;
    var act=activeBikerOrders();
    if(!act.length)return;
    var now=new Date().toISOString();
    lastPushAt=Date.now();lastPushLatLng={lat:liveLoc.lat,lng:liveLoc.lng};
    act.forEach(function(o){
      o.bikerLat=liveLoc.lat;o.bikerLng=liveLoc.lng;o.bikerLocAt=now;
      if(sb){
        try{
          sb.from("orders").update({biker_lat:liveLoc.lat,biker_lng:liveLoc.lng,biker_loc_at:now}).eq("id",o.id).then(function(){},function(){});
        }catch(e){}
      }
    });
    saveOrders(orders());
  }
  function manageLivePush(){
    var u=cur();
    var need=!!(u&&u.role==="biker"&&!livePushPaused&&activeBikerOrders().length>0);
    if(need&&liveWatchId==null&&navigator.geolocation){
      try{
        liveWatchId=navigator.geolocation.watchPosition(function(pos){
          liveLoc={lat:pos.coords.latitude,lng:pos.coords.longitude,at:Date.now()};
          var now=Date.now();
          if(now-lastPushAt>15000||!lastPushLatLng||calcRoadKm(lastPushLatLng.lat,lastPushLatLng.lng,liveLoc.lat,liveLoc.lng)>0.05)pushLiveLoc();
        },function(){},{enableHighAccuracy:true,maximumAge:5000,timeout:10000});
        livePushTimer=setInterval(function(){if(liveLoc)pushLiveLoc();},15000);
      }catch(e){}
    }else if(!need&&liveWatchId!=null){
      try{navigator.geolocation.clearWatch(liveWatchId);}catch(e){}
      liveWatchId=null;
      if(livePushTimer){clearInterval(livePushTimer);livePushTimer=null;}
    }
  }
  function initTrackMap(){
    var o=orders().find(function(x){return x.id===trackOrderId});
    var box=document.getElementById("trackMapBox");
    if(!o||!box)return;
    if(trackMapInst&&trackMapFor===o.id)return;
    if(trackMapInst){try{trackMapInst.remove();}catch(e){}trackMapInst=null;}
    trackMapFor=o.id;
    if(typeof window.L==="undefined"){box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map မပေါ်နိုင်ပါ</div>';return;}
    var center=[16.81,96.16];
    if(o.bikerLat!=null)center=[o.bikerLat,o.bikerLng];
    else if(o.puLat!=null)center=[o.puLat,o.puLng];
    trackMapInst=window.L.map("trackMapBox");
    var tPts=[];
    if(o.puLat!=null)tPts.push([o.puLat,o.puLng]);
    if(o.doLat!=null)tPts.push([o.doLat,o.doLng]);
    if(o.bikerLat!=null)tPts.push([o.bikerLat,o.bikerLng]);
    if(tPts.length>1)trackMapInst.fitBounds(window.L.latLngBounds(tPts),{padding:[30,30]});
    else trackMapInst.setView(center,13);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(trackMapInst);
    var puIcon=window.L.divIcon({html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪 ဆိုင်</div>',className:"",iconSize:[60,28],iconAnchor:[30,14]});
    var doIcon=window.L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 ပို့ရန်</div>',className:"",iconSize:[66,28],iconAnchor:[33,14]});
    var bkIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏍️ Biker</div>',className:"",iconSize:[70,28],iconAnchor:[35,14]});
    if(o.puLat!=null)window.L.marker([o.puLat,o.puLng],{icon:puIcon}).addTo(trackMapInst);
    if(o.doLat!=null)window.L.marker([o.doLat,o.doLng],{icon:doIcon}).addTo(trackMapInst);
    if(o.puLat!=null&&o.doLat!=null){
      trackRouteLine=window.L.polyline([[o.puLat,o.puLng],[o.doLat,o.doLng]],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(trackMapInst);
      fetch("https://router.project-osrm.org/route/v1/driving/"+o.puLng+","+o.puLat+";"+o.doLng+","+o.doLat+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
        if(d&&d.routes&&d.routes[0]&&trackRouteLine){
          var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
          trackRouteLine.setLatLngs(coords);
        }
      }).catch(function(){});
    }
    if(o.bikerLat!=null)trackBikerMarker=window.L.marker([o.bikerLat,o.bikerLng],{icon:bkIcon}).addTo(trackMapInst);
    updateTrackMarker(o);
    setTimeout(function(){if(trackMapInst)trackMapInst.invalidateSize()},200);
  }
  function updateTrackMarker(o){
    var age=document.getElementById("trackLiveAge");
    if(age)age.textContent=liveAgeText(o.bikerLocAt)||(o.bikerLat!=null?"":"Biker တည်နေရာ မရသေးပါ — Biker app ဖွင့်ထားပြီး ပို့ဆောင်နေချိန်မှ ပေါ်မည်");
    var lbl=document.getElementById("trackLiveLabel");
    if(lbl)lbl.textContent="Biker: "+(o.bikerName||"—")+" · "+sl(o.status);
    if(!trackMapInst||o.bikerLat==null)return;
    var bkIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏍️ Biker</div>',className:"",iconSize:[70,28],iconAnchor:[35,14]});
    if(trackBikerMarker)trackBikerMarker.setLatLng([o.bikerLat,o.bikerLng]);
    else trackBikerMarker=window.L.marker([o.bikerLat,o.bikerLng],{icon:bkIcon}).addTo(trackMapInst);
  }
  // Admin live map: every biker with an active order, plotted from the
  // biker_lat/biker_lng the biker app pushes every ~15s. Same Leaflet/OSM
  // stack as the shop track map.
  function adminLiveOrders(){
    return orders().filter(function(o){
      return (o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up") && o.bikerId;
    });
  }
  function initAdminLiveMap(){
    var box=document.getElementById("adminLiveMapBox");
    if(!box)return;
    if(typeof window.L==="undefined"){box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map မပေါ်နိုင်ပါ</div>';return;}
    if(adminLiveMapInst){
      try{
        if(!document.contains(adminLiveMapInst.getContainer())){adminLiveMapInst.remove();adminLiveMapInst=null;adminLiveMarkers={};}
      }catch(e){adminLiveMapInst=null;adminLiveMarkers={};}
    }
    if(!adminLiveMapInst){
      adminLiveMapInst=window.L.map("adminLiveMapBox");
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(adminLiveMapInst);
      adminLiveMapInst.setView([16.81,96.16],12);
    }
    updateAdminLiveMap(true);
    setTimeout(function(){if(adminLiveMapInst)adminLiveMapInst.invalidateSize()},200);
  }
  function updateAdminLiveMap(fit){
    var act=adminLiveOrders();
    var list=document.getElementById("adminLiveList");
    if(list){
      if(act.length===0)list.innerHTML='<p style="color:#6b7280;font-size:13px">ပို့ဆောင်နေတဲ့ Biker မရှိသေးပါ</p>';
      else list.innerHTML=act.map(function(o){
        return '<p style="font-size:13px;margin:4px 0">🏍️ <b>'+escapeHtml(o.bikerName||"Biker")+'</b> · '+escapeHtml(o.id)+' · '+sl(o.status)+' · '+(o.bikerLat!=null?(liveAgeText(o.bikerLocAt)||"တည်နေရာ ရရှိ"):"တည်နေရာ မရသေးပါ")+'</p>';
      }).join("");
    }
    if(!adminLiveMapInst)return;
    var seen={}, pts=[], changed=false;
    act.forEach(function(o){
      if(o.bikerLat==null)return;
      seen[o.id]=true;
      pts.push([o.bikerLat,o.bikerLng]);
      if(adminLiveMarkers[o.id]){adminLiveMarkers[o.id].setLatLng([o.bikerLat,o.bikerLng]);}
      else{
        var icon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏍️ '+escapeHtml(o.bikerName||"Biker")+'</div>',className:"",iconSize:[110,28],iconAnchor:[55,14]});
        adminLiveMarkers[o.id]=window.L.marker([o.bikerLat,o.bikerLng],{icon:icon}).addTo(adminLiveMapInst);
        changed=true;
      }
    });
    Object.keys(adminLiveMarkers).forEach(function(id){
      if(!seen[id]){try{adminLiveMapInst.removeLayer(adminLiveMarkers[id]);}catch(e){}delete adminLiveMarkers[id];changed=true;}
    });
    if((fit||changed)&&pts.length>1)adminLiveMapInst.fitBounds(window.L.latLngBounds(pts),{padding:[30,30]});
    else if((fit||changed)&&pts.length===1)adminLiveMapInst.setView(pts[0],14);
  }
  function initRouteMap(){
    var o=orders().find(function(x){return x.id===routeOrderId});
    var box=document.getElementById("routeMapBox");
    if(!o||!box)return;
    if(routeMapInst&&routeMapFor===o.id)return;
    if(routeMapInst){try{routeMapInst.remove();}catch(e){}routeMapInst=null;}
    routeMapFor=o.id;
    if(typeof window.L==="undefined"){box.innerHTML='<div class="map-fallback">⚠️ အင်တာနက် မရှိသဖြင့် Map မပေါ်နိုင်ပါ</div>';return;}
    var myPos=(liveLoc&&Date.now()-liveLoc.at<600000)?{lat:liveLoc.lat,lng:liveLoc.lng}:null;
    var center=[16.81,96.16];
    if(myPos)center=[myPos.lat,myPos.lng];
    else if(o.puLat!=null)center=[o.puLat,o.puLng];
    routeMapInst=window.L.map("routeMapBox");
    var rPts=[];
    if(myPos)rPts.push([myPos.lat,myPos.lng]);
    if(o.puLat!=null)rPts.push([o.puLat,o.puLng]);
    if(o.doLat!=null)rPts.push([o.doLat,o.doLng]);
    if(rPts.length>1)routeMapInst.fitBounds(window.L.latLngBounds(rPts),{padding:[30,30]});
    else routeMapInst.setView(center,13);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(routeMapInst);
    var puIcon=window.L.divIcon({html:'<div style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪 ဆိုင်</div>',className:"",iconSize:[60,28],iconAnchor:[30,14]});
    var doIcon=window.L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 ပို့ရန်</div>',className:"",iconSize:[66,28],iconAnchor:[33,14]});
    var meIcon=window.L.divIcon({html:'<div style="background:#2563eb;color:#fff;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍 သင်</div>',className:"",iconSize:[56,28],iconAnchor:[28,14]});
    if(o.puLat!=null)window.L.marker([o.puLat,o.puLng],{icon:puIcon}).addTo(routeMapInst);
    if(o.doLat!=null)window.L.marker([o.doLat,o.doLng],{icon:doIcon}).addTo(routeMapInst);
    var target=null;
    if(o.status==="picked_up"&&o.doLat!=null)target=[o.doLat,o.doLng];
    else if(o.puLat!=null)target=[o.puLat,o.puLng];
    if(myPos){
      routeBikerMarker=window.L.marker([myPos.lat,myPos.lng],{icon:meIcon}).addTo(routeMapInst);
      if(target){
        routeLine2=window.L.polyline([[myPos.lat,myPos.lng],target],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(routeMapInst);
        fetch("https://router.project-osrm.org/route/v1/driving/"+myPos.lng+","+myPos.lat+";"+target[1]+","+target[0]+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
          if(d&&d.routes&&d.routes[0]&&routeLine2){
            var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
            routeLine2.setLatLngs(coords);
          }
        }).catch(function(){});
      }
    }else if(o.puLat!=null&&o.doLat!=null){
      routeLine2=window.L.polyline([[o.puLat,o.puLng],[o.doLat,o.doLng]],{color:"#2563eb",weight:4,dashArray:"6,6"}).addTo(routeMapInst);
      fetch("https://router.project-osrm.org/route/v1/driving/"+o.puLng+","+o.puLat+";"+o.doLng+","+o.doLat+"?overview=full&geometries=geojson").then(function(r){return r.json()}).then(function(d){
        if(d&&d.routes&&d.routes[0]&&routeLine2){
          var coords=d.routes[0].geometry.coordinates.map(function(c){return[c[1],c[0]]});
          routeLine2.setLatLngs(coords);
        }
      }).catch(function(){});
      if(navigator.geolocation){
        navigator.geolocation.getCurrentPosition(function(pos){
          liveLoc={lat:pos.coords.latitude,lng:pos.coords.longitude,at:Date.now()};
          if(routeMapInst&&routeMapFor===o.id){
            if(routeBikerMarker)routeBikerMarker.setLatLng([liveLoc.lat,liveLoc.lng]);
            else routeBikerMarker=window.L.marker([liveLoc.lat,liveLoc.lng],{icon:meIcon}).addTo(routeMapInst);
            var rPts2=[[liveLoc.lat,liveLoc.lng]];
            if(o.puLat!=null)rPts2.push([o.puLat,o.puLng]);
            if(o.doLat!=null)rPts2.push([o.doLat,o.doLng]);
            if(rPts2.length>1)routeMapInst.fitBounds(window.L.latLngBounds(rPts2),{padding:[30,30]});
          }
        },function(){},{timeout:8000});
      }
    }
    setTimeout(function(){if(routeMapInst)routeMapInst.invalidateSize()},200);
  }

  // Delivery PIN: a 4-digit code generated when the shop posts an order.
  // The shop tells it to the customer; the biker must enter it (as told
  // by the customer) to complete delivery. The PIN itself lives in the
  // order_pins table, which the biker can NEVER select — they only get a
  // true/false answer from the verify_delivery_pin RPC. So the PIN is
  // not sitting in the biker's local data. Orders created before PINs
  // have no pin row and the RPC lets them through (legacy).
  var orderPins={};
  function genPin(){
    try{
      var a=new Uint32Array(1);
      crypto.getRandomValues(a);
      return String(1000+(a[0]%9000));
    }catch(e){ return String(Math.floor(1000+Math.random()*9000)); }
  }
  async function saveOrderPin(orderId,pin){
    orderPins[orderId]=pin;
    if(!sb)return;
    try{await sb.from("order_pins").insert({order_id:orderId,pin:pin});}catch(e){}
  }
  async function syncOrderPins(){
    if(!sb)return;
    try{
      var r=await sb.from("order_pins").select("order_id,pin");
      if(!r.error&&Array.isArray(r.data)){
        r.data.forEach(function(x){if(x.order_id&&x.pin)orderPins[x.order_id]=String(x.pin);});
      }
    }catch(e){}
  }
  async function verifyDeliveryPin(oid,pin){
    if(!sb)return true;
    try{
      var r=await sb.rpc("verify_delivery_pin",{p_order_id:oid,p_pin:pin||""});
      if(r&&r.error){
        if(/PGRST202|Could not find the function/i.test(r.error.message||""))return true;
        return false;
      }
      return r.data===true;
    }catch(e){return true;}
  }
  // Hero-card helpers (biker design 1 / shop design A): 4-step timeline.
  var HERO_STEPS=["accepted","arrived_shop","picked_up","delivered"];
  var HERO_STEP_LABELS=["လက်ခံပြီး","ဆိုင်ရောက်","ပစ္စည်းယူပြီး","ပို့ပြီး"];
  function heroTimeline(o){
    var idx=HERO_STEPS.indexOf(o.status);
    if(idx<0)return "";
    var h='<div class="hero-tl">';
    HERO_STEPS.forEach(function(s,i){
      var cls=i<idx?" done":(i===idx?" now":"");
      h+='<div class="hero-step'+cls+'"><div class="dot">'+(i<idx?"✓":(i+1))+'</div><p>'+HERO_STEP_LABELS[i]+'</p></div>';
    });
    return h+'</div>';
  }
  function heroAmounts(o){
    return '<div class="hero-amt"><div><div class="l">ပစ္စည်းဖိုး</div><div class="v">'+n(o.itemPrice)+'</div></div><div><div class="l">ပို့ခ</div><div class="v">'+n(o.deliveryFee)+'</div></div><div><div class="l">ကောက်ရန်</div><div class="v big">'+n(o.totalAmount)+' ကျပ်</div></div></div><div style="text-align:center;font-size:11px;color:#065f46;background:#ecfdf5;padding:5px 0;border-top:1px solid #d1fae5">🔒 ပို့ခ သော့ခတ်ပြီး — တင်ချိန်က ဈေးအတိုင်း</div>';
  }
  // Weight surcharge (decided 2026-12-04): up to 4 kg free, then +500
  // per kg over 4 kg (partial kg counts as a full kg, same ceil rule
  // as the distance fee). The shop declares the kg; the biker verifies
  // it at pickup (anti-lying rule A).
  function weightFee(kg){kg=Number(kg)||0;if(kg<=4)return 0;return Math.ceil(kg-4)*500;}
  function kgSizeLine(o){
    var kg=(o.weightKg!=null?Number(o.weightKg):0);
    var s=o.size||"";
    if(!kg&&!s)return "";
    var t='<p>⚖️ အလေးချိန်: <b>'+kg+' kg</b>';
    if(o.weightSurcharge>0)t+=' <span style="color:#92400e">(အပို +'+n(o.weightSurcharge)+' ကျပ်)</span>';
    if(s)t+=' · 📦 အရွယ်အစား: <b>'+escapeHtml(s)+'</b>';
    if(s==="ကြီး")t+=' <span style="color:#dc2626;font-weight:700">🚗 ကားလိုသည်</span>';
    return t+'</p>';
  }
  var heroOrderId=null,shopHeroOrderId=null;
  function rShop(u){
    var os=orders().filter(function(o){return o.shopId===u.id});
    var fd=fee(form.distanceKm,form.isDowntown);var fw=weightFee(form.weightKg);var f=fd+fw;
    var h='<div class="header"><div><h1><span class="id-chip">'+(u.codeId||"")+'</span>'+escapeHtml(u.shopName)+'</h1><p>'+(u.isVerified?"✅ Verified":"⏳ Pending KYC")+' · '+(u.tier==="trusted"?"Trusted":"New")+' · ပြီးမြောက် '+(u.completedOrders||0)+' ကြောင်း</p></div><button id="bell" style="background:none;font-size:18px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button><button id="chgPw" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">စကားဝှက်</button><button id="lo" style="color:#dc2626;font-size:13px;background:none;font-weight:600">ထွက်ရန်</button></div><div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
    if(u.isSuspended){
      h+='<div class="sub-banner sub-exp"><span>🚫 သင့်အကောင့်ကို Admin မှ ယာယီ ရပ်ဆိုင်းထားပါသည်</span></div>';
    }else if(!u.isVerified){
      h+='<div class="sub-banner sub-exp"><span>⏳ သင့်အကောင့် (NRC/Selfie/Gmail) ကို Admin မှ စစ်ဆေးနေဆဲ ဖြစ်ပါသည် (New Shop Limit ၃၀,၀၀၀ ကျပ်ဖြင့် စမ်းသပ်တင်နိုင်သည်)</span></div>';
    }
    var shopActiveCount=os.filter(function(o){return o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up"}).length;
    var shopDoneCount=os.filter(function(o){return o.status==="delivered"}).length;
    h+='<div style="display:flex;gap:8px;margin-bottom:10px"><div class="stat" style="flex:1"><p class="num">'+os.length+'</p><p class="lbl">အော်ဒါစုစုပေါင်း</p></div><div class="stat" style="flex:1"><p class="num" style="color:#4f46e5">'+shopActiveCount+'</p><p class="lbl">ပို့နေဆဲ</p></div><div class="stat" style="flex:1"><p class="num" style="color:#16a34a">'+shopDoneCount+'</p><p class="lbl">ပို့ပြီး</p></div></div>';
    var _bgAll=shopGroups(os).filter(function(g){return g.kind==="bulk";});
    var _bgAct=_bgAll.filter(function(g){return bulkGroupActive(g);});
    if(_bgAll.length>0)h+='<p style="font-size:12px;color:#1d4ed8;margin:-4px 2px 10px">📦 အစုလိုက်: '+_bgAll.length+' စုံ · ပို့နေသည် '+_bgAct.length+' စုံ</p>';
    h+='<button class="btn btn-green" id="tf" style="margin-bottom:8px;font-size:15px;padding:13px">'+(shopTab==="form"?"✕ ပိတ်ရန်":"+ အော်ဒါအသစ် တင်ရန် (အရေးပေါ် · ဒီနေ့ ရောက်)")+'</button>';
    h+='<button class="btn btn-blue" id="tfb" style="margin-bottom:8px;font-size:15px;padding:13px">'+(shopTab==="bulk"?"✕ ပိတ်ရန်":"📦 အစုလိုက် အော်ဒါ တင်ရန် (၅/၁၀ ခု · မနက်ဖြန် ရောက်)")+'</button>';
    h+='<p style="display:flex;justify-content:space-between;margin:0 2px 14px"><button type="button" class="openRateCard" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📋 ပို့ခဇယား</button><button id="shopTrackBtn" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📦 အော်ဒါ ခြေရာခံရန် ›</button></p>';
    h+='<div id="shopTrackBox" class="card" style="display:none;margin-bottom:14px">';
    h+='<h3 style="font-weight:700;margin-bottom:8px">အော်ဒါ ခြေရာခံရန်</h3>';
    h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
    h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
    h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
    h+='<div id="trackResult" style="margin-top:12px"></div></div>';
    if(shopTab==="form"){
      h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">မြေပုံပေါ်တွင် နေရာထောက်ပါ</h2>';
      h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">မြေပုံပေါ် နှိပ်၍ (သို့) Pin ကို လက်ဖြင့် ဆွဲရွှေ့ပြီး အကွာအဝေး တွက်ပါ</p>';
      h+='<div class="pin-mode-bar">';
      h+='<button type="button" class="pin-btn'+(pinMode==="pickup"?" active-pu":"")+'" id="btnPinPu">🏪 ဆိုင်နေရာ (Pick-up)</button>';
      h+='<button type="button" class="pin-btn'+(pinMode==="dropoff"?" active-do":"")+'" id="btnPinDo">📍 ပို့ရမည့်နေရာ (Drop-off)</button>';
      h+='<button type="button" class="pin-btn" id="btnMyLoc" style="flex:0.7">🎯 GPS</button>';
      h+='</div>';
      h+='<div class="map-wrap"><div id="mapBox"></div></div>';
      h+='<p id="gpsNote" style="font-size:12px;color:#6b7280;margin:2px 0 8px">'+escapeHtml(formGpsNote)+'</p>';

      h+='<div class="row"><div class="form-group"><label>ပစ္စည်းတန်ဖိုး (ကျပ်)</label><input id="fp" type="number" value="'+form.itemPrice+'"></div>';
      h+='<div class="form-group"><label>အကွာအဝေး (km - Auto)</label><input id="fk" type="number" step="0.1" value="'+form.distanceKm+'" style="background:#eff6ff;font-weight:700;color:#1d4ed8"></div></div>';
      h+='<div class="row"><div class="form-group"><label>အလေးချိန် (kg) *</label><input id="fkg" type="number" step="0.1" min="0" value="'+(form.weightKg||"")+'" placeholder="ဥပမာ 2.5"></div>';
      h+='<div class="form-group"><label>အရွယ်အစား</label><select id="fsz"><option'+(form.size==="သေး"?' selected':'')+'>သေး</option><option'+(form.size==="အလတ်"?' selected':'')+'>အလတ်</option><option'+(form.size==="ကြီး"?' selected':'')+'>ကြီး</option></select></div></div>';
      h+='<p style="font-size:11px;color:#6b7280;margin-top:-8px;margin-bottom:10px">4 kg အထိ ပုံမှန်ဈေး · ကျော်ရင် 1 kg ကို 500 ကျပ် ထပ်ပေါင်းမယ် · ကြီး (တီဗီ/ပရိဘောဂ) ဆို ကား Biker ပဲ မြင်ရမယ်</p>';
      h+='<p style="font-size:11px;color:#6b7280;margin-top:-8px;margin-bottom:10px">'+(u.tier==="new"?"* ဆိုင်အသစ် အများဆုံး ၃၀,၀၀၀ ကျပ် (၅ ကြောင်းပြည့်လျှင် ၁ သိန်းတိုးမည်)":"* Trusted ဆိုင် အများဆုံး ၁၀၀,၀၀၀ ကျပ်")+'</p>';

      h+='<div class="row"><div class="form-group"><label>ယူရမည့် လိပ်စာ</label><select id="fpt">'+TS_DATA.map(function(t){return '<option'+(form.pickupTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
      h+='<div class="form-group"><label>ပို့ပေးရမယ့် လိပ်စာ</label><select id="fdt">'+TS_DATA.map(function(t){return '<option'+(form.dropoffTownship===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div></div>';

      h+='<div class="form-group"><label>လာယူရမယ့် လိပ်စာ အတိအကျ</label><input id="fpu" type="text" value="'+escapeHtml(form.pickupAddress||u.address||"")+'" placeholder="ဆိုင်လိပ်စာ"></div>';
      h+='<div class="form-group"><label>ပို့ပေးရမယ့် လိပ်စာ အတိအကျ</label><input id="fdo" type="text" value="'+escapeHtml(form.dropoffAddress)+'" placeholder="အိမ်နံပါတ်၊ လမ်း၊ ရပ်ကွက်"></div>';

      h+='<div class="row"><div class="form-group"><label>Customer နာမည်</label><input id="fcn" type="text" value="'+escapeHtml(form.customerName)+'" placeholder="အမည်"></div>';
      h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="fcp" type="text" value="'+escapeHtml(form.customerPhone)+'" placeholder="09xxxxxxxxx"></div></div>';

      h+='<div class="fee-box"><div class="line"><span>ပစ္စည်းတန်ဖိုး (Biker ကြိုရှင်းမည်)</span><span id="lblItem">'+n(form.itemPrice)+' ကျပ်</span></div>';
      h+='<div class="line"><span>ပို့ခ (<span id="lblKm">'+form.distanceKm+'</span> km)</span><span id="lblFee">'+n(fd)+' ကျပ်</span></div>';
      h+='<div class="line" id="lblWRow" style="'+(fw>0?'':'display:none')+'"><span>အလေးချိန် ထပ်ပေါင်း (<span id="lblKg">'+(form.weightKg||0)+'</span> kg)</span><span id="lblWFee">'+n(fw)+' ကျပ်</span></div>';
      h+='<div class="total"><span>Customer ထံမှ ကောက်ခံမည့်ငွေ</span><span id="lblTotal">'+n(Number(form.itemPrice)+f)+' ကျပ်</span></div></div>';
      h+='<button class="btn btn-green" id="co">အော်ဒါတင်မည်</button></div>';
    }
    if(shopTab==="bulk"){
      var bOrigin=bulkTsByName(bulkOrigin||(u.lat!=null?nearestTownship(u.lat,u.lng).name:form.pickupTownship));
      var bInfo=bulkCollectInfo();
      h+='<div class="card"><h2 style="font-weight:700;margin-bottom:8px">📦 အစုလိုက် အော်ဒါ တင်ရန် (Bulk)</h2>';
      h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">ဒီနေ့ ကောက် → မနက်ဖန် ဒါမှမဟုတ် တဘက်ခါ ရောက် · နေ့ချင်း မပါဘူး · Biker က ပစ္စည်းဖိုး အကုန် ကြိုရှင်းပေးမည် · PIN မပါဘူး (ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်)</p>';
      h+='<div style="display:flex;gap:8px;margin-bottom:10px"><button type="button" class="blkTier" data-tier="5" style="flex:1;padding:12px;border-radius:10px;border:2px solid '+(bulkTier===5?'#2563eb':'#e5e7eb')+';background:'+(bulkTier===5?'#eff6ff':'#fff')+';font-weight:700;font-size:15px">၅ ခု</button><button type="button" class="blkTier" data-tier="10" style="flex:1;padding:12px;border-radius:10px;border:2px solid '+(bulkTier===10?'#2563eb':'#e5e7eb')+';background:'+(bulkTier===10?'#eff6ff':'#fff')+';font-weight:700;font-size:15px">၁၀ ခု</button></div>';
      h+='<div class="form-group"><label>ဆိုင်ရှိရာ မြို့နယ် (ထွက်ခွာ)</label><select id="blkOrigin">'+TS_DATA.map(function(t){return '<option'+(bOrigin.name===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div>';
      h+='<p style="font-size:12px;color:#1d4ed8;margin-bottom:10px">📅 '+(bInfo.today?'ဒီနေ့':'မနက်ဖြန်')+' ကောက်မည် (၁၄:၀၀ နောက်ဆုံး) · ရောက်မည့်ရက်: '+fmtDate(bInfo.deadline.getTime())+' နောက်ဆုံးထား</p>';
      for(var bi=0;bi<bulkTier;bi++){
        var lg=bulkLegs[bi];
        h+='<div style="border:1px solid #e5e7eb;border-radius:10px;padding:10px;margin-bottom:10px"><p style="font-weight:700;margin-bottom:8px">ပစ္စည်း '+(bi+1)+' <span id="blkFee'+bi+'" style="float:right;color:#1d4ed8"></span></p>';
        h+='<div class="row"><div class="form-group"><label>ပစ္စည်းတန်ဖိုး (ကျပ်) *</label><input id="blk_p'+bi+'" type="number" value="'+(lg.price||"")+'" placeholder="ဥပမာ 20000"></div>';
        h+='<div class="form-group"><label>အလေးချိန် (kg) *</label><input id="blk_kg'+bi+'" type="number" step="0.1" min="0" value="'+(lg.kg||"")+'" placeholder="ဥပမာ 2.5"></div></div>';
        h+='<div class="row"><div class="form-group"><label>အရွယ်အစား</label><select id="blk_sz'+bi+'"><option'+(lg.size==="သေး"?' selected':'')+'>သေး</option><option'+(lg.size==="အလတ်"?' selected':'')+'>အလတ်</option><option'+(lg.size==="ကြီး"?' selected':'')+'>ကြီး</option></select></div>';
        h+='<div class="form-group"><label>ပို့ရမည့် မြို့နယ် *</label><select id="blk_dt'+bi+'"><option value="">— ရွေးပါ —</option>'+TS_DATA.map(function(t){return '<option'+(lg.dest===t.name?' selected':'')+'>'+escapeHtml(t.name)+'</option>'}).join("")+'</select></div></div>';
        h+='<div class="row"><div class="form-group"><label>Customer နာမည် *</label><input id="blk_cn'+bi+'" type="text" value="'+escapeHtml(lg.cn)+'" placeholder="အမည်"></div>';
        h+='<div class="form-group"><label>Customer ဖုန်း *</label><input id="blk_cp'+bi+'" type="text" value="'+escapeHtml(lg.cp)+'" placeholder="09xxxxxxxxx"></div></div>';
        h+='</div>';
      }
      h+='<div class="fee-box"><div class="line"><span>ပို့ခ စုစုပေါင်း (<span id="blkLegCount">'+bulkTier+'</span> နေရာ)</span><span id="blkFeeTotal">0 ကျပ်</span></div>';
      h+='<div class="line"><span>ပစ္စည်းဖိုး စုစုပေါင်း (Biker ကြိုရှင်းမည်)</span><span id="blkPrepayTotal">0 ကျပ်</span></div>';
      h+='<div class="line"><span>စုစုပေါင်း အလေးချိန်</span><span id="blkWeightTotal">0 kg</span></div>';
      h+='<div class="line" id="blkCarRow" style="display:none"><span style="color:#dc2626;font-weight:700">🚗 ကားလိုသည်</span><span id="blkCarWhy" style="color:#dc2626;font-size:12px"></span></div>';
      h+='<div class="total"><span>Customer များ ထံမှ ကောက်ခံမည့်ငွေ စုစုပေါင်း</span><span id="blkGrandTotal">0 ကျပ်</span></div></div>';
      h+='<p style="font-size:11px;color:#6b7280;margin-bottom:10px">လိပ်စာ အတိအကျ ဖြည့်စရာ မလိုပါ — ပစ္စည်းပေါ်က ဘောင်ချာမှာ လိပ်စာ အပြည့်အစုံ ပါတယ်။ Biker က ဆိုင်ရောက်မှ ဘောင်ချာဖတ်ပြီး ပို့မည်။ မြို့နယ် မကိုက်ရင် အဲဒီ တစ်လက် ပဲ ပယ်မည်။</p>';
      h+='<button class="btn btn-blue" id="cob">အစုလိုက် အော်ဒါ တင်မည် ('+bulkTier+' ခု)</button></div>';
    }
    if(os.length>0)h+='<div style="display:flex;gap:6px;margin-bottom:10px"><button type="button" class="fchip'+(shopOrderFilter==="all"?" active":"")+'" data-f="all">အားလုံး</button><button type="button" class="fchip'+(shopOrderFilter==="same"?" active":"")+'" data-f="same">အရေးပေါ်</button><button type="button" class="fchip'+(shopOrderFilter==="bulk"?" active":"")+'" data-f="bulk">အစုလိုက်</button></div>';
    var shopGroupsAll=shopGroups(os);
    var shopGroups=shopGroupsAll.filter(function(g){return shopOrderFilter==="all"||(shopOrderFilter==="same"&&g.kind==="same")||(shopOrderFilter==="bulk"&&g.kind==="bulk");});
    var heroGroup=shopGroups.find(function(g){return (g.kind==="same"&&g.order.id===shopHeroOrderId)||(g.kind==="bulk"&&g.code===shopHeroOrderId);})
      ||shopGroups.find(function(g){return g.kind==="bulk"?bulkGroupActive(g):(g.order.status==="accepted"||g.order.status==="arrived_shop"||g.order.status==="picked_up");})
      ||shopGroups.find(function(g){return g.kind==="bulk"?g.legs.every(function(l){return l.status==="pending";}):g.order.status==="pending";})
      ||shopGroups[0]||null;
    if(shopGroups.length===0){
      h+='<div class="card empty">'+(os.length===0?'အော်ဒါ မရှိသေးပါ':'ဒီအမျိုးအစား အော်ဒါ မရှိသေးပါ')+'</div>';
    }else if(heroGroup){
      if(heroGroup.kind==="bulk"){
        var bg=heroGroup;
        var bDone=bulkDoneCount(bg.legs);
        var bFee=bg.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
        var bPre=bg.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
        var bActiveLeg=bg.legs.find(function(l){return l.status==="accepted"||l.status==="arrived_shop"||l.status==="picked_up";});
        var bPendingLegs=bg.legs.filter(function(l){return l.status==="pending";});
        h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">📦 အစုလိုက် အော်ဒါ</h2>';
        h+='<div class="card" style="overflow:hidden;border-left:4px solid #2563eb"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">BULK · '+bg.tier+' ခု · ပို့နေသည် '+bDone+'/'+bg.legs.length+'</div><p class="oid" style="margin-top:2px">'+bg.code+' · ရောက်မည့်ရက်: '+(bg.deadline?fmtDate(new Date(bg.deadline+"T00:00:00").getTime()):"-")+'</p></div>';
        h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
        bg.legs.forEach(function(l){
          h+='<p>'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(l.bikerName?' · '+escapeHtml(l.bikerName):'')+' <button class="btn-sm btn-blue bCopyTrack" data-id="'+l.id+'" style="padding:2px 8px;font-size:12px">🔗</button></p>';
        });
        h+='</div>';
        h+='<div style="padding:10px 14px;font-size:13px;border-top:1px solid #f3f4f6"><p>ပို့ခ စုစုပေါင်း: <b>'+n(bFee)+' ကျပ်</b> · Biker ကြိုရှင်းမည်: <b>'+n(bPre)+' ကျပ်</b></p></div>';
        h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="badge badge-'+bulkGroupStatus(bg)+'">'+(bDone===bg.legs.length?'ပို့ပြီး':('ပို့နေသည် '+bDone+'/'+bg.legs.length))+'</span>';
        if(bPendingLegs.length===bg.legs.length)h+='<button class="btn-sm btn-red bBulkCancel" data-code="'+bg.code+'" style="padding:10px 12px;font-size:13px">ပယ်ဖျက်</button>';
        if(bActiveLeg)h+='<button class="btn-sm btn-blue bTrackLive" data-id="'+bActiveLeg.id+'" style="padding:10px 12px;font-size:13px">📍 Live ကြည့်ရန်</button>';
        h+='</div></div>';
      }else{
      var o=heroGroup.order;
      var stepIdx=HERO_STEPS.indexOf(o.status);
      var heroTitle=(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")?"🚚 အခု ပို့နေဆဲ":"📌 အော်ဒါ အသေးစိတ်";
      h+='<h2 style="font-weight:700;font-size:16px;margin-bottom:10px">'+heroTitle+'</h2>';
      h+='<div class="card" style="overflow:hidden;border-left:4px solid #16a34a"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">'+(stepIdx>=0?sl(o.status)+' · အဆင့် '+(stepIdx+1)+'/4':sl(o.status))+'</div><p class="oid" style="margin-top:2px">'+o.id+' · '+escapeHtml(o.customerName)+'</p></div>';
      h+=heroTimeline(o);
      h+=heroAmounts(o);
      h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
      h+=kgSizeLine(o);
      h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' (<b>'+o.distanceKm+' km</b>)</p>';
      if(o.bikerName)h+='<p style="color:#2563eb;font-weight:500">Biker: '+(o.bikerCodeId?'['+o.bikerCodeId+'] ':'')+escapeHtml(o.bikerName)+'</p>';
      if(o.customerPhone)h+='<p>📞 Customer: '+escapeHtml(o.customerName)+' · <a href="tel:'+escapeHtml(o.customerPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.customerPhone)+'</a></p>';
      if(orderPins[o.id])h+='<p style="color:#92400e;font-weight:700">🔑 Delivery PIN: '+escapeHtml(orderPins[o.id])+' <span style="font-weight:400;font-size:12px">(Customer ကို ပြောထားပါ)</span></p>';
      if(o.status==="returned")h+='<p style="color:#dc2626;font-size:12px">⚠️ Customer ပစ္စည်းငြင်းပယ်၍ Return Fee ('+n(Math.round(o.deliveryFee*0.5))+' ကျပ်) ပေးချေရမည်</p>';
      h+='</div>';
      h+=renderPhotoStrip(o);
      h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="badge badge-'+o.status+'">'+sl(o.status)+'</span>';
      if(o.unsynced)h+='<span class="badge" style="background:#fef3c7;color:#92400e">⚠️ အွန်လိုင်းသို့ မပို့ရသေး</span>';
      if(o.status==="pending")h+='<button class="btn-sm btn-red bsc" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">ပယ်ဖျက်</button>';
      if(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")h+='<button class="btn-sm btn-blue bTrackLive" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">📍 Live ကြည့်ရန်</button>';
      if(o.status!=="cancelled")h+='<button class="btn-sm btn-blue bCopyTrack" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">🔗 Tracking Link ကူးယူရန်</button>';
      h+='</div></div>';
      } // end same-day hero else
      var shopOtherGroups=shopGroups.filter(function(g){return g!==heroGroup;});
      if(shopOtherGroups.length>0){
        h+='<h2 style="font-weight:700;font-size:16px;margin:14px 0 10px">အော်ဒါမှတ်တမ်း ('+shopGroups.length+')</h2>';
        shopOtherGroups.forEach(function(g){
          if(g.kind==="bulk"){
            var d2=bulkDoneCount(g.legs);
            var f2=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
            h+='<div class="mini-row bulkHeroPick" data-code="'+g.code+'" style="border-left:4px solid #2563eb"><div><div class="t1">📦 '+g.code+' · BULK '+g.tier+' ခု</div><div class="t2">ပို့နေသည် '+d2+'/'+g.legs.length+' · ပို့ခ '+n(f2)+' ကျပ် · '+escapeHtml(g.legs.map(function(l){return l.dropoffTownship;}).join("၊ "))+'</div></div><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d2===g.legs.length?'ပို့ပြီး':sl(bulkGroupStatus(g)))+'</span></div>';
          }else{
            var x=g.order;
            h+='<div class="mini-row shopHeroPick" data-id="'+x.id+'" style="border-left:4px solid #16a34a"><div><div class="t1">'+x.id+' · '+escapeHtml(x.customerName)+'</div><div class="t2">'+escapeHtml(x.pickupTownship)+' → '+escapeHtml(x.dropoffTownship)+' · '+n(x.totalAmount)+' ကျပ်</div></div><span class="badge badge-'+x.status+'">'+sl(x.status)+'</span></div>';
          }
        });
      }
    }
    h+='<div class="bottom-nav">'+
      '<button class="'+(shopTab==="list"?"active":"")+'" data-nav="home">🏠<br>ပင်မ</button>'+
      '<button class="'+(shopTab==="form"?"active":"")+'" data-nav="orders">➕<br>အော်ဒါတင်</button>'+
      '<button data-nav="track">🔍<br>ခြေရာခံ</button>'+
      '<button data-nav="profile">👤<br>ပရိုဖိုင်</button>'+
      '</div>';
    return h+'</div>';
  }

  function rBiker(u){
    var all=orders(),av=all.filter(function(o){return o.status==="pending"&&!(o.size==="ကြီး"&&u.vehicle!=="ကား")}),my=all.filter(function(o){return o.bikerId===u.id});
  var avAll=all.filter(function(o){return o.status==="pending";});
  var avGroups=shopGroups(avAll).filter(function(g){
    if(g.kind==="same")return !(g.order.size==="ကြီး"&&u.vehicle!=="ကား");
    return !bulkCarNeeded(g)||u.vehicle==="ကား";
  });
    var subOk=isSubActive(u);
    var h='<div class="header"><div><h1><span class="id-chip">'+(u.codeId||"")+'</span>'+escapeHtml(u.name)+(u.isVerified?" ✅":" ⏳")+'</h1><p>Delivery Partner</p></div><button id="bell" style="background:none;font-size:18px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button><button id="chgPw" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">စကားဝှက်</button><button id="lo" style="color:#dc2626;font-size:13px;background:none;font-weight:600">ထွက်ရန်</button></div><div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';

    if(u.isSuspended){
      h+='<div class="sub-banner sub-exp"><span>🚫 သင့်အကောင့်ကို Admin မှ ယာယီ ရပ်ဆိုင်းထားပါသည်</span></div>';
    }else if(!u.isVerified){
      h+='<div class="sub-banner sub-exp"><span>⚠️ Admin မှ NRC/Selfie/Gmail Verify မလုပ်ရသေးပါ</span></div>';
    } else if(!subOk){
      h+='<div class="sub-banner sub-exp"><span>⚠️ Subscription သက်တမ်းကုန်ဆုံးနေပါသည်</span><button class="btn-sm btn-red" id="goSub">သက်တမ်းတိုးရန်</button></div>';
    } else if(onTrial(u)){
      var tl=trialDaysLeft(u);
      if(tl<=3){
        h+='<div class="sub-banner" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a"><span>🎁 အခမဲ့ စမ်းသုံးနေသည် — '+tl+' ရက် ကျန်ပါတယ် (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span><button class="btn-sm btn-red" id="goSub">သက်တမ်းတိုးရန်</button></div>';
      }else{
        h+='<div class="sub-banner sub-ok"><span>🎁 အခမဲ့ စမ်းသုံးနေသည် — '+tl+' ရက် ကျန်ပါတယ် (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span></div>';
      }
    } else {
      h+='<div class="sub-banner sub-ok"><span>✅ Subscription Active (ကုန်ဆုံးရက်: '+fmtDate(subEndTs(u))+')</span></div>';
    }
    var cr=cancelRate(u);
    if(cr>=20){
      h+='<div class="sub-banner sub-exp"><span>⚠️ Cancel Rate '+cr+'% (20% ကျော်) — အော်ဒါ လက်ခံခွင့် ယာယီ ရပ်ဆိုင်း</span></div>';
    }else if(cr>=10){
      h+='<div class="sub-banner" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a"><span>⚠️ Cancel Rate '+cr+'% — သတိထားပါ</span></div>';
    }

    h+='<div class="tabs"><button class="tab'+(bikerTab==="available"?" active":"")+'" data-t="available">ရနိုင်သော အော်ဒါ ('+avGroups.length+')</button>';
    h+='<button class="tab'+(bikerTab==="my"?" active":"")+'" data-t="my">ကျွန်ုပ်၏ အော်ဒါ ('+my.length+')</button></div>';
    h+='<p style="text-align:right;margin:8px 2px 0"><button type="button" class="openRateCard" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📋 ပို့ခဇယား ကြည့်ရန် ›</button></p>';

    if(bikerTab==="available"){
      var unc=unreadCount("biker");
      if(unc>0){
        h+='<div class="card" id="availNotif" style="background:#fef2f2;border:1px solid #fecaca;cursor:pointer;margin-bottom:12px">'+
          '<p style="font-weight:700;color:#dc2626">🔔 အော်ဒါအသစ် '+unc+' ခု ရှိပါသည်</p>'+
          '<p style="font-size:12px;color:#991b1b">နှိပ်ပြီး ကြည့်ပါ</p></div>';
      }
      if(avGroups.length===0)h+='<div class="card empty">လောလောဆယ် ရနိုင်သော အော်ဒါ မရှိပါ</div>';
      else avGroups.forEach(function(g){
        if(g.kind==="same"){
          var o=g.order;
          h+='<div class="card"><div class="order-row"><div class="order-info"><p class="oid">'+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p>';
          h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' (<b>'+o.distanceKm+' km</b>)</p>';
          h+=kgSizeLine(o);
          h+='<p>ဆိုင်မှာစိုက်ရမည်: <b>'+n(o.itemPrice)+'</b> · ပို့ခအမြတ်: <b style="color:#16a34a">'+n(o.deliveryFee)+'</b> ကျပ် 🔒</p>';
          h+='<p style="font-size:11px;color:#9ca3af">လိပ်စာအတိအကျကို လက်ခံပြီးမှ တွေ့ရမည်</p></div>';
          h+='<button class="btn-sm btn-orange ba" data-id="'+o.id+'">လက်ခံမည်</button></div></div>';
        }else{
          var bFee=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
          var bPre=g.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
          var bKg=bulkTotalKg(g),bCar=bulkCarNeeded(g);
          h+='<div class="card" style="border-left:4px solid #2563eb"><div class="order-row"><div class="order-info"><p class="oid">📦 '+g.code+' · BULK '+g.tier+' ခု · '+escapeHtml(g.legs[0].shopName)+'</p>';
          h+='<p>'+escapeHtml(g.legs[0].pickupTownship)+' → မြို့နယ် '+g.legs.length+' ခု ('+escapeHtml(g.legs.map(function(l){return l.dropoffTownship;}).join("၊ "))+')</p>';
          g.legs.forEach(function(l){
            h+='<p style="font-size:12px">'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+n(l.deliveryFee)+' ကျပ် · '+(Math.round(Number(l.weightKg||0)*10)/10)+' kg'+(l.size==="ကြီး"?' · 🚗':'')+'</p>';
          });
          h+='<p>ဆိုင်မှာစိုက်ရမည် (ကြိုရှင်း): <b>'+n(bPre)+'</b> · ပို့ခအမြတ်: <b style="color:#16a34a">'+n(bFee)+'</b> ကျပ် 🔒</p>';
          h+='<p>စုစုပေါင်း အလေးချိန်: '+(Math.round(bKg*10)/10)+' kg'+(bCar?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+'</p>';
          h+='<p style="font-size:12px;color:#1d4ed8">📅 ရောက်မည့်ရက်: '+(g.deadline?fmtDate(new Date(g.deadline+"T00:00:00").getTime()):"-")+' နောက်ဆုံးထား</p>';
          h+='<p style="font-size:11px;color:#9ca3af">အကုန်လုံး တစ်ခါတည်း ယူရမည် — တစ်ဝက်ပဲ ယူလို့ မရပါ · PIN မပါဘူး (ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်)</p></div>';
          h+='<button class="btn-sm btn-orange bBulkAccept" data-code="'+g.code+'">အကုန်လုံး ယူမည် ('+g.tier+' ခု)</button></div></div>';
        }
      });
    }

    if(bikerTab==="my"){
      var myActive=my.filter(function(o){return o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up"});
      // Hero card (design 1): one order in full detail, the rest as
      // compact rows. Tap a row to make that order the hero.
      var myGroups=shopGroups(my);
      var myHeroGroup=myGroups.find(function(g){return (g.kind==="same"&&g.order.id===heroOrderId)||(g.kind==="bulk"&&g.code===heroOrderId);})
        ||myGroups.find(function(g){return g.kind==="bulk"?bulkGroupActive(g):(g.order.status==="accepted"||g.order.status==="arrived_shop"||g.order.status==="picked_up");})
        ||myGroups[0]||null;
      var hero=myHeroGroup?(myHeroGroup.kind==="same"?myHeroGroup.order:null):null;
      if(myHeroGroup&&myActive.length>0){
        if(livePushPaused)h+='<div class="livebar paused"><span>⏸️ တည်နေရာ ပို့တာ ရပ်ထားသည်</span><button class="btn-sm btn-green" id="liveToggle">▶️ ပြန်ပို့မည်</button></div>';
        else h+='<div class="livebar"><span>● 📍 Live တည်နေရာ ပို့နေသည် — ပို့ဆောင်နေချိန်သာ</span><button class="btn-sm btn-gray" id="liveToggle">⏸️ ရပ်ရန်</button></div>';
      }
      if(my.length===0)h+='<div class="card empty">အော်ဒါ မရှိပါ</div>';
      else if(myHeroGroup){
        if(myHeroGroup.kind==="bulk"){
          var bg=myHeroGroup;
          var bDone=bulkDoneCount(bg.legs);
          var bFee=bg.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
          var bPre=bg.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
          var bAllAccepted=bg.legs.every(function(l){return l.status==="accepted";});
          h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin-bottom:8px">📦 အစုလိုက် ပို့နေဆဲ</div>';
          h+='<div class="card" style="overflow:hidden;border-left:4px solid #2563eb"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">BULK · '+bg.tier+' ခု · ပို့နေသည် '+bDone+'/'+bg.legs.length+'</div><p class="oid" style="margin-top:2px">'+bg.code+' · '+escapeHtml(bg.legs[0].shopName)+' · ရောက်မည့်ရက်: '+(bg.deadline?fmtDate(new Date(bg.deadline+"T00:00:00").getTime()):"-")+'</p></div>';
          h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
          bg.legs.forEach(function(l){
            h+='<p>'+(l.batchLegNo||"")+'. '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(l.customerPhone&&(l.status==="picked_up"||l.status==="delivered"||l.status==="returned")?' · <a href="tel:'+escapeHtml(l.customerPhone)+'" style="color:var(--primary);font-weight:700">'+escapeHtml(l.customerPhone)+'</a>':'')+'</p>';
            if(l.status==="arrived_shop")h+='<p><button class="btn-sm btn-purple bproof" data-id="'+l.id+'" data-s="picked_up" data-title="📸 ပစ္စည်းယူပြီး ဓာတ်ပုံတင်ရန်" style="padding:8px 10px;font-size:12px">📷 ဓာတ်ပုံဖြင့် ပစ္စည်းယူမည်</button> <button class="btn-sm btn-gray bbc" data-id="'+l.id+'" style="padding:8px 10px;font-size:12px">ပစ္စည်းမရှိ၍ ပယ်ဖျက်</button></p>';
            if(l.status==="picked_up")h+='<p><button class="btn-sm btn-green bproof" data-id="'+l.id+'" data-s="delivered" data-title="📸 ပို့ပြီးကြောင်း ဓာတ်ပုံတင်ရန်" style="padding:8px 10px;font-size:12px">📷 ဓာတ်ပုံဖြင့် ပို့ပြီးအတည်ပြုမည်</button> <button class="btn-sm btn-red bbr" data-id="'+l.id+'" style="padding:8px 10px;font-size:12px">Customer မယူ၍ ဆိုင်ပြန်အမ်း</button></p>';
          });
          h+='</div>';
          h+='<div style="padding:10px 14px;font-size:13px;border-top:1px solid #f3f4f6"><p>ပို့ခ စုစုပေါင်း: <b>'+n(bFee)+' ကျပ်</b> · ကြိုရှင်းပြီး: <b>'+n(bPre)+' ကျပ်</b> · အလေးချိန်: '+(Math.round(bulkTotalKg(bg)*10)/10)+' kg'+(bulkCarNeeded(bg)?' · <b style="color:#dc2626">🚗 ကားလိုသည်</b>':'')+'</p></div>';
          if(bAllAccepted)h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm btn-indigo bBulkArrived" data-code="'+bg.code+'" style="padding:10px 12px;font-size:13px">ဆိုင်ရောက်ပြီး ('+bg.legs.length+' ခု လုံး)</button><button class="btn-sm btn-blue bRoute" data-id="'+bg.legs[0].id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button></div>';
          else if(bg.legs.some(function(l){return l.status==="arrived_shop"||l.status==="picked_up";}))h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap"><button class="btn-sm btn-blue bRoute" data-id="'+bg.legs[0].id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button></div>';
          h+='</div>';
        }else{
        var o=hero;
        var stepIdx=HERO_STEPS.indexOf(o.status);
        var heroTitle=(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")?"🚚 အခု ပို့နေဆဲ":"📌 အော်ဒါ အသေးစိတ်";
        var gmapPu=o.puLat?'https://www.google.com/maps/search/?api=1&query='+o.puLat+','+o.puLng:'';
        var gmapDo=o.doLat?'https://www.google.com/maps/search/?api=1&query='+o.doLat+','+o.doLng:'';
        h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin-bottom:8px">'+heroTitle+'</div>';
        h+='<div class="card" style="overflow:hidden"><div style="background:#eff6ff;padding:12px 14px;border-bottom:1px solid #dbeafe"><div style="font-size:11px;font-weight:700;color:#1d4ed8">'+(stepIdx>=0?sl(o.status)+' · အဆင့် '+(stepIdx+1)+'/4':sl(o.status))+'</div><p class="oid" style="margin-top:2px">'+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p></div>';
        h+=heroTimeline(o);
        h+=heroAmounts(o);
        h+='<div style="padding:10px 14px;font-size:13px;line-height:1.9;border-top:1px solid #f3f4f6">';
        h+=kgSizeLine(o);
        if(o.status==="accepted"){
          h+='<p style="color:#6366f1">📍 '+escapeHtml(o.pickupTownship)+' (ဆိုင်ရောက်ကြောင်း နှိပ်မှ လိပ်စာအတိအကျ ပေါ်မည်)</p>';
          if(o.shopPhone)h+='<p>📞 ဆိုင်ဖုန်း: <a href="tel:'+escapeHtml(o.shopPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.shopPhone)+'</a> <span style="font-size:11px;color:#6b7280">(ရောက်ကြောင်း အတည်ပြုရန် ခေါ်ပါ)</span></p>';
          if(o.shopOwnerName)h+='<p style="font-size:12px;color:#4b5563">ဆိုင်ရှင်: '+escapeHtml(o.shopOwnerName)+'</p>';
        }
        else if(o.status==="arrived_shop"){
          h+='<p style="color:#3730a3;font-weight:500">📍 Pick-up: '+escapeHtml(o.pickupTownship)+' · '+escapeHtml(o.pickupAddress)+'</p>';
          if(o.shopPhone)h+='<p>📞 ဆိုင်ဖုန်း: <a href="tel:'+escapeHtml(o.shopPhone)+'" style="color:var(--primary);font-weight:700">'+escapeHtml(o.shopPhone)+'</a></p>';
          h+='<p style="background:#ecfdf5;padding:8px;border-radius:8px;font-size:12px;margin-top:6px">💰 ဆိုင်ရှင်နှင့် တိုက်ရိုက် ငွေရှင်းပြီး ပစ္စည်းယူပါ</p>';
          if(gmapPu)h+='<p><a href="'+gmapPu+'" target="_blank" style="color:#2563eb;font-size:12px;text-decoration:underline">🗺️ Google Maps ဖြင့် ဆိုင်နေရာကြည့်ရန်</a></p>';
        }
        else if(o.status==="picked_up"||o.status==="delivered"||o.status==="returned"){
          h+='<p style="color:#6b21a8;font-weight:500">📍 Drop-off: '+escapeHtml(o.dropoffTownship)+' · '+escapeHtml(o.dropoffAddress)+'</p>';
          h+='<p style="color:#2563eb;font-weight:600">📞 Customer: '+escapeHtml(o.customerName)+' · <a href="tel:'+escapeHtml(o.customerPhone)+'" style="color:var(--primary);font-weight:700;text-decoration:underline">'+escapeHtml(o.customerPhone)+'</a></p>';
          if(gmapDo)h+='<p><a href="'+gmapDo+'" target="_blank" style="color:#2563eb;font-size:12px;text-decoration:underline">🗺️ Google Maps ဖြင့် ပို့ရမည့်နေရာကြည့်ရန်</a></p>';
        }
        else h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+'</p>';
        h+='</div>';
        h+=renderPhotoStrip(o);
        h+='<div style="padding:12px 14px;border-top:1px solid #f3f4f6;display:flex;gap:6px;flex-wrap:wrap">';
        if(o.status==="accepted"||o.status==="arrived_shop"||o.status==="picked_up")h+='<button class="btn-sm btn-blue bRoute" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">🗺️ လမ်းကြောင်း</button>';
        if(o.status==="accepted"){
          h+='<button class="btn-sm btn-indigo bs" data-id="'+o.id+'" data-s="arrived_shop" style="padding:10px 12px;font-size:13px">ဆိုင်ရောက်ပြီး</button>';
          h+='<button class="btn-sm btn-gray bbc" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">အော်ဒါပြန်လွှတ်မည်</button>';
        }
        if(o.status==="arrived_shop"){
          h+='<button class="btn-sm btn-purple bproof" data-id="'+o.id+'" data-s="picked_up" data-title="📸 ပစ္စည်းယူပြီး ဓာတ်ပုံတင်ရန်" style="padding:10px 12px;font-size:13px">📷 ဓာတ်ပုံဖြင့် ပစ္စည်းယူမည်</button>';
          h+='<button class="btn-sm btn-gray bbc" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">ပစ္စည်းမရှိ၍ ပယ်ဖျက်</button>';
        }
        if(o.status==="picked_up"){
          h+='<button class="btn-sm btn-green bproof" data-id="'+o.id+'" data-s="delivered" data-title="📸 ပို့ပြီးကြောင်း ဓာတ်ပုံတင်ရန်" style="padding:10px 12px;font-size:13px">📷 ဓာတ်ပုံဖြင့် ပို့ပြီးအတည်ပြုမည်</button>';
          h+='<button class="btn-sm btn-red bbr" data-id="'+o.id+'" style="padding:10px 12px;font-size:13px">Customer မယူ၍ ဆိုင်ပြန်အမ်း</button>';
        }
        h+='</div></div>';
        } // end single-order hero else
        var myOtherGroups=myGroups.filter(function(g){return g!==myHeroGroup;});
        if(myOtherGroups.length>0){
          h+='<div style="font-size:12px;font-weight:700;color:#6b7280;margin:14px 0 8px">အခြား အော်ဒါများ</div>';
          myOtherGroups.forEach(function(g){
            if(g.kind==="bulk"){
              var d3=bulkDoneCount(g.legs);
              var f3=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
              h+='<div class="mini-row bulkPick" data-code="'+g.code+'" style="border-left:4px solid #2563eb"><div><div class="t1">📦 '+g.code+' · BULK '+g.tier+' ခု</div><div class="t2">ပို့နေသည် '+d3+'/'+g.legs.length+' · ပို့ခ '+n(f3)+' ကျပ်</div></div><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d3===g.legs.length?'ပို့ပြီး':sl(bulkGroupStatus(g)))+'</span></div>';
            }else{
              var x=g.order;
              h+='<div class="mini-row heroPick" data-id="'+x.id+'" style="border-left:4px solid #16a34a"><div><div class="t1">'+x.id+' · '+escapeHtml(x.shopName)+'</div><div class="t2">'+escapeHtml(x.pickupTownship)+' → '+escapeHtml(x.dropoffTownship)+' · '+n(x.totalAmount)+' ကျပ်</div></div><span class="badge badge-'+x.status+'">'+sl(x.status)+'</span></div>';
            }
          });
        }
      }
    }

    if(bikerTab==="history"){
      var hist=orders().filter(function(o){return o.bikerId===u.id && (o.status==="delivered"||o.status==="returned"||o.status==="cancelled")});
      if(hist.length===0)h+='<div class="card empty">မှတ်တမ်း မရှိသေးပါ</div>';
      else hist.forEach(function(o){
        h+='<div class="card"><p class="oid">'+o.id+' · '+escapeHtml(o.shopName)+'</p>';
        h+='<p>'+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' · <span class="badge badge-'+o.status+'">'+sl(o.status)+'</span></p>';
        h+='<p style="font-size:12px;color:#6b7280">'+n(o.itemPrice)+' + '+n(o.deliveryFee)+' = '+n(o.totalAmount)+' ကျပ်</p>';
        h+='<button class="btn-sm btn-red openDisp" data-id="'+o.id+'" style="margin-top:6px">Dispute တင်မည်</button>';
        h+='</div>';
      });
    }

    if(bikerTab==="sub"){
      var subOk=isSubActive(u);
      h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">Subscription အခြေအနေ</h3>';
      h+='<p style="font-size:14px">ကုန်ဆုံးရက်: <b>'+(subEndTs(u)?fmtDate(subEndTs(u)):"မရှိ")+'</b></p>';
      h+='<p style="margin-top:6px;color:'+(subOk?"#16a34a":"#dc2626")+';font-weight:600">'+subLabel(u)+'</p></div>';

      h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">သက်တမ်းတိုးရန်</h3>';
      h+='<p style="font-size:12px;color:#6b7280;margin-bottom:10px">KPay / Wave ဖြင့် ငွေလွှဲပြီး နောက်ဆုံး ၄ လုံး ထည့်ပါ။ Admin အတည်ပြုမှ သက်တမ်းတိုးမည်။</p>';
      h+='<div class="form-group"><label>လက်ခံမည့် နံပါတ်</label><p style="font-weight:700;font-size:16px;color:var(--primary)">09796060769</p><p style="font-size:12px;color:#6b7280">Linn Htoo Naing</p></div>';
      h+='<div class="form-group"><label>ငွေပမာဏ (ကျပ်)</label><input id="subAmt" type="number" value="5000" placeholder="ဥပမာ 5000"></div>';
      h+='<div class="form-group"><label>လွှဲငွေ နောက်ဆုံး ၄ လုံး</label><input id="subLast4" type="text" maxlength="4" placeholder="XXXX"></div>';
      h+='<div class="form-group"><label>အမျိုးအစား</label><select id="subType"><option value="7">အပတ်စဉ် (၇ ရက်) - 5,000</option><option value="30">လစဉ် (၃၀ ရက်) - 15,000</option></select></div>';
      h+='<button class="btn btn-blue" id="submitSubReq">ငွေလွှဲ အတည်ပြုရန် တင်မည်</button></div>';

      var myReqs=subReqs().filter(function(r){return r.bikerId===u.id});
      h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">တင်ထားသော တောင်းဆိုမှု</h3>';
      if(myReqs.length===0)h+='<p style="color:#9ca3af;font-size:13px">မရှိသေးပါ</p>';
      else myReqs.forEach(function(r){
        var st=r.status==="approved"?"✅ အတည်ပြုပြီး":(r.status==="rejected"?"❌ ငြင်းပယ်":"⏳ စောင့်ဆိုင်းဆဲ");
        h+='<div class="tx-row"><div><p>'+r.days+' ရက် · '+n(r.amount)+' ကျပ် · နောက် ၄ လုံး: '+escapeHtml(r.last4)+'</p><p style="font-size:11px;color:#9ca3af">'+new Date(r.createdAt).toLocaleString()+'</p></div><span>'+st+'</span></div>';
      });
      h+='</div>';
    }
    h+='<div class="bottom-nav">'+
      '<button class="'+(bikerTab==="available"?"active":"")+'" data-nav="avail">📦<br>ရနိုင်သော</button>'+
      '<button class="'+(bikerTab==="my"?"active":"")+'" data-nav="my">📋<br>ကျွန်ုပ်</button>'+
      '<button class="'+(bikerTab==="history"?"active":"")+'" data-nav="history">📜<br>မှတ်တမ်း</button>'+
      '<button class="'+(bikerTab==="sub"?"active":"")+'" data-nav="sub">💳<br>ကြေး</button>'+
      '</div>';
    return h+'</div>';
  }

  function matchSearch(obj,q){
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

  // Pagination (style A, numbered pages): 10 rows per page.
  function pgCount(total){return Math.max(1,Math.ceil(total/PAGE_SIZE));}
  function pgPage(key,total){
    var pages=pgCount(total),p=1;
    if(key==="orders")p=pgOrders; else if(key==="shops")p=pgShops; else p=pgBikers;
    p=Math.max(1,Math.min(pages,p));
    if(key==="orders")pgOrders=p; else if(key==="shops")pgShops=p; else pgBikers=p;
    return p;
  }
  function pgSlice(arr,page){return arr.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);}
  function pgNums(page,pages){
    var nums=[],i;
    if(pages<=7){for(i=1;i<=pages;i++)nums.push(i);}
    else{
      nums.push(1);
      var s=Math.max(2,page-1),e=Math.min(pages-1,page+1);
      if(s>2)nums.push(0);
      for(i=s;i<=e;i++)nums.push(i);
      if(e<pages-1)nums.push(0);
      nums.push(pages);
    }
    return nums;
  }
  function pagerHtml(key,page,total){
    var pages=pgCount(total);
    if(total<=PAGE_SIZE)return "";
    var h='<div class="pager" style="display:flex;gap:6px;align-items:center;justify-content:center;margin:14px 0 6px;flex-wrap:wrap">';
    h+='<button class="pg-btn" data-pg="'+key+'" data-p="'+(page-1)+'"'+(page<=1?' disabled':'')+'>« အရင်</button>';
    pgNums(page,pages).forEach(function(n){
      if(n===0)h+='<span style="color:#9ca3af;font-size:13px">…</span>';
      else h+='<button class="pg-btn'+(n===page?' active':'')+'" data-pg="'+key+'" data-p="'+n+'">'+n+'</button>';
    });
    h+='<button class="pg-btn" data-pg="'+key+'" data-p="'+(page+1)+'"'+(page>=pages?' disabled':'')+'>နောက် »</button>';
    h+='</div><p style="text-align:center;font-size:12px;color:#6b7280">စာမျက်နှာ '+page+' / '+pages+' · တစ်မျက်နှာ '+PAGE_SIZE+' ခု · စုစုပေါင်း '+total+' ခု</p>';
    return h;
  }
  function rAdmin(u){
    var us=users(),os=orders(),sh=us.filter(function(x){return x.role==="shop"}),bk=us.filter(function(x){return x.role==="biker"});
    var h='<div class="header"><div><h1><span class="id-chip">'+(u.codeId||"ADM-001")+'</span>Admin Dashboard</h1><p>ID + Search + KYC Detail + Orders</p></div><button id="bell" style="background:none;font-size:18px;position:relative">🔔<span id="bellBadge" style="position:absolute;top:-4px;right:-6px;background:#dc2626;color:#fff;font-size:10px;border-radius:10px;padding:1px 4px;display:none">0</span></button><button id="chgPw" style="color:#fff;font-size:12px;background:rgba(255,255,255,.18);font-weight:600;padding:6px 8px;border-radius:8px;margin-right:8px">စကားဝှက်</button><button id="lo" style="color:#dc2626;font-size:13px;background:none;font-weight:600">ထွက်ရန်</button></div><div class="container">';
    if(msg)h+='<div class="msg'+(isErr?" msg-err":"")+'">'+escapeHtml(msg)+'</div>';
    h+='<div class="stat-grid">';
    h+='<div class="stat"><p class="num" style="color:#2563eb">'+os.length+'</p><p class="lbl">အော်ဒါစုစုပေါင်း</p></div>';
    h+='<div class="stat"><p class="num" style="color:#16a34a">'+os.filter(function(o){return o.status==="delivered"}).length+'</p><p class="lbl">ပို့ပြီး</p></div>';
    h+='<div class="stat"><p class="num" style="color:#f97316">'+sh.length+'</p><p class="lbl">Online Shops</p></div>';
    h+='<div class="stat"><p class="num" style="color:#9333ea">'+bk.length+'</p><p class="lbl">Bikers</p></div></div>';
    h+='<div class="tabs"><button class="tab'+(adminTab==="orders"?" active":"")+'" data-t="orders">အော်ဒါများ</button>';
    h+='<button class="tab'+(adminTab==="shops"?" active":"")+'" data-t="shops">Shop များ ('+sh.length+')</button>';
    h+='<button class="tab'+(adminTab==="bikers"?" active":"")+'" data-t="bikers">Biker များ ('+bk.length+')</button>';
    h+='<button class="tab'+(adminTab==="subs"?" active":"")+'" data-t="subs">Subscription တောင်းဆိုမှု</button>';
    h+='<button class="tab'+(adminTab==="track"?" active":"")+'" data-t="track">Tracking</button>';h+='<button class="tab'+(adminTab==="livemap"?" active":"")+'" data-t="livemap">🗺️ Live Map</button>';h+='<button class="tab'+(adminTab==="disp"?" active":"")+'" data-t="disp">Dispute</button></div>';
    h+='<p style="text-align:right;margin:8px 2px 0"><button type="button" class="openRateCard" style="background:none;border:none;color:#2563eb;font-size:13px;font-weight:700;cursor:pointer">📋 ပို့ခဇယား ကြည့်ရန် ›</button></p>';

    if(adminTab==="orders"){
      var adminGroups=shopGroups(os);
      if(adminGroups.length===0)h+='<div class="card empty">အော်ဒါ မရှိပါ</div>';
      else{var op=pgPage("orders",adminGroups.length);pgSlice(adminGroups,op).forEach(function(g){
        if(g.kind==="same"){
          var o=g.order;
          h+='<div class="card"><div class="order-row"><div class="order-info"><p class="oid">'+o.id+' · '+(o.shopCodeId?'['+o.shopCodeId+'] ':'')+escapeHtml(o.shopName)+'</p>';
          h+='<p>Biker: <b>'+(o.bikerName?(o.bikerCodeId?'['+o.bikerCodeId+'] ':'')+escapeHtml(o.bikerName):"-")+'</b> · '+escapeHtml(o.pickupTownship)+' → '+escapeHtml(o.dropoffTownship)+' ('+o.distanceKm+' km)</p>';
          h+='<p>စုစုပေါင်း: <b>'+n(o.totalAmount)+'</b> ကျပ်</p>';
          if(orderPins[o.id])h+='<p style="color:#92400e;font-weight:700">🔑 Delivery PIN: '+escapeHtml(orderPins[o.id])+'</p>';
          h+=renderPhotoStrip(o);
          h+='</div><span class="badge badge-'+o.status+'">'+sl(o.status)+'</span></div></div>';
        }else{
          var d4=bulkDoneCount(g.legs);
          var f4=g.legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
          var p4=g.legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
          var bk4=g.legs[0].bikerName||"-";
          var expanded=adminExpandedBatch===g.code;
          h+='<div class="card" style="border-left:4px solid #2563eb"><div class="order-row"><div class="order-info"><p class="oid">📦 '+g.code+' · BULK '+g.tier+' ခု · '+escapeHtml(g.legs[0].shopName)+'</p>';
          h+='<p>Biker: <b>'+escapeHtml(bk4)+'</b> · ပို့နေသည် '+d4+'/'+g.legs.length+' · ရောက်မည့်ရက်: '+(g.deadline?fmtDate(new Date(g.deadline+"T00:00:00").getTime()):"-")+'</p>';
          h+='<p>ပို့ခ: <b>'+n(f4)+'</b> ကျပ် · ပစ္စည်းဖိုး: <b>'+n(p4)+'</b> ကျပ်</p>';
          if(expanded){
            g.legs.forEach(function(l){
              h+='<p style="font-size:12px">'+(l.batchLegNo||"")+'. '+l.id+' · '+escapeHtml(l.dropoffTownship)+' · '+escapeHtml(l.customerName)+' · '+n(l.deliveryFee)+' ကျပ် · <span class="badge badge-'+l.status+'">'+sl(l.status)+'</span>'+(orderPins[l.id]?' 🔑 '+escapeHtml(orderPins[l.id]):'')+'</p>';
            });
          }
          h+='</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><span class="badge badge-'+bulkGroupStatus(g)+'">'+(d4===g.legs.length?'ပို့ပြီး':('ပို့နေသည် '+d4+'/'+g.legs.length))+'</span>';
          h+='<button class="btn-sm btn-blue bBulkExpand" data-code="'+g.code+'">'+(expanded?'▲ ပိတ်ရန်':'▼ အသေးစိတ် ('+g.legs.length+' ခု)')+'</button></div></div></div>';
        }
      });h+=pagerHtml("orders",op,adminGroups.length);}
    }

    if(adminTab==="shops"){
      h+='<div class="search-bar"><span class="search-icon">🔍</span><input id="shopSearchInput" type="text" value="'+shopSearch+'" placeholder="SHP-001, ဆိုင်အမည်, ဖုန်း, NRC ဖြင့် ရှာရန်..."></div>';
      h+='<div class="filter-row">'+
        '<button type="button" class="fchip'+(shopFilter==="all"?" active":"")+'" data-sf="all">အားလုံး ('+sh.length+')</button>'+
        '<button type="button" class="fchip'+(shopFilter==="pending"?" active":"")+'" data-sf="pending">Pending KYC ('+sh.filter(function(x){return !x.isVerified}).length+')</button>'+
        '<button type="button" class="fchip'+(shopFilter==="trusted"?" active":"")+'" data-sf="trusted">Trusted ('+sh.filter(function(x){return x.tier==="trusted"}).length+')</button>'+
        '<button type="button" class="fchip'+(shopFilter==="suspended"?" active":"")+'" data-sf="suspended">Suspended ('+sh.filter(function(x){return !!x.isSuspended}).length+')</button>'+
        '</div>';

      var filteredShops=sh.filter(function(s){
        if(shopFilter==="pending"&&s.isVerified)return false;
        if(shopFilter==="trusted"&&s.tier!=="trusted")return false;
        if(shopFilter==="suspended"&&!s.isSuspended)return false;
        return matchSearch(s,shopSearch);
      });

      if(filteredShops.length===0)h+='<div class="card empty">ရှာဖွေမှုနှင့် ကိုက်ညီသော Shop မရှိပါ</div>';
      else{var sp=pgPage("shops",filteredShops.length);pgSlice(filteredShops,sp).forEach(function(s){
        h+='<div class="card"><div class="order-row"><div class="order-info">';
        h+='<p class="oid"><span class="id-chip">'+(s.codeId||"")+'</span>'+escapeHtml(s.shopName)+(s.isVerified?" ✅":" ⏳")+(s.isSuspended?" 🚫":"")+'</p>';
        h+='<p>'+escapeHtml(s.name)+' · '+escapeHtml(s.phone)+(s.email?' · '+escapeHtml(s.email):'')+'</p>';
        h+='<p style="font-size:12px">DOB: <b>'+escapeHtml(s.dob||"-")+'</b> · NRC: <b>'+escapeHtml(s.nrc||"-")+'</b></p>';
        h+='<p>Tier: <b style="color:'+(s.tier==="trusted"?"#16a34a":"#f97316")+'">'+s.tier.toUpperCase()+'</b> · ပြီးမြောက် '+(s.completedOrders||0)+'</p>';
        if(s.adminNote)h+='<p style="font-size:11px;color:#6b21a8">📝 '+escapeHtml(s.adminNote)+'</p>';
        h+='</div><div style="display:flex;flex-direction:column;gap:6px">';
        h+='<button class="btn-sm btn-indigo bdetail" data-id="'+s.id+'">အသေးစိတ်</button>';
        if(!s.isVerified)h+='<button class="btn-sm btn-blue bvs" data-id="'+s.id+'">Verify</button>';
        if(s.tier==="new")h+='<button class="btn-sm btn-green bt" data-id="'+s.id+'">Trusted</button>';
        h+='</div></div></div>';
      });h+=pagerHtml("shops",sp,filteredShops.length);}
    }

    if(adminTab==="bikers"){
      h+='<div class="search-bar"><span class="search-icon">🔍</span><input id="bikerSearchInput" type="text" value="'+bikerSearch+'" placeholder="BKR-001, နာမည်, ဖုန်း, NRC, ယာဉ် ဖြင့် ရှာရန်..."></div>';
      h+='<div class="filter-row">'+
        '<button type="button" class="fchip'+(bikerFilter==="all"?" active":"")+'" data-bf="all">အားလုံး ('+bk.length+')</button>'+
        '<button type="button" class="fchip'+(bikerFilter==="pending"?" active":"")+'" data-bf="pending">Pending KYC ('+bk.filter(function(x){return !x.isVerified}).length+')</button>'+
        '<button type="button" class="fchip'+(bikerFilter==="expired"?" active":"")+'" data-bf="expired">Sub Expired ('+bk.filter(function(x){return !isSubActive(x)}).length+')</button>'+
        '<button type="button" class="fchip'+(bikerFilter==="suspended"?" active":"")+'" data-bf="suspended">Suspended ('+bk.filter(function(x){return !!x.isSuspended}).length+')</button>'+
        '</div>';

      var filteredBikers=bk.filter(function(b){
        if(bikerFilter==="pending"&&b.isVerified)return false;
        if(bikerFilter==="expired"&&isSubActive(b))return false;
        if(bikerFilter==="suspended"&&!b.isSuspended)return false;
        return matchSearch(b,bikerSearch);
      });

      if(filteredBikers.length===0)h+='<div class="card empty">ရှာဖွေမှုနှင့် ကိုက်ညီသော Biker မရှိပါ</div>';
      else{var bp=pgPage("bikers",filteredBikers.length);pgSlice(filteredBikers,bp).forEach(function(b){
        var subOk=isSubActive(b);
        h+='<div class="card"><div class="order-row"><div class="order-info">';
        h+='<p class="oid"><span class="id-chip">'+(b.codeId||"")+'</span>'+escapeHtml(b.name)+(b.isVerified?" ✅":" ⏳")+(b.isSuspended?" 🚫":"")+'</p>';
        h+='<p>'+escapeHtml(b.phone)+(b.email?' · '+escapeHtml(b.email):'')+' · '+escapeHtml(b.vehicle||"")+'</p>';
        h+='<p style="font-size:12px">DOB: <b>'+escapeHtml(b.dob||"-")+'</b> · NRC: <b>'+escapeHtml(b.nrc||"-")+'</b></p>';
        
        h+='<p>Sub: <span style="color:'+(subOk?"#16a34a":"#dc2626")+';font-weight:600">'+subLabel(b)+'</span></p>';
        var cr=cancelRate(b);
        h+='<p>Cancel Rate: <b style="color:'+(cr>=20?"#dc2626":cr>=10?"#f97316":"#16a34a")+'">'+cr+'%</b> ('+(b.cancelCount||0)+' ကြောင်း)</p>';
        if(b.adminNote)h+='<p style="font-size:11px;color:#6b21a8">📝 '+escapeHtml(b.adminNote)+'</p>';
        h+='</div><div style="display:flex;flex-direction:column;gap:6px">';
        h+='<button class="btn-sm btn-indigo bdetail" data-id="'+b.id+'">အသေးစိတ်</button>';
        if(!b.isVerified)h+='<button class="btn-sm btn-blue bv" data-id="'+b.id+'">Verify</button>';
        h+='</div></div></div>';
      });h+=pagerHtml("bikers",bp,filteredBikers.length);}
    }

    if(adminTab==="subs"){
      var reqs=subReqs();
      h+='<div class="card"><h3 style="font-weight:700;margin-bottom:10px">Subscription တောင်းဆိုမှုများ</h3>';
      if(reqs.length===0)h+='<p style="color:#9ca3af">မရှိသေးပါ</p>';
      else reqs.forEach(function(r){
        h+='<div class="card" style="margin-bottom:10px;border:1px solid #e5e7eb">';
        h+='<p><b>'+(r.codeId||"")+'</b> '+escapeHtml(r.bikerName)+'</p>';
        h+='<p>'+r.days+' ရက် · '+n(r.amount)+' ကျပ် · နောက် ၄ လုံး: <b>'+escapeHtml(r.last4)+'</b></p>';
        h+='<p style="font-size:12px;color:#6b7280">'+new Date(r.createdAt).toLocaleString()+' · '+r.status+'</p>';
        if(r.status==="pending"){
          h+='<div style="display:flex;gap:8px;margin-top:8px">';
          h+='<button class="btn-sm btn-green approveSub" data-id="'+r.id+'">အတည်ပြု</button>';
          h+='<button class="btn-sm btn-red rejectSub" data-id="'+r.id+'">ငြင်းပယ်</button>';
          h+='</div>';
        }
        h+='</div>';
      });
      h+='</div>';
    }

    if(adminTab==="disp"){
      var ds=disputes();
      if(ds.length===0)h+='<div class="card empty">Dispute မရှိသေးပါ</div>';
      else ds.forEach(function(d){
        h+='<div class="card"><p class="oid">'+d.id+' · Order: '+escapeHtml(d.orderId)+'</p>';
        h+='<p>တင်သူ: '+escapeHtml(d.byName)+' ('+escapeHtml(d.byRole)+')</p>';
        h+='<p style="font-size:13px">'+escapeHtml(d.message)+'</p>';
        h+='<p style="font-size:12px;color:#6b7280">Status: <b>'+escapeHtml(d.status)+'</b></p>';
        if(d.status==="open"){
          h+='<button class="btn-sm btn-green resolveDisp" data-id="'+d.id+'">ဖြေရှင်းပြီး</button>';
        }
        h+='</div>';
      });
    }

    if(adminTab==="track"){
      h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">အော်ဒါ ခြေရာခံရန်</h3>';
      h+='<div class="form-group"><label>Order ID</label><input id="trackId" type="text" placeholder="ORD123456"></div>';
      h+='<div class="form-group"><label>Customer ဖုန်း</label><input id="trackPhone" type="text" placeholder="09xxxxxxxxx"></div>';
      h+='<button class="btn btn-blue" id="doTrack">ရှာမည်</button>';
      h+='<div id="trackResult" style="margin-top:12px"></div></div>';
    }
    if(adminTab==="livemap"){
      h+='<div class="card"><h3 style="font-weight:700;margin-bottom:8px">🗺️ Biker Live Map</h3>';
      h+='<p style="font-size:12px;color:#6b7280;margin-bottom:8px">ပို့ဆောင်နေတဲ့ Biker တွေရဲ့ တိုက်ရိုက် တည်နေရာ — Biker app ဖွင့်ထားပြီး ပို့ဆောင်နေချိန်မှ ပေါ်မည် (၁၅ စက္ကန့်တခါ အသစ်ဖြစ်မည်)</p>';
      h+='<div id="adminLiveMapBox"></div>';
      h+='<div id="adminLiveList" style="margin-top:10px"></div></div>';
    }

    return h+'</div>';
  }

  function syncRegInputs(){
    var el;
    el=document.getElementById("rShop");if(el)reg.shopName=el.value;
    el=document.getElementById("rName");if(el)reg.name=el.value;
    el=document.getElementById("rPhone");if(el)reg.phone=el.value;
    el=document.getElementById("rDob");if(el)reg.dob=el.value;
    el=document.getElementById("rNrc");if(el)reg.nrc=el.value;
    el=document.getElementById("rTs");if(el)reg.township=el.value;
    el=document.getElementById("rAddr");if(el)reg.address=el.value;
    el=document.getElementById("rVeh");if(el)reg.vehicle=el.value;
    el=document.getElementById("rEmail");if(el)reg.email=el.value;
    el=document.getElementById("rOtp");if(el)reg.otpInput=el.value;
    el=document.getElementById("rPass");if(el)reg.password=el.value;
    el=document.getElementById("rPass2");if(el)reg.password2=el.value;
    el=document.getElementById("agreeTerms");if(el)reg.agreed=el.checked;
  }

  function updateFeePreview(){
    var fp=document.getElementById("fp"),fk=document.getElementById("fk"),fkg=document.getElementById("fkg");
    if(!fp||!fk)return;
    var p=Number(fp.value)||0,k=Number(fk.value)||0,kg=fkg?Number(fkg.value)||0:0;
    var fd=fee(k),fw=weightFee(kg),f=fd+fw;
    document.getElementById("lblItem").textContent=n(p)+" ကျပ်";
    var lkm=document.getElementById("lblKm");if(lkm)lkm.textContent=k;
    document.getElementById("lblFee").textContent=n(fd)+" ကျပ်";
    var lwr=document.getElementById("lblWRow");if(lwr)lwr.style.display=fw>0?"":"none";
    var lkg=document.getElementById("lblKg");if(lkg)lkg.textContent=kg;
    var lwf=document.getElementById("lblWFee");if(lwf)lwf.textContent=n(fw)+" ကျပ်";
    document.getElementById("lblTotal").textContent=n(p+f)+" ကျပ်";
  }
  // Bulk form live fee preview: per-stop table fee per leg, summed.
  function updateBulkFeePreview(){
    var oEl=document.getElementById("blkOrigin");
    if(!oEl)return;
    var oTs=bulkTsByName(oEl.value);
    var totalFee=0,totalPrepay=0,totalKg=0,needCar=false,carWhy="";
    for(var i=0;i<bulkTier;i++){
      var pEl=document.getElementById("blk_p"+i),kgEl=document.getElementById("blk_kg"+i),szEl=document.getElementById("blk_sz"+i),dtEl=document.getElementById("blk_dt"+i);
      var price=pEl?Number(pEl.value)||0:0,kg=kgEl?Number(kgEl.value)||0:0,sz=szEl?szEl.value:"သေး",dest=dtEl?dtEl.value:"";
      var feeEl=document.getElementById("blkFee"+i);
      if(feeEl){
        if(dest){var f=bulkStopFee(oTs,bulkTsByName(dest),bulkTier);feeEl.textContent=n(f)+" ကျပ်";totalFee+=f;}
        else feeEl.textContent="";
      }
      totalPrepay+=price;totalKg+=kg;
      if(sz==="ကြီး"){needCar=true;carWhy="ကြီး ပစ္စည်း ပါတယ်";}
    }
    if(totalKg>20){needCar=true;carWhy="စုစုပေါင်း "+(Math.round(totalKg*10)/10)+" kg (20 kg ကျော်သည်)";}
    var ft=document.getElementById("blkFeeTotal");if(ft)ft.textContent=n(totalFee)+" ကျပ်";
    var pt=document.getElementById("blkPrepayTotal");if(pt)pt.textContent=n(totalPrepay)+" ကျပ်";
    var wt=document.getElementById("blkWeightTotal");if(wt)wt.textContent=(Math.round(totalKg*10)/10)+" kg";
    var cr=document.getElementById("blkCarRow");if(cr)cr.style.display=needCar?"":"none";
    var cw=document.getElementById("blkCarWhy");if(cw)cw.textContent=carWhy;
    var gt=document.getElementById("blkGrandTotal");if(gt)gt.textContent=n(totalPrepay+totalFee)+" ကျပ်";
  }

  function bind(){
    var bl=document.getElementById("bl");
    var tp=document.getElementById("togglePw");
    if(tp)tp.onclick=function(){
      var w=document.getElementById("lw");
      if(!w)return;
      if(w.type==="password"){w.type="text";tp.textContent="🙈";tp.setAttribute("aria-label","စကားဝှက်ဖျောက်ရန်");}
      else{w.type="password";tp.textContent="👁️";tp.setAttribute("aria-label","စကားဝှက်ပြရန်");}
    };
    function bindPwToggle(btnId,inputId){
      var b=document.getElementById(btnId);
      if(!b)return;
      b.onclick=function(){
        var w=document.getElementById(inputId);
        if(!w)return;
        if(w.type==="password"){w.type="text";b.textContent="🙈";b.setAttribute("aria-label","စကားဝှက်ဖျောက်ရန်");}
        else{w.type="password";b.textContent="👁️";b.setAttribute("aria-label","စကားဝှက်ပြရန်");}
      };
    }
    bindPwToggle("toggleRPass","rPass");
    bindPwToggle("toggleRPass2","rPass2");
    if(bl)bl.onclick=async function(){
      var p=document.getElementById("lp").value.trim(),w=document.getElementById("lw").value;
      if(!sb){
        alert("Supabase library မတင်နိုင်ပါ");
        return;
      }
      if(!p||!w){ alert("ဖုန်းနံပါတ်နှင့် စကားဝှက် ထည့်ပါ"); return; }
      bl.disabled=true;
      bl.textContent="စစ်ဆေးနေသည်...";
      try{
        // FIXED (RLS login): look up by phone while signed out, RLS returns 0 rows.
        // Use the security-definer RPC profile_for_phone first (run emerd-login-rpc.sql),
        // fall back to the direct select if the RPC is not installed yet.
        var row=null;
        try{
          var rpcRes = await sb.rpc("profile_for_phone", {p_phone: p});
          if(!rpcRes.error && rpcRes.data){ row = rpcRes.data; }
        }catch(e){}
        if(!row){
          var r = await sb.from("users").select(USER_COLS).eq("phone", p);
          if(r.error){ alert("Supabase error: "+r.error.message); return; }
          var rows=r.data||[];
          if(rows.length===0){ alert("User မတွေ့ပါ (phone: "+p+")"); return; }
          row=rows[0];
        }
        var email=(row.email||"").trim().toLowerCase();
        if(!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /\.local$/i.test(email)){
          alert("ဒီအကောင့်မှာ တကယ့် Gmail မရှိသေးပါ။ Supabase Auth ကို .local စမ်းသပ်အီးမေးလ်နဲ့ သုံးလို့မရပါ။");
          return;
        }
        var sign = await sb.auth.signInWithPassword({ email: email, password: w });
        if(!sign.error && sign.data && sign.data.session){
          hasAuthSession=true;
          await clearStoredPassword(row.id);
          // FIXED: sync all profiles from Supabase after login, so Admin
          // sees shops/bikers created on other devices. (Sync used to run
          // only once at page load, while signed out, when RLS returns 0 rows.)
          await syncUsersFromSupabase();
          await syncOrdersFromSupabase();
          await syncOrderPins();
          // FIXED (Batch D, item 2): disputes + subscription requests are
          // Supabase-backed now, so pull them in too.
          await syncDisputesFromSupabase();
          await syncSubReqsFromSupabase();
          retryUnsyncedOrders();
          adoptRow(row);
          return;
        }
        var msgText=(sign.error && sign.error.message) || "";
        if(/email not confirmed/i.test(msgText)){
          alert("စကားဝှက်ကို Auth ထဲ ရွှေ့ပြီးပါပြီ။ Gmail ထဲက Confirm link ကို နှိပ်ပြီးမှ ပြန်ဝင်ပါ။");
          return;
        }
        if(!/invalid login credentials/i.test(msgText)){
          alert(authErrText(sign.error));
          return;
        }
        alert(authErrText(sign.error));
        // FIXED (M4): the legacy password-migration block that used to follow
        // here (findProfileByEmail + signUp) was unreachable behind a bare
        // return, so it is deleted. A profile row with no Auth user now
        // simply fails login with the wrong-password message; recovery is
        // via the forgot-password (reset link) flow.
      }catch(err){
        alert("Error: "+(err && err.message ? err.message : err));
      }finally{
        var btn=document.getElementById("bl");
        if(btn){ btn.disabled=false; btn.textContent="ဝင်ရောက်ရန်"; }
      }
    };
    var goReg=document.getElementById("goReg");
    if(goReg)goReg.onclick=function(){authMode="register";msg="";isErr=false;render();};
    var availNotif=document.getElementById("availNotif");
    if(availNotif)availNotif.onclick=function(){
      showNotif=true;
      var u=cur();
      if(u){
        var ns=notifs();
        ns.forEach(function(n){if(n.role===u.role)n.read=true;});
        saveNotifs(ns);
      }
      render();
    };
    var bell=document.getElementById("bell");
    if(bell)bell.onclick=function(){
      showNotif=true;
      var u=cur();
      if(u){
        var ns=notifs();
        ns.forEach(function(n){if(n.role===u.role)n.read=true;});
        saveNotifs(ns);
      }
      if(window.Notification && Notification.permission==="default"){
        Notification.requestPermission();
      }
      render();
    };
    var closeNotif=document.getElementById("closeNotif");
    if(closeNotif)closeNotif.onclick=function(){showNotif=false;render();};
    var notifBackdrop=document.getElementById("notifBackdrop");
    if(notifBackdrop)notifBackdrop.onclick=function(e){if(e.target===notifBackdrop){showNotif=false;render();}};
    // Update badge
    var u=cur();
    if(u){
      var c=unreadCount(u.role);
      var badge=document.getElementById("bellBadge");
      if(badge){badge.textContent=c;badge.style.display=c>0?"inline":"none";}
    }
    var backFromTrack=document.getElementById("backFromTrack");
    if(backFromTrack)backFromTrack.onclick=function(){authMode="login";msg="";render();};
    document.querySelectorAll(".bCopyTrack").forEach(function(b){
      b.onclick=function(){
        var url=trackLinkFor(b.getAttribute("data-id"));
        var done=function(){ b.textContent="✅ ကူးယူပြီးပြီ"; setTimeout(function(){ render(); },1500); };
        if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(url).then(done,function(){ window.prompt("Link ကူးယူရန်:",url); }); }
        else window.prompt("Link ကူးယူရန်:",url);
      };
    });
    var pubTrackRefresh=document.getElementById("pubTrackRefresh");
    if(pubTrackRefresh)pubTrackRefresh.onclick=function(){ fetchPublicTrack(); };
    var pubTrackHome=document.getElementById("pubTrackHome");
    if(pubTrackHome)pubTrackHome.onclick=function(){ window.location.href=window.location.pathname; };
    var shopTrackBtn=document.getElementById("shopTrackBtn");
    if(shopTrackBtn)shopTrackBtn.onclick=function(){
      var box=document.getElementById("shopTrackBox");
      if(box)box.style.display=box.style.display==="none"?"block":"none";
    };
    var doTrack=document.getElementById("doTrack");
    if(doTrack)doTrack.onclick=function(){
      var oid=(document.getElementById("trackId").value||"").trim();
      var phone=(document.getElementById("trackPhone").value||"").trim();
      var os=orders();
      var o=os.find(function(x){return x.id===oid && x.customerPhone===phone});
      var box=document.getElementById("trackResult");
      if(box)box.innerHTML=renderTrackResult(o);
      if(!o)showMsg("အော်ဒါ မတွေ့ပါ",true);
    };
    document.querySelectorAll("#openTerms").forEach(function(b){
      b.onclick=function(e){e.preventDefault();showTerms=true;render();};
    });
    document.querySelectorAll(".openRateCard").forEach(function(b){
      b.onclick=function(e){e.preventDefault();showRateCard=true;render();};
    });
    var closeRateCard=document.getElementById("closeRateCard");
    if(closeRateCard)closeRateCard.onclick=function(){showRateCard=false;render();};
    var rcBackdrop=document.getElementById("rateCardBackdrop");
    if(rcBackdrop)rcBackdrop.onclick=function(e){if(e.target===rcBackdrop){showRateCard=false;render();}};
    document.querySelectorAll(".rcTab").forEach(function(b){
      b.onclick=function(){rateCardTab=b.getAttribute("data-rc");render();};
    });
    var rcOrigin=document.getElementById("rcOrigin");
    if(rcOrigin)rcOrigin.onchange=function(){rateCardOrigin=rcOrigin.value;render();};
    var closeTerms=document.getElementById("closeTerms");
    if(closeTerms)closeTerms.onclick=function(){showTerms=false;render();};
    var termsBackdrop=document.getElementById("termsBackdrop");
    if(termsBackdrop)termsBackdrop.onclick=function(e){if(e.target===termsBackdrop){showTerms=false;render();}};
    var backLogin=document.getElementById("backLogin");
    if(backLogin)backLogin.onclick=function(){authMode="login";msg="";isErr=false;render();};

    var rRoleShop=document.getElementById("regRoleShop"),rRoleBiker=document.getElementById("regRoleBiker");
    if(rRoleShop)rRoleShop.onclick=function(){syncRegInputs();reg.role="shop";render();};
    if(rRoleBiker)rRoleBiker.onclick=function(){syncRegInputs();reg.role="biker";render();};

    function bindKycPhoto(inputId,field,previewField){
      var el=document.getElementById(inputId);
      if(!el)return;
      el.onchange=function(){
        if(!el.files||!el.files[0])return;
        syncRegInputs();
        reg[field]=el.files[0];
        if(reg[previewField]){try{URL.revokeObjectURL(reg[previewField]);}catch(e){}}
        reg[previewField]=URL.createObjectURL(reg[field]);
        render();
      };
    }
    bindKycPhoto("rNrcFileCam","nrcFile","nrcPreviewUrl");
    bindKycPhoto("rNrcFileGal","nrcFile","nrcPreviewUrl");
    bindKycPhoto("rNrcBackFileCam","nrcBackFile","nrcBackPreviewUrl");
    bindKycPhoto("rNrcBackFileGal","nrcBackFile","nrcBackPreviewUrl");
    bindKycPhoto("rSelfieFileCam","selfieFile","selfiePreviewUrl");
    bindKycPhoto("rSelfieFileGal","selfieFile","selfiePreviewUrl");
    bindKycPhoto("rHoldNrcFileCam","holdNrcFile","holdNrcPreviewUrl");
    bindKycPhoto("rHoldNrcFileGal","holdNrcFile","holdNrcPreviewUrl");

    // FIXED: EmailJS removed. OTP is now sent by Supabase Auth (signInWithOtp). No third-party email key in this file.
    // (M1: otpSending / otpCooldownSec / otpCooldownTimer now live at module scope.)
    function startOtpCooldown(sec){
      otpCooldownSec = sec || 30;
      if(otpCooldownTimer) clearInterval(otpCooldownTimer);
      otpCooldownTimer = setInterval(function(){
        otpCooldownSec--;
        var btn = document.getElementById("sendOtpBtn");
        if(otpCooldownSec <= 0){
          clearInterval(otpCooldownTimer);
          otpCooldownTimer = null;
          otpCooldownSec = 0;
          if(btn && !otpSending){
            btn.disabled = false;
            btn.style.opacity = "1";
            btn.textContent = "OTP ပို့မည်";
          }
        }else if(btn && !otpSending){
          btn.disabled = true;
          btn.style.opacity = "0.65";
          btn.textContent = "ပြန်ပို့ရန် (" + otpCooldownSec + "s)";
        }
      }, 1000);
    }

    var resendOtp=document.getElementById("resendOtpLink");
    if(resendOtp)resendOtp.onclick=function(){var b=document.getElementById("sendOtpBtn");if(b)b.click();};
    var sendOtpBtn=document.getElementById("sendOtpBtn");
    if(sendOtpBtn){
      if(otpSending){
        sendOtpBtn.disabled = true;
        sendOtpBtn.style.opacity = "0.65";
        sendOtpBtn.textContent = "ပို့နေသည်...";
      }else if(otpCooldownSec > 0){
        sendOtpBtn.disabled = true;
        sendOtpBtn.style.opacity = "0.65";
        sendOtpBtn.textContent = "ပြန်ပို့ရန် (" + otpCooldownSec + "s)";
      }
      sendOtpBtn.onclick=async function(){
        if(otpSending || otpCooldownSec > 0) return;
        syncRegInputs();
        var em=reg.email.trim().toLowerCase();
        if(!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){
          showMsg("မှန်ကန်သော Gmail လိပ်စာ ထည့်ပေးပါ",true);
          return;
        }
        if(!sb){ showMsg("Supabase မချိတ်နိုင်ပါ",true); return; }
        otpSending = true;
        sendOtpBtn.disabled = true;
        sendOtpBtn.style.opacity = "0.65";
        sendOtpBtn.textContent = "ပို့နေသည်...";
        try{
          // FIXED: OTP is generated and sent server-side by Supabase Auth. No code is created in this file.
          var res = await sb.auth.signInWithOtp({email: em});
          otpSending = false;
          if(res.error){ showMsg(authErrText(res.error)+" — Supabase Dashboard → Authentication → Providers → Email → Enable Email OTP ကို ဖွင့်ထားဖို့ လိုသည်။",true); render(); return; }
          reg.otpSent = true;
          reg.otpEmail = em;
          reg.otpVerified = false;
          startOtpCooldown(30);
          showMsg("OTP Code ကို "+em+" သို့ ပို့ပြီးပါပြီ! Inbox / Spam စစ်ပါ။");
        }catch(err){
          otpSending = false;
          showMsg("Network error: Gmail ပို့၍ မရပါ",true);
        }
        render();
      };
    }

    var submitReg=document.getElementById("submitReg");
    if(submitReg)submitReg.onclick=async function(){
      syncRegInputs();
      var agree=document.getElementById("agreeTerms");
      if(!agree||!agree.checked){alert("စည်းမျဉ်းစည်းကမ်းများကို ဖတ်ပြီး သဘောတူရန် လိုအပ်ပါသည်"); showMsg("စည်းမျဉ်းစည်းကမ်းများကို ဖတ်ပြီး သဘောတူရန် လိုအပ်ပါသည်", true);return;}
      var name=reg.name.trim(),phone=reg.phone.trim(),email=reg.email.trim().toLowerCase(),pass=reg.password;
      var dob=reg.dob.trim(),nrc=reg.nrc.trim(),shopName=reg.shopName.trim();
      if(reg.role==="shop"&&!shopName){alert("ဆိုင်အမည် ထည့်ပေးပါ"); showMsg("ဆိုင်အမည် ထည့်ပေးပါ", true);return;}
      if(!name||!phone||!email||!pass||!dob||!nrc){alert("လိုအပ်သော အချက်အလက်များ အပြည့်အစုံ ဖြည့်ပါ"); showMsg("လိုအပ်သော အချက်အလက်များ အပြည့်အစုံ ဖြည့်ပါ", true);return;}
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /\.local$/i.test(email)){alert("တကယ့် Gmail လိပ်စာ ထည့်ပါ"); showMsg("တကယ့် Gmail လိပ်စာ ထည့်ပါ", true);return;}
      if(pass.length<6){alert("စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ"); showMsg("စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ", true);return;}
      if(pass!==reg.password2){alert("စကားဝှက် ၂ ခု မတူပါ — ထပ်စစ်ပေးပါ"); showMsg("စကားဝှက် ၂ ခု မတူပါ — ထပ်စစ်ပေးပါ", true);return;}
      if(!reg.nrcFile||!reg.nrcBackFile||!reg.selfieFile||!reg.holdNrcFile){alert("KYC ဓာတ်ပုံ ၄ ပုံ လုံး တင်ပေးပါ — NRC အရှေ့၊ NRC အနောက်၊ Selfie၊ NRC ကိုင်ပြီး Selfie"); showMsg("KYC ဓာတ်ပုံ ၄ ပုံ လုံး တင်ပေးပါ — NRC အရှေ့၊ NRC အနောက်၊ Selfie၊ NRC ကိုင်ပြီး Selfie", true);return;}
      if(!reg.otpSent||reg.otpEmail!==email){alert("Gmail အတွက် OTP Code အရင်ပို့ပါ"); showMsg("Gmail အတွက် OTP Code အရင်ပို့ပါ", true);return;}
      if(!reg.otpInput.trim()){alert("Gmail OTP Code ထည့်ပါ"); showMsg("Gmail OTP Code ထည့်ပါ", true);return;}
      if(!sb){alert("Supabase မချိတ်နိုင်ပါ"); showMsg("Supabase မချိတ်နိုင်ပါ", true);return;}
      // FIXED: OTP is verified server-side by Supabase Auth. The code is never generated or compared in this file.
      var otpRes = await sb.auth.verifyOtp({email: email, token: reg.otpInput.trim(), type: "email"});
      if(otpRes.error){alert("Gmail OTP Code မှားနေပါသည်"); showMsg("Gmail OTP Code မှားနေပါသည်", true);return;}
      reg.otpVerified = true;
      hasAuthSession = !!(otpRes.data && otpRes.data.session);
      var us=users();
      if(us.some(function(x){return x.phone===phone})){alert("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်"); showMsg("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်", true);return;}
      submitReg.disabled=true;
      try{
        var remotePhone = await sb.from("users").select("id").eq("phone", phone);
        if(remotePhone.data && remotePhone.data.length){alert("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်"); showMsg("ဤဖုန်းနံပါတ်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်ပါသည်", true);return;}
        var sameEmail = await findProfileByEmail(email);
        if(sameEmail.length){alert("ဒီ Gmail နဲ့ အကောင့်ရှိပြီးသား ဖြစ်ပါသည်။ Gmail တစ်ခုကို အကောင့်တစ်ခုပဲ သုံးပါ။"); showMsg("ဒီ Gmail နဲ့ အကောင့်ရှိပြီးသား ဖြစ်ပါသည်။ Gmail တစ်ခုကို အကောင့်တစ်ခုပဲ သုံးပါ။", true);return;}

        // FIXED (N3): refresh the user list from Supabase before picking the
        // next SHP-/BKR- code — the local list was loaded at page load (while
        // signed out) and can be empty/stale, so two devices could otherwise
        // issue the same code. Residual risk: two registrations at the exact
        // same moment can still collide; only a DB unique constraint on
        // code_id would close that last gap.
        if(sb){ try{ await syncUsersFromSupabase(); us=users(); }catch(e){} }
        var codeId=nextCodeId(reg.role,us);
        // FIXED (Batch D, item 4): if the computed code is somehow already
        // taken in the fresh list, bump the number until it is free. (The
        // real guard is the new users_code_id_unique constraint in
        // emerd-audit-fixes.sql Part 3B — this loop only covers the
        // same-list case; two devices registering at the exact same moment
        // are caught by the database instead, and registration then aborts
        // with an error instead of creating a duplicate code.)
        var codeGuard=0;
        while(us.some(function(x){return x.codeId===codeId}) && codeGuard<100){
          codeGuard++;
          var cm=/^(SHP-|BKR-)(\d+)$/.exec(codeId);
          if(!cm) break;
          codeId=cm[1]+String(Number(cm[2])+1).padStart(3,"0");
        }
        var newId=(reg.role==="shop"?"shop_":"biker_")+Date.now()+"_"+randSuffix();
        // FIXED: KYC photos are uploaded to private Supabase Storage, not stored as base64.
        var nrcPath="", nrcBackPath="", selfiePath="", holdNrcPath="";
        try{
          nrcPath = await uploadKycPhoto(reg.nrcFile, newId, "nrc");
          nrcBackPath = await uploadKycPhoto(reg.nrcBackFile, newId, "nrc_back");
          selfiePath = await uploadKycPhoto(reg.selfieFile, newId, "selfie");
          holdNrcPath = await uploadKycPhoto(reg.holdNrcFile, newId, "hold_nrc");
        }catch(e){
          alert("KYC ဓာတ်ပုံ တင်၍ မရပါ: "+(e&&e.message?e.message:String(e))+" — Supabase မှာ private 'kyc' bucket ဖန်တီးပြီး Storage policy ထားပါ။");
          showMsg("KYC ဓာတ်ပုံ တင်၍ မရပါ", true); return;
        }
        // FIXED: verifyOtp above already created the Auth user and session. Do not call signUp again.
        // Set the password on that Auth user instead.
        var sign = {data: otpRes.data, error: null};
        if(hasAuthSession){
          var pwRes = await sb.auth.updateUser({password: pass});
          if(pwRes.error){alert(authErrText(pwRes.error)); showMsg(authErrText(pwRes.error), true);return;}
        } else {
          // Fallback only if Email OTP returned no session (sign-in-only OTP setup).
          var su = await sb.auth.signUp({email: email, password: pass, options:{data:{profile_id:newId, phone:phone, role:reg.role, name:name}}});
          if(su.error){alert(authErrText(su.error)); showMsg(authErrText(su.error), true);return;}
          sign = su;
        }

        var newUser;
        if(reg.role==="shop"){
          var tsObj=TS_DATA.find(function(t){return t.name===reg.township})||TS_DATA[0];
          newUser={
            id:newId,codeId:codeId,name:name,shopName:shopName,phone:phone,email:email,
            role:"shop",dob:dob,nrc:nrc,
            address:reg.address.trim()||(tsObj.name+"၊ ရန်ကုန်"),
            lat:tsObj.lat,lng:tsObj.lng,tier:"new",completedOrders:0,isVerified:false,isSuspended:false,adminNote:"",
            nrcPhoto:nrcPath,nrcBackPhoto:nrcBackPath,selfiePhoto:selfiePath,holdNrcPhoto:holdNrcPath,nrcPhotoPath:nrcPath,nrcBackPhotoPath:nrcBackPath,selfiePhotoPath:selfiePath,holdNrcPhotoPath:holdNrcPath
          };
        }else{
          newUser={
            id:newId,codeId:codeId,name:name,phone:phone,email:email,
            role:"biker",dob:dob,nrc:nrc,
            vehicle:reg.vehicle,createdAt:new Date().toISOString(),
            rating:5.0,isVerified:false,isSuspended:false,subExpiry:Date.now()+14*DAY,adminNote:"", // 14-day free trial from registration
            nrcPhoto:nrcPath,nrcBackPhoto:nrcBackPath,selfiePhoto:selfiePath,holdNrcPhoto:holdNrcPath,nrcPhotoPath:nrcPath,nrcBackPhotoPath:nrcBackPath,selfiePhotoPath:selfiePath,holdNrcPhotoPath:holdNrcPath
          };
        }
        var authUserId = (otpRes.data && otpRes.data.user && otpRes.data.user.id) || "";
        if(!authUserId && sb){ try{ var gu = await sb.auth.getUser(); if(gu.data && gu.data.user) authUserId = gu.data.user.id; }catch(e){} }
        newUser.authUserId = authUserId;
        us.push(newUser);saveUsers(us);
        var profileSaved=await sbSaveUser(newUser);
        if(!profileSaved){
          // FIXED (Dec 6, scale prep): two devices registering at the
          // same moment can pick the same SHP-/BKR- code; the DB
          // users_code_id_unique constraint rejects the second save.
          // Retry ONCE automatically with a fresh code from a fresh
          // server list instead of making the user start over.
          // (Safe: sbSaveUser upserts by id, so a retry never
          // duplicates the row.)
          try{ await syncUsersFromSupabase(); us=users(); }catch(e){}
          var retryCode=nextCodeId(reg.role,us),cg2=0;
          while(us.some(function(x){return x.codeId===retryCode}) && cg2<100){
            cg2++;
            var cm2=/^(SHP-|BKR-)(\d+)$/.exec(retryCode);
            if(!cm2) break;
            retryCode=cm2[1]+String(Number(cm2[2])+1).padStart(3,"0");
          }
          if(retryCode!==codeId){
            codeId=retryCode; newUser.codeId=retryCode;
            var li2=us.findIndex(function(x){return x.id===newUser.id});
            if(li2>=0) us[li2].codeId=retryCode;
            saveUsers(us);
            profileSaved=await sbSaveUser(newUser);
          }
        }
        if(!profileSaved){
          // Remove the phantom local row so the admin list never shows
          // a shop/biker that was never saved on the server.
          var li3=us.findIndex(function(x){return x.id===newUser.id});
          if(li3>=0){ us.splice(li3,1); saveUsers(us); }
          alert("Profile သိမ်းမရပါ — ID တူနေလို့ ဖြစ်နိုင်ပါတယ်။ ထပ်ကြိုးစားပါ");
          showMsg("Profile သိမ်းမရပါ — ထပ်ကြိုးစားပါ", true); return;
        }
        reg={role:"shop",shopName:"",name:"",phone:"",email:"",password:"",password2:"",dob:"",nrc:"",township:"ဗဟန်း",address:"",vehicle:"ဆိုင်ကယ်",nrcFile:null,nrcBackFile:null,selfieFile:null,holdNrcFile:null,nrcPreviewUrl:null,nrcBackPreviewUrl:null,selfiePreviewUrl:null,holdNrcPreviewUrl:null,nrcPhotoPath:"",nrcBackPhotoPath:"",selfiePhotoPath:"",holdNrcPhotoPath:"",otpSent:false,otpEmail:"",otpInput:"",otpVerified:false,agreed:false};
        if(sign.data && sign.data.session){
          hasAuthSession=true;
          authMode="login";
          setCur(newUser);
          showMsg("အကောင့်ဖွင့်ပြီးပါပြီ! ID "+codeId+" · စကားဝှက်ကို hash လုပ်ပြီးပါပြီ။");
          render();
      alert("အကောင့်ဖွင့်ပြီးပါပြီ! ID "+codeId+" · စကားဝှက်ကို hash လုပ်ပြီးပါပြီ။");
    }else{
      authMode="login";
      setCur(null);
      showMsg("အကောင့်ဖွင့်ပြီးပါပြီ! ID "+codeId+"။ စကားဝှက်ကို hash လုပ်ပြီးပါပြီ။ Gmail ထဲက Confirm link ကို နှိပ်ပြီးမှ ဝင်ပါ။");
      render();
    }
    }catch(err){
      var em="အကောင့်ဖွင့်ရာတွင် Error ဖြစ်ပါသည်: "+(err&&err.message?err.message:String(err));
      alert(em);
      showMsg(em, true);
    }finally{
          var btn=document.getElementById("submitReg");
        if(btn) btn.disabled=false;
      }
    };

    // FIXED: Quick demo login removed. Login is only through Supabase Auth.
    var lo=document.getElementById("lo");
    if(lo)lo.onclick=async function(){
      try{ if(sb) await sb.auth.signOut(); }catch(e){}
      hasAuthSession=false;
      setCur(null);
      render();
    };

    var tf=document.getElementById("tf");
    if(tf)tf.onclick=function(){
      var u=cur();
      if(u&&u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားသဖြင့် အော်ဒါတင်၍ မရပါ",true);return;}
      if(shopTab!=="form"&&u&&u.lat){
        form.puLat=u.lat;form.puLng=u.lng;
        var t1=nearestTownship(u.lat,u.lng);form.pickupTownship=t1.name;
        form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
      }
      formAutoGpsDone=false;formGpsNote="";
      shopTab=shopTab==="form"?"list":"form";render();
    };

    var tfb=document.getElementById("tfb");
    if(tfb)tfb.onclick=function(){
      var u=cur();
      if(u&&u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားသဖြင့် အော်ဒါတင်၍ မရပါ",true);return;}
      shopTab=shopTab==="bulk"?"list":"bulk";render();
      updateBulkFeePreview();
    };
    document.querySelectorAll(".blkTier").forEach(function(b){
      b.onclick=function(){bulkTier=Number(b.getAttribute("data-tier"))||5;bulkResizeLegs();render();updateBulkFeePreview();};
    });
    var blkO=document.getElementById("blkOrigin");
    if(blkO)blkO.onchange=function(){bulkOrigin=blkO.value;updateBulkFeePreview();};
    for(var bi2=0;bi2<10;bi2++){
      (function(idx){
        var p=document.getElementById("blk_p"+idx),kg=document.getElementById("blk_kg"+idx),sz=document.getElementById("blk_sz"+idx),dt=document.getElementById("blk_dt"+idx),cn=document.getElementById("blk_cn"+idx),cp=document.getElementById("blk_cp"+idx);
        if(p)p.oninput=function(){bulkLegs[idx].price=Number(p.value)||0;updateBulkFeePreview();};
        if(kg)kg.oninput=function(){bulkLegs[idx].kg=Number(kg.value)||0;updateBulkFeePreview();};
        if(sz)sz.onchange=function(){bulkLegs[idx].size=sz.value;updateBulkFeePreview();};
        if(dt)dt.onchange=function(){bulkLegs[idx].dest=dt.value;updateBulkFeePreview();};
        if(cn)cn.oninput=function(){bulkLegs[idx].cn=cn.value;};
        if(cp)cp.oninput=function(){bulkLegs[idx].cp=cp.value;};
      })(bi2);
    }

    var btnPu=document.getElementById("btnPinPu"),btnDo=document.getElementById("btnPinDo"),btnGps=document.getElementById("btnMyLoc");
    if(btnPu)btnPu.onclick=function(){pinMode="pickup";btnPu.className="pin-btn active-pu";btnDo.className="pin-btn";};
    if(btnDo)btnDo.onclick=function(){pinMode="dropoff";btnDo.className="pin-btn active-do";btnPu.className="pin-btn";};
    if(btnGps)btnGps.onclick=function(){
      if(!navigator.geolocation){showMsg("GPS အသုံးပြု၍ မရပါ",true);return;}
      navigator.geolocation.getCurrentPosition(function(pos){
        var lat=pos.coords.latitude,lng=pos.coords.longitude;
        if(pinMode==="pickup"){
          form.puLat=lat;form.puLng=lng;
          var t1=nearestTownship(lat,lng);form.pickupTownship=t1.name;
          if(puMarker)puMarker.setLatLng([lat,lng]);
        }else{
          form.doLat=lat;form.doLng=lng;
          var t2=nearestTownship(lat,lng);form.dropoffTownship=t2.name;form.isDowntown=!!t2.dt;
          if(doMarker)doMarker.setLatLng([lat,lng]);
        }
        form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
        if(mapInst)mapInst.setView([lat,lng],14);
        render();
      },function(){showMsg("GPS တည်နေရာ ဖွင့်ပေးပါ",true);});
    };

    var fp=document.getElementById("fp"),fk=document.getElementById("fk"),fdn=document.getElementById("fdn"),fpt=document.getElementById("fpt"),fdt=document.getElementById("fdt");
    if(fp)fp.oninput=function(){form.itemPrice=Number(fp.value)||0;updateFeePreview()};
    if(fk)fk.oninput=function(){form.distanceKm=Number(fk.value)||0;updateFeePreview()};
    var fkg=document.getElementById("fkg");if(fkg)fkg.oninput=function(){form.weightKg=Number(fkg.value)||0;updateFeePreview()};
    var fsz=document.getElementById("fsz");if(fsz)fsz.onchange=function(){form.size=fsz.value;};
    if(fdn)fdn.onchange=function(){form.isDowntown=fdn.checked;updateFeePreview()};
    if(fpt)fpt.onchange=function(){
      var found=TS_DATA.find(function(x){return x.name===fpt.value});
      if(found){
        form.pickupTownship=found.name;form.puLat=found.lat;form.puLng=found.lng;
        form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
        document.getElementById("fk").value=form.distanceKm;
        if(puMarker)puMarker.setLatLng([found.lat,found.lng]);
        if(routeLine)routeLine.setLatLngs([[form.puLat,form.puLng],[form.doLat,form.doLng]]);
        if(mapInst)mapInst.panTo([found.lat,found.lng]);
        updateFeePreview();
      }
    };
    if(fdt)fdt.onchange=function(){
      var found=TS_DATA.find(function(x){return x.name===fdt.value});
      if(found){
        form.dropoffTownship=found.name;form.doLat=found.lat;form.doLng=found.lng;
        form.isDowntown=!!found.dt;
        form.distanceKm=calcRoadKm(form.puLat,form.puLng,form.doLat,form.doLng);
        document.getElementById("fk").value=form.distanceKm;
        if(doMarker)doMarker.setLatLng([found.lat,found.lng]);
        if(routeLine)routeLine.setLatLngs([[form.puLat,form.puLng],[form.doLat,form.doLng]]);
        if(mapInst)mapInst.panTo([found.lat,found.lng]);
        updateFeePreview();
      }
    };

    var co=document.getElementById("co");
    if(co)co.onclick=async function(){
      var u=cur();
      if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);return;}
      var price=Number(document.getElementById("fp").value);
      var km=Number(document.getElementById("fk").value);
      var dt=false; // Downtown surcharge removed 2026-12-04
      var pu=document.getElementById("fpu").value.trim();
      var dfo=document.getElementById("fdo").value.trim();
      var cp=document.getElementById("fcp").value.trim();
      var cn=document.getElementById("fcn").value.trim();
      var pt=document.getElementById("fpt").value;
      var dt2=document.getElementById("fdt").value;
      if(price<=0||km<=0){showMsg("ပစ္စည်းတန်ဖိုးနှင့် အကွာအဝေး မှန်ကန်စွာ ဖြည့်ပါ",true);return}
      if(u.tier==="new"&&price>30000){showMsg("ဆိုင်အသစ်များသည် ၃၀,၀၀၀ ကျပ်အောက်သာ တင်နိုင်ပါသည်",true);return}
      if(u.tier==="trusted"&&price>100000){showMsg("Trusted ဆိုင်များသည် ၁၀၀,၀၀၀ ကျပ်အောက်သာ တင်နိုင်ပါသည်",true);return}
      if(!pu||!dfo||!cp){showMsg("လိပ်စာနှင့် Customer ဖုန်း အပြည့်အစုံ ဖြည့်ပါ",true);return}
      var fkgEl=document.getElementById("fkg");var kg=fkgEl?Number(fkgEl.value)||0:0;
      var fszEl=document.getElementById("fsz");var sz=fszEl?fszEl.value||"သေး":"သေး";
      if(kg<=0){showMsg("အလေးချိန် (kg) ဖြည့်ပါ",true);return}
      var f=fee(km,dt)+weightFee(kg);
      var o={id:"ORD"+Date.now().toString().slice(-6)+randSuffix().toUpperCase(),shopId:u.id,shopCodeId:u.codeId||"",shopName:u.shopName,shopPhone:u.phone||"",shopOwnerName:u.name||"",itemPrice:price,deliveryFee:f,totalAmount:price+f,
        pickupAddress:pu,pickupTownship:pt,puLat:form.puLat,puLng:form.puLng,
        dropoffAddress:dfo,dropoffTownship:dt2,doLat:form.doLat,doLng:form.doLng,
        customerPhone:cp,customerName:cn||"Customer",
        distanceKm:km,isDowntown:dt,weightKg:kg,size:sz,weightSurcharge:weightFee(kg),status:"pending",createdAt:new Date().toISOString()};
      var os=orders();os.unshift(o);saveOrders(os);
      // FIXED (M7): await the Supabase insert instead of swallowing its
      // error. If it fails, the order stays local-only and is marked
      // unsynced — the shop is told bikers cannot see it yet, instead of
      // a false "တင်ပြီးပါပြီ!".
      if(sb){
        var orderSaved=false;
        try{ orderSaved=await sbSaveOrder(o); }catch(e){ orderSaved=false; }
        if(!orderSaved){
          o.unsynced=true;saveOrders(os);
          form=JSON.parse(JSON.stringify(defaultForm));
          shopTab="list";
          showMsg("အော်ဒါ "+o.id+" ကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ Supabase သို့ မပို့နိုင်သေးပါ။ Biker တွေ မမြင်ရသေးပါ။ အင်တာနက် စစ်ပြီး စာမျက်နှာ ပြန်ဖွင့်ပါ။",true);
          return;
        }
      }
      form=JSON.parse(JSON.stringify(defaultForm));
      // FIXED (Dec 6, Part 12): prefer DB-side PIN generation
      // (create_order_pin) so the browser never chooses the secret.
      // Falls back to the local crypto PIN if Part 12 is not run yet.
      var pin="";
      if(sb){
        try{
          var pr=await sb.rpc("create_order_pin",{p_order_id:o.id});
          if(pr && !pr.error && pr.data) pin=String(pr.data);
        }catch(e){}
      }
      if(pin){ orderPins[o.id]=pin; }
      else { pin=genPin(); await saveOrderPin(o.id,pin); }
      shopTab="list";showMsg("အော်ဒါ "+o.id+" တင်ပြီးပါပြီ! 🔑 Delivery PIN: "+pin+" — Customer ကို ပြောထားပါ");addNotif("biker","အော်ဒါအသစ်",o.shopName+" · "+o.pickupTownship+" → "+o.dropoffTownship,o.id);addNotif("admin","အော်ဒါအသစ်",o.id+" တင်ပြီး",o.id);
    };

    var cob=document.getElementById("cob");
    if(cob)cob.onclick=async function(){
      var u=cur();
      if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);return;}
      var originEl=document.getElementById("blkOrigin");
      var originName=originEl?originEl.value:"";
      var oTs=bulkTsByName(originName);
      var info=bulkCollectInfo();
      var deadlineISO=bulkDateISO(info.deadline);
      var legs=[];
      for(var i=0;i<bulkTier;i++){
        var price=Number((document.getElementById("blk_p"+i)||{}).value)||0;
        var kg=Number((document.getElementById("blk_kg"+i)||{}).value)||0;
        var sz=(document.getElementById("blk_sz"+i)||{}).value||"သေး";
        var dest=(document.getElementById("blk_dt"+i)||{}).value||"";
        var cn=((document.getElementById("blk_cn"+i)||{}).value||"").trim();
        var cp=((document.getElementById("blk_cp"+i)||{}).value||"").trim();
        if(price<=0||kg<=0||!dest||!cn||!cp){showMsg("ပစ္စည်း "+(i+1)+" အတွက် တန်ဖိုး၊ အလေးချိန်၊ မြို့နယ်၊ Customer နာမည်/ဖုန်း အကုန် ဖြည့်ပါ",true);return;}
        if(u.tier==="new"&&price>30000){showMsg("ပစ္စည်း "+(i+1)+": ဆိုင်အသစ်များသည် တစ်ခု ၃၀,၀၀၀ ကျပ်အောက်သာ တင်နိုင်ပါသည်",true);return;}
        if(u.tier==="trusted"&&price>100000){showMsg("ပစ္စည်း "+(i+1)+": Trusted ဆိုင်များသည် တစ်ခု ၁၀၀,၀၀၀ ကျပ်အောက်သာ တင်နိုင်ပါသည်",true);return;}
        legs.push({price:price,kg:kg,size:sz,dest:dest,cn:cn,cp:cp});
      }
      var batchCode="BLK-"+Date.now().toString().slice(-6)+randSuffix().toUpperCase();
      var totalFee=0,totalPrepay=0,totalKg=0,needCar=false;
      var made=[];
      legs.forEach(function(leg,idx){
        var dTs=bulkTsByName(leg.dest);
        var stopFee=bulkStopFee(oTs,dTs,bulkTier);
        totalFee+=stopFee;totalPrepay+=leg.price;totalKg+=leg.kg;
        if(leg.size==="ကြီး")needCar=true;
        made.push({id:"ORD"+Date.now().toString().slice(-6)+randSuffix().toUpperCase()+idx,shopId:u.id,shopCodeId:u.codeId||"",shopName:u.shopName,shopPhone:u.phone||"",shopOwnerName:u.name||"",
          itemPrice:leg.price,deliveryFee:stopFee,totalAmount:leg.price+stopFee,
          pickupAddress:u.address||"",pickupTownship:oTs.name,puLat:oTs.lat,puLng:oTs.lng,
          dropoffAddress:"",dropoffTownship:leg.dest,doLat:dTs.lat,doLng:dTs.lng,
          customerPhone:leg.cp,customerName:leg.cn,
          distanceKm:calcRoadKm(oTs.lat,oTs.lng,dTs.lat,dTs.lng),isDowntown:false,weightKg:leg.kg,size:leg.size,weightSurcharge:0,status:"pending",createdAt:new Date().toISOString(),
          batchCode:batchCode,batchTier:bulkTier,batchLegNo:idx+1,batchDeadline:deadlineISO});
      });
      if(totalKg>20)needCar=true;
      var os=orders();made.forEach(function(m){os.unshift(m);});saveOrders(os);
      var savedCount=0;
      if(sb){
        for(var si=0;si<made.length;si++){
          try{ if(await sbSaveOrder(made[si]))savedCount++; }catch(e){}
        }
        if(savedCount<made.length){
          made.forEach(function(m){m.unsynced=true;});saveOrders(os);
          bulkLegs=[];bulkResizeLegs();
          shopTab="list";
          showMsg("အစုလိုက် "+batchCode+" ကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ Supabase သို့ ("+savedCount+"/"+made.length+" ခု) သာ ပို့နိုင်ခဲ့သည်။ Biker တွေ အကုန် မမြင်ရသေးပါ။ အင်တာနက် စစ်ပြီး စာမျက်နှာ ပြန်ဖွင့်ပါ။",true);
          render();return;
        }
      }
      bulkLegs=[];bulkResizeLegs();
      shopTab="list";
      showMsg("အစုလိုက် အော်ဒါ "+batchCode+" တင်ပြီးပါပြီ! ("+bulkTier+" ခု · ပို့ခ "+n(totalFee)+" ကျပ် · Biker ကြိုရှင်းမည် "+n(totalPrepay)+" ကျပ်)"+(needCar?" · 🚗 ကားလိုသည်":"")+" — PIN မပါဘူး, ဓာတ်ပုံ သက်သေနဲ့ ပို့မည်");
      addNotif("biker","အစုလိုက် အော်ဒါအသစ်",u.shopName+" · "+batchCode+" ("+bulkTier+" ခု)",made[0].id);
      addNotif("admin","အစုလိုက် အော်ဒါ အသစ်",batchCode+" တင်ပြီး",made[0].id);
      render();
    };

    document.querySelectorAll(".bsc").forEach(function(b){
      // FIXED (Batch D leftover): shop order-cancel used to push the status
      // fire-and-forget — a failed push looked successful and the next sync
      // silently revived the order. Now the push is awaited; on failure the
      // local status is restored and an error is shown.
      b.onclick=async function(){
        var os=orders(),o=os.find(function(x){return x.id===b.getAttribute("data-id")});
        if(o&&o.status==="pending"){
          var oldStatus=o.status;o.status="cancelled";saveOrders(os);
          var ok=true;
          if(sb){
            try{
              var res=await sb.from("orders").update({status:"cancelled"}).eq("id",o.id);
              if(res&&res.error)ok=false;
            }catch(e){ok=false;}
          }
          if(ok){showMsg("အော်ဒါ "+o.id+" ကို ပယ်ဖျက်ပြီးပါပြီ");render();}
          else{o.status=oldStatus;saveOrders(os);showMsg("Order ပယ်ဖျက်ရာတွင် အမှားရှိနေသည် — ထပ်ကြိုးစားပါ",true);render();}
        }
      };
    });

    // Tabs: one document-level listener (attached once), so a tap is
    // never lost when a re-render replaces the tab node mid-tap. The
    // old per-node binding could miss exactly that tap.
    if(!window.__emerdTabDelegated){
      window.__emerdTabDelegated=true;
      document.addEventListener("click",function(e){
        var pg=e.target&&e.target.closest?e.target.closest(".pg-btn"):null;
        if(pg){
          if(pg.disabled)return;
          var key=pg.getAttribute("data-pg"),p=parseInt(pg.getAttribute("data-p"),10)||1;
          if(key==="orders")pgOrders=p; else if(key==="shops")pgShops=p; else if(key==="bikers")pgBikers=p;
          render();window.scrollTo(0,0);return;
        }
        var t=e.target&&e.target.closest?e.target.closest(".tab"):null;
        if(!t)return;
        var tt=t.getAttribute("data-t"),u2=cur();
        if(!u2)return;
        if(u2.role==="biker"){bikerTab=tt;render();}
        else if(u2.role==="admin"){adminTab=tt;render();}
      });
    }
    document.querySelectorAll(".bottom-nav button[data-nav]").forEach(function(b){
      b.onclick=function(){
        var nav=b.getAttribute("data-nav"), u=cur();
        if(!u)return;
        if(u.role==="shop"){
          if(nav==="home"){shopTab="list";render();}
          else if(nav==="orders"){
            if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားသဖြင့် အော်ဒါတင်၍ မရပါ",true);return;}
            formAutoGpsDone=false;formGpsNote="";shopTab="form";render();
          }
          else if(nav==="track"){
            var box=document.getElementById("shopTrackBox");
            if(box){box.style.display="block";box.scrollIntoView({behavior:"smooth"});}
          }
          else if(nav==="profile"){detailUserId=u.id;render();}
        }else if(u.role==="biker"){
          if(nav==="avail"){bikerTab="available";render();}
          else if(nav==="my"){bikerTab="my";render();}
          else if(nav==="history"){bikerTab="history";render();}
          else if(nav==="sub"){bikerTab="sub";render();}
        }
      };
    });
    var goSub=document.getElementById("goSub");
    if(goSub)goSub.onclick=function(){bikerTab="sub";render()};
    // Location: shop live-tracking + biker route view + live-push toggle.
    var ct=document.getElementById("closeTrackMap");
    if(ct)ct.onclick=function(){if(trackMapInst){try{trackMapInst.remove();}catch(e){}trackMapInst=null;}trackBikerMarker=null;trackMapFor=null;trackOrderId=null;render();};
    var crm=document.getElementById("closeRouteMap");
    if(crm)crm.onclick=function(){if(routeMapInst){try{routeMapInst.remove();}catch(e){}routeMapInst=null;}routeBikerMarker=null;routeMapFor=null;routeOrderId=null;render();};
    var lt=document.getElementById("liveToggle");
    if(lt)lt.onclick=function(){livePushPaused=!livePushPaused;manageLivePush();render();};
    document.querySelectorAll(".bTrackLive").forEach(function(b){b.onclick=function(){trackOrderId=b.getAttribute("data-id");render();};});
    document.querySelectorAll(".bRoute").forEach(function(b){b.onclick=function(){routeOrderId=b.getAttribute("data-id");render();};});

    var submitSubReq=document.getElementById("submitSubReq");
    if(submitSubReq)submitSubReq.onclick=async function(){
      var u=cur();
      var amt=Number(document.getElementById("subAmt").value)||0;
      var last4=(document.getElementById("subLast4").value||"").trim();
      var days=Number(document.getElementById("subType").value)||7;
      // Fixed plans: 7 days = 5,000 kyat, 30 days = 15,000 kyat. Reject a
      // request whose amount does not match its plan.
      var expectAmt=days===30?15000:5000;
      if(amt!==expectAmt){showMsg("ငွေပမာဏ မကိုက်ညီပါ — ၁ ပတ် (၇ ရက်) = ၅,၀၀၀ ကျပ်၊ ၁ လ (၃၀ ရက်) = ၁၅,၀၀၀ ကျပ်",true);return;}
      if(amt<=0||last4.length!==4){showMsg("ငွေပမာဏ နှင့် နောက်ဆုံး ၄ လုံး မှန်ကန်စွာ ထည့်ပါ",true);return;}
      var reqs=subReqs();
      // FIXED (Batch D, item 2): push the request to Supabase too — it
      // used to live only in this phone's localStorage, so the admin
      // never saw it.
      var nr={id:"SR"+Date.now(),bikerId:u.id,bikerName:u.name,codeId:u.codeId,amount:amt,last4:last4,days:days,status:"pending",createdAt:new Date().toISOString()};
      reqs.unshift(nr);
      saveSubReqs(reqs);
      var reqOk=await sbSaveSubReq(nr);
      if(!reqOk){nr.unsynced=true;saveSubReqs(reqs);}
      if(reqOk)showMsg("သက်တမ်းတိုး တောင်းဆိုမှု တင်ပြီးပါပြီ။ Admin အတည်ပြုစောင့်ပါ။");
      else showMsg("တောင်းဆိုမှုကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ Supabase သို့ မပို့နိုင်သေးပါ။",true);
      bikerTab="sub";
    };

    // Plan amount auto-fills when the plan changes (7 days = 5,000; 30 days = 15,000).
    var subType=document.getElementById("subType");
    if(subType)subType.onchange=function(){var a=document.getElementById("subAmt");if(a)a.value=(Number(subType.value)===30?15000:5000);};

    document.querySelectorAll(".ba").forEach(function(b){
      b.onclick=async function(){
        var u=cur(),oid=b.getAttribute("data-id");
        b.disabled=true;
        b.style.opacity="0.5";
        b.textContent="စစ်ဆေးနေ...";
        if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);return}
        if(!u.isVerified){showMsg("Admin မှ Verify မလုပ်ရသေးပါ",true);return}
        if(!isSubActive(u)){showMsg("Subscription သက်တမ်းကုန်နေပါသည်။ Subscription တွင် သက်တမ်းတိုးပါ",true);return}
        if(!canAcceptOrder(u)){showMsg("Cancel Rate 20% ကျော်နေပါသည်။ အော်ဒါ လက်ခံခွင့် ယာယီ ရပ်ဆိုင်းထားပါသည်",true);return}
        var os=orders(),o=os.find(function(x){return x.id===oid});
        if(!o||o.status!=="pending"){
          showMsg("ဒီအော်ဒါကို တခြားသူ လက်ခံပြီးပါပြီ",true);
          render();
          return;
        }
        // FIXED (C4): claim the order in Supabase FIRST, with a conditional
        // update that only succeeds while the order is still pending. Two
        // bikers on different phones used to both pass the local check above
        // (it only reads this device's copy) and both see success. If the
        // claim returns 0 rows, another biker took it first — do NOT mark it
        // accepted locally, just re-sync and tell the user.
        if(sb){
          try{
            // FIXED (Part 5): claim via the security-definer claim_order
            // RPC. A direct conditional UPDATE can never succeed: the
            // orders UPDATE policy only allows updating a row where
            // shop_id or biker_id is already the caller, and a pending
            // order has biker_id NULL, so RLS filters it out and the
            // update affects 0 rows — which the app mistook for
            // "another biker took it". If the RPC is not installed yet
            // (SQL not run), fall back to the direct update.
            var claimed=false;
            var rc=await sb.rpc("claim_order",{p_order_id:o.id});
            if(rc&&rc.error&&/PGRST202|Could not find the function/i.test(rc.error.message||"")){
              var claim=await sb.from("orders").update({status:"accepted",biker_id:u.id,accepted_at:new Date().toISOString()}).eq("id",o.id).eq("status","pending").select("id");
              if(claim.error&&/PGRST204|does not exist/i.test(claim.error.message||"")){
                claim=await sb.from("orders").update({status:"accepted",biker_id:u.id}).eq("id",o.id).eq("status","pending").select("id");
              }
              if(claim.error){ showMsg("အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true); render(); return; }
              claimed=!!(claim.data&&claim.data.length>0);
            }else if(rc&&rc.error){ showMsg("အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true); render(); return; }
            else claimed=rc.data===true;
            if(!claimed){
              showMsg("ဒီအော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
              try{ await syncOrdersFromSupabase(); }catch(e){}
              render();
              return;
            }
          }catch(e){ showMsg("အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true); render(); return; }
        }
        o.status="accepted";o.bikerId=u.id;o.bikerCodeId=u.codeId||"";o.bikerName=u.name;o.acceptedAt=new Date().toISOString();
        if(!o.shopPhone){
          var shopU=users().find(function(x){return x.id===o.shopId});
          if(shopU){o.shopPhone=shopU.phone||"";o.shopOwnerName=shopU.name||"";}
        }
        saveOrders(os);
        setCur(u);bikerTab="my";showMsg("အော်ဒါ "+o.id+" လက်ခံပြီးပါပြီ");addNotif("shop","Biker လက်ခံပြီး",o.id+" ကို "+u.name+" လက်ခံပါပြီ",o.id);addNotif("admin","အော်ဒါလက်ခံ",o.id+" လက်ခံပြီး",o.id);
      };
    });

    async function bulkAcceptGo(code){
      var u=cur();
      var os=orders(),legs=os.filter(function(x){return x.batchCode===code;});
      if(legs.length===0||legs.some(function(l){return l.status!=="pending";})){
        showMsg("ဒီအစုလိုက်အော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
        try{await syncOrdersFromSupabase();}catch(e){}
        render();return;
      }
      var pre=legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
      var claimed=true;
      if(sb){
        try{
          var rc=await sb.rpc("claim_batch",{p_batch_code:code});
          if(rc&&rc.error&&/PGRST202|Could not find the function/i.test(rc.error.message||"")){
            // RPC not installed yet (Part 11 not run) — claim legs one
            // by one via claim_order; roll back on failure so the batch
            // is never half-claimed.
            var done=[];
            for(var i=0;i<legs.length;i++){
              var r1=await sb.rpc("claim_order",{p_order_id:legs[i].id});
              if(r1&&r1.data===true){done.push(legs[i].id);continue;}
              break;
            }
            if(done.length===legs.length)claimed=true;
            else{
              for(var j=0;j<done.length;j++){try{await sb.rpc("release_order",{p_order_id:done[j]});}catch(e){}}
              claimed=false;
            }
          }else if(rc&&rc.error){showMsg("အစုလိုက် အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true);render();return;}
          else claimed=rc.data===true;
        }catch(e){showMsg("အစုလိုက် အော်ဒါ လက်ခံရာတွင် အမှားရှိနေသည်",true);render();return;}
      }
      if(!claimed){
        showMsg("ဒီအစုလိုက်အော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
        try{await syncOrdersFromSupabase();}catch(e){}
        render();return;
      }
      legs.forEach(function(l){l.status="accepted";l.bikerId=u.id;l.bikerCodeId=u.codeId||"";l.bikerName=u.name;l.acceptedAt=new Date().toISOString();});
      if(!legs[0].shopPhone){
        var shopU=users().find(function(x){return x.id===legs[0].shopId});
        if(shopU){legs.forEach(function(l){l.shopPhone=shopU.phone||"";l.shopOwnerName=shopU.name||"";});}
      }
      saveOrders(os);
      setCur(u);bikerTab="my";showMsg("အစုလိုက် "+code+" ("+legs.length+" ခု) လက်ခံပြီးပါပြီ — ကြိုရှင်းမည် "+n(pre)+" ကျပ်");
      addNotif("shop","Biker လက်ခံပြီး",code+" ကို "+u.name+" လက်ခံပါပြီ",legs[0].id);
      addNotif("admin","အစုလိုက် အော်ဒါလက်ခံ",code+" လက်ခံပြီး",legs[0].id);
      render();
    }
    document.querySelectorAll(".bBulkAccept").forEach(function(b){
      b.onclick=async function(){
        var u=cur(),code=b.getAttribute("data-code");
        b.disabled=true;b.style.opacity="0.5";b.textContent="စစ်ဆေးနေ...";
        if(u.isSuspended){showMsg("သင့်အကောင့်ကို ရပ်ဆိုင်းထားပါသည်",true);render();return;}
        if(!u.isVerified){showMsg("Admin မှ Verify မလုပ်ရသေးပါ",true);render();return;}
        if(!isSubActive(u)){showMsg("Subscription သက်တမ်းကုန်နေပါသည်။ Subscription တွင် သက်တမ်းတိုးပါ",true);render();return;}
        if(!canAcceptOrder(u)){showMsg("Cancel Rate 20% ကျော်နေပါသည်။ အော်ဒါ လက်ခံခွင့် ယာယီ ရပ်ဆိုင်းထားပါသည်",true);render();return;}
        var os=orders(),legs=os.filter(function(x){return x.batchCode===code;});
        if(legs.length===0||legs.some(function(l){return l.status!=="pending";})){
          showMsg("ဒီအစုလိုက်အော်ဒါကို တခြား Biker ယူသွားပါပြီ",true);
          try{await syncOrdersFromSupabase();}catch(e){}
          render();return;
        }
        var fee=legs.reduce(function(a,l){return a+Number(l.deliveryFee||0);},0);
        var pre=legs.reduce(function(a,l){return a+Number(l.itemPrice||0);},0);
        var dl=legs[0].batchDeadline?fmtDate(new Date(legs[0].batchDeadline+"T00:00:00").getTime()):"-";
        askConfirm("အစုလိုက် "+code+" ("+legs.length+" ခု) ကို အကုန်လုံး ယူမလား?\nBiker ကြိုရှင်းမည်: "+n(pre)+" ကျပ်\nပို့ခ: "+n(fee)+" ကျပ်\nရောက်မည့်ရက်: "+dl+" နောက်ဆုံးထား",function(){bulkAcceptGo(code);});
      };
    });
    document.querySelectorAll(".bBulkArrived").forEach(function(b){
      b.onclick=async function(){
        var code=b.getAttribute("data-code");
        b.disabled=true;
        var os=orders(),legs=os.filter(function(x){return x.batchCode===code&&x.status==="accepted";});
        if(legs.length===0)return;
        legs.forEach(function(l){l.status="arrived_shop";});saveOrders(os);render();
        if(sb){
          for(var i=0;i<legs.length;i++){
            try{var res=await sb.from("orders").update({status:"arrived_shop"}).eq("id",legs[i].id);if(res&&res.error)showMsg("Order အခြေအနေ သိမ်းရာတွင် အမှားရှိနေသည်",true);}catch(e){showMsg("Order အခြေအနေ သိမ်းရာတွင် အမှားရှိနေသည်",true);}
          }
        }
        showMsg("ဆိုင်ရောက်ပြီး — "+legs.length+" ခု");
      };
    });
    document.querySelectorAll(".bulkPick").forEach(function(el){
      el.onclick=function(){heroOrderId=el.getAttribute("data-code");render();};
    });
    document.querySelectorAll(".bBulkExpand").forEach(function(el){
      el.onclick=function(){var c=el.getAttribute("data-code");adminExpandedBatch=(adminExpandedBatch===c?null:c);render();};
    });
    var cy=document.getElementById("confirmYes");
    if(cy)cy.onclick=function(){var cb=confirmCb;confirmCb=null;confirmMsg="";render();if(cb)cb();};
    var cn=document.getElementById("confirmNo");
    if(cn)cn.onclick=function(){confirmCb=null;confirmMsg="";render();};
    var cbd=document.getElementById("confirmBackdrop");
    if(cbd)cbd.onclick=function(e){if(e.target===cbd){confirmCb=null;confirmMsg="";render();}};

    document.querySelectorAll(".bs").forEach(function(b){
      b.onclick=withCooldown(function(){
        b.disabled=true;b.textContent="လုပ်ဆောင်နေသည်…";
        applyOrderStatus(b.getAttribute("data-id"),b.getAttribute("data-s"),null);
      });
    });
    document.querySelectorAll(".heroPick").forEach(function(el){
      el.onclick=function(){heroOrderId=el.getAttribute("data-id");render();};
    });
    document.querySelectorAll(".shopHeroPick").forEach(function(el){
      el.onclick=function(){shopHeroOrderId=el.getAttribute("data-id");render();};
    });
    document.querySelectorAll(".bulkHeroPick").forEach(function(el){
      el.onclick=function(){shopHeroOrderId=el.getAttribute("data-code");render();};
    });
    document.querySelectorAll(".shopFchip").forEach(function(el){
      el.onclick=function(){shopOrderFilter=el.getAttribute("data-f");render();};
    });
    async function bulkCancelGo(code){
      var os=orders(),legs=os.filter(function(x){return x.batchCode===code&&x.status==="pending";});
      if(legs.length===0)return;
      var olds=legs.map(function(l){return l.status;});
      legs.forEach(function(l){l.status="cancelled";});saveOrders(os);
      var ok=true;
      if(sb){
        for(var i=0;i<legs.length;i++){
          try{var res=await sb.from("orders").update({status:"cancelled"}).eq("id",legs[i].id);if(res&&res.error)ok=false;}catch(e){ok=false;}
        }
      }
      if(ok){showMsg("အစုလိုက် "+code+" ကို ပယ်ဖျက်ပြီးပါပြီ");render();}
      else{legs.forEach(function(l,ix){l.status=olds[ix];});saveOrders(os);showMsg("ပယ်ဖျက်ရာတွင် အမှားရှိနေသည် — ထပ်ကြိုးစားပါ",true);render();}
    }
    document.querySelectorAll(".bBulkCancel").forEach(function(b){
      b.onclick=function(){
        var code=b.getAttribute("data-code");
        var os=orders(),legs=os.filter(function(x){return x.batchCode===code&&x.status==="pending";});
        if(legs.length===0)return;
        askConfirm("အစုလိုက် "+code+" ("+legs.length+" ခု) ကို ပယ်ဖျက်မလား?",function(){bulkCancelGo(code);});
      };
    });
    document.querySelectorAll(".bproof").forEach(function(b){
      b.onclick=withCooldown(function(){
        proofModal={
          orderId:b.getAttribute("data-id"),
          targetStatus:b.getAttribute("data-s"),
          title:b.getAttribute("data-title"),
          tempPhoto:null
        };
        render();
      });
    });

    function handleProofFile(file){
      if(!file||!proofModal)return;
      compressImage(file,800,0.72,function(dataUrl){
        if(proofModal){proofModal.tempPhoto=dataUrl;render();}
      });
    }
    var pf=document.getElementById("proofFile");
    if(pf)pf.onchange=function(){if(pf.files&&pf.files[0])handleProofFile(pf.files[0]);};
    var pfCam=document.getElementById("proofFileCam");
    if(pfCam)pfCam.onchange=function(){if(pfCam.files&&pfCam.files[0])handleProofFile(pfCam.files[0]);};
    var pfGal=document.getElementById("proofFileGal");
    if(pfGal)pfGal.onchange=function(){if(pfGal.files&&pfGal.files[0])handleProofFile(pfGal.files[0]);};

    var cancelProof=document.getElementById("cancelProof");
    if(cancelProof)cancelProof.onclick=function(){proofModal=null;render();};

    var pinInputEl=document.getElementById("proofPin");
    if(pinInputEl)pinInputEl.oninput=function(){if(proofModal)proofModal.pin=pinInputEl.value;};
    var confirmProof=document.getElementById("confirmProof");
    if(confirmProof)confirmProof.onclick=withCooldown(async function(){
      if(!proofModal||!proofModal.tempPhoto){showMsg("ဓာတ်ပုံ တင်ပေးပါ",true);return;}
      confirmProof.disabled=true;confirmProof.textContent="စစ်ဆေးနေသည်…";
      try{
        var oid=proofModal.orderId,ns=proofModal.targetStatus,photo=proofModal.tempPhoto;
        if(ns==="delivered"){
          var pinEl=document.getElementById("proofPin");
          var pin=(proofModal.pin||(pinEl?pinEl.value:"")||"").replace(/[^0-9]/g,"").slice(0,4);
          var ok=await verifyDeliveryPin(oid,pin);
          if(!ok){showMsg("PIN မကိုက်ညီပါ — Customer ကို ပြန်မေးပါ",true);return;}
        }
        proofModal=null;
        applyOrderStatus(oid,ns,photo);
      }finally{
        confirmProof.disabled=false;confirmProof.textContent="ဓာတ်ပုံဖြင့် အတည်ပြုမည်";
      }
    });

    document.querySelectorAll(".vphoto").forEach(function(img){
      img.onclick=function(){
        var path=img.getAttribute("data-path");
        // data-src first, then the in-memory cache, then a real https src.
        // (Never fall back to a placeholder/data: src — proof thumbs start
        // as a 1px transparent gif, which would open an empty viewer.)
        var u=img.getAttribute("data-src")||(path?cachedSignedUrl(path):null);
        if(!u){var s=img.getAttribute("src")||"";if(s.indexOf("http")===0)u=s;}
        if(u){viewPhotoUrl=u;render();return;}
        // URL not ready yet (signed URL still being fetched): fetch it now
        // and open the viewer as soon as it arrives, instead of opening
        // nothing and blanking the thumbnails with a re-render.
        if(path&&sb){
          sb.storage.from("kyc").createSignedUrl(path, 3600).then(function(res){
            if(res.data&&res.data.signedUrl){storeSignedUrl(path,res.data.signedUrl);viewPhotoUrl=res.data.signedUrl;render();}
          }).catch(function(){});
        }
      };
    });
    var closeViewPhoto=document.getElementById("closeViewPhoto");
    if(closeViewPhoto)closeViewPhoto.onclick=function(){viewPhotoUrl=null;render();};

    // Admin search & filters
    var ssi=document.getElementById("shopSearchInput");
    if(ssi)ssi.oninput=function(){
      shopSearch=ssi.value;pgShops=1;
      render();
      var el=document.getElementById("shopSearchInput");
      if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}
    };
    var bsi=document.getElementById("bikerSearchInput");
    if(bsi)bsi.oninput=function(){
      bikerSearch=bsi.value;pgBikers=1;
      render();
      var el=document.getElementById("bikerSearchInput");
      if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}
    };
    document.querySelectorAll(".fchip[data-sf]").forEach(function(b){
      b.onclick=function(){shopFilter=b.getAttribute("data-sf");pgShops=1;render();};
    });
    document.querySelectorAll(".fchip[data-bf]").forEach(function(b){
      b.onclick=function(){bikerFilter=b.getAttribute("data-bf");pgBikers=1;render();};
    });

    // Open Detail Modal
    document.querySelectorAll(".bdetail").forEach(function(b){
      b.onclick=function(){detailUserId=b.getAttribute("data-id");render();};
    });
    var closeDetail=document.getElementById("closeDetail");
    if(closeDetail)closeDetail.onclick=function(){detailUserId=null;render();};

    var saveDNote=document.getElementById("saveDNote");
    if(saveDNote)saveDNote.onclick=async function(){
      var uid=saveDNote.getAttribute("data-id");
      var noteVal=document.getElementById("dNote").value.trim();
      var us=users();var idx=us.findIndex(function(x){return x.id===uid});
      // FIXED (C1): push the note to Supabase, or the next sync wipes it.
      if(idx>=0){us[idx].adminNote=noteVal;saveUsers(us);var ok=await sbSaveUser(us[idx]);if(ok)showMsg("Admin မှတ်ချက် သိမ်းပြီးပါပြီ");}
    };

    var resetDPass=document.getElementById("resetDPass");
    if(resetDPass)resetDPass.onclick=async function(){
      var em=(resetDPass.getAttribute("data-email")||"").trim().toLowerCase();
      if(!em || !sb){showMsg("Gmail မရှိပါ",true);return;}
      resetDPass.disabled=true;
      var res=await sb.auth.resetPasswordForEmail(em, { redirectTo: authRedirectUrl() });
      resetDPass.disabled=false;
      if(res.error){showMsg(authErrText(res.error),true);return;}
      showMsg(em+" သို့ စကားဝှက် reset link ပို့ပြီးပါပြီ");
    };

    function syncForgotInputs(){
      var elPh=document.getElementById("fpPhone");
      var elEm=document.getElementById("fpEmail");
      if(elPh)forgotPhone=elPh.value.trim();
      if(elEm)forgotEmail=elEm.value.trim().toLowerCase();
    }
    function resetForgotModalState(){
      showForgotPass=false;
      forgotOtpSent="";
      forgotPhone="";
      forgotEmail="";
      forgotOtpInput="";
      forgotNewPass="";
      forgotOtpStatus="";
      forgotOtpSentTo="";
    }
    var openForgotPass=document.getElementById("openForgotPass");
    if(openForgotPass)openForgotPass.onclick=function(){
      resetForgotModalState();
      forgotOtpStatus="";
      showForgotPass=true;
      render();
    };
    var closeForgot=document.getElementById("closeForgot");
    if(closeForgot)closeForgot.onclick=function(){resetForgotModalState();render();};
    var forgotBackdrop=document.getElementById("forgotBackdrop");
    if(forgotBackdrop)forgotBackdrop.onclick=function(e){if(e.target===forgotBackdrop){resetForgotModalState();render();}};

    var fpSendReset=document.getElementById("fpSendReset");
    if(fpSendReset)fpSendReset.onclick=async function(){
      syncForgotInputs();
      var ph=forgotPhone;
      var em=forgotEmail;
      if(!ph || !em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){
        forgotOtpStatus="error";
        render();
        return;
      }
      if(!sb){ alert("Supabase မချိတ်နိုင်ပါ"); return; }
      forgotOtpStatus="sending";
      forgotOtpSentTo=em;
      render();
      var btn=document.getElementById("fpSendReset");
      // FIXED (M2): look up by email via the security-definer RPC first —
      // findProfileByEmail runs while signed out, so RLS returns 0 rows and
      // a valid account was told "not found". Falls back to the direct
      // select if the RPC is not installed yet (SQL not run).
      var profiles=[];
      try{
        var rpcRes=await sb.rpc("profile_for_email",{p_email:em});
        if(!rpcRes.error && rpcRes.data){ profiles=[rpcRes.data]; }
      }catch(e){}
      if(profiles.length===0){ profiles=await findProfileByEmail(em); }
      var match=profiles.find(function(x){ return (x.phone||"")===ph; });
      if(!match){
        forgotOtpStatus="error";
        render();
        alert("ဖုန်းနံပါတ်နှင့် Gmail ကိုက်ညီသော အကောင့် မတွေ့ပါ");
        return;
      }
      var res=await sb.auth.resetPasswordForEmail(em, { redirectTo: authRedirectUrl() });
      if(res.error){
        forgotOtpStatus="error";
        render();
        alert(authErrText(res.error));
        return;
      }
      forgotOtpStatus="sent";
      forgotOtpSentTo=em;
      render();
      if(btn){}
    };

    var chgPw=document.getElementById("chgPw");
    if(chgPw)chgPw.onclick=function(){
      if(!hasAuthSession){
        showMsg("တကယ့်အကောင့်ဖြင့် ဝင်ထားမှ စကားဝှက် ပြောင်းလို့ရပါသည်။ Demo အကောင့်မှာ မရပါ။", true);
        return;
      }
      showChangePass=true;
      render();
    };
    var closeChangePass=document.getElementById("closeChangePass");
    if(closeChangePass)closeChangePass.onclick=function(){showChangePass=false;render();};
    var changePassBackdrop=document.getElementById("changePassBackdrop");
    if(changePassBackdrop)changePassBackdrop.onclick=function(e){if(e.target===changePassBackdrop){showChangePass=false;render();}};
    var cpSave=document.getElementById("cpSave");
    if(cpSave)cpSave.onclick=async function(){
      var oldp=(document.getElementById("cpOld").value||"");
      var newp=(document.getElementById("cpNew").value||"");
      if(newp.length<6){showMsg("စကားဝှက်အသစ် အနည်းဆုံး ၆ လုံး ထားပါ",true);return;}
      var sessionRes=await sb.auth.getSession();
      var email=sessionRes.data && sessionRes.data.session && sessionRes.data.session.user && sessionRes.data.session.user.email;
      if(!email){showMsg("Session မရှိတော့ပါ။ ပြန်ဝင်ပါ။",true);return;}
      cpSave.disabled=true;
      var re=await sb.auth.signInWithPassword({ email: email, password: oldp });
      if(re.error){ cpSave.disabled=false; showMsg("စကားဝှက်အဟောင်း မှားနေပါသည်",true); return; }
      var up=await sb.auth.updateUser({ password: newp });
      cpSave.disabled=false;
      if(up.error){ showMsg(authErrText(up.error),true); return; }
      var me=cur();
      if(me) await clearStoredPassword(me.id);
      showChangePass=false;
      showMsg("စကားဝှက် ပြောင်းပြီးပါပြီ။ Database ထဲမှာ မသိမ်းပါ။");
    };

    var rpSave=document.getElementById("rpSave");
    if(rpSave)rpSave.onclick=async function(){
      var np=(document.getElementById("rpNew").value||"");
      if(np.length<6){showMsg("စကားဝှက် အနည်းဆုံး ၆ လုံး ထားပါ",true);return;}
      rpSave.disabled=true;rpSave.textContent="\u101e\u102d\u1019\u103a\u1038\u1014\u1031\u101e\u100a\u103a...";
      var up;
      try{
        up=await Promise.race([sb.auth.updateUser({ password: np }),new Promise(function(res){setTimeout(function(){res({error:{message:"__timeout__"}});},20000);})]);
      }finally{
        rpSave.disabled=false;rpSave.textContent="\u101e\u1010\u103a\u1019\u103e\u1010\u103a\u1019\u100a\u103a";
      }
      if(up.error){if(up.error.message==="__timeout__"){alert("\u101c\u102d\u102f\u1004\u103a\u1038 \u1014\u103e\u1031\u1038\u1014\u1031\u101c\u102d\u102f\u1037 \u1019\u101e\u102d\u1019\u103a\u1038\u1014\u102d\u102f\u1004\u103a\u101e\u1031\u1038\u1015\u102b \u2014 WiFi/Data \u1005\u1005\u103a\u1015\u103c\u102e\u1038 \u1015\u103c\u1014\u103a\u1014\u103e\u102d\u1015\u103a\u1015\u102b");showMsg("\u101c\u102d\u102f\u1004\u103a\u1038 \u1014\u103e\u1031\u1038\u1014\u1031\u101c\u102d\u102f\u1037 \u1019\u101e\u102d\u1019\u103a\u1038\u1014\u102d\u102f\u1004\u103a\u101e\u1031\u1038\u1015\u102b \u2014 WiFi/Data \u1005\u1005\u103a\u1015\u103c\u102e\u1038 \u1015\u103c\u1014\u103a\u1014\u103e\u102d\u1015\u103a\u1015\u102b",true);return;}alert(authErrText(up.error));showMsg(authErrText(up.error),true);return;}
      recoveryMode=false;
      try{
        if(window.history && window.history.replaceState){
          window.history.replaceState(null, "", window.location.pathname+window.location.search);
        }
      }catch(e){}
      hasAuthSession=true;
      showMsg("စကားဝှက် အသစ် သတ်မှတ်ပြီးပါပြီ။");
      try{
      var sessionRes=await sb.auth.getSession();
      var email=sessionRes.data && sessionRes.data.session && sessionRes.data.session.user && sessionRes.data.session.user.email;
      var profiles=email ? await findProfileByEmail(email) : [];
      if(profiles.length===1){
        await clearStoredPassword(profiles[0].id);
        adoptRow(profiles[0]);
      }
      }catch(e){}
    };

    var dVerify=document.querySelector(".dVerify");
    if(dVerify)dVerify.onclick=async function(){
      var uid=dVerify.getAttribute("data-id");
      var us=users();var idx=us.findIndex(function(x){return x.id===uid});
      if(idx<0)return;
      // FIXED (Batch D, item 1): push through sbSaveUser and revert on
      // failure — the old fire-and-forget update could fail silently and
      // the next sync would undo the Verify without telling the admin.
      // (RLS + the Part 1B trigger let an admin change is_verified.)
      us[idx].isVerified=true;saveUsers(us);
      var ok=await sbSaveUser(us[idx]);
      if(ok){showMsg("["+(us[idx].codeId||uid)+"] ကို KYC Verify လုပ်ပြီးပါပြီ");}
      else{us[idx].isVerified=false;saveUsers(us);showMsg("Supabase သို့ မပို့နိုင်ပါ — Verify မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };

    var dTrust=document.querySelector(".dTrust");
    if(dTrust)dTrust.onclick=async function(){
      var uid=dTrust.getAttribute("data-id");
      var us=users();var idx=us.findIndex(function(x){return x.id===uid});
      if(idx<0)return;
      // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
      var oldTier=us[idx].tier;
      us[idx].tier="trusted";saveUsers(us);
      var ok=await sbSaveUser(us[idx]);
      if(ok){showMsg("["+(us[idx].codeId||uid)+"] ကို Trusted ပြောင်းပြီးပါပြီ");}
      else{us[idx].tier=oldTier;saveUsers(us);showMsg("Supabase သို့ မပို့နိုင်ပါ — Trusted ပြောင်းမအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
    };

    // Wallet removed: admin Top-up deleted — shop side is direct cash only.
    var dSusp=document.querySelector(".dSusp");
    if(dSusp)dSusp.onclick=async function(){
      var uid=dSusp.getAttribute("data-id");
      var us=users();var idx=us.findIndex(function(x){return x.id===uid});
      if(idx<0)return;
      // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
      var newVal=!us[idx].isSuspended;
      us[idx].isSuspended=newVal;saveUsers(us);
      var ok=await sbSaveUser(us[idx]);
      if(ok){showMsg("["+(us[idx].codeId||uid)+"] ကို "+(newVal?"Suspend လုပ်ပြီး":"ပြန်ဖွင့်ပြီး")+"ပါပြီ");}
      else{us[idx].isSuspended=!newVal;saveUsers(us);showMsg("Supabase သို့ မပို့နိုင်ပါ — ထပ်ကြိုးစားပါ။",true);}
    };

    document.querySelectorAll(".bbc").forEach(function(b){
      b.onclick=withCooldown(async function(){
        var u=cur(),oid=b.getAttribute("data-id");
        var os=orders(),o=os.find(function(x){return x.id===oid});
        if(!o)return;
        // FIXED (C2): push the release to Supabase via applyOrderStatus (the
        // release_order RPC clears biker_id), or the next sync reverts it.
        var orderOk=await applyOrderStatus(oid,"pending",null,{biker_id:null});
        o.status="pending";delete o.bikerId;delete o.bikerCodeId;delete o.bikerName;saveOrders(os);
        u.cancelCount=(u.cancelCount||0)+1;
        var us2=users();var i2=us2.findIndex(function(x){return x.id===u.id});if(i2>=0)us2[i2]=u;saveUsers(us2);
        // FIXED (C1): push the cancel-count change, or the next sync wipes it.
        var userOk=await sbSaveUser(u);
        setCur(u);
        if(orderOk&&userOk)showMsg("အော်ဒါ "+o.id+" ပြန်လွှတ်ပြီးပါပြီ (Cancel Rate: "+cancelRate(u)+"%)");
      });
    });

    document.querySelectorAll(".openDisp").forEach(function(b){
      b.onclick=async function(){
        var oid=b.getAttribute("data-id");
        var msg=prompt("Dispute အကြောင်းအရာ ရေးပါ");
        if(!msg||!msg.trim())return;
        var u=cur();
        var ds=disputes();
        // FIXED (Batch D, item 2): push the dispute to Supabase too — it
        // used to live only in this phone's localStorage, so the admin on
        // another device never saw it.
        var nd={id:"DSP"+Date.now()+randSuffix().toUpperCase(),orderId:oid,byId:u.id,byName:u.name,byRole:u.role,message:msg.trim(),status:"open",createdAt:new Date().toISOString()};
        ds.unshift(nd);
        saveDisputes(ds);
        var dispOk=await sbSaveDispute(nd);
        if(!dispOk){nd.unsynced=true;saveDisputes(ds);}
        addNotif("admin","Dispute အသစ်",oid+" အတွက် Dispute တင်ထားပါသည်",oid);
        if(dispOk)showMsg("Dispute တင်ပြီးပါပြီ");
        else showMsg("Dispute ကို ဖုန်းထဲမှာ သိမ်းပြီးပါပြီ — ဒါပေမဲ့ Supabase သို့ မပို့နိုင်သေးပါ။",true);
      };
    });
    document.querySelectorAll(".resolveDisp").forEach(function(b){
      b.onclick=async function(){
        var did=b.getAttribute("data-id");
        var ds=disputes();
        var d=ds.find(function(x){return x.id===did});
        if(!d)return;
        // FIXED (Batch D, item 2): push the resolve to Supabase + revert
        // on failure, or the next sync would reopen the dispute silently.
        d.status="resolved";saveDisputes(ds);
        var ok=await sbSaveDispute(d);
        if(ok){showMsg("Dispute ဖြေရှင်းပြီးပါပြီ");}
        else{d.status="open";saveDisputes(ds);showMsg("Supabase သို့ မပို့နိုင်ပါ — Dispute ဖြေရှင်းမှု မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
      };
    });

    document.querySelectorAll(".bbr").forEach(function(b){
      b.onclick=withCooldown(async function(){
        var u=cur(),oid=b.getAttribute("data-id");
        var os=orders(),o=os.find(function(x){return x.id===oid});
        if(!o)return;
        var retFee=Math.round(o.deliveryFee*0.5);
        // FIXED (C2): push the return to Supabase, or the next sync reverts it to picked_up.
        var orderOk=await applyOrderStatus(oid,"returned");
        o.status="returned";
        saveOrders(os);setCur(u);
        if(orderOk)showMsg("ဆိုင်သို့ ပစ္စည်းပြန်အမ်းပြီး Return Fee "+n(retFee)+" ကျပ် ရရှိပါသည်");
      });
    });

    // Wallet removed: biker self Top-up deleted — shop side is direct cash only.
    // Wallet removed: wallet-paid subscription deleted — subscription is
    // only via bank transfer + last4 request, approved by admin.
    document.querySelectorAll(".bt").forEach(function(b){
      b.onclick=async function(){
        var us=users();var s=us.find(function(x){return x.id===b.getAttribute("data-id")});
        if(!s)return;
        // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
        var oldTier=s.tier;
        s.tier="trusted";saveUsers(us);
        var ok=await sbSaveUser(s);
        if(ok){showMsg(s.shopName+" ကို Trusted လုပ်ပြီးပါပြီ");}
        else{s.tier=oldTier;saveUsers(us);showMsg("Supabase သို့ မပို့နိုင်ပါ — Trusted ပြောင်းမအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
      };
    });
    document.querySelectorAll(".bvs").forEach(function(b){
      b.onclick=async function(){
        var us=users();var s=us.find(function(x){return x.id===b.getAttribute("data-id")});
        if(!s)return;
        // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
        s.isVerified=true;saveUsers(us);
        var ok=await sbSaveUser(s);
        if(ok){showMsg(s.shopName+" KYC ကို Verify လုပ်ပြီးပါပြီ");}
        else{s.isVerified=false;saveUsers(us);showMsg("Supabase သို့ မပို့နိုင်ပါ — Verify မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
      };
    });
    document.querySelectorAll(".bv").forEach(function(b){
      b.onclick=async function(){
        var us=users();var bk=us.find(function(x){return x.id===b.getAttribute("data-id")});
        if(!bk)return;
        // FIXED (Batch D, item 1): sbSaveUser + revert on failure (see dVerify).
        bk.isVerified=true;saveUsers(us);
        var ok=await sbSaveUser(bk);
        if(ok){showMsg(bk.name+" KYC ကို Verify လုပ်ပြီးပါပြီ");}
        else{bk.isVerified=false;saveUsers(us);showMsg("Supabase သို့ မပို့နိုင်ပါ — Verify မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
      };
    });
    // Wallet removed: admin list Top-up deleted — shop side is direct cash only.
    document.querySelectorAll(".approveSub").forEach(function(b){
      b.onclick=async function(){
        var rid=b.getAttribute("data-id");
        var reqs=subReqs();
        var r=reqs.find(function(x){return x.id===rid});
        if(!r||r.status!=="pending")return;
        r.status="approved";
        saveSubReqs(reqs);
        var us=users();
        var bk=us.find(function(x){return x.id===r.bikerId});
        var oldExpiry=bk?bk.subExpiry:0;
        if(bk){
          // Trial accounts have subExpiry 0 but are active via created_at,
          // so extend from the effective end (trial or paid), never from 0.
          var base=isSubActive(bk)?Math.max(bk.subExpiry||0,trialUntil(bk)):Date.now();
          bk.subExpiry=base + r.days * DAY;
          saveUsers(us);
        }
        // FIXED (Batch D, item 2): push the approval AND the biker's new
        // subExpiry through the checked save helpers — both used to be
        // fire-and-forget, so a failed push silently reverted on sync.
        var reqOk=await sbSaveSubReq(r);
        var userOk=bk?await sbSaveUser(bk):true;
        if(reqOk&&userOk){showMsg(r.bikerName+" ၏ Subscription "+r.days+" ရက် တိုးပြီးပါပြီ");}
        else{
          r.status="pending";saveSubReqs(reqs);
          if(bk){bk.subExpiry=oldExpiry;saveUsers(us);}
          showMsg("Supabase သို့ မပို့နိုင်ပါ — Subscription တိုးမှု မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);
        }
      };
    });
    document.querySelectorAll(".rejectSub").forEach(function(b){
      b.onclick=async function(){
        var rid=b.getAttribute("data-id");
        var reqs=subReqs();
        var r=reqs.find(function(x){return x.id===rid});
        if(!r)return;
        // FIXED (Batch D, item 2): push the rejection + revert on failure.
        r.status="rejected";saveSubReqs(reqs);
        var ok=await sbSaveSubReq(r);
        if(ok){showMsg("ငြင်းပယ်ပြီးပါပြီ");}
        else{r.status="pending";saveSubReqs(reqs);showMsg("Supabase သို့ မပို့နိုင်ပါ — ငြင်းပယ်မှု မအောင်မြင်သေးပါ။ ထပ်ကြိုးစားပါ။",true);}
      };
    });
  }

  async function restoreAuthSession(){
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
      hasAuthSession = !!(session && session.user);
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

  seed();
  // Boot must never wait forever on session restore: on a slow/flaky
  // network getSession()/token refresh can hang, leaving the app stuck
  // on "Loading App...". Render after 5 s at the latest; the restore
  // still runs and the syncs re-render when they land.
  var __booted=false;
  function __boot(){
    if(__booted)return;__booted=true;
    render();
    initRealtime();
    initRetryWatch();
    Promise.all([syncUsersFromSupabase(), syncOrdersFromSupabase(), syncNotifsFromSupabase(), syncDisputesFromSupabase(), syncSubReqsFromSupabase()]).then(function(){
      if(!proofModal && !viewPhotoUrl && !detailUserId && !showForgotPass && !showChangePass && !recoveryMode) render();
    });
  }
  restoreAuthSession().then(__boot);
  setTimeout(__boot,5000);
})();
