# Codex Low GPU Motion

Renderer-only Codex++ tweak for reducing Codex Desktop animation and
compositor work while keeping the interface recognizable.

This standalone package is prepared for the Codex++ Tweak Store. It uses the
public tweak id `com.amrmohamad.codex-low-gpu-motion`; older local installs that
used `local.codex.low-gpu-motion` have a different storage namespace, so their
saved settings do not migrate automatically.

## What It Does

Low GPU Motion adds a Codex-native settings page with profiles and advanced
controllers for renderer-side motion and compositor cost:

- `Off`: zero side effects, no style tag, observers, scan timers, or managed
  animation map.
- `Balanced`: conservative defaults that reduce repeated animation/compositor
  work while preserving the Codex look.
- `Maximum`: stronger reversible controls for heavier GPU reduction.
- `Custom`: explicit per-controller tuning.

The internal controllers cover scroll fades, spinner budgets, shimmer and pulse
surfaces, placeholder replacement, compositor shielding, render-budget
diagnostics, and guarded experimental content visibility. Broad visual controls
use bounded candidate scans and `data-codexpp-low-gpu-*` markers rather than
universal renderer-wide selectors.

## Shimmer Behavior

The shimmer controller targets Codex's real shimmer surfaces: timer-driven
Thinking sweeps, CSS loading-text shimmer, MCP loading pulse, Tailwind
pulse/ping placeholders, skeleton rows, diff loading shimmer, and logo shimmer.

The default balanced strategy keeps Thinking shimmer visible with `Optimized
shimmer`. That mode is CSS-owned: it slightly shortens the sweep, defaults to an
18fps visible step budget, and intentionally avoids Web Animations
`playbackRate` for Thinking shimmer so CSS duration and playback speed do not
compound. Users can choose 12/18/24fps budgets, tune the CSS speed multiplier,
or switch to single-sweep, slow-cadence, static-text, or subtle-dot modes.

Non-Thinking slow shimmer modes are WAAPI-owned instead: loading text, pulse,
and logo shimmer can adjust `playbackRate` without also changing CSS duration.

## Local Install

Copy this folder into the Codex++ tweaks directory:

```sh
cp -R /Users/amrmohamad/Developer/codex-low-gpu-motion \
  "$HOME/Library/Application Support/codex-plusplus/tweaks/"
```

Then reload Codex or use the Codex++ reload control.

## Validate

From this repository:

```sh
npm install
npm run check
npm test
npm run coverage
codexplusplus validate-tweak .
```

`npm run coverage` gates `index.js` at 100% line coverage. The same test suite
also covers the CDP audit CLI behavior, including target ambiguity, timeout, and
metadata-redaction paths.

If you are validating from a Codex++ source checkout, this equivalent command is
also useful:

```sh
node /Users/amrmohamad/Developer/codex-plusplus/bin/codexplusplus.js validate-tweak .
```

## CDP Audit

For before/after rendering evidence, launch Codex with remote debugging:

```sh
CODEXPP_REMOTE_DEBUG=1 open -a Codex
```

Then run:

```sh
node scripts/low-gpu-cdp-audit.mjs \
  --port 9222 \
  --target app://-/index.html \
  --label custom \
  --duration-ms 30000 \
  --connect-timeout-ms 5000 \
  --command-timeout-ms 5000 \
  --out /tmp/codex-low-gpu-audit.json
```

By default, the audit redacts page URL, document title, and full user agent.
Pass `--include-page-metadata` only for local debugging where that metadata is
acceptable.

## Tweak Store Submission

Codex++ Tweak Store installs reviewed tweaks from pinned GitHub commits. The
review flow is:

1. Push this repository to `https://github.com/AmrMohamad/codex-low-gpu-motion`.
2. Open Codex++ Settings -> Tweak Store -> Publish Tweak.
3. Submit `AmrMohamad/codex-low-gpu-motion`.
4. Codex++ resolves the default-branch commit SHA and opens a review issue.
5. Store maintainers review that exact commit and pin it in `store/index.json`.

Do not assume a later pushed commit is reviewed. Store approval is tied to the
exact commit SHA recorded in the review issue.

## Notes

- Scope is renderer-only. This tweak does not patch `/Applications/Codex.app`
  or replace native Electron/BrowserWindow behavior.
- It registers a Codex++ settings page and persists state through Codex++'s
  per-tweak renderer storage.
- Enabled options inject one CSS style tag and manage browser Web Animations
  only when necessary.
- Advisor recommendations are read-only unless the user explicitly changes a
  control.
