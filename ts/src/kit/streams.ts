import { extendClient } from "@solana/kit";

import {
  createPhoenixWsClient,
  createPhoenixWsFacade,
  type PhoenixWsClient,
  type PhoenixWsClientConfig,
  type PhoenixWsFacadeConfig,
} from "@/ws/PhoenixWsClient";

export type PhoenixStreamsConfig = PhoenixWsClientConfig;
export type PhoenixStreamsFacadeConfig = PhoenixWsFacadeConfig;

export type PhoenixStreamsSurface = PhoenixWsClient;

export function createPhoenixStreamsSurface(
  config: PhoenixStreamsConfig,
): PhoenixStreamsSurface {
  return createPhoenixWsClient(config);
}

export function createPhoenixStreamsFacade(
  config: PhoenixStreamsFacadeConfig,
): PhoenixStreamsSurface {
  return createPhoenixWsFacade(config);
}

export function phoenixStreams(
  config: PhoenixStreamsConfig,
): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "streams"> & { readonly streams: PhoenixStreamsSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { streams: createPhoenixStreamsSurface(config) });
}
