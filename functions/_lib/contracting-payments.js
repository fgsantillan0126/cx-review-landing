const timeout=deadline=>AbortSignal.timeout(Math.max(1,Math.min(8000,(deadline||Infinity)-Date.now())));
async function provider(env,path,deadline){
 const response=await fetch('https://api.mercadopago.com'+path,{headers:{authorization:'Bearer '+env.MP_ACCESS_TOKEN},signal:timeout(deadline)});
 if(!response.ok)throw Error('provider_unavailable');
 return response.json();
}

export async function recordVerifiedPayment(env,id,expectedOrderId,deadline){
 const payment=await provider(env,'/v1/payments/'+id,deadline),db=env.CXR_COMMERCE_DB;
 let order=await db.prepare('SELECT * FROM web_contract_requests WHERE id=?').bind(String(payment.external_reference||'')).first();
 let reportPurchase=false;
 if(!order){order=await db.prepare('SELECT * FROM web_report_purchases WHERE id=?').bind(String(payment.external_reference||'')).first();reportPurchase=!!order;}
 if(!order)return {ok:true,unmatched:true};
 if(!reportPurchase&&JSON.parse(order.plan_snapshot||'{}').recurring===true)return {ok:true,pending:true};
 if((expectedOrderId&&order.id!==expectedOrderId)||String(payment.id)!==id||payment.currency_id!=='ARS'||!Number.isFinite(payment.transaction_amount)||Math.round(payment.transaction_amount*100)!==order.initial_minor)return {error:'El pago no coincide con la solicitud.',status:409};
 if(env.CXR_WORKSPACE_MODE!=='production'&&payment.live_mode!==false){const parties=await verifiedTestParties(env,payment,deadline);if(!parties.verified)return {error:'El entorno de desarrollo solo acepta pagos de prueba con ambas cuentas verificadas.',status:parties.reason==='provider_unavailable'?503:409,testVerification:parties};}
 if(payment.status!=='approved')return {ok:true,pending:true};
 const net=payment.transaction_details?.net_received_amount;
 if(!Number.isFinite(net)||net<0||net>payment.transaction_amount)return {error:'La liquidación requiere verificación.',status:503};
 if(reportPurchase){
  await db.batch([db.prepare("INSERT INTO web_report_payment_events(payment_id,request_id,status) VALUES(?,?,'approved') ON CONFLICT(payment_id) DO NOTHING").bind(id,order.id),db.prepare("UPDATE web_report_purchases SET payment_id=?,paid_at=?,gross_minor=?,net_minor=?,status='paid' WHERE id=? AND status='awaiting_payment' AND payment_id IS NULL AND EXISTS(SELECT 1 FROM web_report_payment_events WHERE payment_id=? AND request_id=?)").bind(id,String(payment.date_approved||new Date().toISOString()),order.initial_minor,Math.round(net*100),order.id,id,order.id),db.prepare('UPDATE web_report_access_codes SET redeemed_by=? WHERE reserved_by=? AND redeemed_by IS NULL AND EXISTS(SELECT 1 FROM web_report_purchases WHERE id=? AND status=\'paid\')').bind(order.id,order.id,order.id)]);
 }else await db.batch([db.prepare("INSERT INTO web_payment_events(payment_id,request_id,status) VALUES(?,?,'approved') ON CONFLICT(payment_id) DO NOTHING").bind(id,order.id),db.prepare("UPDATE web_contract_requests SET payment_id=?,paid_at=?,gross_minor=?,net_minor=?,status='paid_review' WHERE id=? AND status='awaiting_payment' AND payment_id IS NULL AND EXISTS(SELECT 1 FROM web_payment_events WHERE payment_id=? AND request_id=?)").bind(id,String(payment.date_approved||new Date().toISOString()),order.initial_minor,Math.round(net*100),order.id,id,order.id)]);
 return {ok:true};
}

// Checkout Pro test-user payments can carry live_mode=true. In that case
// require independent provider evidence that BOTH parties are test accounts.
// Never accept the client redirect or the email domain as proof of test mode.
async function verifiedTestParties(env,payment,deadline){
 const buyerId=String(payment.payer?.id||''),sellerId=String(payment.collector_id||'');
 if(!/^\d+$/.test(buyerId)||!/^\d+$/.test(sellerId)||buyerId===sellerId)return {verified:false,reason:'party_ids',buyerId,sellerId};
 try{
  const seller=await provider(env,'/users/me',deadline);
  if(String(seller.id)!==sellerId||!seller.tags?.includes('test_user'))return {verified:false,reason:'seller_not_test',buyerId,sellerId};
  const response=await fetch('https://api.mercadolibre.com/users/'+buyerId,{headers:{authorization:'Bearer '+env.MP_ACCESS_TOKEN},signal:timeout(deadline)});
  if(!response.ok)return {verified:false,reason:'buyer_lookup',providerStatus:response.status,buyerId,sellerId};const buyer=await response.json();
  // Public user profiles can omit test_user. An operator may explicitly
  // configure independently confirmed QA buyer IDs in the private environment.
  const allowedBuyerIds=(env.CX_MP_TEST_BUYER_IDS||'').split(',').map(x=>x.trim()).filter(x=>/^\d+$/.test(x));
  const buyerIsTest=buyer.tags?.includes('test_user')===true||allowedBuyerIds.includes(buyerId);
  return {verified:String(buyer.id)===buyerId&&buyerIsTest&&buyer.site_id==='MLA'&&seller.site_id==='MLA',reason:'party_validation',buyerId,sellerId,buyerIsTest,buyerSite:buyer.site_id,sellerSite:seller.site_id};
 }catch{return {verified:false,reason:'provider_unavailable'};}
}

// Only called after authenticating the private tracking link for this order.
// Search is read-only; the individual payment is fetched and checked again.
export async function reconcileOrderPayment(env,orderId){
 if(!env.MP_ACCESS_TOKEN)return {state:'unavailable'};
 try{
  const data=await provider(env,'/v1/payments/search?'+new URLSearchParams({external_reference:orderId,status:'approved',sort:'date_created',criteria:'desc',limit:'2'}));
  const matches=(data.results||[]).filter(p=>String(p.external_reference)===orderId&&p.status==='approved');
  if(!matches.length)return {state:'pending'};
  if(matches.length!==1||Number(data.paging?.total||0)>1)return {state:'review',message:'Hay más de un pago para revisar. No vuelvas a pagar.'};
  const id=String(matches[0].id);if(!/^\d{1,30}$/.test(id))return {state:'unavailable'};
  const result=await recordVerifiedPayment(env,id,orderId);
  return result.error?{state:'review',message:result.error,...(result.testVerification?{testVerification:result.testVerification}:{})}:{state:'verified'};
 }catch{return {state:'unavailable',message:'Estamos verificando el pago con Mercado Pago. No vuelvas a pagar.'};}
}
