export const catalogVersion='2026-11-29.1';
export const plans=[
 {id:'express',name:'Auditoría On-Demand',scope:80,months:0,auditsPerMonth:0,priceMinor:8000000,initialMinor:8000000,description:'80 controles en cuatro áreas. Excluye Operaciones y pruebas de compra.',delivery:'48 horas hábiles desde la autorización de inicio.'},
 {id:'quarterly',name:'Monitoreo Trimestral',scope:80,months:3,auditsPerMonth:2,e2eDiscountPercent:30,priceMinor:13600000,initialMinor:13600000,description:'Dos auditorías por mes durante tres meses. Seis auditorías en total. Cobro mensual anticipado.',delivery:'Evaluaciones al inicio y al fin de cada mes.'},
 {id:'halfyear',name:'Monitoreo Semestral',scope:80,months:6,auditsPerMonth:2,e2eDiscountPercent:30,priceMinor:12000000,initialMinor:12000000,description:'Dos auditorías por mes durante seis meses. Doce auditorías en total. Cobro mensual anticipado.',delivery:'Evaluaciones al inicio y al fin de cada mes.'},
 {id:'annual',name:'Monitoreo Anual',scope:80,months:12,auditsPerMonth:2,e2eDiscountPercent:30,priceMinor:10400000,initialMinor:10400000,description:'Dos auditorías por mes durante doce meses. Veinticuatro auditorías en total. Cobro mensual anticipado.',delivery:'Evaluaciones al inicio y al fin de cada mes.'},
 {id:'delivery',name:'E2E Delivery',scope:100,months:0,auditsPerMonth:0,priceMinor:18000000,initialMinor:8000000,description:'Compra real con recepción exitosa. Se inicia con $80.000; honorario restante y costos netos de reintegros se cancelan antes de entregar resultados.',delivery:'Mínimo de 72 horas hábiles, sujeto al recorrido logístico.'},
 {id:'contingency',name:'E2E Contingencia',scope:100,months:0,auditsPerMonth:0,priceMinor:24000000,initialMinor:8000000,description:'Escenario de ausencia o rechazo de entrega y reprogramación. Anticipo de $80.000; saldo y costos antes de recibir resultados.',delivery:'Mínimo de 72 horas hábiles, sujeto al recorrido logístico.'},
 {id:'stress',name:'E2E Estrés Total',scope:100,months:0,auditsPerMonth:0,priceMinor:32000000,initialMinor:8000000,description:'Devolución, logística inversa, reintegro y escenario sin respuesta del cliente. Anticipo de $80.000; saldo y costos antes de recibir resultados.',delivery:'Mínimo de 72 horas hábiles, sujeto a logística y acreditación del reintegro.'}
];

// Only On-Demand and monitoring are offered through public contracting.
export const publicPlans=plans.filter(plan=>plan.scope===80);
