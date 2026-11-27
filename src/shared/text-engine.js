(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AnansiTextEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STOP_WORDS = new Set([
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
    "any", "are", "aren't", "as", "at", "be", "because", "been", "before", "being",
    "below", "between", "both", "but", "by", "can", "could", "did", "do", "does",
    "doing", "don't", "down", "during", "each", "few", "for", "from", "further",
    "had", "has", "have", "having", "he", "her", "here", "hers", "herself", "him",
    "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself",
    "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of",
    "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out",
    "over", "own", "same", "she", "should", "so", "some", "such", "than", "that",
    "the", "their", "theirs", "them", "themselves", "then", "there", "these",
    "they", "this", "those", "through", "to", "too", "under", "until", "up",
    "very", "was", "we", "were", "what", "when", "where", "which", "while", "who",
    "whom", "why", "will", "with", "would", "you", "your", "yours", "yourself"
  ]);

  /**
   * Compute how many leading characters of a word should receive bionic bolding.
   * Mirrors saccade fixation lengths based on word length and user strength (0.2-0.7).
   */
  function getFixationLength(word, strength) {
    const clean = (word || "").trim();
    const len = clean.length;
    if (len <= 1) return len;
    const clamped = Math.min(0.7, Math.max(0.25, typeof strength === "number" ? strength : 0.45));
    if (len <= 3) return 1;
    if (len === 4) return Math.min(2, Math.max(1, Math.round(len * clamped)));
    return Math.min(len - 1, Math.max(2, Math.ceil(len * clamped)));
  }

  /**
   * Tokenize a plain text string into segments so punctuation and whitespace
   * stay intact while alphabetic/alphanumeric words are split into { lead, rest }.
   */
  function tokenizeBionicSegments(text, strength) {
    if (!text) return [];
    const tokens = text.split(/([A-Za-zÀ-ÖØ-öø-ÿ0-9]+(?:'[A-Za-z]+)?)/g);
    const segments = [];
    for (let i = 0; i < tokens.length; i++) {
      const part = tokens[i];
      if (!part) continue;
      if (/^[A-Za-zÀ-ÖØ-öø-ÿ]/.test(part)) {
        const fixLen = getFixationLength(part, strength);
        segments.push({
          type: "word",
          lead: part.slice(0, fixLen),
          rest: part.slice(fixLen)
        });
      } else {
        segments.push({ type: "text", value: part });
      }
    }
    return segments;
  }

  /**
   * Estimate syllable count for English readability metrics.
   */
  function countSyllables(word) {
    const w = (word || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return 0;
    if (w.length <= 3) return 1;
    const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
    const matches = trimmed.match(/[aeiouy]{1,2}/g);
    return Math.max(1, matches ? matches.length : 1);
  }

  /**
   * Split text into clean sentences.
   */
  function splitSentences(text) {
    if (!text || typeof text !== "string") return [];
    const normalized = text.replace(/\s+/g, " ").trim();
    if (!normalized) return [];
    const raw = normalized.match(/[^.!?]+(?:[.!?]+|$)/g) || [normalized];
    return raw.map((s) => s.trim()).filter((s) => s.length > 0);
  }

  /**
   * Analyze readability: word count, reading time (minutes), Flesch Reading Ease,
   * and cognitive load label.
   */
  function analyzeReadability(text) {
    const sentences = splitSentences(text);
    const words = (text || "").match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]+(?:'[A-Za-z]+)?/g) || [];
    const wordCount = words.length;
    const sentenceCount = Math.max(1, sentences.length);

    if (wordCount === 0) {
      return {
        wordCount: 0,
        sentenceCount: 0,
        readingMinutes: 0,
        fleschEase: 100,
        loadLevel: "Light"
      };
    }

    let totalSyllables = 0;
    for (let i = 0; i < words.length; i++) {
      totalSyllables += countSyllables(words[i]);
    }

    const wordsPerSentence = wordCount / sentenceCount;
    const syllablesPerWord = totalSyllables / wordCount;
    const rawFlesch = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
    const fleschEase = Math.max(0, Math.min(100, Math.round(rawFlesch)));

    let loadLevel = "Moderate";
    if (fleschEase >= 65) loadLevel = "Easy";
    else if (fleschEase < 40) loadLevel = "Dense";

    const readingMinutes = Math.max(1, Math.ceil(wordCount / 220));

    return {
      wordCount,
      sentenceCount: sentences.length,
      readingMinutes,
      fleschEase,
      loadLevel
    };
  }

  /**
   * Local extractive summarizer using term-frequency weighting + position boost.
   * Serves as an instant, zero-latency fallback when no external AI key is configured.
   */
  function summarizeLocally(text, maxBullets) {
    const limit = Math.max(1, Math.min(6, maxBullets || 3));
    const sentences = splitSentences(text).filter((s) => {
      const wc = (s.match(/\S+/g) || []).length;
      return wc >= 6 && wc <= 60;
    });

    if (sentences.length === 0) {
      return {
        bullets: [],
        keywords: [],
        source: "local"
      };
    }

    const freq = Object.create(null);
    for (let i = 0; i < sentences.length; i++) {
      const tokens = sentences[i].toLowerCase().match(/[a-z]{3,}/g) || [];
      for (let j = 0; j < tokens.length; j++) {
        const tok = tokens[j];
        if (!STOP_WORDS.has(tok)) {
          freq[tok] = (freq[tok] || 0) + 1;
        }
      }
    }

    const rankedKeywords = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([word]) => word);

    const scored = sentences.map((sentence, idx) => {
      const tokens = sentence.toLowerCase().match(/[a-z]{3,}/g) || [];
      let score = 0;
      for (let j = 0; j < tokens.length; j++) {
        score += freq[tokens[j]] || 0;
      }
      const norm = tokens.length > 0 ? score / Math.sqrt(tokens.length) : 0;
      const positionBoost = idx === 0 ? 1.25 : idx < 3 ? 1.1 : 1.0;
      return {
        idx,
        sentence,
        score: norm * positionBoost
      };
    });

    const top = scored
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .sort((a, b) => a.idx - b.idx)
      .map((item) => item.sentence);

    return {
      bullets: top,
      keywords: rankedKeywords,
      source: "local"
    };
  }

  /**
   * Break a long dense paragraph into shorter digestible sentence chunks
   * (max ~2 sentences per chunk) for ADHD / Dyslexia scanning.
   */
  function chunkParagraph(text, sentencesPerChunk) {
    const size = Math.max(1, sentencesPerChunk || 2);
    const sentences = splitSentences(text);
    if (sentences.length <= size) return [text.trim()].filter(Boolean);
    const chunks = [];
    for (let i = 0; i < sentences.length; i += size) {
      chunks.push(sentences.slice(i, i + size).join(" "));
    }
    return chunks;
  }

  return {
    getFixationLength,
    tokenizeBionicSegments,
    countSyllables,
    splitSentences,
    analyzeReadability,
    summarizeLocally,
    chunkParagraph
  };
});
