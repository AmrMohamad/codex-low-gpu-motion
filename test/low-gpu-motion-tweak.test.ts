import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const tweakPath = fileURLToPath(
  new URL("../index.js", import.meta.url),
);
const cdpAuditPath = fileURLToPath(
  new URL("../scripts/low-gpu-cdp-audit.mjs", import.meta.url),
);

test("Low GPU fresh migration defaults to schema v3 Off with sanitized advanced defaults", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi();
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.schemaVersion, 3);
  assert.equal(config.profile, "off");
  assert.equal(api.storage.get("schemaVersion"), 3);
  assert.equal(Object.values(config.options).every((enabled) => enabled === false), true);
  assert.equal(config.advanced.throttleStatusSpinners.playbackRate, 0.55);
  assert.equal(config.advanced.throttleStatusSpinners.neverPauseActiveLoader, true);
  assert.equal(config.advanced.disableCosmeticShimmer.thinkingCadenceMode, "optimized-shimmer");
  assert.equal(config.advanced.disableCosmeticShimmer.optimizedFrameBudgetFps, 18);
  assert.equal(config.advanced.disableCosmeticShimmer.optimizedSpeedMultiplier, 1.15);
  assert.equal(config.profileRevision, 2);
});

test("Low GPU migration preserves legacy adaptive state as explicit Custom options", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ adaptiveMotionBudget: true });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.profile, "custom");
  assert.equal(config.options.disableScrollFadeMaskAnimation, true);
  assert.equal(config.options.throttleStatusSpinners, true);
  assert.equal(config.options.pauseOffscreenContinuousAnimations, true);
});

test("Low GPU migration preserves individual legacy option state as Custom", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ reduceHeavyShadows: true });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.profile, "custom");
  assert.equal(config.options.reduceHeavyShadows, true);
  assert.equal(config.options.throttleStatusSpinners, false);
});

test("Low GPU migration repairs invalid stored profile to Off and clears profile options", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({
    schemaVersion: 3,
    profile: "turbo",
    throttleStatusSpinners: true,
  });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.profile, "off");
  assert.equal(api.storage.get("profile"), "off");
  assert.equal(config.options.throttleStatusSpinners, false);
});

test("Low GPU migration upgrades untouched static shimmer default to visible optimized shimmer", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({
    schemaVersion: 3,
    profile: "custom",
    profileRevision: 1,
    advanced: {
      disableCosmeticShimmer: {
        thinkingCadenceMode: "single-sweep",
      },
    },
    touched: {
      disableCosmeticShimmer: [],
    },
  });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.advanced.disableCosmeticShimmer.thinkingCadenceMode, "optimized-shimmer");
  assert.equal(api.storage.get("profileRevision"), 2);
});

test("Low GPU migration preserves explicitly touched single-sweep shimmer mode", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({
    schemaVersion: 3,
    profile: "custom",
    profileRevision: 1,
    advanced: {
      disableCosmeticShimmer: {
        thinkingCadenceMode: "single-sweep",
      },
    },
    touched: {
      disableCosmeticShimmer: ["thinkingCadenceMode"],
    },
  });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.advanced.disableCosmeticShimmer.thinkingCadenceMode, "single-sweep");
  assert.deepEqual(config.touched.disableCosmeticShimmer, ["thinkingCadenceMode"]);
});

test("Low GPU schema clamps numeric values, rejects invalid enums, and enforces locked safety defaults", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({
    schemaVersion: 3,
    profile: "custom",
    advanced: {
      throttleStatusSpinners: {
        playbackRate: -1,
        scope: "everything",
        neverPauseActiveLoader: false,
      },
      disableBackdropBlur: {
        scanLimit: 999999,
        excludeComposer: false,
      },
      disableCosmeticShimmer: {
        optimizedFrameBudgetFps: 60,
        optimizedSpeedMultiplier: 9,
      },
    },
    touched: {
      throttleStatusSpinners: ["playbackRate", "missing"],
    },
  });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.migrate();
  const config = profile.readConfig();

  assert.equal(config.advanced.throttleStatusSpinners.playbackRate, 0.25);
  assert.equal(config.advanced.throttleStatusSpinners.scope, "codex-loaders-only");
  assert.equal(config.advanced.throttleStatusSpinners.neverPauseActiveLoader, true);
  assert.equal(config.advanced.disableBackdropBlur.scanLimit, 5000);
  assert.equal(config.advanced.disableBackdropBlur.excludeComposer, true);
  assert.equal(config.advanced.disableCosmeticShimmer.optimizedFrameBudgetFps, 18);
  assert.equal(config.advanced.disableCosmeticShimmer.optimizedSpeedMultiplier, 1.25);
  assert.deepEqual(config.touched.throttleStatusSpinners, ["playbackRate"]);
  assert.equal(
    new internals.OptionSchemaController().sanitizeValue(
      internals.ADVANCED_OPTION_SCHEMA.disableCosmeticShimmer.optimizedSpeedMultiplier,
      -5,
    ),
    1,
  );
});

test("Low GPU schema ignores unknown advanced keys and locked writes are not marked touched", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "custom" });
  const schema = new internals.OptionSchemaController();

  schema.setValue(api, "throttleStatusSpinners", "neverPauseActiveLoader", false);
  schema.setValue(api, "throttleStatusSpinners", "missing", 123);
  schema.setValue(api, "missingOption", "playbackRate", 0.3);
  const advanced = schema.readAdvanced(api);
  const touched = schema.readTouched(api);

  assert.equal(advanced.throttleStatusSpinners.neverPauseActiveLoader, true);
  assert.deepEqual(Array.from(touched.throttleStatusSpinners), []);
  assert.equal(Object.hasOwn(advanced, "missingOption"), false);
  assert.equal(schema.sanitizeValue({ type: "custom", defaultValue: "fallback" }, "value"), "fallback");
});

test("Low GPU profile presets use schema defaults without deleting custom advanced values", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "custom" });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.setAdvancedOption("throttleStatusSpinners", "playbackRate", 0.7);
  profile.setProfile("balanced");
  const balanced = profile.readConfig();

  assert.equal(balanced.profile, "balanced");
  assert.equal(balanced.options.throttleStatusSpinners, true);
  assert.equal(balanced.advanced.throttleStatusSpinners.playbackRate, 0.55);
  assert.equal(api.storage.get("advanced").throttleStatusSpinners.playbackRate, 0.7);

  profile.setProfile("custom");
  const custom = profile.readConfig();

  assert.equal(custom.advanced.throttleStatusSpinners.playbackRate, 0.7);
});

test("Low GPU unknown primary option writes are ignored", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "off" });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.setOption("notARealOption", true);

  assert.equal(api.storage.get("notARealOption", "missing"), "missing");
  assert.equal(api.storage.get("profile"), "off");
});

test("Low GPU direct profile option, advanced, and reset writes persist sanitized Custom state", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "off" });
  const profile = new internals.ProfileController(api, new internals.OptionSchemaController());

  profile.setOption("throttleStatusSpinners", true);
  profile.setAdvancedOption("throttleStatusSpinners", "playbackRate", 0.72);
  let config = profile.readConfig();

  assert.equal(config.profile, "custom");
  assert.equal(config.options.throttleStatusSpinners, true);
  assert.equal(config.advanced.throttleStatusSpinners.playbackRate, 0.72);

  profile.resetAdvancedOption("throttleStatusSpinners");
  config = profile.readConfig();

  assert.equal(config.profile, "custom");
  assert.equal(config.advanced.throttleStatusSpinners.playbackRate, 0.55);
  assert.deepEqual(Array.from(config.touched.throttleStatusSpinners), []);
});

test("Low GPU reset restores one option's advanced defaults and clears its touched fields", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "custom" });
  const schema = new internals.OptionSchemaController();

  schema.setValue(api, "disableBackdropBlur", "scanLimit", 4200);
  schema.setValue(api, "disableBackdropBlur", "scope", "inline-styles");
  schema.resetOption(api, "disableBackdropBlur");
  const advanced = schema.readAdvanced(api);
  const touched = schema.readTouched(api);

  assert.equal(advanced.disableBackdropBlur.scanLimit, 1500);
  assert.equal(advanced.disableBackdropBlur.scope, "tagged-only");
  assert.deepEqual(Array.from(touched.disableBackdropBlur), []);
});

test("Low GPU advanced edits while primary option is off update storage without reapplying runtime controllers", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "off" });
  const runtime = new internals.LowGpuMotionRuntime(api);
  let applied = 0;
  let diagnosticsOnly = 0;
  runtime.applyConfig = () => {
    applied += 1;
  };
  runtime.updateDiagnosticsOnly = () => {
    diagnosticsOnly += 1;
  };
  runtime.patchSettingsForOption = () => {};

  runtime.setAdvancedOption("throttleStatusSpinners", "playbackRate", 0.7);

  assert.equal(applied, 0);
  assert.equal(diagnosticsOnly, 1);
  assert.equal(api.storage.get("profile"), "custom");
  assert.equal(api.storage.get("advanced").throttleStatusSpinners.playbackRate, 0.7);
  assert.equal(api.storage.get("throttleStatusSpinners", false), false);
});

test("Low GPU advanced edits for enabled primary options reapply runtime controllers", () => {
  const { internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "custom", throttleStatusSpinners: true });
  const runtime = new internals.LowGpuMotionRuntime(api);
  let applied = 0;
  let diagnosticsOnly = 0;
  runtime.applyConfig = () => {
    applied += 1;
  };
  runtime.updateDiagnosticsOnly = () => {
    diagnosticsOnly += 1;
  };
  runtime.patchSettingsForOption = () => {};

  runtime.setAdvancedOption("throttleStatusSpinners", "playbackRate", 0.65);

  assert.equal(applied, 1);
  assert.equal(diagnosticsOnly, 0);
});

test("Low GPU runtime profile, primary option, reset, fallback render, and recommendation focus paths stay scoped", () => {
  const { context, internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "off" });
  const runtime = new internals.LowGpuMotionRuntime(api);
  const root = new context.HTMLElement("div");
  context.document.body.appendChild(root);
  runtime.settingsRoot = root;
  let applied = 0;
  let rendered = 0;
  let patched = 0;
  runtime.apply = () => {
    applied += 1;
  };
  runtime.renderSettings = () => {
    rendered += 1;
  };
  runtime.patchSettingsForOption = () => {
    patched += 1;
  };

  runtime.setProfile("balanced");
  runtime.setOption("throttleStatusSpinners", false);
  runtime.resetAdvancedOption("throttleStatusSpinners");

  assert.equal(applied, 2);
  assert.equal(rendered, 1);
  assert.equal(patched, 2);
  assert.equal(api.storage.get("profile"), "custom");
  assert.equal(api.storage.get("throttleStatusSpinners"), false);

  runtime.patchSettingsForOption = internals.LowGpuMotionRuntime.prototype.patchSettingsForOption.bind(runtime);
  runtime.renderSettings = () => {
    rendered += 1;
  };
  runtime.patchSettingsForOption("missingOption", { updateProfile: true });

  assert.equal(rendered, 2);

  runtime.focusAdvancedRecommendation({
    patch: { option: "throttleStatusSpinners", advancedKey: "playbackRate" },
  });

  assert.equal(runtime.expandedControllers.has("throttleStatusSpinners"), true);
  assert.equal(runtime.highlightedAdvancedField.optionKey, "throttleStatusSpinners");
  assert.equal(runtime.highlightedAdvancedField.fieldKey, "playbackRate");
});

test("Low GPU runtime branch decisions cover enabled resets, debug, viewport dependency, and collapse clearing", () => {
  const { context, internals } = loadLowGpuTweak();
  const api = createApi({ schemaVersion: 3, profile: "custom", throttleStatusSpinners: true });
  const runtime = new internals.LowGpuMotionRuntime(api);
  const root = new context.HTMLElement("div");
  context.document.body.appendChild(root);
  runtime.settingsRoot = root;
  let applied = 0;
  runtime.applyConfig = () => {
    applied += 1;
  };
  runtime.patchSettingsForOption = () => {};

  runtime.resetAdvancedOption("throttleStatusSpinners");
  assert.equal(applied, 1);
  assert.equal(
    runtime.shouldApplyRuntimeForAdvancedChange(
      "debugDomLayer",
      configWith({ options: { throttleStatusSpinners: true } }),
    ),
    true,
  );
  assert.equal(
    runtime.shouldApplyRuntimeForAdvancedChange(
      "pauseOffscreenContinuousAnimations",
      configWith({
        options: { disableScrollFadeMaskAnimation: true },
        advanced: { disableScrollFadeMaskAnimation: { mode: "viewport-only" } },
      }),
    ),
    true,
  );

  runtime.expandedControllers.add("throttleStatusSpinners");
  runtime.highlightedAdvancedField = { optionKey: "throttleStatusSpinners", fieldKey: "scope" };
  runtime.toggleController("throttleStatusSpinners");

  assert.equal(runtime.expandedControllers.has("throttleStatusSpinners"), false);
  assert.equal(runtime.highlightedAdvancedField, null);
});

test("Low GPU exported renderer lifecycle registers settings UI and keeps Off side-effect free", () => {
  const { context, tweak } = loadLowGpuTweak();
  const api = createApi();

  tweak.start(api);

  assert.equal(api.registeredPage?.id, "main");
  assert.equal(api.registeredPage?.title, "Low GPU Motion");
  assert.equal(context.document.getElementById("codexpp-low-gpu-motion-style"), null);
  assert.equal(context.window.__codexppLowGpuMotion.profile, "off");

  const root = new context.HTMLElement("div");
  context.document.body.appendChild(root);
  api.registeredPage.render(root);

  assert.ok(root.children.length > 0);

  tweak.stop();

  assert.equal(api.registeredPage, null);
  assert.equal(context.window.__codexppLowGpuMotion, undefined);
  assert.equal(context.document.getElementById("codexpp-low-gpu-motion-style"), null);
});

test("Low GPU settings controller Configure patches one row without jumping scroll or full rerender", () => {
  const { context, tweak } = loadLowGpuTweak();
  const api = createApi();
  tweak.start(api);
  const root = new context.HTMLElement("div");
  context.document.body.appendChild(root);
  api.registeredPage.render(root);
  context.document.body.scrollTop = 420;
  let fullRenders = 0;
  const originalReplaceChildren = root.replaceChildren.bind(root);
  root.replaceChildren = (...children: any[]) => {
    fullRenders += 1;
    return originalReplaceChildren(...children);
  };
  const row = root.querySelector('[data-codexpp-low-gpu-option="throttleStatusSpinners"]');
  const configure = row.querySelector('[aria-controls="codexpp-low-gpu-controller-throttleStatusSpinners"]');
  context.document.activeElement = configure;

  configure.click();

  const expanded = root.querySelector('[data-codexpp-low-gpu-option="throttleStatusSpinners"]');
  assert.equal(fullRenders, 0);
  assert.equal(context.document.body.scrollTop, 420);
  assert.ok(context.document.getElementById("codexpp-low-gpu-controller-throttleStatusSpinners"));
  assert.equal(expanded.querySelector('[aria-expanded="true"]') !== null, true);
});

test("Low GPU settings advanced slider edits Custom storage without enabling the primary switch", () => {
  const { context, tweak } = loadLowGpuTweak();
  const api = createApi();
  tweak.start(api);
  const root = new context.HTMLElement("div");
  context.document.body.appendChild(root);
  api.registeredPage.render(root);
  const row = root.querySelector('[data-codexpp-low-gpu-option="throttleStatusSpinners"]');
  row.querySelector('[aria-controls="codexpp-low-gpu-controller-throttleStatusSpinners"]').click();
  const expanded = root.querySelector('[data-codexpp-low-gpu-option="throttleStatusSpinners"]');
  const slider = expanded.querySelector("input");

  slider.value = "0.75";
  slider.dispatchEvent({ type: "change" });

  assert.equal(api.storage.get("profile"), "custom");
  assert.equal(api.storage.get("throttleStatusSpinners", false), false);
  assert.equal(api.storage.get("advanced").throttleStatusSpinners.playbackRate, 0.75);
});

test("Low GPU exported lifecycle is a no-op outside the renderer process", () => {
  const { context, tweak } = loadLowGpuTweak();
  const api = createApi();
  api.process = "main";

  tweak.start(api);

  assert.equal(api.registeredPage, null);
  assert.equal(context.window.__codexppLowGpuMotion, undefined);
});

test("Low GPU safety classification walks ancestors and blocks protected animation operations", () => {
  const { context, internals } = loadLowGpuTweak();
  const composer = new context.HTMLElement("div");
  composer.className = "composer surface";
  const child = new context.HTMLElement("div");
  child.className = "animate-pulse";
  composer.appendChild(child);
  context.document.body.appendChild(composer);

  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);

  assert.equal(targets.classify(child).composer, true);
  assert.equal(safety.canTouch(child, "pause-animation"), false);
  assert.equal(safety.canTouch(child, "throttle-animation"), false);
  assert.equal(safety.canTouch(child, "measure"), true);
  assert.equal(Object.keys(targets.classify({})).length, 0);
});

