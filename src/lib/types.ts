export type Side = "buy" | "sell";
export type TradeStatus = "open" | "closed";

export type TradeView = {
  id: number;
  symbol: string;
  market: string;
  side: Side;
  status: TradeStatus;
  exitType: "SL" | "TP" | "RUNNING";
  stopAmount: number;
  targetAmount: number;
  commission: number;
  entryPrice: number;
  exitPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  size: number;
  riskAmount: number | null;
  riskPercent: number | null;
  pnl: number;
  storedPnl: number;
  fees: number;
  swap: number;
  session: string;
  timeframe: string | null;
  category: string | null;
  outcome: string;
  entryReason: string | null;
  exitReason: string | null;
  notes: string | null;
  emotion: string | null;
  grade: string | null;
  followedPlan: boolean;
  hasScreenshot: boolean;
  screenshot: string | null;
  source: string;
  externalId: string | null;
  openedAt: string;
  closedAt: string | null;
  strategyId: number | null;
  strategyName: string;
  strategyColor: string;
  accountId: number;
  accountName: string;
  broker: string;
  platform: string;
  rMultiple: number | null;
};

export type AccountView = {
  id: number;
  name: string;
  broker: string;
  platform: string;
  accountNumber: string;
  currency: string;
  balance: number;
  equity: number;
  leverage: string;
  status: string;
  book: string;
  market: string;
  lastSync: string | null;
  note: string | null;
};

export type StrategyView = {
  id: number;
  name: string;
  description: string;
  timeframe: string;
  rules: string;
  color: string;
  active: boolean;
};

export type AlertView = {
  id: number;
  symbol: string;
  condition: string;
  targetPrice: number;
  note: string | null;
  channel: string;
  status: string;
  triggeredAt: string | null;
  createdAt: string;
};

export type HoldingView = {
  id: number;
  symbol: string;
  name: string;
  amount: number;
  avgCost: number;
  currentPrice: number;
  venue: string;
};

export type WidgetView = {
  id: number;
  key: string;
  title: string;
  visible: boolean;
  sortOrder: number;
  span: string;
};

export type LayoutView = {
  id: number;
  name: string;
  symbol: string;
  timeframe: string;
  indicators: { sma: boolean; ema: boolean; rsi: boolean; midline: boolean };
  levels: number[];
  panes: { symbol: string; timeframe: string }[];
  grid: string;
  isDefault: boolean;
};

export type MessageView = {
  id: number;
  role: string;
  content: string;
  createdAt: string;
};

export type ReportListItem = {
  id: number;
  title: string;
  period: string;
  summary: string;
  createdAt: string;
};

export type NotificationView = {
  id: number;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  createdAt: string;
};

export type WatchView = {
  id: number;
  symbol: string;
  note: string | null;
  sortOrder: number;
};

export type TraderView = {
  id: number;
  name: string;
  email: string;
  company: string;
  role: string;
  baseCurrency: string;
  plan: string;
  riskPercent: number;
  referenceBalance: number;
  usdZar: number;
  timezone: string;
  startingNav: number;
  dailyLossLimit: number;
};
