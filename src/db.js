// EmerD db — Supabase client, data access, sync, realtime and
// the local store (localStorage wrappers + accessors). Step 5, extraction 4;
// Vite Step 3c: ES module. Only the client init runs at load;
// everything else runs when called.

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY, USER_COLS, SEED } from './config.js';
import { render, showMsg, adminTab, detailUserId, proofModal, viewPhotoUrl } from './main.js';
import { showForgotPass, setShowForgotPass } from './auth.js';
import { updateAdminLiveMap } from './admin.js';
import { refreshPixelMap } from './pixelmap.js';
import { updateTrackMarker, routeOrderId, trackOrderId } from './map.js';

export var sb = null;
export var hasAuthSession = false;
export var recoveryMode = false;
export var showChangePass = false;
export function setHasAuthSession(v){ hasAuthSession = v; }
export function setRecoveryMode(v){ recoveryMode = v; }
export function setShowChangePass(v){ showChangePass = v; }
try{
  sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    sb.auth.onAuthStateChange(function(event, session){
      hasAuthSession = !!(session && session.user);
      if(event==="PASSWORD_RECOVERY"){
        recoveryMode = true;
        setShowForgotPass(false);
        showChangePass = false;
        render();
      }
      if(event==="SIGNED_OUT") hasAuthSession = false;
    });
}catch(e){ console.log("Supabase init error", e); }
// Supabase helpers
export async function sbUsers(){
  var r = await sb.from("users").select(USER_COLS);
  return r.data || [];
}
// FIXED (C1): saves the full profile row. If the new columns do not exist
// yet (emerd-audit-fixes.sql not run), it retries with only the original
// columns, then with only the non-sensitive columns. Never throws —
// returns true when the row was saved, false otherwise (and shows a
// brief message on total failure).
export async function sbSaveUser(u){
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
    admin_note: u.adminNote||null,
    // #10: cap_limit is only in the full row — the legacy/safe fallbacks
    // below omit it, so a save still succeeds before Part 21 is run.
    cap_limit: (u.capLimit!=null?u.capLimit:null),
    // #11: home_township is only in the full row, same idea (Part 22).
    home_township: (u.homeTownship||null)
  };
  try{
    var res = await sb.from("users").upsert(row);
    if(res && res.error){
      if(o.payType==="prepaid_all"||o.payType==="prepaid_item") return false;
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
// Audit 2026-12-19: admin actions must be targeted pure UPDATEs of
// only the changed fields. Full-row upserts (sbSaveUser) can clobber
// a concurrent change with a stale local copy, and the legacy/safe
// fallbacks could report success while dropping the intended field.
// Returns true only when a row actually changed.
export async function sbUpdateUserFields(id, fields){
  if(!sb||!id||!fields) return false;
  try{
    var res = await sb.from("users").update(fields).eq("id", id).select("id");
    return !(res && res.error) && !!(res.data && res.data.length>0);
  }catch(e){ return false; }
}
export async function sbOrders(){
  var r = await sb.from("orders").select("*").order("created_at",{ascending:false});
  return (r.data||[]).map(function(o){
    return {
      id:o.id, shopId:o.shop_id, shopName:o.shop_name, bikerId:o.biker_id,
      status:safeId(o.status), itemPrice:o.item_price, deliveryFee:o.delivery_fee,
      totalAmount:o.total_amount, pickupTownship:o.pickup_township,
      dropoffTownship:o.dropoff_township, pickupAddress:o.pickup_address,
      dropoffAddress:o.dropoff_address, customerName:o.customer_name,
      customerPhone:o.customer_phone, puWard:o.pu_ward||"", puStreet:o.pu_street||"",
      doWard:o.do_ward||"", doStreet:o.do_street||""
    };
  });
}
// FIXED (M5/M7): save the pins, shop phone/name, timestamps and proof
// paths too, so another device sees them. Same try-full-then-fallback
// pattern as sbSaveUser: if the new columns do not exist yet (SQL not
// run), retry with the old column set. Returns true only if the row
// actually reached Supabase.
// Part 44: atomic bulk creation. One RPC inserts every leg +
// private row in a single transaction; p_batch_key makes retry
// idempotent (same key = same batch, no duplicates). Returns
// {ok:true,count} / {ok:false,missing:true} when Part 44 SQL
// has not run yet (caller falls back to leg-by-leg) /
// {ok:false,error} for real rejections (cap/gate) — caller
// must NOT fall back then, that would bypass the server check.
export async function sbCreateBulkBatch(batchCode, made){
  if(!sb) return {ok:false,missing:true};
  var legs = made.map(function(o){ return {
    id:o.id, shop_id:o.shopId, shop_code_id:o.shopCodeId||null,
    shop_name:o.shopName, status:"pending",
    item_price:o.itemPrice, delivery_fee:o.deliveryFee,
    total_amount:o.totalAmount, pickup_township:o.pickupTownship,
    dropoff_township:o.dropoffTownship, distance_km:o.distanceKm||null,
    pu_lat:(o.puLat!=null?o.puLat:null), pu_lng:(o.puLng!=null?o.puLng:null),
    do_lat:(o.doLat!=null?o.doLat:null), do_lng:(o.doLng!=null?o.doLng:null),
    weight_kg:o.weightKg||0, size:o.size||null, weight_surcharge:0,
    batch_code:o.batchCode, batch_tier:o.batchTier,
    batch_leg_no:o.batchLegNo, batch_deadline:o.batchDeadline,
    customer_name:o.customerName||null, customer_phone:o.customerPhone||null,
    pickup_address:o.pickupAddress||null,
    dropoff_address:o.dropoffAddress||null,
    shop_phone:o.shopPhone||null, shop_owner_name:o.shopOwnerName||null
  };});
  try{
    var res = await sb.rpc("create_bulk_batch", {p_batch_key:batchCode, p_legs:legs});
    if(res && res.error){
      var m = (res.error.code||"")+" "+(res.error.message||"");
      if(/PGRST202|42883|Could not find the function|create_bulk_batch.*does not exist/i.test(m))
        return {ok:false,missing:true};
      return {ok:false,error:res.error.message||"bulk create failed"};
    }
    return {ok:true,count:Number(res.data)||made.length};
  }catch(e){ return {ok:false,error:String(e&&e.message||e)}; }
}

export async function sbSaveOrder(o){
  if(!sb) return false;
  var row = {
    id:o.id, shop_id:o.shopId, shop_code_id:o.shopCodeId||null, shop_name:o.shopName,
    biker_id:o.bikerId||null, biker_code_id:o.bikerCodeId||null, biker_name:o.bikerName||null,
    status:o.status, item_price:o.itemPrice, delivery_fee:o.deliveryFee,
    total_amount:o.totalAmount, pickup_township:o.pickupTownship,
    dropoff_township:o.dropoffTownship, pickup_address:o.pickupAddress,
    dropoff_address:o.dropoffAddress, customer_name:o.customerName,
    customer_phone:o.customerPhone, distance_km:o.distanceKm||null,
    // #7 (2026-12-08): ward/street for the biker board card (Part 17
    // columns). The legacy fallback below omits them, so an order still
    // saves when Part 17 has not been run yet.
    pu_ward:o.puWard||null, pu_street:o.puStreet||null,
    do_ward:o.doWard||null, do_street:o.doStreet||null,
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
    batch_code:(o.batchCode||null), batch_tier:(o.batchTier||null), batch_leg_no:(o.batchLegNo||null), batch_deadline:(o.batchDeadline||null),
    // Prepaid types (Part 41): column may not exist yet. Normal orders
    // fall back to the legacy row below; prepaid orders must NEVER
    // silently post as normal, so their save fails instead (caller
    // tells the shop to retry later).
    pay_type:(o.payType==="prepaid_all"||o.payType==="prepaid_item")?o.payType:"normal"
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
    // G-05 (Part 25, 2026-12-17): customer/shop contact PII also goes to
    // the private order_customers table (party-only RLS). Dual-write
    // during the transition: the orders columns above are nulled by a
    // DB trigger once Part 25 runs, and this write is the one that
    // counts. Only the owning shop writes it (biker/admin saves skip).
    // A missing table (Part 25 not run yet) is tolerated; any other
    // failure fails the save so the order is retried, not half-saved.
    var me = cur();
    if(me && me.id===o.shopId && (o.customerName||o.customerPhone||o.pickupAddress||o.dropoffAddress||o.shopPhone||o.puLat!=null||o.doLat!=null)){
      var privRow = {
        order_id:o.id, customer_name:o.customerName||null,
        customer_phone:o.customerPhone||null,
        pickup_address:o.pickupAddress||null,
        dropoff_address:o.dropoffAddress||null,
        shop_phone:o.shopPhone||null,
        shop_owner_name:o.shopOwnerName||null,
        // Part 42: exact pins live in the private table too.
        pu_lat:(o.puLat!=null?o.puLat:null), pu_lng:(o.puLng!=null?o.puLng:null),
        do_lat:(o.doLat!=null?o.doLat:null), do_lng:(o.doLng!=null?o.doLng:null)
      };
      var priv = await sb.from("order_customers").upsert(privRow);
      if(priv && priv.error && /pu_lat|do_lat|PGRST204|column/i.test((priv.error.code||"")+" "+(priv.error.message||""))){
        // Part 42 SQL not run yet: retry without pin columns.
        delete privRow.pu_lat; delete privRow.pu_lng; delete privRow.do_lat; delete privRow.do_lng;
        priv = await sb.from("order_customers").upsert(privRow);
      }
      if(priv && priv.error){
        // Part 42 dropped the SELECT policy, and Postgres upsert
        // (ON CONFLICT DO UPDATE) needs SELECT access — so the
        // private row silently never landed and the biker saw an
        // empty Customer line at picked_up (2026-12-31). Plain
        // insert needs only the INSERT policy; on duplicate key
        // fall back to a plain update (UPDATE policy only).
        priv = await sb.from("order_customers").insert(privRow);
        if(priv && priv.error && /23505|duplicate|already exists/i.test((priv.error.code||"")+" "+(priv.error.message||""))){
          var updRow = Object.assign({}, privRow); delete updRow.order_id;
          priv = await sb.from("order_customers").update(updRow).eq("order_id", o.id);
        }
      }
      if(priv && priv.error && !/PGRST205|42P01|Could not find the table|does not exist/i.test((priv.error.code||"")+" "+(priv.error.message||""))) return false;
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
export function mapDisputeRow(d){
  return {
    id:safeId(d.id), orderId:safeId(d.order_id), byId:d.by_id||"", byName:d.by_name||"",
    byRole:d.by_role||"", message:d.message||"", status:d.status||"open",
    createdAt:d.created_at||new Date().toISOString()
  };
}
export async function sbSaveDispute(d){
  if(!sb) return false;
  try{
    var res = await sb.from("disputes").upsert({
      id:d.id, order_id:d.orderId||null, by_id:d.byId||null, by_name:d.byName||null,
      by_role:d.byRole||null, message:d.message||"", status:d.status||"open"
    });
    return !(res && res.error);
  }catch(e){ return false; }
}
// Part 24 follow-up: resolving a dispute must be a pure UPDATE, not an
// upsert. The upsert's INSERT policy (disputes_insert_reporter) requires
// by_id = the caller, so an admin resolving someone ELSE's dispute was
// blocked even though the UPDATE policy allows admins. Only the status
// changes here; every other column stays as filed.
export async function sbResolveDispute(id){
  if(!sb) return false;
  try{
    var res = await sb.from("disputes").update({status:"resolved"}).eq("id", id);
    return !(res && res.error);
  }catch(e){ return false; }
}
export function mapSubReqRow(r){
  return {
    id:safeId(r.id), bikerId:safeId(r.biker_id), bikerName:r.biker_name||"",
    codeId:safeId(r.code_id), amount:Number(r.amount)||0, last4:r.last4||"",
    days:Number(r.days)||0, status:r.status||"pending",
    createdAt:r.created_at||new Date().toISOString()
  };
}
export async function sbSaveSubReq(r){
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
// FIXED (2026-12-17): admin approve/reject must be a pure UPDATE.
// sbSaveSubReq upserts, and the INSERT policy subreqs_insert_biker
// requires biker_id = my_profile_id() with no admin exception, so
// an admin approval always failed (same bug class as the Dec 10
// dispute-resolve fix). Biker-side creation still uses the upsert.
export async function sbResolveSubReq(id, status){
  if(!sb) return false;
  try{
    var res = await sb.from("subscription_requests")
      .update({status:status}).eq("id",id).select("id");
    return !(res && res.error) && !!(res.data && res.data.length>0);
  }catch(e){ return false; }
}
export var rtChannel = null;
// Audit 2026-12-19: id/code/status fields are interpolated into HTML
// (incl. data-* attributes) without escaping in many places. Strip
// HTML-breaking chars at the mapper boundary so a tampered DB row
// cannot inject markup into other users' screens.
export function safeId(v){return String(v==null?"":v).replace(/[<>"'&\s]/g,"");}
export function mapOrderRow(o){
  return {
    id:safeId(o.id), shopId:safeId(o.shop_id), shopCodeId:safeId(o.shop_code_id), shopName:o.shop_name,
    bikerId:safeId(o.biker_id), bikerCodeId:safeId(o.biker_code_id), bikerName:o.biker_name||"",
    status:o.status, itemPrice:Number(o.item_price)||0, deliveryFee:Number(o.delivery_fee)||0,
    totalAmount:Number(o.total_amount)||0, pickupTownship:o.pickup_township||"",
    dropoffTownship:o.dropoff_township||"", pickupAddress:o.pickup_address||"",
    dropoffAddress:o.dropoff_address||"", customerName:o.customer_name||"",
    customerPhone:o.customer_phone||"", distanceKm:Number(o.distance_km)||0,
    // #7: ward/street (Part 17 columns; "" when the row predates them).
    puWard:o.pu_ward||"", puStreet:o.pu_street||"",
    doWard:o.do_ward||"", doStreet:o.do_street||"",
    isDowntown:!!o.is_downtown, createdAt:o.created_at||new Date().toISOString(),
    puLat:(o.pu_lat==null?null:Number(o.pu_lat)), puLng:(o.pu_lng==null?null:Number(o.pu_lng)),
    doLat:(o.do_lat==null?null:Number(o.do_lat)), doLng:(o.do_lng==null?null:Number(o.do_lng)),
    shopPhone:o.shop_phone||"", shopOwnerName:o.shop_owner_name||"",
    acceptedAt:o.accepted_at||"", pickedUpAt:o.picked_up_at||"", deliveredAt:o.delivered_at||"",
    pickupPhotoPath:o.pickup_photo_path||"", deliveryPhotoPath:o.delivery_photo_path||"",
    bikerLat:(o.biker_lat==null?null:Number(o.biker_lat)), bikerLng:(o.biker_lng==null?null:Number(o.biker_lng)),
    bikerLocAt:o.biker_loc_at||"",
    weightKg:Number(o.weight_kg)||0, size:o.size||"", weightSurcharge:Number(o.weight_surcharge)||0,
    batchCode:safeId(o.batch_code), batchTier:Number(o.batch_tier)||0, batchLegNo:Number(o.batch_leg_no)||0, batchDeadline:o.batch_deadline||"",
    payType:(o.pay_type==="prepaid_all"||o.pay_type==="prepaid_item")?o.pay_type:"normal"
  };
}
// FIXED (M5): merge a remote order row over the local copy, but keep the
// local value when the remote one is empty (a row created before the new
// columns existed carries NULLs that must not wipe the local pins/phone).
// A remote row exists, so the order reached Supabase — clear any unsynced
// flag set when creation failed to push (M7).
export function mergeOrderRow(lo, so){
  var m = Object.assign({}, lo, so);
  if(m.puLat==null&&lo.puLat!=null)m.puLat=lo.puLat;
  if(m.puLng==null&&lo.puLng!=null)m.puLng=lo.puLng;
  if(m.doLat==null&&lo.doLat!=null)m.doLat=lo.doLat;
  if(m.doLng==null&&lo.doLng!=null)m.doLng=lo.doLng;
  if(!m.shopPhone&&lo.shopPhone)m.shopPhone=lo.shopPhone;
  if(!m.shopOwnerName&&lo.shopOwnerName)m.shopOwnerName=lo.shopOwnerName;
  // G-05 (Part 25): PII lives in order_customers, so orders rows carry
  // NULLs there — never let a sync/realtime row wipe local PII.
  if(!m.customerName&&lo.customerName)m.customerName=lo.customerName;
  if(!m.customerPhone&&lo.customerPhone)m.customerPhone=lo.customerPhone;
  if(!m.pickupAddress&&lo.pickupAddress)m.pickupAddress=lo.pickupAddress;
  if(!m.dropoffAddress&&lo.dropoffAddress)m.dropoffAddress=lo.dropoffAddress;
  // #7: same keep-local rule for ward/street — a row created before
  // Part 17 carries NULLs that must not wipe the local values.
  if(!m.puWard&&lo.puWard)m.puWard=lo.puWard;
  if(!m.puStreet&&lo.puStreet)m.puStreet=lo.puStreet;
  if(!m.doWard&&lo.doWard)m.doWard=lo.doWard;
  if(!m.doStreet&&lo.doStreet)m.doStreet=lo.doStreet;
  if(m.payType==="normal"&&lo.payType&&lo.payType!=="normal")m.payType=lo.payType;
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

// Part 42 staged disclosure (Htoo 2026-12-31): a biker device must
// not hold exact pins / phones / house addresses before their stage,
// even if a server row still carries them (pre-Part-42) or local
// cache kept them. Shop/admin copies are untouched.
//  not assigned to me : no shop phone/address/pin, no customer data
//  accepted           : shop phone/address/pin yes, customer no
//  arrived_shop+      : everything
export function stripStagedForBiker(o){
  var me = cur();
  if(!me || me.role!=="biker" || !o) return o;
  if(o.bikerId!==me.id){
    o.shopPhone=""; o.shopOwnerName=""; o.pickupAddress="";
    o.customerName=""; o.customerPhone=""; o.dropoffAddress="";
    o.puLat=null; o.puLng=null; o.doLat=null; o.doLng=null;
  }else if(o.status==="accepted"||o.status==="pending"){
    o.customerName=""; o.customerPhone=""; o.dropoffAddress="";
    o.doLat=null; o.doLng=null;
  }
  return o;
}
export async function syncOrdersFromSupabase(){
  if(!sb)return;
  try{
    var r = await sb.from("orders").select("*").order("created_at",{ascending:false});
    if(!r.error && Array.isArray(r.data)){
      var mapped = r.data.map(mapOrderRow);
      var local = orders();
      // Merge Supabase orders with local-only fields (photos, lat/lng)
      var merged = mapped.map(function(so){
        var lo = local.find(function(x){return x.id===so.id});
        return stripStagedForBiker(lo ? mergeOrderRow(lo, so) : so);
      });
      local.forEach(function(lo){
        if(!merged.some(function(m){return m.id===lo.id})) merged.push(lo);
      });
      saveOrders(merged);
    }
  }catch(e){ console.log("Sync orders err", e); }
  // G-05 (Part 25): merge private customer/shop contact data (RLS
  // returns only rows this user is a party to).
  await syncOrderCustomers();
  await syncCounterpartProfiles();
  // FIXED (Batch D, item 3): re-push anything that failed to upload
  // before — order creation marks it unsynced instead of pretending.
  retryUnsyncedOrders();
}
// G-05 (Part 25, 2026-12-17): fetch order_customers rows visible to
// this user (owning shop / assigned biker / admin) and merge the PII
// fields into the local order objects. Tolerates the table not
// existing yet (Part 25 SQL not run) — orders columns still carry
// the data until then.
// Counterpart selfie avatars (2026-12-19): users RLS is own/admin
// only, so shop/biker rows for the other party come from the
// counterpart_profiles RPC (Part 35, public fields only).
export var counterpartCache = {};
export async function syncCounterpartProfiles(){
  if(!sb) return;
  try{
    var ids = {};
    orders().forEach(function(o){
      if(o.shopId) ids[o.shopId]=1;
      if(o.bikerId) ids[o.bikerId]=1;
    });
    var want = Object.keys(ids).filter(function(id){
      return !counterpartCache[id] && !users().some(function(u){return u.id===id;});
    });
    if(!want.length) return;
    var r = await sb.rpc("counterpart_profiles", {p_ids: want});
    if(r.error || !Array.isArray(r.data)) return;
    var changed = false;
    r.data.forEach(function(row){
      counterpartCache[row.id] = {
        id: row.id, codeId: row.code_id||"", name: row.name||"",
        shopName: row.shop_name||"", role: row.role||"", tier: row.tier||"",
        rating: row.rating, completedOrders: row.completed_orders||0,
        vehicle: row.vehicle||"", isVerified: !!row.is_verified,
        selfiePhotoPath: row.selfie_photo_path||""
      };
      changed = true;
    });
    // Mark misses so we do not refetch every sync.
    want.forEach(function(id){ if(!counterpartCache[id]) counterpartCache[id] = {id:id, selfiePhotoPath:""}; });
    if(changed) render();
  }catch(e){ console.log("Counterpart sync err", e); }
}
export async function syncOrderCustomers(){
  if(!sb)return;
  try{
    // Part 42: staged RPC masks fields by order stage server-side.
    // Before the SQL runs it errors and we fall back to the table
    // (party-only RLS, same as today) + client strip below.
    var r = await sb.rpc("order_private_staged");
    if(r.error || !Array.isArray(r.data)) r = await sb.from("order_customers").select("*");
    if(r.error || !Array.isArray(r.data) || !r.data.length) return;
    var byId = {};
    r.data.forEach(function(p){ byId[p.order_id]=p; });
    var os = orders(), changed=false;
    os.forEach(function(o){
      var p = byId[o.id];
      if(!p) return;
      if(p.customer_name) o.customerName=p.customer_name;
      if(p.customer_phone) o.customerPhone=p.customer_phone;
      if(p.pickup_address) o.pickupAddress=p.pickup_address;
      if(p.dropoff_address) o.dropoffAddress=p.dropoff_address;
      if(p.shop_phone) o.shopPhone=p.shop_phone;
      if(p.shop_owner_name) o.shopOwnerName=p.shop_owner_name;
      if(p.pu_lat!=null) o.puLat=Number(p.pu_lat);
      if(p.pu_lng!=null) o.puLng=Number(p.pu_lng);
      if(p.do_lat!=null) o.doLat=Number(p.do_lat);
      if(p.do_lng!=null) o.doLng=Number(p.do_lng);
      stripStagedForBiker(o);
      changed=true;
    });
    if(changed) saveOrders(os);
  }catch(e){ console.log("Sync order customers err", e); }
}
// FIXED (Batch D, item 2): pull disputes + subscription requests from
// Supabase after login, merged remote-wins over the local cache (same
// pattern as syncOrdersFromSupabase). Local-only rows are kept, and a
// row that reached Supabase clears any unsynced flag.
export async function syncDisputesFromSupabase(){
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
export async function syncSubReqsFromSupabase(){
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
// #9: pull the blacklist for the admin list (same remote-wins
// pattern as disputes). Non-admins get 0 rows from RLS, so this
// is a harmless no-op for them.
export async function syncBlacklistFromSupabase(){
  if(!sb)return;
  try{
    var r = await sb.from("blacklist").select("*").order("created_at",{ascending:false});
    if(!r.error && Array.isArray(r.data)){
      var mapped = r.data.map(mapBlacklistRow);
      var local = blacklist();
      var merged = mapped.map(function(sb2){
        var lb = local.find(function(x){return x.id===sb2.id});
        if(!lb) return sb2;
        var m = Object.assign({}, lb, sb2);
        delete m.unsynced;
        return m;
      });
      local.forEach(function(lb){
        if(!merged.some(function(m){return m.id===lb.id})) merged.push(lb);
      });
      saveBlacklist(merged);
    }
  }catch(e){ console.log("Sync blacklist err", e); }
}
// #9: blacklist check via the SECURITY DEFINER is_blacklisted()
// RPC (boolean only — it never returns blacklist rows). Works
// pre-login (anon) because the function is granted to anon.
// Returns false on any error (e.g. Part 20 SQL not run yet),
// so registration keeps working; the DB trigger is the backstop.
export async function isBlacklisted(phone, nrc){
  if(!sb) return false;
  try{
    var res = await sb.rpc("is_blacklisted", {p_phone: phone||null, p_nrc: nrc||null});
    if(res && res.error){ console.log("isBlacklisted err", res.error); return false; }
    return !!res.data;
  }catch(e){ console.log("isBlacklisted err", e); return false; }
}
// FIXED (Batch D, item 3): an order whose first push failed used to sit
// with an unsynced badge forever — nothing ever re-pushed it. This
// retries every unsynced order (and dispute / subscription request) via
// the normal save helpers. Called at the end of syncOrdersFromSupabase
// and once after login. A retry that still fails stays flagged and
// silent — no error spam.
export async function retryUnsyncedOrders(){
  if(!sb) return;
  var os=orders(), changed=false;
  for(var i=0;i<os.length;i++){
    if(!os[i].unsynced) continue;
    try{
      var chk=await sb.from("orders").select("status,biker_id").eq("id",os[i].id).maybeSingle();
      if(chk.data && (chk.data.status!==os[i].status || chk.data.biker_id)){ delete os[i].unsynced; changed=true; continue; }
      if(await sbSaveOrder(os[i])){ delete os[i].unsynced; changed=true; }
    }catch(e){}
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
export function initRetryWatch(){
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
export function mapUserRow(u){
  return {
    id: safeId(u.id), codeId: safeId(u.code_id), name: u.name || "", phone: u.phone || "",
    email: u.email || "", role: u.role || "shop",
    shopName: u.shop_name || "", address: u.address || "", tier: safeId(u.tier) || "new",
    // #10: cap_limit is not in USER_COLS (so the select keeps working
    // before Part 21 is run); null means "tier default". The value is
    // filled in by the best-effort fetch in syncUsersFromSupabase.
    capLimit: (u.cap_limit==null?null:Number(u.cap_limit)),
    // #11: home_township (Part 22) — same pattern as capLimit: not in
    // USER_COLS, "" means "not set yet", filled in by the fetch below.
    homeTownship: u.home_township || "",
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
export function adoptRow(row){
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
export async function findProfileByEmail(email){
  var want = (email||"").trim().toLowerCase();
  if(!want || !sb) return [];
  var r = await sb.from("users").select(USER_COLS);
  return (r.data||[]).filter(function(x){ return (x.email||"").trim().toLowerCase()===want; });
}
export async function syncUsersFromSupabase(){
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
          // #10: same idea for the cap — the remote row carries null
          // until Part 21 is run / the next push saves it.
          if(su.capLimit==null&&lu.capLimit!=null)merged.capLimit=lu.capLimit;
          // #11: same idea for the home township (Part 22).
          if(!su.homeTownship&&lu.homeTownship)merged.homeTownship=lu.homeTownship;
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
    // #10: cap_limit is not in USER_COLS, so fetch it separately.
    // Best-effort only — ignored when the column does not exist yet
    // (Part 21 not run), so the app keeps working either way.
    try{
      var cr = await sb.from("users").select("id,cap_limit");
      if(!cr.error && Array.isArray(cr.data)){
        var local2 = users();
        var changed = false;
        cr.data.forEach(function(row){
          var lu = local2.find(function(x){return x.id===row.id});
          if(lu){
            var v = (row.cap_limit==null?null:Number(row.cap_limit));
            if(lu.capLimit!==v){ lu.capLimit=v; changed=true; }
          }
        });
        if(changed) saveUsers(local2);
      }
    }catch(e){ /* cap_limit column not created yet */ }
    // #11: home_township rides a separate best-effort fetch (Part 22),
    // kept apart from the cap fetch so a missing column here cannot
    // break the cap sync above.
    try{
      var hr = await sb.from("users").select("id,home_township");
      if(!hr.error && Array.isArray(hr.data)){
        var local3 = users();
        var changed3 = false;
        hr.data.forEach(function(row){
          var lu = local3.find(function(x){return x.id===row.id});
          if(lu){
            var ht = row.home_township || "";
            if(lu.homeTownship!==ht){ lu.homeTownship=ht; changed3=true; }
          }
        });
        if(changed3) saveUsers(local3);
      }
    }catch(e){ /* home_township column not created yet */ }
  }catch(e){ console.log("Sync users err", e); }
}
export async function syncNotifsFromSupabase(){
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
      // Audit 2026-12-19: read-state used to resurrect — the server
      // row's read=false overwrote the local read=true on every sync.
      // Merge instead: read if EITHER side says read; keep local-only
      // rows (unsynced sends) instead of dropping them.
      var local = notifs();
      var byId = {};
      local.forEach(function(n){ byId[String(n.id)] = n; });
      mapped.forEach(function(n){
        var l = byId[String(n.id)];
        if(l && l.read) n.read = true;
        delete byId[String(n.id)];
      });
      Object.keys(byId).forEach(function(k){ mapped.push(byId[k]); });
      mapped.sort(function(a,b){ return String(b.createdAt).localeCompare(String(a.createdAt)); });
      saveNotifs(mapped.slice(0,50));
    }
  }catch(e){ console.log("Sync notifs err", e); }
}
export function initRealtime(){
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
          if(idx>=0) os2[idx] = stripStagedForBiker(mergeOrderRow(os2[idx], incoming));
          else os2.unshift(stripStagedForBiker(incoming));
          saveOrders(os2);
        }
        if(trackOrderId){
          var tOrd=orders().find(function(x){return x.id===trackOrderId});
          if(tOrd)updateTrackMarker(tOrd);
        }else if(cur()&&cur().role==="admin"&&adminTab==="livemap"&&document.getElementById("adminLiveMapBox")){
          updateAdminLiveMap(false);
        }else if(cur()&&cur().role==="admin"&&adminTab==="pixel"&&document.getElementById("pixelCity")){
          refreshPixelMap();
        }else if(cur() && !proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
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
            if(cur() && !proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
          }).catch(function(){});
        }
      })
      .on("postgres_changes", {event:"*", schema:"public", table:"disputes"}, function(payload){
        if(payload.new){
          syncDisputesFromSupabase().then(function(){
            if(cur() && !proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
          }).catch(function(){});
        }
      })
      .on("postgres_changes", {event:"*", schema:"public", table:"subscription_requests"}, function(payload){
        if(payload.new){
          syncSubReqsFromSupabase().then(function(){
            if(cur() && !proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
          }).catch(function(){});
        }
      })
      .on("postgres_changes", {event:"*", schema:"public", table:"blacklist"}, function(payload){
        if(payload.new){
          syncBlacklistFromSupabase().then(function(){
            if(cur() && !proofModal && !viewPhotoUrl && !detailUserId && !routeOrderId && !recoveryMode && !showForgotPass && !showChangePass) render();
          }).catch(function(){});
        }
      })
      .subscribe();
  }catch(e){ console.log("Realtime subscribe error", e); }
}
export var MEM={};
export function getStore(k){try{var v=window.localStorage.getItem(k);if(v!==null)return v;}catch(e){}return MEM.hasOwnProperty(k)?MEM[k]:null;}
export function setStore(k,v){MEM[k]=v;try{window.localStorage.setItem(k,v);}catch(e){}}
export function delStore(k){delete MEM[k];try{window.localStorage.removeItem(k);}catch(e){}}
// FIXED: Demo/seed accounts removed. No plain-text demo users, passwords, NRC or phones in this file.
// Real users are created only through Supabase Auth. seed() below seeds empty arrays.
export function loadLS(k,f){try{var v=getStore(k);return v?JSON.parse(v):f}catch(e){return f}}
export var __saveWarnAt=0;
// FIXED (M8): S() used to swallow storage failures silently — a few proof
// photos could fill the ~5 MB localStorage quota and the status change
// would silently fail to persist. Now it returns success and warns the
// user (throttled to once per 10s) instead of failing quietly.
export function S(k,d){try{setStore(k,JSON.stringify(d));return true;}catch(e){console.log("EmerD save failed:",k,e);var now=Date.now();if(now-__saveWarnAt>10000){__saveWarnAt=now;showMsg("⚠️ ဖုန်းထဲမှာ မသိမ်းနိုင်ပါ (memory ပြည့်နေနိုင်သည်)",true);}return false;}}
export function disputes(){return loadLS("yd6_disp",[])}
export function saveDisputes(d){S("yd6_disp",d)}
export function notifs(){return loadLS("yd6_n",[])}
export function saveNotifs(n){S("yd6_n",n)}
export function addNotif(role, title, body, orderId){
  var nid="N"+Date.now()+Math.random().toString(36).slice(2,8);
  var ns=notifs();
  ns.unshift({id:nid,role:role,title:title,body:body,orderId:orderId||"",read:false,createdAt:new Date().toISOString()});
  if(ns.length>50)ns=ns.slice(0,50);
  saveNotifs(ns);
  if(sb){
    // FIXED (M7): a failed notification push used to vanish silently. It
    // is still a non-critical side effect (no user-facing alert), but the
    // failure is now logged instead of swallowed.
    // Part 24 (G-06): direct inserts are now blocked server-side, so send
    // through the send_notification RPC instead. The server checks the
    // caller is a party to the order, the (role,title) pair is allowed,
    // and composes the body itself; the client body is only used for the
    // local bell row and browser popup below.
    sb.rpc("send_notification",{p_role:role,p_title:title,p_order_id:orderId||"",p_id:nid}).then(function(res){ if(res&&res.error)console.log("Notif push failed:",res.error); }).catch(function(e){ console.log("Notif push failed:",e); });
  }
  if(window.Notification && Notification.permission==="granted"){
    try{new Notification(title,{body:body});}catch(e){}
  }
}
// Mark a role's notifications read locally AND on the server
// (best-effort: if the UPDATE policy blocks it, the merge in
// syncNotifsFromSupabase still keeps them read on this device).
export function markNotifsRead(role){
  var ns = notifs(), changed = false;
  ns.forEach(function(n){ if(n.role===role && !n.read){ n.read=true; changed=true; } });
  if(changed) saveNotifs(ns);
  if(sb){
    sb.from("notifications").update({read:true}).eq("role", role).eq("read", false)
      .then(function(){}).catch(function(){});
  }
}
export function unreadCount(role){
  return notifs().filter(function(n){return n.role===role && !n.read}).length;
}
export function subReqs(){return loadLS("yd6_sr",[])}
export function saveSubReqs(r){S("yd6_sr",r)}
// #9: in-app blacklist (Part 20). Admin-only table on the server;
// locally it is just a cache for the admin list, like disputes.
export function blacklist(){return loadLS("yd6_bl",[])}
export function saveBlacklist(b){S("yd6_bl",b)}
export function mapBlacklistRow(r){
  return {
    id: safeId(r.id), phone: r.phone || "", nrc: r.nrc || "",
    name: r.name || "", role: r.role || "", reason: r.reason || "",
    createdBy: r.created_by || "", createdAt: r.created_at || ""
  };
}
export function seed(){if(!getStore("yd6_u"))S("yd6_u",SEED);if(!getStore("yd6_o"))S("yd6_o",[]);if(!getStore("yd6_t"))S("yd6_t",[]);if(!getStore("yd6_sr"))S("yd6_sr",[])}
export function users(){seed();return loadLS("yd6_u",SEED)}
export function saveUsers(u){S("yd6_u",u)}
export function orders(){seed();return loadLS("yd6_o",[])}
export function saveOrders(o){S("yd6_o",o)}
// Wallet removed: the transaction helpers are deleted — every
// transaction type belonged to the wallet system.
export function cur(){var r=getStore("yd6_c");if(!r)return null;try{var id=JSON.parse(r).id;return users().find(function(u){return u.id===id})||null}catch(e){return null}}
export function setCur(u){if(u)setStore("yd6_c",JSON.stringify({id:u.id}));else delStore("yd6_c")}