test("Low GPU AnimationController does not pause protected active-turn animations", () => {
  const animationTarget = { current: null as any };
  const animation = {
    effect: {
      target: null as any,
      getTiming: () => ({ iterations: Infinity, duration: 1200 }),
    },
    playState: "running",
    playbackRate: 1,
    pauseCalls: 0,
    playCalls: 0,
    pause() {
      this.pauseCalls += 1;
      this.playState = "paused";
    },
    play() {
      this.playCalls += 1;
      this.playState = "running";
    },
  };
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [animation],
  });
  const activeTurn = new context.HTMLElement("div");
  activeTurn.className = "streaming thinking animate-pulse";
  activeTurn.rect = { top: -1000, left: 0, right: 100, bottom: -900, width: 100, height: 100 };
  context.document.body.appendChild(activeTurn);
  animation.effect.target = activeTurn;
  animationTarget.current = activeTurn;

  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, observerBudget);
  const config = configWith({
    options: {
      pauseOffscreenContinuousAnimations: true,
      hardStopNonLoaderAnimations: true,
      disableCosmeticShimmer: true,
    },
    advanced: {
      hardStopNonLoaderAnimations: { scope: "non-loader-visible-too" },
    },
  });
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();

  animationController.scan();

  assert.equal(animation.pauseCalls, 0);
  assert.equal(animation.playState, "running");
  assert.equal(animationController.touched.size, 0);
});

test("Low GPU AnimationController pauses ordinary offscreen motion and fully restores it on stop", () => {
  const animation = {
    effect: {
      target: null as any,
      getTiming: () => ({ iterations: Infinity, duration: 1200 }),
    },
    playState: "running",
    playbackRate: 1,
    pauseCalls: 0,
    playCalls: 0,
    updatePlaybackRate(rate: number) {
      this.playbackRate = rate;
    },
    pause() {
      this.pauseCalls += 1;
      this.playState = "paused";
    },
    play() {
      this.playCalls += 1;
      this.playState = "running";
    },
  };
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [animation],
  });
  const offscreen = new context.HTMLElement("div");
  offscreen.className = "decorative animate-bounce";
  offscreen.rect = { top: 2000, left: 0, right: 100, bottom: 2100, width: 100, height: 100 };
  context.document.body.appendChild(offscreen);
  animation.effect.target = offscreen;
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, observerBudget);
  const config = configWith({
    options: { pauseOffscreenContinuousAnimations: true },
  });
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();

  animationController.scan();

  assert.equal(animation.pauseCalls, 1);
  assert.equal(animation.playState, "paused");
  assert.equal(animationController.touched.size, 1);

  animationController.stop();

  assert.equal(animation.playCalls, 1);
  assert.equal(animation.playState, "running");
  assert.equal(animation.playbackRate, 1);
  assert.equal(animationController.touched.size, 0);
});

test("Low GPU AnimationController update starts runtime control, schedules through budget, and stops when disabled", async () => {
  const { internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, observerBudget);

  animationController.update(configWith({ options: { pauseOffscreenContinuousAnimations: true } }));
  assert.equal(animationController.stopped, false);
  assert.equal(animationController.needsRuntimeControl(), true);
  await delay(140);
  assert.equal(typeof observerBudget.snapshotStats()["animation-scan"].lastDurationMs, "number");

  animationController.update(configWith());

  assert.equal(animationController.stopped, true);
  assert.equal(animationController.needsRuntimeControl(), false);
});

test("Low GPU AnimationController throttles shimmer and inactive motion, prunes stale observations, and handles missing animation API", () => {
  const shimmer = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const stale = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [shimmer],
  });
  const target = new context.HTMLElement("div");
  target.className = "skeleton animate-pulse";
  target.rect = { top: 20, left: 0, right: 100, bottom: 120, width: 100, height: 100 };
  context.document.body.appendChild(target);
  shimmer.effect.target = target;
  const staleTarget = new context.HTMLElement("div");
  staleTarget.className = "decorative animate-pulse";
  context.document.body.appendChild(staleTarget);
  stale.effect.target = staleTarget;
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, observerBudget);
  const config = configWith({
    options: {
      disableCosmeticShimmer: true,
      pauseWhenInactive: true,
    },
    advanced: {
      pauseWhenInactive: { unfocusedPlaybackRate: 0.25 },
    },
  });
  context.document.hasFocus = () => false;
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();
  animationController.touched.set(stale, { playbackRate: 1, wasPaused: false, pausedByUs: false });
  animationController.observedElements.add(staleTarget);
  staleTarget.isConnected = false;

  animationController.scan();

  assert.equal(shimmer.pauseCalls, 1);
  assert.equal(shimmer.playState, "paused");
  assert.equal(animationController.touched.has(stale), false);
  assert.equal(animationController.observedElements.has(staleTarget), false);

  context.document.getAnimations = undefined;
  const cv = new context.HTMLElement("div");
  cv.className = "thread-row";
  cv.rect = { top: 2000, left: 0, right: 240, bottom: 2200, width: 240, height: 200 };
  const scroller = new context.HTMLElement("div");
  scroller.className = "vertical-scroll-fade-mask";
  scroller.appendChild(cv);
  context.document.body.appendChild(scroller);
  animationController.options = { experimentalContentVisibility: true };
  animationController.config = configWith({ options: { experimentalContentVisibility: true } });

  animationController.scan();

  assert.equal(cv.getAttribute("data-codexpp-low-gpu-cv"), "true");

  cv.rect = { top: 20, left: 0, right: 240, bottom: 220, width: 240, height: 200 };
  animationController.updateContentVisibility();
  assert.equal(cv.getAttribute("data-codexpp-low-gpu-cv"), null);
});

test("Low GPU AnimationController covers observer callbacks, non-continuous restore, spinner protection, fallback rate writes, and error logging", () => {
  const spinner = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const short = createAnimation("running", 1, { iterations: 1, duration: 100 });
  const paused = createAnimation("paused", 1, { iterations: Infinity, duration: 1200 });
  const fallback = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  delete (fallback as any).updatePlaybackRate;
  const broken = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  broken.updatePlaybackRate = () => {
    throw new Error("bad rate");
  };
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [spinner, short, paused, fallback, broken],
  });
  const spinnerTarget = new context.HTMLElement("div");
  spinnerTarget.className = "animate-spin";
  const shortTarget = new context.HTMLElement("div");
  shortTarget.className = "decorative";
  const pausedTarget = new context.HTMLElement("div");
  pausedTarget.className = "animate-spin";
  const fallbackTarget = new context.HTMLElement("div");
  fallbackTarget.className = "decorative";
  const brokenTarget = new context.HTMLElement("div");
  brokenTarget.className = "decorative";
  context.document.body.append(spinnerTarget, shortTarget, pausedTarget, fallbackTarget, brokenTarget);
  spinner.effect.target = spinnerTarget;
  short.effect.target = shortTarget;
  paused.effect.target = pausedTarget;
  fallback.effect.target = fallbackTarget;
  broken.effect.target = brokenTarget;
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const warnings: string[] = [];
  const animationController = new internals.AnimationController(
    { ...createApi(), log: { info() {}, warn(_message: string, error: string) { warnings.push(error); } } },
    spinnerGovernor,
    shimmerGovernor,
    safety,
    observerBudget,
  );
  const config = configWith({
    options: {
      pauseWhenInactive: true,
      throttleStatusSpinners: true,
      disableCosmeticShimmer: true,
    },
    advanced: {
      pauseWhenInactive: { hiddenMode: "slow" },
      throttleStatusSpinners: { scope: "all-spinners" },
    },
  });
  context.document.hidden = true;
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();
  animationController.touched.set(short, { playbackRate: 0.4, wasPaused: false, pausedByUs: false });
  animationController.touched.set(paused, { playbackRate: 1, wasPaused: false, pausedByUs: true });

  animationController.scan();

  assert.equal(spinner.playbackRate, 0.55);
  assert.equal(short.playbackRate, 0.4);
  assert.equal(paused.playCalls, 1);
  assert.equal(fallback.playbackRate, 0.35);
  assert.ok(warnings.some((entry) => entry.includes("bad rate")));

  animationController.intersectionObserver.callback([{ target: fallbackTarget, isIntersecting: false, intersectionRatio: 0 }]);
  assert.equal(animationController.intersectionState.get(fallbackTarget), false);

  animationController.schedule(false);
  animationController.schedule(false);
  assert.equal(animationController.scheduled, true);

  animationController.stop();
});

test("Low GPU AnimationController covers spinner pause protection and spinner restore branches", () => {
  const protectedSpinner = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const blockedSpinner = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const replacementOnlySpinner = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const inactiveSpinner = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [protectedSpinner, blockedSpinner, replacementOnlySpinner, inactiveSpinner],
  });
  const visible = new context.HTMLElement("div");
  visible.className = "animate-spin";
  visible.rect = { top: 10, left: 0, right: 20, bottom: 30, width: 20, height: 20 };
  const blocked = new context.HTMLElement("div");
  blocked.className = "composer animate-spin";
  const replacementOnly = new context.HTMLElement("div");
  replacementOnly.className = "animate-spin";
  const inactive = new context.HTMLElement("div");
  inactive.className = "animate-spin";
  context.document.body.append(visible, blocked, replacementOnly, inactive);
  protectedSpinner.effect.target = visible;
  blockedSpinner.effect.target = blocked;
  replacementOnlySpinner.effect.target = replacementOnly;
  inactiveSpinner.effect.target = inactive;
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, observerBudget);
  context.document.hidden = true;
  let config = configWith({
    options: { pauseWhenInactive: true },
    advanced: { pauseWhenInactive: { hiddenMode: "pause" } },
  });
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();

  animationController.scan();
  assert.equal(protectedSpinner.pauseCalls, 0);

  config = configWith({
    options: { throttleStatusSpinners: true, useMacOSSpinner: true },
    advanced: { throttleStatusSpinners: { scope: "non-critical-only" } },
  });
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.touched.set(blockedSpinner, { playbackRate: 0.42, wasPaused: false, pausedByUs: false });
  animationController.scan();
  assert.equal(blockedSpinner.playbackRate, 0.42);

  config = configWith({
    options: { useMacOSSpinner: true },
    advanced: { throttleStatusSpinners: { scope: "all-spinners", playbackRate: 0.44 } },
  });
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.touched.set(replacementOnlySpinner, { playbackRate: 0.37, wasPaused: false, pausedByUs: false });
  animationController.scan();
  assert.equal(replacementOnlySpinner.playbackRate, 0.37);

  config = configWith({
    options: { pauseWhenInactive: true },
    advanced: { pauseWhenInactive: { hiddenMode: "slow" }, throttleStatusSpinners: { playbackRate: 0.48 } },
  });
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.scan();
  assert.equal(inactiveSpinner.playbackRate, 0.35);

  animationController.stop();
});

test("Low GPU spinner CSS is scoped to tagged spinner targets instead of global animate-spin selectors", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const spinner = new context.HTMLElement("div");
  spinner.className = "animate-spin";
  context.document.body.appendChild(spinner);
  const config = configWith({
    options: { throttleStatusSpinners: true },
    advanced: { throttleStatusSpinners: { scope: "codex-loaders-only" } },
  });

  assert.equal(spinnerGovernor.tagIfManaged(spinner, config), true);
  const css = spinnerGovernor.cssFragments(config).map((fragment: { css: string }) => fragment.css).join("\n");

  assert.equal(spinner.getAttribute("data-codexpp-low-gpu-spinner"), "true");
  assert.match(css, /\[data-codexpp-low-gpu-spinner="true"\]/);
  assert.doesNotMatch(css, /\.animate-spin\s*\{/);
});

test("Low GPU spinner non-critical scope rejects visible spinners and tags only offscreen non-active spinners", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const visible = new context.HTMLElement("div");
  visible.className = "animate-spin";
  visible.rect = { top: 20, left: 0, right: 20, bottom: 40, width: 20, height: 20 };
  const activeOffscreen = new context.HTMLElement("div");
  activeOffscreen.className = "thinking animate-spin";
  activeOffscreen.rect = { top: 2000, left: 0, right: 20, bottom: 2020, width: 20, height: 20 };
  const offscreen = new context.HTMLElement("div");
  offscreen.className = "animate-spin";
  offscreen.rect = { top: 2000, left: 0, right: 20, bottom: 2020, width: 20, height: 20 };
  context.document.body.append(visible, activeOffscreen, offscreen);
  const config = configWith({
    options: { throttleStatusSpinners: true },
    advanced: { throttleStatusSpinners: { scope: "non-critical-only" } },
  });

  assert.equal(spinnerGovernor.tagIfManaged(visible, config), false);
  assert.equal(spinnerGovernor.tagIfManaged(activeOffscreen, config), false);
  assert.equal(spinnerGovernor.tagIfManaged(offscreen, config), true);
  assert.equal(visible.getAttribute("data-codexpp-low-gpu-spinner"), null);
  assert.equal(activeOffscreen.getAttribute("data-codexpp-low-gpu-spinner"), null);
  assert.equal(offscreen.getAttribute("data-codexpp-low-gpu-spinner"), "true");
});

test("Low GPU spinner segmented replacement and apply paths respect visible minimum and failure cases", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const spinner = new context.HTMLElement("div");
  spinner.className = "animate-spin";
  spinner.rect = { top: 20, left: 0, right: 20, bottom: 40, width: 20, height: 20 };
  context.document.body.appendChild(spinner);
  const animation = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  animation.effect.target = spinner;
  const config = configWith({
    options: { throttleStatusSpinners: true, useMacOSSpinner: true },
    advanced: {
      throttleStatusSpinners: { playbackRate: 0.3, minimumVisibleRate: 0.6, scope: "all-spinners" },
      useMacOSSpinner: { style: "segmented", durationMs: 1700 },
    },
  });

  assert.equal(spinnerGovernor.apply(animation, spinner, config, "spinner", true), true);
  assert.equal(animation.playbackRate, 0.6);
  assert.match(spinnerGovernor.cssFragments(config).map((fragment: { css: string }) => fragment.css).join("\n"), /border-right-color: currentColor/);
  assert.equal(spinnerGovernor.apply(animation, spinner, config, "other", true), false);

  spinner.className = "composer animate-spin";
  assert.equal(spinnerGovernor.tagIfManaged(spinner, config), false);
});

test("Low GPU SpinnerGovernor update loop tags candidates and cleanup sweeps document markers", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const spinner = new context.HTMLElement("div");
  spinner.className = "animate-spin";
  context.document.body.appendChild(spinner);
  const config = configWith({
    options: { useMacOSSpinner: true },
    advanced: { throttleStatusSpinners: { scope: "all-spinners" } },
  });

  spinnerGovernor.update(config);

  assert.equal(spinner.getAttribute("data-codexpp-low-gpu-spinner"), "true");

  spinnerGovernor.stop();

  assert.equal(spinner.getAttribute("data-codexpp-low-gpu-spinner"), null);
});

test("Low GPU compositor tagging is bounded, option-specific, and skips protected blur surfaces", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const compositor = new internals.CompositorGovernorController(targets, safety, observerBudget);
  const composer = new context.HTMLElement("div");
  composer.className = "composer backdrop-blur";
  composer.computedStyle = { ...defaultComputedStyle(), backdropFilter: "blur(16px)" };
  const panel = new context.HTMLElement("div");
  panel.className = "panel backdrop-blur";
  panel.computedStyle = { ...defaultComputedStyle(), backdropFilter: "blur(16px)" };
  const unrelatedInline = new context.HTMLElement("div");
  unrelatedInline.setAttribute("style", "color: red");
  context.document.body.append(composer, panel, unrelatedInline);
  const config = configWith({
    options: { disableBackdropBlur: true },
    advanced: { disableBackdropBlur: { scope: "tagged-only", scanLimit: 1000 } },
  });

  assert.doesNotMatch(compositor.candidateSelector(config), /\[style\](?:,|$)/);
  compositor.tagSurfaces(config);

  assert.equal(composer.getAttribute("data-codexpp-low-gpu-blur-surface"), null);
  assert.equal(panel.getAttribute("data-codexpp-low-gpu-blur-surface"), "true");
  assert.equal(unrelatedInline.getAttribute("data-codexpp-low-gpu-blur-surface"), null);
});

test("Low GPU compositor tags will-change and hard-stop targets through bounded data attributes and cleans them", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const compositor = new internals.CompositorGovernorController(targets, safety, observerBudget);
  const candidate = new context.HTMLElement("div");
  candidate.className = "will-change-transform animate-pulse";
  candidate.rect = { top: 2000, left: 0, right: 100, bottom: 2100, width: 100, height: 100 };
  candidate.computedStyle = { ...defaultComputedStyle(), willChange: "transform" };
  const loader = new context.HTMLElement("div");
  loader.className = "animate-spin will-change-transform";
  loader.computedStyle = { ...defaultComputedStyle(), willChange: "transform" };
  context.document.body.append(candidate, loader);
  const config = configWith({
    options: {
      resetWillChangeHints: true,
      hardStopNonLoaderAnimations: true,
    },
    advanced: {
      resetWillChangeHints: { scope: "all-non-loader" },
      hardStopNonLoaderAnimations: { scope: "offscreen-only" },
    },
  });

  compositor.tagSurfaces(config);

  assert.equal(candidate.getAttribute("data-codexpp-low-gpu-reset-will-change"), "true");
  assert.equal(candidate.getAttribute("data-codexpp-low-gpu-hard-stop"), "true");
  assert.equal(loader.getAttribute("data-codexpp-low-gpu-reset-will-change"), null);
  assert.equal(loader.getAttribute("data-codexpp-low-gpu-hard-stop"), null);

  compositor.clearTags();

  assert.equal(candidate.getAttribute("data-codexpp-low-gpu-reset-will-change"), null);
  assert.equal(candidate.getAttribute("data-codexpp-low-gpu-hard-stop"), null);
});

