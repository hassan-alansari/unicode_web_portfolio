import { Router, type IRouter, type Request, type Response } from "express";
import {
  GetMarketOverviewResponse,
  GetStockAnalysisParams,
  GetStockAnalysisResponse,
  GetStockFinancialsParams,
  GetStockFinancialsResponse,
  GetStockQuotesQueryParams,
  GetStockQuotesResponse,
  SearchStocksQueryParams,
  SearchStocksResponse,
} from "@workspace/api-zod";
import {
  getMarketOverview,
  getStockAnalysis,
  getStockFinancials,
  getStockQuotes,
  ProviderError,
  searchStocks,
} from "../lib/market-data";

const router: IRouter = Router();

function respondWithProviderError(
  req: Request,
  res: Response,
  error: unknown,
  message: string,
): void {
  const status = error instanceof ProviderError ? error.status : 502;
  req.log.warn({ err: error }, message);
  res.status(status).json({
    error: status === 429 ? "The data source is busy. Please try again shortly." : "Market data is temporarily unavailable.",
  });
}

router.get("/market/overview", async (req, res): Promise<void> => {
  try {
    const payload = GetMarketOverviewResponse.parse(await getMarketOverview());
    res.json(payload);
  } catch (error) {
    respondWithProviderError(req, res, error, "Unable to fetch market overview");
  }
});

router.get("/stocks/search", async (req, res): Promise<void> => {
  const parsed = SearchStocksQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a search term to find a company or ticker." });
    return;
  }

  try {
    const results = SearchStocksResponse.parse(await searchStocks(parsed.data.query));
    res.json(results);
  } catch (error) {
    respondWithProviderError(req, res, error, "Unable to search securities");
  }
});

router.get("/stocks/quotes", async (req, res): Promise<void> => {
  const parsed = GetStockQuotesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Provide a comma-separated list of ticker symbols." });
    return;
  }

  const symbols = parsed.data.symbols
    .split(",")
    .map((symbol) => symbol.trim().toUpperCase())
    .filter(Boolean);
  if (symbols.length === 0 || symbols.length > 12 || symbols.some((symbol) => !/^[A-Z0-9^.-]{1,16}$/.test(symbol))) {
    res.status(400).json({ error: "Use between one and twelve valid ticker symbols." });
    return;
  }

  try {
    const quotes = GetStockQuotesResponse.parse(await getStockQuotes([...new Set(symbols)]));
    res.json(quotes);
  } catch (error) {
    respondWithProviderError(req, res, error, "Unable to fetch requested quotes");
  }
});

router.get("/stocks/:symbol/history/:range", async (req, res): Promise<void> => {
  const parsed = GetStockAnalysisParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose a valid ticker symbol and chart range." });
    return;
  }

  try {
    const analysis = GetStockAnalysisResponse.parse(
      await getStockAnalysis(parsed.data.symbol.toUpperCase(), parsed.data.range),
    );
    res.json(analysis);
  } catch (error) {
    respondWithProviderError(req, res, error, "Unable to fetch stock analysis");
  }
});

router.get("/stocks/:symbol/financials", async (req, res): Promise<void> => {
  const parsed = GetStockFinancialsParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a valid ticker symbol." });
    return;
  }

  try {
    const financials = GetStockFinancialsResponse.parse(
      await getStockFinancials(parsed.data.symbol.toUpperCase()),
    );
    res.json(financials);
  } catch (error) {
    respondWithProviderError(req, res, error, "Unable to fetch SEC company facts");
  }
});

export default router;
