import { CryptoBook } from "@/components/crypto-book";
import { PageIntro } from "@/components/ui";
import { getHoldings, getTrader } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Crypto book" };

export default async function CryptoPage() {
  const [trader, holdings] = await Promise.all([getTrader(), getHoldings()]);
  return (
    <div>
      <PageIntro
        kicker="Cryptocurrency portfolio"
        title="The treasury, kept apart from the trades."
        lede="Holdings, average cost and allocation. This is not the Binance trading journal. Mixing the two would make both numbers lie."
      />
      <CryptoBook holdings={holdings} usdZar={trader.usdZar} />
    </div>
  );
}
