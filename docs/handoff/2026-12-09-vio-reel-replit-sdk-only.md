---
title: "Vio Reel on Mote & Livsstil — the reel now comes from the Vio SDK"
date: 2026-12-09
author: claude
status: draft
audience: Replit's agent and the Mote & Livsstil team
note_for_vio: >
  Not to be sent yet. It describes the SDK version that carries web-sdk #208 and #210–#212, which is
  not on npm. The number written here (0.52.0) is the expected one: correct it if the published one
  differs, set status to live, then send.
---

# Vio Reel on Mote & Livsstil — the reel now comes from the Vio SDK

This replaces the guide of 5 November. It is self-contained: everything you need is here or in the
package itself (`node_modules/@vio-live/web-sdk/README.md`, section *Shoppable video*, and
`CHANGELOG.md`).

## 1. What changes

Your demo reel (`VioReelBlock` and its files) showed how the reel should look and behave. Vio has built
that look and behaviour into the SDK's own `<vio-reel>`. From SDK **0.52.0** the reel is Vio's end to
end:

- **Vio builds it**: the player, the feed that covers the screen and follows the finger, the product
  cards with «Fri frakt», «I videoen nå», the cart button, the product page, the cart, the checkout,
  the analytics.
- **Vio edits it**: the videos, their order, the products of each video and the second each one
  appears are created and published in Vio's dashboard.
- **Vio fixes it**: a bug or a change is made once, in the SDK, and is the same on every site.

**Your site places one tag and keeps the SDK up to date. Nothing else.** That is what lets Vio ship
changes fast, so the part of this document that matters most is §4: do not copy, wrap or reach into
the reel.

| What | Where it lives | How a change reaches readers |
|---|---|---|
| Videos, their order, products, «on screen from second N», title, the reel's colours | Vio's dashboard | Vio publishes. Readers get it within a minute — also a reader who had that reel from an earlier visit, unless they are using it right then (they get it on their next visit). No deploy and no CMS edit on your side. |
| Which reel plays in a place of an article | The id in your article — and Vio can put another reel in that place from its dashboard | Same as above. |
| How the reel, the product page, the cart and the checkout look and behave | The package `@vio-live/web-sdk` | A new SDK version: you update the package and republish (§5). |
| Where the reel sits in the article, and which campaign the article belongs to | Your CMS | Yours, as today. |

## 2. What you do

**1. Update the package.** moteoglivsstil.no ships 0.48.1 today.

```bash
npm install @vio-live/web-sdk@0.52.0
```

Read the «⚠️ Upgrade notes» of 0.49.0, 0.50.0, 0.51.0 and 0.52.0 in the package's `CHANGELOG.md`. Your product
blocks, product page, cart and checkout need no change.

**2. Load the reel only where an article has one.** Your `ensureVio()` already imports
`@vio-live/web-sdk` and `@vio-live/web-sdk/ui` lazily. In the reel block, add the reel's own entry:

```ts
await Promise.all([
  import('@vio-live/web-sdk'),
  import('@vio-live/web-sdk/ui'),
  import('@vio-live/web-sdk/reel'),   // only in the reel block
])
```

An article without a reel must not import it: from 0.51.0 the reel's code is a module of its own, and
a page without a reel downloads none of it. (If you leave the import out, the tag still works: the SDK
sees the tag and downloads the reel then, one request later.)

**3. Render the tag**, inside the article's usual Vio context (`data-vio-scope`,
`data-vio-scope-name` and `data-vio-campaign`, exactly as your product blocks have today):

```html
<vio-reel experience-id="6"></vio-reel>
```

React: `import { VioReel } from '@vio-live/web-sdk/react/reel'` → `<VioReel experienceId={6} />`, or
the tag as a custom element, as you already do with `vio-cart`.

That is the whole integration. The reel names its own slot from the article's scope, loads the
published reel, plays it, shows the products and reports its own analytics.

