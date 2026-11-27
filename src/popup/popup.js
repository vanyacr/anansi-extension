/* global AnansiDefaults */
(function () {
  "use strict";

  let settings = Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS);
  let activeTab = null;
  let activeHost = "";

  const els = {
    enabled: document.getElementById("toggle-enabled"),
    statTime: document.getElementById("stat-time"),
    statLoad: document.getElementById("stat-load"),
    statHost: document.getElementById("stat-host"),
    presetBtns: Array.from(document.querySelectorAll(".preset-btn")),
    bionic: document.getElementById("opt-bionic"),
    ruler: document.getElementById("opt-ruler"),
    font: document.getElementById("opt-font"),
    clutter: document.getElementById("opt-clutter"),
    calm: document.getElementById("opt-calm"),
    rangeLine: document.getElementById("range-line"),
    valLine: document.getElementById("val-line"),
    rangeLetter: document.getElementById("range-letter"),
    valLetter: document.getElementById("val-letter"),
    selectTint: document.getElementById("select-tint"),
    btnSummarize: document.getElementById("btn-summarize"),
    btnSimplify: document.getElementById("btn-simplify"),
    btnTts: document.getElementById("btn-tts"),
    btnSaveSite: document.getElementById("btn-save-site"),
    btnOptions: document.getElementById("btn-options"),
    status: document.getElementById("status-msg")
  };

  function setStatus(text) {
    els.status.textContent = text;
    if (text) {
      setTimeout(() => {
        if (els.status.textContent === text) els.status.textContent = "";
      }, 2800);
    }
  }

  async function ensureContentReady(tabId) {
    try {
      return await chrome.tabs.sendMessage(tabId, { type: "ANANSI_GET_STATS" });
    } catch {
      await chrome.scripting.insertCSS({
        target: { tabId },
        files: ["src/content/content.css"]
      });
      await chrome.scripting.executeScript({
        target: { tabId },
        files: [
          "src/shared/defaults.js",
          "src/shared/text-engine.js",
          "src/content/content.js"
        ]
      });
      return await chrome.tabs.sendMessage(tabId, { type: "ANANSI_GET_STATS" });
    }
  }

  function renderUI() {
    const view = AnansiDefaults.resolveSettingsForHost(settings, activeHost);
    els.enabled.checked = Boolean(view.enabled);
    els.bionic.checked = Boolean(view.bionicReading);
    els.ruler.checked = Boolean(view.focusRuler);
    els.font.checked = Boolean(view.dyslexiaFont);
    els.clutter.checked = Boolean(view.reduceClutter);
    els.calm.checked = Boolean(view.calmSensory);

    els.rangeLine.value = String(view.lineHeight || 1.5);
    els.valLine.textContent = Number(view.lineHeight || 1.5).toFixed(1);
    els.rangeLetter.value = String(view.letterSpacing || 0);
    els.valLetter.textContent = `${Number(view.letterSpacing || 0).toFixed(2)}em`;
    els.selectTint.value = view.tintTheme || "none";

    const activePreset = view.enabled ? view.activePreset : "off";
    els.presetBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === activePreset);
    });
  }

  async function persistAndPush(patch) {
    Object.assign(settings, patch);
    await chrome.storage.sync.set(settings);
    renderUI();
    if (activeTab && activeTab.id && /^https?:/.test(activeTab.url || "")) {
      try {
        await chrome.tabs.sendMessage(activeTab.id, {
          type: "ANANSI_APPLY_SETTINGS",
          settings
        });
      } catch {
        // Non-web or restricted tab
      }
    }
  }

  function applyPreset(presetId) {
    const preset = AnansiDefaults.PRESETS[presetId];
    if (!preset) return;
    persistAndPush({
      activePreset: presetId,
      ...preset.settings
    });
    setStatus(`Applied ${preset.label} mode`);
  }

  async function init() {
    const stored = await chrome.storage.sync.get(null);
    settings = Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS, stored || {});

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tab || null;

    if (activeTab && activeTab.id && /^https?:/.test(activeTab.url || "")) {
      try {
        activeHost = new URL(activeTab.url).hostname;
        els.statHost.textContent = activeHost;
        const info = await ensureContentReady(activeTab.id);
        if (info && info.stats) {
          els.statTime.textContent = `${info.stats.readingMinutes} min read`;
          els.statLoad.textContent = `Load: ${info.stats.loadLevel}`;
        }
        if (info && info.speaking) {
          els.btnTts.textContent = "Stop Audio";
        }
      } catch {
        els.statHost.textContent = "Restricted page";
      }
    } else {
      els.statHost.textContent = "Open a webpage";
    }

    renderUI();

    els.enabled.addEventListener("change", () => {
      if (els.enabled.checked && settings.activePreset === "off") {
        applyPreset("adhd");
      } else {
        persistAndPush({ enabled: els.enabled.checked });
      }
    });

    els.presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
    });

    const toggleMap = [
      [els.bionic, "bionicReading"],
      [els.ruler, "focusRuler"],
      [els.font, "dyslexiaFont"],
      [els.clutter, "reduceClutter"],
      [els.calm, "calmSensory"]
    ];
    toggleMap.forEach(([el, key]) => {
      el.addEventListener("change", () => {
        persistAndPush({ enabled: true, activePreset: "custom", [key]: el.checked });
      });
    });

    els.rangeLine.addEventListener("input", () => {
      const v = parseFloat(els.rangeLine.value);
      els.valLine.textContent = v.toFixed(1);
      persistAndPush({ enabled: true, activePreset: "custom", lineHeight: v });
    });

    els.rangeLetter.addEventListener("input", () => {
      const v = parseFloat(els.rangeLetter.value);
      els.valLetter.textContent = `${v.toFixed(2)}em`;
      persistAndPush({ enabled: true, activePreset: "custom", letterSpacing: v });
    });

    els.selectTint.addEventListener("change", () => {
      persistAndPush({
        enabled: true,
        activePreset: "custom",
        tintTheme: els.selectTint.value
      });
    });

    els.btnSummarize.addEventListener("click", async () => {
      if (!activeTab || !activeTab.id || !/^https?:/.test(activeTab.url || "")) {
        setStatus("Open a webpage to summarize.");
        return;
      }
      await chrome.tabs.sendMessage(activeTab.id, { type: "ANANSI_TRIGGER_SUMMARIZE" });
      setStatus("Summary opened on page");
    });

    els.btnSimplify.addEventListener("click", async () => {
      if (!activeTab || !activeTab.id || !/^https?:/.test(activeTab.url || "")) {
        setStatus("Open a webpage first.");
        return;
      }
      await chrome.tabs.sendMessage(activeTab.id, { type: "ANANSI_TRIGGER_SIMPLIFY" });
      setStatus("Bite-sized view opened on page");
    });

    els.btnTts.addEventListener("click", async () => {
      if (!activeTab || !activeTab.id || !/^https?:/.test(activeTab.url || "")) {
        setStatus("Open a webpage to read aloud.");
        return;
      }
      const res = await chrome.tabs.sendMessage(activeTab.id, {
        type: "ANANSI_TOGGLE_TTS",
        rate: settings.ttsRate
      });
      els.btnTts.textContent = res && res.speaking ? "Stop Audio" : "Read Aloud";
      if (res && res.error) setStatus(res.error);
    });

    els.btnSaveSite.addEventListener("click", async () => {
      if (!activeHost) {
        setStatus("No active site detected.");
        return;
      }
      const overrides = Object.assign({}, settings.siteOverrides || {});
      overrides[activeHost] = {
        enabled: settings.enabled,
        activePreset: settings.activePreset,
        bionicReading: settings.bionicReading,
        focusRuler: settings.focusRuler,
        dyslexiaFont: settings.dyslexiaFont,
        reduceClutter: settings.reduceClutter,
        calmSensory: settings.calmSensory,
        lineHeight: settings.lineHeight,
        letterSpacing: settings.letterSpacing,
        tintTheme: settings.tintTheme
      };
      await persistAndPush({ siteOverrides: overrides });
      setStatus(`Saved preset for ${activeHost}`);
    });

    els.btnOptions.addEventListener("click", () => {
      chrome.runtime.openOptionsPage();
    });
  }

  init();
})();
