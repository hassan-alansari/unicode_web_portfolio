import { Router, type IRouter } from "express";
import {
  ChatWithResearchAssistantBody,
  ChatWithResearchAssistantResponse,
} from "@workspace/api-zod";
import { getResearchEvidence, ProviderError } from "../lib/market-data";

const router: IRouter = Router();
const MODEL = "openai/gpt-6-luna";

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
    const recentQuestions = messages
      .filter((message) => message.role === "user")
      .slice(-4)
      .reverse()
      .map((message) => message.content)
      .join(" ");
    const { evidence, sources } = await getResearchEvidence(
      parsed.data.symbol ?? null,
      latestQuestion,
      recentQuestions,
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
            "For general educational questions, give a concise general explanation and clearly label it as general, not company-specific research.",
            "For a company-specific question without a matching quote, filing fact, or news item, say what evidence is missing and ask for a ticker, metric, or reporting period. Do not replace missing data with a generic checklist.",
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
    const status =
      error instanceof ProviderError
        ? error.status
        : typeof error === "object" &&
            error !== null &&
            "status" in error &&
            typeof error.status === "number"
          ? error.status
          : 502;
    req.log.warn({ err: error }, "Research assistant request failed");
    res.status(status).json({
      error:
        error instanceof ProviderError && status === 429
          ? "The market-data provider is rate-limiting research context. Please try again shortly."
          : status === 429 && MODEL.endsWith(":free")
          ? "This free AI model has reached its daily request limit. Try again after the provider resets it, or switch to a paid model."
          : status === 429
          ? "The AI provider is rate-limiting this model. Wait briefly, then try again."
          : status === 402
          ? "The AI provider reports insufficient project credits. Add credits or choose another model."
          : "The research assistant could not complete this request. Please try again.",
    });
  }
});

export default router;
