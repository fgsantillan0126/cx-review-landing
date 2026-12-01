import {areaNames} from './owner-report.js';

const photoRoot = 'https://cx-review.com.ar/assets/report-photography/';
const sections = {
  compliance: {
    role:'Le permite al comprador identificar quién vende, conocer las condiciones y ejercer sus derechos antes y después de pagar.',
    do:'Mostrá el precio final, los datos del vendedor y las condiciones de devolución antes de confirmar la compra.',
    avoid:'Evitá que el cliente tenga que iniciar un reclamo para conocer el plazo o el medio de reintegro.',
    topics:'Identidad del vendedor|Identificación tributaria|Domicilio comercial|Canales de contacto|Horarios de atención|Condiciones de venta|Privacidad|Cambios|Devoluciones|Garantías|Acceso al arrepentimiento|Solicitud de arrepentimiento|Reintegros|Plazos de entrega|Costo de envío|Precio final|Condiciones promocionales|Financiación|Descuentos|Información fiscal'
  },
  cx: {
    role:'Facilita el recorrido desde la llegada a la tienda hasta la elección de un producto con confianza.',
    do:'Usá categorías que el comprador reconozca y conservá su búsqueda cuando vuelve de una ficha.',
    avoid:'Evitá menús ambiguos y recorridos que obliguen a empezar de nuevo para comparar dos productos.',
    topics:'Propuesta de la tienda|Mensaje de bienvenida|Identidad visual|Recorrido de compra|Menú principal|Acceso al buscador|Resultados de búsqueda|Acceso a filtros|Utilidad de los filtros|Orden del catálogo|Agilidad percibida|Lectura en distintos dispositivos|Ubicación en el sitio|Categorías|Productos relacionados|Opiniones|Medios de pago|Información de entrega|Información de cambios|Confianza al comprar'
  },
  technology: {
    role:'Sostiene la velocidad, la estabilidad y la seguridad que necesita la tienda para que una visita llegue al pago.',
    do:'Priorizá la carga del producto y del pago en celulares. Comprobá que una compra pueda completarse después de cada cambio.',
    avoid:'Evitá imágenes pesadas y elementos superpuestos que demoren o tapen el botón de compra.',
    topics:'Carga de la portada|Carga de la ficha|Carga del pago|Desempeño en celular|Desempeño en escritorio|Títulos en buscadores|Descripción en buscadores|Direcciones de página|Presencia en buscadores|Mapa del sitio|Adaptación de pantalla|Menú en celular|Pago en celular|Acciones táctiles|Navegación móvil|Medición de campañas|Analítica de visitas|Conexión segura|Certificado del sitio|Estabilidad técnica'
  },
  commercial: {
    role:'Convierte el interés por un producto en una decisión de compra con información suficiente sobre precio, variantes y disponibilidad.',
    do:'Ubicá las medidas, las variantes disponibles y el precio junto a la acción de compra.',
    avoid:'Evitá promociones sin condiciones claras o fotos que impidan distinguir los detalles del producto.',
    topics:'Nombre del producto|Fotografía de producto|Vistas del producto|Detalle ampliado|Descripción|Precio|Disponibilidad|Variantes|Talles y medidas|Materiales|Acceso a la compra|Visibilidad de la compra|Compra rápida|Acceso al carrito|Favoritos|Complementos|Venta cruzada|Packs|Beneficios|Promociones'
  },
  operations: {
    role:'Conecta la promesa de venta con la entrega, la atención y la resolución de problemas después de la compra.',
    do:'Confirmá el plazo de entrega y asigná un responsable al reclamo hasta que el cliente reciba una respuesta definitiva.',
    avoid:'Evitá derivaciones entre canales que obliguen a repetir el problema o volver a enviar comprobantes.',
    topics:'Modalidades de entrega|Costo logístico|Plazos|Seguimiento|Cobertura|Atención por WhatsApp|Formulario de contacto|Atención por correo|Redes sociales|Preguntas frecuentes|Gestión de cambios|Gestión de devoluciones|Gestión de reintegros|Compromiso de atención|Gestión de reclamos|Respuesta por WhatsApp|Respuesta por correo|Calidad de atención|Resolución inicial|Coherencia entre canales'
  }
};

const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = x => Number(x).toLocaleString('es-AR',{maximumFractionDigits:1});
const critical = p => p.level === 1 || (p.level === 2 && /^(alto|alta|cr[ií]tic[oa])$/i.test(p.severity));
const photo = key => '<img class="photo" alt="" src="'+photoRoot+key+'.jpg">';
function concise(s,max=180) {
  const text=String(s||'').trim();
  return text.length <= max ? text : text.slice(0,max-1).replace(/\s+\S*$/,'')+'…';
}

