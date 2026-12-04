# Contributing

## Local development

This repository is a DSH plugin bundle (`dsh.bundle.patch` + `dsh.client`). It is usually linked
into a DSH profile instead of being published to npm:

```powershell
plugin_manager install_bundle target='<absolute path to this repo>'
```

After editing:

- **Host code** (`index.js`, `host/*.js`): toggle the plugin once (`plugin_manager set_plugin`
  disable + enable) so the profile recomposes and the new module instance is loaded.
- **Client code** (`client.js`): reload the DSH page (Ctrl+R). Linked local bundles do not hot-reload
  their client module.

## Tests and checks

- `npm test` — unit/integration suite (Node `node:test`, Node 20/22 in CI).
- `npm run check:docs` — executable docs contract: version sync, Markdown structure, local links,
  design entry, README/install surface, release invariants, AGENTS/agent budget.
- `npm run check:package` — offline tarball install, six exports, locale metadata, import smoke.

## Conventions

- Before UI work, read [the design reference entry](docs/ui-design-contract.md); the pinned private
  baseline is the visual authority. Keep this repository's business boundaries here rather than
  copying the baseline.
- Host and Client are separate halves: the Client may only talk to the Host through same-origin
  `/plan-completion/*` HTTP routes. Put pure logic in `host/*.js` so it is testable without a DSH runtime.
- UI colour, route and host-DOM constraints are checked by tests and `check:docs`; visual judgment
  (themes, narrow/long content) still requires a real DSH check.

## Release checklist

Run `npm test`, `npm run check:docs`, `npm run check:package`, update `CHANGELOG.md`, then tag/publish.
`check:docs` enforces disabled debug routes, no `debugDir`, no absolute local paths and version sync;
`check:package` enforces the published file/export surface.
