(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AnansiDefaults = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PRESETS = {
    off: {
      id: "off",
      label: "Original",
      description: "Page rendered with default site styles.",
      settings: {
        enabled: false,
        bionicReading: false,
        bionicStrength: 0.45,
        focusRuler: false,
        rulerHeight: 110,
        rulerDimOpacity: 0.55,
        dyslexiaFont: false,
        letterSpacing: 0,
        wordSpacing: 0,
        lineHeight: 1.5,
        tintTheme: "none",
        reduceClutter: false,
        calmSensory: false,
        constrainWidth: false,
        ttsRate: 1.0
      }
    },
    adhd: {
      id: "adhd",
      label: "ADHD Focus",
      description: "Bionic fixation anchors, focus reading ruler, and reduced visual clutter.",
      settings: {
        enabled: true,
        bionicReading: true,
        bionicStrength: 0.45,
        focusRuler: true,
        rulerHeight: 110,
        rulerDimOpacity: 0.58,
        dyslexiaFont: false,
        letterSpacing: 0.02,
        wordSpacing: 0.06,
        lineHeight: 1.7,
        tintTheme: "none",
        reduceClutter: true,
        calmSensory: false,
        constrainWidth: true,
        ttsRate: 1.15
      }
    },
    dyslexia: {
      id: "dyslexia",
      label: "Dyslexia Ease",
      description: "High-legibility spacing, warm cream tint, constrained line width, and gentle bionic anchors.",
      settings: {
        enabled: true,
        bionicReading: true,
        bionicStrength: 0.35,
        focusRuler: false,
        rulerHeight: 120,
        rulerDimOpacity: 0.45,
        dyslexiaFont: true,
        letterSpacing: 0.08,
        wordSpacing: 0.22,
        lineHeight: 1.9,
        tintTheme: "cream",
        reduceClutter: true,
        calmSensory: false,
        constrainWidth: true,
        ttsRate: 0.95
      }
    },
    calm: {
      id: "calm",
      label: "Sensory Calm",
      description: "Mutes harsh saturation, pauses motion/animations, and softens glare.",
      settings: {
        enabled: true,
        bionicReading: false,
        bionicStrength: 0.4,
        focusRuler: false,
        rulerHeight: 120,
        rulerDimOpacity: 0.5,
        dyslexiaFont: false,
        letterSpacing: 0.03,
        wordSpacing: 0.08,
        lineHeight: 1.75,
        tintTheme: "sage",
        reduceClutter: true,
        calmSensory: true,
        constrainWidth: true,
        ttsRate: 1.0
      }
    }
  };

  const DEFAULT_SETTINGS = {
    activePreset: "adhd",
    ...PRESETS.off.settings,
    aiProvider: "local",
    geminiApiKey: "",
    geminiModel: "gemini-2.5-flash",
    siteOverrides: {}
  };

  const TINT_THEMES = {
    none: { label: "None", bg: null, fg: null },
    cream: { label: "Warm Cream", bg: "#FAF3E0", fg: "#23211C" },
    sage: { label: "Soft Sage", bg: "#EEF4EE", fg: "#1D2620" },
    sky: { label: "Pastel Blue", bg: "#EAF2F8", fg: "#182430" },
    night: { label: "Low-Glare Dark", bg: "#181B20", fg: "#E6E8EC" }
  };

  /**
   * Merge global settings with any per-host overrides.
   */
  function resolveSettingsForHost(globalSettings, hostname) {
    const base = Object.assign({}, DEFAULT_SETTINGS, globalSettings || {});
    if (hostname && base.siteOverrides && base.siteOverrides[hostname]) {
      return Object.assign({}, base, base.siteOverrides[hostname]);
    }
    return base;
  }

  return {
    PRESETS,
    DEFAULT_SETTINGS,
    TINT_THEMES,
    resolveSettingsForHost
  };
});
