const planKeys = { quarterly: 'MP_PLAN_TRIMESTRAL', halfyear: 'MP_PLAN_SEMESTRAL', annual: 'MP_PLAN_ANUAL' };
export const planId = (env, offer) => env[planKeys[offer]] || '';
export async function provider(env, path, options = {}) {
  const response = await fetch('https://api.mercadopago.com' + path, {
    ...options, headers: {authorization: 'Bearer ' + env.MP_ACCESS_TOKEN, 'content-type':'application/json', ...options.headers},
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw Error('Mercado Pago no pudo verificar la operación.');
  return response.json();
}
export function matchesPlan(remote, offer) {
  const terms = remote.auto_recurring;
  return remote.status === 'active' && terms?.frequency === 1 && terms.frequency_type === 'months' &&
    terms.repetitions === offer.months && terms.currency_id === 'ARS' &&
    Math.round(terms.transaction_amount * 100) === offer.priceMinor && !terms.free_trial;
}
export async function subscribe(env, offer, email, token, reference, back) {
  const id = planId(env, offer.id);
  if (!id || !matchesPlan(await provider(env,'/preapproval_plan/'+encodeURIComponent(id)), offer)) throw Error('El plan de Mercado Pago requiere revisión.');
  const sub = await provider(env, '/preapproval', {method:'POST', headers:{'x-idempotency-key':reference},body:JSON.stringify({
    preapproval_plan_id:id, external_reference:reference, payer_email:email, card_token_id:token,
    back_url:back.split('#')[0], status:'authorized'
  })});
  if (!sub.id || sub.external_reference !== reference || sub.preapproval_plan_id !== id) throw Error('Alta pendiente de conciliación.');
  return String(sub.id);
}
const monthOf = value => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit'}).format(new Date(value));
export async function entitlement(env, order, period) {
  if (!order?.preference_id?.startsWith('sub:')) return {active:false};
  const id = order.preference_id.slice(4);
  const sub = await provider(env, '/preapproval/'+encodeURIComponent(id));
  const offer = JSON.parse(order.plan_snapshot);
  if (sub.status !== 'authorized' || sub.id !== id || sub.external_reference !== order.id ||
      sub.preapproval_plan_id !== planId(env, offer.id)) return {active:false};
  const invoices = await provider(env,'/authorized_payments/search?'+new URLSearchParams({preapproval_id:id,limit:'100'}));
  for (const invoice of invoices.results || []) {
    if (invoice.preapproval_id !== id || !invoice.debit_date || monthOf(invoice.debit_date) !== period ||
        invoice.payment?.status !== 'approved' || !invoice.payment.id) continue;
    const payment = await provider(env,'/v1/payments/'+encodeURIComponent(invoice.payment.id));
    if (String(payment.id)!==String(invoice.payment.id) || payment.status!=='approved' || payment.currency_id!=='ARS' ||
        String(payment.collector_id)!==String(sub.collector_id) || !sub.collector_id ||
        Number(payment.transaction_amount_refunded||0)!==0 || Math.round(payment.transaction_amount*100)!==offer.priceMinor ||
        !payment.date_approved || !Number.isFinite(payment.transaction_details?.net_received_amount)) continue;
    const netMinor=Math.round(payment.transaction_details.net_received_amount*100);
    if(netMinor<0 || netMinor>offer.priceMinor)continue;
    return {active:true,period,paymentId:String(payment.id),date:payment.date_approved,grossMinor:offer.priceMinor,netMinor};
  }
  return {active:false};
}
export async function firstInstallment(env, order, period) {
  const receipt = await entitlement(env, order, period);
  if (!receipt.active) return {state:'pending'};
  await env.CXR_COMMERCE_DB.prepare("UPDATE web_contract_requests SET status='paid_review',payment_id=?,paid_at=?,gross_minor=?,net_minor=? WHERE id=? AND status='awaiting_payment' AND payment_id IS NULL")
    .bind(receipt.paymentId,receipt.date,receipt.grossMinor,receipt.netMinor,order.id).run();
  return {state:'verified'};
}
export {monthOf};
