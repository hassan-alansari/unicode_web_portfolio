import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  useGetMarketOverview, useSearchStocks, getSearchStocksQueryKey,
  useGetStockQuotes, getGetStockQuotesQueryKey, useGetStockAnalysis, useGetStockFinancials,
  useChatWithResearchAssistant,
} from '@workspace/api-client-react';
import type { AssistantMessage, FinancialFact, MarketNewsItem, MarketQuote, StockSearchResult } from '@workspace/api-client-react';
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bookmark, Check, ChevronLeft,
  ChevronRight, CircleHelp, Command, Database, FileText, Filter, GitCompareArrows, LayoutDashboard,
  LoaderCircle, Menu, MessageSquareText, Moon, Plus, Search, Settings, ShieldCheck, SlidersHorizontal,
  Sparkles, Sun, Trash2, TrendingUp, X, Star, ExternalLink,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();
type Range = '1d' | '5d' | '1mo' | '6mo' | '1y' | '5y';
type SavedResearch = { id: string; symbol: string; title: string; note: string; savedAt: string };
const navItems = [
  { href: '/', label: 'Market overview', icon: LayoutDashboard },
  { href: '/screener', label: 'Screener', icon: SlidersHorizontal },
  { href: '/compare', label: 'Compare', icon: GitCompareArrows },
  { href: '/watchlist', label: 'Watchlist', icon: Star },
  { href: '/saved', label: 'Saved research', icon: Bookmark },
  { href: '/assistant', label: 'Research assistant', icon: MessageSquareText },
];
const ranges: Range[] = ['1d', '5d', '1mo', '6mo', '1y', '5y'];
const screenerStarterSymbols = ['NVDA', 'AAPL', 'MSFT', 'AMZN', 'GOOGL', 'META', 'SPY', 'QQQ', 'VTI', 'IWM', 'GLD', 'TLT'];
const localRead = <T,>(key: string, fallback: T): T => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; }
};
const fmtNumber = (v: number | null | undefined, digits = 2) => v == null || !Number.isFinite(v) ? 'Unavailable' : v.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const fmtMoney = (v: number | null | undefined, currency = 'USD') => v == null ? 'Unavailable' : `${currency} ${fmtNumber(v)}`;
const pctClass = (v: number | null | undefined) => v == null ? '' : v >= 0 ? 'positive' : 'negative';
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'As-of time unavailable';
function SourceLine({ text, source }: { text?: string; source?: string }) {
  return <div className="source-line"><Database size={13} /><span>{text || 'Source and freshness details unavailable'}</span>{source && <span className="source-name">{source}</span>}</div>;
}
function LoadingBlock({ label = 'Loading research data' }: { label?: string }) {
  return <div className="loading-block" role="status"><span className="skeleton wide" /><span className="skeleton short" /><span className="skeleton chart-skeleton" /><span className="sr-only">{label}</span></div>;
}
function ErrorBlock({ onRetry, message = 'We could not load this data right now.' }: { onRetry: () => void; message?: string }) {
  return <div className="empty-state error-state"><CircleHelp size={22} /><b>Research data unavailable</b><span>{message}</span><button className="button secondary" onClick={onRetry}>Try again</button></div>;
}
function EmptyState({ icon: Icon = FileText, title, body, action }: { icon?: typeof FileText; title: string; body: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} /></span><b>{title}</b><span>{body}</span>{action}</div>;
}
function NewsItems({ items, scope = 'market' }: { items: MarketNewsItem[]; scope?: string }) {
  return items.length ? <div className="news-grid">{items.map((item, index) => <a className="news-item" href={item.url} key={`${item.url}-${index}`} target="_blank" rel="noreferrer" data-testid={`news-item-${index}`}>
    <span className="news-meta">{item.publisher || 'Publisher not provided'}<span>{item.publishedAt ? dateLabel(item.publishedAt) : 'Publication time unavailable'}</span></span>
    <b>{item.title}</b><span className="news-open">Open source <ExternalLink size={13} /></span>
  </a>)}</div> : <EmptyState title="No stories returned" body={`The news provider did not return ${scope} articles.`} />;
}
function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}
function PageTitle({ eyebrow, title, description, extra }: { eyebrow?: string; title: string; description?: string; extra?: ReactNode }) {
  return <div className="page-title"><div><div className="eyebrow">{eyebrow || 'HUSKY RESEARCH'}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{extra && <div className="title-extra">{extra}</div>}</div>;
}

function StockSearchResults({ items, isLoading, isError, onRetry, onSelect, idPrefix }: {
  items: StockSearchResult[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSelect: (item: StockSearchResult) => void;
  idPrefix: string;
}) {
  if (isLoading) return <div className="search-message" role="status">Searching supported securities…</div>;
  if (isError) return <div className="search-message">Search unavailable. <button type="button" onClick={onRetry}>Retry</button></div>;
  if (!items.length) return <div className="search-message">No matches in the available security set.</div>;
  return <>{items.slice(0, 8).map((item, index) => <button type="button" className="search-result" id={`${idPrefix}-option-${index}`} role="option" aria-selected="false" key={item.symbol} onClick={() => onSelect(item)}>
    <span className="symbol-avatar">{item.symbol.slice(0, 2)}</span><span><b>{item.symbol}</b><small>{item.name}</small></span><em>{item.quoteType || 'Security'}</em><ArrowRight size={15} />
  </button>)}</>;
}

function GlobalSearch({ onNavigate }: { onNavigate: (url: string) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError, refetch } = useSearchStocks({ query: query.trim() }, { query: { enabled: query.trim().length > 0, queryKey: getSearchStocksQueryKey({ query: query.trim() }) } });
  const results = data || [];
  const choose = (item: StockSearchResult) => { onNavigate(`/company/${encodeURIComponent(item.symbol)}`); setOpen(false); setQuery(''); };
  return <div className="global-search">
    <Search size={17} />
    <input aria-label="Search securities" data-testid="input-global-search" placeholder="Search stocks and ETFs…" value={query} maxLength={80} role="combobox" aria-expanded={open && !!query.trim()} aria-controls="global-search-options" aria-autocomplete="list"
      onFocus={() => setOpen(true)} onChange={e => { setQuery(e.target.value); setOpen(true); }}
      onKeyDown={e => { if (e.key === 'Escape') setOpen(false); if (e.key === 'ArrowDown' && results[0]) { e.preventDefault(); document.getElementById('global-search-option-0')?.focus(); } if (e.key === 'Enter' && results[0]) { e.preventDefault(); choose(results[0]); } }} />
    <kbd><Command size={12} /> K</kbd>
    {open && query.trim() && <div className="search-popover" id="global-search-options" role="listbox" aria-label="Search results">
      <StockSearchResults items={results} isLoading={isLoading} isError={isError} onRetry={() => refetch()} onSelect={choose} idPrefix="global-search" />
      <button type="button" className="search-close" onClick={() => setOpen(false)} aria-label="Close search"><X size={14} /> Close</button>
    </div>}
  </div>;
}

function SecuritySearchPicker({ id, testId, label, placeholder, disabled, onSelect }: {
  id: string;
  testId: string;
  label: string;
  placeholder: string;
  disabled?: boolean;
  onSelect: (item: StockSearchResult) => void;
}) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 220);
    return () => window.clearTimeout(timeout);
  }, [query]);
  const search = useSearchStocks({ query: debouncedQuery }, { query: { enabled: debouncedQuery.length > 0, queryKey: getSearchStocksQueryKey({ query: debouncedQuery }) } });
  const results = search.data || [];
  const waiting = !!query.trim() && query.trim() !== debouncedQuery;
  const choose = (item: StockSearchResult) => { onSelect(item); setQuery(''); setDebouncedQuery(''); setOpen(false); };
  return <div className="security-search-picker">
    <label className="field-label" htmlFor={id}>{label}</label>
    <div className="inline-input picker-input"><Search size={16} /><input id={id} data-testid={testId} placeholder={placeholder} value={query} disabled={disabled} maxLength={80} role="combobox" aria-expanded={open && !!query.trim()} aria-controls={`${id}-options`} aria-autocomplete="list"
      onFocus={() => setOpen(true)} onChange={e => { setQuery(e.target.value); setOpen(true); }}
      onKeyDown={e => { if (e.key === 'Escape') setOpen(false); if (e.key === 'ArrowDown' && results[0] && !waiting) { e.preventDefault(); document.getElementById(`${id}-option-0`)?.focus(); } if (e.key === 'Enter') { e.preventDefault(); if (results[0] && !waiting) choose(results[0]); } }} /></div>
    {open && query.trim() && <div className="search-popover picker-popover" id={`${id}-options`} role="listbox" aria-label={`${label} results`}>
      <StockSearchResults items={results} isLoading={waiting || search.isLoading} isError={search.isError} onRetry={() => search.refetch()} onSelect={choose} idPrefix={id} />
      <button type="button" className="search-close" onClick={() => setOpen(false)} aria-label="Close search results"><X size={14} /> Close</button>
    </div>}
  </div>;
}

