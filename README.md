# Test-n-Target
Adobe Test-and-Target and Alloy.js integration for the AAPE analytics application.
Builds a single `target.js` bundle per environment — this repo is **not** a Module Federation
participant and has no site dimension, unlike its sibling AAPE repos.

When this code is deployed it defines a global `_tt` interface on the window:
`{ utils, META, TDO, deployment, mboxEnabled }` (see `src/app.js`).

Other AAPE repos read this surface, so treat it as a public contract: `aape_Voltron`
calls `window._tt?.TDO?.getEventData()` (`src/daMap.js:2550`) and `getPropositions()`
(`src/xdm.js:79`), and `_tt.mboxEnabled` is also consumed by the third-parties deployment.
`_tt.utils.sendTargetData` is exposed for callers as well.

## How this gets loaded

`target.js` is loaded by **one of two different loaders, depending on page type**:

- **Nucleus pages** — `thd-shell`'s own `{{targetAnalytics}}` partial loads it directly.
- **Non-Nucleus pages** — `aape_Voltron-Boot` injects a `<script>` tag as a fallback
  (`aape_Voltron-Boot/src/app.js:230`, gated on `if ( !isNucleus() )`).

So there is **no guaranteed execution order relative to Boot**. Do not assume this code
runs after it.

## This repo does not run standalone

It reads globals it does not own, and gives up quietly when they are absent — which is the
usual explanation for "nothing happened":

- **`window.alloy`** is created by `aape_Voltron-Boot`. `src/app.js:70` polls for it every
  100 ms and **abandons initialization** if it never appears. `@adobe/alloy` is not a
  declared dependency here.
- **`window.LIFE_CYCLE_EVENT_BUS`** comes from `ocm_pd_thd-olt-global_life-cycle-event-bus`
  via the Nucleus shell. `src/target.js:62` polls with a bounded retry.
- **`_aape.svocid`, `_aape.deviceType`, `_aape.siteBusinessType`, `_aape.isUserPersisted`**
  are all written by Boot and read here.
- **The `aape|beaconsent` CustomEvent** is dispatched by `aape_Voltron`
  (`src/beaconController.js:487`) and consumed at `src/tdo.js:89`.

## Prerequisites

**Node 24 is required** — `.nvmrc` pins `24` and `package.json` declares
`engines.node: ^24.11.0`. The `^24.11.0` minor floor matters: earlier Node 24 releases will
install but fail at build/test time. With `nvm` installed, `nvm use` in the repo root picks
up `.nvmrc`.

Then `npm ci` (not `npm install`) to match the lockfile, as CI does.

## Build & Test

- `npm test` — Vitest with coverage (`vitest.config.mjs`, `environment: "jsdom"`). Coverage
  is scoped to `src/utilities.js` with thresholds statements 90 / branches 85 /
  functions 95 / lines 92. `Run Tests` is a required status check, so a failing suite blocks
  the merge.
- `npm run build-local` / `build-localoptimized` / `build-dev` / `build-stage` /
  `build-beta` / `build-prod` — one `webpack --config-name <name>build` each.