test("Low GPU compositor update schedules tagging, ignores stale generations, and emits alternate fill CSS", async () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const compositor = new internals.CompositorGovernorController(targets, safety, observerBudget);
  const blur = new context.HTMLElement("div");
  blur.className = "surface";
  blur.setAttribute("style", "backdrop-filter: blur(8px)");
  blur.computedStyle = { ...defaultComputedStyle(), backdropFilter: "blur(8px)" };
  context.document.body.appendChild(blur);

  compositor.update(
    configWith({
      options: { disableBackdropBlur: true },
      advanced: { disableBackdropBlur: { scope: "inline-styles", fillToken: "opaque" } },
    }),
  );
  await delay(30);

  assert.equal(blur.getAttribute("data-codexpp-low-gpu-blur-surface"), "true");
  assert.match(
    compositor.cssFragments(
      configWith({
        options: { disableBackdropBlur: true },
        advanced: { disableBackdropBlur: { fillToken: "opaque" } },
      }),
    )[0].css,
    /var\(--codexpp-low-gpu-surface\)/,
  );

  compositor.stop();
  assert.equal(blur.getAttribute("data-codexpp-low-gpu-blur-surface"), null);
});

test("Low GPU opaque surface tagging uses the element's own class instead of ancestor classes", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const surfaceGovernor = new internals.SurfaceGovernorController(targets, safety, observerBudget);
  const panel = new context.HTMLElement("div");
  panel.className = "panel";
  const child = new context.HTMLElement("div");
  child.className = "text-row";
  panel.appendChild(child);
  context.document.body.appendChild(panel);
  const config = configWith({
    options: { forceOpaqueRendererBackground: true },
    advanced: { forceOpaqueRendererBackground: { scope: "root-and-panels" } },
  });

  surfaceGovernor.tagSurfaces(config);

  assert.equal(panel.getAttribute("data-codexpp-low-gpu-opaque-surface"), "true");
  assert.equal(child.getAttribute("data-codexpp-low-gpu-opaque-surface"), null);
});

test("Low GPU governors tag only safe scroll, shimmer, thinking, transition, and shadow surfaces", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const surfaceGovernor = new internals.SurfaceGovernorController(targets, safety, observerBudget);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const scroll = new context.HTMLElement("div");
  scroll.className = "overflow-scroll";
  const placeholder = new context.HTMLElement("div");
  placeholder.className = "skeleton animate-pulse";
  const thinking = new context.HTMLElement("div");
  thinking.className = "loading animate-pulse";
  const transition = new context.HTMLElement("div");
  transition.className = "transition-opacity duration-300";
  const shadow = new context.HTMLElement("div");
  shadow.className = "panel shadow-xl";
  const protectedComposer = new context.HTMLElement("div");
  protectedComposer.className = "composer";
  const composerChild = new context.HTMLElement("div");
  composerChild.className = "skeleton animate-pulse transition-opacity shadow-xl";
  protectedComposer.appendChild(composerChild);
  context.document.body.append(scroll, placeholder, thinking, transition, shadow, protectedComposer);
  const config = configWith({
    options: {
      disableCssMotion: true,
      disableCosmeticShimmer: true,
      staticThinkingRows: true,
      disableCosmeticTransitions: true,
      reduceHeavyShadows: true,
    },
    advanced: {
      reduceHeavyShadows: { scope: "panels" },
    },
  });

  surfaceGovernor.tagSurfaces(config);
  shimmerGovernor.tagShimmers(config);

  assert.equal(scroll.getAttribute("data-codexpp-low-gpu-scroll-behavior"), "true");
  assert.equal(placeholder.getAttribute("data-codexpp-low-gpu-placeholder"), "true");
  assert.equal(thinking.getAttribute("data-codexpp-low-gpu-thinking-row"), "true");
  assert.equal(placeholder.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "tailwind-pulse");
  assert.equal(transition.getAttribute("data-codexpp-low-gpu-transition"), "true");
  assert.equal(shadow.getAttribute("data-codexpp-low-gpu-shadow"), "true");
  assert.equal(composerChild.getAttribute("data-codexpp-low-gpu-placeholder"), null);
  assert.equal(composerChild.getAttribute("data-codexpp-low-gpu-transition"), null);

  const css = [
    ...surfaceGovernor.cssFragments(config),
    ...shimmerGovernor.cssFragments(config),
  ].map((fragment: { css: string }) => fragment.css).join("\n");
  assert.match(css, /\[data-codexpp-low-gpu-placeholder="true"\]/);
  assert.match(css, /\[data-codexpp-low-gpu-thinking-row="true"\]/);
  assert.match(css, /\[data-codexpp-low-gpu-transition="true"\]/);
  assert.match(css, /\[data-codexpp-low-gpu-shadow="true"\]/);

  surfaceGovernor.clearTags();
  shimmerGovernor.clearTags();

  assert.equal(scroll.getAttribute("data-codexpp-low-gpu-scroll-behavior"), null);
  assert.equal(placeholder.getAttribute("data-codexpp-low-gpu-placeholder"), null);
  assert.equal(thinking.getAttribute("data-codexpp-low-gpu-thinking-row"), null);
  assert.equal(placeholder.getAttribute("data-codexpp-low-gpu-shimmer-kind"), null);
  assert.equal(transition.getAttribute("data-codexpp-low-gpu-transition"), null);
  assert.equal(shadow.getAttribute("data-codexpp-low-gpu-shadow"), null);
});

test("Low GPU ShimmerGovernor classifies exact Codex shimmer categories and avoids broad loading selectors", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const root = new context.HTMLElement("span");
  root.className = "loading-shimmer-pure-text _cadencedShimmer_1bpr9_1";
  const sweep = new context.HTMLElement("span");
  sweep.className = "_cadencedShimmerSweep_1bpr9_12";
  const highlight = new context.HTMLElement("span");
  highlight.className = "_cadencedShimmerHighlight_1bpr9_35";
  const loadingText = new context.HTMLElement("span");
  loadingText.className = "loading-shimmer";
  const mcpPulse = new context.HTMLElement("div");
  mcpPulse.className = "mcp-app-loading-pulse";
  const logo = new context.HTMLElement("div");
  logo.className = "codex-logo-shimmer-overlay";
  const pulse = new context.HTMLElement("div");
  pulse.className = "animate-pulse";
  const ping = new context.HTMLElement("div");
  ping.className = "animate-ping";
  const skeleton = new context.HTMLElement("div");
  skeleton.className = "skeleton";
  const diffLoading = new context.HTMLElement("div");
  diffLoading.className = "_loadingResultsShimmer_1d0pm_1";
  const broadLoading = new context.HTMLElement("div");
  broadLoading.className = "loading-row";
  const composer = new context.HTMLElement("div");
  composer.className = "composer";
  const composerShimmer = new context.HTMLElement("div");
  composerShimmer.className = "loading-shimmer";
  composer.appendChild(composerShimmer);
  context.document.body.append(root, sweep, highlight, loadingText, mcpPulse, logo, pulse, ping, skeleton, diffLoading, broadLoading, composer);
  const config = configWith({ options: { disableCosmeticShimmer: true, staticThinkingRows: true } });

  assert.doesNotMatch(shimmerGovernor.candidateSelector(config), /\[class\*="loading" i\]/);
  shimmerGovernor.tagShimmers(config);

  assert.equal(root.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "thinking-cadenced-root");
  assert.equal(sweep.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "thinking-cadenced-sweep");
  assert.equal(highlight.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "thinking-cadenced-highlight");
  assert.equal(loadingText.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "loading-text");
  assert.equal(mcpPulse.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "mcp-pulse");
  assert.equal(logo.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "logo-shimmer");
  assert.equal(pulse.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "tailwind-pulse");
  assert.equal(ping.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "tailwind-ping");
  assert.equal(skeleton.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "skeleton");
  assert.equal(diffLoading.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "diff-loading");
  assert.equal(broadLoading.getAttribute("data-codexpp-low-gpu-shimmer-kind"), null);
  assert.equal(composerShimmer.getAttribute("data-codexpp-low-gpu-shimmer-kind"), null);

  const summary = internals.collectShimmerSummary();
  assert.equal(summary.cadencedRoots, 1);
  assert.equal(summary.loadingTextCount, 1);
  assert.equal(summary.mcpPulseCount, 1);
  assert.equal(summary.logoShimmerCount, 1);
  assert.equal(summary.pulsePingCount, 2);
  assert.equal(summary.byKind.skeleton, 1);
  assert.equal(summary.configuredOptimizedFrameBudgetFps, 0);
  assert.equal(summary.observedThinkingPlaybackRate, null);
  const thinkingAnimation = createAnimation("running", 1, { iterations: 1, duration: 1000 });
  thinkingAnimation.effect.target = root;
  context.document.getAnimations = () => [thinkingAnimation];
  const optimizedSummary = internals.collectShimmerSummary(configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1000 } },
  }));
  assert.equal(optimizedSummary.optimizedDurationMs, 870);
  assert.equal(optimizedSummary.optimizedFrameBudgetFps, 18);
  assert.equal(optimizedSummary.optimizedStepCount, 15);
  assert.equal(optimizedSummary.configuredOptimizedDurationMs, 870);
  assert.equal(optimizedSummary.configuredOptimizedFrameBudgetFps, 18);
  assert.equal(optimizedSummary.configuredOptimizedStepCount, 15);
  assert.equal(optimizedSummary.observedThinkingPlaybackRate, 1);
  assert.equal(optimizedSummary.effectiveThinkingPlaybackRate, 1);
  assert.equal(optimizedSummary.thinkingWaapiRateApplied, false);
  thinkingAnimation.playbackRate = 1.2;
  const compoundedSummary = internals.collectShimmerSummary(configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1000 } },
  }));
  assert.equal(compoundedSummary.effectiveThinkingPlaybackRate, 1.2);
  assert.equal(compoundedSummary.observedThinkingPlaybackRate, 1.2);
  assert.equal(compoundedSummary.thinkingWaapiRateApplied, true);
  thinkingAnimation.playbackRate = 1;
  const nativeRateSummary = internals.collectShimmerSummary(configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "native" } },
  }));
  assert.equal(nativeRateSummary.effectiveThinkingPlaybackRate, 1);
  assert.equal(nativeRateSummary.observedThinkingPlaybackRate, 1);
  assert.equal(nativeRateSummary.thinkingWaapiRateApplied, false);
  context.document.getAnimations = () => [];
  const noObservationSummary = internals.collectShimmerSummary(configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1000 } },
  }));
  assert.equal(noObservationSummary.configuredOptimizedFrameBudgetFps, 18);
  assert.equal(noObservationSummary.observedThinkingPlaybackRate, null);
  assert.equal(noObservationSummary.effectiveThinkingPlaybackRate, null);
  const disabledSummary = internals.collectShimmerSummary(configWith({
    options: { disableCosmeticShimmer: false },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1000 } },
  }));
  assert.equal(disabledSummary.configuredOptimizedFrameBudgetFps, 0);
  assert.equal(disabledSummary.optimizedFrameBudgetFps, 0);

  shimmerGovernor.clearTags();
  assert.equal(root.getAttribute("data-codexpp-low-gpu-shimmer-kind"), null);
});

test("Low GPU ShimmerGovernor controls cadenced thinking class churn by mode", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const root = new context.HTMLElement("span");
  root.className = "loading-shimmer-pure-text _cadencedShimmer_1bpr9_1 _cadencedShimmerActive_1bpr9_44";
  context.document.body.appendChild(root);

  let config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "native" } },
  });
  shimmerGovernor.tagShimmers(config);
  assert.equal(shimmerGovernor.enforceCadence(root, config), false);
  assert.equal(root.classList.contains("_cadencedShimmerActive_1bpr9_44"), true);

  config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer" } },
  });
  assert.equal(shimmerGovernor.enforceCadence(root, config), false);
  assert.equal(root.classList.contains("_cadencedShimmerActive_1bpr9_44"), true);

  config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "single-sweep" } },
  });
  assert.equal(shimmerGovernor.enforceCadence(root, config), false);
  root.classList.add("_cadencedShimmerActive_1bpr9_44");
  assert.equal(shimmerGovernor.enforceCadence(root, config), true);
  assert.equal(root.classList.contains("_cadencedShimmerActive_1bpr9_44"), false);

  config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "slow-cadence", thinkingRepeatMinIntervalMs: 12000 } },
  });
  shimmerGovernor.cadenceState.set(root, { allowedCount: 1, lastAllowedAt: -100000 });
  root.classList.add("_cadencedShimmerActive_1bpr9_44");
  assert.equal(shimmerGovernor.enforceCadence(root, config), false);
  root.classList.add("_cadencedShimmerActive_1bpr9_44");
  assert.equal(shimmerGovernor.enforceCadence(root, config), true);

  config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "static-text" } },
  });
  root.classList.add("_cadencedShimmerActive_1bpr9_44");
  assert.equal(shimmerGovernor.enforceCadence(root, config), true);
  assert.equal(root.classList.contains("_cadencedShimmerActive_1bpr9_44"), false);
  assert.ok(Number(context.document.documentElement.getAttribute("data-codexpp-low-gpu-shimmer-suppressed")) >= 3);

  shimmerGovernor.update(configWith());
  assert.equal(context.document.documentElement.getAttribute("data-codexpp-low-gpu-shimmer-suppressed"), null);
  root.classList.add("_cadencedShimmerActive_1bpr9_44");
  config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "single-sweep" } },
  });
  assert.equal(shimmerGovernor.enforceCadence(root, config), false);
  assert.equal(root.classList.contains("_cadencedShimmerActive_1bpr9_44"), true);

  shimmerGovernor.stop();
  assert.equal(context.document.documentElement.getAttribute("data-codexpp-low-gpu-shimmer-suppressed"), null);
});

test("Low GPU ShimmerGovernor CSS fragments cover shimmer modes and cleanup scheduling", async () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const candidate = new context.HTMLElement("span");
  candidate.className = "loading-shimmer";
  context.document.body.appendChild(candidate);

  shimmerGovernor.update(configWith({ options: { disableCosmeticShimmer: true } }));
  await delay(30);
  assert.equal(candidate.getAttribute("data-codexpp-low-gpu-shimmer-kind"), "loading-text");
  assert.equal(context.MutationObserver.instances.length > 0, true);

  const base = { options: { disableCosmeticShimmer: true, staticThinkingRows: true } };
  assert.match(
    shimmerGovernor.thinkingFragments(configWith({
      ...base,
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "subtle-dot", thinkingOverlayMode: "hide-all" } },
    }))[0].css,
    /::after/,
  );
  const optimizedCss = shimmerGovernor.thinkingFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1000 } },
    }))[0].css;
  assert.match(optimizedCss, /870ms/);
  assert.match(optimizedCss, /animation-timing-function: steps\(15, end\)/);
  assert.doesNotMatch(optimizedCss, /1000ms/);
  const optimizedQualityCss = shimmerGovernor.thinkingFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: {
        disableCosmeticShimmer: {
          thinkingCadenceMode: "optimized-shimmer",
          thinkingSweepDurationMs: 1000,
          optimizedFrameBudgetFps: 24,
        },
      },
    }))[0].css;
  assert.match(optimizedQualityCss, /animation-timing-function: steps\(20, end\)/);
  const optimizedSaverCss = shimmerGovernor.thinkingFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: {
        disableCosmeticShimmer: {
          thinkingCadenceMode: "optimized-shimmer",
          thinkingSweepDurationMs: 1000,
          optimizedFrameBudgetFps: 12,
        },
      },
    }))[0].css;
  assert.match(optimizedSaverCss, /animation-timing-function: steps\(10, end\)/);
  assert.equal(
    shimmerGovernor.thinkingFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "native", thinkingOverlayMode: "keep" } },
    })).length,
    0,
  );
  const nativeHideHighlight = shimmerGovernor.thinkingFragments(configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "native", thinkingOverlayMode: "hide-highlight" } },
  }))[0].css;
  assert.match(nativeHideHighlight, /visibility: hidden/);
  assert.doesNotMatch(nativeHideHighlight, /animation-duration/);
  assert.equal(
    shimmerGovernor.loadingTextFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { loadingTextMode: "native" } },
    })).length,
    0,
  );
  assert.equal(
    shimmerGovernor.loadingTextFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { loadingTextMode: "slow-background", playbackRate: 0.25 } },
    })).length,
    0,
  );
  assert.equal(
    shimmerGovernor.pulseFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { pulseMode: "slow-opacity" } },
    })).length,
    0,
  );
  assert.equal(
    shimmerGovernor.pulseFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { pulseMode: "native" } },
    })).length,
    0,
  );
  assert.equal(
    shimmerGovernor.logoFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { logoShimmerMode: "slow" } },
    })).length,
    0,
  );
  assert.match(
    shimmerGovernor.logoFragments(configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { logoShimmerMode: "static" } },
    }))[0].css,
    /animation: none/,
  );

  shimmerGovernor.update(configWith());
  assert.equal(candidate.getAttribute("data-codexpp-low-gpu-shimmer-kind"), null);
});