function Shell({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const [collapsed, setCollapsed] = useState(() => localRead('husky-nav-collapsed', false));
  const [mobileNav, setMobileNav] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => localRead('husky-theme', 'light'));
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); localStorage.setItem('husky-theme', JSON.stringify(theme)); }, [theme]);
  useEffect(() => { localStorage.setItem('husky-nav-collapsed', JSON.stringify(collapsed)); }, [collapsed]);
  useEffect(() => { setMobileNav(false); }, [location]);
  useEffect(() => {
    const syncTheme = (event: Event) => {
      const nextTheme = (event as CustomEvent<'light' | 'dark'>).detail;
      if (nextTheme === 'light' || nextTheme === 'dark') setTheme(nextTheme);
    };
    window.addEventListener('husky-theme-change', syncTheme);
    return () => window.removeEventListener('husky-theme-change', syncTheme);
  }, []);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.querySelector<HTMLInputElement>('[data-testid="input-global-search"]')?.focus();
      }
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);
  return <div className={`app-shell ${collapsed ? 'nav-collapsed' : ''}`}>
    <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
      {location === '/'
        ? <div className="brand-lockup"><span className="brand-mark">H</span><span className="brand-copy"><strong>Husky</strong><small>INVESTMENTS</small></span></div>
        : <Link href="/" className="brand-lockup" aria-label="Husky Investments home"><span className="brand-mark">H</span><span className="brand-copy"><strong>Husky</strong><small>INVESTMENTS</small></span></Link>}
      <div className="nav-section-label">RESEARCH</div>
      <nav aria-label="Primary navigation">{navItems.map(item => {
        const Icon = item.icon; const active = item.href === '/' ? location === '/' : location.startsWith(item.href);
        return <Link key={item.href} href={item.href} data-testid={`link-nav-${item.label.toLowerCase().replaceAll(' ', '-')}`} className={`nav-link ${active ? 'active' : ''}`} title={collapsed ? item.label : undefined}>
          <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.href === '/watchlist' && <WatchCount />}
        </Link>;
      })}</nav>
      <div className="sidebar-bottom">
        <div className="coverage-note"><ShieldCheck size={16} /><span>Bounded data coverage<br /><small>Research, not execution</small></span></div>
        <Link href="/settings" className={`nav-link ${location === '/settings' ? 'active' : ''}`}><Settings size={18} /><span>Settings & notices</span></Link>
        <button className="collapse-control" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}><ChevronLeft size={16} /><span>Collapse sidebar</span></button>
      </div>
    </aside>
    {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <main className="main-shell">
      <header className="topbar">
        <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={19} /></button>
        <GlobalSearch onNavigate={setLocation} />
        <div className="topbar-right"><span className="live-context"><i /> Market data context</span><button className="icon-button" aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</button></div>
      </header>
      <div className="page-wrap">{children}</div>
      <footer className="app-footer"><span>Husky Investments <b>·</b> Independent research interface</span><span>Quotes may be delayed or unavailable. Not investment advice.</span></footer>
    </main>
  </div>;
}
function WatchCount() {
  const symbols = localRead<string[]>('husky-watchlist', []);
  return symbols.length ? <small className="nav-count">{symbols.length}</small> : null;
}

