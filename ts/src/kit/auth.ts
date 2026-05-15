import { extendClient } from "@solana/kit";

import {
  PhoenixAuthClient,
  type PhoenixAuthClientConfig,
} from "@/auth/client";

export interface PhoenixAuthConfig extends PhoenixAuthClientConfig {
  /**
   * Pre-built {@link PhoenixAuthClient} to attach instead of constructing
   * one from the other config fields. When provided, the inherited
   * {@link PhoenixAuthClientConfig} fields are ignored.
   */
  readonly client?: PhoenixAuthClient;
}

export type PhoenixAuthSurface = PhoenixAuthClient;

export function createPhoenixAuthSurface(
  config: PhoenixAuthConfig = {},
): PhoenixAuthSurface {
  return config.client ?? new PhoenixAuthClient(config);
}

export function phoenixAuth(
  config: PhoenixAuthConfig = {},
): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "auth"> & { readonly auth: PhoenixAuthSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { auth: createPhoenixAuthSurface(config) });
}
