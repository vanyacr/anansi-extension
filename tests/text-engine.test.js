const test = require("node:test");
const assert = require("node:assert/strict");

const Defaults = require("../src/shared/defaults.js");
const TextEngine = require("../src/shared/text-engine.js");
const AIClient = require("../src/shared/ai-client.js");

test("resolveSettingsForHost merges host-specific overrides cleanly", () => {
  const globalSettings = {
    ...Defaults.DEFAULT_SETTINGS,
    enabled: true,
    tintTheme: "none",
    siteOverrides: {
      "en.wikipedia.org": { tintTheme: "cream", bionicReading: true }
    }
  };

  const wiki = Defaults.resolveSettingsForHost(globalSettings, "en.wikipedia.org");
  assert.equal(wiki.tintTheme, "cream");
  assert.equal(wiki.bionicReading, true);

  const other = Defaults.resolveSettingsForHost(globalSettings, "example.com");
  assert.equal(other.tintTheme, "none");
});

test("getFixationLength respects bounds and word lengths", () => {
  assert.equal(TextEngine.getFixationLength("a", 0.45), 1);
  assert.equal(TextEngine.getFixationLength("the", 0.45), 1);
  assert.equal(TextEngine.getFixationLength("reading", 0.45), 4);
  assert.ok(TextEngine.getFixationLength("neurodivergent", 0.5) < "neurodivergent".length);
});

test("tokenizeBionicSegments preserves punctuation and whitespace", () => {
  const segments = TextEngine.tokenizeBionicSegments("Hello, world! 123", 0.45);
  const reconstructed = segments
    .map((s) => (s.type === "word" ? s.lead + s.rest : s.value))
    .join("");
  assert.equal(reconstructed, "Hello, world! 123");
  assert.equal(segments[0].type, "word");
  assert.equal(segments[0].lead, "Hel");
  assert.equal(segments[0].rest, "lo");
  assert.equal(segments[1].type, "text");
  assert.equal(segments[1].value, ", ");
});

test("analyzeReadability computes word count, reading time, and load level", () => {
  const simpleText = "Cats sleep on warm mats. Dogs run in green parks. Birds sing in tall trees.";
  const result = TextEngine.analyzeReadability(simpleText);
  assert.equal(result.wordCount, 15);
  assert.equal(result.sentenceCount, 3);
  assert.equal(result.readingMinutes, 1);
  assert.equal(result.loadLevel, "Easy");
  assert.ok(result.fleschEase >= 65);

  const empty = TextEngine.analyzeReadability("");
  assert.equal(empty.wordCount, 0);
  assert.equal(empty.readingMinutes, 0);
});

test("summarizeLocally returns ranked bullets and keywords in original order", () => {
  const article = [
    "Adaptive web design helps neurodivergent readers focus on core ideas without distraction.",
    "Many websites overload users with flashing banners, dense typography, and cluttered sidebars.",
    "Bionic fixation anchors guide eye saccades across lines for faster comprehension.",
    "Reading rulers dim surrounding paragraphs so attention stays anchored to one region.",
    "Custom pastel overlays also reduce glare for readers sensitive to stark white backgrounds."
  ].join(" ");

  const summary = TextEngine.summarizeLocally(article, 3);
  assert.equal(summary.source, "local");
  assert.equal(summary.bullets.length, 3);
  assert.ok(summary.keywords.length > 0);
});

test("chunkParagraph splits long passages into bite-sized sentence groups", () => {
  const text = "First sentence here. Second sentence here. Third sentence here. Fourth sentence here.";
  const chunks = TextEngine.chunkParagraph(text, 2);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0], "First sentence here. Second sentence here.");
  assert.equal(chunks[1], "Third sentence here. Fourth sentence here.");
});

test("AIClient falls back to local engine when no API key is configured", async () => {
  const res = await AIClient.summarizeContent(
    "Neurodivergent accessibility improves comprehension for everyone on the web. Structured text reduces cognitive fatigue significantly.",
    { aiProvider: "local", geminiApiKey: "" },
    TextEngine
  );
  assert.equal(res.source, "local");
  assert.ok(res.bullets.length >= 1);
});

test("AIClient parses Gemini JSON response when key and fetch succeed", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  bullets: ["Point one in plain language.", "Point two clearly stated."],
                  keywords: ["focus", "accessibility"]
                })
              }
            ]
          }
        }
      ]
    })
  });

  try {
    const res = await AIClient.summarizeContent(
      "Some long complex article text to summarize.",
      { aiProvider: "gemini", geminiApiKey: "test-key", geminiModel: "gemini-2.5-flash" },
      TextEngine
    );
    assert.equal(res.source, "gemini");
    assert.deepEqual(res.bullets, [
      "Point one in plain language.",
      "Point two clearly stated."
    ]);
    assert.deepEqual(res.keywords, ["focus", "accessibility"]);
  } finally {
    global.fetch = originalFetch;
  }
});