function QuoteTile({ quote, index = 0 }: { quote: MarketQuote; index?: number }) {
  return <div className="quote-tile" data-testid={`quote-tile-${quote.symbol}`} style={{ animationDelay: `${index * 50}ms` }}>
    <div className="tile-top"><span>{quote.symbol}</span><span className={`move-indicator ${pctClass(quote.changePercent)}`}>{quote.changePercent == null ? '—' : `${quote.changePercent >= 0 ? '+' : ''}${fmtNumber(quote.changePercent)}%`}</span></div>
    <b className="tile-price">{fmtMoney(quote.price, quote.currency || 'USD')}</b>
    <div className="tile-name">{quote.name}</div>
    <div className={`tile-change ${pctClass(quote.change)}`}>{quote.change == null ? 'Change unavailable' : `${quote.change >= 0 ? '+' : ''}${fmtNumber(quote.change)} today`}</div>
    <SourceLine text={dateLabel(quote.asOf)} source={quote.source?.name} />
  </div>;
}
function Overview() {
  const overview = useGetMarketOverview();
  const data = overview.data;
  const watchlist = localRead<string[]>('husky-watchlist', []).slice(0, 12);
  const watchSymbols = watchlist.join(',');
  const watchQuotes = useGetStockQuotes({ symbols: watchSymbols }, { query: { enabled: watchlist.length > 0, queryKey: getGetStockQuotesQueryKey({ symbols: watchSymbols }) } });
  return <div className="page-content">
    <PageTitle eyebrow="MARKET DESK / UNITED STATES" title="Market overview" description="A clear view of the available market data, with freshness and coverage kept in frame." extra={<div className="session-chip"><span className="pulse-dot" />Research session</div>} />
    {overview.isLoading && <LoadingBlock label="Loading market overview" />}
    {overview.isError && <ErrorBlock onRetry={() => overview.refetch()} />}
    {data && <>
      <Card className="overview-banner"><div className="banner-orbit"><Activity size={22} /></div><div className="banner-copy"><span className="eyebrow">MARKET SNAPSHOT</span><h2>Context before conviction.</h2><p>Use this overview as a starting point. Each figure links back to its source and reported timestamp.</p></div><div className="banner-meta"><span>Snapshot fetched</span><b>{dateLabel(data.asOf)}</b><span className="coverage-label"><Database size={14} /> {data.coverage}</span></div></Card>
      <div className="section-heading"><div><span className="eyebrow">BENCHMARKS</span><h2>Major indices</h2></div><span className="text-subtle">Best-effort quotes · may be delayed</span></div>
      {data.indices?.length ? <div className="quote-grid">{data.indices.map((q, i) => <QuoteTile key={q.symbol} quote={q} index={i} />)}</div> : <EmptyState title="No indices available" body="The API returned no index quotes for this snapshot." />}
      <div className="section-heading watchlist-preview-heading"><div><span className="eyebrow">YOUR RESEARCH</span><h2>Watchlist</h2></div><Link href="/watchlist" className="text-link">Manage watchlist <ArrowRight size={14} /></Link></div>
      {!watchlist.length && <Card className="watch-preview-card"><EmptyState icon={Star} title="No symbols saved yet" body="Add securities to your browser-local watchlist to see them here." action={<Link href="/watchlist" className="text-link">Open watchlist <ArrowRight size={14} /></Link>} /></Card>}
      {watchlist.length > 0 && watchQuotes.isLoading && <LoadingBlock label="Loading watchlist quotes" />}
      {watchlist.length > 0 && watchQuotes.isError && <ErrorBlock onRetry={() => watchQuotes.refetch()} />}
      {watchlist.length > 0 && watchQuotes.data && <Card className="watch-preview-card"><div className="watch-preview-list">{watchlist.map(symbol => {
        const quote = watchQuotes.data?.find(item => item.symbol.toUpperCase() === symbol.toUpperCase());
        return <div className="watch-preview-row" key={symbol} data-testid={`watch-preview-${symbol}`}><Link href={`/company/${encodeURIComponent(symbol)}`}><b>{quote?.symbol || symbol}</b><small>{quote?.name || 'Quote not returned'}</small></Link><span className="mono">{quote ? fmtMoney(quote.price, quote.currency || 'USD') : 'Unavailable'}</span><span className={`mono ${pctClass(quote?.changePercent)}`}>{quote?.changePercent == null ? 'Change unavailable' : `${quote.changePercent >= 0 ? '+' : ''}${fmtNumber(quote.changePercent)}%`}</span><small>{quote ? dateLabel(quote.asOf) : 'Not returned by quote service'}</small></div>;
      })}</div></Card>}
      <div className="overview-lower">
        <Card className="movers-card"><div className="card-heading"><div><span className="eyebrow">SELECTED STOCK MOVES</span><h3>Movement in this sample</h3></div><TrendingUp size={18} /></div>
          {data.movers?.length ? <div className="mover-list">{data.movers.map((q, i) => <Link href={`/company/${encodeURIComponent(q.symbol)}`} className="mover-row" key={q.symbol} data-testid={`mover-${q.symbol}`}>
            <span className={`mover-rank ${pctClass(q.changePercent)}`}>{q.changePercent != null && q.changePercent < 0 ? <ArrowDownRight size={16} /> : <ArrowUpRight size={16} />}</span><span className="mover-info"><b>{q.symbol}</b><small>{q.name}</small><small className="mover-asof">{dateLabel(q.asOf)} · {q.source?.name || 'Source unavailable'}</small></span><span className="mover-price">{fmtMoney(q.price, q.currency || 'USD')}</span><b className={`mover-pct ${pctClass(q.changePercent)}`}>{q.changePercent == null ? '—' : `${q.changePercent >= 0 ? '+' : ''}${fmtNumber(q.changePercent)}%`}</b>
          </Link>)}</div> : <EmptyState title="No movers returned" body="Mover data is not available in this response." />}
        </Card>
        <Card className="freshness-card"><div className="card-heading"><div><span className="eyebrow">DATA CONTEXT</span><h3>Know what you're seeing</h3></div><ShieldCheck size={19} /></div>
          <div className="freshness-stat"><span className="freshness-icon"><Database size={16} /></span><div><small>Reported freshness</small><b>{data.freshness || 'Not provided'}</b></div></div>
          <div className="freshness-stat"><span className="freshness-icon"><Activity size={16} /></span><div><small>Coverage</small><b>{data.coverage || 'Not provided'}</b></div></div>
          <div className="notice-box">Quotes are best-effort and may be delayed. Market values should be read with their source timestamp.</div>
          <SourceLine text={`Overview response as of ${dateLabel(data.asOf)}`} />
        </Card>
      </div>
      <Card className="news-card"><div className="card-heading"><div><span className="eyebrow">RECENT COVERAGE</span><h3>Market news</h3><p>Stories returned by the available search provider.</p></div><FileText size={18} /></div>
        <NewsItems items={data.news || []} />
      </Card>
    </>}
  </div>;
}

