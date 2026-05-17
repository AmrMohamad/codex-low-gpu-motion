const SCHEMA_VERSION = 3;
const STORAGE_SCHEMA_KEY = "schemaVersion";
const STORAGE_PROFILE_KEY = "profile";
const STORAGE_ADVANCED_KEY = "advanced";
const STORAGE_TOUCHED_KEY = "touched";
const STORAGE_PROFILE_REVISION_KEY = "profileRevision";
const PROFILE_REVISION = 2;
const VISIBLE_OPTIMIZED_THINKING_CADENCE = "optimized-shimmer";
const LEGACY_STATIC_THINKING_CADENCE = "single-sweep";
const LEGACY_ADAPTIVE_KEY = "adaptiveMotionBudget";
const STYLE_ID = "codexpp-low-gpu-motion-style";
const ACTIVE_SCROLL_FADE_CLASS = "codexpp-low-gpu-active-scroll-fade";
const CONTENT_VISIBILITY_ATTR = "data-codexpp-low-gpu-cv";
const BLUR_SURFACE_ATTR = "data-codexpp-low-gpu-blur-surface";
const SPINNER_TARGET_ATTR = "data-codexpp-low-gpu-spinner";
const VIEWPORT_SCROLL_FADE_ATTR = "data-codexpp-low-gpu-scroll-viewport";
const WILL_CHANGE_RESET_ATTR = "data-codexpp-low-gpu-reset-will-change";
const HARD_STOP_ATTR = "data-codexpp-low-gpu-hard-stop";
const SCROLL_BEHAVIOR_ATTR = "data-codexpp-low-gpu-scroll-behavior";
const OPAQUE_SURFACE_ATTR = "data-codexpp-low-gpu-opaque-surface";
const PLACEHOLDER_ATTR = "data-codexpp-low-gpu-placeholder";
const THINKING_ROW_ATTR = "data-codexpp-low-gpu-thinking-row";
const SHIMMER_KIND_ATTR = "data-codexpp-low-gpu-shimmer-kind";
const TRANSITION_TARGET_ATTR = "data-codexpp-low-gpu-transition";
const SHADOW_TARGET_ATTR = "data-codexpp-low-gpu-shadow";
const STORAGE_MISSING = "__codexpp_low_gpu_missing__";
const LOW_GPU_ROOT_TOKENS = `
  :root {
    --codexpp-low-gpu-surface: var(--color-token-bg-primary, Canvas);
    --codexpp-low-gpu-elevated: var(--color-token-bg-elevated, var(--color-token-bg-primary, Canvas));
    --codexpp-low-gpu-input: var(--color-token-bg-secondary, var(--color-token-bg-primary, Canvas));
    --codexpp-low-gpu-muted: color-mix(in srgb, currentColor 10%, transparent);
    --codexpp-low-gpu-edge: color-mix(in srgb, var(--codexpp-low-gpu-surface) 86%, transparent);
  }
`;

const ADVANCED_OPTION_SCHEMA = {
  disableScrollFadeMaskAnimation: {
    mode: {
      label: "Mode",
      type: "enum",
      values: ["freeze-all", "active-only", "viewport-only"],
      labels: {
        "freeze-all": "Freeze all",
        "active-only": "Active only",
        "viewport-only": "Viewport only",
      },
      defaultValue: "active-only",
    },
    restoreOnHover: {
      label: "Restore on hover",
      type: "boolean",
      defaultValue: true,
    },
    restoreOnScrollMs: {
      label: "Restore after scroll",
      type: "number",
      min: 250,
      max: 5000,
      step: 50,
      unit: "ms",
      defaultValue: 1400,
    },
  },
  activeScrollFadesOnly: {
    activeWindowMs: {
      label: "Active window",
      type: "number",
      min: 250,
      max: 5000,
      step: 50,
      unit: "ms",
      defaultValue: 1400,
    },
    maxActiveScrollers: {
      label: "Max active scrollers",
      type: "number",
      min: 1,
      max: 4,
      step: 1,
      defaultValue: 1,
    },
    activationEvents: {
      label: "Activation events",
      type: "enum",
      values: ["pointer-focus-scroll", "pointer-focus", "scroll-only"],
      labels: {
        "pointer-focus-scroll": "Pointer, focus, scroll",
        "pointer-focus": "Pointer and focus",
        "scroll-only": "Scroll only",
      },
      defaultValue: "pointer-focus-scroll",
    },
  },
  staticScrollEdgeGradient: {
    gradientSizePx: {
      label: "Gradient size",
      type: "number",
      min: 8,
      max: 64,
      step: 2,
      unit: "px",
      defaultValue: 18,
    },
  },
  constrainScrollPaint: {
    containMode: {
      label: "Contain mode",
      type: "enum",
      values: ["paint", "content", "layout-paint"],
      labels: {
        paint: "Paint",
        content: "Content",
        "layout-paint": "Layout + paint",
      },
      defaultValue: "paint",
    },
  },
  throttleStatusSpinners: {
    playbackRate: {
      label: "Playback rate",
      type: "number",
      min: 0.25,
      max: 1,
      step: 0.05,
      defaultValue: 0.55,
    },
    minimumVisibleRate: {
      label: "Minimum visible rate",
      type: "number",
      min: 0.25,
      max: 1,
      step: 0.05,
      defaultValue: 0.45,
    },
    scope: {
      label: "Scope",
      type: "enum",
      values: ["all-spinners", "codex-loaders-only", "non-critical-only"],
      labels: {
        "all-spinners": "All spinners",
        "codex-loaders-only": "Codex loaders",
        "non-critical-only": "Non-critical",
      },
      defaultValue: "codex-loaders-only",
    },
    neverPauseActiveLoader: {
      label: "Never pause active loader",
      type: "boolean",
      defaultValue: true,
      locked: true,
    },
  },
  disableCosmeticShimmer: {
    scope: {
      label: "Scope",
      type: "enum",
      group: "Scope",
      risk: "safe",
      values: ["non-active-cosmetic", "active-thinking-safe", "all-safe-cosmetic"],
      labels: {
        "non-active-cosmetic": "Non-active cosmetic",
        "active-thinking-safe": "Active thinking safe",
        "all-safe-cosmetic": "All safe cosmetic",
      },
      defaultValue: "active-thinking-safe",
      summary: (value) =>
        ({
          "non-active-cosmetic": "Non-active only",
          "active-thinking-safe": "Active thinking safe",
          "all-safe-cosmetic": "All safe shimmer",
        })[value],
      effects: {
        "non-active-cosmetic": "Only optimizes inactive cosmetic shimmer and leaves active Thinking surfaces native.",
        "active-thinking-safe": "Allows Thinking shimmer cadence control while still protecting other active-turn motion.",
        "all-safe-cosmetic": "Optimizes every classified safe shimmer surface outside protected UI zones.",
      },
      helper: "Controls which shimmer surfaces can be optimized.",
    },
    playbackRate: {
      label: "Shimmer rate",
      type: "number",
      group: "Timing",
      risk: "safe",
      min: 0.1,
      max: 1,
      step: 0.05,
      defaultValue: 0.35,
      activeWhen: (values) =>
        values.loadingTextMode === "slow-background" ||
        values.pulseMode === "slow-opacity" ||
        values.logoShimmerMode === "slow",
      inactiveHelper: "Only used by slow shimmer modes. Native and static modes ignore this rate.",
      effect: "Changes Web Animation playback rate for shimmer modes that stay animated.",
    },
    thinkingCadenceMode: {
      label: "Thinking cadence",
      type: "enum",
      group: "Thinking Cadence",
      risk: "strong",
      values: ["native", "optimized-shimmer", "single-sweep", "slow-cadence", "static-text", "subtle-dot"],
      labels: {
        native: "Native",
        "optimized-shimmer": "Optimized shimmer",
        "single-sweep": "Single sweep",
        "slow-cadence": "Slow cadence",
        "static-text": "Static text",
        "subtle-dot": "Subtle dot",
      },
      defaultValue: VISIBLE_OPTIMIZED_THINKING_CADENCE,
      summary: (value) =>
        ({
          native: "Thinking native",
          "optimized-shimmer": "Optimized shimmer",
          "single-sweep": "Single sweep",
          "slow-cadence": "Slow cadence",
          "static-text": "Static text",
          "subtle-dot": "Subtle dot",
        })[value],
      effects: {
        native: "Keeps Codex's original timer-driven Thinking shimmer unchanged.",
        "optimized-shimmer": "Keeps Thinking shimmer visible, runs the sweep slightly faster, and caps visible steps using the selected frame budget.",
        "single-sweep": "Shows the first Thinking sweep, then suppresses repeated timer sweeps.",
        "slow-cadence": "Allows a Thinking sweep only after the repeat interval has elapsed.",
        "static-text": "Removes Thinking sweep motion and keeps the status text readable.",
        "subtle-dot": "Removes Thinking sweep motion and adds one low-cost static dot affordance.",
      },
      helper: "Controls Codex's timer-driven Thinking shimmer class toggles.",
    },
    optimizedFrameBudgetFps: {
      label: "Optimized frame budget",
      type: "enum",
      group: "Thinking Cadence",
      risk: "safe",
      values: [12, 18, 24],
      labels: {
        12: "12fps",
        18: "18fps",
        24: "24fps",
      },
      defaultValue: 18,
      activeWhen: (values) => values.thinkingCadenceMode === VISIBLE_OPTIMIZED_THINKING_CADENCE,
      inactiveHelper: "Only used by Optimized shimmer. Native keeps Codex timing; static modes hide sweep motion.",
      effect: "Caps visible Thinking shimmer steps per second without using Web Animations playback rate.",
      helper: "Maximum visible step rate for Optimized shimmer.",
    },
    optimizedSpeedMultiplier: {
      label: "Optimized speed",
      type: "number",
      group: "Thinking Cadence",
      risk: "safe",
      min: 1,
      max: 1.25,
      step: 0.05,
      unit: "x",
      defaultValue: 1.15,
      activeWhen: (values) => values.thinkingCadenceMode === VISIBLE_OPTIMIZED_THINKING_CADENCE,
      inactiveHelper: "Only used by Optimized shimmer. Native keeps Codex timing; static modes hide sweep motion.",
      effect: "Shortens the CSS sweep duration while keeping Web Animations playback rate at 1.",
      helper: "CSS-only speed multiplier for the optimized Thinking sweep.",
    },
    thinkingRepeatMinIntervalMs: {
      label: "Repeat interval",
      type: "number",
      group: "Thinking Cadence",
      risk: "strong",
      min: 4000,
      max: 60000,
      step: 500,
      unit: "ms",
      defaultValue: 12000,
      activeWhen: (values) => values.thinkingCadenceMode === "slow-cadence",
      inactiveHelper: "Only used by Slow cadence. Single sweep does not repeat, and Native uses Codex's own timing.",
      effect: "Sets the minimum time between allowed Thinking shimmer sweeps.",
      helper: "Minimum time between allowed active Thinking sweeps.",
    },
    thinkingSweepDurationMs: {
      label: "Sweep duration",
      type: "number",
      group: "Thinking Cadence",
      risk: "safe",
      min: 600,
      max: 3000,
      step: 100,
      unit: "ms",
      defaultValue: 1000,
      activeWhen: (values) =>
        [VISIBLE_OPTIMIZED_THINKING_CADENCE, "single-sweep", "slow-cadence"].includes(values.thinkingCadenceMode),
      inactiveHelper: "Only used when the tweak allows a sweep. Native keeps Codex duration; static modes hide the sweep.",
      effect: "Sets how long each allowed Thinking sweep animation lasts.",
      helper: "Duration used when the native sweep is allowed to run.",
    },
    thinkingOverlayMode: {
      label: "Overlay",
      type: "enum",
      group: "Thinking Cadence",
      risk: "strong",
      values: ["keep", "hide-highlight", "hide-all"],
      labels: {
        keep: "Keep",
        "hide-highlight": "Hide highlight",
        "hide-all": "Hide all",
      },
      defaultValue: "keep",
      effects: {
        keep: "Keeps Codex's decorative sweep and highlight overlays visible.",
        "hide-highlight": "Hides the highlight overlay but keeps the main sweep/status text.",
        "hide-all": "Hides decorative Thinking overlays while preserving the status text.",
      },
      helper: "Controls the decorative sweep/highlight overlay without hiding status text.",
    },
    loadingTextMode: {
      label: "Loading text",
      type: "enum",
      group: "Loading Text",
      risk: "safe",
      values: ["native", "slow-background", "static-gradient", "token-text"],
      labels: {
        native: "Native",
        "slow-background": "Slow background",
        "static-gradient": "Static gradient",
        "token-text": "Token text",
      },
      defaultValue: "static-gradient",
      summary: (value) =>
        ({
          native: "Text native",
          "slow-background": "Text slow",
          "static-gradient": "Static gradient",
          "token-text": "Token text",
        })[value],
      effects: {
        native: "Keeps loading text shimmer exactly as Codex renders it.",
        "slow-background": "Keeps the loading text shimmer moving, but slows its background animation.",
        "static-gradient": "Freezes the shimmer into a readable static gradient.",
        "token-text": "Removes shimmer styling and paints loading text with the normal token color.",
      },
      helper: "Controls background-position text shimmer surfaces.",
    },
    pulseMode: {
      label: "Pulse surfaces",
      type: "enum",
      group: "Pulse Surfaces",
      risk: "safe",
      values: ["native", "slow-opacity", "static-opacity", "offscreen-only"],
      labels: {
        native: "Native",
        "slow-opacity": "Slow opacity",
        "static-opacity": "Static opacity",
        "offscreen-only": "Offscreen only",
      },
      defaultValue: "static-opacity",
      summary: (value) =>
        ({
          native: "Pulse native",
          "slow-opacity": "Pulse slow",
          "static-opacity": "Pulse static",
          "offscreen-only": "Pulse offscreen",
        })[value],
      effects: {
        native: "Keeps skeleton, ping, and MCP loading pulse animations native.",
        "slow-opacity": "Keeps pulse surfaces animated with a slower opacity cycle.",
        "static-opacity": "Stops pulse animation and leaves a readable static placeholder.",
        "offscreen-only": "Leaves visible pulse surfaces native and lets offscreen animation control handle hidden ones.",
      },
      helper: "Controls skeleton, ping, and MCP loading pulse animations.",
    },
    logoShimmerMode: {
      label: "Logo shimmer",
      type: "enum",
      group: "Brand/Logo",
      risk: "safe",
      values: ["native", "slow", "static"],
      labels: {
        native: "Native",
        slow: "Slow",
        static: "Static",
      },
      defaultValue: "native",
      summary: (value) => `Logo ${value}`,
      effects: {
        native: "Keeps the Codex logo shimmer fully native.",
        slow: "Keeps the logo shimmer visible with slower animation.",
        static: "Freezes the logo shimmer into a static highlight.",
      },
      helper: "Keeps brand polish native unless stronger control is explicitly selected.",
    },
    shimmerScanLimit: {
      label: "Scan limit",
      type: "number",
      group: "Limits",
      risk: "safe",
      min: 50,
      max: 5000,
      step: 50,
      defaultValue: 1000,
      effect: "Limits how many shimmer candidates the controller inspects per scheduled pass.",
      helper: "Maximum shimmer candidate nodes inspected per pass.",
    },
    replacementStyle: {
      label: "Placeholder style",
      type: "enum",
      group: "Replacement",
      risk: "safe",
      values: ["static-muted", "soft-gradient", "text-token"],
      labels: {
        "static-muted": "Static muted",
        "soft-gradient": "Soft gradient",
        "text-token": "Text token",
      },
      defaultValue: "static-muted",
      effects: {
        "static-muted": "Uses a quiet static placeholder treatment.",
        "soft-gradient": "Uses a non-moving soft gradient placeholder.",
        "text-token": "Uses normal token text/color instead of shimmer styling.",
      },
    },
  },
  staticThinkingRows: {
    mode: {
      label: "Thinking style",
      type: "enum",
      group: "Replacement",
      risk: "safe",
      values: ["static-row", "subtle-dot", "no-motion"],
      labels: {
        "static-row": "Static row",
        "subtle-dot": "Subtle dot",
        "no-motion": "No motion",
      },
      defaultValue: "static-row",
      helper: "Controls the visual affordance used for thinking and loading rows.",
    },
    preserveStatusText: {
      label: "Preserve status text",
      type: "boolean",
      group: "Safety",
      risk: "locked",
      defaultValue: true,
      locked: true,
      helper: "Status text remains visible even when motion is reduced.",
    },
  },
  pauseOffscreenContinuousAnimations: {
    viewportBufferPx: {
      label: "Viewport buffer",
      type: "number",
      min: 0,
      max: 1200,
      step: 40,
      unit: "px",
      defaultValue: 280,
    },
    maxObservedTargets: {
      label: "Max observed targets",
      type: "number",
      min: 25,
      max: 1000,
      step: 25,
      defaultValue: 300,
    },
  },
  pauseWhenInactive: {
    hiddenMode: {
      label: "Hidden window",
      type: "enum",
      group: "Mode",
      risk: "safe",
      values: ["pause", "slow"],
      labels: {
        pause: "Pause",
        slow: "Slow",
      },
      defaultValue: "pause",
      helper: "Controls managed motion while the renderer is hidden.",
    },
    unfocusedMode: {
      label: "Unfocused window",
      type: "enum",
      group: "Mode",
      risk: "safe",
      values: ["slow", "unchanged"],
      labels: {
        slow: "Slow",
        unchanged: "Unchanged",
      },
      defaultValue: "slow",
      helper: "Controls visible managed motion when Codex is not focused.",
    },
    unfocusedPlaybackRate: {
      label: "Unfocused rate",
      type: "number",
      group: "Timing",
      risk: "safe",
      min: 0.1,
      max: 1,
      step: 0.05,
      defaultValue: 0.35,
      helper: "Playback rate used when inactive motion is slowed.",
    },
  },
  disableCosmeticTransitions: {
    durationCapMs: {
      label: "Duration cap",
      type: "number",
      group: "Timing",
      risk: "strong",
      min: 0,
      max: 150,
      step: 10,
      unit: "ms",
      defaultValue: 50,
      helper: "Caps cosmetic transition duration without changing layout.",
    },
    properties: {
      label: "Properties",
      type: "enum",
      group: "Scope",
      risk: "strong",
      values: ["opacity-transform", "all-cosmetic"],
      labels: {
        "opacity-transform": "Opacity + transform",
        "all-cosmetic": "All cosmetic",
      },
      defaultValue: "opacity-transform",
      helper: "Limits which transition classes are shortened.",
    },
    preserveHoverFeedback: {
      label: "Preserve hover feedback",
      type: "boolean",
      group: "Safety",
      risk: "safe",
      defaultValue: true,
      helper: "Keeps hover color changes readable while shortening motion.",
    },
  },
  hardStopNonLoaderAnimations: {
    scope: {
      label: "Scope",
      type: "enum",
      group: "Scope",
      risk: "maximum",
      values: ["offscreen-only", "non-loader-visible-too"],
      labels: {
        "offscreen-only": "Offscreen only",
        "non-loader-visible-too": "Visible too",
      },
      defaultValue: "offscreen-only",
      helper: "Controls how aggressively non-loader animations are stopped.",
    },
    allowActiveStreaming: {
      label: "Allow active streaming",
      type: "boolean",
      group: "Safety",
      risk: "locked",
      defaultValue: true,
      locked: true,
      helper: "Active streaming affordances remain protected.",
    },
  },
  disableBackdropBlur: {
    scope: {
      label: "Scope",
      type: "enum",
      values: ["tagged-only", "known-classes", "inline-styles"],
      labels: {
        "tagged-only": "Tagged only",
        "known-classes": "Known classes",
        "inline-styles": "Inline styles",
      },
      defaultValue: "tagged-only",
    },
    fillToken: {
      label: "Fill",
      type: "enum",
      values: ["panel", "elevated", "opaque"],
      labels: {
        panel: "Panel",
        elevated: "Elevated",
        opaque: "Opaque",
      },
      defaultValue: "panel",
    },
    excludeComposer: {
      label: "Exclude composer",
      type: "boolean",
      defaultValue: true,
      locked: true,
    },
    excludeModals: {
      label: "Exclude modals",
      type: "boolean",
      defaultValue: true,
    },
    scanLimit: {
      label: "Scan limit",
      type: "number",
      min: 100,
      max: 5000,
      step: 100,
      defaultValue: 1500,
    },
  },
  forceOpaqueRendererBackground: {
    scope: {
      label: "Scope",
      type: "enum",
      group: "Scope",
      risk: "strong",
      values: ["root-only", "root-and-panels"],
      labels: {
        "root-only": "Root only",
        "root-and-panels": "Root + panels",
      },
      defaultValue: "root-only",
      helper: "Controls how far opaque token backgrounds are applied.",
    },
    backgroundToken: {
      label: "Background",
      type: "enum",
      group: "Mode",
      risk: "strong",
      values: ["primary", "panel", "elevated"],
      labels: {
        primary: "Primary",
        panel: "Panel",
        elevated: "Elevated",
      },
      defaultValue: "primary",
      helper: "Token used for the forced opaque surface.",
    },
    preserveWindowVibrancy: {
      label: "Preserve window vibrancy",
      type: "boolean",
      group: "Safety",
      risk: "locked",
      defaultValue: true,
      locked: true,
      helper: "The tweak stays renderer-only and does not alter native vibrancy.",
    },
  },
  reduceHeavyShadows: {
    level: {
      label: "Reduction level",
      type: "enum",
      group: "Mode",
      risk: "safe",
      values: ["light", "medium", "flat"],
      labels: {
        light: "Light",
        medium: "Medium",
        flat: "Flat",
      },
      defaultValue: "light",
      helper: "Controls how much large shadow layers are simplified.",
    },
    scope: {
      label: "Scope",
      type: "enum",
      group: "Scope",
      risk: "safe",
      values: ["panels", "popovers", "all-overlays"],
      labels: {
        panels: "Panels",
        popovers: "Popovers",
        "all-overlays": "All overlays",
      },
      defaultValue: "panels",
      helper: "Limits shadow reduction to surfaces most likely to be expensive.",
    },
    preserveFocusRing: {
      label: "Preserve focus ring",
      type: "boolean",
      group: "Safety",
      risk: "locked",
      defaultValue: true,
      locked: true,
      helper: "Focus indicators are never flattened by shadow reduction.",
    },
  },
  resetWillChangeHints: {
    scope: {
      label: "Scope",
      type: "enum",
      group: "Scope",
      risk: "strong",
      values: ["stale-only", "all-non-loader"],
      labels: {
        "stale-only": "Stale only",
        "all-non-loader": "All non-loader",
      },
      defaultValue: "stale-only",
      helper: "Controls how aggressively promoted layers are reset.",
    },
    preserveActiveLoaders: {
      label: "Preserve active loaders",
      type: "boolean",
      group: "Safety",
      risk: "locked",
      defaultValue: true,
      locked: true,
      helper: "Spinner transform hints stay intact for active loaders.",
    },
  },
  useMacOSSpinner: {
    style: {
      label: "Spinner style",
      type: "enum",
      group: "Replacement",
      risk: "safe",
      values: ["ring", "segmented", "dot"],
      labels: {
        ring: "Ring",
        segmented: "Segmented",
        dot: "Dot",
      },
      defaultValue: "ring",
      helper: "CSS-only spinner replacement style.",
    },
    durationMs: {
      label: "Duration",
      type: "number",
      group: "Timing",
      risk: "safe",
      min: 900,
      max: 2600,
      step: 100,
      unit: "ms",
      defaultValue: 1800,
      helper: "Rotation duration for the replacement spinner.",
    },
    replaceOnlyCodexSpinners: {
      label: "Codex spinners only",
      type: "boolean",
      group: "Safety",
      risk: "locked",
      defaultValue: true,
      locked: true,
      helper: "Replacement stays scoped to tagged Codex spinner targets.",
    },
  },
  debugDomLayer: {
    advisorIntervalMs: {
      label: "Advisor interval",
      type: "number",
      min: 1000,
      max: 10000,
      step: 250,
      unit: "ms",
      defaultValue: 2500,
    },
    animationScanIntervalMs: {
      label: "Animation scan interval",
      type: "number",
      min: 500,
      max: 10000,
      step: 250,
      unit: "ms",
      defaultValue: 2000,
    },
    maxStyleScanNodes: {
      label: "Style scan nodes",
      type: "number",
      min: 250,
      max: 5000,
      step: 250,
      defaultValue: 2500,
    },
    idleTimeoutMs: {
      label: "Idle timeout",
      type: "number",
      min: 250,
      max: 3000,
      step: 50,
      unit: "ms",
      defaultValue: 700,
    },
  },
  experimentalContentVisibility: {
    maxNodes: {
      label: "Max nodes",
      type: "number",
      min: 20,
      max: 500,
      step: 20,
      defaultValue: 100,
    },
    minHeight: {
      label: "Minimum height",
      type: "number",
      min: 40,
      max: 400,
      step: 20,
      unit: "px",
      defaultValue: 80,
    },
    intrinsicSizePx: {
      label: "Intrinsic size",
      type: "number",
      min: 80,
      max: 600,
      step: 20,
      unit: "px",
      defaultValue: 160,
    },
    excludeComposer: {
      label: "Exclude composer",
      type: "boolean",
      defaultValue: true,
      locked: true,
    },
    excludeSettings: {
      label: "Exclude settings",
      type: "boolean",
      defaultValue: true,
      locked: true,
    },
    excludeLiveTurn: {
      label: "Exclude live turn",
      type: "boolean",
      defaultValue: true,
      locked: true,
    },
  },
};

