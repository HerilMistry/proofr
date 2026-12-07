import { NextResponse } from "next/server";
import { z } from "zod";
import { checkGrounding } from "@/lib/domain";
import { limited } from "@/lib/api";

const polishSchema = z.object({
  body: z.string().min(1).max(10_000),
  allowedFacts: z.array(z.string().max(500)).max(30)
});

export async function POST(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "ollama-polish", 5);
  if (rateResponse) return rateResponse;
  const parsed = polishSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Draft details are invalid." }, { status: 400 });
  const baseUrl = process.env.OLLAMA_URL;
  if (!baseUrl) return NextResponse.json({ error: "Local Ollama is not configured." }, { status: 503 });
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model: process.env.OLLAMA_MODEL ?? "qwen2.5:3b",
        stream: false,
        prompt: [
          "Lightly polish the provided email for clarity. Return only the email text.",
          "Hard rules: do not add, infer, or change any factual claim or named entity.",
          "Use only the supplied facts. Keep the complete email under 90 words.",
          `Facts:\n${parsed.data.allowedFacts.join("\n")}`,
          `Email:\n${parsed.data.body}`
        ].join("\n\n")
      })
    });
    if (!response.ok) return NextResponse.json({ error: `Ollama returned HTTP ${response.status}.` }, { status: 502 });
    const result = z.object({ response: z.string() }).safeParse(await response.json());
    if (!result.success) return NextResponse.json({ error: "Ollama returned an unexpected response." }, { status: 502 });
    const body = result.data.response.trim();
    const words = body.split(/\s+/).filter(Boolean).length;
    const grounding = checkGrounding(body, [...parsed.data.allowedFacts, parsed.data.body]);
    const originalParagraphs = parsed.data.body.split(/\n{2,}/).filter((paragraph) => paragraph.trim()).length;
    const polishedParagraphs = body.split(/\n{2,}/).filter((paragraph) => paragraph.trim()).length;
    if (words > 90 || !grounding.grounded || polishedParagraphs !== originalParagraphs) {
      return NextResponse.json({
        accepted: false,
        error: words > 90
          ? "Polished draft exceeded 90 words."
          : polishedParagraphs !== originalParagraphs
            ? "Polished draft changed the number of source-mapped paragraphs."
            : `Polished draft added unsupported terms: ${grounding.violations.join(", ")}.`
      });
    }
    return NextResponse.json({ accepted: true, body });
  } catch (error) {
    console.error("Local Ollama request failed", error);
    return NextResponse.json({ error: "Local Ollama is unavailable or timed out." }, { status: 502 });
  }
}
