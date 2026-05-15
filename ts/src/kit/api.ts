import { extendClient } from "@solana/kit";

import {
  PhoenixHttpClient,
  type PhoenixHttpClientConfig,
} from "@/client";

export interface PhoenixApiConfig extends PhoenixHttpClientConfig {
  /**
   * Pre-built {@link PhoenixHttpClient} to attach instead of constructing
   * one from the other config fields. When provided, the inherited
   * {@link PhoenixHttpClientConfig} fields are ignored.
   */
  readonly client?: PhoenixHttpClient;
}

export type PhoenixApiSurface = PhoenixHttpClient;

export function createPhoenixApiSurface(
  config: PhoenixApiConfig = {},
): PhoenixApiSurface {
  return config.client ?? new PhoenixHttpClient(config);
}

export function phoenixApi(
  config: PhoenixApiConfig = {},
): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "api"> & { readonly api: PhoenixApiSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { api: createPhoenixApiSurface(config) });
}