const PROFILE_DEFINITIONS = [
  {
    id: "off",
    title: "Off",
    description: "No renderer changes.",
    options: {},
  },
  {
    id: "balanced",
    title: "Balanced",
    description: "Freeze wasteful timelines while keeping the Codex feel.",
    options: {
      disableScrollFadeMaskAnimation: true,
      throttleStatusSpinners: true,
      pauseOffscreenContinuousAnimations: true,
      disableCosmeticShimmer: true,
      reduceHeavyShadows: true,
    },
  },
  {
    id: "maximum",
    title: "Maximum",
    description: "Aggressive manual mode for high GPU sessions.",
    options: {
      disableCssMotion: true,
      disableScrollFadeMaskAnimation: true,
      disableScrollFadeMask: true,
      staticScrollEdgeGradient: true,
      throttleStatusSpinners: true,
      pauseOffscreenContinuousAnimations: true,
      pauseWhenInactive: true,
      disableCosmeticShimmer: true,
      disableCosmeticTransitions: true,
      reduceHeavyShadows: true,
      resetWillChangeHints: true,
      hardStopNonLoaderAnimations: true,
      useMacOSSpinner: true,
    },
  },
  {
    id: "custom",
    title: "Custom",
    description: "Use the switches below.",
    options: {},
  },
];

const OPTION_GROUPS = [
  {
    id: "scroll",
    title: "Scroll",
    description: "Controls for scroll fade masks and scroll-linked paint work.",
    options: [
      {
        key: "disableCssMotion",
        title: "Disable smooth scrolling",
        description:
          "Stops browser smooth-scroll behavior only. Status spinners and streaming indicators can keep animating.",
      },
      {
        key: "disableScrollFadeMaskAnimation",
        title: "Static scroll fades",
        description:
          "Keeps scroll fade masks visible but removes their scroll-linked edge-fade animation timeline.",
      },
      {
        key: "activeScrollFadesOnly",
        title: "Active scroll fades only",
        description:
          "Keeps fade animation available for the hovered, focused, or recently scrolled container and freezes the rest.",
      },
      {
        key: "disableScrollFadeMask",
        title: "Remove scroll masks",
        description:
          "Fully removes scroll edge masks. This is an aggressive manual control for sessions where masks dominate GPU work.",
      },
      {
        key: "staticScrollEdgeGradient",
        title: "Static scroll-edge gradient",
        description:
          "Uses a non-animated token-colored edge gradient when scroll masks are removed.",
      },
      {
        key: "constrainScrollPaint",
        title: "Constrain scroll paint",
        description:
          "Adds paint containment to scroll-fade containers so repaint work is less likely to spill outside them.",
      },
    ],
  },
  {
    id: "animation",
    title: "Animation",
    description: "Controls for continuous CSS and Web Animations timelines.",
    options: [
      {
        key: "throttleStatusSpinners",
        title: "Slow visible spinners",
        description:
          "Keeps active loaders visible and uses Web Animations playback rate plus CSS duration to lower frame pressure.",
      },
      {
        key: "pauseOffscreenContinuousAnimations",
        title: "Pause offscreen continuous animations",
        description:
          "Uses IntersectionObserver with a viewport buffer to pause continuous animations outside the visible area.",
      },
      {
        key: "pauseWhenInactive",
        title: "Pause motion when Codex is inactive",
        description:
          "Pauses managed continuous animations while Codex is hidden and slows visible motion while unfocused.",
      },
      {
        key: "disableCosmeticShimmer",
        title: "Static shimmer and pulse",
        description:
          "Replaces non-essential shimmer, pulse, ping, and skeleton animations with static readable placeholders.",
      },
      {
        key: "staticThinkingRows",
        title: "Static thinking/loading rows",
        description:
          "Makes thinking and loading placeholder rows readable without shimmer movement.",
      },
      {
        key: "disableCosmeticTransitions",
        title: "Disable cosmetic transitions",
        description:
          "Removes hover, fade, and transform transition duration while preserving functional loader state.",
      },
      {
        key: "hardStopNonLoaderAnimations",
        title: "Hard stop non-loader animations",
        description:
          "Aggressive mode: pauses or stops non-loader continuous animations. Use only after Balanced is not enough.",
      },
    ],
  },
  {
    id: "compositor",
    title: "Compositor",
    description: "Controls for surfaces that commonly create expensive compositor work.",
    options: [
      {
        key: "disableBackdropBlur",
        title: "Replace backdrop blur",
        description:
          "Removes backdrop-filter surfaces and fills them with Codex token backgrounds to avoid transparency holes.",
      },
      {
        key: "forceOpaqueRendererBackground",
        title: "Force opaque web background",
        description:
          "Paints the renderer root with token backgrounds. Leave off unless transparent-window compositing remains high.",
      },
      {
        key: "reduceHeavyShadows",
        title: "Reduce heavy shadows",
        description:
          "Simplifies large shadow utility classes on panels, menus, and overlays.",
      },
      {
        key: "resetWillChangeHints",
        title: "Reset stale will-change",
        description:
          "Prevents stale promoted layers from staying allocated, while keeping active loader transform hints.",
      },
      {
        key: "experimentalContentVisibility",
        title: "Experimental content visibility",
        description:
          "Manual-only: applies content-visibility to conservative offscreen scroll children, never composer, settings, dialogs, controls, focus, or live surfaces.",
      },
    ],
  },
  {
    id: "replacement",
    title: "Replacement UI",
    description: "CSS-only replacements. No React component replacement and no Codex bundle patching.",
    options: [
      {
        key: "useMacOSSpinner",
        title: "Optimized CSS spinner",
        description:
          "Replaces Codex web spinners with a lower-pressure CSS-only indeterminate spinner.",
      },
    ],
  },
  {
    id: "diagnostics",
    title: "Diagnostics",
    description: "Measurements and advisor logging. These are inactive unless enabled or the page is open.",
    options: [
      {
        key: "debugDomLayer",
        title: "Log DOM performance diagnostics",
        description:
          "Logs animation, mask, mutation, and frame-budget diagnostics to the Codex++ preload log.",
      },
    ],
  },
];

const OPTIONS = OPTION_GROUPS.flatMap((group) => group.options);
const OPTION_KEYS = OPTIONS.map((option) => option.key);
const PROFILES = new Map(PROFILE_DEFINITIONS.map((profile) => [profile.id, profile]));

let runtime = null;

module.exports = {
  start(api) {
    if (api.process !== "renderer") return;
    runtime?.stop();
    runtime = new LowGpuMotionRuntime(api);
    runtime.start();
  },

  stop() {
    runtime?.stop();
    runtime = null;
  },
};

class LowGpuMotionRuntime {
  constructor(api) {
    this.api = api;
    this.optionSchemaController = new OptionSchemaController();
    this.targetRegistryController = new TargetRegistryController();
    this.safetyController = new SafetyController(this.targetRegistryController);
    this.observerBudgetController = new ObserverBudgetController();
    this.ruleCompilerController = new RuleCompilerController();
    this.scrollGovernorController = new ScrollGovernorController(this.safetyController);
    this.spinnerGovernorController = new SpinnerGovernorController(this.targetRegistryController, this.safetyController);
    this.compositorGovernorController = new CompositorGovernorController(
      this.targetRegistryController,
      this.safetyController,
      this.observerBudgetController
    );
    this.surfaceGovernorController = new SurfaceGovernorController(
      this.targetRegistryController,
      this.safetyController,
      this.observerBudgetController
    );
    this.shimmerGovernorController = new ShimmerGovernorController(
      this.targetRegistryController,
      this.safetyController,
      this.observerBudgetController
    );
    this.profileController = new ProfileController(api, this.optionSchemaController);
    this.styleController = new StyleController(
      this.ruleCompilerController,
      this.scrollGovernorController,
      this.spinnerGovernorController,
      this.compositorGovernorController,
      this.surfaceGovernorController,
      this.shimmerGovernorController
    );
    this.animationController = new AnimationController(
      api,
      this.spinnerGovernorController,
      this.shimmerGovernorController,
      this.safetyController,
      this.observerBudgetController
    );
    this.advisorController = new AdvisorController(
      api,
      this.observerBudgetController,
      (recommendation) => this.focusAdvancedRecommendation(recommendation)
    );
    this.pageHandle = null;
    this.settingsRoot = null;
    this.expandedControllers = new Set();
    this.highlightedAdvancedField = null;
  }

  start() {
    this.profileController.migrate();
    this.pageHandle = this.api.settings.registerPage({
      id: "main",
      title: "Low GPU Motion",
      description: "Reduce Codex app animation and compositor work.",
      iconSvg:
        '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" class="icon-sm inline-block align-middle" aria-hidden="true"><path d="M4 6.5h12M4 10h12M4 13.5h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M7 4.75v3.5M13 8.25v3.5M8.5 11.75v3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
      render: (root) => {
        this.settingsRoot = root;
        this.renderSettings();
      },
    });

    this.apply();
    this.api.log.info("low GPU motion v2 started", this.profileController.readConfig());
  }

  stop() {
    this.pageHandle?.unregister?.();
    this.pageHandle = null;
    this.settingsRoot = null;
    delete window.__codexppLowGpuMotion;
    delete window.__codexppLowGpuMotionObserver;
    this.advisorController.stop();
    this.animationController.stop();
    this.observerBudgetController.cancelAll();
    this.styleController.stop();
  }

  apply() {
    const config = this.profileController.readConfig();
    this.applyConfig(config);
  }

  applyConfig(config) {
    window.__codexppLowGpuMotion = summarizeConfigForDiagnostics(config);
    this.styleController.update(config);
    this.animationController.update(config);
    this.advisorController.updateOptions(config);
  }

  updateDiagnosticsOnly(config) {
    window.__codexppLowGpuMotion = summarizeConfigForDiagnostics(config);
  }

  setProfile(profile) {
    this.profileController.setProfile(profile);
    this.apply();
    this.renderSettings();
  }

  setOption(key, value) {
    this.profileController.setOption(key, value);
    this.apply();
    this.patchSettingsForOption(key, { updateProfile: true });
  }

  setAdvancedOption(optionKey, advancedKey, value) {
    this.profileController.setAdvancedOption(optionKey, advancedKey, value);
    const config = this.profileController.readConfig();
    if (this.shouldApplyRuntimeForAdvancedChange(optionKey, config)) {
      this.applyConfig(config);
    } else {
      this.updateDiagnosticsOnly(config);
    }
    this.patchSettingsForOption(optionKey, { updateProfile: true });
  }

  resetAdvancedOption(optionKey) {
    this.profileController.resetAdvancedOption(optionKey);
    const config = this.profileController.readConfig();
    if (this.shouldApplyRuntimeForAdvancedChange(optionKey, config)) {
      this.applyConfig(config);
    } else {
      this.updateDiagnosticsOnly(config);
    }
    this.patchSettingsForOption(optionKey, { updateProfile: true });
  }

  shouldApplyRuntimeForAdvancedChange(optionKey, config) {
    if (config.options[optionKey] === true) return true;
    if (optionKey === "debugDomLayer") {
      return config.profile !== "off" || Object.values(config.options).some(Boolean);
    }
    if (optionKey === "pauseOffscreenContinuousAnimations") {
      return (
        config.options.disableScrollFadeMaskAnimation === true &&
        config.advanced.disableScrollFadeMaskAnimation.mode === "viewport-only"
      );
    }
    return false;
  }

  toggleController(optionKey) {
    if (this.expandedControllers.has(optionKey)) {
      this.expandedControllers.delete(optionKey);
      if (this.highlightedAdvancedField?.optionKey === optionKey) this.highlightedAdvancedField = null;
    } else {
      this.expandedControllers.add(optionKey);
    }
    this.patchSettingsForOption(optionKey, { updateProfile: false });
  }

  focusAdvancedRecommendation(recommendation) {
    const optionKey = recommendation?.patch?.option;
    if (!optionKey || !ADVANCED_OPTION_SCHEMA[optionKey]) return;
    this.expandedControllers.add(optionKey);
    this.highlightedAdvancedField = {
      optionKey,
      fieldKey: recommendation.patch.advancedKey || null,
    };
    this.patchSettingsForOption(optionKey, { updateProfile: false });
  }

  renderSettings() {
    const root = this.settingsRoot;
    if (!root?.isConnected) return;

    const config = this.profileController.readConfig();
    const scrollState = captureScrollState(root);
    root.replaceChildren();
    root.appendChild(pageHeader());
    root.appendChild(profileCard(config.profile, (profile) => this.setProfile(profile)));
    const advisor = advisorCard(() => this.advisorController.runAudit(30000));
    root.appendChild(advisor.section);

    for (const group of OPTION_GROUPS) {
      root.appendChild(
        optionsGroup(
          group,
          config,
          {
            expanded: this.expandedControllers,
            highlighted: this.highlightedAdvancedField,
          },
          (key, value) => this.setOption(key, value),
          (optionKey, advancedKey, value) => this.setAdvancedOption(optionKey, advancedKey, value),
          (optionKey) => this.resetAdvancedOption(optionKey),
          (optionKey) => this.toggleController(optionKey)
        )
      );
    }

    this.advisorController.attachPage(root);
    this.advisorController.bindPanel(advisor.panel);
    restoreScrollState(scrollState);
  }

  patchSettingsForOption(optionKey, { updateProfile }) {
    const root = this.settingsRoot;
    if (!root?.isConnected) return;
    const option = OPTIONS.find((candidate) => candidate.key === optionKey);
    const currentRow = root.querySelector(`[data-codexpp-low-gpu-option="${escapeAttributeValue(optionKey)}"]`);
    if (!option || !currentRow) {
      this.renderSettings();
      return;
    }

    const config = this.profileController.readConfig();
    const scrollState = captureScrollState(root);
    if (updateProfile) {
      this.patchProfileCard(config);
    }
    currentRow.replaceWith(this.createOptionRow(option, config));
    restoreScrollState(scrollState);
  }

  patchProfileCard(config) {
    const currentProfile = this.settingsRoot?.querySelector("[data-codexpp-low-gpu-profile]");
    if (!currentProfile) return;
    currentProfile.replaceWith(profileCard(config.profile, (profile) => this.setProfile(profile)));
  }

  createOptionRow(option, config) {
    return controllerRow(
      option,
      config,
      {
        expanded: this.expandedControllers,
        highlighted: this.highlightedAdvancedField,
      },
      {
        onPrimaryChange: (value) => this.setOption(option.key, value),
        onAdvancedChange: (advancedKey, value) => this.setAdvancedOption(option.key, advancedKey, value),
        onResetAdvanced: () => this.resetAdvancedOption(option.key),
        onToggleAdvanced: () => this.toggleController(option.key),
      }
    );
  }
}

class OptionSchemaController {
  readAdvanced(api) {
    return this.sanitizeAll(api.storage.get(STORAGE_ADVANCED_KEY, {}));
  }

  readTouched(api) {
    const stored = api.storage.get(STORAGE_TOUCHED_KEY, {});
    const touched = {};
    for (const optionKey of Object.keys(ADVANCED_OPTION_SCHEMA)) {
      const values = Array.isArray(stored?.[optionKey]) ? stored[optionKey] : [];
      touched[optionKey] = values.filter((key) => key in ADVANCED_OPTION_SCHEMA[optionKey]);
    }
    return touched;
  }

  defaultsFor(optionKey) {
    const schema = ADVANCED_OPTION_SCHEMA[optionKey] || {};
    const values = {};
    for (const [key, definition] of Object.entries(schema)) {
      values[key] = definition.defaultValue;
    }
    return values;
  }

  defaultsAll() {
    const values = {};
    for (const optionKey of Object.keys(ADVANCED_OPTION_SCHEMA)) {
      values[optionKey] = this.defaultsFor(optionKey);
    }
    return values;
  }

  sanitizeAll(stored) {
    const advanced = {};
    for (const [optionKey, schema] of Object.entries(ADVANCED_OPTION_SCHEMA)) {
      advanced[optionKey] = {};
      for (const [key, definition] of Object.entries(schema)) {
        advanced[optionKey][key] = this.sanitizeValue(definition, stored?.[optionKey]?.[key]);
      }
    }
    return advanced;
  }

  sanitizeValue(definition, value) {
    if (definition.locked) return definition.defaultValue;
    if (definition.type === "number") return clampNumber(value, definition.min, definition.max, definition.defaultValue);
    if (definition.type === "enum") return definition.values.includes(value) ? value : definition.defaultValue;
    if (definition.type === "boolean") return value === true;
    return definition.defaultValue;
  }

  setValue(api, optionKey, advancedKey, value) {
    const definition = ADVANCED_OPTION_SCHEMA[optionKey]?.[advancedKey];
    if (!definition) return;
    const advanced = this.readAdvanced(api);
    const touched = this.readTouched(api);
    advanced[optionKey][advancedKey] = this.sanitizeValue(definition, value);
    if (!definition.locked) {
      touched[optionKey] = Array.from(new Set([...(touched[optionKey] || []), advancedKey]));
    }
    api.storage.set(STORAGE_ADVANCED_KEY, advanced);
    api.storage.set(STORAGE_TOUCHED_KEY, touched);
  }

