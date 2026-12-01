---
title: Retargeting desde el publisher (traer de vuelta al lector que no compró)
last-updated: 2026-12-01
owner: angelo
status: draft
---

# Retargeting desde el publisher

Propuesta técnica del 1/12/2026. Sale del [análisis de conversión](analisis-conversion-articulos-commerce.md):
con afiliación, el lector entra en la tienda y la marca le vuelve a impactar (píxel, anuncios, correos); con Vio
nunca pisa la tienda y nadie le trae de vuelta. La idea es que **Aller** le traiga de vuelta al artículo, con el
producto abierto, y que la compra siga pasando en Vio.

## Lo que ya existe (comprobado en `vio-web-sdk` `main`, `55bf5a4`)

| Pieza | Dónde | Qué hace |
|---|---|---|
| Eventos GA4 al `dataLayer` | `start({ dataLayer: true })`, `pushGa4` en `src/core/analytics/analytics-manager.ts` | Empuja `view_item_list`, `select_item`, `view_item`, `add_to_cart`, `view_cart`, `begin_checkout`, `add_payment_info`, `purchase` con `item_id` = id de producto de Vio, precio, marca, `transaction_id`. Apagado por defecto. |
| Evento DOM | `window` → `vio:analytics` | Cada evento, para quien quiera escucharlo. |
| Consentimiento | `setConsent(granted)`, `requireConsent` | La SDK se adapta a lo que diga el CMP del sitio. |
| Código de descuento por URL | `?vio_discount=CODIGO` (`src/core/cart/discount-code.ts`) | Aplica el código a los carritos de esa visita. |
| UTM | `utmOf` en `src/core/analytics/client-context.ts` | Se guardan con los eventos: la compra llega al colector con su fuente. |
| Carrito guardado | `localStorage` del sitio (`cart-manager.ts`) | Si vuelve desde el mismo navegador, el carrito sigue ahí. |

## Lo que falta

1. **Abrir un producto o el carrito desde la URL** (SDK, pequeño): `?vio_product=<id>` abre la ficha al cargar y
   `?vio_open=cart` abre el carrito. Hoy no existe.
2. **Catálogo de productos por campaña** (Commerce, `vio-campaigns-microservice`, pequeño-medio): un feed en el formato
   de Meta/Google (`id`, `title`, `description`, `availability`, `price`, `sale_price`, `image_link`, `brand`, `link`)
   donde `id` = el mismo id que va en los eventos y `link` = URL del artículo + `?vio_product=<id>`. Disponibilidad
   real (no llevar a un producto agotado).
3. **Configuración en el sitio** (Replit): arrancar la SDK con `dataLayer: true`, pasarle el consentimiento de Didomi
   con `setConsent`, y no filtrar los eventos de producto antes de que lleguen al `dataLayer`.
4. **Etiquetas y campañas** (Aller): en su GTM del sitio, mapear los eventos a Meta Pixel (`ViewContent`,
   `AddToCart`, `InitiateCheckout`, `Purchase` con `content_ids`) y a Google Ads/GA4; solo con consentimiento de
   marketing (Didomi + Consent Mode). Audiencias y anuncios en sus cuentas.

## Cómo funciona

1. El lector (con consentimiento) abre un producto o lo añade al carrito → la SDK empuja el evento al `dataLayer` →
   el GTM de Aller lo manda a Meta y Google.
2. Aller crea audiencias: «añadió al carrito en los últimos 7 días y no compró», «abrió 2+ productos». Los compradores
   (`Purchase`) quedan fuera.
3. Anuncios de catálogo (Meta Advantage+ catalog ads / Google remarketing dinámico) con el producto exacto que vio, en
   Instagram, Facebook o en la red de Aller.
4. El anuncio lleva a `articulo?vio_product=<id>&vio_discount=<código>&utm_source=meta&utm_medium=paid_social&utm_campaign=retarg-<campaña>`.
5. La página abre la ficha directamente (y el carrito guardado si es el mismo navegador) → paga con Vipps.
6. La compra llega al colector con sus UTM (venta de retargeting, medible aparte) y vuelve a Meta/Google como
   `Purchase` para que optimicen.

