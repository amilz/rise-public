import { extendClient } from "@solana/kit";

import {
  createPhoenixMarketData,
  type PhoenixMarketData,
  type PhoenixMarketDataConfig,
} from "@/market-data";
import {
  createPhoenixOrderbookManager,
  type PhoenixOrderbookManager,
  type PhoenixOrderbookManagerConfig,
} from "@/orderbooks";
import {
  createPhoenixTraderStateManager,
  type PhoenixTraderStateManager,
  type PhoenixTraderStateManagerConfig,
} from "@/trader-state";

export interface PhoenixStoresSurface {
  /**
   * Construct the v1 market-data store manager. Wraps
   * {@link createPhoenixMarketData} from `ts/src/market-data`.
   */
  marketData(config: PhoenixMarketDataConfig): PhoenixMarketData;
  /**
   * Construct the v1 orderbook store manager. Wraps
   * {@link createPhoenixOrderbookManager} from `ts/src/orderbooks`.
   */
  orderbooks(config: PhoenixOrderbookManagerConfig): PhoenixOrderbookManager;
  /**
   * Construct the v1 trader-state store manager. Wraps
   * {@link createPhoenixTraderStateManager} from `ts/src/trader-state`.
   */
  traderState(
    config: PhoenixTraderStateManagerConfig,
  ): PhoenixTraderStateManager;
}

export function createPhoenixStoresSurface(): PhoenixStoresSurface {
  return {
    marketData: createPhoenixMarketData,
    orderbooks: createPhoenixOrderbookManager,
    traderState: createPhoenixTraderStateManager,
  };
}

export function phoenixStores(): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "stores"> & { readonly stores: PhoenixStoresSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { stores: createPhoenixStoresSurface() });
}