  resetOption(api, optionKey) {
    if (!ADVANCED_OPTION_SCHEMA[optionKey]) return;
    const advanced = this.readAdvanced(api);
    const touched = this.readTouched(api);
    advanced[optionKey] = this.defaultsFor(optionKey);
    touched[optionKey] = [];
    api.storage.set(STORAGE_ADVANCED_KEY, advanced);
    api.storage.set(STORAGE_TOUCHED_KEY, touched);
  }
}

class ProfileController {
  constructor(api, schemaController) {
    this.api = api;
    this.schemaController = schemaController;
  }

  migrate() {
    const schema = Number(this.api.storage.get(STORAGE_SCHEMA_KEY, 0)) || 0;
    if (schema >= SCHEMA_VERSION) {
      const profile = this.api.storage.get(STORAGE_PROFILE_KEY, "off");
      if (!PROFILES.has(profile)) this.setProfile("off");
      this.persistSanitizedAdvanced();
      return;
    }

    const hasLegacyOption = OPTION_KEYS.some((key) => hasStoredValue(this.api, key));
    const hasLegacyAdaptive = hasStoredValue(this.api, LEGACY_ADAPTIVE_KEY);
    const legacyAdaptive = this.api.storage.get(LEGACY_ADAPTIVE_KEY, false) === true;

    this.api.storage.set(STORAGE_SCHEMA_KEY, SCHEMA_VERSION);
    this.api.storage.set(STORAGE_PROFILE_REVISION_KEY, PROFILE_REVISION);
    this.api.storage.set(STORAGE_PROFILE_KEY, hasLegacyOption || hasLegacyAdaptive ? "custom" : "off");
    this.persistSanitizedAdvanced();

    if (legacyAdaptive) {
      setIfMissing(this.api, "disableScrollFadeMaskAnimation", true);
      setIfMissing(this.api, "throttleStatusSpinners", true);
      setIfMissing(this.api, "pauseOffscreenContinuousAnimations", true);
    }
  }

  readConfig() {
    const profile = this.readProfile();
    const base = profileOptions(profile);
    const options = {};
    for (const key of OPTION_KEYS) {
      options[key] = this.api.storage.get(key, base[key] === true) === true;
    }
    const storedAdvanced = this.schemaController.readAdvanced(this.api);
    return {
      schemaVersion: SCHEMA_VERSION,
      profile,
      profileRevision: this.api.storage.get(STORAGE_PROFILE_REVISION_KEY, PROFILE_REVISION),
      options,
      advanced: profile === "custom" ? storedAdvanced : this.schemaController.defaultsAll(),
      touched: this.schemaController.readTouched(this.api),
    };
  }

  readProfile() {
    const stored = this.api.storage.get(STORAGE_PROFILE_KEY, "off");
    return PROFILES.has(stored) ? stored : "off";
  }

  setProfile(profile) {
    const safeProfile = PROFILES.has(profile) ? profile : "off";
    this.api.storage.set(STORAGE_SCHEMA_KEY, SCHEMA_VERSION);
    this.api.storage.set(STORAGE_PROFILE_KEY, safeProfile);
    if (safeProfile === "custom") return;
    const options = profileOptions(safeProfile);
    for (const key of OPTION_KEYS) {
      this.api.storage.set(key, options[key] === true);
    }
  }

  setOption(key, value) {
    if (!OPTION_KEYS.includes(key)) return;
    this.api.storage.set(STORAGE_SCHEMA_KEY, SCHEMA_VERSION);
    this.api.storage.set(STORAGE_PROFILE_KEY, "custom");
    this.api.storage.set(key, value === true);
  }

  setAdvancedOption(optionKey, advancedKey, value) {
    this.api.storage.set(STORAGE_SCHEMA_KEY, SCHEMA_VERSION);
    this.api.storage.set(STORAGE_PROFILE_KEY, "custom");
    this.schemaController.setValue(this.api, optionKey, advancedKey, value);
  }

  resetAdvancedOption(optionKey) {
    this.api.storage.set(STORAGE_SCHEMA_KEY, SCHEMA_VERSION);
    this.api.storage.set(STORAGE_PROFILE_KEY, "custom");
    this.schemaController.resetOption(this.api, optionKey);
  }

  persistSanitizedAdvanced() {
    const advanced = this.schemaController.readAdvanced(this.api);
    const touched = this.schemaController.readTouched(this.api);
    this.applyRevisionedAdvancedDefaults(advanced, touched);
    this.api.storage.set(STORAGE_ADVANCED_KEY, advanced);
    this.api.storage.set(STORAGE_TOUCHED_KEY, touched);
    this.api.storage.set(STORAGE_PROFILE_REVISION_KEY, PROFILE_REVISION);
  }

  applyRevisionedAdvancedDefaults(advanced, touched) {
    const shimmerTouched = new Set(touched.disableCosmeticShimmer || []);
    const shimmer = advanced.disableCosmeticShimmer;
    if (
      shimmer &&
      !shimmerTouched.has("thinkingCadenceMode") &&
      shimmer.thinkingCadenceMode === LEGACY_STATIC_THINKING_CADENCE
    ) {
      shimmer.thinkingCadenceMode = VISIBLE_OPTIMIZED_THINKING_CADENCE;
    }
  }
}

class TargetRegistryController {
  classify(element) {
    if (!(element instanceof Element)) return {};
    const combined = ancestorClassText(element).toLowerCase();
    return {
      composer: combined.includes("composer"),
      settings: combined.includes("settings"),
      sidebar: combined.includes("sidebar"),
      dialog: combined.includes("dialog") || combined.includes("modal"),
      menu: combined.includes("popover") || combined.includes("dropdown") || combined.includes("menu"),
      activeTurn: combined.includes("stream") || combined.includes("thinking"),
      spinner: combined.includes("animate-spin") || combined.includes("spin"),
      scrollMask:
        combined.includes("scroll-fade-mask") ||
        combined.includes("vertical-scroll-fade-mask") ||
        combined.includes("horizontal-scroll-fade-mask"),
      shimmer: combined.includes("shimmer") || combined.includes("pulse") || combined.includes("skeleton"),
      blurSurface: combined.includes("backdrop") || combined.includes("blur"),
    };
  }
}

class SafetyController {
  constructor(targets) {
    this.targets = targets;
  }

  canTouch(element, operation) {
    if (!(element instanceof Element)) return false;
    if (!element.isConnected) return false;
    if (element.contains(document.activeElement)) return false;
    const zone = this.targets.classify(element);
    if (operation === "measure") return true;
    if (zone.composer || zone.settings || zone.dialog || zone.menu) return false;
    if (
      zone.activeTurn &&
      ["placeholder", "thinking-row", "transition", "shadow", "force-opaque", "pause-animation", "throttle-animation"].includes(operation)
    ) {
      return false;
    }
    if (operation === "content-visibility" && zone.activeTurn) return false;
    if (operation === "pause-animation" && zone.spinner && isNearViewport(element)) return false;
    if (operation === "force-opaque" && zone.composer) return false;
    return true;
  }
}

class ObserverBudgetController {
  constructor() {
    this.pending = new Map();
    this.lastRun = new Map();
    this.stats = new Map();
  }

  schedule(id, callback, options = {}) {
    const minIntervalMs = options.minIntervalMs ?? 2000;
    const timeoutMs = options.timeoutMs ?? 700;
    if (this.pending.has(id)) return;
    const elapsed = performance.now() - (this.lastRun.get(id) || 0);
    const wait = Math.max(0, minIntervalMs - elapsed);
    const timer = window.setTimeout(() => {
      this.pending.delete(id);
      const run = () => {
        const started = performance.now();
        this.pending.delete(id);
        this.lastRun.set(id, started);
        try {
          callback();
        } catch (error) {
          console.warn("[codex++ low gpu] scheduled task failed", id, error);
        } finally {
          this.stats.set(id, { lastDurationMs: performance.now() - started, ranAt: new Date().toISOString() });
          window.__codexppLowGpuMotionObserver = this.snapshotStats();
        }
      };
      if (typeof window.requestIdleCallback === "function") {
        const idleId = window.requestIdleCallback(run, { timeout: timeoutMs });
        this.pending.set(id, { type: "idle", id: idleId });
      } else {
        const fallbackTimer = window.setTimeout(run, 120);
        this.pending.set(id, { type: "timer", id: fallbackTimer });
      }
    }, wait);
    this.pending.set(id, { type: "timer", id: timer });
  }

  cancel(id) {
    const pending = this.pending.get(id);
    if (!pending) return;
    if (pending.type === "idle" && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(pending.id);
    } else {
      window.clearTimeout(pending.id);
    }
    this.pending.delete(id);
  }

  cancelAll() {
    for (const id of [...this.pending.keys()]) this.cancel(id);
  }

  snapshotStats() {
    return Object.fromEntries(this.stats.entries());
  }
}

class RuleCompilerController {
  compile(fragments) {
    const enabled = fragments.filter((fragment) => fragment?.enabled && fragment.css).sort((a, b) => a.priority - b.priority);
    if (enabled.length === 0) return "";
    return [
      LOW_GPU_ROOT_TOKENS,
      ...enabled.map((fragment) => `/* ${fragment.id} */\n${fragment.css}`),
    ].join("\n");
  }
}

class ScrollGovernorController {
  constructor(safety) {
    this.safety = safety;
    this.activeScrollCleanup = null;
    this.viewportObserver = null;
    this.viewportScrollFades = new Set();
  }

  update(config) {
    this.stop();
    const staticActive =
      config.options.disableScrollFadeMaskAnimation &&
      config.advanced.disableScrollFadeMaskAnimation.mode === "active-only";
    const viewportOnly =
      config.options.disableScrollFadeMaskAnimation &&
      config.advanced.disableScrollFadeMaskAnimation.mode === "viewport-only";
    if (config.options.activeScrollFadesOnly || staticActive) {
      this.startActiveScrollTracking(config, config.options.activeScrollFadesOnly ? "active-option" : "static-scroll");
    }
    if (viewportOnly) {
      this.startViewportScrollTracking(config);
    }
  }

  stop() {
    this.activeScrollCleanup?.();
    this.activeScrollCleanup = null;
    this.viewportObserver?.disconnect();
    this.viewportObserver = null;
    for (const element of this.viewportScrollFades) {
      element.removeAttribute?.(VIEWPORT_SCROLL_FADE_ATTR);
    }
    this.viewportScrollFades.clear();
  }

  cssFragments(config) {
    const fragments = [];
    const selector = this.scrollFadeSelector(config);
    const fadeMode = config.advanced.disableScrollFadeMaskAnimation.mode;
    const restoreOnHover = config.advanced.disableScrollFadeMaskAnimation.restoreOnHover;
    const activeSelector = restoreOnHover
      ? this.withSelectorSuffix(selector, `:not(:hover):not(:focus-within):not(.${ACTIVE_SCROLL_FADE_CLASS})`)
      : this.withSelectorSuffix(selector, `:not(.${ACTIVE_SCROLL_FADE_CLASS})`);

    if (config.options.disableScrollFadeMask) {
      fragments.push({
        id: "scroll.mask.remove",
        priority: 20,
        risk: "medium",
        enabled: true,
        css: `
          ${selector} {
            mask-image: none !important;
            -webkit-mask-image: none !important;
          }
        `,
      });
    } else if (config.options.disableScrollFadeMaskAnimation && fadeMode === "viewport-only") {
      fragments.push({
        id: "scroll.fade.viewport-only",
        priority: 20,
        risk: "low",
        enabled: true,
        css: `
          ${this.withSelectorSuffix(selector, `:not([${VIEWPORT_SCROLL_FADE_ATTR}="true"])`)} {
            animation: none !important;
            animation-timeline: auto !important;
          }
        `,
      });
    } else if (config.options.activeScrollFadesOnly || (config.options.disableScrollFadeMaskAnimation && fadeMode === "active-only")) {
      fragments.push({
        id: "scroll.fade.active-only",
        priority: 20,
        risk: "low",
        enabled: true,
        css: `
          ${activeSelector} {
            animation: none !important;
            animation-timeline: auto !important;
          }
        `,
      });
    } else if (config.options.disableScrollFadeMaskAnimation) {
      fragments.push({
        id: "scroll.fade.static",
        priority: 20,
        risk: "low",
        enabled: true,
        css: `
          ${selector} {
            animation: none !important;
            animation-timeline: auto !important;
          }
        `,
      });
    }

    if (config.options.staticScrollEdgeGradient) {
      const gradientSizePx = config.advanced.staticScrollEdgeGradient.gradientSizePx;
      fragments.push({
        id: "scroll.edge.static-gradient",
        priority: 25,
        risk: "low",
        enabled: true,
        css: `
          ${selector} {
            background-image:
              linear-gradient(to bottom, var(--codexpp-low-gpu-edge), transparent ${gradientSizePx}px),
              linear-gradient(to top, var(--codexpp-low-gpu-edge), transparent ${gradientSizePx}px) !important;
            background-position: top, bottom !important;
            background-repeat: no-repeat !important;
            background-size: 100% ${gradientSizePx}px, 100% ${gradientSizePx}px !important;
          }
        `,
      });
    }

    if (config.options.constrainScrollPaint) {
      const containMode = config.advanced.constrainScrollPaint.containMode;
      const containValue = containMode === "layout-paint" ? "layout paint" : containMode;
      fragments.push({
        id: "scroll.paint.contain",
        priority: 30,
        risk: "medium",
        enabled: true,
        css: `
          ${selector} {
            contain: ${containValue} !important;
          }
        `,
      });
    }
    return fragments;
  }

  scrollFadeSelector() {
    return '[class*="vertical-scroll-fade-mask"], [class*="horizontal-scroll-fade-mask"]';
  }

  withSelectorSuffix(selector, suffix) {
    return selector
      .split(",")
      .map((part) => `${part.trim()}${suffix}`)
      .join(", ");
  }

  startActiveScrollTracking(config, source) {
    const active = [];
    const maxActive = config.advanced.activeScrollFadesOnly.maxActiveScrollers;
    let clearTimer = null;
    let pendingActivityTarget = null;
    let activityFrame = null;
    const restoreOnScrollMs =
      source === "active-option"
        ? config.advanced.activeScrollFadesOnly.activeWindowMs
        : config.advanced.disableScrollFadeMaskAnimation.restoreOnScrollMs;

    const setActive = (element) => {
      if (!(element instanceof Element)) return;
      if (!active.includes(element)) active.unshift(element);
      while (active.length > maxActive) active.pop()?.classList.remove(ACTIVE_SCROLL_FADE_CLASS);
      for (const node of active) node.classList.add(ACTIVE_SCROLL_FADE_CLASS);
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        for (const node of active) node.classList.remove(ACTIVE_SCROLL_FADE_CLASS);
        active.length = 0;
      }, restoreOnScrollMs);
    };

    const scrollFadeFrom = (target) =>
      target instanceof Element
        ? target.closest('[class*="vertical-scroll-fade-mask"], [class*="horizontal-scroll-fade-mask"]')
        : null;

    const onActivity = (event) => {
      pendingActivityTarget = event.target;
      if (activityFrame !== null) return;
      activityFrame = window.requestAnimationFrame(() => {
        activityFrame = null;
        const scrollFade = scrollFadeFrom(pendingActivityTarget);
        pendingActivityTarget = null;
        if (scrollFade) setActive(scrollFade);
      });
    };

    const activation = config.advanced.activeScrollFadesOnly.activationEvents;
    if (activation !== "scroll-only") {
      document.addEventListener("pointerover", onActivity, true);
      document.addEventListener("focusin", onActivity, true);
    }
    if (activation !== "pointer-focus") {
      document.addEventListener("scroll", onActivity, true);
    }

    this.activeScrollCleanup = () => {
      document.removeEventListener("pointerover", onActivity, true);
      document.removeEventListener("focusin", onActivity, true);
      document.removeEventListener("scroll", onActivity, true);
      if (activityFrame !== null) window.cancelAnimationFrame(activityFrame);
      activityFrame = null;
      pendingActivityTarget = null;
      if (clearTimer) window.clearTimeout(clearTimer);
      for (const node of active) node.classList.remove(ACTIVE_SCROLL_FADE_CLASS);
      active.length = 0;
    };
  }

  startViewportScrollTracking(config) {
    const selector = this.scrollFadeSelector(config);
    const nodes = [...document.querySelectorAll(selector)].slice(
      0,
      getAdvancedValue(config, "debugDomLayer", "maxStyleScanNodes")
    );
    this.viewportObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!(entry.target instanceof Element)) continue;
          const visible = entry.isIntersecting || entry.intersectionRatio > 0;
          if (visible) entry.target.setAttribute(VIEWPORT_SCROLL_FADE_ATTR, "true");
          else entry.target.removeAttribute(VIEWPORT_SCROLL_FADE_ATTR);
        }
      },
      {
        root: null,
        rootMargin: `${getAdvancedValue(config, "pauseOffscreenContinuousAnimations", "viewportBufferPx")}px`,
        threshold: 0,
      }
    );
    for (const node of nodes) {
      if (!(node instanceof Element)) continue;
      this.viewportScrollFades.add(node);
      if (isNearViewportWithBuffer(node, getAdvancedValue(config, "pauseOffscreenContinuousAnimations", "viewportBufferPx"))) {
        node.setAttribute(VIEWPORT_SCROLL_FADE_ATTR, "true");
      }
      this.viewportObserver.observe(node);
    }
  }
}

class SpinnerGovernorController {
  constructor(targets, safety) {
    this.targets = targets;
    this.safety = safety;
    this.spinnerElements = new Set();
    this.hasTagged = false;
  }

  update(config) {
    this.clearSpinnerTags();
    if (!config.options.throttleStatusSpinners && !config.options.useMacOSSpinner) return;
    const candidates = [...document.querySelectorAll('.animate-spin, [class*="animate-spin"]')].slice(
      0,
      getAdvancedValue(config, "debugDomLayer", "maxStyleScanNodes")
    );
    for (const element of candidates) {
      this.tagIfManaged(element, config);
    }
  }

  stop() {
    this.clearSpinnerTags(true);
  }

  tagIfManaged(element, config) {
    if (!(element instanceof Element)) return false;
    if (!this.safety.canTouch(element, "throttle-spinner")) return false;
    if (!this.matchesScope(element, config.advanced.throttleStatusSpinners.scope)) return false;
    element.setAttribute(SPINNER_TARGET_ATTR, "true");
    this.spinnerElements.add(element);
    this.hasTagged = true;
    return true;
  }

  clearSpinnerTags(forceDocumentSweep = false) {
    if (!forceDocumentSweep && !this.hasTagged && this.spinnerElements.size === 0) return;
    const targets = new Set([...this.spinnerElements]);
    if (forceDocumentSweep || this.hasTagged) {
      for (const element of document.querySelectorAll(`[${SPINNER_TARGET_ATTR}]`)) targets.add(element);
    }
    for (const element of targets) element.removeAttribute?.(SPINNER_TARGET_ATTR);
    this.spinnerElements.clear();
    this.hasTagged = false;
  }

  cssFragments(config) {
    const advanced = config.advanced.throttleStatusSpinners;
    const durationMs = Math.round(1000 / Math.max(0.25, advanced.playbackRate));
    const replacement = config.advanced.useMacOSSpinner;
    const replacementDurationMs = replacement.durationMs;
    const selector = `[${SPINNER_TARGET_ATTR}="true"]`;
    const fragments = [];
    if (config.options.throttleStatusSpinners) {
      fragments.push({
        id: "spinner.throttle-css",
        priority: 40,
        risk: "low",
        enabled: true,
        css: `
          ${selector} {
            animation-duration: ${durationMs}ms !important;
            animation-timing-function: linear !important;
            transform-origin: center center !important;
          }
        `,
      });
    }
    if (config.options.useMacOSSpinner) {
      const spinnerCss =
        replacement.style === "dot"
          ? `
	          ${selector} {
	            width: 0.65em !important;
	            height: 0.65em !important;
	            min-width: 0.65em !important;
	            min-height: 0.65em !important;
	            border-radius: 9999px !important;
	            border: 0 !important;
	            background: currentColor !important;
	            opacity: 0.72 !important;
	            transform-origin: center center !important;
	            animation-name: codexpp-low-gpu-pulse-dot !important;
	            animation-duration: ${replacementDurationMs}ms !important;
	            animation-timing-function: ease-in-out !important;
	          }
	        `
	          : `
	          ${selector} {
	            box-sizing: border-box !important;
	            display: inline-block !important;
	            border: 2px solid color-mix(in srgb, currentColor ${replacement.style === "segmented" ? "12%" : "22%"}, transparent) !important;
	            border-top-color: currentColor !important;
	            border-right-color: ${replacement.style === "segmented" ? "currentColor" : "color-mix(in srgb, currentColor 22%, transparent)"} !important;
	            border-radius: 9999px !important;
	            background: transparent !important;
	            transform-origin: center center !important;
	            animation-name: codexpp-low-gpu-spin !important;
	            animation-duration: ${replacementDurationMs}ms !important;
	            animation-timing-function: linear !important;
	          }
	        `;
      fragments.push({
        id: "spinner.replacement",
        priority: 45,
        risk: "medium",
        enabled: true,
        css: `
	          @keyframes codexpp-low-gpu-spin {
	            to { transform: rotate(360deg); }
	          }

	          @keyframes codexpp-low-gpu-pulse-dot {
	            0%, 100% { opacity: 0.45; transform: scale(0.88); }
	            50% { opacity: 0.9; transform: scale(1); }
	          }

	          ${spinnerCss}

	          ${selector} > * {
	            visibility: hidden !important;
	          }
	        `,
      });
    }
    return fragments;
  }

