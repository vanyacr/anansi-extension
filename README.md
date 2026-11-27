# Anansi — Adaptive Web Chrome Extension for Neurodivergent Users

**Anansi** is a Chrome Extension (Manifest V3) built with HTML, CSS, and JavaScript that dynamically restructures and adapts web pages for neurodivergent readers — especially individuals with **ADHD**, **Dyslexia**, and **sensory overload**.

Named after the West African folklore figure known for weaving adaptive, interconnected stories, Anansi weaves a calmer, more legible layer over any webpage without breaking site interactivity.

---

## Key Features

- **Cognitive Mode Presets**:
  - **ADHD Focus**: Bionic fixation anchors, interactive Focus Reading Ruler, constrained line width, and peripheral clutter dimming.
  - **Dyslexia Ease**: High-legibility font stack (*Atkinson Hyperlegible / Lexend / Verdana*), customizable letter/word/line spacing, and warm cream overlay to reduce visual glare.
  - **Sensory Calm**: Mutes hyper-saturated colors, disables jarring CSS animations/transitions, and softens contrast.
- **Reversible Bionic Reading Engine**: Uses a `TreeWalker` over safe text nodes (skipping `<script>`, `<code>`, `<pre>`, inputs, and editable fields) and tracks node swaps so toggling off cleanly restores the original DOM.
- **Focus Reading Ruler**: `requestAnimationFrame`-throttled spotlight band following cursor movement to anchor visual tracking.
- **AI & Local Comprehension Assistant**:
  - **TL;DR Summary & Readability Score**: Computes reading time, Flesch Reading Ease, and cognitive load level, plus 3–4 concise summary bullets.
  - **Bite-Sized Passage Simplifier**: Breaks dense selected paragraphs into digestible takeaways.
  - **Hybrid Architecture**: Runs offline out-of-the-box via a zero-dependency **local extractive TF-IDF/position-weighted engine**, with optional **Google Gemini API (BYOK)** support routed securely through the MV3 background service worker.
- **Read Aloud (Web Speech API)**: Adjustable-speed sentence-by-sentence speech synthesis.
- **Per-Site Overrides & Keyboard Shortcuts**: Save custom profiles per hostname via `chrome.storage.sync`, plus `Alt+Shift+A` (toggle Anansi) and `Alt+Shift+F` (toggle Focus Ruler).

---

## Architecture

```text
anansi-extension/
├── manifest.json                 # Manifest V3 config, permissions, commands
├── icons/                        # Extension icons (16, 32, 48, 128 px)
├── src/
│   ├── shared/
│   │   ├── defaults.js           # Cognitive presets, themes, host-override resolver
│   │   ├── text-engine.js        # Bionic tokenizer, Flesch scorer, local summarizer, chunker
│   │   └── ai-client.js          # Gemini API client + automatic local fallback
│   ├── background/
│   │   └── service-worker.js     # Lifecycle, shortcut commands, on-demand injection, AI proxy
│   ├── content/
│   │   ├── content.css           # Scoped overlays, spacing tokens, sensory calm, drawer UI
│   │   └── content.js            # Reversible DOM transformer, reading ruler, TTS, drawer
│   ├── popup/                    # Quick cognitive mode & slider popup UI
│   └── options/                  # AI key setup, calibration sliders, saved site overrides
└── tests/
    └── text-engine.test.js       # Node.js built-in test suite
```

---

## Running Locally in Chrome

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `anansi-extension` folder.
4. Pin **Anansi** from the toolbar puzzle icon, open any article, and pick a cognitive mode!
5. *(Optional)* Click **AI & Settings** in the popup to add a Google Gemini API key for generative plain-language rewrites.

---

## Running Automated Tests

Requires Node.js 18+ (zero external npm packages needed):

```bash
npm test
```

---

## Resume-Ready Bullet Points

Use and tailor these bullets for your resume or portfolio:

- **Built Anansi, a Manifest V3 Chrome Extension** in JavaScript/HTML/CSS that adapts arbitrary webpages for ADHD, Dyslexia, and sensory overload using reversible `TreeWalker` DOM transformations, bionic fixation anchoring, and a `requestAnimationFrame` focus reading ruler.
- **Engineered a hybrid comprehension pipeline** combining a zero-latency local extractive NLP summarizer and Flesch readability scorer with optional Google Gemini API integration via the MV3 background service worker for plain-language text chunking.
- **Designed an accessible, persistent UX** featuring per-domain profile overrides via `chrome.storage.sync`, global keyboard shortcuts (`chrome.commands`), Web Speech API narration, and automated Node.js unit tests.