function PriceChart({ history }: { history: { timestamp: string; close: number }[] }) {
  const gradientId = `chart-fill-${useId().replaceAll(':', '')}`;
  if (!history?.length) return <div className="chart-empty">Historical values are unavailable for this period.</div>;
  const vals = history.map(p => p.close); const min = Math.min(...vals); const max = Math.max(...vals); const spread = max - min || 1;
  const points = history.map((p, i) => `${(i / Math.max(history.length - 1, 1)) * 100},${96 - ((p.close - min) / spread) * 82}`).join(' ');
  const rising = vals.at(-1)! >= vals[0];
  return <div className="chart-wrap"><div className="chart-axis-labels"><span>{fmtNumber(max)}</span><span>{fmtNumber((min + max) / 2)}</span><span>{fmtNumber(min)}</span></div><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Historical closing price chart" className={`price-chart ${rising ? 'chart-up' : 'chart-down'}`}>
    <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".18" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <path d={`M ${points.split(' ').join(' L ')} L 100 100 L 0 100 Z`} fill={`url(#${gradientId})`} stroke="none" /><polyline points={points} fill="none" stroke="currentColor" strokeWidth=".85" vectorEffect="non-scaling-stroke" />
  </svg><div className="chart-dates"><span>{new Date(history[0].timestamp).toLocaleDateString()}</span><span>{new Date(history.at(-1)!.timestamp).toLocaleDateString()}</span></div></div>;
}
function CompanyPage() {
  const { symbol: rawSymbol = '' } = useParams<{ symbol: string }>(); const symbol = decodeURIComponent(rawSymbol).toUpperCase();
  const [range, setRange] = useState<Range>('6mo'); const analysis = useGetStockAnalysis(symbol, range); const financials = useGetStockFinancials(symbol);
  const [watch, setWatch] = useState<string[]>(() => localRead('husky-watchlist', []));
  const [saved, setSaved] = useState(false); const [note, setNote] = useState('');
  useEffect(() => { localStorage.setItem('husky-watchlist', JSON.stringify(watch)); }, [watch]);
  const quote = analysis.data?.quote;
  const toggleWatch = () => setWatch(old => old.includes(symbol) ? old.filter(s => s !== symbol) : old.length < 12 ? [...old, symbol] : old);
  const saveResearch = () => {
    const current = localRead<SavedResearch[]>('husky-saved-research', []);
    localStorage.setItem('husky-saved-research', JSON.stringify([{ id: `${symbol}-${Date.now()}`, symbol, title: `${symbol} research note`, note: note.trim() || `Saved ${symbol} analysis view (${range}).`, savedAt: new Date().toISOString() }, ...current]));
    setSaved(true); window.setTimeout(() => setSaved(false), 1800);
  };
  return <div className="page-content">
    <div className="crumb"><Link href="/">Market overview</Link><ChevronRight size={14} /> Security analysis</div>
    <PageTitle eyebrow={`${quote?.quoteType || 'SECURITY'} / ${quote?.exchange || 'LISTING NOT PROVIDED'}`} title={quote?.name || symbol} description={`${symbol} · Company and ETF research, sourced from available market and filing data.`}
      extra={<div className="company-actions"><button className={`button secondary ${watch.includes(symbol) ? 'is-saved' : ''}`} onClick={toggleWatch} disabled={!watch.includes(symbol) && watch.length >= 12}><Star size={16} />{watch.includes(symbol) ? 'In watchlist' : watch.length >= 12 ? 'Watchlist full' : 'Add to watchlist'}</button><button className="button primary" onClick={saveResearch}><Bookmark size={16} />{saved ? 'Saved locally' : 'Save research'}</button></div>} />
    {analysis.isLoading && <LoadingBlock label={`Loading ${symbol} analysis`} />}
    {analysis.isError && <ErrorBlock onRetry={() => analysis.refetch()} />}
    {analysis.data && <>
      <div className="security-summary card">
        <div><span className="eyebrow">LATEST QUOTE</span><div className="security-price">{fmtMoney(quote?.price, quote?.currency || 'USD')}</div><div className={`security-change ${pctClass(quote?.changePercent)}`}>{quote?.change == null || quote.changePercent == null ? 'Change unavailable' : `${quote.change >= 0 ? '+' : ''}${fmtNumber(quote.change)} (${quote.changePercent >= 0 ? '+' : ''}${fmtNumber(quote.changePercent)}%)`}<span> · {quote?.marketState || 'Market state not provided'}</span></div></div>
        <div className="summary-asof"><small>Quote timestamp</small><b>{dateLabel(quote?.asOf)}</b><SourceLine text={analysis.data.source?.asOf ? dateLabel(analysis.data.source.asOf) : 'Historical data timestamp unavailable'} source={analysis.data.source?.name} /></div>
      </div>
      <Card className="chart-card"><div className="card-heading chart-heading"><div><span className="eyebrow">PRICE HISTORY</span><h3>Closing price</h3><p>Historical values from the selected range. This is not a forecast.</p></div><div className="range-tabs" role="group" aria-label="Historical range">{ranges.map(r => <button key={r} onClick={() => setRange(r)} className={range === r ? 'selected' : ''} aria-pressed={range === r} data-testid={`range-${r}`}>{r}</button>)}</div></div>
        {analysis.isFetching && !analysis.isLoading && <div className="inline-loading"><LoaderCircle size={14} /> Updating range</div>}<PriceChart history={analysis.data.history} />
        <SourceLine text={analysis.data.source?.asOf ? `History as of ${dateLabel(analysis.data.source.asOf)}` : 'Historical data as-of time unavailable'} source={analysis.data.source?.name} />
        <p className="disclaimer">{analysis.data.disclaimer || 'Quotes are best-effort and may be delayed.'}</p>
      </Card>
      <div className="section-heading"><div><span className="eyebrow">SEC FILINGS</span><h2>Available financial facts</h2></div></div>
      <Card className="financial-card">
        {financials.isLoading && <LoadingBlock label="Loading SEC financial facts" />}
        {financials.isError && <ErrorBlock onRetry={() => financials.refetch()} />}
        {financials.data && <>
          <div className="financial-intro"><div><h3>{financials.data.companyName || symbol}</h3><p>{financials.data.notice}</p></div><span className="source-pill"><Database size={14} />{financials.data.source?.name || 'Source unavailable'}</span></div>
          {financials.data.facts.length ? <div className="table-scroll"><table><thead><tr><th>Fact</th><th>Value</th><th>Unit</th><th>Period</th><th>Filed</th></tr></thead><tbody>{financials.data.facts.map((fact, i) => <tr key={`${fact.label}-${i}`}><td>{fact.label}</td><td className="mono">{fact.value == null ? 'Unavailable' : fmtNumber(fact.value, 0)}</td><td>{fact.unit || 'Not provided'}</td><td>{fact.period || 'Not provided'}</td><td>{fact.filed || 'Not provided'}</td></tr>)}</tbody></table></div> : <EmptyState title="No reported facts available" body="The data source did not return financial facts for this security." />}
          <SourceLine text={financials.data.source?.asOf ? `SEC facts as of ${dateLabel(financials.data.source.asOf)}` : 'Financial facts timestamp unavailable'} source={financials.data.source?.name} />
        </>}
      </Card>
      <Card className="coverage-gap-card"><span className="eyebrow">ADDITIONAL DATA COVERAGE</span><h3>Fields not supplied by the current sources</h3><p>Valuation and profitability ratios, analyst estimates and price targets, upcoming earnings dates, revenue segments, ETF holdings and expense ratios, dividends and buybacks, and institutional ownership are shown as unavailable until a verified provider supplies them.</p></Card>
      <Card className="news-card"><div className="card-heading"><div><span className="eyebrow">COMPANY COVERAGE</span><h3>Recent news for {symbol}</h3><p>Articles returned for this symbol by the search provider.</p></div><FileText size={18} /></div>
        {analysis.data.news ? <NewsItems items={analysis.data.news} scope="company" /> : <EmptyState title="No stories returned" body="The news provider did not return company articles for this symbol." />}
      </Card>
      <Card className="note-editor"><div><span className="eyebrow">YOUR WORKING NOTES</span><h3>Capture a thought</h3><p>Notes remain in this browser only.</p></div><textarea aria-label="Research note" data-testid="input-research-note" placeholder={`What are you investigating about ${symbol}?`} value={note} onChange={e => setNote(e.target.value)} /><button className="button secondary" onClick={saveResearch}><Bookmark size={15} />Save note locally</button></Card>
    </>}
  </div>;
}