**Fase 2 (opcional):** enviar la compra también desde el servidor (Meta Conversions API desde el `order_paid` de
shopcart, con el mismo `event_id` que el píxel para no duplicarla), porque los bloqueadores y Safari pierden parte de
los eventos del navegador.

## Por qué canales puede volver el lector

De más barato a más caro:

| Canal | Cómo | Qué hace falta | Límite |
|---|---|---|---|
| El propio sitio | En la siguiente visita a cualquier página de moteoglivsstil.no, un aviso «Du har 1 vare i handlekurven – fullfør med Vipps» | Un componente pequeño en la SDK (hoy no hay aviso de carrito fuera del artículo) y que Replit lo ponga en todas las páginas | Mismo navegador y mismo dominio (el carrito vive en el `localStorage` del sitio) |
| Segundo empujón editorial | Volver a poner el artículo en la portada de Dagbladet otra noche | Nada técnico; decisión de Aller | No apunta a nadie en concreto. Boots tuvo uno el 28–29/11: 1 470 visitas, 1 pedido |
| Inventario propio de Aller | Banners o nativos en Dagbladet, Seher, KK, Side2… solo para quien abrió o dejó el carrito | Que su ad server segmente por audiencias propias y un id que cruce sus dominios (login o su cookie propia); nosotros solo damos los eventos | Depende de su tecnología (preguntar). Coste: inventario que no venden |
| Boletines o push de Aller | Recordatorio a lectores con sesión iniciada y consentimiento de marketing | Que el lector esté identificado en Aller | Poca gente; menos preciso |
| Meta / Google de pago | Anuncios de catálogo con el producto exacto | Lo de arriba: `dataLayer`, catálogo, cuentas y presupuesto | Cuesta dinero; solo con consentimiento de marketing |

Recomendación: empezar por el propio sitio y el segundo empujón (sin cuentas nuevas ni datos que salgan de Aller),
preguntar a Aller por su inventario y probar Meta con presupuesto de una marca.

**Preguntas para Aller:** ¿su ad server segmenta por audiencias propias? ¿qué id cruza sus sitios? ¿qué parte de los
lectores de Mote & Livsstil acepta marketing en Didomi? ¿tienen píxel de Meta y cuenta de anuncios para el sitio? ¿qué
tráfico de vuelta tiene Mote & Livsstil (lectores que repiten en 7 días)?

## Por qué desde Aller y no desde la marca

- Los datos del lector se quedan con quien tiene la relación y el consentimiento (Aller). Pasar los eventos al píxel de
  cada marca exige que el lector consienta a esa marca y un acuerdo con Aller.
- El anuncio trae de vuelta al artículo: la compra es de Vio y del publisher, no de la tienda.
- Una sola integración sirve para todas las marcas; el catálogo cambia por campaña.

## Decisiones abiertas

- **Quién paga los anuncios:** Aller con su comisión, la marca con presupuesto de campaña, o Vio. Define también de quién
  son las cuentas.
- **Si Aller tiene audiencias propias** (su red, sus otros sitios): el mismo `dataLayer` sirve para alimentarlas, sin
  pasar por Meta.
- **El incentivo del anuncio:** un código solo para quien vuelve (`vio_discount`), creado por la marca o por Vio.
- **Alcance real:** solo entra quien acepta cookies de marketing en Didomi. Hay que medir qué parte de los lectores lo
  hace antes de estimar el tamaño de las audiencias.

## Orden de trabajo

1. Vio: `?vio_product` / `?vio_open=cart` en la SDK y el feed por campaña.
2. Replit: `dataLayer: true` + consentimiento.
3. Aller: etiquetas, audiencias y una campaña de prueba con la próxima marca que tenga tráfico.
4. Medir: ventas con `utm_medium=paid_social` frente al coste de los anuncios.