  apply(animation, target, config, kind, visible = null) {
    if (!config.options.throttleStatusSpinners || kind !== "spinner") return false;
    if (!this.tagIfManaged(target, config)) return false;
    const advanced = config.advanced.throttleStatusSpinners;
    const visibleEnough = typeof visible === "boolean" ? visible : isNearViewport(target);
    const rate = visibleEnough
      ? Math.max(advanced.minimumVisibleRate, advanced.playbackRate)
      : advanced.playbackRate;
    setAnimationPlaybackRate(animation, rate);
    return true;
  }

  matchesScope(target, scope) {
    if (scope === "all-spinners") return true;
    const zone = this.targets.classify(target);
    if (scope === "non-critical-only") {
      return !zone.activeTurn && !isNearViewport(target);
    }
    return zone.spinner;
  }
}

class CompositorGovernorController {
  constructor(targets, safety, observerBudget) {
    this.targets = targets;
    this.safety = safety;
    this.observerBudget = observerBudget;
    this.blurSurfaceElements = new Set();
    this.willChangeElements = new Set();
    this.hardStopElements = new Set();
    this.scanGeneration = 0;
    this.hasTagged = false;
  }

  update(config) {
    this.scanGeneration += 1;
    this.observerBudget.cancel("compositor-tagging");
    this.clearTags();
    if (!config.options.disableBackdropBlur && !config.options.resetWillChangeHints && !config.options.hardStopNonLoaderAnimations) return;
    const generation = this.scanGeneration;
    this.observerBudget.schedule(
      "compositor-tagging",
      () => {
        if (generation !== this.scanGeneration) return;
        this.tagSurfaces(config);
      },
      {
        minIntervalMs: 0,
        timeoutMs: getAdvancedValue(config, "debugDomLayer", "idleTimeoutMs"),
      }
    );
  }

  stop() {
    this.scanGeneration += 1;
    this.observerBudget.cancel("compositor-tagging");
    this.clearTags(true);
  }

  tagSurfaces(config) {
    const advanced = config.advanced.disableBackdropBlur;
    const scanLimit = Math.min(advanced.scanLimit, getAdvancedValue(config, "debugDomLayer", "maxStyleScanNodes"));
    const selector = this.candidateSelector(config);
    if (!selector) return;
    const candidates = [...document.querySelectorAll(selector)].slice(0, scanLimit);
    for (const element of candidates) {
      if (!(element instanceof HTMLElement)) continue;
      if (element === document.body || element === document.documentElement) continue;
      if (!this.safety.canTouch(element, "measure")) continue;

      const inlineStyle = element.getAttribute("style")?.toLowerCase() || "";
      const ownClassText = elementClassText(element).toLowerCase();
      const zone = this.targets.classify(element);
      const protectedOverlay = zone.dialog || zone.menu;
      if (zone.composer || zone.settings) continue;
      if (protectedOverlay && advanced.excludeModals) continue;

      const shouldInspectBlur =
        zone.blurSurface ||
        (advanced.scope === "known-classes" && protectedOverlay) ||
        (advanced.scope === "inline-styles" &&
          (inlineStyle.includes("backdrop-filter") || inlineStyle.includes("-webkit-backdrop-filter")));
      if (config.options.disableBackdropBlur && shouldInspectBlur) {
        const style = safeComputedStyle(element);
        if (style && (style.backdropFilter !== "none" || style.webkitBackdropFilter !== "none")) {
          element.setAttribute(BLUR_SURFACE_ATTR, "true");
          this.blurSurfaceElements.add(element);
          this.hasTagged = true;
        }
      }

      if (
        config.options.resetWillChangeHints &&
        !protectedOverlay &&
        !zone.spinner &&
        (config.advanced.resetWillChangeHints.scope === "all-non-loader" ||
          inlineStyle.includes("will-change") ||
          ownClassText.includes("will-change"))
      ) {
        const style = safeComputedStyle(element);
        if (style?.willChange && style.willChange !== "auto") {
          element.setAttribute(WILL_CHANGE_RESET_ATTR, "true");
          this.willChangeElements.add(element);
          this.hasTagged = true;
        }
      }

      if (
        config.options.hardStopNonLoaderAnimations &&
        !protectedOverlay &&
        !zone.spinner &&
        !zone.activeTurn &&
        (config.advanced.hardStopNonLoaderAnimations.scope === "non-loader-visible-too" ||
          !isNearViewport(element)) &&
        (inlineStyle.includes("animation") || ownClassText.includes("animate-"))
      ) {
        element.setAttribute(HARD_STOP_ATTR, "true");
        this.hardStopElements.add(element);
        this.hasTagged = true;
      }
    }
  }

  candidateSelector(config) {
    const selectors = [];
    if (config.options.disableBackdropBlur) {
      if (config.advanced.disableBackdropBlur.scope === "inline-styles") {
        selectors.push('[style*="backdrop-filter"]', '[style*="-webkit-backdrop-filter"]');
      } else {
        selectors.push('[class*="backdrop" i]', '[class*="blur" i]');
      }
    }
    if (config.options.resetWillChangeHints) {
      selectors.push('[class*="will-change" i]', '[style*="will-change"]');
      if (config.advanced.resetWillChangeHints.scope === "all-non-loader") {
        selectors.push('[class*="animate-" i]', '[class*="transition" i]');
      }
    }
    if (config.options.hardStopNonLoaderAnimations) {
      selectors.push('[class*="animate-" i]', '[style*="animation"]');
    }
    return [...new Set(selectors)].join(", ");
  }

  clearTags(forceDocumentSweep = false) {
    if (
      !forceDocumentSweep &&
      !this.hasTagged &&
      this.blurSurfaceElements.size === 0 &&
      this.willChangeElements.size === 0 &&
      this.hardStopElements.size === 0
    ) {
      return;
    }
    const blurTargets = new Set([...this.blurSurfaceElements]);
    if (forceDocumentSweep || this.hasTagged) {
      for (const element of document.querySelectorAll(`[${BLUR_SURFACE_ATTR}]`)) blurTargets.add(element);
    }
    for (const element of blurTargets) element.removeAttribute?.(BLUR_SURFACE_ATTR);
    this.blurSurfaceElements.clear();
    const willChangeTargets = new Set([...this.willChangeElements]);
    if (forceDocumentSweep || this.hasTagged) {
      for (const element of document.querySelectorAll(`[${WILL_CHANGE_RESET_ATTR}]`)) willChangeTargets.add(element);
    }
    for (const element of willChangeTargets) element.removeAttribute?.(WILL_CHANGE_RESET_ATTR);
    this.willChangeElements.clear();
    const hardStopTargets = new Set([...this.hardStopElements]);
    if (forceDocumentSweep || this.hasTagged) {
      for (const element of document.querySelectorAll(`[${HARD_STOP_ATTR}]`)) hardStopTargets.add(element);
    }
    for (const element of hardStopTargets) element.removeAttribute?.(HARD_STOP_ATTR);
    this.hardStopElements.clear();
    this.hasTagged = false;
  }

  cssFragments(config) {
    const fragments = [];
    const fillToken = config.advanced.disableBackdropBlur.fillToken;
    const fillValue =
      fillToken === "opaque"
        ? "var(--codexpp-low-gpu-surface)"
        : fillToken === "elevated"
          ? "var(--codexpp-low-gpu-elevated)"
          : "var(--color-background-panel, var(--codexpp-low-gpu-elevated))";
    const selector = `[${BLUR_SURFACE_ATTR}="true"]`;

    if (config.options.disableBackdropBlur) {
      fragments.push({
        id: "compositor.backdrop.replace",
        priority: 60,
        risk: "medium",
        enabled: true,
        css: `
          ${selector} {
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            background-color: ${fillValue} !important;
          }
        `,
      });
    }
    if (config.options.resetWillChangeHints) {
      fragments.push({
        id: "compositor.will-change.reset",
        priority: 70,
        risk: "medium",
        enabled: true,
        css: `
          [${WILL_CHANGE_RESET_ATTR}="true"] {
            will-change: auto !important;
          }
        `,
      });
    }
    if (config.options.hardStopNonLoaderAnimations) {
      fragments.push({
        id: "animation.hard-stop.tagged",
        priority: 80,
        risk: "high",
        enabled: true,
        css: `
          [${HARD_STOP_ATTR}="true"],
          [${HARD_STOP_ATTR}="true"]::before,
          [${HARD_STOP_ATTR}="true"]::after {
            animation-duration: 0s !important;
            animation-iteration-count: 1 !important;
          }
        `,
      });
    }
    return fragments;
  }
}

class SurfaceGovernorController {
  constructor(targets, safety, observerBudget) {
    this.targets = targets;
    this.safety = safety;
    this.observerBudget = observerBudget;
    this.taggedElements = new Set();
    this.scanGeneration = 0;
    this.hasTagged = false;
  }

  update(config) {
    this.scanGeneration += 1;
    this.observerBudget.cancel("surface-tagging");
    this.clearTags();
    if (!this.needsTagging(config)) return;

    const generation = this.scanGeneration;
    this.observerBudget.schedule(
      "surface-tagging",
      () => {
        if (generation !== this.scanGeneration) return;
        this.tagSurfaces(config);
      },
      {
        minIntervalMs: 0,
        timeoutMs: getAdvancedValue(config, "debugDomLayer", "idleTimeoutMs"),
      }
    );
  }

  stop() {
    this.scanGeneration += 1;
    this.observerBudget.cancel("surface-tagging");
    this.clearTags(true);
  }

  needsTagging(config) {
    const options = config.options || {};
    return (
      options.disableCssMotion ||
      options.forceOpaqueRendererBackground ||
      options.disableCosmeticTransitions ||
      options.reduceHeavyShadows
    );
  }

  tagSurfaces(config) {
    const scanLimit = getAdvancedValue(config, "debugDomLayer", "maxStyleScanNodes");
    const selector = this.candidateSelector(config);
    if (!selector) return;
    const candidates = [
      ...document.querySelectorAll(selector),
    ].slice(0, scanLimit);

    for (const element of candidates) {
      if (!(element instanceof HTMLElement)) continue;
      if (element === document.body || element === document.documentElement) continue;

      const ownClassText = elementClassText(element).toLowerCase();
      const classText = ancestorClassText(element).toLowerCase();
      const inlineStyle = element.getAttribute("style")?.toLowerCase() || "";
      const zone = this.targets.classify(element);

      if (config.options.disableCssMotion && this.isScrollBehaviorCandidate(element, ownClassText, inlineStyle)) {
        this.tagIfSafe(element, SCROLL_BEHAVIOR_ATTR, "scroll-behavior");
      }

      if (config.options.forceOpaqueRendererBackground && this.isOpaqueSurfaceCandidate(config, ownClassText, inlineStyle, zone)) {
        this.tagIfSafe(element, OPAQUE_SURFACE_ATTR, "force-opaque");
      }

      if (config.options.disableCosmeticTransitions && this.isTransitionCandidate(config, ownClassText, inlineStyle)) {
        this.tagIfSafe(element, TRANSITION_TARGET_ATTR, "transition");
      }

      if (config.options.reduceHeavyShadows && this.isShadowCandidate(config, ownClassText)) {
        this.tagIfSafe(element, SHADOW_TARGET_ATTR, "shadow");
      }
    }
  }

  tagIfSafe(element, attr, operation) {
    if (!this.safety.canTouch(element, operation)) return false;
    element.setAttribute(attr, "true");
    this.taggedElements.add(element);
    this.hasTagged = true;
    return true;
  }

  clearTags(forceDocumentSweep = false) {
    if (!forceDocumentSweep && !this.hasTagged && this.taggedElements.size === 0) return;
    const selector = [
      SCROLL_BEHAVIOR_ATTR,
      OPAQUE_SURFACE_ATTR,
      TRANSITION_TARGET_ATTR,
      SHADOW_TARGET_ATTR,
    ]
      .map((attr) => `[${attr}]`)
      .join(", ");
    const targets = new Set([...this.taggedElements]);
    if (forceDocumentSweep || this.hasTagged) {
      for (const element of document.querySelectorAll(selector)) targets.add(element);
    }
    for (const element of targets) {
      element.removeAttribute?.(SCROLL_BEHAVIOR_ATTR);
      element.removeAttribute?.(OPAQUE_SURFACE_ATTR);
      element.removeAttribute?.(TRANSITION_TARGET_ATTR);
      element.removeAttribute?.(SHADOW_TARGET_ATTR);
    }
    this.taggedElements.clear();
    this.hasTagged = false;
  }

  candidateSelector(config) {
    const selectors = [];
    if (config.options.disableCssMotion) {
      selectors.push('[class*="scroll" i]', '[class*="overflow" i]', '[style*="scroll-behavior" i]');
    }
    if (config.options.forceOpaqueRendererBackground) {
      selectors.push('[class*="panel" i]', '[class*="surface" i]', '[class*="card" i]', '[style*="background" i]');
    }
    if (config.options.disableCosmeticTransitions) {
      selectors.push('[class*="transition" i]', '[class*="duration-" i]', '[style*="transition" i]');
    }
    if (config.options.reduceHeavyShadows) {
      selectors.push('[class*="shadow" i]');
    }
    return [...new Set(selectors)].join(", ");
  }

  cssFragments(config) {
    const fragments = [];
    fragments.push(...this.scrollBehaviorFragments(config));
    fragments.push(...this.opaqueSurfaceFragments(config));
    fragments.push(...this.transitionFragments(config));
    fragments.push(...this.shadowFragments(config));
    return fragments;
  }

  scrollBehaviorFragments(config) {
    if (!config.options.disableCssMotion) return [];
    return [
      {
        id: "surface.scroll-behavior",
        priority: 15,
        risk: "low",
        enabled: true,
        css: `
          html,
          body,
          #root,
          [${SCROLL_BEHAVIOR_ATTR}="true"] {
            scroll-behavior: auto !important;
          }
        `,
      },
    ];
  }

  opaqueSurfaceFragments(config) {
    if (!config.options.forceOpaqueRendererBackground) return [];
    const backgroundToken = config.advanced?.forceOpaqueRendererBackground?.backgroundToken || "primary";
    const backgroundValue =
      backgroundToken === "panel"
        ? "var(--color-background-panel, var(--codexpp-low-gpu-elevated))"
        : backgroundToken === "elevated"
          ? "var(--codexpp-low-gpu-elevated)"
          : "var(--codexpp-low-gpu-surface)";

    return [
      {
        id: "surface.opaque-background",
        priority: 55,
        risk: "medium",
        enabled: true,
        css: `
          html,
          body,
          #root,
          [${OPAQUE_SURFACE_ATTR}="true"] {
            background-color: ${backgroundValue} !important;
          }
        `,
      },
    ];
  }

  transitionFragments(config) {
    if (!config.options.disableCosmeticTransitions) return [];
    const durationCapMs = config.advanced?.disableCosmeticTransitions?.durationCapMs ?? 50;
    const preserveHoverFeedback = config.advanced?.disableCosmeticTransitions?.preserveHoverFeedback !== false;

    return [
      {
        id: "surface.transition-duration",
        priority: 95,
        risk: "medium",
        enabled: true,
        css: `
          [${TRANSITION_TARGET_ATTR}="true"] {
            transition-duration: ${durationCapMs}ms !important;
            ${preserveHoverFeedback ? "" : "transition-property: opacity, transform !important;"}
          }
        `,
      },
    ];
  }

  shadowFragments(config) {
    if (!config.options.reduceHeavyShadows) return [];
    const level = config.advanced?.reduceHeavyShadows?.level || "light";
    const shadow =
      level === "flat"
        ? "none"
        : level === "medium"
          ? "var(--shadow-xs, 0 1px 2px color-mix(in srgb, currentColor 12%, transparent))"
          : "var(--shadow-sm, 0 1px 3px color-mix(in srgb, currentColor 16%, transparent))";

    return [
      {
        id: "surface.shadow-reduce",
        priority: 98,
        risk: "medium",
        enabled: true,
        css: `
          [${SHADOW_TARGET_ATTR}="true"] {
            box-shadow: ${shadow} !important;
          }
        `,
      },
    ];
  }

  isScrollBehaviorCandidate(element, classText, inlineStyle) {
    return (
      inlineStyle.includes("scroll-behavior") ||
      classText.includes("scroll") ||
      classText.includes("overflow")
    );
  }

  isOpaqueSurfaceCandidate(config, classText, inlineStyle, zone) {
    const scope = config.advanced?.forceOpaqueRendererBackground?.scope || "root-only";
    if (scope !== "root-and-panels") return false;
    if (zone.composer || zone.settings || zone.dialog || zone.menu) return false;
    return (
      classText.includes("panel") ||
      classText.includes("surface") ||
      classText.includes("card") ||
      inlineStyle.includes("background")
    );
  }

  isTransitionCandidate(config, classText, inlineStyle) {
    const properties = config.advanced?.disableCosmeticTransitions?.properties || "opacity-transform";
    if (inlineStyle.includes("transition")) return true;
    if (properties === "all-cosmetic") return classText.includes("transition");
    return (
      classText.includes("transition-opacity") ||
      classText.includes("transition-transform") ||
      classText.includes("transition-all") ||
      classText.includes("duration-")
    );
  }

  isShadowCandidate(config, classText) {
    if (!classText.includes("shadow")) return false;
    const scope = config.advanced?.reduceHeavyShadows?.scope || "panels";
    if (scope === "all-overlays") return true;
    if (scope === "popovers") {
      return classText.includes("popover") || classText.includes("dropdown") || classText.includes("menu");
    }
    return classText.includes("panel") || classText.includes("card") || classText.includes("surface");
  }
}

class ShimmerGovernorController {
  constructor(targets, safety, observerBudget) {
    this.targets = targets;
    this.safety = safety;
    this.observerBudget = observerBudget;
    this.taggedElements = new Set();
    this.cadenceState = new WeakMap();
    this.observer = null;
    this.config = null;
    this.scanGeneration = 0;
    this.hasTagged = false;
    this.suppressedCadenceCount = 0;
  }

  update(config) {
    this.config = config;
    this.scanGeneration += 1;
    this.observerBudget.cancel("shimmer-tagging");
    this.clearTags();
    if (!this.needsRuntimeControl(config)) {
      this.stopObserver();
      this.resetCadenceState();
      return;
    }

    this.ensureObserver();
    this.scheduleTagging(config, 0);
  }

  stop() {
    this.config = null;
    this.scanGeneration += 1;
    this.observerBudget.cancel("shimmer-tagging");
    this.stopObserver();
    this.clearTags(true);
    this.resetCadenceState();
  }

  resetCadenceState() {
    this.cadenceState = new WeakMap();
    this.suppressedCadenceCount = 0;
    document.documentElement?.removeAttribute?.("data-codexpp-low-gpu-shimmer-suppressed");
  }

  needsRuntimeControl(config) {
    return config.options.disableCosmeticShimmer || config.options.staticThinkingRows;
  }

  ensureObserver() {
    if (this.observer) return;
    this.observer = new MutationObserver((records) => this.handleMutations(records));
    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  }

  stopObserver() {
    this.observer?.disconnect();
    this.observer = null;
  }

  handleMutations(records) {
    const config = this.config;
    if (!config || !this.needsRuntimeControl(config)) return;
    let shouldScan = false;
    for (const record of records || []) {
      if (record.type === "attributes" && record.target instanceof Element) {
        this.enforceCadence(record.target, config);
      } else if (record.type === "childList") {
        shouldScan = true;
      }
    }
    if (shouldScan) this.scheduleTagging(config, getAdvancedValue(config, "debugDomLayer", "animationScanIntervalMs"));
  }

  scheduleTagging(config, minIntervalMs) {
    const generation = this.scanGeneration;
    this.observerBudget.schedule(
      "shimmer-tagging",
      () => {
        if (generation !== this.scanGeneration) return;
        this.tagShimmers(config);
      },
      {
        minIntervalMs,
        timeoutMs: getAdvancedValue(config, "debugDomLayer", "idleTimeoutMs"),
      }
    );
  }

  tagShimmers(config) {
    const selector = this.candidateSelector(config);
    if (!selector) return;
    const scanLimit = Math.min(
      getAdvancedValue(config, "disableCosmeticShimmer", "shimmerScanLimit"),
      getAdvancedValue(config, "debugDomLayer", "maxStyleScanNodes")
    );
    const candidates = [...document.querySelectorAll(selector)].slice(0, scanLimit);
    for (const element of candidates) {
      if (!(element instanceof HTMLElement)) continue;
      const kind = this.classifyElement(element);
      const thinkingCandidate = config.options.staticThinkingRows && this.isThinkingCandidate(element);
      if (!kind && !thinkingCandidate) continue;
      if (!this.canManageKind(element, kind, config)) continue;

      if (kind) {
        element.setAttribute(SHIMMER_KIND_ATTR, kind);
        this.taggedElements.add(element);
        this.hasTagged = true;
      }
      if (config.options.disableCosmeticShimmer && kind && !kind.startsWith("thinking-cadenced")) {
        element.setAttribute(PLACEHOLDER_ATTR, "true");
        this.taggedElements.add(element);
        this.hasTagged = true;
      }
      if (thinkingCandidate || kind === "thinking-cadenced-root") {
        element.setAttribute(THINKING_ROW_ATTR, "true");
        this.taggedElements.add(element);
        this.hasTagged = true;
      }
      if (kind === "thinking-cadenced-root") this.enforceCadence(element, config);
    }
  }

