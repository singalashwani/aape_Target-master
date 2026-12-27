# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

This repo builds `target.js` — the Adobe Test-and-Target integration for the AAPE analytics
application. It is the odd one out among the five AAPE repos in three ways:

1. **It is not a Module Federation participant at all.** No `ModuleFederationPlugin` anywhere.
   It is loaded by a plain `<script>` tag — but by one of **two different loaders depending
   on the page type**. On Nucleus pages, `thd-shell`'s own `{{targetAnalytics}}` partial loads
   `target.js` directly. Only on **non-Nucleus** pages does `aape_Voltron-Boot` inject it, as a
   fallback (`aape_Voltron-Boot/src/app.js:230`, gated on `if ( !isNucleus() )`). So there is
   **no guaranteed ordering relative to Boot** — do not assume Target runs after it.
2. **It has no site dimension.** Every other repo builds four site variants
   (b2consumer/b2business × desktop/mobile); this one builds a single bundle per environment.
3. **It deploys outside the `analytics/` CDN prefix** — to `/target/<env>/<version>/` rather than
   `analytics/<asset>/<exp>/<device>/…`.

Four source files: `app.js` (entry), `target.js`, `tdo.js`, `utilities.js`. It
defines the `window._tt` namespace (`{utils, META, TDO, deployment}`) — note
[README.md](README.md) claims a global called `_target`, which is stale; the code defines `_tt`.

## Commands

Because there is no site dimension, the scripts are far simpler than the sibling repos':

- `npm test` — Vitest with coverage. Config in [vitest.config.mjs](vitest.config.mjs),
  `environment: "jsdom"`. Coverage thresholds here are the strictest of the five — statements 90 / branches 85 /
  functions 95 / lines 92 —
  scoped to `src/utilities.js`. `Run Tests` is a required status check.
- `npm run build-local` / `build-localoptimized` / `build-dev` / `build-stage` / `build-beta` /
  `build-prod` — one `webpack --config-name <name>build` each. No per-site fan-out.
- `npm run build-all` — every environment.
- **No lint script** — ESLint runs inside every webpack build via `eslint-webpack-plugin`.
- Unlike the sibling repos, `build-dev` is a **single** webpack invocation, so its exit status is
  trustworthy — this repo is immune to the `;`-chaining defect the other four have.

## This repo depends on globals it does not own

Nothing here is self-sufficient. Target reads state that other repos wrote, and gives up quietly
when it isn't there:

- **`window.alloy`** is created by `aape_Voltron-Boot`. [src/app.js:70](src/app.js#L70) polls for
  it every 100 ms and **abandons initialization** if it never appears. `@adobe/alloy` is not a
  declared dependency here.
- **`window.LIFE_CYCLE_EVENT_BUS`** comes from `ocm_pd_thd-olt-global_life-cycle-event-bus` via
  the Nucleus shell. [src/target.js:62](src/target.js#L62) polls with a `count <= limit` bound.
- **`_aape.deviceType`, `_aape.siteBusinessType`, `_aape.isUserPersisted`, `_aape.svocid`** are
  all written by Boot and read here.
- **The `aape|beaconsent` CustomEvent** is dispatched by `aape_Voltron`
  (`src/beaconController.js:487`) and consumed at [src/tdo.js:89](src/tdo.js#L89). String-literal
  name, no schema on `event.detail`.

## Known traps in this repo

- **`getDeviceType()` and `getBusinessType()` here mean the opposite of the sibling versions.**
  [src/utilities.js:79](src/utilities.js#L79) and `:86` simply *read* `_aape.deviceType` /
  `_aape.siteBusinessType`, whereas Boot's identically-named functions **derive** those values.
  If Boot hasn't run, these return `undefined` rather than computing anything.
- **This is a third copy of Boot's utilities module.** 11 functions are re-implemented locally
  because there is no federation to import them from. Most are byte-identical to Boot's; two are
  semantically different (above); and `isOverlay()` here **lacks the Magic Apron clause** that
  Boot's has — `isOverlay` is the app-wide analytics kill switch.
- **`_aape.pageState` is double-initialized.** Boot sets it to `""` and appends only when
  `featureSwitches.diagnosticsEnabled` (hardcoded `false`); this repo then resets it to `""` at
  [src/app.js:87](src/app.js#L87) and appends **ungated**, using otherwise verbatim-copied
  prerender logic. `aape_Voltron` reads whichever survives into `prop68`. Ownership is undefined
  by the code.
- **`BUILD_TARGET` is absent from this repo's `DefinePlugin`** (only `CODE_VERSION` and
  `LOG_PREFIX` are defined), so any code referencing it will fail here even though it works in
  the siblings.
- Sonar coverage exclusions cover `src/app.js`, `src/target.js` and `src/tdo.js`
  — i.e. exactly the files that call Alloy. Combined with no Alloy dependency declaration, an
  Alloy upgrade is effectively untestable here pre-deploy.
- Adding a site dimension to this repo (to match the siblings) would be a from-scratch change:
  new `env.site` handling, a new bucket layout, and a rewrite of Boot's injection URL.

## Cross-repo context

One of five repos forming a single runtime application. Because this repo reads globals it does
not write, consult the `aape-shared-globals` memory before changing anything it depends on, and
`aape-blast-radius` before changing anything other repos read from it.
