import {
  extendClient,
  getBase58Encoder,
  getProgramDerivedAddress,
  type Address,
  type Instruction,
} from "@solana/kit";

import { getPhoenixProgramAddress } from "@/core/constants";
import {
  FLIGHT_PROGRAM_ADDRESS,
  BUILDER_STATE_SEED,
  GLOBAL_STATE_SEED,
} from "@/flight/core/constants";
import {
  buildProxyInstructionIx,
  buildRegisterBuilderIx,
  buildUpdateFeeIx,
  encodeProxyInstructionData,
  getRegisterBuilderInstructionDecoder,
  getRegisterBuilderInstructionEncoder,
  getUpdateFeeInstructionDecoder,
  getUpdateFeeInstructionEncoder,
} from "@/flight/core/ixBuilders";
import type {
  ProxyInstructionParams,
  RegisterBuilderParams,
  UpdateFeeParams,
} from "@/flight/core/ixBuilders";
import type { FlightProgramAddress } from "@/flight/types";
import type { PhoenixProgramAddress } from "@/primitives";
export {
  FLIGHT_PROGRAM_ADDRESS,
  buildProxyInstructionIx,
  buildRegisterBuilderIx,
  buildUpdateFeeIx,
  encodeProxyInstructionData,
  getRegisterBuilderInstructionDecoder,
  getRegisterBuilderInstructionEncoder,
  getUpdateFeeInstructionDecoder,
  getUpdateFeeInstructionEncoder,
};

export async function findFlightGlobalStateAddress(
  phoenixProgramAddress: Address = getPhoenixProgramAddress(),
  programAddress: Address = FLIGHT_PROGRAM_ADDRESS,
): Promise<readonly [Address, number]> {
  return getProgramDerivedAddress({
    programAddress,
    seeds: [getBase58Encoder().encode(phoenixProgramAddress), GLOBAL_STATE_SEED],
  });
}

export async function findFlightBuilderStateAddress(
  builderAuthority: Address,
  phoenixProgramAddress: Address = getPhoenixProgramAddress(),
  programAddress: Address = FLIGHT_PROGRAM_ADDRESS,
): Promise<readonly [Address, number]> {
  return getProgramDerivedAddress({
    programAddress,
    seeds: [
      getBase58Encoder().encode(phoenixProgramAddress),
      getBase58Encoder().encode(builderAuthority),
      BUILDER_STATE_SEED,
    ],
  });
}

export interface PhoenixFlightConfig {
  readonly builderAuthority: Address;
  readonly builderTraderAccount?: Address;
  readonly phoenixProgramAddress?: Address;
  readonly programAddress?: Address;
}

export interface PhoenixFlightSurface {
  readonly config: PhoenixFlightConfig;
  readonly programAddress: Address;
  buildRegisterBuilderIx(input: RegisterBuilderParams): Promise<Instruction>;
  buildUpdateFeeIx(input: UpdateFeeParams): Promise<Instruction>;
  buildProxyInstructionIx(input: ProxyInstructionParams): Promise<Instruction>;
  wrapInstruction(
    innerInstruction: Instruction,
    traderWallet: Address,
  ): Promise<Instruction>;
}

export function createPhoenixFlightSurface(
  config: PhoenixFlightConfig,
): PhoenixFlightSurface {
  const programAddress = config.programAddress ?? FLIGHT_PROGRAM_ADDRESS;
  // v1's ix builders take branded addresses (FlightProgramAddress / PhoenixProgramAddress);
  // the kit surface accepts raw Address from `address(...)`. Bridge once, here.
  const addresses = {
    programAddress: programAddress as FlightProgramAddress,
    phoenixProgramAddress: config.phoenixProgramAddress as
      | PhoenixProgramAddress
      | undefined,
  };
  return {
    config,
    programAddress,
    buildRegisterBuilderIx: (input) =>
      buildRegisterBuilderIx({ ...addresses, ...input }),
    buildUpdateFeeIx: (input) =>
      buildUpdateFeeIx({ ...addresses, ...input }),
    buildProxyInstructionIx: (input) =>
      buildProxyInstructionIx({ ...addresses, ...input }),
    wrapInstruction(inner, traderWallet) {
      if (!config.builderTraderAccount) {
        throw new Error(
          "wrapInstruction requires `builderTraderAccount` on PhoenixFlightConfig",
        );
      }
      return buildProxyInstructionIx({
        ...addresses,
        builderAuthority: config.builderAuthority as ProxyInstructionParams["builderAuthority"],
        builderTraderAccount: config.builderTraderAccount as ProxyInstructionParams["builderTraderAccount"],
        traderWallet: traderWallet as ProxyInstructionParams["traderWallet"],
        innerInstruction: inner as ProxyInstructionParams["innerInstruction"],
      });
    },
  };
}

export function phoenixFlight(
  config: PhoenixFlightConfig,
): <TClient extends object>(
  client: TClient,
) => Omit<TClient, "flight"> & { readonly flight: PhoenixFlightSurface } {
  return <TClient extends object>(client: TClient) =>
    extendClient(client, { flight: createPhoenixFlightSurface(config) });
}
