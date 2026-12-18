// Adapted from tweakcn (Apache-2.0) for a local, interactive Base UI preview.

import { ActivityFeed } from "./activity-feed"
import { MessagingPanel } from "./messaging"
import { StockMarket } from "./stock-market"
import { TickerStrip } from "./ticker"
import { Transactions } from "./transactions"

export default function ApplicationDemo() {
  return (
    <div className="flex flex-col gap-4 p-4 @xl:p-6">
      <TickerStrip />

      <div className="grid grid-cols-1 items-start gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4">
          <StockMarket />
          <Transactions />
        </div>
        <ActivityFeed />
        <div className="@3xl:col-span-2 @6xl:col-span-1">
          <MessagingPanel />
        </div>
      </div>
    </div>
  )
}