- `npm run build-all` — every environment.
- Unlike the sibling AAPE repos there is **no per-site fan-out**: each build is a single
  webpack invocation, so its exit status is trustworthy. (The siblings chain four site
  builds with `;`, which reports only the last one's result.)
- **There is no lint script.** ESLint runs inside every webpack build via
  `eslint-webpack-plugin`, so a build failure is often a lint failure.

## Release & Deploy Pipeline

Code promotes through `develop → stage → beta → master` via normal PRs. Each environment branch
has its own tag-cutter workflow (`tag-dev.yaml` etc.) that tags the merge commit directly on push
— no release commit, nothing written back to `package.json`. Tagging triggers a separate deploy
workflow (`deploy-dev.yaml` etc.) that builds and uploads to that environment's bucket.

`master`'s actual production deploy stays a separate, manual step: cutting a GitHub Release from
the tag that `tag-master.yaml` produces triggers `deployment-prod.yaml`.

See `.github/workflows/` for the full detail — file comments explain the "why" behind each piece
(e.g. why there's no release commit).

Feature branches are named after the Jira ticket: `KLQZ-####-short-description`
(e.g. `KLQZ-1810-readme-tt-global`). Promotion PRs are opened from the environment branches
themselves (`develop` → `stage` → `beta` → `master`), so their heads are just the branch names.

Any PR into `develop`/`stage`/`beta`/`master` needs exactly one of the `major`/`minor`/`patch`
labels applied, or `Version Label Check` blocks the merge — this determines the version bump the
tag-cutter computes once the PR lands.

Every push to `master` automatically merges back into `develop` (`merge-master-to-develop.yaml`),
so `master`'s commits stay reachable from `develop`'s real git ancestry. It refuses to push
automatically if the merge carries real file changes (e.g. a direct-to-master hotfix), failing
loudly so that content goes through PR checks instead.

## Proxyman Scripting

These scripts can be copied verbatim into the Proxyman scripting tool for the various mapping scenarios.

### Mapping PROD to STAGE

URL: `https://assets.thdstatic.com/target/*`  
Type: `ANY`  
Wildcard: `Use Wildcard`  
Run Script on: `Request`

```
async function onRequest( context, url, request ) {

	console.log( "LOGGED REQUEST.PATH: " + request.path );

	let cachebuster = Date.now();

	request.path = request.path.replace(
		'prod',
		'stage'
	)

	request.queries['cacheBuster'] = cachebuster;

	return request;

}
```

### Mapping PROD to LOCAL

URL: `https://*.homedepot.com/*`  
Type: `GET`  
Wildcard: `Use Wildcard`  
Run Script on: `Response`

```
function onResponse( context, url, request, response ) {

	// Update Body
	let body = response.body;

	let newBody = body.replace(
		'src="https://assets.thdstatic.com/analytics/sync/b2c/desktop/prod/current/sync.js"',
		'async src="https://localhost.proxyman.io:8085/b2consumer-desktop/sync.js"'
	);

	newBody = newBody.replace(
		'src="https://assets.thdstatic.com/analytics/core/b2c/desktop/prod/current/core.js"',
		'src="https://localhost.proxyman.io:8080/b2consumer-desktop/core.js"'
	);

	newBody = newBody.replace(
		'https://assets.thdstatic.com/analytics/3p/b2c/desktop/prod/current/3p.js',
		'https://localhost.proxyman.io:8095/b2consumer-desktop/3p.js'
	);

	// This repo's own asset. Note target.js is NOT under /analytics/ and has no
	// site dimension. Replace <PORT> with whatever port your local server uses.
	newBody = newBody.replace(
		'https://assets.thdstatic.com/target/prod/current/target.js',
		'https://localhost.proxyman.io:<PORT>/target.js'
	);

	response.body = newBody;

	return response;

}
```

## Local Dev Helps

### local server

The best way to test these assets locally is to run a local dev sever via. `http-server`.  For the best directions no how to set up `http-server`, please see the documentation at https://github.com/http-party/http-server.  You will need to create `cert.pem` and `key.pem` files in order to enable https.

Once your local server is up and running, you'll want to use `map remote` in your proxy of choice to map to your local resources.  This may sound counterintuitive as there is a `map local` tool as well, but since you're running a server, `map remote` is actually the tool you will want to use.  For local development, you'll want to map to one of the builds located in the `builds_local` folder, but you could map to anything in the `builds` folder as well if you wanted to test dev and prod builds locally as well.


### Debugger

If you need to add `debugger` you'll have to tell eslint to ignore it, or your build will fail.

```         
/* eslint-disable no-debugger */
debugger;
/* eslint-enable */
```

### Stop Page Before Unload

``` javascript
/* eslint-disable no-useless-escape */
window.addEventListener( "beforeunload", function( e ) {
	var confirmationMessage = "\o/";

	console.log(" -- digitalData.event", digitalData.event )

	e.returnValue = confirmationMessage;
	return confirmationMessage;
} );
/* eslint-enable */
```

## CDN Paths

`.github/scripts/upload-assets.sh` writes to
`gs://$GCS_BUCKET/target/$ENVIRONMENT/$VERSION/`. **`VERSION` is forced to `current` only
for `dev` and `stage`** — `beta`, `prod` and `poc` upload under their actual version number.

| Env | Bucket | Path written |
|---|---|---|
| dev | `hd-www-static-hdcom-assets` | `target/dev/current/` |
| stage | `hd-www-static-hdcom-assets` | `target/stage/current/` |
| beta | `hd-www-static-hdcom-assets` | `target/beta/<version>/` |
| prod | `hd-www-static-hdcom-assets` | `target/prod/<version>/` |
| poc | **`hd-www-static-hdcom-assets-qa`** | `target/poc/<version>/` |

Note `poc` uses a **different bucket** from every other environment.

Public URLs for dev and stage follow directly:

```
https://assets.thdstatic.com/target/dev/current/target.js
https://assets.thdstatic.com/target/stage/current/target.js
```

For `beta` and `prod`, consumers reference `.../target/<env>/current/target.js`, but nothing
in this repo writes a `current` alias for those environments — whether a CDN-side rewrite
supplies it has not been confirmed here. Treat the `current` path for beta/prod as unverified
rather than documented. The public hostname for the `poc` bucket is likewise not referenced
anywhere in this repo.

Source maps are deployed alongside the bundles and are not listed above.