const css = `
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box}
html{background:#e5eaee}body{margin:0;color:#102e4e;font:15px/1.42 Arial,sans-serif}main{max-width:297mm;margin:auto}
.sheet{background:white;position:relative;padding:12mm 13mm 19mm;min-height:209.7mm;margin:16px auto;overflow-wrap:anywhere}
h1,h2,h3,p{margin:0}h1{font-size:39px;line-height:1.05;letter-spacing:-1.4px}h2{font-size:21px;line-height:1.2;margin:18px 0 9px}h3{font-size:15px}p{color:#344d62}
footer{position:absolute;bottom:6mm;left:13mm;right:13mm;display:flex;align-items:center;gap:10px;border-top:1px solid #cbd6dd;padding-top:7px;font-size:12px}
footer img{width:22px}footer a{margin-left:auto}a{color:#1158a1;font-weight:bold;text-underline-offset:3px}
.cover{background:#102e4e;color:white;padding:0;display:grid;grid-template-columns:54% 46%}.cover .photo{width:100%;height:209.7mm;object-fit:cover}
.covertext{padding:17mm 12mm 30mm 14mm;display:flex;flex-direction:column;align-items:flex-start}
.brand{width:60mm;max-width:90%}.cover h1{margin:auto 0 8mm;font-size:55px;line-height:1.01;max-width:490px}
.cover h2{border-top:3px solid #12ba8c;padding-top:6mm;margin:0;font-size:27px}.meta{color:#c3d6e3;margin-top:3mm}
.cover footer{color:white;background:#102e4e;left:0;right:46%;bottom:0;padding:4mm 5mm 4mm 14mm;border:0;flex-wrap:wrap}.cover footer img{display:none}.cover footer a{color:white}
.summary,.area,.scores{display:grid;gap:8mm}.summary{grid-template-columns:1fr 1fr;margin-top:8mm}.area{grid-template-columns:32% 1fr}
.area .photo{width:100%;height:48mm;object-fit:cover;margin-bottom:4mm}.area h1{margin-bottom:7mm}.area aside h3{margin:13px 0 3px}.area aside p{font-size:14px}
.scores{grid-template-columns:1fr 1fr;gap:5mm}.row,.overall{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid #d2dfe3;padding:7px 0}.row{font-size:13px}.row b{white-space:nowrap}.critical{color:#882f23;font-weight:bold}.critical span:before{content:"◆ ";font-size:9px}
.areahead{display:flex;align-items:baseline;justify-content:space-between;border-top:3px solid #0a7d72}.areahead h2{margin:10px 0}.score,.total{font-weight:bold;color:#06675e}.score{font-size:25px}.total{font-size:58px;letter-spacing:-2px}.total small{font-size:22px;letter-spacing:0}
.overall b{min-width:38px;text-align:right}.overall meter{width:30%;margin-left:auto;accent-color:#008778}
.priority{padding:12px 0;border-top:1px solid #cbd7dd}.priority p{margin-top:4px}
.highlight{border-left:3px solid #ad4732;padding:8px 12px;background:#fff4ef;font-size:14px}
.invite{margin-top:6mm;padding:4mm 6mm;background:#eaf4f2;border-left:3px solid #008275;display:grid;grid-template-columns:1fr auto;gap:5mm;align-items:center}.invite p{font-size:14px;margin-top:3px}.invite a{color:#075a52}
.record{background:#eff4f6;padding:4mm 7mm}.record h3{margin-top:5mm}.record code{display:block;overflow-wrap:anywhere;font-size:15px;margin:3mm 0}.invite h2{margin:0 0 2mm}@media print{html{background:white}.sheet{margin:0;break-after:page;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet:last-child{break-after:auto}}
@media screen and (max-width:820px){.sheet{min-height:auto;margin:8px 0;padding:24px 20px}.summary,.area,.cover{grid-template-columns:1fr}.cover{padding:0}.covertext{padding:25px}.cover h1{margin-top:40px;font-size:40px}.cover .photo{height:230px}.area .photo{height:160px}.invite{grid-template-columns:1fr}footer,.cover footer{position:static;flex-wrap:wrap;margin-top:20px}.cover footer{padding:15px}.scores{gap:12px}}
@media screen and (max-width:500px){.scores{grid-template-columns:1fr;gap:0}footer a{margin-left:0}}
`;
export function renderOwnerDocument(source,delivery={}) {
 const areas=source.areas.map(a=>{
   const profile=sections[a.key], topics=profile.topics.split('|');
   const points=source.points.filter(p=>p.area===a.key).sort((a,b)=>a.number-b.number).map((p,i)=>({...p,topic:topics[i],critical:critical(p)}));
   return {...a,profile,points,critical:points.filter(p=>p.critical)};
 });
 const total=3+areas.length;
 const footer=i=>'<footer><img alt="" src="'+photoRoot+'brand-mark.png"><span>'+esc(source.reference)+'</span>'+ (delivery.purchase?'<a href="https://cx-review.com.ar/contacto/">Contactar a CX-Review</a>':'<a href="https://cx-review.com.ar/clientes/">Acceder al portal de clientes</a>')+'<span>'+i+' / '+total+'</span></footer>';
 const page=(content,i,cls='')=>'<section class="sheet '+cls+'">'+content+footer(i)+'</section>';
 const cover=page('<div class="covertext"><img class="brand" alt="CX-Review" src="'+photoRoot+'brand-light.png"><h1>Auditoría de comercio electrónico</h1><h2>'+esc(source.storeName)+'</h2><p class="meta">'+esc((source.approvedAt||'').slice(0,10))+'</p></div>'+photo('cover'),1,'cover');
 const priorities=areas.flatMap(a=>a.points.filter(p=>p.level<5).map(p=>({...p,areaName:areaNames[a.key]}))).sort((a,b)=>Number(b.critical)-Number(a.critical)||a.level-b.level||a.number-b.number).slice(0,3);
 const summary=page('<h1>Resumen ejecutivo</h1><div class="summary"><div><div class="total">'+fmt(source.score)+' <small>/ 100</small></div><p>'+esc(source.storeName)+' · '+source.points.length+' resultados en '+areas.length+' áreas.</p><h2>Resultados por área</h2>'+areas.map(a=>'<div class="overall">'+esc(areaNames[a.key])+'<meter min="0" max="100" value="'+Number(a.score)+'"></meter><b>'+fmt(a.score)+'</b></div>').join('')+'</div><div><h2>Prioridades de gestión</h2>'+(priorities.map(p=>'<div class="priority"><h3>'+esc(p.areaName)+' · '+esc(p.topic)+'</h3><p>'+esc(concise(p.action))+'</p></div>').join('')||'<p>Sin acciones correctivas prioritarias.</p>')+'</div></div>',2);
 const pages=areas.map((a,i)=>{
   const profile=a.profile;
   const row=p=>'<div class="row '+(p.critical?'critical':'')+'"><span>'+esc(p.topic)+'</span><b>'+fmt(p.level)+'/5</b></div>';
   const col=points=>'<div>'+points.map(row).join('')+'</div>';
   const critique=a.critical.length?'<p class="highlight">'+a.critical.map(p=>esc(p.topic)).join(' · ')+'</p>':'<p>Sin puntos críticos en esta área.</p>';
   return page('<div class="area"><aside>'+photo(a.key)+'<h1>'+esc(areaNames[a.key])+'</h1><p>'+esc(profile.role)+'</p><h3>Qué hacer</h3><p>'+esc(profile.do)+'</p><h3>Qué evitar</h3><p>'+esc(profile.avoid)+'</p></aside><div><div class="areahead"><h2>Resultados</h2><b class="score">'+fmt(a.score)+' / 100</b></div><div class="scores">'+col(a.points.slice(0,10))+col(a.points.slice(10))+'</div><h2>Puntos críticos</h2>'+critique+'</div></div>',i+3);
 }).join('');
 const identifiers='<p>Informe · '+esc(source.reference)+'</p>'+(delivery.audit?'<p>Auditoría · '+esc(delivery.audit)+'</p>':'');
 const access=delivery.code?'<h3>Clave del enlace privado</h3><code>'+esc(delivery.code)+'</code><p>Copiá esta clave en la zona de clientes para consultar el informe y los adjuntos compartidos.</p>':'';
 const closing=page('<h1>Próximos pasos</h1><div class="summary"><div><h2>De la revisión a la mejora</h2><p>Empezá por las prioridades del resumen. Asigná una persona responsable a cada corrección y comprobá el cambio recorriendo la tienda como lo haría un comprador.</p><h2>Contacto</h2><p><a href="mailto:info@cx-review.com.ar">info@cx-review.com.ar</a></p><p><a href="https://cx-review.com.ar/contacto/">Contactar al equipo de CX-Review</a></p></div><div class="record"><h2>Tu informe</h2>'+identifiers+access+'</div></div><div class="invite"><div><h2>Prepará tu próxima campaña</h2><p>Una nueva colección cambia talles, stock y precios. Con un plan de seguimiento podés detectar dónde se traba la compra, verificar las correcciones y llegar a la próxima promoción con prioridades claras.</p></div><a href="https://cx-review.com.ar/planes/">Elegí tu plan de seguimiento</a></div>',total);
 return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informe ejecutivo · '+esc(source.storeName)+'</title><style>'+css+'</style></head><body><main>'+cover+summary+pages+closing+'</main></body></html>';
}