function Screener() {
  const [term, setTerm] = useState(''); const [kind, setKind] = useState('all'); const [sort, setSort] = useState('symbol'); const [minPrice, setMinPrice] = useState(''); const [minMove, setMinMove] = useState('');
  const searchTerm = term.trim();
  const search = useSearchStocks({ query: searchTerm }, { query: { enabled: searchTerm.length > 0, queryKey: getSearchStocksQueryKey({ query: searchTerm }) } });
  const symbols = (searchTerm ? (search.data || []).map(x => x.symbol) : screenerStarterSymbols).slice(0, 12).join(',');
  const quotes = useGetStockQuotes({ symbols }, { query: { enabled: Boolean(symbols), queryKey: getGetStockQuotesQueryKey({ symbols }) } });
  const rows = useMemo(() => (quotes.data || []).filter(q =>
    (kind === 'all' || (kind === 'ETF' ? /ETF|FUND/i.test(q.quoteType || '') : !/ETF|FUND/i.test(q.quoteType || ''))) &&
    (!minPrice || (q.price != null && q.price >= Number(minPrice))) &&
    (!minMove || (q.changePercent != null && Math.abs(q.changePercent) >= Number(minMove)))
  ).sort((a, b) => sort === 'change' ? (b.changePercent ?? -Infinity) - (a.changePercent ?? -Infinity) : sort === 'price' ? (b.price ?? -Infinity) - (a.price ?? -Infinity) : a.symbol.localeCompare(b.symbol)), [quotes.data, kind, sort, minPrice, minMove]);
  return <div className="page-content"><PageTitle eyebrow="DISCOVERY / BOUNDED UNIVERSE" title="Security screener" description="Browse a starter list or search available securities. This is not a full-market scan." />
     <Card className="screener-controls"><label className="field-label" htmlFor="screen-query">Find a name or ticker</label><div className="screen-search"><Search size={17} /><input id="screen-query" data-testid="input-screener-search" placeholder="Search, or leave blank to browse…" value={term} onChange={e => setTerm(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && searchTerm) { e.preventDefault(); search.refetch(); } }} /></div><div className="filter-row"><label><Filter size={15} />Security type<select value={kind} onChange={e => setKind(e.target.value)}><option value="all">All returned types</option><option value="stock">Stocks / other</option><option value="ETF">ETFs / funds</option></select></label><label>Minimum price<input type="number" min="0" step="1" value={minPrice} onChange={e => setMinPrice(e.target.value)} placeholder="Any" /></label><label>Minimum daily move %<input type="number" min="0" max="100" step="0.1" value={minMove} onChange={e => setMinMove(e.target.value)} placeholder="Any" /></label><label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}><option value="symbol">Symbol</option><option value="price">Price (high to low)</option><option value="change">Change % (high to low)</option></select></label><span className="scope-note"><ShieldCheck size={15} />{searchTerm ? 'Search results · max 12 quotes' : '12 starter securities'}</span></div></Card>
    {searchTerm && search.isLoading && <LoadingBlock label="Searching available securities" />}
    {searchTerm && search.isError && <ErrorBlock onRetry={() => search.refetch()} />}
    {searchTerm && search.data && search.data.length === 0 && <EmptyState icon={Search} title="No supported matches" body="Try another symbol or name. The available universe is intentionally bounded." />}
    {(!searchTerm || !!search.data?.length) ? <Card className="screen-results"><div className="table-headline"><div><span className="eyebrow">{searchTerm ? 'RETURNED MATCHES' : 'STARTER UNIVERSE'}</span><h3>{quotes.isLoading ? 'Loading quotes…' : `${rows.length} securities shown`}</h3></div><span className="text-subtle">{searchTerm ? 'Max 12 quotes per query' : '6 stocks · 6 ETFs · quote availability varies'}</span></div>{quotes.isLoading ? <LoadingBlock label="Loading quote details" /> : quotes.isError ? <ErrorBlock onRetry={() => quotes.refetch()} /> : rows.length ? <div className="table-scroll"><table><thead><tr><th>Security</th><th>Type</th><th>Last price</th><th>Change</th><th>Change %</th><th>As of / source</th><th></th></tr></thead><tbody>{rows.map(q => <tr key={q.symbol}><td><Link className="table-security" href={`/company/${encodeURIComponent(q.symbol)}`}><b>{q.symbol}</b><small>{q.name}</small></Link></td><td>{q.quoteType || 'Not provided'}</td><td className="mono">{fmtMoney(q.price, q.currency || 'USD')}</td><td className={`mono ${pctClass(q.change)}`}>{q.change == null ? 'Unavailable' : fmtNumber(q.change)}</td><td className={`mono ${pctClass(q.changePercent)}`}>{q.changePercent == null ? 'Unavailable' : `${fmtNumber(q.changePercent)}%`}</td><td className="asof-cell">{dateLabel(q.asOf)}<small>{q.source?.name || 'Source unavailable'}</small></td><td><Link href={`/company/${encodeURIComponent(q.symbol)}`} className="text-link">Analyze <ArrowRight size={14} /></Link></td></tr>)}</tbody></table></div> : <EmptyState title="No quote details returned" body="The available security list did not return quote details." />}</Card> : null}
  </div>;
}