  candidateSelector(config) {
    const selectors = [];
    if (config.options.disableCosmeticShimmer || config.options.staticThinkingRows) {
      selectors.push(
        ".loading-shimmer",
        ".loading-shimmer-pure-text",
        ".loading-shimmer-pure-text-inverted",
        ".mcp-app-loading-pulse",
        ".codex-logo-shimmer-overlay",
        ".animate-pulse",
        ".animate-ping",
        '[class*="cadencedShimmer" i]',
        '[class*="loadingResultsShimmer" i]',
        '[class*="skeleton" i]'
      );
    }
    if (config.options.staticThinkingRows) {
      selectors.push('[class*="thinking" i]');
    }
    return [...new Set(selectors)].join(", ");
  }

  classifyElement(element) {
    const ownClassText = elementClassText(element).toLowerCase();
    if (ownClassText.includes("cadencedshimmerhighlight")) return "thinking-cadenced-highlight";
    if (ownClassText.includes("cadencedshimmersweep")) return "thinking-cadenced-sweep";
    if (ownClassText.includes("cadencedshimmer")) return "thinking-cadenced-root";
    if (
      ownClassText.includes("loading-shimmer") ||
      ownClassText.includes("loading_shimmer") ||
      ownClassText.includes("loading shimmer")
    ) {
      return "loading-text";
    }
    if (ownClassText.includes("mcp-app-loading-pulse")) return "mcp-pulse";
    if (ownClassText.includes("codex-logo-shimmer")) return "logo-shimmer";
    if (ownClassText.includes("animate-ping")) return "tailwind-ping";
    if (ownClassText.includes("animate-pulse")) return "tailwind-pulse";
    if (ownClassText.includes("loadingresultsshimmer")) return "diff-loading";
    if (ownClassText.includes("skeleton")) return "skeleton";
    return null;
  }

  isThinkingCandidate(element) {
    const classText = ancestorClassText(element).toLowerCase();
    return (
      classText.includes("thinking") ||
      classText.includes("cadencedshimmer") ||
      classText.includes("loading-shimmer-pure-text") ||
      (classText.includes("loading") && classText.includes("animate-pulse"))
    );
  }

  canManageKind(element, kind, config) {
    const zone = this.targets.classify(element);
    const scope = getAdvancedValue(config, "disableCosmeticShimmer", "scope");
    const isThinkingCadenceKind = kind?.startsWith("thinking-cadenced");
    if (scope === "non-active-cosmetic" && zone.activeTurn) return false;
    if (scope === "active-thinking-safe" && zone.activeTurn && !isThinkingCadenceKind) return false;
    const operation = isThinkingCadenceKind ? "shimmer-cadence" : "shimmer-tag";
    return this.safety.canTouch(element, operation);
  }

  enforceCadence(element, config = this.config) {
    if (!config || !(element instanceof Element)) return false;
    const kind = element.getAttribute?.(SHIMMER_KIND_ATTR) || this.classifyElement(element);
    if (kind !== "thinking-cadenced-root") return false;
    if (!this.safety.canTouch(element, "shimmer-cadence")) return false;
    if (!this.hasCadencedActiveClass(element)) return false;

    const mode = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingCadenceMode");
    if (mode === "native" || mode === VISIBLE_OPTIMIZED_THINKING_CADENCE) return false;
    if (mode === "static-text" || mode === "subtle-dot") {
      this.stripCadencedActiveClass(element);
      return true;
    }

    const now = performance.now();
    const state = this.cadenceState.get(element) || { allowedCount: 0, lastAllowedAt: -Infinity };
    const repeatInterval = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingRepeatMinIntervalMs");
    const canAllow =
      mode === "single-sweep"
        ? state.allowedCount === 0
        : mode === "slow-cadence"
          ? now - state.lastAllowedAt >= repeatInterval
          : false;
    if (canAllow) {
      state.allowedCount += 1;
      state.lastAllowedAt = now;
      this.cadenceState.set(element, state);
      return false;
    }

    this.stripCadencedActiveClass(element);
    return true;
  }

  hasCadencedActiveClass(element) {
    return elementClassText(element).toLowerCase().split(/\s+/).some((name) => name.includes("cadencedshimmeractive"));
  }

  stripCadencedActiveClass(element) {
    const names = elementClassText(element).split(/\s+/).filter(Boolean);
    for (const name of names) {
      if (name.toLowerCase().includes("cadencedshimmeractive")) {
        element.classList.remove(name);
        this.suppressedCadenceCount += 1;
        document.documentElement?.setAttribute?.(
          "data-codexpp-low-gpu-shimmer-suppressed",
          String(this.suppressedCadenceCount)
        );
      }
    }
  }

  clearTags(forceDocumentSweep = false) {
    if (!forceDocumentSweep && !this.hasTagged && this.taggedElements.size === 0) return;
    const selector = `[${SHIMMER_KIND_ATTR}], [${PLACEHOLDER_ATTR}], [${THINKING_ROW_ATTR}]`;
    const targets = new Set([...this.taggedElements]);
    if (forceDocumentSweep || this.hasTagged) {
      for (const element of document.querySelectorAll(selector)) targets.add(element);
    }
    for (const element of targets) {
      element.removeAttribute?.(SHIMMER_KIND_ATTR);
      element.removeAttribute?.(PLACEHOLDER_ATTR);
      element.removeAttribute?.(THINKING_ROW_ATTR);
    }
    this.taggedElements.clear();
    this.hasTagged = false;
  }

  cssFragments(config) {
    if (!this.needsRuntimeControl(config)) return [];
    return [
      ...this.thinkingFragments(config),
      ...this.loadingTextFragments(config),
      ...this.pulseFragments(config),
      ...this.logoFragments(config),
      ...this.thinkingRowFragments(config),
    ];
  }

  thinkingFragments(config) {
    if (!config.options.disableCosmeticShimmer) return [];
    const mode = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingCadenceMode");
    const overlayMode = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingOverlayMode");
    const sweepDurationMs = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingSweepDurationMs");
    const optimizedSpeedMultiplier = getAdvancedValue(config, "disableCosmeticShimmer", "optimizedSpeedMultiplier");
    const optimizedFrameBudgetFps = getAdvancedValue(config, "disableCosmeticShimmer", "optimizedFrameBudgetFps");
    if (mode === "native" && overlayMode === "keep") return [];
    const effectiveSweepDurationMs =
      mode === VISIBLE_OPTIMIZED_THINKING_CADENCE
        ? optimizedShimmerDurationMs(sweepDurationMs, optimizedSpeedMultiplier)
        : sweepDurationMs;
    const optimizedFrameSteps =
      mode === VISIBLE_OPTIMIZED_THINKING_CADENCE
        ? optimizedShimmerFrameSteps(effectiveSweepDurationMs, optimizedFrameBudgetFps)
        : null;
    const durationApplies =
      mode === VISIBLE_OPTIMIZED_THINKING_CADENCE || mode === "single-sweep" || mode === "slow-cadence";
    const hideHighlight = overlayMode === "hide-highlight" || overlayMode === "hide-all";
    const hideSweep = overlayMode === "hide-all" || mode === "static-text" || mode === "subtle-dot";
    const hideAll = mode === "static-text" || mode === "subtle-dot";
    const rootSelector = `[${SHIMMER_KIND_ATTR}="thinking-cadenced-root"]`;
    const sweepSelector = `[${SHIMMER_KIND_ATTR}="thinking-cadenced-sweep"]`;
    const highlightSelector = `[${SHIMMER_KIND_ATTR}="thinking-cadenced-highlight"]`;
    return [
      {
        id: "shimmer.thinking-cadence",
        priority: 88,
        risk: "medium",
        enabled: true,
        css: `
          ${
            durationApplies
              ? `
          ${sweepSelector},
          ${highlightSelector} {
            animation-duration: ${effectiveSweepDurationMs}ms !important;
            ${
              optimizedFrameSteps
                ? `
            animation-timing-function: steps(${optimizedFrameSteps}, end) !important;
                `
                : ""
            }
          }
              `
              : ""
          }

          ${
            hideAll
              ? `
          ${rootSelector} {
            background: none !important;
            -webkit-background-clip: border-box !important;
            background-clip: border-box !important;
            -webkit-text-fill-color: currentColor !important;
            text-fill-color: currentColor !important;
          }
              `
              : ""
          }

          ${
            hideSweep
              ? `
          ${sweepSelector} {
            animation: none !important;
            visibility: hidden !important;
          }
              `
              : ""
          }

          ${
            hideHighlight
              ? `
          ${highlightSelector} {
            animation: none !important;
            visibility: hidden !important;
          }
              `
              : ""
          }

          ${
            mode === "subtle-dot"
              ? `
          ${rootSelector}::after {
            content: "";
            display: inline-block;
            width: 0.35em;
            height: 0.35em;
            margin-left: 0.4em;
            border-radius: 9999px;
            background: currentColor;
            opacity: 0.55;
          }
              `
              : ""
          }
        `,
      },
    ];
  }

  loadingTextFragments(config) {
    if (!config.options.disableCosmeticShimmer) return [];
    const mode = getAdvancedValue(config, "disableCosmeticShimmer", "loadingTextMode");
    if (mode === "native" || mode === "slow-background") return [];
    const selector = `[${SHIMMER_KIND_ATTR}="loading-text"]`;
    const css =
      mode === "token-text"
          ? `
          ${selector} {
            animation: none !important;
            background: none !important;
            -webkit-background-clip: border-box !important;
            background-clip: border-box !important;
            -webkit-text-fill-color: currentColor !important;
            text-fill-color: currentColor !important;
          }
        `
          : `
          ${selector} {
            animation: none !important;
            background-position: 0 0 !important;
            background-image: linear-gradient(
              90deg,
              color-mix(in srgb, currentColor 8%, transparent),
              color-mix(in srgb, currentColor 14%, transparent),
              color-mix(in srgb, currentColor 8%, transparent)
            ) !important;
            background-size: 100% 100% !important;
          }
        `;
    return [{ id: "shimmer.loading-text", priority: 89, risk: "medium", enabled: true, css }];
  }

  pulseFragments(config) {
    if (!config.options.disableCosmeticShimmer) return [];
    const mode = getAdvancedValue(config, "disableCosmeticShimmer", "pulseMode");
    if (mode === "native" || mode === "slow-opacity") return [];
    const pulseSelectors = [
      `[${SHIMMER_KIND_ATTR}="mcp-pulse"]::before`,
      `[${SHIMMER_KIND_ATTR}="tailwind-pulse"]`,
      `[${SHIMMER_KIND_ATTR}="tailwind-ping"]`,
      `[${SHIMMER_KIND_ATTR}="skeleton"]`,
      `[${SHIMMER_KIND_ATTR}="diff-loading"]`,
      `[${PLACEHOLDER_ATTR}="true"]`,
    ].join(",\n");
    const css = `
          ${pulseSelectors} {
            animation: none !important;
            opacity: 0.72 !important;
          }
        `;
    return [{ id: "shimmer.pulse-surfaces", priority: 90, risk: "medium", enabled: true, css }];
  }

  logoFragments(config) {
    if (!config.options.disableCosmeticShimmer) return [];
    const mode = getAdvancedValue(config, "disableCosmeticShimmer", "logoShimmerMode");
    if (mode === "native" || mode === "slow") return [];
    const selector = `[${SHIMMER_KIND_ATTR}="logo-shimmer"]`;
    const css = `
          ${selector} {
            animation: none !important;
            background-position: 50% 0 !important;
          }
        `;
    return [{ id: "shimmer.logo", priority: 91, risk: "low", enabled: true, css }];
  }

  thinkingRowFragments(config) {
    if (!config.options.staticThinkingRows) return [];
    const thinkingMode = getAdvancedValue(config, "staticThinkingRows", "mode");
    return [
      {
        id: "shimmer.thinking-row",
        priority: 92,
        risk: "medium",
        enabled: true,
        css: `
          [${THINKING_ROW_ATTR}="true"] {
            opacity: ${thinkingMode === "no-motion" ? "0.82" : "0.92"} !important;
          }

          ${
            thinkingMode === "subtle-dot"
              ? `
          [${THINKING_ROW_ATTR}="true"]::after {
            content: "";
            display: inline-block;
            width: 0.35em;
            height: 0.35em;
            margin-left: 0.4em;
            border-radius: 9999px;
            background: currentColor;
            opacity: 0.55;
          }
              `
              : ""
          }
        `,
      },
    ];
  }

  animationAction(animation, target, config, visible = null) {
    if (!this.needsRuntimeControl(config)) return null;
    const kind = target?.getAttribute?.(SHIMMER_KIND_ATTR) || this.classifyElement(target);
    if (!kind || !this.canManageKind(target, kind, config)) return null;
    const visibleEnough = typeof visible === "boolean" ? visible : isNearViewport(target);
    const playbackRate = getAdvancedValue(config, "disableCosmeticShimmer", "playbackRate");

    if (kind.startsWith("thinking-cadenced")) {
      const mode = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingCadenceMode");
      if (mode === "native") return null;
      if (mode === "static-text" || mode === "subtle-dot") return { type: "pause" };
      return null;
    }

    if (kind === "loading-text") {
      const mode = getAdvancedValue(config, "disableCosmeticShimmer", "loadingTextMode");
      if (mode === "native") return null;
      return mode === "slow-background" ? { type: "rate", rate: playbackRate } : { type: "pause" };
    }

    if (kind === "logo-shimmer") {
      const mode = getAdvancedValue(config, "disableCosmeticShimmer", "logoShimmerMode");
      if (mode === "native") return null;
      return mode === "slow" ? { type: "rate", rate: playbackRate } : { type: "pause" };
    }

    const pulseMode = getAdvancedValue(config, "disableCosmeticShimmer", "pulseMode");
    if (pulseMode === "native") return null;
    if (pulseMode === "offscreen-only" && visibleEnough) return null;
    return pulseMode === "slow-opacity" ? { type: "rate", rate: playbackRate } : { type: "pause" };
  }

  metrics() {
    return collectShimmerSummary(this.config);
  }
}

class StyleController {
  constructor(ruleCompiler, scrollGovernor, spinnerGovernor, compositorGovernor, surfaceGovernor, shimmerGovernor) {
    this.ruleCompiler = ruleCompiler;
    this.scrollGovernor = scrollGovernor;
    this.spinnerGovernor = spinnerGovernor;
    this.compositorGovernor = compositorGovernor;
    this.surfaceGovernor = surfaceGovernor;
    this.shimmerGovernor = shimmerGovernor;
    this.currentCss = "";
  }

  update(config) {
    this.scrollGovernor.stop();
    this.spinnerGovernor.update(config);
    this.compositorGovernor.update(config);
    this.surfaceGovernor.update(config);
    this.shimmerGovernor.update(config);

    const legacyFragments = this.buildRules(config).map((css, index) => ({
      id: `legacy.${index}`,
      priority: 100 + index,
      risk: "legacy",
      enabled: true,
      css,
    }));
    const css = this.ruleCompiler.compile([
      ...this.scrollGovernor.cssFragments(config),
      ...this.spinnerGovernor.cssFragments(config),
      ...this.compositorGovernor.cssFragments(config),
      ...this.surfaceGovernor.cssFragments(config),
      ...this.shimmerGovernor.cssFragments(config),
      ...legacyFragments,
    ]);
    this.syncStyle(css);

    this.scrollGovernor.update(config);
  }

  stop() {
    this.scrollGovernor.stop();
    this.spinnerGovernor.stop();
    this.surfaceGovernor.stop();
    this.shimmerGovernor.stop();
    this.removeStyle();
    this.currentCss = "";
    this.compositorGovernor.stop();
    removeContentVisibilityMarkers();
  }

  syncStyle(css) {
    const existing = document.getElementById(STYLE_ID);
    if (css === this.currentCss && existing) return;

    this.currentCss = css;
    if (!css) {
      this.removeStyle();
      return;
    }

    const style = existing || document.createElement("style");
    style.id = STYLE_ID;
    if (!existing) document.head.appendChild(style);
    if (style.textContent !== css) style.textContent = css;
  }

  removeStyle() {
    document.getElementById(STYLE_ID)?.remove();
  }

  buildRules(config) {
    const options = config.options || config;
    const rules = [];

    if (options.experimentalContentVisibility) {
      const intrinsicSizePx = config.advanced?.experimentalContentVisibility?.intrinsicSizePx ?? 160;
      rules.push(`
        [${CONTENT_VISIBILITY_ATTR}="true"] {
          content-visibility: auto !important;
          contain-intrinsic-size: auto ${intrinsicSizePx}px !important;
        }
      `);
    }

    return rules;
  }
}

class AnimationController {
  constructor(api, spinnerGovernor, shimmerGovernor, safety, observerBudget) {
    this.api = api;
    this.spinnerGovernor = spinnerGovernor;
    this.shimmerGovernor = shimmerGovernor;
    this.safety = safety;
    this.observerBudget = observerBudget;
    this.config = null;
    this.options = {};
    this.touched = new Map();
    this.observer = null;
    this.intersectionObserver = null;
    this.intersectionState = new WeakMap();
    this.animationKindCache = new WeakMap();
    this.observedElements = new Set();
    this.contentVisibilityElements = new Set();
    this.scheduled = false;
    this.stopped = true;
    this.lastFullScan = 0;
    this.pendingTimer = null;
    this.pendingIdle = null;
    this.observerRootMargin = null;
    this.activityHandler = () => this.schedule(false);
  }

  update(config) {
    this.config = config;
    this.options = { ...config.options };
    if (!this.needsRuntimeControl()) {
      this.stop();
      return;
    }

    this.ensureStarted();
    this.refreshIntersectionObserver();
    this.schedule(true);
  }

  needsRuntimeControl() {
    return (
      this.options.throttleStatusSpinners ||
      this.options.pauseOffscreenContinuousAnimations ||
      this.options.pauseWhenInactive ||
      this.options.disableCosmeticShimmer ||
      this.options.staticThinkingRows ||
      this.options.hardStopNonLoaderAnimations ||
      this.options.useMacOSSpinner ||
      this.options.experimentalContentVisibility
    );
  }

