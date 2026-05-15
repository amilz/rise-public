import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "./src/index.ts",
    kit: "./src/kit/index.ts",
  },
  platform: "neutral",
  dts: true,
});