function CompareFinancials({ symbol }: { symbol: string }) {
  const financials = useGetStockFinancials(symbol);
  const latestByLabel = new Map<string, FinancialFact>();
  for (const fact of financials.data?.facts ?? []) {
    const existing = latestByLabel.get(fact.label);
    if (!existing || (fact.filed ?? '') > (existing.filed ?? '')) latestByLabel.set(fact.label, fact);
  }
  return <div className="compare-facts-column">
    <h4>{symbol}</h4>
    {financials.isLoading && <span className="text-subtle">Loading SEC facts…</span>}
    {financials.isError && <span className="text-subtle">SEC facts unavailable.</span>}
    {financials.data && (latestByLabel.size ? <div className="compare-fact-list">{[...latestByLabel.values()].map((fact, index) => <div className="compare-fact" key={`${fact.label}-${index}`}>
      <span>{fact.label}<small>{fact.period || 'Period unavailable'} · Filed {fact.filed || 'date unavailable'}</small></span>
      <b className="mono">{fact.value == null ? 'Unavailable' : fmtNumber(fact.value, fact.unit?.includes('shares') ? 2 : 0)}<small>{fact.unit || 'Unit unavailable'}</small></b>
    </div>)}</div> : <EmptyState title="No SEC facts returned" body={financials.data.notice} />)}
    {financials.data?.source?.url && <a className="text-link" href={financials.data.source.url} target="_blank" rel="noreferrer">SEC source <ExternalLink size={13} /></a>}
  </div>;
}

function ComparePerformance({ symbol }: { symbol: string }) {
  const analysis = useGetStockAnalysis(symbol, '1y');
  const history = analysis.data?.history ?? [];
  const first = history[0]?.close;
  const last = history.at(-1)?.close;
  const change = first && last != null ? ((last - first) / first) * 100 : null;
  return <Card className="compare-performance-card"><div className="compare-performance-heading"><div><span className="eyebrow">PRICE HISTORY / 1Y</span><h4>{symbol}</h4></div><b className={`mono ${pctClass(change)}`}>{change == null ? 'Unavailable' : `${change >= 0 ? '+' : ''}${fmtNumber(change)}%`}</b></div>
    {analysis.isLoading && <LoadingBlock label={`Loading ${symbol} history`} />}
    {analysis.isError && <ErrorBlock onRetry={() => analysis.refetch()} />}
    {analysis.data && <><PriceChart history={history} /><SourceLine text={analysis.data.source?.asOf ? `History as of ${dateLabel(analysis.data.source.asOf)}` : 'Historical timestamp unavailable'} source={analysis.data.source?.name} /></>}
  </Card>;
}

function ComparePage() {
  const [symbols, setSymbols] = useState<string[]>([]); const [pickerNotice, setPickerNotice] = useState('');
  const normalized = symbols.slice(0, 6).join(',');
  const quotes = useGetStockQuotes({ symbols: normalized }, { query: { enabled: Boolean(normalized), queryKey: getGetStockQuotesQueryKey({ symbols: normalized }) } });
  const add = (item: StockSearchResult) => {
    const code = item.symbol.toUpperCase();
    if (symbols.includes(code)) { setPickerNotice(`${code} is already in this comparison.`); return; }
    if (symbols.length >= 6) { setPickerNotice('This comparison already has six symbols.'); return; }
    setSymbols(old => [...old, code]); setPickerNotice(`${code} added to comparison.`);
  };
  return <div className="page-content"><PageTitle eyebrow="SIDE-BY-SIDE REVIEW" title="Compare securities" description="Compare only returned fields. Missing or non-comparable data stays clearly marked." />
    <Card className="compare-controls"><SecuritySearchPicker id="compare-symbol" testId="input-compare-symbol" label="Search stocks and ETFs to compare" placeholder="Search by company name or ticker…" disabled={symbols.length >= 6} onSelect={add} /><p>Choose a result to add it. Up to six symbols can be compared.</p>{pickerNotice && <p className="picker-notice" role="status">{pickerNotice}</p>}<div className="symbol-chips">{symbols.map(s => <span key={s}>{s}<button aria-label={`Remove ${s}`} onClick={() => { setSymbols(old => old.filter(x => x !== s)); setPickerNotice(`${s} removed from comparison.`); }}><X size={13} /></button></span>)}</div></Card>
    {!symbols.length && <EmptyState icon={GitCompareArrows} title="Choose securities to compare" body="Search by company name or ticker, then select a result. Only returned quotes and reported facts are compared." />}
    {!!symbols.length && quotes.isLoading && <LoadingBlock label="Loading comparison quotes" />}
    {!!symbols.length && quotes.isError && <ErrorBlock onRetry={() => quotes.refetch()} />}
    {!!symbols.length && quotes.data && <Card className="compare-table-card"><div className="table-headline"><div><span className="eyebrow">QUOTE COMPARISON</span><h3>Returned fields only</h3></div><span className="text-subtle">Best-effort · may be delayed</span></div><div className="table-scroll"><table className="compare-table"><thead><tr><th>Field</th>{symbols.map(s => <th key={s}>{quotes.data?.find(q => q.symbol.toUpperCase() === s)?.symbol || s}</th>)}</tr></thead><tbody>{[
      ['Name', (q: MarketQuote) => q.name || 'Unavailable'],
      ['Quote type', (q: MarketQuote) => q.quoteType || 'Unavailable'],
      ['Last price', (q: MarketQuote) => fmtMoney(q.price, q.currency || 'USD')],
      ['Daily change', (q: MarketQuote) => q.change == null ? 'Unavailable' : `${fmtNumber(q.change)} ${q.currency || ''}`],
      ['Daily change %', (q: MarketQuote) => q.changePercent == null ? 'Unavailable' : `${fmtNumber(q.changePercent)}%`],
      ['Exchange', (q: MarketQuote) => q.exchange || 'Unavailable'],
      ['Market state', (q: MarketQuote) => q.marketState || 'Unavailable'],
      ['Quote as of', (q: MarketQuote) => dateLabel(q.asOf)],
      ['Source', (q: MarketQuote) => q.source?.name || 'Unavailable'],
    ].map(([label, getValue]) => <tr key={label as string}><th>{label as string}</th>{symbols.map(s => { const q = quotes.data?.find(x => x.symbol.toUpperCase() === s); return <td key={s}>{q ? (getValue as (q: MarketQuote) => string)(q) : <span className="unavailable">Not returned</span>}</td>; })}</tr>)}</tbody></table></div><p className="disclaimer">Values are not normalized across different security types. Missing data is unavailable, not zero.</p></Card>}
     {!!symbols.length && <Card className="compare-facts-card"><div className="table-headline"><div><span className="eyebrow">REPORTED FINANCIAL FACTS</span><h3>Latest available SEC filings</h3></div><span className="text-subtle">Historical disclosures · periods may differ</span></div><div className="compare-facts-grid">{symbols.map(s => <CompareFinancials key={s} symbol={s} />)}</div><p className="disclaimer">Reported facts are not normalized and may use different filing periods. Ratios and analyst estimates are not supplied by the current data source.</p></Card>}
      {!!symbols.length && quotes.data && <><div className="section-heading"><div><span className="eyebrow">PRICE PERFORMANCE</span><h2>Historical comparison</h2></div><span className="text-subtle">Price-only change over the returned one-year range</span></div><div className="compare-performance-grid">{symbols.map(s => <ComparePerformance key={s} symbol={s} />)}</div></>}
  </div>;
}

