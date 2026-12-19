export const SESSIONS = ["Asia", "London", "New York", "Overlap"] as const;

export const EMOTIONS = ["disciplined", "patient", "calm", "confident", "hesitant", "fomo", "revenge"] as const;

export const CATEGORIES = ["A-setup", "B-setup", "Mistake", "News", "Review", "Experiment"] as const;

export const GRADES = ["A", "B", "C"] as const;

export const WIDGET_CATALOG = [
  { key: "kpis", title: "Performance strip", span: "full" },
  { key: "equity", title: "Equity curve", span: "wide" },
  { key: "risk", title: "Risk desk", span: "narrow" },
  { key: "open", title: "Open book", span: "half" },
  { key: "alerts", title: "Alerts", span: "half" },
  { key: "sessions", title: "Sessions", span: "third" },
  { key: "strategies", title: "Strategies", span: "third" },
  { key: "instruments", title: "Instruments", span: "third" },
  { key: "watchlist", title: "Watchlist", span: "half" },
  { key: "recent", title: "Recent decisions", span: "full" },
  { key: "calendar", title: "P&L calendar", span: "full" },
] as const;

export const NAV = [
  {
    label: "Observe",
    items: [
      { href: "/workspace", label: "Dashboard", hint: "The desk" },
      { href: "/workspace/analytics", label: "Analytics", hint: "Why it paid" },
      { href: "/workspace/reports", label: "Reports", hint: "The memo" },
    ],
  },
  {
    label: "Record",
    items: [
      { href: "/workspace/journal", label: "Journal", hint: "Every decision" },
      { href: "/workspace/calculators", label: "Calculators", hint: "Size before entry" },
    ],
  },
  {
    label: "Study",
    items: [
      {
        href: "/workspace/charts",
        label: "Charts",
        hint: "Market workspace",
      },
      {
        href: "/workspace/signal-scanner",
        label: "Signal Scanner",
        hint: "Mangoe LSD & screenshot analysis",
      },
      {
        href: "/workspace/strategy",
        label: "Strategy",
        hint: "Rules & performance",
      },
      {
        href: "/workspace/ai",
        label: "TshedzaFx AI",
        hint: "Ask the book",
      },
    ],
  },
  {
    label: "Monitor",
    items: [
      { href: "/workspace/alerts", label: "Alerts", hint: "Leave the screen" },
      { href: "/workspace/achievements", label: "Achievements", hint: "Certificates & proofs" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/workspace/settings", label: "Settings", hint: "The desk rules" },
    ],
  },
] as const;

export const PLATFORMS = [
  {
    name: "MetaTrader 4",
    kind: "Forex & CFDs",
    note: "Read-only history import for older MT4 books still running in the company.",
  },
  {
    name: "MetaTrader 5",
    kind: "Forex, metals, indices",
    note: "Primary execution bridge for the live Tshedza Prime book.",
  },
  {
    name: "cTrader",
    kind: "Forex & CFDs",
    note: "Research book. Useful when a strategy needs a second statement.",
  },
  {
    name: "TradeLocker",
    kind: "Multi-asset",
    note: "Modern retail bridge for desks that do not want a terminal install.",
  },
  {
    name: "Match-Trader",
    kind: "Broker white-label",
    note: "For introducing brokers and prop-style books on Match-Trader.",
  },
  {
    name: "Tradovate",
    kind: "Futures",
    note: "Futures statements, so index and commodity experiments stay in one journal.",
  },
  {
    name: "Binance",
    kind: "Crypto",
    note: "Spot and futures fills for the crypto trading book. Treasury holdings stay separate.",
  },
  {
    name: "Interactive Brokers",
    kind: "Stocks, futures, FX",
    note: "Cash equities and multi-asset statements for the company research sleeve.",
  },
] as const;

export const PLANS = [
  {
    id: "essential",
    name: "Essential",
    price: "R0",
    cadence: "to start",
    lede: "A serious journal and a desk you can arrange, before the advanced studios.",
    features: [
      "Trading journal with screenshots, notes and categories",
      "Two connected accounts",
      "Trade imports",
      "Customisable dashboard",
      "Core analytics",
      "Charts and watchlists",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "R499",
    cadence: "per month, proposed",
    lede: "The working desk for a trader or a small company book that wants evidence, not vibes.",
    features: [
      "Unlimited connected accounts",
      "Backtesting studio",
      "TshedzaFx AI on your own book",
      "Advanced analytics, equity and drawdown",
      "Advanced charts, indicators and layouts",
      "Alerts",
      "Report exports",
    ],
  },
  {
    id: "elite",
    name: "Elite",
    price: "On request",
    cadence: "proposed",
    lede: "A later desk for firms that want tighter risk controls and professional layouts.",
    features: [
      "Everything in Pro",
      "Session midline and professional 4-up layouts",
      "Daily loss circuit with breach flags",
      "Extra risk controls on oversized trades",
      "Enhanced analytical memos",
    ],
  },
] as const;
