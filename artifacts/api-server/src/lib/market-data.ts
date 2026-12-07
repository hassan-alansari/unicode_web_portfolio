import type {
  DataSource,
  FinancialFact,
  MarketNewsItem,
  MarketQuote,
  MarketOverview,
  StockAnalysis,
  StockFinancials,
  StockSearchResult,
} from "@workspace/api-zod";

type YahooChartMeta = {
  symbol?: string;
  currency?: string;
  exchangeName?: string;
  instrumentType?: string;
  longName?: string;
  shortName?: string;
  regularMarketPrice?: number;
  regularMarketTime?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  regularMarketPreviousClose?: number;
  previousClose?: number;
  marketState?: string;
};

type YahooChartResult = {
  meta?: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{ close?: Array<number | null> }>;
  };
};

type YahooChartResponse = {
  chart?: {
    result?: YahooChartResult[] | null;
    error?: { code?: string; description?: string } | null;
  };
};

type YahooSearchResponse = {
  quotes?: Array<{
    symbol?: string;
    shortname?: string;
    longname?: string;
    exchange?: string;
    quoteType?: string;
  }>;
  news?: Array<{
    title?: string;
    link?: string;
    publisher?: string;
    providerPublishTime?: number;
  }>;
};

type CacheEntry = { expiresAt: number; value: unknown };
const responseCache = new Map<string, CacheEntry>();
const YAHOO_SOURCE = "Yahoo Finance (best-effort public endpoint)";
const YAHOO_HOME = "https://finance.yahoo.com";
const SEC_SOURCE = "SEC EDGAR Company Facts";
const SEC_FACTS_BASE = "https://data.sec.gov/api/xbrl/companyfacts";
const SEC_TICKERS_URL = "https://www.sec.gov/files/company_tickers.json";
const SEC_TICKERS_CACHE_MS = 86_400_000;

const SEC_CIK_BY_SYMBOL: Record<string, string> = {
  AAPL: "0000320193",
  MSFT: "0000789019",
  NVDA: "0001045810",
  AMZN: "0001018724",
  GOOGL: "0001652044",
  GOOG: "0001652044",
  META: "0001326801",
  TSLA: "0001318605",
  AVGO: "0001730168",
  JPM: "0000019617",
  WMT: "0000104169",
  COST: "0000909832",
  AMD: "0000002488",
  INTC: "0000050863",
  ORCL: "0001341439",
  NFLX: "0001065280",
  CRM: "0001108524",
  MU: "0000723125",
  CSCO: "0000858877",
  QCOM: "0000804328",
};

type SecTaxonomy = "us-gaap" | "ifrs-full";
type FinancialFactTag = { taxonomy: SecTaxonomy; name: string };
type FinancialFactDefinition = { label: string; tags: FinancialFactTag[] };

const FACT_TAGS: FinancialFactDefinition[] = [
  { label: "Revenue", tags: [
    { taxonomy: "us-gaap", name: "RevenueFromContractWithCustomerExcludingAssessedTax" },
    { taxonomy: "us-gaap", name: "Revenues" },
    { taxonomy: "us-gaap", name: "SalesRevenueNet" },
    { taxonomy: "ifrs-full", name: "Revenue" },
  ] },
  { label: "Net income", tags: [
    { taxonomy: "us-gaap", name: "NetIncomeLoss" },
    { taxonomy: "ifrs-full", name: "ProfitLoss" },
  ] },
  { label: "Diluted EPS", tags: [
    { taxonomy: "us-gaap", name: "EarningsPerShareDiluted" },
    { taxonomy: "ifrs-full", name: "DilutedEarningsLossPerShare" },
  ] },
  { label: "Operating cash flow", tags: [
    { taxonomy: "us-gaap", name: "NetCashProvidedByUsedInOperatingActivities" },
    { taxonomy: "ifrs-full", name: "CashFlowsFromUsedInOperatingActivities" },
  ] },
  { label: "Total assets", tags: [
    { taxonomy: "us-gaap", name: "Assets" },
    { taxonomy: "ifrs-full", name: "Assets" },
  ] },
  { label: "Total liabilities", tags: [
    { taxonomy: "us-gaap", name: "Liabilities" },
    { taxonomy: "ifrs-full", name: "Liabilities" },
  ] },
  { label: "Stockholders' equity", tags: [
    { taxonomy: "us-gaap", name: "StockholdersEquity" },
    { taxonomy: "us-gaap", name: "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest" },
    { taxonomy: "ifrs-full", name: "Equity" },
    { taxonomy: "ifrs-full", name: "EquityAttributableToOwnersOfParent" },
  ] },
];

export class ProviderError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
  }
}

