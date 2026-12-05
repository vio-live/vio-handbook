---
title: Por qué el arranque de QA tarda ~25 minutos, y qué lo acortaría
last-updated: 2026-12-05
owner: miguel
status: live
---

# El arranque de QA tarda ~25 min: medido, y las opciones

Pregunta de Angelo (05/12): «¿hay alguna forma para que el encendido sea más rápido?». Esto es la
medición del arranque de ese día, no una estimación.

## De dónde se va el tiempo

Del arranque completo, **el cluster y la base son la parte rápida**: `az aks start` más
`az mysql flexible-server start` dejan `Running`/`Ready` en unos 10-12 min. Los otros ~15 min son
**descargar las imágenes de aplicación del ACR**, y eso es lo único que vale la pena atacar.

Tiempos reales de pull de ese arranque (eventos `Pulled` de Kubernetes):

- `products`, `extensions` 643 s · `templates`, `api` 635 s · `shopcart` 607 s ·
  `payment-processors` 594 s · `base-api` 574 s
- `orders` 415 s · `collections` 412 s · `users` 410 s · `tracking` 401 s · `campaigns` 383 s ·
  `graph-ql` 356 s (×2) · `middleware` 328 s
- **7.456 s de trabajo de descarga en total** repartido en 20 pulls, en paralelo sobre 2 nodos
- Las réplicas que caen en un nodo que ya tiene la imagen tardan **0,2-0,7 s**: cuando hay caché, es
  instantáneo

Volumen: **~11,7 GB de imágenes propias por arranque en frío** (6,78 GB en un nodo y 4,91 GB en el
otro, leído de `.status.images` de cada nodo). Son ~14 microservicios Node.

## La causa de fondo: los nodos son nuevos en cada arranque

Lo que parecía un problema de caché no lo es. **`az aks start` no devuelve los mismos nodos: crea
instancias nuevas del VMSS.**

- jueves 03/12: el pod `api` cayó en `aks-b2mspool-28636235-vmss00004c`
- sábado 05/12: los nodos son `…vmss00004e` y `…vmss00004f`, creados a las 08:36, o sea en el arranque

Instancia nueva = disco de SO nuevo = **almacén de containerd vacío**. Por eso no sirve de nada que
el `osDiskType` sea `Managed` ni tocar `imagePullPolicy`: no hay nada que cachear de un arranque al
siguiente. Y con 2 nodos, cada imagen se descarga **dos veces** si hay pods de ese servicio en los
dos.

Contexto que empeora el pull:

- Nodos **`Standard_B2ms`**, que son **burstable**: 2 vCPU con crédito de CPU y caudal de red y disco
  limitados. Descomprimir capas es trabajo de CPU, y en un arranque en frío el crédito está bajo.
- ACR **`vioqasc` en SKU Standard** (misma región que el cluster, eso está bien). El Standard tiene
  bastante menos caudal que el Premium, y aquí se le piden 15 imágenes a la vez.

## Opciones, de más a menos rentable

**1. ACR a Premium y activar Artifact Streaming.** Es el arreglo que ataca el problema de frente: con
streaming containerd monta la imagen de forma perezosa y **el pod arranca en segundos sin esperar la
descarga completa**. No cambia nada del cluster ni de los despliegues. Coste del salto de SKU: del
orden de 30 USD/mes más (list), que sobre los ~9.900 NOK/mes que gasta la suscripción es marginal.
Requiere generar los artefactos de streaming (se puede dejar automático para cada push nuevo) y
aplica a imágenes Linux amd64, que es lo que hay.

**2. Un nodo grande en vez de dos pequeños.** Pasar de 2× `Standard_B2ms` a 1× `Standard_D4s_v5`
(4 vCPU / 16 GB, no burstable) **parte por la mitad los bytes a descargar** —cada imagen una vez, no
dos— y descomprime más rápido al no estar limitado por crédito de CPU. El coste sale aproximadamente
igual (dos B2ms ≈ un D4s_v5 por hora; conviene confirmar el número exacto antes de hacerlo). El
precio es perder la redundancia de dos nodos, que en QA no es crítica.

**3. Adelgazar las imágenes.** 11,7 GB para 14 servicios Node son ~500-800 MB cada uno, que es mucho
para lo que hacen. Build multi-etapa, dependencias de producción solamente y base distroless lo
bajarían bastante. Es la mejora de fondo y la que más dura, pero es trabajo de los repos, no de
infraestructura.

**Lo que no sirve:** precargar con un DaemonSet (la precarga *es* el arranque en frío), tocar
`imagePullPolicy` o el tipo de disco de SO (los nodos son nuevos igual), y cambiar los tags `:latest`
por digests (el problema no es revalidar el manifest, es que no hay caché).

## Cómo volver a medirlo

```bash
# tiempos de pull del último arranque
kubectl get events -A --field-selector reason=Pulled -o json \
  | python3 -c "import json,sys,re; [print(e['message']) for e in json.load(sys.stdin)['items'] if 'vioqasc' in e.get('message','')]"
# cuánto hay cacheado en cada nodo, y si el nodo es nuevo
kubectl get nodes -o custom-columns='NAME:.metadata.name,CREATED:.metadata.creationTimestamp'
```

Si los nombres de nodo terminan en un sufijo distinto al del arranque anterior, el VMSS creó
instancias nuevas y la caché está vacía por diseño.

## Relacionado

- [Scheduler de staging](./qa-aks-scheduler.md) — la ventana de encendido y lo que corre dentro.
- Hay que contar con estos ~25 min al programar cualquier tarea dentro de la ventana:
  [lección](../lessons/mover-la-ventana-de-encendido-rompe-lo-que-corre-dentro.md).
