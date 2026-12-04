---
date: 2026-12-04
session: "Villoid: colección «Villoid Dec26» en la campaña de Aller"
participants: [angelo, claude]
status: live
---

# Villoid Dec26 en la campaña 5 de Aller

## Goal
Angelo: los productos de diciembre de la hoja de Villoid («Villoid – top products (60DAYS)», pestaña «Products for
Desember») en una colección «Villoid Dec26», compartida con Aller y en la campaña de Aller en lugar de la que hubiera.

## Done (prod, 4/12, ~12:10 UTC)
- **Productos:** 25 URL de villoid.no en 5 grupos (jakker 7, topper 5, kjoler 7, fottøy 4, accessories 2). Todos
  existen en la tienda con stock. En Vio los 25 ya estaban exportados por la app de Villoid, publicados y con
  `referral_fee` 10: cruzados por título exacto, uno a uno (el `shopify_id` de `product` está vacío en 1323).
- **Colección `B6_bAHpAF` «Villoid Dec26»** (marca 1323, 25 items) por `collections/collection/create`.
- **Compartida con Aller (1330):** `collectionShared/join` → `collection_shared` 613.
- **Campaña 5 «Villoid test»** (surface 1, canal 485): conectada la nueva (`channel_group` 1086) y desconectada la
  «Villoid Pilot collection» `e9zku4c0k` (`channel_group` 1083, shared 610). La Pilot sigue existiendo y compartida.
- Script 4: canal 485 → `B6_bAHpAF`, en el canal 25/25, copias de Aller 25/25, slot `article-193-block-2`, Vipps
  partner MSN 1188223.
- Foto pública de la web (`04481de5….web.json`, 12:11:37 UTC): campaña 5 con exactamente los 25 productos.

## Decisions
- Se sustituye, no se añade: la campaña queda solo con Dec26.

## Blockers / aprendido
- `POST api/channel/group` con `collection_shared_id` espera **el id de la colección** (`B6_bAHpAF`), no el id de
  `collection_shared`. Con el numérico responde 404 `COLLECTION_NOT_SHARED_WITH_SELLER`. El borrado
  (`DELETE channel/group/delete/<publisher>`) sí usa el id numérico de `collection_shared`.
- Al desconectar una colección, su fila en `channel_user_products` se queda (`processUpdateCollection` solo recorre
  las colecciones aún conectadas), y la foto del CDN la sigue sirviendo. Se borró a mano la 25500 (Hedvig, del piloto)
  en una transacción ensayada. El dashboard tendrá el mismo fallo al quitar una colección de un canal.

## Next session
- Orden del carrusel: sale en el orden de la colección, no en el de los grupos de la hoja (abrigos primero). Si Angelo
  lo quiere como la hoja, reordenar los items.
- La nota de la hoja «Need to buy two or more product for 699 kr each to activate code» es una promo de Villoid;
  en Vio no hay nada configurado para eso.
- Arreglo de fondo pendiente: que desconectar una colección limpie `channel_user_products` (api o products).
