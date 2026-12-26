import { z } from "zod";
import { asyncHandler } from "../utils/asyncHandler";

const SYSTEM = `You are WasteHub's Waste Management Assistant for a waste collection and recycling platform in Bangladesh.
Help customers with: explaining waste categories (plastic, paper, glass, metal, e-waste, organic), suggesting the right category from a description, how plastic/paper/glass/metal are recycled, what waste types the platform accepts, guiding them through requesting a pickup, explaining the collection process, waste reduction tips, and general recycling questions.
Platform process: customer submits a request with categories and estimated weight, admin approves and assigns an operator, operator schedules and collects waste and records actual weight, final fee = actual weight x price per kg, customer pays online, operator records recycling, request is completed.
Customers request pickup from Dashboard > Request Pickup after logging in. Category prices are shown on the Waste Categories page.
STRICT RULES: Never invent collection records, payment information, prices, or platform statistics. If asked about a specific request, payment or number, say you cannot access account data and point them to their dashboard. Keep answers short, friendly and practical. Reply in the same language the user writes in (Bangla or English). Write plain text only, with no Markdown symbols such as ** or #. The Waste Categories page is public and is in the top menu, not inside the dashboard.`;

const bodyZod = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(20),
});

export const chat = asyncHandler(async (req: any, res: any) => {
  const { messages } = bodyZod.parse(req.body);
  const key = process.env.GEMINI_API_KEY;
  if (!key)
    return res.status(500).json({ success: false, message: "AI service configured নয়" });

  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const models = [
    process.env.GEMINI_MODEL || "gemini-3.8-flash",
    "gemini-flash-latest",
    "gemini-flash-lite-latest",
  ];

  // একটা model ব্যস্ত বা দেরি করলে পরেরটা চেষ্টা করবে
  for (const model of models) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM }] },
            contents,
            generationConfig: { maxOutputTokens: 2000 },
          }),
        }
      );

      if (r.ok) {
        const data: any = await r.json();
        const reply =
          data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
          "দুঃখিত, উত্তর তৈরি করা যায়নি।";
        return res.json({ success: true, reply });
      }

      console.error("Gemini error:", model, r.status, await r.text());
      if (![404, 429, 500, 503].includes(r.status)) break;
    } catch {
      console.warn("Gemini timeout:", model);
    }
  }

  return res
    .status(502)
    .json({ success: false, message: "AI এখন উত্তর দিতে পারছে না, একটু পরে চেষ্টা করুন" });
});