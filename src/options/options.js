/* global AnansiDefaults */
(function () {
  "use strict";

  let settings = Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS);

  const els = {
    aiProvider: document.getElementById("ai-provider"),
    geminiKey: document.getElementById("gemini-key"),
    geminiModel: document.getElementById("gemini-model"),
    bionicStrength: document.getElementById("bionic-strength"),
    valBionic: document.getElementById("val-bionic"),
    ttsRate: document.getElementById("tts-rate"),
    valTts: document.getElementById("val-tts"),
    rulerHeight: document.getElementById("ruler-height"),
    valRulerH: document.getElementById("val-ruler-h"),
    rulerDim: document.getElementById("ruler-dim"),
    valRulerDim: document.getElementById("val-ruler-dim"),
    siteList: document.getElementById("site-list"),
    btnSave: document.getElementById("btn-save"),
    btnReset: document.getElementById("btn-reset"),
    saveStatus: document.getElementById("save-status")
  };

  function renderSites() {
    const overrides = settings.siteOverrides || {};
    const hosts = Object.keys(overrides);
    els.siteList.innerHTML = "";

    if (hosts.length === 0) {
      els.siteList.innerHTML = '<p class="hint">No per-site overrides saved yet. Use "Save for this site" in the popup.</p>';
      return;
    }

    hosts.forEach((host) => {
      const row = document.createElement("div");
      row.className = "site-item";
      const label = document.createElement("span");
      label.textContent = `${host} (${overrides[host].activePreset || "custom"})`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "remove-site-btn";
      btn.textContent = "Remove";
      btn.addEventListener("click", async () => {
        delete settings.siteOverrides[host];
        await chrome.storage.sync.set({ siteOverrides: settings.siteOverrides });
        renderSites();
      });
      row.appendChild(label);
      row.appendChild(btn);
      els.siteList.appendChild(row);
    });
  }

  function renderForm() {
    els.aiProvider.value = settings.aiProvider || "local";
    els.geminiKey.value = settings.geminiApiKey || "";
    els.geminiModel.value = settings.geminiModel || "gemini-2.5-flash";

    const bionic = settings.bionicStrength ?? 0.45;
    els.bionicStrength.value = String(bionic);
    els.valBionic.textContent = `${Math.round(bionic * 100)}%`;

    const tts = settings.ttsRate ?? 1.0;
    els.ttsRate.value = String(tts);
    els.valTts.textContent = `${Number(tts).toFixed(2)}x`;

    const rh = settings.rulerHeight ?? 110;
    els.rulerHeight.value = String(rh);
    els.valRulerH.textContent = `${rh}px`;

    const rdim = settings.rulerDimOpacity ?? 0.55;
    els.rulerDim.value = String(rdim);
    els.valRulerDim.textContent = `${Math.round(rdim * 100)}%`;

    renderSites();
  }

  async function init() {
    const stored = await chrome.storage.sync.get(null);
    settings = Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS, stored || {});
    renderForm();

    els.bionicStrength.addEventListener("input", () => {
      els.valBionic.textContent = `${Math.round(parseFloat(els.bionicStrength.value) * 100)}%`;
    });
    els.ttsRate.addEventListener("input", () => {
      els.valTts.textContent = `${parseFloat(els.ttsRate.value).toFixed(2)}x`;
    });
    els.rulerHeight.addEventListener("input", () => {
      els.valRulerH.textContent = `${els.rulerHeight.value}px`;
    });
    els.rulerDim.addEventListener("input", () => {
      els.valRulerDim.textContent = `${Math.round(parseFloat(els.rulerDim.value) * 100)}%`;
    });

    els.btnSave.addEventListener("click", async () => {
      settings.aiProvider = els.aiProvider.value;
      settings.geminiApiKey = els.geminiKey.value.trim();
      settings.geminiModel = els.geminiModel.value.trim() || "gemini-2.5-flash";
      settings.bionicStrength = parseFloat(els.bionicStrength.value);
      settings.ttsRate = parseFloat(els.ttsRate.value);
      settings.rulerHeight = parseInt(els.rulerHeight.value, 10);
      settings.rulerDimOpacity = parseFloat(els.rulerDim.value);

      await chrome.storage.sync.set(settings);
      els.saveStatus.textContent = "Settings saved.";
      setTimeout(() => {
        els.saveStatus.textContent = "";
      }, 2500);
    });

    els.btnReset.addEventListener("click", async () => {
      settings = Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS);
      await chrome.storage.sync.set(settings);
      renderForm();
      els.saveStatus.textContent = "Reset to defaults.";
      setTimeout(() => {
        els.saveStatus.textContent = "";
      }, 2500);
    });
  }

  init();
})();