test("Low GPU ShimmerGovernor delegates animation actions by shimmer kind and safety scope", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animation = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const loadingText = new context.HTMLElement("span");
  loadingText.className = "loading-shimmer";
  const logo = new context.HTMLElement("span");
  logo.className = "codex-logo-shimmer-overlay";
  const pulse = new context.HTMLElement("span");
  pulse.className = "animate-pulse";
  const thinkingRoot = new context.HTMLElement("span");
  thinkingRoot.className = "loading-shimmer-pure-text _cadencedShimmer_1bpr9_1";
  const activeTurn = new context.HTMLElement("div");
  activeTurn.className = "streaming";
  const activePulse = new context.HTMLElement("span");
  activePulse.className = "animate-pulse";
  activeTurn.appendChild(activePulse);
  context.document.body.append(loadingText, logo, pulse, thinkingRoot, activeTurn);

  let action = shimmerGovernor.animationAction(
      animation,
      loadingText,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { loadingTextMode: "slow-background", playbackRate: 0.4 } },
      }),
      true,
    );
  assert.equal(action.type, "rate");
  assert.equal(action.rate, 0.4);
  action = shimmerGovernor.animationAction(
    animation,
    thinkingRoot,
    configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "single-sweep", thinkingSweepDurationMs: 2000 } },
    }),
    true,
  );
  assert.equal(action, null);
  action = shimmerGovernor.animationAction(
    animation,
    thinkingRoot,
    configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1000 } },
    }),
    true,
  );
  assert.equal(action, null);
  action = shimmerGovernor.animationAction(
    animation,
    thinkingRoot,
    configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "slow-cadence", thinkingSweepDurationMs: 1000 } },
    }),
    true,
  );
  assert.equal(action, null);
  action = shimmerGovernor.animationAction(
    animation,
    thinkingRoot,
    configWith({
      options: { disableCosmeticShimmer: true },
      advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "static-text" } },
    }),
    true,
  );
  assert.equal(action.type, "pause");
  assert.equal(
    shimmerGovernor.animationAction(
      animation,
      thinkingRoot,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { thinkingCadenceMode: "native" } },
      }),
      true,
    ),
    null,
  );
  action = shimmerGovernor.animationAction(
      animation,
      loadingText,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { loadingTextMode: "static-gradient" } },
      }),
      true,
    );
  assert.equal(action.type, "pause");
  assert.equal(
    shimmerGovernor.animationAction(
      animation,
      logo,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { logoShimmerMode: "native" } },
      }),
      true,
    ),
    null,
  );
  action = shimmerGovernor.animationAction(
      animation,
      logo,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { logoShimmerMode: "slow", playbackRate: 0.3 } },
      }),
      true,
    );
  assert.equal(action.type, "rate");
  assert.equal(action.rate, 0.3);
  action = shimmerGovernor.animationAction(
      animation,
      pulse,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { pulseMode: "slow-opacity", playbackRate: 0.25 } },
      }),
      true,
    );
  assert.equal(action.type, "rate");
  assert.equal(action.rate, 0.25);
  action = shimmerGovernor.animationAction(
      animation,
      pulse,
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { pulseMode: "offscreen-only" } },
      }),
      false,
    );
  assert.equal(action.type, "pause");
  assert.equal(
    shimmerGovernor.animationAction(
      animation,
      activePulse,
      configWith({ options: { disableCosmeticShimmer: true } }),
      true,
    ),
    null,
  );
  assert.equal(
    shimmerGovernor.animationAction(animation, new context.HTMLElement("div"), configWith({ options: { disableCosmeticShimmer: true } }), true),
    null,
  );
  assert.equal(shimmerGovernor.metrics().pulsePingCount >= 0, true);
});

test("Low GPU ShimmerGovernor mutation scheduling and scope guards stay bounded", async () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const activeTurn = new context.HTMLElement("div");
  activeTurn.className = "streaming";
  const activeRoot = new context.HTMLElement("span");
  activeRoot.className = "loading-shimmer-pure-text _cadencedShimmer_1bpr9_1";
  const activeSweep = new context.HTMLElement("span");
  activeSweep.className = "_cadencedShimmerSweep_1bpr9_12";
  const activeHighlight = new context.HTMLElement("span");
  activeHighlight.className = "_cadencedShimmerHighlight_1bpr9_35";
  const activePulse = new context.HTMLElement("span");
  activePulse.className = "animate-pulse";
  activeTurn.append(activeRoot, activeSweep, activeHighlight, activePulse);
  context.document.body.appendChild(activeTurn);
  const config = configWith({
    options: { disableCosmeticShimmer: true },
    advanced: { debugDomLayer: { animationScanIntervalMs: 0, idleTimeoutMs: 0 } },
  });

  shimmerGovernor.handleMutations([{ type: "childList" }]);
  shimmerGovernor.config = config;
  assert.equal(shimmerGovernor.canManageKind(activeTurn, null, config), false);
  assert.equal(shimmerGovernor.canManageKind(activeRoot, "thinking-cadenced-root", config), true);
  assert.equal(shimmerGovernor.canManageKind(activeSweep, "thinking-cadenced-sweep", config), true);
  assert.equal(shimmerGovernor.canManageKind(activeHighlight, "thinking-cadenced-highlight", config), true);
  assert.equal(shimmerGovernor.canManageKind(activePulse, "tailwind-pulse", config), false);
  shimmerGovernor.handleMutations([{ type: "childList" }]);
  await delay(30);
  assert.equal(typeof observerBudget.snapshotStats()["shimmer-tagging"].lastDurationMs, "number");

  activeRoot.classList.add("_cadencedShimmerActive_1bpr9_44");
  activeRoot.setAttribute("data-codexpp-low-gpu-shimmer-kind", "thinking-cadenced-root");
  shimmerGovernor.handleMutations([{ type: "attributes", target: activeRoot }]);
  assert.equal(activeRoot.classList.contains("_cadencedShimmerActive_1bpr9_44"), true);

  assert.equal(
    shimmerGovernor.canManageKind(
      activeRoot,
      "thinking-cadenced-root",
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { scope: "non-active-cosmetic" } },
      }),
    ),
    false,
  );
  assert.equal(
    shimmerGovernor.canManageKind(
      activePulse,
      "tailwind-pulse",
      configWith({
        options: { disableCosmeticShimmer: true },
        advanced: { disableCosmeticShimmer: { scope: "all-safe-cosmetic" } },
      }),
    ),
    true,
  );
});

test("Low GPU AnimationController applies shimmer governor rate and null-action restore branches", () => {
  const rateAnimation = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const nativeAnimation = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [rateAnimation, nativeAnimation],
  });
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, observerBudget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, observerBudget);
  const loadingText = new context.HTMLElement("span");
  loadingText.className = "loading-shimmer-pure-text";
  loadingText.rect = { top: 10, left: 0, right: 120, bottom: 30, width: 120, height: 20 };
  loadingText.setAttribute("data-codexpp-low-gpu-shimmer-kind", "loading-text");
  const logo = new context.HTMLElement("span");
  logo.className = "codex-logo-shimmer-overlay";
  logo.rect = { top: 40, left: 0, right: 120, bottom: 60, width: 120, height: 20 };
  logo.setAttribute("data-codexpp-low-gpu-shimmer-kind", "logo-shimmer");
  context.document.body.append(loadingText, logo);
  rateAnimation.effect.target = loadingText;
  nativeAnimation.effect.target = logo;
  const config = configWith({
    options: { disableCosmeticShimmer: true, pauseWhenInactive: true },
    advanced: {
      disableCosmeticShimmer: { loadingTextMode: "slow-background", logoShimmerMode: "native", playbackRate: 0.35 },
      pauseWhenInactive: { unfocusedMode: "slow", unfocusedPlaybackRate: 0.25 },
    },
  });
  context.document.hasFocus = () => false;
  animationController.config = config;
  animationController.options = { ...config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();

  animationController.scan();

  assert.equal(rateAnimation.playbackRate, 0.35);
  assert.equal(nativeAnimation.playbackRate, 1);
  assert.equal(animationController.touched.has(nativeAnimation), false);
});

test("Low GPU SurfaceGovernor update schedules tagging and CSS variants cover alternate tokens", async () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const surfaceGovernor = new internals.SurfaceGovernorController(targets, safety, observerBudget);
  const panel = new context.HTMLElement("div");
  panel.className = "panel shadow-lg transition-all";
  context.document.body.appendChild(panel);
  const config = configWith({
    options: {
      forceOpaqueRendererBackground: true,
      disableCosmeticTransitions: true,
      reduceHeavyShadows: true,
    },
    advanced: {
      forceOpaqueRendererBackground: { scope: "root-and-panels", backgroundToken: "panel" },
      disableCosmeticTransitions: { properties: "all-cosmetic", preserveHoverFeedback: true },
      reduceHeavyShadows: { level: "medium", scope: "all-overlays" },
    },
  });

  surfaceGovernor.update(config);
  await delay(30);

  assert.equal(panel.getAttribute("data-codexpp-low-gpu-opaque-surface"), "true");
  assert.equal(panel.getAttribute("data-codexpp-low-gpu-transition"), "true");
  assert.equal(panel.getAttribute("data-codexpp-low-gpu-shadow"), "true");
  const css = surfaceGovernor.cssFragments(config).map((fragment: { css: string }) => fragment.css).join("\n");
  assert.match(css, /var\(--color-background-panel/);
  assert.doesNotMatch(css, /transition-property: opacity, transform/);
  assert.match(css, /var\(--shadow-xs/);
  assert.equal(surfaceGovernor.isOpaqueSurfaceCandidate(config, "", "background: red", {}), true);
  assert.equal(surfaceGovernor.isShadowCandidate({ advanced: { reduceHeavyShadows: { scope: "popovers" } } }, "dropdown shadow-lg"), true);

  surfaceGovernor.stop();
  assert.equal(panel.getAttribute("data-codexpp-low-gpu-opaque-surface"), null);
});

test("Low GPU surface cleanup skips document scans when no tags were applied", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const surfaceGovernor = new internals.SurfaceGovernorController(targets, safety, observerBudget);

  surfaceGovernor.clearTags();

  assert.equal(context.document.querySelectorAllCalls, 0);
});

test("Low GPU ObserverBudgetController cancels pending work before it mutates stats", async () => {
  const { internals } = loadLowGpuTweak();
  const observerBudget = new internals.ObserverBudgetController();
  let ran = 0;

  observerBudget.schedule(
    "cancelled",
    () => {
      ran += 1;
    },
    { minIntervalMs: 50, timeoutMs: 50 },
  );
  observerBudget.cancel("cancelled");
  await delay(80);

  assert.equal(ran, 0);
  assert.equal(observerBudget.snapshotStats().cancelled, undefined);
});

test("Low GPU ObserverBudgetController runs scheduled work once, records stats, and survives callback errors", async () => {
  const { context, internals } = loadLowGpuTweak();
  const observerBudget = new internals.ObserverBudgetController();
  let ran = 0;
  const originalWarn = console.warn;
  console.warn = () => {};

  try {
    observerBudget.schedule(
      "single",
      () => {
        ran += 1;
      },
      { minIntervalMs: 0, timeoutMs: 20 },
    );
    observerBudget.schedule(
      "single",
      () => {
        ran += 10;
      },
      { minIntervalMs: 0, timeoutMs: 20 },
    );
    observerBudget.schedule(
      "throws",
      () => {
        throw new Error("expected");
      },
      { minIntervalMs: 0, timeoutMs: 20 },
    );
    await delay(40);
  } finally {
    console.warn = originalWarn;
  }

  assert.equal(ran, 1);
  assert.equal(typeof observerBudget.snapshotStats().single.lastDurationMs, "number");
  assert.equal(typeof observerBudget.snapshotStats().throws.lastDurationMs, "number");
  assert.equal(context.window.__codexppLowGpuMotionObserver.single !== undefined, true);
});

test("Low GPU ObserverBudgetController covers timer fallback and idle cancellation branches", async () => {
  const { context, internals } = loadLowGpuTweak();
  const observerBudget = new internals.ObserverBudgetController();
  let ranFallback = 0;
  context.window.requestIdleCallback = undefined;

  observerBudget.schedule(
    "fallback",
    () => {
      ranFallback += 1;
    },
    { minIntervalMs: 0, timeoutMs: 20 },
  );
  await delay(150);
  assert.equal(ranFallback, 1);

  let cancelledIdle = false;
  context.window.requestIdleCallback = () => 777;
  context.window.cancelIdleCallback = (id: number) => {
    if (id === 777) cancelledIdle = true;
  };
  observerBudget.schedule("idle-cancel", () => {}, { minIntervalMs: 0, timeoutMs: 20 });
  await delay(5);
  observerBudget.cancel("idle-cancel");

  assert.equal(cancelledIdle, true);
});

test("Low GPU RuleCompiler orders enabled fragments, ignores disabled fragments, and emits no empty style", () => {
  const { internals } = loadLowGpuTweak();
  const compiler = new internals.RuleCompilerController();

  assert.equal(compiler.compile([{ id: "disabled", enabled: false, css: "a {}", priority: 1 }]), "");

  const css = compiler.compile([
    { id: "late", enabled: true, css: ".late {}", priority: 50 },
    { id: "empty", enabled: true, css: "", priority: 1 },
    { id: "early", enabled: true, css: ".early {}", priority: 10 },
  ]);

  assert.ok(css.indexOf("/* early */") < css.indexOf("/* late */"));
  assert.doesNotMatch(css, /empty/);
});

test("Low GPU scroll viewport-only mode emits honest viewport marker CSS", () => {
  const { internals } = loadLowGpuTweak();
  const safety = new internals.SafetyController(new internals.TargetRegistryController());
  const scrollGovernor = new internals.ScrollGovernorController(safety);
  const config = configWith({
    options: { disableScrollFadeMaskAnimation: true },
    advanced: { disableScrollFadeMaskAnimation: { mode: "viewport-only" } },
  });

  const css = scrollGovernor.cssFragments(config).map((fragment: { css: string }) => fragment.css).join("\n");

  assert.match(
    css,
    /\[class\*="vertical-scroll-fade-mask"\]:not\(\[data-codexpp-low-gpu-scroll-viewport="true"\]\)/,
  );
  assert.match(
    css,
    /\[class\*="horizontal-scroll-fade-mask"\]:not\(\[data-codexpp-low-gpu-scroll-viewport="true"\]\)/,
  );
});

test("Low GPU ScrollGovernor CSS variants cover active-only without hover restore and freeze-all static mode", () => {
  const { internals } = loadLowGpuTweak();
  const safety = new internals.SafetyController(new internals.TargetRegistryController());
  const scrollGovernor = new internals.ScrollGovernorController(safety);
  const activeCss = scrollGovernor
    .cssFragments(
      configWith({
        options: { disableScrollFadeMaskAnimation: true },
        advanced: { disableScrollFadeMaskAnimation: { mode: "active-only", restoreOnHover: false } },
      }),
    )
    .map((fragment: { css: string }) => fragment.css)
    .join("\n");
  const staticCss = scrollGovernor
    .cssFragments(
      configWith({
        options: { disableScrollFadeMaskAnimation: true },
        advanced: { disableScrollFadeMaskAnimation: { mode: "freeze-all" } },
      }),
    )
    .map((fragment: { css: string }) => fragment.css)
    .join("\n");

  assert.match(activeCss, /codexpp-low-gpu-active-scroll-fade/);
  assert.doesNotMatch(activeCss, /:hover/);
  assert.match(staticCss, /animation-timeline: auto/);
});

test("Low GPU ScrollGovernor starts active and viewport tracking and cleans markers on stop", () => {
  const { context, internals } = loadLowGpuTweak();
  const safety = new internals.SafetyController(new internals.TargetRegistryController());
  const scrollGovernor = new internals.ScrollGovernorController(safety);
  const mask = new context.HTMLElement("div");
  mask.className = "vertical-scroll-fade-mask";
  mask.rect = { top: 10, left: 0, right: 100, bottom: 110, width: 100, height: 100 };
  context.document.body.appendChild(mask);
  const activeConfig = configWith({
    options: { activeScrollFadesOnly: true },
  });

  scrollGovernor.update(activeConfig);

  assert.equal(typeof scrollGovernor.activeScrollCleanup, "function");

  scrollGovernor.stop();

  assert.equal(scrollGovernor.activeScrollCleanup, null);

  scrollGovernor.update(
    configWith({
      options: { disableScrollFadeMaskAnimation: true },
      advanced: { disableScrollFadeMaskAnimation: { mode: "viewport-only" } },
    }),
  );

  assert.equal(mask.getAttribute("data-codexpp-low-gpu-scroll-viewport"), "true");

  scrollGovernor.stop();

  assert.equal(mask.getAttribute("data-codexpp-low-gpu-scroll-viewport"), null);
});

test("Low GPU ScrollGovernor activity and viewport observer callbacks toggle markers", async () => {
  const { context, internals } = loadLowGpuTweak();
  const safety = new internals.SafetyController(new internals.TargetRegistryController());
  const scrollGovernor = new internals.ScrollGovernorController(safety);
  const mask = new context.HTMLElement("div");
  mask.className = "vertical-scroll-fade-mask";
  context.document.body.appendChild(mask);
  scrollGovernor.update(
    configWith({
      options: { activeScrollFadesOnly: true, disableScrollFadeMaskAnimation: true },
      advanced: {
        activeScrollFadesOnly: { activeWindowMs: 10 },
        disableScrollFadeMaskAnimation: { mode: "viewport-only" },
      },
    }),
  );

  context.document.dispatchEvent({ type: "pointerover", target: mask });
  await delay(5);

  assert.equal(mask.classList.contains("codexpp-low-gpu-active-scroll-fade"), true);
  await delay(25);
  assert.equal(mask.classList.contains("codexpp-low-gpu-active-scroll-fade"), false);

  scrollGovernor.viewportObserver.callback([{ target: mask, isIntersecting: false, intersectionRatio: 0 }]);
  assert.equal(mask.getAttribute("data-codexpp-low-gpu-scroll-viewport"), null);
  scrollGovernor.viewportObserver.callback([{ target: mask, isIntersecting: true, intersectionRatio: 1 }]);
  assert.equal(mask.getAttribute("data-codexpp-low-gpu-scroll-viewport"), "true");

  scrollGovernor.stop();
});