async function fetchJson<T>(url: string, cacheMs: number, sec = false): Promise<T> {
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": sec
          ? "HuskyInvestments/1.0 research application"
          : "Mozilla/5.0 (compatible; HuskyInvestments/1.0)",
      },
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new ProviderError(429, "The data provider is rate-limiting requests.");
      }
      throw new ProviderError(502, "The data provider did not return usable data.");
    }

    const value = (await response.json()) as T;
    responseCache.set(url, { expiresAt: Date.now() + cacheMs, value });
    if (responseCache.size > 250) {
      const firstKey = responseCache.keys().next().value;
      if (firstKey) responseCache.delete(firstKey);
    }
    return value;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError(502, "The data provider could not be reached.");
  } finally {
    clearTimeout(timeout);
  }
}

function source(name: string, url: string, asOf: string | null): DataSource {
  return { name, url, asOf };
}

function yahooQuoteUrl(symbol: string): string {
  return `${YAHOO_HOME}/quote/${encodeURIComponent(symbol)}`;
}

function toQuote(result: YahooChartResult, fallbackSymbol: string): MarketQuote {
  const meta = result.meta ?? {};
  const symbol = meta.symbol ?? fallbackSymbol;
  const price = typeof meta.regularMarketPrice === "number" ? meta.regularMarketPrice : null;
  const previousClose =
    typeof meta.regularMarketPreviousClose === "number"
      ? meta.regularMarketPreviousClose
      : typeof meta.previousClose === "number"
        ? meta.previousClose
        : null;
  const changePercent =
    typeof meta.regularMarketChangePercent === "number" ? meta.regularMarketChangePercent : null;
  const change =
    typeof meta.regularMarketChange === "number"
      ? meta.regularMarketChange
      : price !== null && previousClose !== null
        ? price - previousClose
        : price !== null && changePercent !== null && changePercent !== -100
          ? (price * changePercent) / (100 + changePercent)
          : null;
  const asOf = typeof meta.regularMarketTime === "number"
    ? new Date(meta.regularMarketTime * 1000).toISOString()
    : null;

  return {
    symbol,
    name: meta.longName ?? meta.shortName ?? symbol,
    price,
    change,
    changePercent:
      changePercent ?? (change !== null && previousClose ? (change / previousClose) * 100 : null),
    currency: meta.currency ?? null,
    exchange: meta.exchangeName ?? null,
    quoteType: meta.instrumentType ?? null,
    marketState: meta.marketState ?? null,
    asOf,
    source: source(YAHOO_SOURCE, yahooQuoteUrl(symbol), asOf),
  };
}

async function getChart(symbol: string, range: string): Promise<YahooChartResult> {
  const interval = range === "1d" ? "5m" : range === "5d" ? "30m" : "1d";
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
  url.searchParams.set("range", range);
  url.searchParams.set("interval", interval);

  const payload = await fetchJson<YahooChartResponse>(url.toString(), range === "1d" ? 45_000 : 180_000);
  const result = payload.chart?.result?.[0];
  if (!result?.meta?.symbol) {
    throw new ProviderError(404, "No market data was found for that symbol.");
  }
  return result;
}

async function getQuote(symbol: string): Promise<MarketQuote> {
  return toQuote(await getChart(symbol, "1mo"), symbol);
}

export async function getMarketOverview(): Promise<MarketOverview> {
  const indexSymbols = ["^GSPC", "^IXIC", "^DJI", "^RUT"];
  const selectedSymbols = ["NVDA", "AAPL", "MSFT", "AMZN", "GOOGL", "META"];
  const [indicesSettled, moversSettled, newsSettled] = await Promise.all([
    Promise.allSettled(indexSymbols.map(getQuote)),
    Promise.allSettled(selectedSymbols.map(getQuote)),
    getNews("stock market").catch(() => []),
  ]);
  const indices = indicesSettled.flatMap((entry) => (entry.status === "fulfilled" ? [entry.value] : []));
  const movers = moversSettled.flatMap((entry) => (entry.status === "fulfilled" ? [entry.value] : []));

  if (indices.length === 0 && movers.length === 0) {
    const failed = [...indicesSettled, ...moversSettled].find(
      (entry): entry is PromiseRejectedResult => entry.status === "rejected",
    );
    throw failed?.reason instanceof ProviderError
      ? failed.reason
      : new ProviderError(502, "Market data is temporarily unavailable.");
  }

  movers.sort((a, b) => Math.abs(b.changePercent ?? 0) - Math.abs(a.changePercent ?? 0));
  return {
    indices,
    movers,
    news: newsSettled,
    asOf: new Date().toISOString(),
    freshness: "Quotes may be delayed or historical; timestamps come from the provider. Real-time access is not guaranteed.",
    coverage: "Four major US indices and six selected large-cap stocks; this is not full-market coverage.",
  };
}

