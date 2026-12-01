import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
export const header=`<header class="site-header cx-site-header">
  <a class="brand" href="/" aria-label="CX-Review, inicio"><img src="/assets/logo-cx-review.png" alt="CX-Review" width="270" height="90"></a>
  <nav class="main-nav" aria-label="Navegación principal">
    <a href="/planes/">Nuestros planes</a><a href="/ranking/">Ranking de tiendas</a><a href="/clientes/">Zona de clientes</a>
    <details class="cx-about-menu"><summary>Empresa <span aria-hidden="true">⌄</span></summary><div class="cx-about-links"><a href="/nosotros/">Quiénes somos</a><a href="/contacto/">Contacto</a><a href="/nosotros/#oportunidades">Enviar CV</a></div></details>
  </nav>
  <a class="header-link" href="/contacto/">Contacto</a>
</header>`;
export function pages(dir=root){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||['node_modules','scripts','tests'].includes(e.name)?[]:e.isDirectory()?pages(path.join(dir,e.name)):e.name.endsWith('.html')?[path.join(dir,e.name)]:[]);}
if(process.argv[1]===fileURLToPath(import.meta.url))for(const file of pages()){
 let html=fs.readFileSync(file,'utf8');
 if(!/<header\b/.test(html))continue;
 if(file===path.join(root,'clientes','index.html')&&html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0].includes('id="exit"'))html=html.replace('<main class="client-shell">','<main class="client-shell"><div class="client-session-actions"><button id="exit" hidden>Cerrar acceso</button></div>');
 html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/,header);
 html=html.replace(/<link[^>]+href="\/assets\/site-header(?:-v[234])?\.css[^"\s]*"[^>]*>/g,'').replace(/<script[^>]+src="\/assets\/(?:js\/navigation|site-header)\.js[^"\s]*"[^>]*>\s*<\/script>/g,'');
 html=html.replace('</head>','<link rel="stylesheet" href="/assets/site-header-v4.css?v=20261201-2"><script src="/assets/site-header.js?v=20261201-2" defer></script></head>');
 fs.writeFileSync(file,html);
}