test("Low GPU content-visibility safety rejects composer, controls, live turns, and accepts large inert rows", () => {
  const { context, internals } = loadLowGpuTweak();
  const composer = new context.HTMLElement("div");
  composer.className = "composer";
  const composerChild = new context.HTMLElement("div");
  composer.appendChild(composerChild);
  const button = new context.HTMLElement("button");
  const liveTurn = new context.HTMLElement("div");
  liveTurn.className = "streaming";
  const inertRow = new context.HTMLElement("div");
  inertRow.className = "thread-row";
  inertRow.rect = { top: 1000, left: 0, right: 240, bottom: 1200, width: 240, height: 200 };
  context.document.body.append(composer, button, liveTurn, inertRow);

  assert.equal(internals.isContentVisibilitySafe(composerChild, configWith()), false);
  assert.equal(internals.isContentVisibilitySafe(button, configWith()), false);
  assert.equal(internals.isContentVisibilitySafe(liveTurn, configWith()), false);
  assert.equal(internals.isContentVisibilitySafe(inertRow, configWith()), true);
});

test("Low GPU StyleController reuses one style tag and removes it when compiled CSS is empty", () => {
  const { context, internals } = loadLowGpuTweak();
  let compiledCss = "body { color: red; }";
  const styleController = new internals.StyleController(
    { compile: () => compiledCss },
    stubGovernor(),
    stubGovernor(),
    stubGovernor(),
    stubGovernor(),
    stubGovernor(),
  );
  const config = configWith();

  styleController.update(config);
  const firstStyle = context.document.getElementById("codexpp-low-gpu-motion-style");
  styleController.update(config);

  assert.ok(firstStyle);
  assert.equal(context.document.getElementById("codexpp-low-gpu-motion-style"), firstStyle);
  assert.equal(context.document.head.children.length, 1);

  compiledCss = "";
  styleController.update(config);

  assert.equal(context.document.getElementById("codexpp-low-gpu-motion-style"), null);
});

test("Low GPU StyleController emits content-visibility CSS only when the experimental option is enabled", () => {
  const { context, internals } = loadLowGpuTweak();
  const styleController = new internals.StyleController(
    new internals.RuleCompilerController(),
    stubGovernor(),
    stubGovernor(),
    stubGovernor(),
    stubGovernor(),
    stubGovernor(),
  );

  styleController.update(configWith());
  assert.equal(context.document.getElementById("codexpp-low-gpu-motion-style"), null);

  styleController.update(
    configWith({
      options: { experimentalContentVisibility: true },
      advanced: { experimentalContentVisibility: { intrinsicSizePx: 220 } },
    }),
  );

  const style = context.document.getElementById("codexpp-low-gpu-motion-style");
  assert.match(style.textContent, /content-visibility: auto/);
  assert.match(style.textContent, /contain-intrinsic-size: auto 220px/);
});

test("Low GPU StyleController compiles every governor fragment with scoped selectors", () => {
  const { context, internals } = loadLowGpuTweak();
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const observerBudget = new internals.ObserverBudgetController();
  const styleController = new internals.StyleController(
    new internals.RuleCompilerController(),
    new internals.ScrollGovernorController(safety),
    new internals.SpinnerGovernorController(targets, safety),
    new internals.CompositorGovernorController(targets, safety, observerBudget),
    new internals.SurfaceGovernorController(targets, safety, observerBudget),
    new internals.ShimmerGovernorController(targets, safety, observerBudget),
  );
  const config = configWith({
    options: {
      disableCssMotion: true,
      disableScrollFadeMask: true,
      staticScrollEdgeGradient: true,
      constrainScrollPaint: true,
      throttleStatusSpinners: true,
      useMacOSSpinner: true,
      disableBackdropBlur: true,
      resetWillChangeHints: true,
      hardStopNonLoaderAnimations: true,
      forceOpaqueRendererBackground: true,
      disableCosmeticShimmer: true,
      staticThinkingRows: true,
      disableCosmeticTransitions: true,
      reduceHeavyShadows: true,
      experimentalContentVisibility: true,
    },
    advanced: {
      useMacOSSpinner: { style: "dot", durationMs: 2100 },
      disableBackdropBlur: { fillToken: "elevated" },
      forceOpaqueRendererBackground: { backgroundToken: "elevated" },
      disableCosmeticShimmer: { loadingTextMode: "static-gradient", pulseMode: "static-opacity" },
      staticThinkingRows: { mode: "subtle-dot" },
      disableCosmeticTransitions: { durationCapMs: 30, preserveHoverFeedback: false },
      reduceHeavyShadows: { level: "flat" },
      experimentalContentVisibility: { intrinsicSizePx: 240 },
    },
  });

  try {
    styleController.update(config);
    const css = context.document.getElementById("codexpp-low-gpu-motion-style").textContent;

    assert.match(css, /scroll\.mask\.remove/);
    assert.match(css, /scroll\.edge\.static-gradient/);
    assert.match(css, /scroll\.paint\.contain/);
    assert.match(css, /spinner\.throttle-css/);
    assert.match(css, /codexpp-low-gpu-pulse-dot/);
    assert.match(css, /compositor\.backdrop\.replace/);
    assert.match(css, /compositor\.will-change\.reset/);
    assert.match(css, /animation\.hard-stop\.tagged/);
    assert.match(css, /surface\.scroll-behavior/);
    assert.match(css, /surface\.opaque-background/);
    assert.match(css, /shimmer\.loading-text/);
    assert.match(css, /shimmer\.pulse-surfaces/);
    assert.match(css, /shimmer\.thinking-row/);
    assert.match(
      new internals.ShimmerGovernorController(
        new internals.TargetRegistryController(),
        new internals.SafetyController(new internals.TargetRegistryController()),
        new internals.ObserverBudgetController(),
      )
        .loadingTextFragments(
          configWith({
            options: { disableCosmeticShimmer: true },
            advanced: { disableCosmeticShimmer: { loadingTextMode: "token-text" } },
          }),
        )[0].css,
      /-webkit-text-fill-color: currentColor/,
    );
    assert.match(css, /surface\.transition-duration/);
    assert.match(css, /transition-property: opacity, transform/);
    assert.match(css, /surface\.shadow-reduce/);
    assert.match(css, /box-shadow: none/);
    assert.match(css, /contain-intrinsic-size: auto 240px/);
    assert.doesNotMatch(css, /\.animate-spin\s*\{/);
  } finally {
    styleController.stop();
  }
});

test("Low GPU UI helper variants render callbacks, badges, values, metrics, and recommendations", () => {
  const { context, internals } = loadLowGpuTweak();
  const schema = internals.ADVANCED_OPTION_SCHEMA.throttleStatusSpinners;
  const chips = internals.summaryChips("throttleStatusSpinners", {
    playbackRate: 0.55,
    minimumVisibleRate: 0.45,
    scope: "codex-loaders-only",
    neverPauseActiveLoader: true,
  });
  assert.ok(chips.includes("0.55x"));
  assert.ok(chips.includes("Codex loaders"));
  assert.ok(chips.includes("Never pause active loader locked"));

  let toggles = 0;
  const disclosure = internals.controllerDisclosure("throttleStatusSpinners", true, () => {
    toggles += 1;
  });
  disclosure.click();
  assert.equal(toggles, 1);
  assert.equal(disclosure.getAttribute("aria-expanded"), "true");

  let switchValue = null;
  const sw = internals.switchControl(false, "Switch", (value: boolean) => {
    switchValue = value;
  });
  sw.click();
  assert.equal(switchValue, true);
  assert.equal(sw.getAttribute("aria-checked"), "true");

  const groups = internals.groupAdvancedEntries(schema);
  assert.equal(groups.length > 0, true);
  assert.equal(internals.inferFieldGroup("", "scanLimit"), "Limits");
  assert.equal(internals.inferRisk("experimentalContentVisibility", "maxNodes"), "experimental");
  assert.equal(internals.controllerTitle("disableBackdropBlur"), "Compositor Shield");
  assert.equal(internals.formatAdvancedValue("playbackRate", schema.playbackRate, 0.5), "0.5x");
  assert.equal(internals.defaultHelperFor({ type: "boolean" }), "Toggle this sub-control without changing the primary switch.");
  assert.equal(internals.riskBadge("safe"), null);
  assert.equal(internals.riskBadge("maximum").textContent, "Maximum");

  let fieldValue = null;
  const enumRow = internals.advancedFieldRow(
    "throttleStatusSpinners",
    "scope",
    schema.scope,
    "codex-loaders-only",
    true,
    true,
    (value: string) => {
      fieldValue = value;
    },
  );
  enumRow.querySelector('[aria-pressed="false"]').click();
  assert.equal(fieldValue !== null, true);
  assert.match(enumRow.style.boxShadow, /inset/);
  assert.equal(enumRow.querySelector('[aria-hidden="false"]').textContent, "Default");

  let resetCount = 0;
  const panel = internals.controllerPanel(
    "throttleStatusSpinners",
    schema,
    {
      playbackRate: 0.55,
      minimumVisibleRate: 0.45,
      scope: "codex-loaders-only",
      neverPauseActiveLoader: true,
    },
    ["scope"],
    true,
    { optionKey: "throttleStatusSpinners", fieldKey: "scope" },
    () => {},
    () => {
      resetCount += 1;
    },
  );
  panel.querySelector("button").click();
  assert.equal(resetCount, 1);

  const metrics = {
    animations: { running: 1, edgeFadeRunning: 2, offscreenContinuous: 3 },
    styles: { maskCount: 4, backdropFilterCount: 5, filterCount: 6, willChangeCount: 7 },
    shimmer: {
      cadencedRoots: 1,
      pulsePingCount: 2,
      configuredOptimizedFrameBudgetFps: 18,
      configuredOptimizedStepCount: 15,
      observedThinkingPlaybackRate: 1,
      thinkingWaapiRateApplied: false,
    },
    mutations: 8,
    observer: { animationScanMs: 9 },
    frameTiming: { valid: true, p95: 42 },
  };
  assert.equal(internals.metricNodes(metrics).length, 14);
  const metricText = (node: any): string => [
    node.textContent || "",
    ...Array.from(node.children || []).map((child) => metricText(child)),
  ].join(" ");
  assert.match(internals.metricNodes(metrics).map((node: any) => metricText(node)).join(" "), /18fps \/ 15 steps/);
  assert.match(internals.metricNodes(metrics).map((node: any) => metricText(node)).join(" "), /Thinking WAAPI/);
  const unobservedMetricText = internals.metricNodes({
    ...metrics,
    shimmer: { ...metrics.shimmer, observedThinkingPlaybackRate: null },
  }).map((node: any) => metricText(node)).join(" ");
  assert.match(unobservedMetricText, /Thinking WAAPI/);
  assert.match(unobservedMetricText, /n\/a/);
  let selected = null;
  const nodes = internals.recommendationNodes(
    [{ action: "Apply this", patch: { option: "throttleStatusSpinners" } }],
    (recommendation: unknown) => {
      selected = recommendation;
    },
  );
  nodes[0].click();
  assert.equal(selected !== null, true);
  assert.equal(internals.recommendationNodes([], null)[0].textContent, "No recommendations from the latest sample.");
  assert.equal(context.document.body.isConnected, true);
});

test("Low GPU shimmer controller UI explains mode effects and mutes irrelevant sub-controls", () => {
  const { internals } = loadLowGpuTweak();
  const schema = internals.ADVANCED_OPTION_SCHEMA.disableCosmeticShimmer;
  const nodeText = (node: any): string => [
    node.textContent || "",
    ...Array.from(node.children || []).map((child) => nodeText(child)),
  ].join(" ");
  let changed = false;

  const cadenceRow = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "thinkingCadenceMode",
    schema.thinkingCadenceMode,
    "optimized-shimmer",
    false,
    false,
    () => {
      changed = true;
    },
    { thinkingCadenceMode: "optimized-shimmer" },
  );
  assert.match(nodeText(cadenceRow), /Keeps Thinking shimmer visible/);
  cadenceRow.querySelector('[aria-pressed="false"]').click();
  assert.equal(changed, true);

  const frameBudgetRow = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "optimizedFrameBudgetFps",
    schema.optimizedFrameBudgetFps,
    18,
    false,
    false,
    () => {},
    { thinkingCadenceMode: "optimized-shimmer", optimizedFrameBudgetFps: 18 },
  );
  assert.equal(frameBudgetRow.getAttribute("data-codexpp-low-gpu-field-active"), "true");
  assert.match(nodeText(frameBudgetRow), /Caps visible Thinking shimmer steps per second/i);

  const inactiveFrameBudgetRow = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "optimizedFrameBudgetFps",
    schema.optimizedFrameBudgetFps,
    18,
    false,
    false,
    () => {
      throw new Error("inactive optimized frame budget should not change");
    },
    { thinkingCadenceMode: "native", optimizedFrameBudgetFps: 18 },
  );
  assert.equal(inactiveFrameBudgetRow.getAttribute("data-codexpp-low-gpu-field-active"), "false");
  assert.match(nodeText(inactiveFrameBudgetRow), /Only used by Optimized shimmer/);
  assert.equal(inactiveFrameBudgetRow.querySelector("button").disabled, true);

  const optimizedSummary = internals.summaryChips(
    "disableCosmeticShimmer",
    {
      thinkingCadenceMode: "optimized-shimmer",
      optimizedFrameBudgetFps: 18,
      optimizedSpeedMultiplier: 1.15,
      loadingTextMode: "static-gradient",
      pulseMode: "static-opacity",
      logoShimmerMode: "native",
    },
  );
  assert.equal(optimizedSummary[0], "Optimized shimmer · 18fps · 1.15x");

  const inactiveRepeat = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "thinkingRepeatMinIntervalMs",
    schema.thinkingRepeatMinIntervalMs,
    5000,
    true,
    false,
    () => {
      throw new Error("inactive repeat interval should not change from the muted slider");
    },
    { thinkingCadenceMode: "single-sweep", thinkingRepeatMinIntervalMs: 5000 },
  );
  assert.equal(inactiveRepeat.getAttribute("data-codexpp-low-gpu-field-active"), "false");
  assert.match(nodeText(inactiveRepeat), /Only used by Slow cadence/);
  assert.equal(inactiveRepeat.querySelector("input").disabled, true);
  assert.equal(inactiveRepeat.querySelector('[aria-hidden="false"]').textContent, "Default");

  const activeRepeat = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "thinkingRepeatMinIntervalMs",
    schema.thinkingRepeatMinIntervalMs,
    12000,
    false,
    false,
    () => {},
    { thinkingCadenceMode: "slow-cadence", thinkingRepeatMinIntervalMs: 12000 },
  );
  assert.equal(activeRepeat.getAttribute("data-codexpp-low-gpu-field-active"), "true");
  assert.match(nodeText(activeRepeat), /minimum time between allowed Thinking shimmer sweeps/i);
  assert.equal(activeRepeat.querySelector("input").disabled, false);

  const optimizedDuration = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "thinkingSweepDurationMs",
    schema.thinkingSweepDurationMs,
    1200,
    false,
    false,
    () => {},
    { thinkingCadenceMode: "optimized-shimmer", thinkingSweepDurationMs: 1200 },
  );
  assert.equal(optimizedDuration.getAttribute("data-codexpp-low-gpu-field-active"), "true");
  assert.match(nodeText(optimizedDuration), /how long each allowed Thinking sweep animation lasts/i);

  const inactiveRate = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "playbackRate",
    schema.playbackRate,
    0.5,
    false,
    false,
    () => {},
    { loadingTextMode: "static-gradient", pulseMode: "static-opacity", logoShimmerMode: "native" },
  );
  assert.match(nodeText(inactiveRate), /Only used by slow shimmer modes/);
  assert.equal(inactiveRate.querySelector("input").disabled, true);

  const activeRate = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "playbackRate",
    schema.playbackRate,
    0.5,
    false,
    false,
    () => {},
    { loadingTextMode: "slow-background", pulseMode: "native", logoShimmerMode: "native" },
  );
  assert.match(nodeText(activeRate), /Changes Web Animation playback rate/);
  assert.equal(activeRate.querySelector("input").disabled, false);

  const defensiveActive = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "defensive",
    {
      type: "number",
      label: "Defensive",
      min: 0,
      max: 1,
      defaultValue: 0,
      activeWhen: () => {
        throw new Error("bad dependency");
      },
      effect: () => "Function effect text",
    },
    0.5,
    false,
    false,
    () => {},
    {},
  );
  assert.equal(defensiveActive.getAttribute("data-codexpp-low-gpu-field-active"), "true");
  assert.match(nodeText(defensiveActive), /Function effect text/);

  const defensiveEffect = internals.advancedFieldRow(
    "disableCosmeticShimmer",
    "defensiveEffect",
    {
      type: "number",
      label: "Defensive effect",
      min: 0,
      max: 1,
      defaultValue: 0,
      effect: () => {
        throw new Error("bad effect");
      },
    },
    0.5,
    false,
    false,
    () => {},
    {},
  );
  assert.doesNotMatch(nodeText(defensiveEffect), /bad effect/);
});

