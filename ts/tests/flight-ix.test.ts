import {
  buildProxyInstructionIx,
  buildRegisterBuilderIx,
  buildUpdateFeeIx,
  encodeProxyInstructionData,
  findFlightBuilderStateAddress,
  findFlightGlobalStateAddress,
  FLIGHT_PROGRAM_ADDRESS,
  getRegisterBuilderInstructionDecoder,
  getRegisterBuilderInstructionEncoder,
  getUpdateFeeInstructionDecoder,
  getUpdateFeeInstructionEncoder,
  PHOENIX_PROGRAM_ADDRESS,
} from "@/kit";
import { sha2_const } from "@/core/discriminants";
import type { Authority } from "@/primitives";
import { AccountRole, address } from "@solana/kit";
import { describe, expect, it } from "vitest";

const AUTHORITY = address("Vote111111111111111111111111111111111111111") as Authority;
const TRADER_WALLET = address("Stake11111111111111111111111111111111111111") as Authority;
const BUILDER_TRADER = address("SysvarRecentB1ockHashes11111111111111111111");

describe("flight codecs", () => {
  it("RegisterBuilder round-trips through encoder/decoder", () => {
    const params = {
      traderPdaIndex: 3,
      traderSubaccountIndex: 4,
      feeBps: 250n,
    };
    const bytes = getRegisterBuilderInstructionEncoder().encode(params);
    expect(getRegisterBuilderInstructionDecoder().decode(bytes)).toEqual(
      params
    );
  });

  it("RegisterBuilder data is prefixed with the global:register_builder discriminator", () => {
    const expectedPrefix = sha2_const("global:register_builder");
    const bytes = getRegisterBuilderInstructionEncoder().encode({
      traderPdaIndex: 0,
      traderSubaccountIndex: 0,
      feeBps: 0n,
    });
    expect(Array.from(bytes.slice(0, expectedPrefix.length))).toEqual(
      Array.from(expectedPrefix)
    );
  });

  it("UpdateFee round-trips its u64 payload after the prefix", () => {
    const expectedPrefix = sha2_const("global:update_fee");
    const fee = 4_321n;
    const bytes = getUpdateFeeInstructionEncoder().encode(fee);
    expect(Array.from(bytes.slice(0, expectedPrefix.length))).toEqual(
      Array.from(expectedPrefix)
    );
    expect(getUpdateFeeInstructionDecoder().decode(bytes)).toBe(fee);
  });

  it("encodes proxy instructions by concatenating prefix + inner data", () => {
    const expectedPrefix = sha2_const("global:proxy_instruction");
    const inner = new Uint8Array([1, 2, 3, 4, 5]);
    const encoded = encodeProxyInstructionData(inner);
    expect(encoded.length).toBe(expectedPrefix.length + inner.length);
    expect(Array.from(encoded.slice(0, expectedPrefix.length))).toEqual(
      Array.from(expectedPrefix)
    );
    expect(Array.from(encoded.slice(expectedPrefix.length))).toEqual(
      Array.from(inner)
    );
  });
});

describe("flight PDAs", () => {
  it("derives the global state PDA under the flight program with the configured phoenix program seed", async () => {
    const [pda] = await findFlightGlobalStateAddress(PHOENIX_PROGRAM_ADDRESS);
    expect(typeof pda).toBe("string");
    expect(pda).not.toBe(PHOENIX_PROGRAM_ADDRESS);
    expect(pda).not.toBe(FLIGHT_PROGRAM_ADDRESS);
  });

  it("derives unique builder PDAs per authority", async () => {
    const [pdaA] = await findFlightBuilderStateAddress(AUTHORITY);
    const [pdaB] = await findFlightBuilderStateAddress(TRADER_WALLET);
    expect(pdaA).not.toBe(pdaB);
  });
});

describe("flight ix builders", () => {
  it("builds a RegisterBuilder ix with the 6 expected accounts", async () => {
    const ix = await buildRegisterBuilderIx({
      traderAuthority: AUTHORITY,
      feeBps: 100n,
    });
    expect(ix.programAddress).toBe(FLIGHT_PROGRAM_ADDRESS);
    expect(ix.accounts).toHaveLength(6);
    expect(ix.accounts?.[2]?.role).toBe(AccountRole.WRITABLE_SIGNER);
    expect(ix.accounts?.[5]?.role).toBe(AccountRole.READONLY);
  });

  it("builds an UpdateFee ix with 4 accounts and signed authority", async () => {
    const ix = await buildUpdateFeeIx({
      traderAuthority: AUTHORITY,
      feeBps: 75n,
    });
    expect(ix.accounts).toHaveLength(4);
    expect(ix.accounts?.[2]?.role).toBe(AccountRole.READONLY_SIGNER);
  });

  it("rejects negative fee bps", async () => {
    await expect(
      buildRegisterBuilderIx({ traderAuthority: AUTHORITY, feeBps: -1n })
    ).rejects.toThrow(/[Ff]ee/);
    await expect(
      buildUpdateFeeIx({ traderAuthority: AUTHORITY, feeBps: -1n })
    ).rejects.toThrow(/[Ff]ee/);
  });

  it("wraps an inner phoenix instruction into a proxy ix with builder accounts prepended", async () => {
    const innerData = new Uint8Array([9, 8, 7]);
    const inner = {
      programAddress: PHOENIX_PROGRAM_ADDRESS,
      accounts: [{ address: TRADER_WALLET, role: AccountRole.READONLY }],
      data: innerData,
    };
    const ix = await buildProxyInstructionIx({
      builderAuthority: AUTHORITY,
      builderTraderAccount: BUILDER_TRADER,
      traderWallet: TRADER_WALLET,
      innerInstruction: inner,
    });
    expect(ix.programAddress).toBe(FLIGHT_PROGRAM_ADDRESS);
    expect(ix.accounts).toHaveLength(7);
    expect(ix.accounts?.[6]?.address).toBe(TRADER_WALLET);

    const prefix = sha2_const("global:proxy_instruction");
    expect(ix.data?.length).toBe(prefix.length + innerData.length);
  });

  it("rejects proxy ix when inner program doesn't match phoenix", async () => {
    await expect(
      buildProxyInstructionIx({
        builderAuthority: AUTHORITY,
        builderTraderAccount: BUILDER_TRADER,
        traderWallet: TRADER_WALLET,
        innerInstruction: {
          programAddress: FLIGHT_PROGRAM_ADDRESS,
          accounts: [],
          data: new Uint8Array(),
        },
      })
    ).rejects.toThrow(/phoenix program/);
  });
});