  ensureStarted() {
    if (!this.stopped) return;
    this.stopped = false;
    this.observer = new MutationObserver(() => this.schedule(false));
    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden"],
    });
    this.refreshIntersectionObserver();
    document.addEventListener("visibilitychange", this.activityHandler, true);
    window.addEventListener("focus", this.activityHandler, true);
    window.addEventListener("blur", this.activityHandler, true);
    window.addEventListener("resize", this.activityHandler, true);
    window.addEventListener("scroll", this.activityHandler, true);
  }

  refreshIntersectionObserver() {
    const margin = `${getAdvancedValue(this.config, "pauseOffscreenContinuousAnimations", "viewportBufferPx")}px`;
    if (this.intersectionObserver && this.observerRootMargin === margin) return;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this.intersectionState.set(entry.target, entry.isIntersecting || entry.intersectionRatio > 0);
        }
        this.schedule(false);
      },
      { root: null, rootMargin: margin, threshold: 0 }
    );
    this.observerRootMargin = margin;
    for (const element of this.observedElements) {
      if (element.isConnected) this.intersectionObserver.observe(element);
    }
  }

  schedule(force) {
    if (this.stopped) return;
    if (force) {
      this.clearPendingSchedule();
    } else if (this.scheduled) {
      return;
    }
    this.scheduled = true;
    this.observerBudget.schedule(
      "animation-scan",
      () => {
        this.scheduled = false;
        this.lastFullScan = performance.now();
        this.scan();
      },
      {
        minIntervalMs: force ? 0 : getAdvancedValue(this.config, "debugDomLayer", "animationScanIntervalMs"),
        timeoutMs: getAdvancedValue(this.config, "debugDomLayer", "idleTimeoutMs"),
      }
    );
  }

  clearPendingSchedule() {
    this.observerBudget.cancel("animation-scan");
    if (this.pendingTimer) window.clearTimeout(this.pendingTimer);
    this.pendingTimer = null;
    if (this.pendingIdle && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(this.pendingIdle);
    }
    this.pendingIdle = null;
    this.scheduled = false;
  }

  scan() {
    if (this.stopped) return;
    if (typeof document.getAnimations !== "function") {
      this.updateContentVisibility();
      return;
    }

    const animations = document.getAnimations();
    const seenAnimations = new Set(animations);
    const seenTargets = new Set();
    const pageHidden = document.hidden === true;
    const inactiveAdvanced = this.config?.advanced?.pauseWhenInactive || {};
    const hiddenMode = inactiveAdvanced.hiddenMode || "pause";
    const unfocusedMode = inactiveAdvanced.unfocusedMode || "slow";
    const windowUnfocused =
      this.options.pauseWhenInactive === true &&
      !pageHidden &&
      unfocusedMode === "slow" &&
      typeof document.hasFocus === "function" &&
      !document.hasFocus();

    for (const animation of animations) {
      const target = animation.effect?.target;
      if (!(target instanceof Element)) continue;
      seenTargets.add(target);

      const timing = safeTiming(animation);
      const kind = this.classifyAnimation(animation, target);
      const continuous = isContinuousTiming(timing);
      if (!continuous) {
        this.restoreAnimation(animation);
        continue;
      }

      this.observeTarget(target);
      const visible = this.isVisibleEnough(target);
      const canPauseAnimation = this.safety.canTouch(target, "pause-animation");
      const canThrottleAnimation = this.safety.canTouch(target, "throttle-animation");
      let shouldPause =
        canPauseAnimation &&
        ((this.options.pauseWhenInactive && pageHidden && hiddenMode === "pause") ||
          (this.options.pauseOffscreenContinuousAnimations && !visible) ||
          (this.options.hardStopNonLoaderAnimations &&
            kind !== "spinner" &&
            (getAdvancedValue(this.config, "hardStopNonLoaderAnimations", "scope") === "non-loader-visible-too" || !visible)));

      const shouldThrottle =
        (canThrottleAnimation &&
          ((this.options.pauseWhenInactive && pageHidden && hiddenMode === "slow") ||
            (windowUnfocused && visible))) ||
        (this.options.throttleStatusSpinners && kind === "spinner") ||
        (this.options.useMacOSSpinner && kind === "spinner");
      const shimmerAction =
        kind === "shimmer" && (this.options.disableCosmeticShimmer || this.options.staticThinkingRows)
          ? this.shimmerGovernor.animationAction(animation, target, this.config, visible)
          : null;

      if (shouldPause && kind === "spinner" && visible && this.config?.advanced?.throttleStatusSpinners?.neverPauseActiveLoader) {
        shouldPause = false;
      }

      if (!shouldPause && !shouldThrottle && !shimmerAction) {
        this.restoreAnimation(animation);
        continue;
      }

      const original = this.rememberAnimation(animation);
      try {
        if (shouldPause) {
          original.pausedByUs = true;
          if (animation.playState === "running") animation.pause();
          continue;
        }

        if (original.pausedByUs && !original.wasPaused && animation.playState === "paused") {
          animation.play();
        }
        original.pausedByUs = false;

        if (kind === "spinner" && (this.options.throttleStatusSpinners || this.options.useMacOSSpinner)) {
          if (!this.spinnerGovernor.tagIfManaged(target, this.config)) {
            this.restoreAnimation(animation);
            continue;
          }
          if (this.options.throttleStatusSpinners) {
            this.spinnerGovernor.apply(animation, target, this.config, kind, visible);
          } else {
            this.restoreAnimation(animation);
          }
          continue;
        }

        if (kind === "shimmer" && (this.options.disableCosmeticShimmer || this.options.staticThinkingRows)) {
          const action = shimmerAction;
          if (!action) {
            this.restoreAnimation(animation);
            continue;
          }
          if (action.type === "pause") {
            original.pausedByUs = true;
            if (animation.playState === "running") animation.pause();
          } else if (action.type === "rate") {
            this.setPlaybackRate(animation, action.rate);
          }
          continue;
        }

        const targetRate =
          this.options.pauseWhenInactive && (pageHidden || windowUnfocused)
            ? getAdvancedValue(this.config, "pauseWhenInactive", "unfocusedPlaybackRate")
            : getAdvancedValue(this.config, "disableCosmeticShimmer", "playbackRate");
        this.setPlaybackRate(animation, targetRate);
      } catch (error) {
        this.api.log.warn("failed to manage low GPU animation", String(error));
      }
    }

    for (const animation of [...this.touched.keys()]) {
      if (!seenAnimations.has(animation)) this.touched.delete(animation);
    }

    for (const element of [...this.observedElements]) {
      if (!seenTargets.has(element) || !element.isConnected) {
        this.intersectionObserver?.unobserve(element);
        this.observedElements.delete(element);
      }
    }

    this.updateContentVisibility();
  }

  rememberAnimation(animation) {
    if (!this.touched.has(animation)) {
      this.touched.set(animation, {
        playbackRate: animation.playbackRate || 1,
        wasPaused: animation.playState === "paused",
        pausedByUs: false,
      });
    }
    return this.touched.get(animation);
  }

  classifyAnimation(animation, target) {
    const classText = ancestorClassText(target, 5).toLowerCase();
    const animationName = animationNameFromAnimation(animation);
    const key = `${classText}|${animationName}`;
    const cached = this.animationKindCache.get(target);
    if (cached?.key === key) return cached.kind;
    const kind = classifyAnimation(animation, target, {
      classText,
      animationName,
      includeComputedName: false,
    });
    this.animationKindCache.set(target, { key, kind });
    return kind;
  }

  restoreAnimation(animation) {
    const original = this.touched.get(animation);
    if (!original) return;
    try {
      this.setPlaybackRate(animation, original.playbackRate);
      if (original.pausedByUs && !original.wasPaused && animation.playState === "paused") {
        animation.play();
      }
    } catch (error) {
      this.api.log.warn("failed to restore low GPU animation", String(error));
    }
    this.touched.delete(animation);
  }

  setPlaybackRate(animation, rate) {
    if (typeof animation.updatePlaybackRate === "function") {
      animation.updatePlaybackRate(rate);
    } else {
      animation.playbackRate = rate;
    }
  }

  observeTarget(target) {
    if (!this.intersectionObserver || this.observedElements.has(target)) return;
    const maxObservedTargets = getAdvancedValue(this.config, "pauseOffscreenContinuousAnimations", "maxObservedTargets");
    if (this.observedElements.size >= maxObservedTargets) return;
    this.observedElements.add(target);
    this.intersectionObserver.observe(target);
    this.intersectionState.set(
      target,
      isNearViewportWithBuffer(
        target,
        getAdvancedValue(this.config, "pauseOffscreenContinuousAnimations", "viewportBufferPx")
      )
    );
  }

  isVisibleEnough(target) {
    if (!target.isConnected) return false;
    const observed = this.intersectionState.get(target);
    return typeof observed === "boolean" ? observed : isNearViewport(target);
  }

  updateContentVisibility() {
    if (!this.options.experimentalContentVisibility) {
      removeContentVisibilityMarkers(this.contentVisibilityElements);
      this.contentVisibilityElements.clear();
      return;
    }

    const candidates = [
      ...document.querySelectorAll('[class*="vertical-scroll-fade-mask"] > *, [class*="horizontal-scroll-fade-mask"] > *'),
    ].slice(0, getAdvancedValue(this.config, "experimentalContentVisibility", "maxNodes"));
    const next = new Set();
    for (const element of candidates) {
      if (!(element instanceof HTMLElement)) continue;
      if (!isContentVisibilitySafe(element, this.config)) continue;
      if (!this.safety.canTouch(element, "content-visibility")) continue;
      if (
        isNearViewportWithBuffer(
          element,
          getAdvancedValue(this.config, "pauseOffscreenContinuousAnimations", "viewportBufferPx")
        )
      ) continue;
      element.setAttribute(CONTENT_VISIBILITY_ATTR, "true");
      next.add(element);
    }

    for (const element of this.contentVisibilityElements) {
      if (!next.has(element)) element.removeAttribute(CONTENT_VISIBILITY_ATTR);
    }
    this.contentVisibilityElements = next;
  }

  stop() {
    this.stopped = true;
    this.clearPendingSchedule();
    this.observer?.disconnect();
    this.observer = null;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;
    this.intersectionState = new WeakMap();
    this.animationKindCache = new WeakMap();
    this.observedElements.clear();
    document.removeEventListener("visibilitychange", this.activityHandler, true);
    window.removeEventListener("focus", this.activityHandler, true);
    window.removeEventListener("blur", this.activityHandler, true);
    window.removeEventListener("resize", this.activityHandler, true);
    window.removeEventListener("scroll", this.activityHandler, true);
    for (const animation of [...this.touched.keys()]) this.restoreAnimation(animation);
    this.touched.clear();
    removeContentVisibilityMarkers(this.contentVisibilityElements);
    this.contentVisibilityElements.clear();
  }
}

class AdvisorController {
  constructor(api, observerBudget, onRecommendationSelect = null) {
    this.api = api;
    this.observerBudget = observerBudget;
    this.onRecommendationSelect = onRecommendationSelect;
    this.config = null;
    this.options = {};
    this.panel = null;
    this.observer = null;
    this.mutationCount = 0;
    this.timer = null;
    this.timerIntervalMs = null;
    this.running = false;
    this.auditRunning = false;
    this.auditToken = 0;
    this.metricsScheduled = false;
    this.pendingMetricsIdle = null;
    this.pendingMetricsTimer = null;
    this.lastMetrics = null;
  }

  updateOptions(config) {
    this.config = config;
    this.options = { ...config.options };
    this.syncRunningState();
  }

  attachPage(root) {
    this.pageRoot = root;
    this.syncRunningState();
    this.scheduleMetrics();
  }

  bindPanel(panel) {
    this.panel = panel;
    this.syncRunningState();
    this.renderPanel();
  }

  syncRunningState() {
    const profileEnabled = this.config?.profile !== "off";
    const shouldRun = this.options.debugDomLayer === true || this.auditRunning || (profileEnabled && this.isPageVisible());
    if (shouldRun) {
      this.start();
      this.updateTimer();
    } else {
      this.stopObserverOnly();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.observer = new MutationObserver((records) => {
      this.mutationCount += records.length;
      if (!this.options.debugDomLayer && !this.auditRunning && !this.isPageVisible()) {
        this.syncRunningState();
      }
    });
    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden"],
    });
  }

  updateTimer() {
    const wantsTimer = this.running && !this.auditRunning && (this.options.debugDomLayer === true || this.isPageVisible());
    const intervalMs = getAdvancedValue(this.config, "debugDomLayer", "advisorIntervalMs");
    if (this.timer && this.timerIntervalMs !== intervalMs) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (wantsTimer && !this.timer) {
      this.timerIntervalMs = intervalMs;
      this.timer = window.setInterval(() => this.scheduleMetrics(), intervalMs);
    } else if (!wantsTimer && this.timer) {
      window.clearInterval(this.timer);
      this.timer = null;
      this.timerIntervalMs = null;
    }
  }

  stopObserverOnly() {
    this.running = false;
    this.clearPendingMetrics();
    this.observer?.disconnect();
    this.observer = null;
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    this.timerIntervalMs = null;
  }

  stop() {
    this.cancelAudit();
    this.stopObserverOnly();
    this.panel = null;
    this.pageRoot = null;
  }

  cancelAudit() {
    this.auditToken += 1;
    this.auditRunning = false;
  }

  isPageVisible() {
    const root = this.panel?.root || this.pageRoot;
    if (!root?.isConnected) return false;

    const candidates = [root];
    let node = root.parentElement;
    while (node) {
      candidates.push(node);
      node = node.parentElement;
    }

    for (const element of candidates) {
      if (!(element instanceof Element)) continue;
      let style;
      try {
        style = getComputedStyle(element);
      } catch {
        continue;
      }
      if (style.display === "none" || style.visibility === "hidden" || style.contentVisibility === "hidden") {
        return false;
      }
    }

    return root.getClientRects().length > 0;
  }

  scheduleMetrics() {
    if (!this.running || this.auditRunning || this.metricsScheduled) return;
    if (this.options.debugDomLayer !== true && !this.isPageVisible()) {
      this.syncRunningState();
      return;
    }
    this.metricsScheduled = true;
    this.observerBudget.schedule("advisor-metrics", () => {
      this.pendingMetricsIdle = null;
      this.pendingMetricsTimer = null;
      this.metricsScheduled = false;
      if (!this.running || this.auditRunning) return;
      if (this.options.debugDomLayer !== true && !this.isPageVisible()) {
        this.syncRunningState();
        return;
      }
      this.lastMetrics = collectMetrics(this.mutationCount, this.config, this.observerBudget.snapshotStats(), {
        deep: this.options.debugDomLayer === true,
      });
      this.mutationCount = 0;
      if (this.options.debugDomLayer) {
        this.api.log.info("low GPU advisor metrics", this.lastMetrics);
      }
      this.renderPanel();
    }, {
      minIntervalMs: getAdvancedValue(this.config, "debugDomLayer", "advisorIntervalMs"),
      timeoutMs: getAdvancedValue(this.config, "debugDomLayer", "idleTimeoutMs"),
    });
  }

  clearPendingMetrics() {
    if (this.pendingMetricsIdle !== null && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(this.pendingMetricsIdle);
    }
    if (this.pendingMetricsTimer !== null) {
      window.clearTimeout(this.pendingMetricsTimer);
    }
    this.observerBudget.cancel("advisor-metrics");
    this.pendingMetricsIdle = null;
    this.pendingMetricsTimer = null;
    this.metricsScheduled = false;
  }

  async runAudit(durationMs = 30000) {
    if (this.auditRunning) return;
    const auditToken = this.auditToken + 1;
    this.auditToken = auditToken;
    this.auditRunning = true;
    this.syncRunningState();
    this.renderPanel();
    try {
      const beforeMetrics = collectMetrics(this.mutationCount, this.config, this.observerBudget.snapshotStats(), {
        deep: true,
      });
      this.mutationCount = 0;
      const frameTiming = await collectFrameTiming(durationMs, () => auditToken !== this.auditToken);
      if (auditToken !== this.auditToken) return;
      this.lastMetrics = {
        ...collectMetrics(this.mutationCount, this.config, this.observerBudget.snapshotStats(), {
          deep: true,
        }),
        before: beforeMetrics,
        frameTiming,
      };
      this.mutationCount = 0;
      this.api.log.info("low GPU manual audit", this.lastMetrics);
    } catch (error) {
      this.api.log.warn("low GPU audit failed", String(error));
    } finally {
      if (auditToken === this.auditToken) {
        this.auditRunning = false;
      }
      this.syncRunningState();
      this.renderPanel();
    }
  }

  renderPanel() {
    const panel = this.panel;
    if (!panel?.root?.isConnected) {
      this.panel = null;
      this.syncRunningState();
      return;
    }
    if (!this.auditRunning && this.options.debugDomLayer !== true && !this.isPageVisible()) {
      this.syncRunningState();
      return;
    }

    const metrics = this.lastMetrics || emptyMetrics();
    panel.status.textContent = this.auditRunning ? "Running 30s audit..." : "Ready";
    panel.auditButton.disabled = this.auditRunning;
    panel.auditButton.textContent = this.auditRunning ? "Audit running" : "Run 30s audit";
    panel.metrics.replaceChildren(...metricNodes(metrics));
    panel.recommendations.replaceChildren(...recommendationNodes(recommend(metrics), this.onRecommendationSelect));
  }
}

function profileOptions(profile) {
  const values = Object.fromEntries(OPTION_KEYS.map((key) => [key, false]));
  const definition = PROFILES.get(profile);
  if (!definition) return values;
  return { ...values, ...definition.options };
}

function hasStoredValue(api, key) {
  return api.storage.get(key, STORAGE_MISSING) !== STORAGE_MISSING;
}

function setIfMissing(api, key, value) {
  if (!hasStoredValue(api, key)) api.storage.set(key, value);
}

function summarizeConfigForDiagnostics(config) {
  return {
    schemaVersion: config.schemaVersion,
    profile: config.profile,
    options: { ...config.options },
    advanced: Object.fromEntries(Object.entries(config.advanced || {}).map(([key, value]) => [key, { ...value }])),
  };
}

