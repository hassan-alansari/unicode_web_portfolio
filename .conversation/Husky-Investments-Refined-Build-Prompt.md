# Husky Investments — Build Brief

## Role and goal
Build **Husky Investments**, a polished, responsive web app for researching US-listed stocks, ETFs, and major market indices. It should feel like a modern research terminal: information-dense but readable, with a calm navy, emerald, white, and neutral palette; rounded components; useful motion; and light/dark themes.

This is a research and education tool, not a brokerage or personalized financial adviser. Do not execute trades, promise returns, or present generated analysis as personalized investment advice. Make the limits of the data and AI clear in the interface.

## Build priorities
Deliver a working, coherent first release before adding breadth. Prioritize:
1. Market overview with major indices, market movers, recent news, and a watchlist.
2. Search and company pages for US stocks and ETFs.
3. Historical price chart and a concise set of available financials and ratios.
4. A practical stock screener and side-by-side company comparison.
5. An AI research assistant that answers from retrieved app data and cites its sources.

If a requested data point or integration cannot be supported reliably, show a clear unavailable state and explain the limitation. Do not simulate a successful live integration with invented numbers.

## Main experience
Create a collapsible, responsive navigation for **Market Overview**, **Company Analysis**, **Stock Screener**, **Company Comparison**, **Watchlist**, **Saved Analyses**, **AI Assistant**, and **Settings**. On small screens, make navigation and dense tables usable without horizontal overflow where practical.

Include a global search with autocomplete for company names and ticker symbols. Each search result should identify the company and, where possible, its exchange and security type. Support loading, empty, error, and rate-limited states throughout the app. Use skeletons only while requests are genuinely loading.

### Market overview
Show supported US indices, market performance, notable movers, relevant financial news, and the user's watchlist. Every quote or market figure must show its source and data timestamp or date, plus whether it is real-time, delayed, or historical. Never label a quote “real-time” unless the provider explicitly confirms that status.

### Company and ETF analysis
For a selected security, show available price history in an interactive chart and organize fundamentals into readable sections. Include annual, quarterly, or trailing-twelve-month periods only when the data source supplies them. Possible fields include income statement, balance sheet, cash flow, P/E, forward P/E, PEG, ROE, ROA, debt-to-equity, EPS, margins, revenue growth, analyst estimates and targets, earnings dates, segment revenue, news, dividends, buybacks, and institutional ownership.

For ETFs, show fund-specific information when available, such as expense ratio, assets, holdings, and category. Do not display a stock-only metric as though it were meaningful for a fund. Label missing, stale, estimated, or provider-derived fields. Provide a source and reporting period for financial statements.

### Screener and comparison
Allow users to filter and sort by the fields actually available in the connected data, such as sector, market capitalization, valuation, growth, profitability, debt, historical return, and dividend yield. Clearly show active filters and an empty-results state. Do not imply the screener covers the entire US market unless the underlying universe really does.

Allow users to compare a small, usable number of selected securities across available fundamentals and historical performance. Keep units, periods, currencies, and timestamps consistent; call out unavailable or non-comparable values instead of silently comparing them.

### Watchlist and saved analyses
Let users add and remove securities and save analyses. State whether data persists only in the current browser or is tied to an account. Do not imply cloud sync, accounts, or durable storage unless those features are implemented. If authentication is out of scope for the first release, use transparent local persistence and document its limitations.

### AI research assistant
Provide a conversational assistant that can use the selected company and retrieved market data as context. It should support questions about a company, financial statements, comparisons, and reported news. Where useful, it can format a concise valuation discussion or a comparison table, but it must:
- Distinguish reported facts, estimates, calculations, and opinions.
- Cite the underlying data source, reporting period, and link when available.
- State when information is missing, stale, or outside the available dataset.
- Never invent prices, financial metrics, analyst views, news, citations, or reasons for a price move.
- Avoid guarantees, individualized buy/sell instructions, and unsupported causal claims.
- Preserve follow-up context without treating earlier model-generated claims as verified data.

Support text first. Add browser-based voice input/output only if it can be implemented reliably and accessibly; voice is not a blocker for the first release.

## Data sources and honest limitations
Use public or free sources only, and do not add a paid API or require a new third-party data subscription. Potential sources named in the original brief are SEC EDGAR company facts and filings, Yahoo Finance/yfinance where access and terms permit, and FRED public data downloads where suitable. These sources do not guarantee comprehensive, real-time market coverage or uninterrupted access.

Before relying on a source, verify its current access method, usage terms, rate limits, and the fields it actually provides. Treat unofficial or rate-limited endpoints as best-effort, add caching and graceful fallbacks, and do not scrape or bypass access controls. Keep provider access behind a small server-side data layer so sources can be replaced. Do not expose private keys in client code.

For SEC requests, follow SEC access guidance, identify the application with an appropriate User-Agent, and respect rate limits. Use official filings as the source for filing-derived values and link to the filing when possible. For each provider, map returned fields to a normalized internal format while retaining source and as-of metadata. If reliable data is unavailable, show **N/A** with a brief explanation rather than fabricated or stale values.

## AI provider and secret handling
Integrate OpenRouter only through a server-side endpoint. Read the model/provider configuration from secure Replit Secrets; use `OPENROUTER_API_KEY` only when the user has configured it. Never hardcode, log, return, or expose secret values. If the secret is absent or the provider fails, explain that the AI feature is not configured and keep the rest of the app usable. Choose a currently available model appropriate for grounded research; do not assume a particular free model remains available. Do not send secrets or unnecessary personal data to the model.

## Quality and implementation
Use a maintainable component structure, typed or validated API boundaries, accessible labels and keyboard interactions, and responsive layouts. Keep third-party calls on the server where appropriate. Add request timeouts, reasonable caching, input validation, rate-limit handling, and friendly error messages. Avoid putting provider-specific logic directly in UI components.

Build in this order:
1. Establish the responsive shell, navigation, theme, and realistic empty/loading/error states.
2. Implement search, overview, and a company page using a small, verified set of data fields.
3. Add screener and comparison using only supported fields.
4. Add watchlist/saved state and the optional AI assistant.
5. Verify the primary flows and clearly document which sources and features are live, delayed, historical, best-effort, unavailable, or not configured.

## Acceptance checks
- A user can search for a supported ticker, open its analysis, and see where each displayed data point came from and when it applies.
- Overview, screener, comparison, and watchlist have usable loading, empty, and error states.
- Missing data is visibly unavailable; no placeholder is mistaken for real financial information.
- Light/dark mode and desktop/mobile layouts work.
- The AI uses retrieved data, cites sources when available, and clearly admits when it cannot answer from evidence.
- The app works without an OpenRouter key; the key is never exposed to the browser.
- The interface explains data coverage and freshness and does not claim comprehensive or real-time coverage without evidence.