export async function searchStocks(query: string): Promise<StockSearchResult[]> {
  const url = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", query);
  url.searchParams.set("quotesCount", "12");
  url.searchParams.set("newsCount", "0");
  const payload = await fetchJson<YahooSearchResponse>(url.toString(), 300_000);

  return (payload.quotes ?? [])
    .filter((item) => item.symbol && ["EQUITY", "ETF", "INDEX"].includes(item.quoteType ?? ""))
    .map((item) => ({
      symbol: item.symbol!,
      name: item.longname ?? item.shortname ?? item.symbol!,
      exchange: item.exchange ?? null,
      quoteType: item.quoteType ?? null,
    }));
}

export async function getStockQuotes(symbols: string[]): Promise<MarketQuote[]> {
  const settled = await Promise.allSettled(symbols.map(getQuote));
  const quotes = settled.flatMap((entry) => (entry.status === "fulfilled" ? [entry.value] : []));
  if (quotes.length === 0 && settled.length > 0) {
    const failed = settled.find((entry): entry is PromiseRejectedResult => entry.status === "rejected");
    throw failed?.reason instanceof ProviderError
      ? failed.reason
      : new ProviderError(502, "Quotes are temporarily unavailable.");
  }
  return quotes;
}

export async function getStockAnalysis(symbol: string, range: string): Promise<StockAnalysis> {
  const result = await getChart(symbol, range);
  const quote = toQuote(result, symbol);
  const timestamps = result.timestamp ?? [];
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const history = timestamps.flatMap((timestamp, index) => {
    const close = closes[index];
    if (typeof close !== "number") return [];
    return [{ timestamp: new Date(timestamp * 1000).toISOString(), close }];
  });
  const dataSource = source(YAHOO_SOURCE, yahooQuoteUrl(symbol), quote.asOf);

  return {
    quote,
    history,
    news: await getNews(symbol).catch(() => []),
    range,
    source: dataSource,
    disclaimer: "Historical prices are provider-reported and may be delayed, incomplete, or adjusted. They are not guaranteed real-time quotes.",
  };
}

async function getNews(query: string): Promise<MarketNewsItem[]> {
  const url = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", query);
  url.searchParams.set("quotesCount", "0");
  url.searchParams.set("newsCount", "8");
  const payload = await fetchJson<YahooSearchResponse>(url.toString(), 180_000);
  return (payload.news ?? [])
    .filter((item) => item.title && item.link)
    .map((item) => ({
      title: item.title!,
      url: new URL(item.link!, YAHOO_HOME).toString(),
      publisher: item.publisher ?? null,
      publishedAt:
        typeof item.providerPublishTime === "number"
          ? new Date(item.providerPublishTime * 1000).toISOString()
          : null,
    }));
}

type SecFactEntry = {
  end?: string;
  filed?: string;
  val?: number;
  fy?: number;
  fp?: string;
  form?: string;
  frame?: string;
};

type SecCompanyFacts = {
  entityName?: string;
  facts?: Partial<Record<SecTaxonomy, Record<string, { label?: string; units?: Record<string, SecFactEntry[]> }>>>;
};

type SecTickerDirectoryEntry = {
  cik_str?: number | string;
  ticker?: string;
  title?: string;
};

type SecTickerDirectory = Record<string, SecTickerDirectoryEntry>;

