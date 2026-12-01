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
@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html{background:#e7edf1}body{margin:0;color:#112f49;font:15px/1.42 Arial,sans-serif}main{margin:auto;max-width:210mm}.sheet{position:relative;background:white;padding:14mm 15mm 18mm;min-height:297mm;margin:14px auto;overflow-wrap:anywhere}.sheet:before{content:"";display:block;width:40px;height:4px;background:#008779;margin-bottom:12px}footer{position:absolute;bottom:8mm;left:15mm;right:15mm;border-top:1px solid #b6c9d0;padding-top:5px;display:flex;justify-content:space-between;color:#506675;font-size:10px}.cover{display:flex;flex-direction:column;justify-content:flex-start}.cover .photo{width:100%;height:112mm;object-fit:cover}.brand{font-size:22px;font-weight:750;margin-bottom:20px}.cover h1{font-size:45px;line-height:1.05;letter-spacing:-1.8px;margin:22px 0 10px}.cover h2{font-size:32px;margin:0 0 10px}.meta{color:#506675}h1,h2,h3,p{margin:0}h1{font-size:33px;line-height:1.1;letter-spacing:-1px}h2{font-size:20px;margin:18px 0 8px}h3{font-size:15px}.hero{display:grid;grid-template-columns:1fr 40mm;gap:20px}.hero .photo{width:40mm;height:40mm;object-fit:cover}.hero p{margin:10px 0}.score{color:#006c63;font-size:27px;font-weight:bold}.rules,.scores{display:grid;grid-template-columns:1fr 1fr;gap:14px}.rules>div{padding:10px 0;border-top:2px solid #72959a}.rules p{margin-top:4px}.row,.overall{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #d6e1e4;padding:6px 0}.row{font-size:13px;min-height:30px}.row b{flex:none}.critical{color:#862e22}.critical span:before{content:"◆ ";font-size:9px}.highlight{border-left:4px solid #a94332;padding:8px 12px;background:#fff5f1}.overall{font-size:18px}.overall meter{width:32%;margin-left:auto}.priority{border-top:1px solid #c2d1d6;padding:9px 0}.priority p{margin-top:3px}.overall b{width:70px;text-align:right}.total{margin:15px 0;font-size:36px;color:#006c63;font-weight:bold}@media print{html{background:white}.sheet{margin:0;break-after:page;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet:last-child{break-after:auto}}@media screen and (max-width:620px){.sheet{margin:0;padding:22px 16px 42px;min-height:auto}.hero{grid-template-columns:1fr 85px}.hero .photo{width:85px;height:85px}.scores,.rules{grid-template-columns:1fr}.cover .photo{height:200px}footer{left:16px;right:16px;bottom:8px}}
`;

export function renderOwnerDocument(source) {
 const areas=source.areas.map(a=>{
   const profile=sections[a.key], topics=profile.topics.split('|');
   const points=source.points.filter(p=>p.area===a.key).sort((a,b)=>a.number-b.number).map((p,i)=>({...p,topic:topics[i],critical:critical(p)}));
   return {...a,profile,points,critical:points.filter(p=>p.critical)};
 });
 const total=2+areas.length;
 const footer=i=>'<footer><span>CX-Review · '+esc(source.reference)+'</span><span>'+i+' / '+total+'</span></footer>';
 const page=(content,i,cls='')=>'<section class="sheet '+cls+'">'+content+footer(i)+'</section>';
 const cover=page('<div class="brand">CX-Review</div>'+photo('cover')+'<h1>Auditoría de comercio electrónico</h1><h2>'+esc(source.storeName)+'</h2><p class="meta">'+esc(source.reference)+' · '+esc((source.approvedAt||'').slice(0,10))+'</p>',1,'cover');
 const priorities=areas.flatMap(a=>a.points.filter(p=>p.level<5).map(p=>({...p,areaName:areaNames[a.key]}))).sort((a,b)=>Number(b.critical)-Number(a.critical)||a.level-b.level||a.number-b.number).slice(0,3);
 const summary=page('<h1>Resumen ejecutivo</h1><div class="total">'+fmt(source.score)+' / 100</div><p>'+esc(source.storeName)+' · '+source.points.length+' resultados en '+areas.length+' áreas.</p><h2>Resultados por área</h2>'+areas.map(a=>'<div class="overall">'+esc(areaNames[a.key])+'<meter min="0" max="100" value="'+Number(a.score)+'"></meter><b>'+fmt(a.score)+'</b></div>').join('')+'<h2>Prioridades de gestión</h2>'+(priorities.map(p=>'<div class="priority"><h3>'+esc(p.areaName)+' · '+esc(p.topic)+'</h3><p>'+esc(concise(p.action))+'</p></div>').join('')||'<p>Sin acciones correctivas prioritarias.</p>'),2);
 const pages=areas.map((a,i)=>{
   const profile=a.profile;
   const row=p=>'<div class="row '+(p.critical?'critical':'')+'"><span>'+esc(p.topic)+'</span><b>'+fmt(p.level)+'/5</b></div>';
   const col=points=>'<div>'+points.map(row).join('')+'</div>';
   const critique=a.critical.length?'<p class="highlight">'+a.critical.map(p=>esc(p.topic)).join(' · ')+'</p>':'<p>Sin puntos críticos en esta área.</p>';
   return page('<div class="hero"><div><h1>'+esc(areaNames[a.key])+'</h1><p>'+esc(profile.role)+'</p><b class="score">'+fmt(a.score)+' / 100</b></div>'+photo(a.key)+'</div><div class="rules"><div><h3>Qué hacer</h3><p>'+esc(profile.do)+'</p></div><div><h3>Qué evitar</h3><p>'+esc(profile.avoid)+'</p></div></div><h2>Resultados</h2><div class="scores">'+col(a.points.slice(0,10))+col(a.points.slice(10))+'</div><h2>Puntos críticos</h2>'+critique,i+3);
 }).join('');
 return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informe ejecutivo · '+esc(source.storeName)+'</title><style>'+css+'</style></head><body><main>'+cover+summary+pages+'</main></body></html>';
}