test("Low GPU page/card/row helpers wire profile, advisor, option, summary, and scroll restoration behavior", async () => {
  const { context, internals } = loadLowGpuTweak();
  let selectedProfile = "";
  const profile = internals.profileCard("off", (next: string) => {
    selectedProfile = next;
  });
  profile.querySelector('[aria-pressed="false"]').click();
  assert.notEqual(selectedProfile, "");

  let auditClicked = false;
  const advisor = internals.advisorCard(() => {
    auditClicked = true;
  });
  advisor.panel.auditButton.click();
  assert.equal(auditClicked, true);

  const config = configWith({
    options: { throttleStatusSpinners: true },
  });
  const expanded = new Set(["throttleStatusSpinners"]);
  let primaryChanged = false;
  let advancedChanged = false;
  let resetAdvanced = false;
  let toggled = false;
  const row = internals.controllerRow(
    { key: "throttleStatusSpinners", title: "Spinner", description: "Spinner description" },
    config,
    { expanded, highlighted: { optionKey: "throttleStatusSpinners", fieldKey: "playbackRate" } },
    {
      onPrimaryChange: () => {
        primaryChanged = true;
      },
      onAdvancedChange: () => {
        advancedChanged = true;
      },
      onResetAdvanced: () => {
        resetAdvanced = true;
      },
      onToggleAdvanced: () => {
        toggled = true;
      },
    },
  );
  row.querySelector('[role="switch"]').click();
  row.querySelector('[aria-controls="codexpp-low-gpu-controller-throttleStatusSpinners"]').click();
  row.querySelector('[id="codexpp-low-gpu-controller-throttleStatusSpinners"]').querySelector("button").click();
  row.querySelector("input").dispatchEvent({ type: "change" });
  assert.equal(primaryChanged, true);
  assert.equal(toggled, true);
  assert.equal(resetAdvanced, true);
  assert.equal(advancedChanged, true);
  assert.equal(internals.controllerSummary("throttleStatusSpinners", config.advanced.throttleStatusSpinners, ["scope"], false).children.length > 0, true);

  const group = internals.optionsGroup(
    {
      title: "Test group",
      description: "Desc",
      options: [{ key: "disableCssMotion", title: "Smooth", description: "Smooth desc" }],
    },
    config,
    { expanded: new Set(), highlighted: null },
    () => {},
    () => {},
    () => {},
    () => {},
  );
  assert.equal(group.children.length > 0, true);
  assert.equal(internals.sectionWrap("Title", "Description").children.length, 1);
  assert.match(internals.groupedCard().style.backgroundColor, /color-background-panel/);
  assert.equal(internals.escapeAttributeValue('a"b\\c'), 'a\\"b\\\\c');

  const scroller = new context.HTMLElement("div");
  scroller.computedStyle = { ...defaultComputedStyle(), overflowY: "auto" };
  scroller.scrollHeight = 2000;
  scroller.clientHeight = 200;
  scroller.scrollTop = 300;
  const anchor = new context.HTMLElement("div");
  const option = new context.HTMLElement("div");
  option.setAttribute("data-codexpp-low-gpu-option", "scrollRestoreAnchorOnly");
  option.rect = { top: 100, left: 0, right: 100, bottom: 150, width: 100, height: 50 };
  scroller.appendChild(anchor);
  anchor.appendChild(option);
  context.document.body.appendChild(scroller);
  context.document.activeElement = option;
  const state = internals.captureScrollState(anchor);
  option.rect = { top: 130, left: 0, right: 100, bottom: 180, width: 100, height: 50 };
  internals.restoreScrollState(state);
  await delay(5);
  assert.equal(scroller.scrollTop, 330);
  assert.equal(internals.nearestScrollContainer(anchor), scroller);
});

test("Low GPU default advisor metrics avoid computed-style scans unless deep diagnostics are requested", () => {
  let computedStyleCalls = 0;
  const { context, internals } = loadLowGpuTweak({
    getComputedStyle(element: any) {
      computedStyleCalls += 1;
      return element.computedStyle || defaultComputedStyle();
    },
  });
  const blur = new context.HTMLElement("div");
  blur.className = "blur";
  blur.computedStyle = { ...defaultComputedStyle(), backdropFilter: "blur(12px)" };
  context.document.body.appendChild(blur);

  const cheap = internals.collectMetrics(0, configWith(), {}, { deep: false });
  assert.equal(computedStyleCalls, 0);
  assert.equal(cheap.styles.scannedElements, 0);

  const deep = internals.collectMetrics(0, configWith(), {}, { deep: true });
  assert.ok(computedStyleCalls > 0);
  assert.equal(deep.styles.backdropFilterCount, 1);
});

test("Low GPU diagnostics helpers classify animations, count style summaries, and produce targeted recommendations", () => {
  const animation = createAnimation("running", 1, { iterations: Infinity, duration: 1200 });
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [animation],
  });
  const edge = new context.HTMLElement("div");
  edge.className = "vertical-scroll-fade-mask";
  edge.computedStyle = { ...defaultComputedStyle(), animationName: "edge-fade" };
  context.document.body.appendChild(edge);
  animation.effect.target = edge;

  const summary = internals.collectAnimationSummary({ includeComputedNames: true, includeVisibility: true });
  assert.equal(summary.total, 1);
  assert.equal(summary.running, 1);
  assert.equal(summary.edgeFadeRunning, 1);
  assert.equal(summary.visibleContinuous, 1);
  assert.equal(summary.byName["edge-fade"], 1);

  const markerBlur = new context.HTMLElement("div");
  markerBlur.setAttribute("data-codexpp-low-gpu-blur-surface", "true");
  const markerWillChange = new context.HTMLElement("div");
  markerWillChange.setAttribute("data-codexpp-low-gpu-reset-will-change", "true");
  context.document.body.append(markerBlur, markerWillChange);
  const markerSummary = internals.collectMarkerStyleSummary();
  assert.equal(markerSummary.maskCount, 1);
  assert.equal(markerSummary.backdropFilterCount, 1);
  assert.equal(markerSummary.willChangeCount, 1);

  const computed = new context.HTMLElement("div");
  computed.className = "mask blur filter will-change";
  computed.computedStyle = {
    ...defaultComputedStyle(),
    maskImage: "linear-gradient(red, transparent)",
    backdropFilter: "blur(8px)",
    filter: "brightness(1)",
    willChange: "transform",
  };
  context.document.body.appendChild(computed);
  const styleSummary = internals.collectStyleSummary(configWith(), { computed: true });
  assert.equal(styleSummary.maskCount, 1);
  assert.equal(styleSummary.backdropFilterCount, 1);
  assert.equal(styleSummary.filterCount, 1);
  assert.equal(styleSummary.willChangeCount, 1);

  const recs = internals.recommend({
    animations: { edgeFadeRunning: 1, visibleContinuous: 4 },
    styles: { maskCount: 11, backdropFilterCount: 1 },
    shimmer: { activeCadencedRoots: 1, suppressedCadenceCount: 3, loadingTextCount: 3, pulsePingCount: 2, mcpPulseCount: 1 },
    frameTiming: { valid: true, p95: 40 },
  });
  assert.deepEqual(
    Array.from(recs.map((recommendation: { id: string }) => recommendation.id)),
    [
      "scroll.fade.mode",
      "scroll.active-scrollers",
      "compositor.blur.scope",
      "spinner.playback-rate",
      "shimmer.thinking-cadence",
      "shimmer.loading-text",
      "shimmer.pulse-surfaces",
      "frame.budget",
    ],
  );
  assert.equal(
    recs.find((recommendation: { id: string }) => recommendation.id === "shimmer.thinking-cadence")?.patch.value,
    "optimized-shimmer",
  );
  assert.equal(internals.collectObserverSummary({ "animation-scan": { lastDurationMs: 12 } }).animationScanMs, 12);
  assert.equal(internals.percentile([], 0.95), 0);
  assert.equal(internals.percentile([1, 2, 3], 0.95), 3);
  assert.equal(internals.isContinuousTiming({ iterations: 1, duration: 100 }), false);
  assert.equal(internals.isContinuousTiming({ iterations: "Infinity", duration: 100 }), true);
});

test("Low GPU low-level helpers handle SVG classes, timing failures, computed-style failures, viewport edges, and marker removal", () => {
  const { context, internals } = loadLowGpuTweak({
    getComputedStyle() {
      throw new Error("style unavailable");
    },
  });
  const svgLike = { className: { baseVal: "icon spin" } };
  assert.equal(internals.elementClassText(svgLike), "icon spin");
  assert.equal(internals.elementClassText(null), "");
  const element = new context.HTMLElement("div");
  element.className = "thinking";
  context.document.body.appendChild(element);
  assert.equal(internals.ancestorClassText(element).includes("thinking"), true);
  assert.equal(internals.safeAnimationName(element), "");
  assert.equal(internals.safeComputedStyle(element), null);
  assert.equal(Object.keys(internals.safeTiming({ effect: { getTiming: () => { throw new Error("bad timing"); } } })).length, 0);
  assert.equal(internals.classifyAnimation({ animationName: "spin" }, element), "spinner");
  assert.equal(internals.animationNameFromAnimation({ animationName: 123 }), "");

  const outside = new context.HTMLElement("div");
  outside.rect = { top: -1000, left: 0, right: 0, bottom: -900, width: 0, height: 0 };
  context.document.body.appendChild(outside);
  assert.equal(internals.isNearViewportWithBuffer(outside, 0), false);

  const marker = new context.HTMLElement("div");
  marker.setAttribute("data-codexpp-low-gpu-cv", "true");
  context.document.body.appendChild(marker);
  internals.removeContentVisibilityMarkers();
  assert.equal(marker.getAttribute("data-codexpp-low-gpu-cv"), null);
});

test("Low GPU AdvisorController stops when the page is hidden but debug diagnostics can keep it running", () => {
  const { context, internals } = loadLowGpuTweak();
  const api = createApi();
  const observerBudget = new internals.ObserverBudgetController();
  const advisor = new internals.AdvisorController(api, observerBudget);
  const root = new context.HTMLElement("div");
  context.document.body.appendChild(root);

  try {
    advisor.updateOptions(configWith({ options: { throttleStatusSpinners: true } }));
    advisor.attachPage(root);

    assert.equal(advisor.running, true);

    root.computedStyle = { ...defaultComputedStyle(), display: "none" };
    advisor.syncRunningState();

    assert.equal(advisor.running, false);

    advisor.updateOptions(configWith({ options: { debugDomLayer: true } }));

    assert.equal(advisor.running, true);
  } finally {
    advisor.stop();
  }
});

test("Low GPU AdvisorController manual audit records frame metrics and restores running state", async () => {
  const { context, internals } = loadLowGpuTweak();
  const api = createApi();
  const observerBudget = new internals.ObserverBudgetController();
  const advisor = new internals.AdvisorController(api, observerBudget);
  const root = new context.HTMLElement("div");
  const panel = {
    root,
    status: new context.HTMLElement("div"),
    auditButton: new context.HTMLElement("button"),
    metrics: new context.HTMLElement("div"),
    recommendations: new context.HTMLElement("div"),
  };
  context.document.body.appendChild(root);
  advisor.updateOptions(configWith({ options: { debugDomLayer: true } }));
  advisor.attachPage(root);
  advisor.bindPanel(panel);

  try {
    await advisor.runAudit(1);

    assert.equal(advisor.auditRunning, false);
    assert.equal(advisor.lastMetrics.frameTiming.valid, false);
    assert.equal(advisor.lastMetrics.frameTiming.invalidReason, "insufficient-samples");
    assert.equal(panel.auditButton.disabled, false);
    assert.equal(panel.status.textContent, "Ready");
  } finally {
    advisor.stop();
  }
});

test("Low GPU AdvisorController schedules metrics, logs debug samples, updates interval, and handles hidden-page guards", async () => {
  const { context, internals } = loadLowGpuTweak();
  const logs: unknown[] = [];
  const api = createApi();
  api.log.info = (_message: string, payload: unknown) => logs.push(payload);
  const observerBudget = new internals.ObserverBudgetController();
  const advisor = new internals.AdvisorController(api, observerBudget);
  const root = new context.HTMLElement("div");
  const panel = {
    root,
    status: new context.HTMLElement("div"),
    auditButton: new context.HTMLElement("button"),
    metrics: new context.HTMLElement("div"),
    recommendations: new context.HTMLElement("div"),
  };
  context.document.body.appendChild(root);

  try {
    advisor.updateOptions(
      configWith({
        options: { debugDomLayer: true },
        advanced: { debugDomLayer: { advisorIntervalMs: 1000 } },
      }),
    );
    advisor.attachPage(root);
    advisor.bindPanel(panel);
    advisor.clearPendingMetrics();
    observerBudget.lastRun.set("advisor-metrics", performance.now() - 2000);
    advisor.scheduleMetrics();
    await delay(30);

    assert.equal(logs.length > 0, true);
    assert.equal(advisor.lastMetrics !== null, true);
    assert.equal(panel.metrics.children.length > 0, true);

    advisor.updateOptions(
      configWith({
        options: { debugDomLayer: true },
        advanced: { debugDomLayer: { advisorIntervalMs: 1250 } },
      }),
    );
    assert.equal(advisor.timerIntervalMs, 1250);

    root.computedStyle = { ...defaultComputedStyle(), display: "none" };
    advisor.updateOptions(configWith({ options: { throttleStatusSpinners: true } }));
    advisor.scheduleMetrics();
    assert.equal(advisor.running, false);
  } finally {
    advisor.stop();
  }
});

test("Low GPU frame timing reports hidden, aborted, and insufficient samples with explicit reasons", async () => {
  const hidden = loadLowGpuTweak();
  hidden.context.document.hidden = true;
  hidden.context.document.visibilityState = "hidden";

  const hiddenTiming = await hidden.internals.collectFrameTiming(1);

  assert.equal(hiddenTiming.valid, false);
  assert.equal(hiddenTiming.invalidReason, "page-hidden");

  const aborted = loadLowGpuTweak();
  const abortedTiming = await aborted.internals.collectFrameTiming(30, () => true);

  assert.equal(abortedTiming.valid, false);
  assert.equal(abortedTiming.invalidReason, "audit-aborted");

  const insufficient = loadLowGpuTweak();
  const insufficientTiming = await insufficient.internals.collectFrameTiming(1);

  assert.equal(insufficientTiming.valid, false);
  assert.equal(insufficientTiming.invalidReason, "insufficient-samples");

  const sampled = await insufficient.internals.collectFrameTiming(20);
  assert.equal(sampled.sampleCount > 1, true);
});

test("Low GPU helper fallbacks cover default values, playback-rate assignment, summaries, and titles", () => {
  const { context, internals } = loadLowGpuTweak();

  const animation: any = { playbackRate: 1 };
  internals.setAnimationPlaybackRate(animation, 0.42);
  assert.equal(animation.playbackRate, 0.42);
  assert.equal(internals.getAdvancedValue({}, "throttleStatusSpinners", "playbackRate"), 0.55);
  assert.equal(internals.pageHeader().children[0].textContent, "Low GPU Motion");
  const shimmerScopeSummary = internals.ADVANCED_OPTION_SCHEMA.disableCosmeticShimmer.scope.summary;
  assert.equal(shimmerScopeSummary("non-active-cosmetic"), "Non-active only");
  assert.equal(shimmerScopeSummary("active-thinking-safe"), "Active thinking safe");
  assert.equal(shimmerScopeSummary("all-safe-cosmetic"), "All safe shimmer");

  internals.ADVANCED_OPTION_SCHEMA.__summaryTest = {
    mode: {
      type: "enum",
      defaultValue: "a",
      values: ["a", "b"],
      summary: (value: string) => `summary-${value}`,
    },
  };
  assert.equal(JSON.stringify(internals.summaryChips("__summaryTest", { mode: "b" })), JSON.stringify(["summary-b"]));
  delete internals.ADVANCED_OPTION_SCHEMA.__summaryTest;

  assert.equal(internals.riskBadge("safe"), null);
  assert.equal(internals.riskBadge("strong").textContent, "Strong");
  assert.equal(internals.riskBadge("unknown").textContent, "Safe");
  assert.equal(internals.inferFieldGroup("", "fillToken"), "Replacement");
  assert.equal(internals.inferFieldGroup("", "plainMode"), "Mode");
  assert.equal(internals.controllerTitle("debugDomLayer"), "Render Budget");
  assert.equal(internals.controllerTitle("experimentalContentVisibility"), "Experimental Lab");
  assert.equal(internals.controllerTitle("unknownOption"), "Controller");
  assert.equal(internals.formatAdvancedValue("raw", { type: "custom" }, 12), "12");
  assert.equal(internals.defaultHelperFor({ locked: true }), "Safety value enforced by the tweak.");
  assert.equal(internals.emptyMetrics().frameTiming, undefined);

  const bool = internals.advancedFieldRow(
    "test",
    "enabled",
    { type: "boolean", label: "Enabled", defaultValue: false },
    false,
    false,
    false,
    () => {},
  );
  assert.equal(bool.querySelector('[role="switch"]') !== null, true);

  const locked = internals.advancedFieldRow(
    "test",
    "safe",
    { type: "boolean", label: "Safe", defaultValue: true, locked: true },
    true,
    false,
    false,
    () => {},
  );
  const lockedText = (node: any): string => [
    node.textContent || "",
    ...Array.from(node.children || []).map((child) => lockedText(child)),
  ].join(" ");
  assert.match(lockedText(locked), /locked/);

  const row = internals.controllerPanel("empty", {}, {}, [], true, null, () => {}, () => {});
  context.document.body.appendChild(row);
  assert.equal(row.children.length >= 1, true);
});

