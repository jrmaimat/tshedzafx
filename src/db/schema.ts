import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
   timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const traders = pgTable("traders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  company: text("company").notNull(),
  role: text("role").notNull(),
  baseCurrency: text("base_currency").notNull().default("ZAR"),
  plan: text("plan").notNull().default("pro"),
  riskPercent: doublePrecision("risk_percent").notNull().default(1),
  referenceBalance: doublePrecision("reference_balance").notNull().default(50000),
  usdZar: doublePrecision("usd_zar").notNull().default(18.42),
  timezone: text("timezone").notNull().default("Africa/Johannesburg"),
  startingNav: doublePrecision("starting_nav").notNull().default(42000),
  dailyLossLimit: doublePrecision("daily_loss_limit").notNull().default(600),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  name: text("name").notNull(),
  broker: text("broker").notNull(),
  platform: text("platform").notNull(),
  accountNumber: text("account_number").notNull(),
  currency: text("currency").notNull().default("USD"),
  balance: doublePrecision("balance").notNull(),
  equity: doublePrecision("equity").notNull(),
  leverage: text("leverage").notNull().default("1:100"),
  status: text("status").notNull().default("connected"),
  book: text("book").notNull().default("live"),
  market: text("market").notNull().default("forex"),
  lastSync: timestamp("last_sync", { withTimezone: true }),
  note: text("note"),
});

export const strategies = pgTable("strategies", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  timeframe: text("timeframe").notNull(),
  rules: text("rules").notNull(),
  color: text("color").notNull(),
  active: boolean("active").notNull().default(true),
});

export const trades = pgTable("trades", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  accountId: integer("account_id").notNull(),
  strategyId: integer("strategy_id"),
  symbol: text("symbol").notNull(),
  market: text("market").notNull(),
  side: text("side").notNull(),
  status: text("status").notNull().default("closed"),
  entryPrice: doublePrecision("entry_price").notNull(),
  exitPrice: doublePrecision("exit_price"),
  stopLoss: doublePrecision("stop_loss"),
  takeProfit: doublePrecision("take_profit"),
  stopAmount: doublePrecision("stop_amount"),
  targetAmount: doublePrecision("target_amount"),
  exitType: text("exit_type").notNull().default("RUNNING"),
  size: doublePrecision("size").notNull(),
  riskAmount: doublePrecision("risk_amount"),
  riskPercent: doublePrecision("risk_percent"),
  pnl: doublePrecision("pnl").notNull().default(0),
  fees: doublePrecision("fees").notNull().default(0),
  commission: doublePrecision("commission").notNull().default(0),
  swap: doublePrecision("swap").notNull().default(0),
  session: text("session").notNull(),
  timeframe: text("timeframe"),
  category: text("category"),
  outcome: text("outcome").notNull(),
  entryReason: text("entry_reason"),
  exitReason: text("exit_reason"),
  notes: text("notes"),
  emotion: text("emotion"),
  grade: text("grade"),
  followedPlan: boolean("followed_plan").notNull().default(true),
  screenshot: text("screenshot"),
  source: text("source").notNull().default("journal"),
  externalId: text("external_id").unique(),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const alerts = pgTable("alerts", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  symbol: text("symbol").notNull(),
  condition: text("condition").notNull(),
  targetPrice: doublePrecision("target_price").notNull(),
  note: text("note"),
  channel: text("channel").notNull().default("in-app"),
  status: text("status").notNull().default("watching"),
  triggeredAt: timestamp("triggered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const watchlist = pgTable("watchlist", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  symbol: text("symbol").notNull(),
  note: text("note"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const holdings = pgTable("holdings", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  symbol: text("symbol").notNull(),
  name: text("name").notNull(),
  amount: doublePrecision("amount").notNull(),
  avgCost: doublePrecision("avg_cost").notNull(),
  currentPrice: doublePrecision("current_price").notNull(),
  venue: text("venue").notNull().default("Binance"),
});

export const backtests = pgTable("backtests", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  entryCondition: text("entry_condition").notNull(),
  stopPips: doublePrecision("stop_pips").notNull(),
  takeProfitPips: doublePrecision("take_profit_pips").notNull(),
  lookback: integer("lookback").notNull().default(20),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  wins: integer("wins").notNull(),
  losses: integer("losses").notNull(),
  winRate: doublePrecision("win_rate").notNull(),
  profitFactor: doublePrecision("profit_factor").notNull(),
  netPips: doublePrecision("net_pips").notNull(),
  maxDrawdown: doublePrecision("max_drawdown").notNull(),
  expectancy: doublePrecision("expectancy").notNull(),
  tradesCount: integer("trades_count").notNull(),
  consistency: doublePrecision("consistency").notNull(),
  notes: text("notes"),
  equity: jsonb("equity").$type<number[]>().notNull(),
  sampleTrades: jsonb("sample_trades")
    .$type<
      {
        side: string;
        entry: number;
        exit: number;
        pips: number;
        result: string;
        time: number;
      }[]
    >()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const widgets = pgTable("widgets", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  key: text("key").notNull(),
  title: text("title").notNull(),
  visible: boolean("visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  span: text("span").notNull().default("half"),
});

export const chartLayouts = pgTable("chart_layouts", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  indicators: jsonb("indicators")
    .$type<{ sma: boolean; ema: boolean; rsi: boolean; midline: boolean }>()
    .notNull(),
  levels: jsonb("levels").$type<number[]>().notNull(),
  panes: jsonb("panes").$type<{ symbol: string; timeframe: string }[]>().notNull(),
  grid: text("grid").notNull().default("1"),
  isDefault: boolean("is_default").notNull().default(false),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  title: text("title").notNull(),
  period: text("period").notNull(),
  summary: text("summary").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  traderId: integer("trader_id").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  kind: text("kind").notNull().default("info"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const marketCandles = pgTable(
  "market_candles",
  {
    id: serial("id").primaryKey(),
    symbol: text("symbol").notNull(),
    timeframe: text("timeframe").notNull(),
    candleTime: timestamp("candle_time", {
      withTimezone: false,
      mode: "string",
    }).notNull(),
    open: doublePrecision("open").notNull(),
    high: doublePrecision("high").notNull(),
    low: doublePrecision("low").notNull(),
    close: doublePrecision("close").notNull(),
    tickVolume: integer("tick_volume").notNull().default(0),
    volume: doublePrecision("volume").notNull().default(0),
    spread: integer("spread").notNull().default(0),
    source: text("source").notNull().default("MT5"),
    createdAt: timestamp("created_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("market_candles_symbol_timeframe_time_idx").on(
      table.symbol,
      table.timeframe,
      table.candleTime,
    ),
  ],
);
