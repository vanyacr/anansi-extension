/* global AnansiDefaults, AnansiTextEngine */
(function () {
  "use strict";

  if (window.__anansiInitialized) return;
  window.__anansiInitialized = true;

  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT",
    "OPTION", "CODE", "PRE", "SVG", "CANVAS", "VIDEO", "AUDIO", "KBD"
  ]);

  let currentSettings = Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS);
  const bionicRecords = [];
  let rulerElements = null;
  let rulerCenterY = Math.round(window.innerHeight * 0.42);
  let rulerRafPending = false;
  let ttsActive = false;
  let ttsQueue = [];
  let ttsIndex = 0;

  function isInsideAnansiUI(node) {
    let cur = node.parentElement;
    while (cur) {
      if (cur.id === "anansi-drawer" || cur.hasAttribute("data-anansi-ui")) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function removeBionicReading() {
    while (bionicRecords.length > 0) {
      const rec = bionicRecords.pop();
      if (rec.wrapper && rec.wrapper.parentNode) {
        rec.wrapper.parentNode.replaceChild(rec.originalNode, rec.wrapper);
      }
    }
  }

  function applyBionicReading(strength) {
    removeBionicReading();
    const rootEl = document.querySelector("main, article") || document.body;
    if (!rootEl) return;

    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (parent.isContentEditable || parent.closest("[data-anansi-bionic], #anansi-drawer")) {
          return NodeFilter.FILTER_REJECT;
        }
        if (isInsideAnansiUI(node)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodes = [];
    let current;
    while ((current = walker.nextNode())) {
      nodes.push(current);
    }

    for (let i = 0; i < nodes.length; i++) {
      const textNode = nodes[i];
      const segments = AnansiTextEngine.tokenizeBionicSegments(textNode.nodeValue, strength);
      if (!segments.some((s) => s.type === "word")) continue;

      const wrapper = document.createElement("span");
      wrapper.setAttribute("data-anansi-bionic", "1");

      for (let j = 0; j < segments.length; j++) {
        const seg = segments[j];
        if (seg.type === "text") {
          wrapper.appendChild(document.createTextNode(seg.value));
        } else {
          const lead = document.createElement("strong");
          lead.className = "anansi-bionic-lead";
          lead.textContent = seg.lead;
          wrapper.appendChild(lead);
          if (seg.rest) {
            const rest = document.createElement("span");
            rest.className = "anansi-bionic-rest";
            rest.textContent = seg.rest;
            wrapper.appendChild(rest);
          }
        }
      }

      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(wrapper, textNode);
        bionicRecords.push({ originalNode: textNode, wrapper });
      }
    }
  }

  function updateRulerPosition() {
    rulerRafPending = false;
    if (!rulerElements) return;
    const bandHeight = Math.max(50, Math.min(280, currentSettings.rulerHeight || 110));
    const half = bandHeight / 2;
    const topHeight = Math.max(0, rulerCenterY - half);
    const bandTop = topHeight;
    const bottomTop = Math.min(window.innerHeight, bandTop + bandHeight);
    const bottomHeight = Math.max(0, window.innerHeight - bottomTop);

    rulerElements.top.style.top = "0px";
    rulerElements.top.style.height = `${topHeight}px`;
    rulerElements.band.style.top = `${bandTop}px`;
    rulerElements.band.style.height = `${bandHeight}px`;
    rulerElements.bottom.style.top = `${bottomTop}px`;
    rulerElements.bottom.style.height = `${bottomHeight}px`;
  }

  function onRulerMouseMove(e) {
    rulerCenterY = e.clientY;
    if (!rulerRafPending) {
      rulerRafPending = true;
      requestAnimationFrame(updateRulerPosition);
    }
  }

  function ensureFocusRuler(enabled) {
    if (!enabled) {
      if (rulerElements) {
        window.removeEventListener("mousemove", onRulerMouseMove);
        rulerElements.top.remove();
        rulerElements.band.remove();
        rulerElements.bottom.remove();
        rulerElements = null;
      }
      return;
    }

    if (!rulerElements) {
      const top = document.createElement("div");
      top.id = "anansi-ruler-top";
      top.setAttribute("data-anansi-ui", "1");

      const band = document.createElement("div");
      band.id = "anansi-ruler-band";
      band.setAttribute("data-anansi-ui", "1");

      const bottom = document.createElement("div");
      bottom.id = "anansi-ruler-bottom";
      bottom.setAttribute("data-anansi-ui", "1");

      document.documentElement.appendChild(top);
      document.documentElement.appendChild(band);
      document.documentElement.appendChild(bottom);
      rulerElements = { top, band, bottom };
      window.addEventListener("mousemove", onRulerMouseMove, { passive: true });
    }
    updateRulerPosition();
  }

  function clearTintClasses(htmlEl) {
    Object.keys(AnansiDefaults.TINT_THEMES).forEach((key) => {
      htmlEl.classList.remove(`anansi-tint-${key}`);
    });
  }

  function applySettings(nextSettings) {
    currentSettings = Object.assign(
      {},
      AnansiDefaults.DEFAULT_SETTINGS,
      AnansiDefaults.resolveSettingsForHost(nextSettings, window.location.hostname)
    );

    const htmlEl = document.documentElement;
    clearTintClasses(htmlEl);

    if (!currentSettings.enabled) {
      htmlEl.classList.remove(
        "anansi-active",
        "anansi-dyslexia-font",
        "anansi-reduce-clutter",
        "anansi-calm-sensory",
        "anansi-constrain-width"
      );
      removeBionicReading();
      ensureFocusRuler(false);
      return;
    }

    htmlEl.classList.add("anansi-active");
    htmlEl.style.setProperty("--anansi-letter-spacing", `${currentSettings.letterSpacing || 0}em`);
    htmlEl.style.setProperty("--anansi-word-spacing", `${currentSettings.wordSpacing || 0}em`);
    htmlEl.style.setProperty("--anansi-line-height", String(currentSettings.lineHeight || 1.6));
    htmlEl.style.setProperty("--anansi-ruler-dim", String(currentSettings.rulerDimOpacity ?? 0.55));

    htmlEl.classList.toggle("anansi-dyslexia-font", Boolean(currentSettings.dyslexiaFont));
    htmlEl.classList.toggle("anansi-reduce-clutter", Boolean(currentSettings.reduceClutter));
    htmlEl.classList.toggle("anansi-calm-sensory", Boolean(currentSettings.calmSensory));
    htmlEl.classList.toggle("anansi-constrain-width", Boolean(currentSettings.constrainWidth));

    if (currentSettings.tintTheme && currentSettings.tintTheme !== "none") {
      htmlEl.classList.add(`anansi-tint-${currentSettings.tintTheme}`);
    }

    if (currentSettings.bionicReading) {
      applyBionicReading(currentSettings.bionicStrength);
    } else {
      removeBionicReading();
    }

    ensureFocusRuler(Boolean(currentSettings.focusRuler));
  }

  function extractReadableText() {
    const selected = window.getSelection ? window.getSelection().toString().trim() : "";
    if (selected.length >= 40) return selected;

    const primary = document.querySelector("article, main, [role='main']") || document.body;
    if (!primary) return "";
    const paragraphs = Array.from(primary.querySelectorAll("p, li, h1, h2, h3"))
      .filter((el) => !el.closest("#anansi-drawer, nav, footer, aside"))
      .map((el) => (el.innerText || "").trim())
      .filter((t) => t.length > 0);
    return paragraphs.length > 0 ? paragraphs.join(" ") : (primary.innerText || "").trim();
  }

  function renderDrawer(title, bodyHtml) {
    let drawer = document.getElementById("anansi-drawer");
    if (!drawer) {
      drawer = document.createElement("aside");
      drawer.id = "anansi-drawer";
      drawer.setAttribute("data-anansi-ui", "1");
      drawer.setAttribute("role", "dialog");
      drawer.setAttribute("aria-label", "Anansi Comprehension Assistant");
      document.documentElement.appendChild(drawer);
    }

    drawer.innerHTML = `
      <div class="anansi-drawer-header">
        <h2 class="anansi-drawer-title">${title}</h2>
        <button class="anansi-drawer-close" type="button" aria-label="Close drawer">&times;</button>
      </div>
      <div class="anansi-drawer-body">${bodyHtml}</div>
    `;

    const closeBtn = drawer.querySelector(".anansi-drawer-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => drawer.remove());
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function handleSummarizePage() {
    const text = extractReadableText();
    const stats = AnansiTextEngine.analyzeReadability(text);

    renderDrawer(
      "Anansi TL;DR",
      `<p>Analyzing page content (${stats.wordCount} words)...</p>`
    );

    const response = await chrome.runtime.sendMessage({
      type: "ANANSI_SUMMARIZE",
      text
    });

    if (!response || !response.ok) {
      renderDrawer("Anansi TL;DR", `<p>Unable to summarize this page: ${escapeHtml(response?.error || "Unknown error")}</p>`);
      return;
    }

    const { bullets, keywords, source, warning } = response.result;
    const bulletsHtml = bullets.length > 0
      ? `<ul class="anansi-drawer-list">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
      : "<p>Not enough prose found on this page to summarize.</p>";
    const tagsHtml = keywords && keywords.length > 0
      ? `<div class="anansi-tag-row">${keywords.map((k) => `<span class="anansi-tag">#${escapeHtml(k)}</span>`).join("")}</div>`
      : "";
    const engineLabel = source === "gemini" ? "AI Mode (Gemini)" : "Local Extractive Engine";
    const warnHtml = warning ? `<p class="anansi-drawer-note">Fallback to local engine (${escapeHtml(warning)})</p>` : "";

    renderDrawer(
      "Anansi TL;DR",
      `
        <div class="anansi-metrics-row">
          <span class="anansi-pill">${stats.readingMinutes} min read</span>
          <span class="anansi-pill">Load: ${escapeHtml(stats.loadLevel)}</span>
          <span class="anansi-pill">Ease: ${stats.fleschEase}/100</span>
        </div>
        ${bulletsHtml}
        ${tagsHtml}
        <p class="anansi-drawer-note">Generated via ${engineLabel}</p>
        ${warnHtml}
      `
    );
  }

  async function handleSimplifySelection() {
    const selected = window.getSelection ? window.getSelection().toString().trim() : "";
    const text = selected || extractReadableText().slice(0, 1200);
    if (!text) {
      renderDrawer("Anansi Bite-Sized View", "<p>Highlight a paragraph or open an article first.</p>");
      return;
    }

    renderDrawer("Anansi Bite-Sized View", "<p>Restructuring passage into bite-sized chunks...</p>");

    const response = await chrome.runtime.sendMessage({
      type: "ANANSI_SIMPLIFY_SELECTION",
      text
    });

    if (!response || !response.ok) {
      renderDrawer("Anansi Bite-Sized View", `<p>Error: ${escapeHtml(response?.error || "Unknown error")}</p>`);
      return;
    }

    const { chunks, source } = response.result;
    const listHtml = `<ul class="anansi-drawer-list">${chunks.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>`;
    renderDrawer(
      "Anansi Bite-Sized View",
      `${listHtml}<p class="anansi-drawer-note">Engine: ${source === "gemini" ? "Gemini AI" : "Local Sentence Chunker"}</p>`
    );
  }

  function stopTTS() {
    ttsActive = false;
    ttsQueue = [];
    ttsIndex = 0;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function speakNextSentence(rate) {
    if (!ttsActive || ttsIndex >= ttsQueue.length) {
      ttsActive = false;
      return;
    }
    const utterance = new SpeechSynthesisUtterance(ttsQueue[ttsIndex]);
    utterance.rate = rate || 1.0;
    utterance.onend = () => {
      ttsIndex += 1;
      speakNextSentence(rate);
    };
    utterance.onerror = () => {
      ttsActive = false;
    };
    window.speechSynthesis.speak(utterance);
  }

  function toggleTTS(rate) {
    if (!("speechSynthesis" in window)) {
      return { speaking: false, error: "Web Speech API unavailable in this browser." };
    }
    if (ttsActive || window.speechSynthesis.speaking) {
      stopTTS();
      return { speaking: false };
    }
    const text = extractReadableText();
    const sentences = AnansiTextEngine.splitSentences(text).slice(0, 80);
    if (sentences.length === 0) {
      return { speaking: false, error: "No readable text found." };
    }
    ttsQueue = sentences;
    ttsIndex = 0;
    ttsActive = true;
    speakNextSentence(rate || currentSettings.ttsRate || 1.0);
    return { speaking: true };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;

    if (message.type === "ANANSI_APPLY_SETTINGS") {
      applySettings(message.settings);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "ANANSI_GET_STATS") {
      const text = extractReadableText();
      const stats = AnansiTextEngine.analyzeReadability(text);
      sendResponse({
        ok: true,
        stats,
        speaking: ttsActive,
        hostname: window.location.hostname
      });
      return false;
    }

    if (message.type === "ANANSI_TRIGGER_SUMMARIZE") {
      handleSummarizePage();
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "ANANSI_TRIGGER_SIMPLIFY") {
      handleSimplifySelection();
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "ANANSI_TOGGLE_TTS") {
      const res = toggleTTS(message.rate);
      sendResponse({ ok: true, ...res });
      return false;
    }

    return false;
  });

  // Initial load from synced settings
  chrome.storage.sync.get(null, (stored) => {
    applySettings(Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS, stored || {}));
  });
})();