test("Low GPU advisor hidden and failure branches stop safely without leaking timers", async () => {
  const { context, internals } = loadLowGpuTweak();
  const api = createApi();
  const budget = new internals.ObserverBudgetController();
  const advisor = new internals.AdvisorController(api, budget);
  const root = new context.HTMLElement("div");
  const { panel } = internals.advisorCard(() => advisor.runAudit(1));
  root.appendChild(panel.root);
  context.document.body.appendChild(root);

  advisor.updateOptions(configWith({ profile: "balanced", options: { throttleStatusSpinners: true } }));
  advisor.bindPanel(panel);
  const mutation = context.MutationObserver.instances.at(-1);
  root.computedStyle = { ...defaultComputedStyle(), display: "none" };
  mutation.callback([{}, {}]);
  advisor.stop();
  assert.equal(advisor.running, false);

  const pendingAdvisor = new internals.AdvisorController(api, budget);
  pendingAdvisor.pendingMetricsIdle = context.window.setTimeout(() => {}, 1000);
  pendingAdvisor.pendingMetricsTimer = context.window.setTimeout(() => {}, 1000);
  pendingAdvisor.clearPendingMetrics();
  assert.equal(pendingAdvisor.pendingMetricsIdle, null);
  assert.equal(pendingAdvisor.pendingMetricsTimer, null);

  advisor.bindPanel(panel);
  panel.root.remove();
  advisor.renderPanel();
  assert.equal(advisor.panel, null);

  const warns: string[] = [];
  const failing = new internals.AdvisorController(
    { ...api, log: { info: () => {}, warn: (...args: any[]) => warns.push(String(args.at(-1))) } },
    budget,
  );
  const { panel: failingPanel } = internals.advisorCard(() => {});
  context.document.body.appendChild(failingPanel.root);
  failing.updateOptions(configWith({ profile: "balanced", options: { throttleStatusSpinners: true } }));
  failing.bindPanel(failingPanel);
  await failing.runAudit(1);
  failing.stop();
  assert.equal(warns.length, 0);
});

test("Low GPU diagnostics and DOM safety fallback branches stay defensive", () => {
  const { context, internals } = loadLowGpuTweak({
    getComputedStyle(element: any) {
      if (element.className === "throws") throw new Error("style failed");
      return element.computedStyle || defaultComputedStyle();
    },
  });

  const throws = new context.HTMLElement("div");
  throws.className = "throws";
  throws.setAttribute("style", "backdrop-filter: blur(4px)");
  context.document.body.appendChild(throws);
  const summary = internals.collectStyleSummary(configWith(), { computed: true });
  assert.equal(summary.scannedElements >= 1, true);

  const offscreen = new context.HTMLElement("div");
  offscreen.className = "animate-pulse";
  offscreen.rect = { top: 2000, left: 0, right: 20, bottom: 2020, width: 20, height: 20 };
  context.document.body.appendChild(offscreen);
  const visible = new context.HTMLElement("div");
  visible.className = "animate-spin";
  visible.rect = { top: 10, left: 0, right: 20, bottom: 30, width: 20, height: 20 };
  context.document.body.appendChild(visible);
  const offscreenAnimation = createAnimation("running", 1, { iterations: Infinity, duration: 1000 });
  offscreenAnimation.effect.target = offscreen;
  const visibleAnimation = createAnimation("running", 1, { iterations: Infinity, duration: 1000 });
  visibleAnimation.effect.target = visible;
  context.document.getAnimations = () => [offscreenAnimation, visibleAnimation];
  const animationSummary = internals.collectAnimationSummary({ includeVisibility: true });
  assert.equal(animationSummary.offscreenContinuous, 1);
  assert.equal(animationSummary.visibleContinuous, 1);

  const svgLike = { className: 42 };
  assert.equal(internals.elementClassText(svgLike), "");

  const button = new context.HTMLElement("button");
  const child = new context.HTMLElement("div");
  child.rect = { top: 0, left: 0, right: 300, bottom: 300, width: 300, height: 300 };
  button.appendChild(child);
  context.document.body.appendChild(button);
  assert.equal(internals.isContentVisibilitySafe(child, configWith()), false);
});

test("Low GPU remaining reachable defensive branches are covered without weakening runtime rules", async () => {
  const { context, internals } = loadLowGpuTweak({
    getComputedStyle(element: any) {
      if (element.className === "style-crash") throw new Error("style crash");
      return element.computedStyle || defaultComputedStyle();
    },
  });
  const targets = new internals.TargetRegistryController();
  const safety = new internals.SafetyController(targets);
  const budget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, safety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, safety, budget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, safety, budget);
  animationController.config = configWith({
    options: { pauseOffscreenContinuousAnimations: true },
    advanced: { pauseOffscreenContinuousAnimations: { viewportBufferPx: 280 } },
  });
  animationController.options = { ...animationController.config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();
  const observed = new context.HTMLElement("div");
  context.document.body.appendChild(observed);
  animationController.observedElements.add(observed);
  animationController.config = configWith({
    options: { pauseOffscreenContinuousAnimations: true },
    advanced: { pauseOffscreenContinuousAnimations: { viewportBufferPx: 600 } },
  });
  animationController.refreshIntersectionObserver();
  assert.equal(context.IntersectionObserver.instances.at(-1).observed.has(observed), true);
  animationController.pendingIdle = context.window.setTimeout(() => {}, 1000);
  animationController.clearPendingSchedule();
  assert.equal(animationController.pendingIdle, null);
  animationController.stop();

  const advisor = new internals.AdvisorController(createApi(), budget);
  const crashRoot = new context.HTMLElement("div");
  crashRoot.className = "style-crash";
  context.document.body.appendChild(crashRoot);
  advisor.attachPage(crashRoot);
  const visibleDespiteStyleFailure = advisor.isPageVisible();
  crashRoot.computedStyle = { ...defaultComputedStyle(), display: "none" };
  advisor.updateOptions(configWith({ profile: "balanced", options: { throttleStatusSpinners: true } }));
  advisor.scheduleMetrics();
  advisor.stop();
  assert.equal(visibleDespiteStyleFailure, true);
  assert.equal(advisor.running, false);

  const thrownLogs: string[] = [];
  const throwingFrame = loadLowGpuTweak({
    requestAnimationFrame() {
      throw new Error("raf failed");
    },
  });
  const throwingAdvisor = new throwingFrame.internals.AdvisorController(
    { ...createApi(), log: { info: () => {}, warn: (...args: any[]) => thrownLogs.push(String(args.at(-1))) } },
    new throwingFrame.internals.ObserverBudgetController(),
  );
  const throwingPanel = throwingFrame.internals.advisorCard(() => {});
  throwingFrame.context.document.body.appendChild(throwingPanel.panel.root);
  throwingAdvisor.updateOptions(configWith({ profile: "balanced", options: { throttleStatusSpinners: true } }));
  throwingAdvisor.bindPanel(throwingPanel.panel);
  await throwingAdvisor.runAudit(1);
  throwingAdvisor.stop();
  assert.match(thrownLogs.join(" "), /raf failed/);

  const intervalAbort = loadLowGpuTweak({
    requestAnimationFrame() {},
  });
  const timing = await intervalAbort.internals.collectFrameTiming(500, () => true);
  assert.equal(timing.invalidReason, "audit-aborted");
});

test("Low GPU spinner pause guard and advisor hidden scheduling guards are explicit", async () => {
  const spinnerAnimation = createAnimation("running", 1, { iterations: Infinity, duration: 1000 });
  const { context, internals } = loadLowGpuTweak({
    getAnimations: () => [spinnerAnimation],
  });
  context.document.hidden = true;
  const spinner = new context.HTMLElement("div");
  spinner.className = "animate-spin";
  spinner.rect = { top: 10, left: 10, right: 30, bottom: 30, width: 20, height: 20 };
  context.document.body.appendChild(spinner);
  spinnerAnimation.effect.target = spinner;
  const permissiveSafety = { canTouch: () => true };
  const targets = new internals.TargetRegistryController();
  const budget = new internals.ObserverBudgetController();
  const spinnerGovernor = new internals.SpinnerGovernorController(targets, permissiveSafety);
  const shimmerGovernor = new internals.ShimmerGovernorController(targets, permissiveSafety, budget);
  const animationController = new internals.AnimationController(createApi(), spinnerGovernor, shimmerGovernor, permissiveSafety, budget);
  animationController.config = configWith({
    options: { pauseWhenInactive: true },
    advanced: {
      pauseWhenInactive: { hiddenMode: "pause" },
      throttleStatusSpinners: { neverPauseActiveLoader: true },
    },
  });
  animationController.options = { ...animationController.config.options };
  animationController.stopped = false;
  animationController.refreshIntersectionObserver();
  animationController.scan();
  assert.equal(spinnerAnimation.playState, "running");
  animationController.stop();

  const hiddenAdvisor = new internals.AdvisorController(createApi(), budget);
  const hiddenCard = internals.advisorCard(() => {});
  const hiddenRoot = new context.HTMLElement("div");
  hiddenRoot.appendChild(hiddenCard.panel.root);
  context.document.body.appendChild(hiddenRoot);
  hiddenRoot.computedStyle = { ...defaultComputedStyle(), display: "none" };
  hiddenAdvisor.config = configWith({ options: { throttleStatusSpinners: true } });
  hiddenAdvisor.options = { ...hiddenAdvisor.config.options };
  hiddenAdvisor.panel = hiddenCard.panel;
  hiddenAdvisor.running = true;
  hiddenAdvisor.scheduleMetrics();
  assert.equal(hiddenAdvisor.running, false);

  const scheduledAdvisor = new internals.AdvisorController(createApi(), new internals.ObserverBudgetController());
  const scheduledCard = internals.advisorCard(() => {});
  const scheduledRoot = new context.HTMLElement("div");
  scheduledRoot.appendChild(scheduledCard.panel.root);
  context.document.body.appendChild(scheduledRoot);
  scheduledAdvisor.config = configWith({
    options: { throttleStatusSpinners: true },
    advanced: { debugDomLayer: { advisorIntervalMs: 0, idleTimeoutMs: 0 } },
  });
  scheduledAdvisor.options = { ...scheduledAdvisor.config.options };
  scheduledAdvisor.panel = scheduledCard.panel;
  scheduledAdvisor.running = true;
  scheduledAdvisor.scheduleMetrics();
  scheduledRoot.computedStyle = { ...defaultComputedStyle(), display: "none" };
  await delay(20);
  assert.equal(scheduledAdvisor.running, false);
});