function getAdvancedValue(config, optionKey, advancedKey) {
  return (
    config?.advanced?.[optionKey]?.[advancedKey] ??
    ADVANCED_OPTION_SCHEMA[optionKey]?.[advancedKey]?.defaultValue
  );
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function setAnimationPlaybackRate(animation, rate) {
  if (typeof animation.updatePlaybackRate === "function") {
    animation.updatePlaybackRate(rate);
  } else {
    animation.playbackRate = rate;
  }
}

function optimizedShimmerDurationMs(durationMs, speedMultiplier = ADVANCED_OPTION_SCHEMA.disableCosmeticShimmer.optimizedSpeedMultiplier.defaultValue) {
  return Math.max(600, Math.round(Number(durationMs) / speedMultiplier));
}

function optimizedShimmerFrameSteps(durationMs, frameBudgetFps = ADVANCED_OPTION_SCHEMA.disableCosmeticShimmer.optimizedFrameBudgetFps.defaultValue) {
  return Math.max(1, Math.floor((Number(durationMs) / 1000) * frameBudgetFps));
}

function pageHeader() {
  const wrap = document.createElement("div");
  wrap.className = "mb-6 flex min-w-0 flex-col gap-1";

  const title = document.createElement("h2");
  title.className = "text-token-text-primary text-xl font-semibold";
  title.textContent = "Low GPU Motion";

  const description = document.createElement("p");
  description.className = "text-token-text-secondary text-sm";
  description.textContent = "Manual smart rendering controls for Codex animation and compositor work.";

  wrap.append(title, description);
  return wrap;
}

function profileCard(activeProfile, onSelect) {
  const section = sectionWrap("Profile", "New installs default to Off. Existing stored options migrate to Custom.");
  section.setAttribute("data-codexpp-low-gpu-profile", "true");
  const card = groupedCard();
  const row = document.createElement("div");
  row.className = "flex flex-col gap-3 p-3";

  const buttons = document.createElement("div");
  buttons.className = "grid grid-cols-2 gap-2 md:grid-cols-4";

  for (const profile of PROFILE_DEFINITIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className =
      "border-token-border inline-flex min-h-16 flex-col items-start justify-center gap-1 rounded-md border px-3 py-2 text-left cursor-interaction " +
      (activeProfile === profile.id
        ? "bg-token-foreground/15 text-token-text-primary"
        : "bg-token-foreground/5 text-token-text-secondary hover:bg-token-foreground/10");
    button.setAttribute("aria-pressed", String(activeProfile === profile.id));
    const title = document.createElement("span");
    title.className = "text-sm font-medium";
    title.textContent = profile.title;
    const description = document.createElement("span");
    description.className = "text-xs";
    description.textContent = profile.description;
    button.append(title, description);
    button.addEventListener("click", () => onSelect(profile.id));
    buttons.appendChild(button);
  }

  row.appendChild(buttons);
  card.appendChild(row);
  section.appendChild(card);
  return section;
}

function advisorCard(onRunAudit) {
  const section = sectionWrap(
    "Advisor",
    "Read-only recommendations. Apply changes manually with the profile buttons or switches."
  );
  const card = groupedCard();
  const row = document.createElement("div");
  row.className = "flex flex-col gap-4 p-3";

  const top = document.createElement("div");
  top.className = "flex items-center justify-between gap-4";
  const status = document.createElement("div");
  status.className = "text-token-text-secondary text-sm";
  status.textContent = "Ready";
  const auditButton = document.createElement("button");
  auditButton.type = "button";
  auditButton.className =
    "h-token-button-composer rounded-md bg-token-foreground/10 px-3 text-sm font-medium text-token-text-primary hover:bg-token-foreground/15 cursor-interaction disabled:cursor-default disabled:opacity-60";
  auditButton.textContent = "Run 30s audit";
  auditButton.addEventListener("click", onRunAudit);
  top.append(status, auditButton);

  const metrics = document.createElement("div");
  metrics.className = "grid grid-cols-2 gap-2 md:grid-cols-4";

  const recommendations = document.createElement("div");
  recommendations.className = "flex flex-col gap-1";

  row.append(top, metrics, recommendations);
  card.appendChild(row);
  section.appendChild(card);

  return {
    section,
    panel: { root: section, status, auditButton, metrics, recommendations },
  };
}

function optionsGroup(group, config, uiState, onChange, onAdvancedChange, onResetAdvanced, onToggleAdvanced) {
  const section = sectionWrap(group.title, group.description);
  const card = groupedCard();
  for (const option of group.options) {
    card.appendChild(
      controllerRow(
        option,
        config,
        uiState,
        {
          onPrimaryChange: (value) => onChange(option.key, value),
          onAdvancedChange: (advancedKey, value) => onAdvancedChange(option.key, advancedKey, value),
          onResetAdvanced: () => onResetAdvanced(option.key),
          onToggleAdvanced: () => onToggleAdvanced(option.key),
        }
      )
    );
  }
  section.appendChild(card);
  return section;
}

function sectionWrap(title, description) {
  const wrap = document.createElement("section");
  wrap.className = "mb-6 flex min-w-0 flex-col gap-2";

  const titleRow = document.createElement("div");
  titleRow.className = "flex h-toolbar items-center justify-between gap-2 px-0 py-0";
  const inner = document.createElement("div");
  inner.className = "flex min-w-0 flex-1 flex-col gap-1";
  const t = document.createElement("div");
  t.className = "text-base font-medium text-token-text-primary";
  t.textContent = title;
  const sub = document.createElement("div");
  sub.className = "text-token-text-secondary text-sm";
  sub.textContent = description;
  inner.append(t, sub);
  titleRow.appendChild(inner);
  wrap.appendChild(titleRow);
  return wrap;
}

function groupedCard() {
  const card = document.createElement("div");
  card.className =
    "border-token-border flex flex-col divide-y-[0.5px] divide-token-border rounded-lg border";
  card.style.backgroundColor = "var(--color-background-panel, var(--color-token-bg-fog))";
  return card;
}

function captureScrollState(anchor) {
  const scroller = nearestScrollContainer(anchor);
  if (!scroller) return null;
  const focused = document.activeElement instanceof Element && anchor?.contains(document.activeElement)
    ? document.activeElement
    : null;
  const anchoredRow = focused?.closest?.("[data-codexpp-low-gpu-option]");
  const optionKey = anchoredRow?.getAttribute?.("data-codexpp-low-gpu-option") || null;
  return {
    scroller,
    top: scroller.scrollTop,
    left: scroller.scrollLeft,
    anchorSelector: optionKey ? `[data-codexpp-low-gpu-option="${escapeAttributeValue(optionKey)}"]` : null,
    anchorTop: anchoredRow instanceof Element ? anchoredRow.getBoundingClientRect().top : null,
  };
}

function restoreScrollState(state) {
  if (!state?.scroller?.isConnected) return;
  const restore = () => {
    if (!state.scroller.isConnected) return;
    let nextTop = state.top;
    if (state.anchorSelector && Number.isFinite(state.anchorTop)) {
      const nextAnchor = document.querySelector(state.anchorSelector);
      if (nextAnchor instanceof Element) {
        nextTop += nextAnchor.getBoundingClientRect().top - state.anchorTop;
      }
    }
    state.scroller.scrollTop = nextTop;
    state.scroller.scrollLeft = state.left;
  };
  restore();
  if (typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(restore);
  }
  window.setTimeout(restore, 0);
}

function nearestScrollContainer(anchor) {
  let node = anchor?.parentElement;
  while (node instanceof HTMLElement) {
    const style = getComputedStyle(node);
    const overflowY = style.overflowY;
    const overflowX = style.overflowX;
    const scrollableY = node.scrollHeight > node.clientHeight + 1 && /(auto|scroll|overlay)/.test(overflowY);
    const scrollableX = node.scrollWidth > node.clientWidth + 1 && /(auto|scroll|overlay)/.test(overflowX);
    if (scrollableY || scrollableX) return node;
    node = node.parentElement;
  }
  return document.scrollingElement instanceof HTMLElement ? document.scrollingElement : null;
}

function escapeAttributeValue(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function controllerRow(option, config, uiState, handlers) {
  const value = config.options[option.key] === true;
  const schema = ADVANCED_OPTION_SCHEMA[option.key];
  const advancedValues = config.advanced[option.key] || {};
  const touched = config.touched?.[option.key] || [];
  const isExpanded = uiState.expanded?.has(option.key) === true;
  const hasAdvanced = !!schema;

  const wrap = document.createElement("div");
  wrap.className = "flex min-w-0 flex-col";
  wrap.setAttribute("data-codexpp-low-gpu-option", option.key);

  const row = document.createElement("div");
  row.className = "flex min-w-0 items-start justify-between gap-4 p-3";

  const left = document.createElement("div");
  left.className = "flex min-w-0 flex-1 flex-col gap-1.5";
  const label = document.createElement("div");
  label.className = "min-w-0 text-sm font-medium text-token-text-primary";
  label.textContent = option.title;
  const desc = document.createElement("div");
  desc.className = "text-token-text-secondary min-w-0 text-sm";
  desc.textContent = option.description;
  left.append(label, desc);
  if (hasAdvanced) {
    left.appendChild(controllerSummary(option.key, advancedValues, touched, value));
  }

  const actions = document.createElement("div");
  actions.className = "flex shrink-0 items-center gap-2 pt-0.5";
  if (hasAdvanced) {
    actions.appendChild(controllerDisclosure(option.key, isExpanded, handlers.onToggleAdvanced));
  }
  actions.appendChild(switchControl(value, option.title, handlers.onPrimaryChange));
  row.append(left, actions);
  wrap.appendChild(row);

  if (hasAdvanced && isExpanded) {
    wrap.appendChild(
      controllerPanel(
        option.key,
        schema,
        advancedValues,
        touched,
        value,
        uiState.highlighted,
        handlers.onAdvancedChange,
        handlers.onResetAdvanced
      )
    );
  }

  return wrap;
}

function controllerSummary(optionKey, values, touched, enabled) {
  const wrap = document.createElement("div");
  wrap.className = "flex min-w-0 flex-wrap items-center gap-1.5";
  if (!enabled) wrap.classList.add("opacity-75");

  for (const chipText of summaryChips(optionKey, values).slice(0, 4)) {
    const chip = document.createElement("span");
    chip.className = "rounded-full bg-token-foreground/5 px-2 py-0.5 text-xs text-token-text-secondary";
    chip.textContent = chipText;
    wrap.appendChild(chip);
  }

  if (touched.length > 0) {
    const custom = document.createElement("span");
    custom.className = "rounded-full border border-token-border px-2 py-0.5 text-xs text-token-text-secondary";
    custom.textContent = "Custom";
    wrap.appendChild(custom);
  }

  if (!enabled) {
    const inactive = document.createElement("span");
    inactive.className = "rounded-full bg-token-foreground/5 px-2 py-0.5 text-xs text-token-text-secondary";
    inactive.textContent = "Configured while off";
    wrap.appendChild(inactive);
  }

  return wrap;
}

function summaryChips(optionKey, values) {
  if (optionKey === "disableCosmeticShimmer") {
    const schema = ADVANCED_OPTION_SCHEMA.disableCosmeticShimmer;
    const cadenceMode = values.thinkingCadenceMode ?? schema.thinkingCadenceMode.defaultValue;
    const cadenceSummary =
      cadenceMode === VISIBLE_OPTIMIZED_THINKING_CADENCE
        ? `${schema.thinkingCadenceMode.summary(cadenceMode)} · ${formatAdvancedValue(
            "optimizedFrameBudgetFps",
            schema.optimizedFrameBudgetFps,
            values.optimizedFrameBudgetFps ?? schema.optimizedFrameBudgetFps.defaultValue
          )} · ${formatAdvancedValue(
            "optimizedSpeedMultiplier",
            schema.optimizedSpeedMultiplier,
            values.optimizedSpeedMultiplier ?? schema.optimizedSpeedMultiplier.defaultValue
          )}`
        : schema.thinkingCadenceMode.summary(cadenceMode);
    return [
      cadenceSummary,
      schema.loadingTextMode.summary(values.loadingTextMode ?? schema.loadingTextMode.defaultValue),
      schema.pulseMode.summary(values.pulseMode ?? schema.pulseMode.defaultValue),
      schema.logoShimmerMode.summary(values.logoShimmerMode ?? schema.logoShimmerMode.defaultValue),
    ].filter(Boolean);
  }
  const schema = ADVANCED_OPTION_SCHEMA[optionKey] || {};
  const chips = [];
  for (const [key, definition] of Object.entries(schema)) {
    const value = values[key] ?? definition.defaultValue;
    if (definition.locked && value === true) {
      chips.push(`${definition.label || key} locked`);
      continue;
    }
    if (definition.summary) {
      chips.push(definition.summary(value));
      continue;
    }
    chips.push(formatAdvancedValue(key, definition, value));
  }
  return chips.filter(Boolean);
}

function controllerDisclosure(optionKey, isExpanded, onToggle) {
  const button = document.createElement("button");
  button.type = "button";
  button.className =
    "border-token-border inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-sm text-token-text-primary hover:bg-token-list-hover-background cursor-interaction focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-token-focus-border";
  button.setAttribute("aria-expanded", String(isExpanded));
  button.setAttribute("aria-controls", `codexpp-low-gpu-controller-${optionKey}`);
  button.innerHTML =
    `<span>${isExpanded ? "Hide" : "Configure"}</span>` +
    `<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true" class="text-token-text-secondary">` +
    `<path d="${isExpanded ? "M5 12l5-5 5 5" : "M5 8l5 5 5-5"}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onToggle();
  });
  return button;
}

function switchControl(initial, label, onChange) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("role", "switch");
  btn.setAttribute("aria-label", label);
  const pill = document.createElement("span");
  const knob = document.createElement("span");
  knob.className =
    "rounded-full border border-[color:var(--gray-0)] bg-[color:var(--gray-0)] shadow-sm transition-transform duration-200 ease-out h-4 w-4";
  pill.appendChild(knob);

  const apply = (on) => {
    btn.setAttribute("aria-checked", String(on));
    btn.className =
      "inline-flex items-center text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-token-focus-border focus-visible:rounded-full cursor-interaction";
    pill.className =
      "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 ease-out h-5 w-8 " +
      (on ? "bg-token-charts-blue" : "bg-token-foreground/20");
    knob.style.transform = on ? "translateX(14px)" : "translateX(2px)";
  };

  apply(initial);
  btn.appendChild(pill);
  btn.addEventListener("click", async () => {
    const next = btn.getAttribute("aria-checked") !== "true";
    apply(next);
    await onChange?.(next);
  });
  return btn;
}

function controllerPanel(optionKey, schema, values, touched, enabled, highlighted, onChange, onReset) {
  const panel = document.createElement("div");
  panel.id = `codexpp-low-gpu-controller-${optionKey}`;
  panel.className =
    "border-token-border flex min-w-0 flex-col gap-3 border-t bg-token-foreground/5 p-3 " +
    (enabled ? "" : "opacity-80");

  const header = document.createElement("div");
  header.className = "flex min-w-0 items-center justify-between gap-3";
  const titleWrap = document.createElement("div");
  titleWrap.className = "flex min-w-0 flex-col gap-1";
  const title = document.createElement("div");
  title.className = "text-token-text-primary text-sm font-medium";
  title.textContent = controllerTitle(optionKey);
  const subtitle = document.createElement("div");
  subtitle.className = "text-token-text-secondary text-xs";
  subtitle.textContent = enabled
    ? "Fine tune this controller without changing other rows."
    : "Prepared values are saved, but this controller is currently off.";
  titleWrap.append(title, subtitle);
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className =
    "rounded-lg px-2 py-1 text-xs text-token-text-link-foreground hover:bg-token-foreground/10 cursor-interaction";
  reset.textContent = "Reset";
  reset.addEventListener("click", onReset);
  header.append(titleWrap, reset);
  panel.appendChild(header);

  const groups = groupAdvancedEntries(schema);
  for (const [groupTitle, entries] of groups) {
    panel.appendChild(
      controllerGroup(
        groupTitle,
        entries.map(([key, definition]) =>
          advancedFieldRow(
            optionKey,
            key,
            definition,
            values[key],
            touched.includes(key),
            highlighted?.optionKey === optionKey && (!highlighted.fieldKey || highlighted.fieldKey === key),
            (value) => onChange(key, value),
            values
          )
        )
      )
    );
  }

  return panel;
}

function controllerGroup(title, rows) {
  const group = document.createElement("div");
  group.className = "border-token-border min-w-0 rounded-lg border bg-token-foreground/5";
  const heading = document.createElement("div");
  heading.className = "border-token-border border-b px-3 py-2 text-xs font-medium uppercase text-token-text-secondary";
  heading.textContent = title;
  const body = document.createElement("div");
  body.className = "flex min-w-0 flex-col divide-y-[0.5px] divide-token-border";
  body.append(...rows);
  group.append(heading, body);
  return group;
}

function advancedFieldRow(optionKey, key, definition, value, touched, highlighted, onChange, allValues = null) {
  const values = allValues || { [key]: value };
  const active = isAdvancedFieldActive(definition, values);
  const row = document.createElement("div");
  row.className = "min-w-0 gap-3 p-3";
  if (!active) row.classList.add("opacity-60");
  row.setAttribute("data-codexpp-low-gpu-field-active", String(active));
  row.style.display = "grid";
  row.style.gridTemplateColumns = "repeat(auto-fit, minmax(min(100%, 320px), 1fr))";
  row.style.alignItems = "center";
  row.style.columnGap = "24px";
  row.style.rowGap = "12px";
  if (highlighted) {
    row.style.boxShadow = "inset 0 0 0 1px var(--color-token-focus-border, currentColor)";
    row.style.borderRadius = "0.5rem";
  }
  const left = document.createElement("div");
  left.className = "flex min-w-0 flex-col gap-1";
  const labelRow = document.createElement("div");
  labelRow.className = "flex min-w-0 flex-wrap items-center gap-2";
  const label = document.createElement("div");
  label.className = "min-w-0 text-sm text-token-text-primary";
  label.textContent = definition.label || key;
  labelRow.appendChild(label);
  const badge = riskBadge(definition.locked ? "locked" : definition.risk || inferRisk(optionKey, key));
  if (badge) labelRow.appendChild(badge);
  if (touched) {
    const custom = document.createElement("span");
    custom.className = "rounded-full bg-token-foreground/10 px-2 py-0.5 text-xs text-token-text-secondary";
    custom.textContent = "Custom";
    labelRow.appendChild(custom);
  }
  const helper = document.createElement("div");
  helper.className = "text-token-text-secondary min-w-0 text-xs";
  helper.textContent = active
    ? definition.helper || defaultHelperFor(definition)
    : definition.inactiveHelper || "This sub-control does not affect the currently selected mode.";
  left.append(labelRow, helper);
  row.appendChild(left);

  const controlWrap = document.createElement("div");
  controlWrap.className = "min-w-0 items-center gap-2";
  controlWrap.style.display = "grid";
  controlWrap.style.gridTemplateColumns = definition.locked ? "minmax(0, 1fr)" : "minmax(0, 1fr) 68px";
  controlWrap.style.width = "100%";
  const controlColumn = document.createElement("div");
  controlColumn.className = "flex min-w-0 flex-col gap-1";
  if (definition.type === "enum") {
    controlColumn.appendChild(segmentedField(definition, value, onChange, !active));
  } else if (definition.type === "number") {
    controlColumn.appendChild(sliderField(definition, value, onChange, !active));
  } else if (definition.locked) {
    controlColumn.appendChild(lockedSafetyField(value === true, definition.label || key));
  } else {
    controlColumn.appendChild(booleanField(value === true, definition.label || key, onChange, !active));
  }
  const effect = fieldEffectText(definition, value, values, active);
  if (effect) {
    const effectNode = document.createElement("div");
    effectNode.className = "text-token-text-secondary min-w-0 text-[11px] leading-snug";
    effectNode.textContent = effect;
    controlColumn.appendChild(effectNode);
  }
  controlWrap.appendChild(controlColumn);

  if (!definition.locked) {
    const defaultButton = document.createElement("button");
    defaultButton.type = "button";
    defaultButton.className =
      "rounded-lg px-2 py-1 text-xs text-token-text-link-foreground hover:bg-token-foreground/10 cursor-interaction";
    defaultButton.textContent = "Default";
    defaultButton.style.visibility = touched ? "visible" : "hidden";
    defaultButton.tabIndex = touched ? 0 : -1;
    defaultButton.setAttribute("aria-hidden", touched ? "false" : "true");
    defaultButton.addEventListener("click", () => onChange(definition.defaultValue));
    controlWrap.appendChild(defaultButton);
  }

  row.appendChild(controlWrap);

  return row;
}

function isAdvancedFieldActive(definition, values) {
  if (definition.locked) return true;
  if (typeof definition.activeWhen !== "function") return true;
  try {
    return definition.activeWhen(values) === true;
  } catch {
    return true;
  }
}

function fieldEffectText(definition, value, values, active) {
  if (!active) return definition.inactiveHelper || "No effect with the current mode.";
  if (definition.effects && value in definition.effects) return definition.effects[value];
  if (typeof definition.effect === "function") {
    try {
      return definition.effect(value, values);
    } catch {
      return "";
    }
  }
  return definition.effect || "";
}

function segmentedField(definition, value, onChange, disabled = false) {
  const wrap = document.createElement("div");
  wrap.className = "border-token-border rounded-lg border bg-token-foreground/5 p-0.5";
  wrap.style.display = "grid";
  wrap.style.gridTemplateColumns = `repeat(${definition.values.length}, minmax(0, 1fr))`;
  wrap.style.width = "100%";
  wrap.style.minHeight = "44px";
  for (const item of definition.values) {
    const button = document.createElement("button");
    button.type = "button";
    button.className =
      "min-w-0 rounded-md px-2 py-1 text-xs cursor-interaction focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-token-focus-border " +
      (value === item ? "bg-token-foreground/15 text-token-text-primary" : "text-token-text-secondary hover:bg-token-foreground/10");
    button.style.whiteSpace = "normal";
    button.style.overflowWrap = "anywhere";
    button.style.lineHeight = "1.15";
    button.style.textAlign = "center";
    button.style.minHeight = "38px";
    button.setAttribute("aria-pressed", String(value === item));
    button.textContent = definition.labels?.[item] || item;
    button.disabled = definition.locked === true || disabled;
    button.addEventListener("click", () => onChange(item));
    wrap.appendChild(button);
  }
  return wrap;
}

function booleanField(initial, label, onChange, disabled = false) {
  const control = switchControl(initial, label, onChange);
  control.disabled = disabled;
  if (disabled) control.classList.add("opacity-60");
  return control;
}

function lockedSafetyField(initial, label) {
  const wrap = document.createElement("div");
  wrap.className = "inline-flex items-center gap-2 rounded-full bg-token-foreground/10 px-2 py-1 text-xs text-token-text-secondary";
  const dot = document.createElement("span");
  dot.className = "h-1.5 w-1.5 rounded-full bg-token-charts-green";
  const text = document.createElement("span");
  text.textContent = initial ? `${label} locked` : "Locked off";
  wrap.append(dot, text);
  return wrap;
}

function sliderField(definition, value, onChange, disabled = false) {
  const wrap = document.createElement("div");
  wrap.className = "flex min-w-0 items-center gap-3";
  wrap.style.width = "100%";
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(definition.min);
  input.max = String(definition.max);
  input.step = String(definition.step || 1);
  input.value = String(value);
  input.disabled = definition.locked === true || disabled;
  input.className = "min-w-0 flex-1 accent-[color:var(--color-token-text-link)]";
  const valueNode = document.createElement("div");
  valueNode.className = "rounded-md bg-token-foreground/10 px-2 py-1 text-center text-xs tabular-nums text-token-text-secondary";
  valueNode.style.minWidth = "76px";
  const renderValue = (next) => {
    valueNode.textContent = formatAdvancedValue("", definition, next);
  };
  renderValue(value);
  input.addEventListener("input", () => renderValue(input.value));
  input.addEventListener("change", () => onChange(Number(input.value)));
  wrap.append(input, valueNode);
  return wrap;
}

function riskBadge(risk) {
  if (!risk || risk === "safe") return null;
  const badge = document.createElement("span");
  const tone =
    risk === "maximum"
      ? "border-token-charts-red text-token-charts-red"
      : risk === "experimental"
        ? "border-token-charts-yellow text-token-charts-yellow"
        : risk === "locked"
          ? "border-token-charts-green text-token-charts-green"
          : risk === "strong"
            ? "border-token-charts-yellow text-token-charts-yellow"
            : "border-token-border text-token-text-secondary";
  badge.className = `rounded-full border px-2 py-0.5 text-xs ${tone}`;
  badge.textContent =
    risk === "maximum"
      ? "Maximum"
      : risk === "experimental"
        ? "Experimental"
        : risk === "locked"
          ? "Locked"
          : risk === "strong"
            ? "Strong"
            : "Safe";
  return badge;
}

function groupAdvancedEntries(schema) {
  const groups = new Map();
  for (const [key, definition] of Object.entries(schema)) {
    const group = definition.group || inferFieldGroup("", key);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push([key, definition]);
  }
  const order = [
    "Mode",
    "Thinking Cadence",
    "Loading Text",
    "Pulse Surfaces",
    "Brand/Logo",
    "Timing",
    "Scope",
    "Replacement",
    "Safety",
    "Limits",
    "Diagnostics",
  ];
  return [...groups.entries()].sort((a, b) => {
    const left = order.indexOf(a[0]);
    const right = order.indexOf(b[0]);
    return (left === -1 ? 999 : left) - (right === -1 ? 999 : right);
  });
}

function inferFieldGroup(optionKey, key) {
  if (key.includes("rate") || key.includes("Rate") || key.includes("Ms") || key.includes("duration") || key.includes("Window")) {
    return "Timing";
  }
  if (key.includes("scope") || key.includes("Scope") || key.includes("axis") || key.includes("activation")) return "Scope";
  if (key.includes("exclude") || key.includes("preserve") || key.includes("never") || key.includes("allow")) return "Safety";
  if (key.includes("limit") || key.includes("Limit") || key.includes("max") || key.includes("Max") || key.includes("nodes")) return "Limits";
  if (key.includes("style") || key.includes("fill") || key.includes("token")) return "Replacement";
  return "Mode";
}

function inferRisk(optionKey, key) {
  if (optionKey.includes("experimental")) return "experimental";
  if (optionKey.includes("hardStop") || key.includes("force") || key.includes("opaque")) return "maximum";
  if (optionKey.includes("Backdrop") || optionKey.includes("WillChange") || optionKey.includes("Transitions")) return "strong";
  return "safe";
}

function controllerTitle(optionKey) {
  if (optionKey.includes("Scroll") || optionKey.includes("scroll")) return "Scroll Director";
  if (optionKey.includes("Spinner") || optionKey.includes("Animations") || optionKey.includes("Inactive")) return "Motion Governor";
  if (optionKey.includes("Shimmer") || optionKey.includes("Thinking")) return "Placeholder Designer";
  if (optionKey.includes("Backdrop") || optionKey.includes("Opaque") || optionKey.includes("Shadows") || optionKey.includes("WillChange")) return "Compositor Shield";
  if (optionKey.includes("debug")) return "Render Budget";
  if (optionKey.includes("ContentVisibility")) return "Experimental Lab";
  return "Controller";
}

function formatAdvancedValue(key, definition, value) {
  if (definition.type === "enum") return String(definition.labels?.[value] || value);
  if (definition.type === "boolean") return value ? definition.label || key : "Off";
  if (definition.type === "number") {
    const display = formatCompactNumber(value);
    if (definition.unit) return `${display}${definition.unit}`;
    if ((definition.label || key).toLowerCase().includes("rate")) return `${display}x`;
    return display;
  }
  return String(value);
}

function formatCompactNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return Number.isInteger(number) ? String(number) : number.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function defaultHelperFor(definition) {
  if (definition.locked) return "Safety value enforced by the tweak.";
  if (definition.type === "number") return "Bounded value validated before it reaches the renderer controller.";
  if (definition.type === "enum") return "Choose how this controller scopes the optimization.";
  return "Toggle this sub-control without changing the primary switch.";
}

function metricNodes(metrics) {
  const frameLabel = metrics.frameTiming
    ? metrics.frameTiming.valid
      ? `${Math.round(metrics.frameTiming.p95)}ms`
      : metrics.frameTiming.invalidReason || "Invalid sample"
    : "Run audit";
  return [
    metricNode("Running animations", String(metrics.animations.running)),
    metricNode("Edge fades", String(metrics.animations.edgeFadeRunning)),
    metricNode("Masks", String(metrics.styles.maskCount)),
    metricNode("Backdrop blur", String(metrics.styles.backdropFilterCount)),
    metricNode("Filter", String(metrics.styles.filterCount)),
    metricNode("Shimmer roots", String(metrics.shimmer?.cadencedRoots || 0)),
    metricNode(
      "Shimmer budget",
      metrics.shimmer?.configuredOptimizedFrameBudgetFps
        ? `${metrics.shimmer.configuredOptimizedFrameBudgetFps}fps / ${metrics.shimmer.configuredOptimizedStepCount} steps`
        : "n/a"
    ),
    metricNode(
      "Thinking WAAPI",
      metrics.shimmer?.observedThinkingPlaybackRate == null
        ? "n/a"
        : `${formatCompactNumber(metrics.shimmer.observedThinkingPlaybackRate)}x`
    ),
    metricNode("Pulse/ping", String(metrics.shimmer?.pulsePingCount || 0)),
    metricNode("Offscreen motion", String(metrics.animations.offscreenContinuous)),
    metricNode("Will-change", String(metrics.styles.willChangeCount)),
    metricNode("Mutations", String(metrics.mutations)),
    metricNode("Scan cost", metrics.observer?.animationScanMs ? `${Math.round(metrics.observer.animationScanMs)}ms` : "n/a"),
    metricNode("p95 frame", frameLabel),
  ];
}

function metricNode(label, value) {
  const item = document.createElement("div");
  item.className = "border-token-border rounded-md border bg-token-foreground/5 p-2";
  const valueNode = document.createElement("div");
  valueNode.className = "text-token-text-primary text-sm font-medium";
  valueNode.textContent = value;
  const labelNode = document.createElement("div");
  labelNode.className = "text-token-text-secondary text-xs";
  labelNode.textContent = label;
  item.append(valueNode, labelNode);
  return item;
}

function recommendationNodes(recommendations, onSelect = null) {
  if (recommendations.length === 0) {
    const empty = document.createElement("div");
    empty.className = "text-token-text-secondary text-sm";
    empty.textContent = "No recommendations from the latest sample.";
    return [empty];
  }

  return recommendations.map((recommendation) => {
    const item = document.createElement(onSelect && recommendation.patch ? "button" : "div");
    item.className =
      "text-left text-token-text-secondary text-sm " +
      (onSelect && recommendation.patch
        ? "rounded-md px-2 py-1 hover:bg-token-foreground/10 cursor-interaction"
        : "");
    item.textContent = recommendation.action || recommendation.title || String(recommendation);
    if (onSelect && recommendation.patch) {
      item.type = "button";
      item.addEventListener("click", () => onSelect(recommendation));
    }
    return item;
  });
}

function collectMetrics(mutations, config = null, observerStats = {}, options = {}) {
  const deep = options.deep === true;
  const animations =
    typeof document.getAnimations === "function"
      ? document.getAnimations()
      : [];
  return {
    collectedAt: new Date().toISOString(),
    animations: collectAnimationSummary({
      includeComputedNames: deep,
      includeVisibility: deep,
      animations,
    }),
    styles: collectStyleSummary(config, { computed: deep }),
    shimmer: collectShimmerSummary(config, animations),
    observer: collectObserverSummary(observerStats),
    mutations,
  };
}

function emptyMetrics() {
  return {
    collectedAt: null,
    animations: {
      total: 0,
      running: 0,
      edgeFadeRunning: 0,
      visibleContinuous: 0,
      offscreenContinuous: 0,
      byCategory: {},
      byName: {},
    },
    styles: {
      scannedElements: 0,
      maskCount: 0,
      backdropFilterCount: 0,
      filterCount: 0,
      willChangeCount: 0,
    },
    shimmer: {
      cadencedRoots: 0,
      activeCadencedRoots: 0,
      loadingTextCount: 0,
      mcpPulseCount: 0,
      logoShimmerCount: 0,
      pulsePingCount: 0,
      suppressedCadenceCount: 0,
      optimizedDurationMs: 0,
      optimizedFrameBudgetFps: 0,
      optimizedStepCount: 0,
      configuredOptimizedDurationMs: 0,
      configuredOptimizedFrameBudgetFps: 0,
      configuredOptimizedStepCount: 0,
      observedThinkingPlaybackRate: null,
      effectiveThinkingPlaybackRate: null,
      thinkingWaapiRateApplied: false,
      byKind: {},
    },
    mutations: 0,
    observer: {
      animationScanMs: 0,
      advisorScanMs: 0,
    },
  };
}

function collectAnimationSummary(options = {}) {
  const includeComputedNames = options.includeComputedNames === true;
  const includeVisibility = options.includeVisibility === true;
  const animations = Array.isArray(options.animations) ? options.animations : null;
  const summary = {
    total: 0,
    running: 0,
    edgeFadeRunning: 0,
    visibleContinuous: 0,
    offscreenContinuous: 0,
    byCategory: {},
    byName: {},
  };

  if (!animations && typeof document.getAnimations !== "function") return summary;

  for (const animation of animations || document.getAnimations()) {
    const target = animation.effect?.target;
    if (!(target instanceof Element)) continue;
    const timing = safeTiming(animation);
    const category = classifyAnimation(animation, target, { includeComputedName: includeComputedNames });
    const name = animationNameFromAnimation(animation) || (includeComputedNames ? safeAnimationName(target) : "");
    const continuous = isContinuousTiming(timing);
    const running = animation.playState === "running";
    summary.total += 1;
    if (running) summary.running += 1;
    if (running && category === "edge-fade") summary.edgeFadeRunning += 1;
    if (continuous && includeVisibility) {
      if (isNearViewport(target)) summary.visibleContinuous += 1;
      else summary.offscreenContinuous += 1;
    }
    summary.byCategory[category] = (summary.byCategory[category] || 0) + 1;
    if (name) summary.byName[name] = (summary.byName[name] || 0) + 1;
  }

  return summary;
}

function collectStyleSummary(config = null, options = {}) {
  if (options.computed !== true) return collectMarkerStyleSummary();
  const maxNodes = getAdvancedValue(config, "debugDomLayer", "maxStyleScanNodes");
  const candidates = [
    ...document.querySelectorAll(
      '[class*="mask"], [class*="blur"], [class*="filter"], [class*="will-change"], [style]'
    ),
  ].slice(0, maxNodes);
  let maskCount = 0;
  let backdropFilterCount = 0;
  let filterCount = 0;
  let willChangeCount = 0;

  for (const node of candidates) {
    if (!(node instanceof Element)) continue;
    let style;
    try {
      style = getComputedStyle(node);
    } catch {
      continue;
    }

    if (style.maskImage !== "none" || style.webkitMaskImage !== "none") maskCount += 1;
    if (style.backdropFilter !== "none" || style.webkitBackdropFilter !== "none") backdropFilterCount += 1;
    if (style.filter !== "none") filterCount += 1;
    if (style.willChange && style.willChange !== "auto") willChangeCount += 1;
  }

  return {
    scannedElements: candidates.length,
    maskCount,
    backdropFilterCount,
    filterCount,
    willChangeCount,
  };
}

function collectShimmerSummary(config = null, animations = null) {
  const mode = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingCadenceMode");
  const sweepDurationMs = getAdvancedValue(config, "disableCosmeticShimmer", "thinkingSweepDurationMs");
  const optimizedFrameBudgetFps = getAdvancedValue(config, "disableCosmeticShimmer", "optimizedFrameBudgetFps");
  const optimizedSpeedMultiplier = getAdvancedValue(config, "disableCosmeticShimmer", "optimizedSpeedMultiplier");
  const optimizedConfigured =
    config?.options?.disableCosmeticShimmer === true &&
    mode === VISIBLE_OPTIMIZED_THINKING_CADENCE;
  const configuredOptimizedDurationMs =
    optimizedConfigured
      ? optimizedShimmerDurationMs(sweepDurationMs, optimizedSpeedMultiplier)
      : 0;
  const configuredOptimizedStepCount =
    optimizedConfigured
      ? optimizedShimmerFrameSteps(configuredOptimizedDurationMs, optimizedFrameBudgetFps)
      : 0;
  const summary = {
    cadencedRoots: 0,
    activeCadencedRoots: 0,
    loadingTextCount: 0,
    mcpPulseCount: 0,
    logoShimmerCount: 0,
    pulsePingCount: 0,
    suppressedCadenceCount: Number(document.documentElement?.getAttribute?.("data-codexpp-low-gpu-shimmer-suppressed") || 0),
    optimizedDurationMs: configuredOptimizedDurationMs,
    optimizedFrameBudgetFps: optimizedConfigured ? optimizedFrameBudgetFps : 0,
    optimizedStepCount: configuredOptimizedStepCount,
    configuredOptimizedDurationMs,
    configuredOptimizedFrameBudgetFps: optimizedConfigured ? optimizedFrameBudgetFps : 0,
    configuredOptimizedStepCount,
    observedThinkingPlaybackRate: null,
    effectiveThinkingPlaybackRate: null,
    thinkingWaapiRateApplied: false,
    byKind: {},
  };
  for (const element of document.querySelectorAll(`[${SHIMMER_KIND_ATTR}]`)) {
    const kind = element.getAttribute(SHIMMER_KIND_ATTR) || "unknown";
    summary.byKind[kind] = (summary.byKind[kind] || 0) + 1;
    if (kind === "thinking-cadenced-root") {
      summary.cadencedRoots += 1;
      if (elementClassText(element).toLowerCase().includes("cadencedshimmeractive")) summary.activeCadencedRoots += 1;
    } else if (kind === "loading-text") {
      summary.loadingTextCount += 1;
    } else if (kind === "mcp-pulse") {
      summary.mcpPulseCount += 1;
    } else if (kind === "logo-shimmer") {
      summary.logoShimmerCount += 1;
    } else if (kind === "tailwind-pulse" || kind === "tailwind-ping") {
      summary.pulsePingCount += 1;
    }
  }
  const animationList =
    Array.isArray(animations)
      ? animations
      : typeof document.getAnimations === "function"
        ? document.getAnimations()
        : [];
  if (animationList.length > 0) {
    for (const animation of animationList) {
      const target = animation.effect?.target;
      if (!(target instanceof Element)) continue;
      const kind = target.getAttribute?.(SHIMMER_KIND_ATTR) || "";
      const classText = ancestorClassText(target).toLowerCase();
      if (kind !== "thinking-cadenced-root" && !classText.includes("cadencedshimmer")) continue;
      const rate = Number(animation.playbackRate ?? 1);
      if (!Number.isFinite(rate)) continue;
      if (Math.abs(rate - 1) > 0.001) {
        summary.observedThinkingPlaybackRate = rate;
        summary.effectiveThinkingPlaybackRate = rate;
        summary.thinkingWaapiRateApplied = true;
      } else if (summary.observedThinkingPlaybackRate == null) {
        summary.observedThinkingPlaybackRate = 1;
        summary.effectiveThinkingPlaybackRate = 1;
      }
    }
  }
  return summary;
}

function collectMarkerStyleSummary() {
  const maskCount = document.querySelectorAll(
    '[class*="vertical-scroll-fade-mask"], [class*="horizontal-scroll-fade-mask"]'
  ).length;
  return {
    scannedElements: 0,
    maskCount,
    backdropFilterCount: document.querySelectorAll(`[${BLUR_SURFACE_ATTR}]`).length,
    filterCount: 0,
    willChangeCount: document.querySelectorAll(`[${WILL_CHANGE_RESET_ATTR}]`).length,
  };
}

function collectObserverSummary(observerStats = {}) {
  return {
    animationScanMs: observerStats["animation-scan"]?.lastDurationMs || 0,
    advisorScanMs: observerStats["advisor-metrics"]?.lastDurationMs || 0,
    shimmerScanMs: observerStats["shimmer-tagging"]?.lastDurationMs || 0,
  };
}

function recommend(metrics) {
  const recommendations = [];
  if (metrics.animations.edgeFadeRunning > 0) {
    recommendations.push({
      id: "scroll.fade.mode",
      title: "Scroll budget",
      action: "Set Static scroll fades > Mode to Active only.",
      patch: { option: "disableScrollFadeMaskAnimation", advancedKey: "mode", value: "active-only" },
    });
  }
  if (metrics.styles.maskCount > 10) {
    recommendations.push({
      id: "scroll.active-scrollers",
      title: "Scroll masks are high",
      action: "Tune Active scroll fades only > Max active scrollers.",
      patch: { option: "activeScrollFadesOnly", advancedKey: "maxActiveScrollers", value: 1 },
    });
  }
  if (metrics.styles.backdropFilterCount > 0) {
    recommendations.push({
      id: "compositor.blur.scope",
      title: "Compositor budget",
      action: "Review Replace backdrop blur > Scope.",
      patch: { option: "disableBackdropBlur", advancedKey: "scope", value: "tagged-only" },
    });
  }
  if (metrics.animations.visibleContinuous > 3) {
    recommendations.push({
      id: "spinner.playback-rate",
      title: "Animation budget",
      action: "Set Slow visible spinners > Playback rate near 0.55.",
      patch: { option: "throttleStatusSpinners", advancedKey: "playbackRate", value: 0.55 },
    });
  }
  if ((metrics.shimmer?.activeCadencedRoots || 0) > 0 || (metrics.shimmer?.suppressedCadenceCount || 0) > 2) {
    recommendations.push({
      id: "shimmer.thinking-cadence",
      title: "Thinking shimmer cadence",
      action: "Set Static shimmer and pulse > Thinking cadence to Optimized shimmer.",
      patch: {
        option: "disableCosmeticShimmer",
        advancedKey: "thinkingCadenceMode",
        value: VISIBLE_OPTIMIZED_THINKING_CADENCE,
      },
    });
  }
  if ((metrics.shimmer?.loadingTextCount || 0) > 2) {
    recommendations.push({
      id: "shimmer.loading-text",
      title: "Loading text shimmer",
      action: "Set Static shimmer and pulse > Loading text to Static gradient.",
      patch: { option: "disableCosmeticShimmer", advancedKey: "loadingTextMode", value: "static-gradient" },
    });
  }
  if ((metrics.shimmer?.pulsePingCount || 0) + (metrics.shimmer?.mcpPulseCount || 0) > 2) {
    recommendations.push({
      id: "shimmer.pulse-surfaces",
      title: "Pulse shimmer",
      action: "Set Static shimmer and pulse > Pulse surfaces to Static opacity.",
      patch: { option: "disableCosmeticShimmer", advancedKey: "pulseMode", value: "static-opacity" },
    });
  }
  if (metrics.frameTiming?.valid && metrics.frameTiming.p95 > 33) {
    recommendations.push({
      id: "frame.budget",
      title: "Frame budget",
      action: "Open Slow visible spinners and reduce playback rate.",
      patch: { option: "throttleStatusSpinners", advancedKey: "playbackRate", value: 0.55 },
    });
  }
  return recommendations;
}

async function collectFrameTiming(durationMs, shouldAbort = () => false) {
  const intervals = [];
  let frames = 0;
  let last = null;
  let aborted = false;
  const start = performance.now();

  await new Promise((resolve) => {
    let watchdog = null;
    let cancellationTimer = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (watchdog) window.clearTimeout(watchdog);
      if (cancellationTimer) window.clearInterval(cancellationTimer);
      resolve();
    };
    const step = (time) => {
      if (done) return;
      if (shouldAbort()) {
        aborted = true;
        finish();
        return;
      }
      if (last !== null) intervals.push(time - last);
      last = time;
      frames += 1;
      if (performance.now() - start >= durationMs) {
        finish();
        return;
      }
      requestAnimationFrame(step);
    };
    watchdog = window.setTimeout(finish, durationMs + 1000);
    cancellationTimer = window.setInterval(() => {
      if (shouldAbort()) {
        aborted = true;
        finish();
      }
    }, 250);
    requestAnimationFrame(step);
  });

  const sorted = [...intervals].sort((a, b) => a - b);
  const p95 = percentile(sorted, 0.95);
  const max = sorted.length ? sorted[sorted.length - 1] : 0;
  const droppedFrames = intervals.filter((value) => value > 24).length;
  const seconds = Math.max(1, (performance.now() - start) / 1000);
  const hidden = document.hidden || document.visibilityState !== "visible";
  const sampleCount = intervals.length;
  const valid = !aborted && !hidden && sampleCount >= 10;
  const invalidReason = valid
    ? null
    : aborted
      ? "audit-aborted"
      : hidden
        ? "page-hidden"
        : "insufficient-samples";
  return {
    durationMs,
    frames,
    sampleCount,
    valid,
    invalidReason,
    fps: frames / seconds,
    p95,
    max,
    droppedFrames,
  };
}

function percentile(sorted, percent) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * percent) - 1));
  return sorted[index];
}

function safeTiming(animation) {
  try {
    return animation.effect?.getTiming?.() || {};
  } catch {
    return {};
  }
}

function isContinuousTiming(timing) {
  const iterations = timing.iterations;
  const duration = Number(timing.duration) || 0;
  return iterations === Infinity || iterations === "Infinity" || Number(iterations) > 1 || duration >= 900;
}

function classifyAnimation(animation, target, options = {}) {
  const classText = options.classText || ancestorClassText(target, 5).toLowerCase();
  const name =
    options.animationName ||
    animationNameFromAnimation(animation) ||
    (options.includeComputedName === false ? "" : safeAnimationName(target));
  const combined = `${classText} ${name}`;

  if (combined.includes("scroll-fade-mask") || combined.includes("edge-fade")) return "edge-fade";
  if (combined.includes("animate-spin") || combined.includes("spin")) return "spinner";
  if (
    combined.includes("shimmer") ||
    combined.includes("pulse") ||
    combined.includes("skeleton") ||
    combined.includes("animate-ping") ||
    combined.includes("cadenced") ||
    combined.includes("thinking")
  ) {
    return "shimmer";
  }
  return "other";
}

function animationNameFromAnimation(animation) {
  const name = animation?.animationName;
  return typeof name === "string" ? name.toLowerCase() : "";
}

function elementClassText(element) {
  if (!element) return "";
  const value = element.className;
  if (typeof value === "string") return value;
  if (value && typeof value.baseVal === "string") return value.baseVal;
  return "";
}

function ancestorClassText(element, maxDepth = 8) {
  const parts = [];
  let node = element;
  let depth = 0;
  while (node instanceof Element && depth < maxDepth) {
    const classText = elementClassText(node);
    if (classText) parts.push(classText);
    node = node.parentElement;
    depth += 1;
  }
  return parts.join(" ");
}

function safeAnimationName(element) {
  try {
    return getComputedStyle(element).animationName.toLowerCase();
  } catch {
    return "";
  }
}

function safeComputedStyle(element) {
  try {
    return getComputedStyle(element);
  } catch {
    return null;
  }
}

function isNearViewport(element) {
  return isNearViewportWithBuffer(
    element,
    ADVANCED_OPTION_SCHEMA.pauseOffscreenContinuousAnimations.viewportBufferPx.defaultValue
  );
}

function isNearViewportWithBuffer(element, buffer) {
  if (!element.isConnected || element.getClientRects().length === 0) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const width = window.innerWidth || document.documentElement.clientWidth || 0;
  const height = window.innerHeight || document.documentElement.clientHeight || 0;
  return rect.bottom >= -buffer && rect.top <= height + buffer && rect.right >= -buffer && rect.left <= width + buffer;
}

function isContentVisibilitySafe(element, config = null) {
  if (!(element instanceof HTMLElement)) return false;
  if (!element.isConnected) return false;
  if (element.contains(document.activeElement)) return false;
  if (element.matches("input, textarea, select, button, [role='button'], [role='dialog'], [contenteditable='true']")) {
    return false;
  }
  if (
    element.closest(
      "input, textarea, select, button, [role='button'], [role='dialog'], [contenteditable='true'], form, [data-radix-popper-content-wrapper]"
    )
  ) {
    return false;
  }

  const combined = ancestorClassText(element).toLowerCase();
  if (
    combined.includes("composer") ||
    combined.includes("settings") ||
    combined.includes("modal") ||
    combined.includes("dialog") ||
    combined.includes("popover") ||
    combined.includes("dropdown") ||
    combined.includes("menu") ||
    combined.includes("stream") ||
    combined.includes("animate-spin")
  ) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.height >= getAdvancedValue(config, "experimentalContentVisibility", "minHeight") && rect.width >= 120;
}

function removeContentVisibilityMarkers(elements) {
  const targets = elements ? [...elements] : [...document.querySelectorAll(`[${CONTENT_VISIBILITY_ATTR}]`)];
  for (const element of targets) {
    element.removeAttribute?.(CONTENT_VISIBILITY_ATTR);
  }
}