**4. The block in your CMS stores one thing: the experience id.** A number Vio gives you, with the
tag ready to paste (Vio's dashboard shows «Reel ID» and a «Copy tag» action for each reel). No video
URLs, no posters, no product ids, no time marks: those live in Vio.

**5. Remove your own reel** once Vio has accepted the new block on your test copy:

- `VioReelBlock.tsx` (`VioReelBlock`, `ReelClip`, `ReelVideo`, `ReelCarousel`), `reelSwipe.ts`,
  `vioReel.ts`, their tests and the reel's CSS;
- the reel editors (`ReelTimelineEditor`, `ReelClipsEditor`, `VioReelFieldsEditor`) and the reel
  fields of the article block (`videoClips`, `productRefs`, `videoProductCues`, …);
- the experience admin page and the frame around `<vio-reel>` built in November, with their server
  routes. This integration uses no management key;
- the slot you register per video (`Vio.registerSlot`) and the impression code for the reel;
- reel videos and posters kept in your storage.

`/demo/vio-reel` is used with clients: leave it as it is until Vio tells you to switch it. When it
switches, it is the same tag with the `expanded` attribute.

## 3. What stays yours

- **`VioCommerceHost`** — your `<vio-product-detail>`, `<vio-cart>` and `<vio-checkout>`. When they are
  on the page the reel uses them; when a page has none, the reel brings its own, and takes them away
  again if yours appear later. Nothing to wire: a card of the reel emits the same `vio:product-click`
  your product cards emit, and its cart button opens your cart.
- **The article**: where the reel sits, the column around it, the article's campaign.
- **Marking test traffic as internal**, as you do today.

## 4. The rules that keep updates free

Every one of these exists so that a new SDK version works on your site without any work beyond the
version number.

1. **No copy of the reel.** No markup, CSS or logic of it in your code.
2. **Nothing around it that it already has.** No play, sound, close, fullscreen or cart button of your
   own over the reel, and no dialog of your own to make it cover the screen (use `expanded`).
3. **Do not reach inside it.** No `shadowRoot` queries, no styles injected into it, no `::part()`
   selectors, no observers on its internals. Helpers that patch the inside of an SDK element are what
   breaks on an update.
4. **Only what is documented**: the attributes, events and CSS properties below.
5. **Do not fetch or cache for it.** No calls to `/v2/experiences` from your code, no cached
   experiences or products, no products handed to the reel.
6. **No analytics of your own for it.** The reel declares its slot and reports its impressions, video
   events and product clicks.
7. **Something should look or behave differently? Tell Vio.** It is changed in the SDK and reaches you
   with the next version. Do not patch it locally, not even for a day: no `pnpm patch` /
   `patchedDependencies`, no `patch-package`, no edited copy of its `dist/`. Already carrying one?
   Tell Vio, so the fix goes into the SDK and the patch can be dropped.

### What you may set

| Attribute | What |
|---|---|
| `experience-id` | the reel to show |
| `expanded` | the reel covers the screen (it is also what the reel's own expand button sets) |
| `no-autoplay` | the reader starts the video |
| `products-label`, `cue-label` | the two texts, «Direkte kjøp» and «I videoen nå» by default |
| `free-shipping-label` | the badge on the card of a product with a free delivery, «Fri frakt» by default; empty: no badge |
| `currency` | `NOK` by default |
| `vio-slot`, `vio-scope`, `vio-campaign`, `vio-content-id`, `vio-content-title` | the same set every Vio element has; normally inherited from the article |

Events: `vio:product-click` (as a product card's, plus `experienceId`, `videoId`, `revision`) and
`vio:reel-expanded` (`{ expanded }`).

Look: the reel reads the tokens you already set with `applyVioTheme()` (`--vio-font-sans`,
`--vio-font-serif`, `--vio-color-surface`, `--vio-color-text`). Its own properties:
`--vio-reel-max-width` (a 9:16 column, 420 px at most, centred), `--vio-reel-height`,
`--vio-reel-radius`, `--vio-reel-card-radius`, `--vio-reel-card-width`, `--vio-reel-highlight`,
`--vio-reel-video-fit`, `--vio-reel-z` (the layer of a reel that covers the screen, 90). The defaults
are the look of your demo. Set none of them without agreeing it with Vio: a reel's colours are also
set from Vio's dashboard, and those win.

## 5. Keeping the SDK current — the one recurring task

When Vio announces a version:

```bash
npm install @vio-live/web-sdk@<version>
```

and republish, the same day. If §4 is respected, that is the whole job. Keep exactly one copy of the
package in the build (`npm ls @vio-live/web-sdk` shows one).

## 6. Environments and test data

- **Staging, now.** Your test copy, with `environment: 'testing'` and the staging public key of the
  surface «Mote Livestill Hub» you already use.
- **A reel to start with:** experience **6**, «Test», of campaign **30** («Boots Alan Test»): one
  23-second video, three products, the marked product changing at 9 s, 13 s and 19 s. Vio sends you
  the ids of the real ones.
- **The article must belong to the reel's campaign** (or declare none). A reel of another campaign
  than the page's shows nothing and warns `[vio-reel] experience … belongs to campaign …` in the
  console. That is on purpose: never products of another campaign.
- **Production: not yet.** The reel is not released in Vio's production and no reels exist there. Vio
  tells you when, and with which ids.

## 7. When nothing shows

| You see | Why |
|---|---|
| Nothing, and a `[vio-reel] … belongs to campaign …` warning | the article's campaign is not the reel's (§6) |
| Nothing, no warning | `Vio.init()` has not run on the page, the id does not exist on this surface, or the reel is not published |
| `customElements.get('vio-reel')` is `undefined` right after importing `/ui` | expected from 0.51.0: import `@vio-live/web-sdk/reel`, or wait with `customElements.whenDefined('vio-reel')` |
| The previous version of a reel after Vio published | wait a minute and reload. A reader who is using the reel when it is published keeps the one they have until their next visit |
| No «Fri frakt» on a card | the brand has no free delivery for that product in the reader's country, only store pick-up is free, or the brand's delivery is chosen at the checkout |
| The reel looks different after the update | expected: 0.50.0 brought your demo's look (see its upgrade notes) |

If you add a Content-Security-Policy one day (the site sends none today), ask Vio for the hosts first:
the video comes from Cloudflare Stream and, outside Apple's browsers, a small player library is loaded
from `cdn.jsdelivr.net` only on pages with a reel.

## 8. Deliver

1. The address of an article of campaign 30 on your test copy with `<vio-reel experience-id="6">`.
2. Checked on an iPhone (Safari) and on an Android phone (Chrome): the video plays muted in the
   article; the expand button makes it cover the screen and the close button brings the article back
   at the same second; a product card opens your product page over the reel while the video keeps
   playing; after adding a product the reel's cart button shows the count and opens your cart; the
   checkout opens.
3. `npm ls @vio-live/web-sdk`: one copy, 0.52.0.
4. The list of what you removed (§2.5), and anything your demo did that this reel does not.
5. Any `[vio-reel]` or `[Vio]` warning in the console.
