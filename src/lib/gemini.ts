import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { z } from "zod";

const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODEL = "gemini-3.8-flash";
const MAX_OUTPUT_TOKENS = 4096;
const LLM_TIMEOUT_MS = 18_000;

export class GeminiResilienceError extends Error {
  public readonly shouldFallback: boolean;
  constructor(message: string, shouldFallback: boolean = true) {
    super(message);
    this.name = "GeminiResilienceError";
    this.shouldFallback = shouldFallback;
  }
}

function isRateLimitOrUnavailableError(err: unknown): boolean {
  const message = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    message.includes("429") ||
    message.includes("quota") ||
    message.includes("resource_exhausted") ||
    message.includes("rate limit") ||
    message.includes("503") ||
    message.includes("unavailable") ||
    message.includes("overloaded") ||
    message.includes("404") ||
    message.includes("not found") ||
    message.includes("timeout") ||
    message.includes("timed out")
  );
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i.exec(trimmed);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new GeminiResilienceError(
          `Gemini ${label} timed out after ${timeoutMs}ms`,
          true
        )
      );
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function formatGeminiError(err: unknown): GeminiResilienceError {
  if (err instanceof GeminiResilienceError) return err;
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (
    lower.includes("api key") ||
    lower.includes("api_key") ||
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return new GeminiResilienceError(
      "Gemini authentication failed. Switching to Demo Resilience Engine.",
      true
    );
  }

  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit")
  ) {
    return new GeminiResilienceError(
      "Gemini API rate limit or quota exceeded (429). Switching to Demo Resilience Engine.",
      true
    );
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("etimedout") ||
    lower.includes("network") ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  ) {
    return new GeminiResilienceError(
      `Network/timeout error while contacting Gemini API: ${message}`,
      true
    );
  }

  return new GeminiResilienceError(message, true);
}

async function callModelWithFallback(
  ai: GoogleGenAI,
  contents: string,
  systemInstruction: string,
  temperature: number,
  stageLabel: string
): Promise<string> {
  const startedAt = Date.now();

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: PRIMARY_GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
        },
      }),
      LLM_TIMEOUT_MS,
      stageLabel
    );
    const elapsedMs = Date.now() - startedAt;
    console.log(
      `[TrioPlan] ${stageLabel} completed in ${elapsedMs}ms using ${PRIMARY_GEMINI_MODEL}`
    );
    return response.text ?? "";
  } catch (primaryErr) {
    if (!isRateLimitOrUnavailableError(primaryErr)) {
      throw formatGeminiError(primaryErr);
    }

    const fallbackStartedAt = Date.now();
    try {
      const fallbackResponse = await withTimeout(
        ai.models.generateContent({
          model: FALLBACK_GEMINI_MODEL,
          contents,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            temperature,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
        LLM_TIMEOUT_MS,
        `${stageLabel}-fallback`
      );
      const elapsedMs = Date.now() - fallbackStartedAt;
      console.log(
        `[TrioPlan] ${stageLabel} completed in ${elapsedMs}ms using ${FALLBACK_GEMINI_MODEL}`
      );
      return fallbackResponse.text ?? "";
    } catch (fallbackErr) {
      throw formatGeminiError(fallbackErr);
    }
  }
}

/**
 * Calls Gemini in JSON mode with an 18s timeout per call, validates with Zod,
 * and automatically retries ONCE with explicit JSON/schema repair on parse or shape error.
 */
export async function generateStructuredJSON<T>(
  prompt: string,
  systemInstruction: string,
  temperature: number = 0.3,
  schema?: z.ZodType<T>,
  stageLabel: string = "agent"
): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here" || apiKey === "your_key_here") {
    throw new GeminiResilienceError(
      "GEMINI_API_KEY is missing. Switching to Demo Resilience Engine.",
      true
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  let lastError: Error | null = null;
  let currentPrompt = prompt;

  for (let attempt = 0; attempt < 2; attempt++) {
    const rawText = await callModelWithFallback(
      ai,
      currentPrompt,
      systemInstruction,
      temperature,
      attempt === 0 ? stageLabel : `${stageLabel} (retry)`
    );

    const cleaned = stripMarkdownFences(rawText);
    if (!cleaned) {
      lastError = new Error("Gemini returned an empty response body.");
    } else {
      try {
        const parsed: unknown = JSON.parse(cleaned);
        if (!schema) {
          return parsed as T;
        }

        const validation = schema.safeParse(parsed);
        if (validation.success) {
          return validation.data;
        }

        const issueSummary = validation.error.issues
          .slice(0, 8)
          .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
          .join("; ");
        lastError = new Error(`JSON schema validation failed: ${issueSummary}`);
      } catch (parseErr) {
        const reason =
          parseErr instanceof Error ? parseErr.message : String(parseErr);
        lastError = new Error(`Malformed JSON output: ${reason}`);
      }
    }

    if (attempt === 0) {
      const snippet = cleaned.slice(0, 1500);
      currentPrompt = [
        prompt,
        "",
        "---",
        "CORRECTION REQUIRED: Your previous response could not be parsed or failed schema validation.",
        `Error: ${lastError.message}`,
        snippet ? `Previous output snippet:\n${snippet}` : "",
        "Return ONLY a single valid JSON object matching the exact schema requested above. Do not include markdown fences or commentary.",
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  throw new GeminiResilienceError(
    `Failed to obtain valid structured JSON from Gemini after 1 retry: ${
      lastError?.message ?? "Unknown error"
    }`,
    true
  );
}
