# cx-review-landing
Sitio web institucional de CX-Review

## Editar los textos del sitio

Abrí https://cx-review.com.ar/editar/, elegí una página y adaptá sus campos de texto. Pedí el código de acceso, copialo desde el correo de administración y seleccioná **Publicar cambios**. El código vence a los 15 minutos. Podés editar varias secciones antes de publicar. Los cambios se ven al recargar la página pública.

El editor trabaja con los titulares e introducciones definidos en assets/site-content.json. El catálogo funcional, los datos del ranking, los precios y los formularios se administran por sus flujos habituales.

La función usa CONTACT_DB con la migración site-content-001.sql, CX_SITE_EDITOR_EMAIL como destinatario privado y el acceso de Resend ya configurado. Los sitios de vista previa sirven contenido pero no emiten códigos ni publican cambios.