export async function getStockFinancials(symbol: string): Promise<StockFinancials> {
  const normalized = symbol.toUpperCase();
  let cik = SEC_CIK_BY_SYMBOL[normalized];
  if (!cik) {
    const tickerDirectory = await fetchJson<SecTickerDirectory>(
      SEC_TICKERS_URL,
      SEC_TICKERS_CACHE_MS,
      true,
    );
    const match = Object.values(tickerDirectory).find(
      (entry) => entry.ticker?.toUpperCase() === normalized,
    );
    if (match?.cik_str != null) cik = String(match.cik_str).padStart(10, "0");
  }

  if (!cik) {
    return {
      symbol: normalized,
      companyName: null,
      facts: [],
      source: source(
        SEC_SOURCE,
        `https://www.sec.gov/edgar/search/#/q=${encodeURIComponent(normalized)}`,
        null,
      ),
      notice: "This ticker was not found in the SEC company ticker directory. It may not be an SEC-reporting issuer or may use a different listing symbol.",
    };
  }

  const url = `${SEC_FACTS_BASE}/CIK${cik}.json`;
  const data = await fetchJson<SecCompanyFacts>(url, 21_600_000, true);
  const companyFacts = data.facts ?? {};
  const supportedForms = new Set(["10-K", "10-Q", "20-F", "40-F", "6-K"]);
  const facts: FinancialFact[] = [];

  for (const metric of FACT_TAGS) {
    const mergedEntries = metric.tags.flatMap(({ taxonomy, name }) =>
      Object.entries(companyFacts[taxonomy]?.[name]?.units ?? {}).flatMap(([unit, entries]) =>
        entries
          .filter(
            (entry) =>
              typeof entry.val === "number" &&
              entry.end &&
              entry.filed &&
              supportedForms.has(entry.form ?? ""),
          )
          .map((entry) => ({ ...entry, unit })),
      ),
    );
    const unique = new Map<string, (SecFactEntry & { unit: string })>();
    for (const entry of mergedEntries.sort((a, b) => (b.end ?? "").localeCompare(a.end ?? ""))) {
      const key = `${entry.end}-${entry.form}-${entry.fp}`;
      if (!unique.has(key)) unique.set(key, entry);
    }

    for (const entry of [...unique.values()].slice(0, 6)) {
      const period = entry.frame ?? (entry.fp && entry.fy ? `${entry.fp} ${entry.fy}` : entry.end ?? null);
      facts.push({
        label: metric.label,
        value: entry.val ?? null,
        unit: entry.unit,
        period,
        filed: entry.filed ?? null,
      });
    }
  }

  const latestFiled = facts.map((fact) => fact.filed).filter((date): date is string => !!date).sort().at(-1) ?? null;
  return {
    symbol: normalized,
    companyName: data.entityName ?? null,
    facts,
    source: source(SEC_SOURCE, `https://www.sec.gov/edgar/browse/?CIK=${cik}&owner=exclude`, latestFiled),
    notice: facts.length
      ? "Reported facts are drawn from SEC filings. Periods and filing dates are shown for context; these are historical disclosures, not live estimates."
      : "The SEC returned company data, but no supported standardized facts were found for the available filings.",
  };
}

export async function getResearchEvidence(
  symbol: string | null,
  latestQuestion: string,
  recentQuestions: string = latestQuestion,
): Promise<{ evidence: unknown; sources: Array<{ name: string; url: string }> }> {
  const targetSymbols = new Set<string>();
  if (symbol) targetSymbols.add(symbol.toUpperCase());
  else {
    const ignoredTokens = new Set(["A", "I", "AI", "CEO", "EPS", "ETF", "ETFS", "GDP", "IPO", "NASDAQ", "NYSE", "PE", "SEC", "THE", "USD", "US"]);
    const lookupText = `${latestQuestion} ${recentQuestions}`.slice(0, 500);
    const tickerMentions = [...new Set([...lookupText.matchAll(/\b[A-Z][A-Z0-9]{0,4}(?:\.[A-Z]{1,4})?\b/g)]
      .map(([ticker]) => ticker)
      .filter((ticker) => !ignoredTokens.has(ticker)))];
    if (tickerMentions.length) {
      for (const ticker of tickerMentions.slice(0, 3)) {
        const results = await searchStocks(ticker).catch(() => [] as StockSearchResult[]);
        const exactMatch = results.find((result) => result.symbol.toUpperCase() === ticker);
        if (exactMatch) targetSymbols.add(exactMatch.symbol);
      }
    } else {
      const results = await searchStocks(lookupText).catch(() => [] as StockSearchResult[]);
      for (const result of results.slice(0, 3)) targetSymbols.add(result.symbol);
    }
  }

  const evidence: Array<{ symbol: string; quote: MarketQuote | null; financials: StockFinancials | null }> = [];
  const sources = new Map<string, { name: string; url: string }>();

  for (const target of [...targetSymbols].slice(0, 3)) {
    const [quoteResult, financialsResult] = await Promise.allSettled([
      getQuote(target),
      getStockFinancials(target),
    ]);
    const quote = quoteResult.status === "fulfilled" ? quoteResult.value : null;
    const financials = financialsResult.status === "fulfilled" ? financialsResult.value : null;
    if (quote) sources.set(quote.source.url, { name: quote.source.name, url: quote.source.url });
    if (financials) sources.set(financials.source.url, { name: financials.source.name, url: financials.source.url });
    evidence.push({ symbol: target, quote, financials });
  }

  const newsQuery = symbol ?? [...targetSymbols][0] ?? latestQuestion;
  const news = await getNews(newsQuery).catch(() => []);
  for (const item of news) {
    sources.set(item.url, { name: item.publisher ?? "Yahoo Finance news", url: item.url });
  }

  return { evidence: { securities: evidence, news }, sources: [...sources.values()].slice(0, 12) };
}
