---
title: El sitio de Replit parcheaba el SDK con pnpm patch, y nadie lo sabía
date: 2026-12-12
author: claude
---

# Síntoma

El 12/12 se le pidió al agente de Replit (sitio de Aller en prod) que subiera `@vio-live/web-sdk` a la 0.57.0. Se
paró y preguntó qué hacer con «el parche» del SDK. Nadie en Vio sabía que existía.

# Qué era

- Un `pnpm patch` sobre el `dist/` del SDK: `patches/@vio-live__web-sdk@<versión>.patch`, más su entrada en
  `patchedDependencies` de `pnpm-workspace.yaml` y un test propio que lo comprobaba.
- Lo puso el agente de Replit al integrar la 0.47.0 el 7/12 y lo fue rehaciendo en cada subida: 0.52.0, 0.53.0,
  0.54.0 y 0.57.0.
- Traía dos arreglos de envío que nunca llegaron al SDK:
  - el precio del envío elegido en el checkout sin el descuento del código;
  - `shippingPickedAtCheckout` con `some` en lugar de `every`.
- El sitio en prod llevaba un SDK distinto del de npm. Cada subida podía romper el parche o perderlo sin que nadie
  lo viera.

# Qué se hizo

1. **Mantener el comportamiento:** el parche se llevó tal cual a la 0.57.0 para que prod no cambiara en mitad de la
   subida.
2. **Decidir cada arreglo:**
   - el que corregía un fallo real del SDK pasó al SDK, para todos los sitios
     ([vio-web-sdk#236](https://github.com/vio-live/vio-web-sdk/pull/236));
   - el que cambiaba una regla a propósito lo decidió Angelo: el SDK se queda como estaba.
3. **Quitar el parche** al subir a la versión que trae el arreglo (0.58.0): archivo, `patchedDependencies` y su
   test. Después se comprobó que `node_modules/@vio-live/web-sdk` no está parcheado.

# Cómo evitarlo

- Al pedir una subida del SDK a un host, pedirle que **informe de cualquier parche, override o copia del SDK
  antes de tocar nada**.
  - En pnpm: `patchedDependencies` y la carpeta `patches/`.
  - En npm: `patch-package`.
  - En cualquiera: `overrides` o `resolutions`.
- La regla 7 del contrato con Replit ([handoff](../handoff/2026-12-09-vio-reel-replit-sdk-only.md)) ya decía «Do
  not patch it locally, not even for a day»; ahora nombra `pnpm patch`. Lo que un host necesita del SDK se pide a
  Vio y sale en una versión.
