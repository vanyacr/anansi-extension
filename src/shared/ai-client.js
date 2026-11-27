(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AnansiAIClient = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_PROMPT_CHARS = 12000;

  /**
   * Call Google Gemini REST API for structured JSON comprehension output.
   */
  async function callGeminiJson(prompt, settings) {
    const apiKey = (settings && settings.geminiApiKey || "").trim();
    if (!apiKey) {
      throw new Error("NO_API_KEY");
    }
    const model = (settings && settings.geminiModel) || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json"
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 200)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Empty Gemini response");
    }
    return JSON.parse(rawText);
  }

  /**
   * Summarize page text into neurodivergent-friendly concise bullets and key terms.
   * Falls back to local extractive NLP when Gemini is unconfigured or fails.
   */
  async function summarizeContent(text, settings, textEngine) {
    const trimmed = (text || "").trim().slice(0, MAX_PROMPT_CHARS);
    if (!trimmed) {
      return { bullets: [], keywords: [], source: "local" };
    }

    const useGemini = settings && settings.aiProvider === "gemini" && Boolean((settings.geminiApiKey || "").trim());
    if (useGemini) {
      try {
        const prompt = [
          "You are an accessibility assistant for neurodivergent readers (ADHD and Dyslexia).",
          "Summarize the following webpage text into 3 to 4 short, clear, plain-language bullet points and up to 5 key topic tags.",
          "Return strict JSON with keys: {\"bullets\": string[], \"keywords\": string[]}.",
          "Keep each bullet under 22 words and avoid jargon.",
          "",
          trimmed
        ].join("\n");

        const parsed = await callGeminiJson(prompt, settings);
        if (Array.isArray(parsed.bullets) && parsed.bullets.length > 0) {
          return {
            bullets: parsed.bullets.slice(0, 5).map(String),
            keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 6).map(String) : [],
            source: "gemini"
          };
        }
      } catch (err) {
        const fallback = textEngine.summarizeLocally(trimmed, 3);
        return {
          ...fallback,
          warning: err.message
        };
      }
    }

    return textEngine.summarizeLocally(trimmed, 3);
  }

  /**
   * Simplify a dense selected paragraph into bite-sized plain language.
   */
  async function simplifySelection(text, settings, textEngine) {
    const trimmed = (text || "").trim().slice(0, 4000);
    if (!trimmed) {
      return { chunks: [], source: "local" };
    }

    const useGemini = settings && settings.aiProvider === "gemini" && Boolean((settings.geminiApiKey || "").trim());
    if (useGemini) {
      try {
        const prompt = [
          "Rewrite the following passage into plain, concise language split into 2-4 short bite-sized takeaways for a reader with ADHD or dyslexia.",
          "Preserve factual accuracy. Return strict JSON: {\"chunks\": string[]}.",
          "",
          trimmed
        ].join("\n");

        const parsed = await callGeminiJson(prompt, settings);
        if (Array.isArray(parsed.chunks) && parsed.chunks.length > 0) {
          return {
            chunks: parsed.chunks.map(String),
            source: "gemini"
          };
        }
      } catch (err) {
        return {
          chunks: textEngine.chunkParagraph(trimmed, 2),
          source: "local",
          warning: err.message
        };
      }
    }

    return {
      chunks: textEngine.chunkParagraph(trimmed, 2),
      source: "local"
    };
  }

  return {
    summarizeContent,
    simplifySelection
  };
});
