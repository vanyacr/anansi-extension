/* global AnansiDefaults, AnansiTextEngine, AnansiAIClient */
importScripts("../shared/defaults.js", "../shared/text-engine.js", "../shared/ai-client.js");

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(null);
  if (!existing || typeof existing.enabled === "undefined") {
    await chrome.storage.sync.set(AnansiDefaults.DEFAULT_SETTINGS);
  }
});

async function getStoredSettings() {
  const stored = await chrome.storage.sync.get(null);
  return Object.assign({}, AnansiDefaults.DEFAULT_SETTINGS, stored);
}

async function sendToTab(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Tab may have been open before extension load/reload; inject on demand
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
    return await chrome.tabs.sendMessage(tabId, message);
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !/^https?:/.test(tab.url || "")) return;

  const settings = await getStoredSettings();
  if (command === "toggle-anansi") {
    const nextEnabled = !settings.enabled;
    const presetToUse = nextEnabled && settings.activePreset === "off" ? "adhd" : settings.activePreset;
    const next = nextEnabled
      ? Object.assign({}, settings, AnansiDefaults.PRESETS[presetToUse].settings, {
          activePreset: presetToUse,
          enabled: true
        })
      : Object.assign({}, settings, { enabled: false });
    await chrome.storage.sync.set(next);
    await sendToTab(tab.id, { type: "ANANSI_APPLY_SETTINGS", settings: next });
  } else if (command === "toggle-focus-ruler") {
    const next = Object.assign({}, settings, {
      enabled: true,
      focusRuler: !settings.focusRuler
    });
    await chrome.storage.sync.set(next);
    await sendToTab(tab.id, { type: "ANANSI_APPLY_SETTINGS", settings: next });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === "ANANSI_SUMMARIZE") {
    (async () => {
      try {
        const settings = await getStoredSettings();
        const result = await AnansiAIClient.summarizeContent(
          message.text,
          settings,
          AnansiTextEngine
        );
        sendResponse({ ok: true, result });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  if (message.type === "ANANSI_SIMPLIFY_SELECTION") {
    (async () => {
      try {
        const settings = await getStoredSettings();
        const result = await AnansiAIClient.simplifySelection(
          message.text,
          settings,
          AnansiTextEngine
        );
        sendResponse({ ok: true, result });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  return false;
});
