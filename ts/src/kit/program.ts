import {
  type ClientWithTransactionPlanning,
  type ClientWithTransactionSending,
  extendClient,
} from "@solana/kit";
import {
  addSelfPlanAndSendFunctions,
  type SelfPlanAndSendFunctions,
} from "@solana/kit/program-client-core";

import * as ixs from "@/core/ixBuilders";
import {
  resolvePhoenixInstructionAddresses,
  type ResolvePhoenixInstructionAddressesInput,
} from "@/core/constants";
import * as pdas from "@/pdas";

export type PhoenixProgramConfig = ResolvePhoenixInstructionAddressesInput;

/**
 * Capabilities the host client must provide before `phoenixProgram()` can
 * attach its surface. Mirrors codama's `*PluginRequirements` shape so the
 * fluent `.sendTransaction()` / `.planTransaction()` methods on each builder
 * have somewhere to dispatch. Phoenix builders are pure ix-construction —
 * no account fetches — so RPC is not required here, only planning + sending.
 */
export type PhoenixProgramRequirements = ClientWithTransactionPlanning &
  ClientWithTransactionSending;

type RawIxBuilders = typeof ixs;

type BuilderKeys = {
  [K in keyof RawIxBuilders]: K extends `build${string}Ix`
    ? RawIxBuilders[K] extends (params: never) => unknown
      ? K
      : never
    : never;
}[keyof RawIxBuilders];

export type PhoenixProgramIxs = {
  readonly [K in BuilderKeys]: RawIxBuilders[K] extends (
    params: infer P,
  ) => infer R
    ? (params: P) => R & SelfPlanAndSendFunctions
    : never;
};

export interface PhoenixProgramSurface {
  readonly addresses: ReturnType<typeof resolvePhoenixInstructionAddresses>;
  readonly ixs: PhoenixProgramIxs;
  readonly pdas: typeof pdas;
}

type AnyBuilder = (params: never) => unknown;

const BUILDER_ENTRIES: ReadonlyArray<readonly [string, AnyBuilder]> =
  Object.entries(ixs).flatMap(([name, value]) =>
    typeof value === "function" &&
    name.startsWith("build") &&
    name.endsWith("Ix")
      ? [[name, value as AnyBuilder] as const]
      : [],
  );

function bindPhoenixProgramIxs(
  client: PhoenixProgramRequirements,
): PhoenixProgramIxs {
  const wrapped = Object.fromEntries(
    BUILDER_ENTRIES.map(([name, builder]) => [
      name,
      (params: never) =>
        addSelfPlanAndSendFunctions(
          client,
          builder(params) as Parameters<typeof addSelfPlanAndSendFunctions>[1],
        ),
    ]),
  );
  return wrapped as PhoenixProgramIxs;
}

/**
 * Kit plugin that attaches the Phoenix program surface (`addresses`, `ixs`,
 * `pdas`) to a client. Each builder under `client.program.ixs` returns the
 * raw ix plus codama-style `.sendTransaction()` / `.planTransaction()` /
 * `.sendTransactions()` / `.planTransactions()` so callers can dispatch
 * inline:
 *
 * ```ts
 * await client.program.ixs.buildRegisterTraderIx(params).sendTransaction();
 * ```
 *
 * Must be applied after a plugin that supplies transaction planning + sending
 * (e.g. `solanaRpc()` or `solanaLocalRpc()`); the type constraint enforces it.
 */
export function phoenixProgram(
  config: PhoenixProgramConfig = {},
): <TClient extends PhoenixProgramRequirements>(
  client: TClient,
) => Omit<TClient, "program"> & { readonly program: PhoenixProgramSurface } {
  // `addresses` is resolved once at plugin-construction time, not per
  // `.use(...)`. Safe today because `resolvePhoenixInstructionAddresses` is a
  // pure function of `config` — no dependency on the host client. If a future
  // override ever needs to read state off the client (e.g. cluster-derived
  // program id), move this back inside the returned function.
  const addresses = resolvePhoenixInstructionAddresses(config);
  return <TClient extends PhoenixProgramRequirements>(client: TClient) =>
    extendClient(client, {
      program: {
        addresses,
        ixs: bindPhoenixProgramIxs(client),
        pdas,
      } satisfies PhoenixProgramSurface,
    });
}

export { addSelfPlanAndSendFunctions };
export type { SelfPlanAndSendFunctions };
