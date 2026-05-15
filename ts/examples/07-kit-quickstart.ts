/**
 * Kit-plugin entrypoint example for `@ellipsis-labs/rise/kit`.
 *
 * Demonstrates the `createClient().use(...)` chain composition that lets
 * Phoenix surfaces compose with any `@solana/kit-plugin-*`.
 *
 * Run with:
 *   bun examples/07-kit-quickstart.ts
 *
 * This example does not send transactions — it constructs the client,
 * inspects typed surfaces, derives a Flight PDA, and exits.
 */

import { address, createClient, generateKeyPairSigner } from "@solana/kit";
import { solanaRpc } from "@solana/kit-plugin-rpc";
import { payer } from "@solana/kit-plugin-signer";

import {
  findFlightGlobalStateAddress,
  PHOENIX_PROGRAM_ADDRESS,
  phoenixApi,
  phoenixFlight,
  phoenixProgram,
  phoenixStores,
} from "@/kit";

async function main() {
  // 1. Compose Phoenix plugins onto a kit client.
  //    `phoenixProgram()` requires `ClientWithTransactionPlanning &
  //    ClientWithTransactionSending` so that each builder under
  //    `client.program.ixs` can carry codama-style `.sendTransaction()` /
  //    `.planTransaction()` methods — install `solanaRpc(...)` (or
  //    `solanaLocalRpc(...)`) before it. Other Phoenix surfaces (`api`,
  //    `flight`, `stores`) compose freely in any order after.
  const builderAuthority = address(
    "Vote111111111111111111111111111111111111111"
  );

  const client = createClient()
    .use(payer(await generateKeyPairSigner()))
    .use(solanaRpc({ rpcUrl: "https://api.mainnet-beta.solana.com" }))
    .use(phoenixProgram())
    .use(phoenixApi())
    .use(phoenixFlight({ builderAuthority }))
    .use(phoenixStores());

  // 2. Program surface — addresses + typed ix/pda namespaces. Each builder
  //    returns the raw ix augmented with `.sendTransaction()` so you can
  //    dispatch inline:
  //      await client.program.ixs.buildRegisterTraderIx(params).sendTransaction();
  console.log("Program address:", client.program.addresses.programAddress);
  console.log(
    "Matches well-known PHOENIX_PROGRAM_ADDRESS:",
    client.program.addresses.programAddress === PHOENIX_PROGRAM_ADDRESS
  );
  console.log(
    "Available ix builders:",
    Object.keys(client.program.ixs).slice(0, 5),
    "…"
  );

  // 3. API surface — typed REST clients. Constructed lazily so this works
  //    offline; uncomment the .getMarkets() call to actually hit the API.
  console.log("API.markets() factory:", typeof client.api.markets);
  // const markets = await client.api.markets().getMarkets();
  // console.log(`Loaded ${markets.length} markets`);

  // 4. Flight surface — derive a global-state PDA without any RPC.
  const [globalStatePda] = await findFlightGlobalStateAddress(
    PHOENIX_PROGRAM_ADDRESS
  );
  console.log("Flight global-state PDA:", globalStatePda);

  // 5. Stores surface — factories for the v1 manager engines. These wrap the
  //    same `createPhoenix{MarketData,OrderbookManager,TraderStateManager}`
  //    used by the classic client, so they share lifecycle semantics.
  console.log("stores.marketData factory:", typeof client.stores.marketData);

  // 6. Client is frozen (extendClient invariant) — keep references stable.
  console.log("Client is frozen:", Object.isFrozen(client));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