test("Low GPU CDP audit fails instead of choosing an ambiguous app target", async () => {
  const server = http.createServer((request, response) => {
    if (request.url === "/json") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify([
          {
            id: "first",
            type: "page",
            url: "app://-/index.html?thread=one",
            webSocketDebuggerUrl: "ws://127.0.0.1/devtools/page/first",
          },
          {
            id: "second",
            type: "page",
            url: "app://-/index.html?thread=two",
            webSocketDebuggerUrl: "ws://127.0.0.1/devtools/page/second",
          },
        ]),
      );
      return;
    }
    response.writeHead(404);
    response.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.equal(typeof address, "object");

  try {
    const result = await execFileResult(process.execPath, [
      cdpAuditPath,
      "--port",
      String(address!.port),
      "--target",
      "app://-/index.html",
      "--duration-ms",
      "1",
      "--connect-timeout-ms",
      "500",
      "--command-timeout-ms",
      "500",
    ]);

    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /Ambiguous Codex page targets/);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("Low GPU CDP audit fails clearly when no target matches and redacts available URLs", async () => {
  const server = http.createServer((request, response) => {
    if (request.url === "/json") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify([
          {
            id: "other",
            type: "page",
            url: "app://-/other.html?thread=secret",
            webSocketDebuggerUrl: "ws://127.0.0.1/devtools/page/other",
          },
        ]),
      );
      return;
    }
    response.writeHead(404);
    response.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.equal(typeof address, "object");

  try {
    const result = await execFileResult(process.execPath, [
      cdpAuditPath,
      "--port",
      String(address!.port),
      "--target",
      "app://-/index.html",
      "--duration-ms",
      "1",
      "--connect-timeout-ms",
      "500",
      "--command-timeout-ms",
      "500",
    ]);

    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /No Codex page target matched/);
    assert.match(result.stderr, /app:\/\/-\/other\.html/);
    assert.doesNotMatch(result.stderr, /thread=secret/);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("Low GPU CDP audit times out unanswered CDP commands", async () => {
  const server = createHangingCdpServer([
    {
      id: "only",
      type: "page",
      url: "app://-/index.html",
      webSocketDebuggerUrl: "",
    },
  ]);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.equal(typeof address, "object");
  server.targets[0].webSocketDebuggerUrl = `ws://127.0.0.1:${address!.port}/devtools/page/only`;

  try {
    const result = await execFileResult(process.execPath, [
      cdpAuditPath,
      "--port",
      String(address!.port),
      "--target",
      "only",
      "--duration-ms",
      "1",
      "--connect-timeout-ms",
      "1000",
      "--command-timeout-ms",
      "120",
    ]);

    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /CDP Runtime\.enable timed out after 120ms/);
  } finally {
    server.destroySockets();
    server.close();
    await once(server, "close");
  }
});

test("Low GPU CDP audit redacts page metadata by default", async () => {
  const server = createCdpAuditServer({
    targets: [
      {
        id: "only",
        type: "page",
        url: "app://-/index.html?thread=secret",
        webSocketDebuggerUrl: "",
      },
    ],
    auditPayload: {
      schemaVersion: 1,
      page: {
        url: "redacted",
        title: "redacted",
        userAgent: "redacted",
        metadataRedacted: true,
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.equal(typeof address, "object");
  const wsUrl = `ws://127.0.0.1:${address!.port}/devtools/page/only`;
  server.targets[0].webSocketDebuggerUrl = wsUrl;
  const tmp = mkdtempSync(join(tmpdir(), "codex-low-gpu-test-"));
  const out = join(tmp, "redacted.json");

  try {
    const result = await execFileResult(process.execPath, [
      cdpAuditPath,
      "--port",
      String(address!.port),
      "--target",
      "only",
      "--duration-ms",
      "1",
      "--connect-timeout-ms",
      "1000",
      "--command-timeout-ms",
      "1000",
      "--out",
      out,
    ]);

    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(server.evaluatePayload?.includePageMetadata, false);
    const output = readFileSync(out, "utf8");
    assert.doesNotMatch(output, /secret/);
    assert.match(output, /"metadataRedacted": true/);
  } finally {
    server.destroySockets();
    server.close();
    await once(server, "close");
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("Low GPU CDP audit includes page metadata only when explicitly requested", async () => {
  const server = createCdpAuditServer({
    targets: [
      {
        id: "only",
        type: "page",
        url: "app://-/index.html?thread=secret",
        webSocketDebuggerUrl: "",
      },
    ],
    auditPayload: {
      schemaVersion: 1,
      page: {
        url: "app://-/index.html?thread=secret",
        title: "Project Secret",
        userAgent: "CodexTest",
        metadataRedacted: false,
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.equal(typeof address, "object");
  server.targets[0].webSocketDebuggerUrl = `ws://127.0.0.1:${address!.port}/devtools/page/only`;
  const tmp = mkdtempSync(join(tmpdir(), "codex-low-gpu-test-"));
  const out = join(tmp, "metadata.json");

  try {
    const result = await execFileResult(process.execPath, [
      cdpAuditPath,
      "--port",
      String(address!.port),
      "--target",
      "only",
      "--duration-ms",
      "1",
      "--connect-timeout-ms",
      "1000",
      "--command-timeout-ms",
      "1000",
      "--include-page-metadata",
      "--out",
      out,
    ]);

    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(server.evaluatePayload?.includePageMetadata, true);
    const output = readFileSync(out, "utf8");
    assert.match(output, /thread=secret/);
    assert.match(output, /Project Secret/);
    assert.match(output, /"metadataRedacted": false/);
  } finally {
    server.destroySockets();
    server.close();
    await once(server, "close");
    rmSync(tmp, { recursive: true, force: true });
  }
});

function loadLowGpuTweak(overrides: Partial<Record<string, unknown>> = {}) {
  const source = readFileSync(tweakPath, "utf8");
  const dom = createFakeDom(overrides);
  const module = { exports: {} as Record<string, any> };
  const context = vm.createContext({
    module,
    exports: module.exports,
    console,
    performance,
    ...dom,
    ...overrides,
  });

  vm.runInContext(
    `${source}
module.exports.__test = {
  LowGpuMotionRuntime,
  ADVANCED_OPTION_SCHEMA,
  OptionSchemaController,
  ProfileController,
  TargetRegistryController,
  SafetyController,
  ObserverBudgetController,
  RuleCompilerController,
  AnimationController,
  ScrollGovernorController,
	  SpinnerGovernorController,
	  CompositorGovernorController,
	  SurfaceGovernorController,
	  ShimmerGovernorController,
	  StyleController,
  AdvisorController,
  profileCard,
  advisorCard,
  optionsGroup,
  sectionWrap,
  groupedCard,
  pageHeader,
  captureScrollState,
  restoreScrollState,
  nearestScrollContainer,
  escapeAttributeValue,
  getAdvancedValue,
  setAnimationPlaybackRate,
  controllerRow,
  controllerSummary,
  summaryChips,
  controllerDisclosure,
  switchControl,
  controllerPanel,
  advancedFieldRow,
  segmentedField,
  sliderField,
  riskBadge,
  groupAdvancedEntries,
  inferFieldGroup,
  inferRisk,
  controllerTitle,
  formatAdvancedValue,
  defaultHelperFor,
  metricNodes,
  recommendationNodes,
  collectMetrics,
  collectAnimationSummary,
	  collectStyleSummary,
	  collectShimmerSummary,
	  collectMarkerStyleSummary,
  collectObserverSummary,
  emptyMetrics,
  recommend,
  collectFrameTiming,
  percentile,
  safeTiming,
  isContinuousTiming,
  classifyAnimation,
  animationNameFromAnimation,
  elementClassText,
  ancestorClassText,
  safeAnimationName,
  safeComputedStyle,
  isNearViewportWithBuffer,
  removeContentVisibilityMarkers,
  isContentVisibilitySafe
};`,
    context,
    { filename: tweakPath },
  );

  return { tweak: module.exports, internals: module.exports.__test, context };
}

function createFakeDom(overrides: Partial<Record<string, unknown>> = {}) {
  const elements = new Set<any>();

  class FakeElement {
    tagName: string;
    className = "";
    id = "";
    attributes = new Map<string, string>();
    children: FakeElement[] = [];
    parentElement: FakeElement | null = null;
    isConnected = true;
    textContent = "";
    innerHTML = "";
    disabled = false;
    type = "";
    value = "";
    min = "";
    max = "";
    step = "";
    tabIndex = 0;
    scrollTop = 0;
    scrollLeft = 0;
    scrollHeight = 1200;
    clientHeight = 600;
    scrollWidth = 800;
    clientWidth = 600;
    listeners = new Map<string, Array<(event: any) => void>>();
    style: Record<string, string> = {};
    computedStyle = defaultComputedStyle();
    rect = { top: 0, left: 0, right: 100, bottom: 40, width: 100, height: 40 };
    classList = {
      add: (...names: string[]) => {
        const current = new Set(classList(this));
        for (const name of names) current.add(name);
        this.className = [...current].join(" ");
      },
      remove: (...names: string[]) => {
        const current = new Set(classList(this));
        for (const name of names) current.delete(name);
        this.className = [...current].join(" ");
      },
      contains: (name: string) => classList(this).includes(name),
    };

    constructor(tagName = "div") {
      this.tagName = tagName.toUpperCase();
      elements.add(this);
    }

    appendChild(child: FakeElement) {
      child.parentElement = this;
      child.isConnected = this.isConnected;
      this.children.push(child);
      return child;
    }

    append(...children: FakeElement[]) {
      for (const child of children) this.appendChild(child);
    }

    remove() {
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
      }
      this.parentElement = null;
      this.isConnected = false;
    }

    replaceWith(next: FakeElement) {
      if (!this.parentElement) return;
      const index = this.parentElement.children.indexOf(this);
      if (index >= 0) {
        next.parentElement = this.parentElement;
        next.isConnected = this.parentElement.isConnected;
        this.parentElement.children[index] = next;
      }
      this.parentElement = null;
      this.isConnected = false;
    }

    replaceChildren(...children: FakeElement[]) {
      for (const child of this.children) {
        child.parentElement = null;
        child.isConnected = false;
      }
      this.children = [];
      this.append(...children);
    }

    setAttribute(name: string, value: string) {
      this.attributes.set(name, String(value));
      if (name === "id") this.id = String(value);
    }

    getAttribute(name: string) {
      if (name === "id" && this.id) return this.id;
      return this.attributes.get(name) ?? null;
    }

    removeAttribute(name: string) {
      this.attributes.delete(name);
      if (name === "id") this.id = "";
    }

    contains(target: FakeElement | null) {
      let node = target;
      while (node) {
        if (node === this) return true;
        node = node.parentElement;
      }
      return false;
    }

    closest(selector: string) {
      let node: FakeElement | null = this;
      while (node) {
        if (matchesSelector(node, selector)) return node;
        node = node.parentElement;
      }
      return null;
    }

    matches(selector: string) {
      return matchesSelector(this, selector);
    }

    querySelector(selector: string) {
      return this.querySelectorAll(selector)[0] ?? null;
    }

    querySelectorAll(selector: string) {
      return [...elements].filter((element) => element !== this && this.contains(element) && matchesSelector(element, selector));
    }

    getClientRects() {
      return this.rect.width > 0 && this.rect.height > 0 ? [this.rect] : [];
    }

    getBoundingClientRect() {
      return this.rect;
    }

    addEventListener(type: string, listener: (event: any) => void) {
      const listeners = this.listeners.get(type) || [];
      listeners.push(listener);
      this.listeners.set(type, listeners);
    }

    removeEventListener(type: string, listener: (event: any) => void) {
      const listeners = this.listeners.get(type) || [];
      this.listeners.set(
        type,
        listeners.filter((candidate) => candidate !== listener),
      );
    }

    dispatchEvent(event: any) {
      event.target ||= this;
      event.currentTarget = this;
      event.preventDefault ||= () => {
        event.defaultPrevented = true;
      };
      event.stopPropagation ||= () => {
        event.propagationStopped = true;
      };
      for (const listener of this.listeners.get(event.type) || []) listener(event);
      return event.defaultPrevented !== true;
    }

    click() {
      return this.dispatchEvent({ type: "click" });
    }
  }

  class FakeHTMLElement extends FakeElement {}

  const documentElement = new FakeHTMLElement("html");
  const head = new FakeHTMLElement("head");
  const body = new FakeHTMLElement("body");
  documentElement.append(head, body);

  const document = {
    documentElement,
    head,
    body,
    activeElement: null,
    hidden: false,
    visibilityState: "visible",
    scrollingElement: body,
    querySelectorAllCalls: 0,
    createElement(tagName: string) {
      return new FakeHTMLElement(tagName);
    },
    getElementById(id: string) {
      return [...elements].find((element) => element.isConnected && element.id === id) ?? null;
    },
    querySelector(selector: string) {
      return this.querySelectorAll(selector)[0] ?? null;
    },
    querySelectorAll(selector: string) {
      this.querySelectorAllCalls += 1;
      return [...elements].filter((element) => element.isConnected && matchesSelector(element, selector));
    },
    getAnimations() {
      return typeof overrides.getAnimations === "function" ? overrides.getAnimations() : [];
    },
    listeners: new Map<string, Array<(event: any) => void>>(),
    addEventListener(type: string, listener: (event: any) => void) {
      const listeners = this.listeners.get(type) || [];
      listeners.push(listener);
      this.listeners.set(type, listeners);
    },
    removeEventListener(type: string, listener: (event: any) => void) {
      const listeners = this.listeners.get(type) || [];
      this.listeners.set(
        type,
        listeners.filter((candidate) => candidate !== listener),
      );
    },
    dispatchEvent(event: any) {
      for (const listener of this.listeners.get(event.type) || []) listener(event);
    },
    hasFocus() {
      return true;
    },
  };

  const window = {
    document,
    innerWidth: 1024,
    innerHeight: 768,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame(callback: FrameRequestCallback) {
      return setTimeout(() => callback(performance.now()), 0) as unknown as number;
    },
    cancelAnimationFrame(id: number) {
      clearTimeout(id);
    },
    requestIdleCallback(callback: IdleRequestCallback) {
      return setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 50 }), 0) as unknown as number;
    },
    cancelIdleCallback(id: number) {
      clearTimeout(id);
    },
    addEventListener() {},
    removeEventListener() {},
  };

  class FakeMutationObserver {
    static instances: FakeMutationObserver[] = [];
    callback: (records: any[]) => void;

    constructor(callback: (records: any[]) => void) {
      this.callback = callback;
      FakeMutationObserver.instances.push(this);
    }

    observe() {}
    disconnect() {}
  }

  class FakeIntersectionObserver {
    static instances: FakeIntersectionObserver[] = [];
    callback: (entries: any[]) => void;
    observed = new Set<any>();

    constructor(callback: (entries: any[]) => void) {
      this.callback = callback;
      FakeIntersectionObserver.instances.push(this);
    }

    observe(element: any) {
      this.observed.add(element);
    }

    unobserve(element: any) {
      this.observed.delete(element);
    }

    disconnect() {
      this.observed.clear();
    }
  }

  const getComputedStyle =
    (overrides.getComputedStyle as ((element: any) => Record<string, string>) | undefined) ??
    ((element: any) => element.computedStyle || defaultComputedStyle());

  return {
    window,
    document,
    Element: FakeElement,
    HTMLElement: FakeHTMLElement,
    MutationObserver: FakeMutationObserver,
    IntersectionObserver: FakeIntersectionObserver,
    getComputedStyle,
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  };
}

function matchesSelector(element: any, selector: string): boolean {
  return selector
    .split(",")
    .map((part) => part.trim())
    .some((part) => matchesSelectorPart(element, part));
}

function matchesSelectorPart(element: any, selector: string): boolean {
  if (!selector) return false;
  if (selector === "*") return true;
  if (selector.includes(">")) {
    const [parentSelector, childSelector] = selector.split(">").map((part) => part.trim());
    return matchesSelectorPart(element, childSelector) && !!element.parentElement && matchesSelectorPart(element.parentElement, parentSelector);
  }
  if (selector.startsWith(".")) return classList(element).includes(selector.slice(1));
  if (/^[a-z]+$/i.test(selector)) return element.tagName?.toLowerCase() === selector.toLowerCase();

  const attrContains = selector.match(/^\[([^\]*=]+)\*="([^"]+)"(?: i)?\]$/);
  if (attrContains) {
    const [, attr, value] = attrContains;
    const target = attr === "class" ? element.className : element.getAttribute(attr) ?? "";
    return String(target).toLowerCase().includes(value.toLowerCase());
  }

  const attrEquals = selector.match(/^\[([^=\]]+)="([^"]+)"\]$/);
  if (attrEquals) {
    const [, attr, value] = attrEquals;
    return element.getAttribute(attr) === value;
  }

  const attrExists = selector.match(/^\[([^\]]+)\]$/);
  if (attrExists) return element.getAttribute(attrExists[1]) !== null;

  return false;
}

function classList(element: any) {
  return String(element.className || "").split(/\s+/).filter(Boolean);
}

function defaultComputedStyle() {
  return {
    display: "block",
    visibility: "visible",
    contentVisibility: "visible",
    animationName: "none",
    backdropFilter: "none",
    webkitBackdropFilter: "none",
    filter: "none",
    maskImage: "none",
    webkitMaskImage: "none",
    willChange: "auto",
    overflowY: "visible",
    overflowX: "visible",
  };
}

function createApi(initial: Record<string, unknown> = {}) {
  const values = new Map<string, unknown>(Object.entries(initial));
  let registeredPage: any = null;
  return {
    process: "renderer",
    storage: {
      get(key: string, fallback?: unknown) {
        return values.has(key) ? values.get(key) : fallback;
      },
      set(key: string, value: unknown) {
        values.set(key, value);
      },
    },
    settings: {
      registerPage(page: any) {
        registeredPage = page;
        return {
          unregister() {
            registeredPage = null;
          },
        };
      },
    },
    log: {
      info() {},
      warn() {},
    },
    get registeredPage() {
      return registeredPage;
    },
  };
}

function configWith(overrides: { options?: Record<string, boolean>; advanced?: Record<string, Record<string, unknown>> } = {}) {
  const { internals } = loadLowGpuTweak();
  const api = createApi();
  const schema = new internals.OptionSchemaController();
  return {
    schemaVersion: 3,
    profile: "custom",
    profileRevision: 2,
    options: { ...Object.fromEntries(Object.keys(schema.defaultsAll()).map((key) => [key, false])), ...overrides.options },
    advanced: mergeAdvanced(schema.defaultsAll(), overrides.advanced || {}),
    touched: {},
  };
}

function mergeAdvanced(base: Record<string, Record<string, unknown>>, overrides: Record<string, Record<string, unknown>>) {
  const result: Record<string, Record<string, unknown>> = {};
  for (const [key, value] of Object.entries(base)) {
    result[key] = { ...value, ...(overrides[key] || {}) };
  }
  return result;
}

function stubGovernor() {
  return {
    update() {},
    stop() {},
    cssFragments() {
      return [];
    },
  };
}

function createAnimation(playState: string, playbackRate: number, timing: Record<string, unknown>) {
  return {
    effect: {
      target: null as any,
      getTiming: () => timing,
    },
    playState,
    playbackRate,
    animationName: "",
    pauseCalls: 0,
    playCalls: 0,
    updatePlaybackRate(rate: number) {
      this.playbackRate = rate;
    },
    pause() {
      this.pauseCalls += 1;
      this.playState = "paused";
    },
    play() {
      this.playCalls += 1;
      this.playState = "running";
    },
  };
}

function execFileResult(command: string, args: string[]) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
    execFile(command, args, (error: any, stdout, stderr) => {
      resolve({ code: error?.code ?? 0, stdout, stderr });
    });
  });
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createCdpAuditServer({
  targets,
  auditPayload,
}: {
  targets: Array<Record<string, unknown>>;
  auditPayload: Record<string, unknown>;
}) {
  const server = http.createServer((request, response) => {
    if (request.url === "/json") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(server.targets));
      return;
    }
    response.writeHead(404);
    response.end();
  }) as http.Server & {
    targets: Array<Record<string, unknown>>;
    evaluatePayload?: Record<string, unknown>;
    destroySockets: () => void;
  };

  server.targets = targets;
  const sockets = new Set<import("node:net").Socket>();
  server.destroySockets = () => {
    for (const socket of sockets) socket.destroy();
    sockets.clear();
  };
  server.on("upgrade", (request, socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    const key = request.headers["sec-websocket-key"];
    assert.equal(typeof key, "string");
    const accept = createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "\r\n",
      ].join("\r\n"),
    );

    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      let message;
      while ((message = readClientWebSocketMessage(buffer)) !== null) {
        buffer = buffer.subarray(message.consumed);
        if (message.opcode === 0x8) {
          socket.end();
          continue;
        }
        if (message.opcode !== 0x1) continue;
        const payload = JSON.parse(message.text);
        if (payload.method === "Runtime.evaluate") {
          server.evaluatePayload = runtimeEvaluatePayload(payload.params?.expression);
        }
        const result =
          payload.method === "Runtime.evaluate"
            ? { result: { result: { type: "object", value: auditPayload } } }
            : { result: {} };
        socket.write(webSocketTextFrame(JSON.stringify({ id: payload.id, ...result })));
      }
    });
  });

  return server;
}

function createHangingCdpServer(targets: Array<Record<string, unknown>>) {
  const server = http.createServer((request, response) => {
    if (request.url === "/json") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(server.targets));
      return;
    }
    response.writeHead(404);
    response.end();
  }) as http.Server & {
    targets: Array<Record<string, unknown>>;
    destroySockets: () => void;
  };

  server.targets = targets;
  const sockets = new Set<import("node:net").Socket>();
  server.destroySockets = () => {
    for (const socket of sockets) socket.destroy();
    sockets.clear();
  };
  server.on("upgrade", (request, socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    const key = request.headers["sec-websocket-key"];
    assert.equal(typeof key, "string");
    const accept = createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "\r\n",
      ].join("\r\n"),
    );
  });

  return server;
}

function runtimeEvaluatePayload(expression: string) {
  const match = expression.match(/\)\((\{.*\})\)$/s);
  assert.ok(match, "Runtime.evaluate expression should call pageAuditSource with JSON payload");
  return JSON.parse(match[1]);
}

function readClientWebSocketMessage(buffer: Buffer): { opcode: number; text: string; consumed: number } | null {
  if (buffer.length < 2) return null;
  const opcode = buffer[0] & 0x0f;
  const masked = (buffer[1] & 0x80) !== 0;
  let length = buffer[1] & 0x7f;
  let offset = 2;
  if (length === 126) {
    if (buffer.length < offset + 2) return null;
    length = buffer.readUInt16BE(offset);
    offset += 2;
  } else if (length === 127) {
    if (buffer.length < offset + 8) return null;
    length = Number(buffer.readBigUInt64BE(offset));
    offset += 8;
  }
  const maskOffset = offset;
  if (masked) offset += 4;
  if (buffer.length < offset + length) return null;
  let payload = buffer.subarray(offset, offset + length);
  if (masked) {
    const mask = buffer.subarray(maskOffset, maskOffset + 4);
    payload = Buffer.from(payload);
    for (let index = 0; index < payload.length; index += 1) {
      payload[index] ^= mask[index % 4];
    }
  }
  return { opcode, text: payload.toString("utf8"), consumed: offset + length };
}

function webSocketTextFrame(text: string) {
  const payload = Buffer.from(text);
  if (payload.length >= 126) {
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
    return Buffer.concat([header, payload]);
  }
  const header = Buffer.from([0x81, payload.length]);
  return Buffer.concat([header, payload]);
}
