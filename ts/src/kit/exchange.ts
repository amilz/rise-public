import { extendClient } from "@solana/kit";

import { createPhoenixExchangeMetadata } from "@/exchange-cache/metadata";
import type {
  PhoenixExchangeMetadata,
  PhoenixExchangeMetadataConfig,
} from "@/exchange-cache/types";

export type PhoenixExchangeConfig = PhoenixExchangeMetadataConfig;
export type PhoenixExchangeSurface = PhoenixExchangeMetadata;

export function createPhoenixExchangeSurface(
  config: PhoenixExchangeConfig = {},
): PhoenixExchangeSurface {
  return createPhoenixExchangeMetadata(config);
}

export function phoenixExchange(
  config: PhoenixExchangeConfig = {},
): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "exchange"> & { readonly exchange: PhoenixExchangeSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { exchange: createPhoenixExchangeSurface(config) });
}