function WatchlistPage() {
  const [symbols, setSymbols] = useState<string[]>(() => localRead('husky-watchlist', [])); const [pickerNotice, setPickerNotice] = useState('');
  useEffect(() => { localStorage.setItem('husky-watchlist', JSON.stringify(symbols)); }, [symbols]);
  const joined = symbols.join(','); const quotes = useGetStockQuotes({ symbols: joined }, { query: { enabled: !!joined, queryKey: getGetStockQuotesQueryKey({ symbols: joined }) } });
  const add = (item: StockSearchResult) => {
    const code = item.symbol.toUpperCase();
    if (symbols.includes(code)) { setPickerNotice(`${code} is already on your watchlist.`); return; }
    if (symbols.length >= 12) { setPickerNotice('Your watchlist already has twelve symbols.'); return; }
    setSymbols(old => [...old, code]); setPickerNotice(`${code} added to your watchlist.`);
  };
  return <div className="page-content"><PageTitle eyebrow="BROWSER-LOCAL COLLECTION" title="Watchlist" description="A short list for ongoing research. Symbols are saved only in this browser." extra={<span className="local-badge"><Database size={14} />Browser-local</span>} />
     <Card className="watch-add"><SecuritySearchPicker id="watch-symbol" testId="input-watch-symbol" label="Search stocks and ETFs to follow" placeholder="Search by company name or ticker…" disabled={symbols.length >= 12} onSelect={add} /><p className="text-subtle">{symbols.length} of 12 symbols saved locally. Choose a search result to add it.</p>{pickerNotice && <p className="picker-notice" role="status">{pickerNotice}</p>}</Card>
    {!symbols.length && <EmptyState icon={Star} title="Your list is clear" body="Add symbols you want to revisit. They stay on this device and are not synced to an account." />}
    {symbols.length > 0 && quotes.isLoading && <LoadingBlock label="Loading watchlist quotes" />}
    {symbols.length > 0 && quotes.isError && <ErrorBlock onRetry={() => quotes.refetch()} />}
    {symbols.length > 0 && quotes.data && <Card className="watch-card"><div className="table-headline"><div><span className="eyebrow">SAVED SYMBOLS</span><h3>{symbols.length} {symbols.length === 1 ? 'security' : 'securities'}</h3></div><span className="text-subtle">Quotes may be delayed</span></div><div className="watch-list">{symbols.map(s => { const q = quotes.data?.find(x => x.symbol.toUpperCase() === s); return <div className="watch-row" key={s}><span className="symbol-avatar">{s.slice(0, 2)}</span><div className="watch-security"><Link href={`/company/${encodeURIComponent(s)}`}><b>{q?.symbol || s}</b></Link><small>{q?.name || 'Quote details unavailable'}</small></div><div className="watch-value"><b>{q ? fmtMoney(q.price, q.currency || 'USD') : 'Unavailable'}</b><small className={pctClass(q?.changePercent)}>{q?.changePercent == null ? 'Change unavailable' : `${q.changePercent >= 0 ? '+' : ''}${fmtNumber(q.changePercent)}%`}</small></div><div className="watch-source">{q ? <SourceLine text={dateLabel(q.asOf)} source={q.source?.name} /> : <span>Not returned by quote service</span>}</div><button className="icon-button danger-hover" aria-label={`Remove ${s} from watchlist`} onClick={() => setSymbols(symbols.filter(x => x !== s))}><Trash2 size={16} /></button></div>; })}</div></Card>}
  </div>;
}

function SavedPage() {
  const [items, setItems] = useState<SavedResearch[]>(() => localRead('husky-saved-research', []));
  const remove = (id: string) => { const next = items.filter(x => x.id !== id); setItems(next); localStorage.setItem('husky-saved-research', JSON.stringify(next)); };
  return <div className="page-content"><PageTitle eyebrow="BROWSER-LOCAL ARCHIVE" title="Saved research" description="Notes and saved analysis entry points stored on this device only." extra={<span className="local-badge"><Database size={14} />Browser-local</span>} />
    {!items.length && <EmptyState icon={Bookmark} title="Nothing saved yet" body="Save a company analysis or add a note from any security page. Your research stays in this browser." />}
    {!!items.length && <div className="saved-list">{items.map(item => <Card className="saved-card" key={item.id}><div className="saved-card-head"><Link href={`/company/${encodeURIComponent(item.symbol)}`} className="saved-symbol">{item.symbol}<ArrowRight size={14} /></Link><button className="icon-button danger-hover" aria-label={`Delete saved research ${item.title}`} onClick={() => remove(item.id)}><Trash2 size={16} /></button></div><h3>{item.title}</h3><p>{item.note}</p><div className="saved-card-foot"><span><Database size={13} />Saved locally · {dateLabel(item.savedAt)}</span><Link href={`/company/${encodeURIComponent(item.symbol)}`} className="text-link">Open analysis <ArrowRight size={14} /></Link></div></Card>)}</div>}
  </div>;
}

