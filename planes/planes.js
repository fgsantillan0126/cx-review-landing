import {planSavings} from './plan-pricing.js';
const $=id=>document.getElementById(id),node=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value}),money=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(n/100);
let subscriptionOffers=[],publicKey="",cardBrick=null,sdkReady;
let plans=[],checkoutEnabled=false,requestId=crypto.randomUUID(),access=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
function price(){const p=plans.find(p=>p.id===$('plan').value);if(!p)return;$('price').textContent=p.months?money(p.priceMinor)+' por mes · compromiso de '+p.months+' meses · '+p.auditsPerMonth+' auditorías al mes':money(p.priceMinor)+' · pago único';}
const art={express:['Una tienda online bajo la lupa','80 controles. Cuatro áreas. Una mirada clara.'],quarterly:['Calendario de revisiones periódicas','Un primer ciclo para medir tus avances.'],halfyear:['Recorrido con seis hitos de seguimiento','Más tiempo para transformar mejoras en hábitos.'],annual:['Evolución de resultados a lo largo del año','Una mirada constante, con el mayor ahorro.']};
function choosePlan(p){clearCard();$('pay').disabled=!checkoutEnabled;$('plan').value=p.id;requestId=crypto.randomUUID();price();$('selection-title').focus({preventScroll:true});$('tu-solicitud').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
function card(p){
 const article=node('article','');article.className='plan-card'+(p.id==='annual'?' plan-card-featured':'');
 const visual=node('div','');visual.className='plan-visual';const img=document.createElement('img');img.src='/assets/services/'+p.id+'.svg';img.alt=art[p.id][0];img.width=480;img.height=285;img.loading='lazy';visual.append(img);
 const saving=planSavings(p,plans.find(x=>x.id==='express'));
 if(saving){const badge=node('span',saving.percent+'% DE AHORRO');badge.className='offer-badge';visual.append(badge);}
 const body=node('div','');body.className='plan-card-body';body.append(node('p',p.id==='annual'?'MAYOR AHORRO':p.months?p.months+' MESES DE SEGUIMIENTO':'80 CONTROLES · 4 ÁREAS',''));
 body.firstChild.className='plan-kicker';body.append(node('h3',p.name),node('p',art[p.id][1]));
 const pricing=node('div','');pricing.className='plan-price';
 if(saving){const reference=node('p','');reference.className='reference-price';reference.append(node('span','Por separado '),node('s',money(saving.reference)+'/mes'));pricing.append(reference);}
 const current=node('p','');current.className='current-price';current.append(node('strong',money(p.priceMinor)),node('span',p.months?' / mes':' · pago único'));pricing.append(current);
 if(saving){const savings=node('p','Ahorrás '+money(saving.saving)+' por mes');savings.className='savings';pricing.append(savings,node('small',money(saving.total)+' de ahorro durante los '+p.months+' meses.'));}
 body.append(pricing);
 const list=node('ul','');list.className='plan-features';const features=p.months?[p.auditsPerMonth+' auditorías por mes · '+p.months*p.auditsPerMonth+' en total','80 controles en cuatro áreas','Cobro mensual anticipado']:['Evaluación de navegación, cumplimiento, tecnología y calidad comercial','Sin compra de prueba ni evaluación operativa','Entrega en 48 horas hábiles desde la autorización'];for(const f of features)list.append(node('li',f));body.append(list);
 if(p.months&&p.e2eDiscountPercent){const benefit=node('div','');benefit.className='plan-benefit';benefit.append(node('strong',p.e2eDiscountPercent+'% de descuento en auditorías E2E'),node('span','Beneficio incluido mientras tu plan de monitoreo esté activo.'));body.append(benefit);}
 if (!checkoutEnabled || (p.months && !subscriptionOffers.includes(p.id))) {
   const inquiry = node('a', 'Consultar por ' + p.name);
   inquiry.className = 'choose-plan';
   inquiry.href = '/contacto/?servicio=' + encodeURIComponent(p.name) + '#formulario';
   body.append(inquiry);
 } else {
 const action=node('button',p.months?'Elegir este plan':'Elegir '+p.name);action.type='button';action.className='choose-plan';action.setAttribute('aria-label','Elegir '+p.name);action.addEventListener('click',()=>choosePlan(p));body.append(action);
 }
 if(p.months){const note=node('small',p.delivery);note.className='delivery-note';body.append(note);}
 article.append(visual,body);return article;
}
async function load(){try{
 const response=await fetch('/api/contracting',{cache:'no-store'}),data=await response.json();if(!response.ok)throw Error(data.error);plans=data.plans.filter(p=>p.scope===80);checkoutEnabled=data.checkoutEnabled;subscriptionOffers=data.subscriptionOffers||[];publicKey=data.publicKey;
 for(const p of plans){if(!p.months||subscriptionOffers.includes(p.id))$('plan').append(new Option(p.name,p.id));$(p.months?'plans-monthly':'plans-express').append(card(p));}
 $('tu-solicitud').hidden = !checkoutEnabled;
 price();$('status').textContent=checkoutEnabled?(data.testMode?'PRUEBA DE DESARROLLO · Solo admite pagos ficticios con cuentas y tarjetas de prueba de Mercado Pago. No constituye una contratación real.':'Valores en pesos argentinos. Elegí tu servicio para continuar.'):'El pago online todavía no está habilitado. Elegí un servicio para consultar a Comercial.';$('pay').disabled=!checkoutEnabled;
 if(checkoutEnabled&&data.turnstileSiteKey){$('turnstile').dataset.sitekey=data.turnstileSiteKey;const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js';script.async=true;script.defer=true;document.head.append(script);}
}catch(e){$('status').textContent=e.message||'No pudimos cargar los planes.';}}
function clearCard(){
 if(cardBrick){cardBrick.unmount();cardBrick=null;}
 $('subscription-card').hidden=true;
}
function loadSdk(){
 if(window.MercadoPago)return Promise.resolve();
 if(!sdkReady)sdkReady=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://sdk.mercadopago.com/js/v2';
  script.onload=resolve;script.onerror=()=>{sdkReady=null;reject(Error('No pudimos cargar Mercado Pago.'));};document.head.append(script);
 });
 return sdkReady;
}
async function send(body){
 const response=await fetch('/api/contracting',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();if(!response.ok)throw Error(result.error||'No pudimos iniciar el pago.');
 location.assign(result.initPoint);
}
$('contract-form').addEventListener('change',e=>{
 if(e.target.name==='cf-turnstile-response')return;
 requestId=crypto.randomUUID();clearCard();price();$('pay').disabled=!checkoutEnabled;
});
$('contract-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!checkoutEnabled||$('pay').disabled)return;
 const form=new FormData(e.currentTarget),body=Object.fromEntries(form);
 body.accepted=form.get('accepted')==='on';body.id=requestId;body.access=access;
 body.turnstileToken=form.get('cf-turnstile-response')||'';
 const plan=plans.find(p=>p.id===body.plan);
 $('pay').disabled=true;
 try{
  if(!plan.months){await send(body);return;}
  if(!subscriptionOffers.includes(plan.id))throw Error('Suscripción no disponible.');
  await loadSdk();$('subscription-card').hidden=false;
  $('subscription-terms').textContent='Autorizás '+plan.months+' débitos mensuales de '+money(plan.priceMinor)+' con Mercado Pago.';
  const manager=new MercadoPago(publicKey,{locale:'es-AR'}).bricks();
  cardBrick=await manager.create('cardPayment','subscription-fields',{
   initialization:{amount:plan.priceMinor/100,payer:{email:body.requesterEmail}},
   customization:{paymentMethods:{minInstallments:1,maxInstallments:1}},
   callbacks:{onReady:()=>$('subscription-card').scrollIntoView({block:'center'}),
    onError:()=>$('status').textContent='Revisá los datos del medio de pago.',
    onSubmit:async data=>{
     if(body.id!==requestId)throw Error('Los datos de la solicitud cambiaron.');
     try{await send({...body,cardToken:data.token,turnstileToken:new FormData($('contract-form')).get('cf-turnstile-response')||''});}
     catch(err){$('status').textContent=err.message;window.turnstile?.reset();throw err;}
    }}
  });
 }catch(err){$('status').textContent=err.message;window.turnstile?.reset();$('pay').disabled=false;}
});
void load();
