import { extendClient } from "@solana/kit";

import {
  createMarginCalculator,
  type MarginCalculator,
} from "@/margin/compute";
import type { MarketParams } from "@/margin/types";

export interface PhoenixMarginConfig {
  readonly markets?: MarketParams[];
}

export type PhoenixMarginSurface = MarginCalculator;

export function createPhoenixMarginSurface(
  config: PhoenixMarginConfig = {},
): PhoenixMarginSurface {
  return createMarginCalculator(config.markets ?? []);
}

export function phoenixMargin(
  config: PhoenixMarginConfig = {},
): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "margin"> & { readonly margin: PhoenixMarginSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { margin: createPhoenixMarginSurface(config) });
}