type ChatTurn = AssistantMessage & { id: string; model?: string; sources?: { name: string; url: string }[]; error?: boolean };
function assistantErrorMessage(error: unknown) {
  if (error && typeof error === 'object') {
    const apiError = error as { status?: unknown; data?: unknown };
    if (apiError.data && typeof apiError.data === 'object' && 'error' in apiError.data && typeof apiError.data.error === 'string') return apiError.data.error;
    if (apiError.status === 429) return 'The AI provider is rate-limiting this model. Wait briefly, then try again.';
    if (apiError.status === 402) return 'The AI provider reports insufficient project credits. Please contact the project owner.';
  }
  return 'The research assistant could not complete this response. Please try again.';
}
function AssistantPage() {
  const [messages, setMessages] = useState<ChatTurn[]>([]); const [draft, setDraft] = useState(''); const [symbol, setSymbol] = useState(''); const [symbolName, setSymbolName] = useState('');
  const promptSuggestions = [
    { text: "What was NVDA's latest reported revenue?", symbol: 'NVDA', name: 'NVIDIA Corporation' },
    { text: 'What SEC financial facts are available for MSFT?', symbol: 'MSFT', name: 'Microsoft Corporation' },
    { text: 'What should I check before relying on a delayed quote?' },
  ];
  const chat = useChatWithResearchAssistant();
  const submit = (e?: FormEvent) => {
    e?.preventDefault(); const prompt = draft.trim(); if (!prompt || chat.isPending) return;
    const history: AssistantMessage[] = [...messages.filter(m => !m.error), { role: 'user' as const, content: prompt }].slice(-12).map(m => ({ role: m.role, content: m.content }));
    const userTurn: ChatTurn = { id: `${Date.now()}-user`, role: 'user', content: prompt };
    setMessages(old => [...old, userTurn]); setDraft('');
    chat.mutate({ data: { messages: history, ...(symbol.trim() ? { symbol: symbol.trim().toUpperCase() } : {}) } }, {
      onSuccess: result => setMessages(old => [...old, { id: `${Date.now()}-assistant`, role: 'assistant', content: result.answer, model: result.model, sources: result.sources }]),
      onError: error => setMessages(old => [...old, { id: `${Date.now()}-error`, role: 'assistant', content: assistantErrorMessage(error), error: true }]),
    });
  };
  return <div className="page-content assistant-page"><PageTitle eyebrow="GROUNDED RESEARCH / NO PERSONALIZED ADVICE" title="Research assistant" description="Ask about a reported fact, quote, or market context. Responses may be incomplete; verify source links." />
    <div className="assistant-layout"><Card className="chat-panel"><div className="chat-topline"><span className="assistant-mark"><Sparkles size={17} /></span><div><b>Husky research assistant</b><small>Grounded responses · source links shown</small></div><span className="grounded-label"><i />Source aware</span></div>
      <div className="chat-body" aria-live="polite">{!messages.length && <div className="chat-welcome"><span className="welcome-glyph"><MessageSquareText size={24} /></span><h2>Start with a question.</h2><p>For a company-specific answer, choose a security below or include its ticker. If matching data is missing, Husky will ask you to narrow the question.</p><div className="prompt-suggestions">{promptSuggestions.map(suggestion => <button type="button" key={suggestion.text} onClick={() => { setDraft(suggestion.text); if (suggestion.symbol) { setSymbol(suggestion.symbol); setSymbolName(suggestion.name || suggestion.symbol); } }}>{suggestion.text}<ArrowRight size={14} /></button>)}</div></div>}
        {messages.map(m => <div className={`chat-message ${m.role} ${m.error ? 'chat-error' : ''}`} key={m.id}><div className="message-role">{m.role === 'user' ? 'You' : 'Husky research'}</div><p>{m.content}</p>{m.role === 'assistant' && !m.error && <>{m.model && <div className="model-tag">Model · {m.model}</div>}{m.sources?.length ? <div className="source-links"><small>Sources returned</small>{m.sources.map((s, i) => <a key={`${s.url}-${i}`} href={s.url} target="_blank" rel="noreferrer"><ExternalLink size={13} />{s.name}</a>)}</div> : <small className="no-sources">No source links were returned for this response.</small>}</>}</div>)}
        {chat.isPending && <div className="chat-message assistant"><div className="message-role">Husky research</div><div className="typing-dots"><i /><i /><i /></div><small>Checking available research context…</small></div>}
      </div>
      <form className="chat-composer" onSubmit={submit}><div className="symbol-context assistant-symbol-context">{symbol ? <><span className="assistant-context-label">Security context</span><div className="assistant-symbol-selected"><span><b>{symbol}</b><small>{symbolName || 'Selected security'}</small></span><button type="button" className="button secondary assistant-clear-symbol" onClick={() => { setSymbol(''); setSymbolName(''); }}><X size={13} />Change</button></div></> : <SecuritySearchPicker id="assistant-symbol-search" testId="input-assistant-symbol" label="Optional company or ticker" placeholder="Search company name or ticker…" onSelect={item => { setSymbol(item.symbol); setSymbolName(item.name); }} />}</div><div className="composer-box"><textarea aria-label="Ask a research question" data-testid="input-assistant-message" placeholder="Ask about a quote, fact, or filing…" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} /><button className="send-button" type="submit" disabled={!draft.trim() || chat.isPending} aria-label="Send message"><ArrowRight size={18} /></button></div><div className="composer-foot"><span>Enter to send · Shift + Enter for a new line</span><span>Not an adviser. Verify independently.</span></div></form>
    </Card><aside className="assistant-aside"><Card className="assistant-guidance"><span className="eyebrow">HOW TO USE THIS</span><h3>Good research starts with a better question.</h3><ul><li><Check size={15} />Ask for context, not a prediction.</li><li><Check size={15} />Use returned sources to verify claims.</li><li><Check size={15} />Treat missing data as unknown.</li></ul></Card><Card className="assistant-boundary"><ShieldCheck size={18} /><div><b>Research boundary</b><p>Husky is not a broker or personalized adviser. The assistant can be wrong and does not know your financial situation.</p></div></Card></aside></div>
  </div>;
}

function SettingsPage() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => localRead('husky-theme', 'light'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('husky-theme', JSON.stringify(theme));
    window.dispatchEvent(new CustomEvent('husky-theme-change', { detail: theme }));
  }, [theme]);
  return <div className="page-content"><PageTitle eyebrow="PREFERENCES / TRANSPARENCY" title="Settings & notices" description="Set the appearance and understand the boundaries of the data shown here." />
    <Card className="settings-card"><div className="settings-row"><span className="settings-icon"><Sun size={18} /></span><div><b>Appearance</b><p>Choose a light or dark workspace. Preference is saved in this browser.</p></div><div className="theme-switch"><button className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}><Sun size={15} />Light</button><button className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}><Moon size={15} />Dark</button></div></div>
      <div className="settings-row"><span className="settings-icon"><Database size={18} /></span><div><b>Local storage</b><p>Watchlist and saved research are stored on this device only. Clearing browser data removes them.</p></div><span className="local-badge">Browser-local</span></div>
      <div className="settings-row"><span className="settings-icon"><Activity size={18} /></span><div><b>Market data</b><p>Quotes are best-effort and may be delayed, incomplete, or unavailable. Always review the displayed as-of time and source metadata.</p></div></div>
      <div className="settings-row"><span className="settings-icon"><ShieldCheck size={18} /></span><div><b>Coverage and intended use</b><p>Husky shows a bounded set of US stocks and ETFs available through its data service. It is a research interface, not a broker, trading tool, or personalized investment adviser.</p></div></div>
      <div className="settings-row"><span className="settings-icon"><FileText size={18} /></span><div><b>Financial information</b><p>Financial facts are drawn from available SEC-reported data. Missing fields remain unavailable; values may not be comparable across issuers or periods.</p></div></div>
    </Card>
  </div>;
}
function Router() {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}><Shell><Switch>
    <Route path="/" component={Overview} />
    <Route path="/company/:symbol" component={CompanyPage} />
    <Route path="/screener" component={Screener} />
    <Route path="/compare" component={ComparePage} />
    <Route path="/watchlist" component={WatchlistPage} />
    <Route path="/saved" component={SavedPage} />
    <Route path="/assistant" component={AssistantPage} />
    <Route path="/settings" component={SettingsPage} />
    <Route component={NotFound} />
  </Switch></Shell></ErrorBoundary>;
}
function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}
export default App;
