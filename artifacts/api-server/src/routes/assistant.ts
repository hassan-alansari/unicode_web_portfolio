import { Router, type IRouter } from "express";
import {
  ChatWithResearchAssistantBody,
  ChatWithResearchAssistantResponse,
} from "@workspace/api-zod";
import { getResearchEvidence, ProviderError } from "../lib/market-data";

const router: IRouter = Router();
const MODEL = "google/gemma-4-31b-it:free";

router.post("/assistant/chat", async (req, res): Promise<void> => {
  const parsed = ChatWithResearchAssistantBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Send a message to continue the research chat." });
    return;
  }

  const messages = parsed.data.messages.slice(-8);
  const latestQuestion = [...messages].reverse().find((message) => message.role === "user")?.content;
  if (!latestQuestion) {
    res.status(400).json({ error: "Add a user message before sending." });
    return;
  }

  if (
    !process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL ||
    !process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY
  ) {
    res.status(503).json({ error: "The research assistant is not configured yet." });
    return;
  }

  try {
    const { evidence, sources } = await getResearchEvidence(
      parsed.data.symbol ?? null,
      latestQuestion,
    );
    const { openrouter } = await import("@workspace/integrations-openrouter-ai");
    const completion = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 8192,
      messages: [
        {
          role: "system",
          content: [
            "You are Husky Investments' research assistant, not a financial adviser.",
            "Answer only from the supplied retrieved evidence and the conversation context.",
            "Do not invent prices, ratios, financial facts, news, citations, analyst estimates, or reasons for price movement.",
            "Distinguish reported facts from calculations and opinion. State clearly when the evidence is insufficient or may be delayed/historical.",
            "Cite only the supplied source links using [1], [2], and so on, matching the order in the supplied source list.",
            "Never make personalized buy/sell instructions, promise returns, or claim that an observed event caused a price move without evidence.",
            `Retrieved evidence JSON: ${JSON.stringify(evidence)}`,
            `Available source links: ${JSON.stringify(sources)}`,
          ].join("\n"),
        },
        ...messages.map((message) => ({ role: message.role, content: message.content })),
      ],
    });

    const answer = completion.choices[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      res.status(502).json({ error: "The AI provider returned an empty answer. Please try again." });
      return;
    }

    res.json(
      ChatWithResearchAssistantResponse.parse({
        answer,
        model: MODEL,
        sources,
      }),
    );
  } catch (error) {
    const status = error instanceof ProviderError ? error.status : 502;
    req.log.warn({ err: error }, "Research assistant request failed");
    res.status(status).json({
      error:
        status === 429
          ? "The research assistant is busy. Please try again shortly."
          : "The research assistant could not complete this request. Please try again.",
    });
  }
});

export default router;
