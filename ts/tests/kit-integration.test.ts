import {
  phoenixApi,
  phoenixFlight,
  type PhoenixApiSurface,
  type PhoenixFlightSurface,
  phoenixProgram,
  type PhoenixProgramSurface,
  phoenixStores,
  PHOENIX_PROGRAM_ADDRESS,
} from "@/kit";
import { address, createClient, generateKeyPairSigner } from "@solana/kit";
import { solanaRpc } from "@solana/kit-plugin-rpc";
import { payer } from "@solana/kit-plugin-signer";
import { describe, expect, it } from "vitest";

const FAKE_RPC_URL = "http://127.0.0.1:65535";

const makeBaseClient = async () =>
  createClient()
    .use(payer(await generateKeyPairSigner()))
    .use(solanaRpc({ rpcUrl: FAKE_RPC_URL }));

describe("kit createClient integration", () => {
  it("composes phoenixProgram via createClient().use(...)", async () => {
    const client = (await makeBaseClient()).use(phoenixProgram());
    const program: PhoenixProgramSurface = client.program;
    expect(program.addresses.programAddress).toBe(PHOENIX_PROGRAM_ADDRESS);
    expect(typeof program.ixs.buildRegisterTraderIx).toBe("function");
    expect(typeof program.pdas).toBe("object");
  });

  it("attaches multiple phoenix plugins in a single chain", async () => {
    const builderAuthority = address(
      "Vote111111111111111111111111111111111111111"
    );
    const client = (await makeBaseClient())
      .use(phoenixProgram())
      .use(phoenixApi())
      .use(phoenixFlight({ builderAuthority }))
      .use(phoenixStores());

    const program: PhoenixProgramSurface = client.program;
    const api: PhoenixApiSurface = client.api;
    const flight: PhoenixFlightSurface = client.flight;

    expect(program.addresses.programAddress).toBe(PHOENIX_PROGRAM_ADDRESS);
    expect(typeof api.markets).toBe("function");
    expect(flight.config.builderAuthority).toBe(builderAuthority);
    expect(typeof client.stores.marketData).toBe("function");
    expect(typeof client.stores.orderbooks).toBe("function");
    expect(typeof client.stores.traderState).toBe("function");
  });

  it("supports any order of phoenix plugin application", async () => {
    const a = (await makeBaseClient()).use(phoenixProgram()).use(phoenixApi());
    const b = (await makeBaseClient()).use(phoenixApi()).use(phoenixProgram());

    expect(a.program.addresses.programAddress).toBe(
      b.program.addresses.programAddress
    );
    expect(typeof a.api.markets).toBe(typeof b.api.markets);
  });

  it("preserves prior properties when chaining new plugins", async () => {
    const builderAuthority = address(
      "Vote111111111111111111111111111111111111111"
    );
    const client = (await makeBaseClient())
      .use(phoenixProgram())
      .use(phoenixFlight({ builderAuthority }));

    expect(client.program.addresses.programAddress).toBe(
      PHOENIX_PROGRAM_ADDRESS
    );
    expect(client.flight.programAddress).toBeDefined();
  });

  it("freezes the resulting client (via extendClient)", async () => {
    const client = (await makeBaseClient()).use(phoenixProgram());
    expect(Object.isFrozen(client)).toBe(true);
    expect(client.program.addresses.programAddress).toBe(
      PHOENIX_PROGRAM_ADDRESS
    );
  });

  it("wraps each builder with codama-style self-plan-and-send methods", async () => {
    const signer = await generateKeyPairSigner();
    const trader = await generateKeyPairSigner();
    const traderAccount = await generateKeyPairSigner();
    const client = (await makeBaseClient()).use(phoenixProgram());

    const ix = client.program.ixs.buildRegisterTraderIx({
      payer: signer.address,
      trader: trader.address,
      traderAccount: traderAccount.address,
      maxPositions: 16n,
      traderPdaIndex: 0,
      traderSubaccountIndex: 0,
    });

    // raw ix shape survives the wrap
    expect(ix.programAddress).toBe(PHOENIX_PROGRAM_ADDRESS);
    expect(Array.isArray(ix.accounts)).toBe(true);
    expect(ix.data).toBeInstanceOf(Uint8Array);

    // codama-style fluent methods are attached
    expect(typeof ix.sendTransaction).toBe("function");
    expect(typeof ix.sendTransactions).toBe("function");
    expect(typeof ix.planTransaction).toBe("function");
    expect(typeof ix.planTransactions).toBe("function");
  });

  it("exposes every Phoenix ix builder on the wrapped surface", async () => {
    // Cardinality guard — if the runtime filter (`build*Ix` over Object.entries)
    // ever drifts from the type-level filter, this assertion catches the silent
    // shrink before consumers do. Update this count whenever a new builder is
    // added to `ts/src/core/ixBuilders/`.
    const EXPECTED_BUILDER_COUNT = 28;
    const client = (await makeBaseClient()).use(phoenixProgram());
    const names = Object.keys(client.program.ixs);
    expect(names).toHaveLength(EXPECTED_BUILDER_COUNT);

    // Spot-check representative builders across categories so a drift points
    // at *what* is missing, not just the count.
    expect(typeof client.program.ixs.buildPlaceLimitOrderIx).toBe("function");
    expect(typeof client.program.ixs.buildEmberDepositIx).toBe("function");
    expect(typeof client.program.ixs.buildCancelAllIx).toBe("function");
  });
});
