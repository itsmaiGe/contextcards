import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { outFile, renderBundle } from "../scripts/build-cli-bundle.mjs";

describe("cli bundle", () => {
  it("src/cli-bundle.generated.ts matches cli/src", () => {
    const upToDate = fs.readFileSync(outFile, "utf8") === renderBundle();
    expect(upToDate, "运行 node scripts/build-cli-bundle.mjs 重新生成").toBe(true);
  });
  it("server and ctx versions match", () => {
    const cli = JSON.parse(fs.readFileSync(new URL("../cli/package.json", import.meta.url), "utf8")).version;
    const api = fs.readFileSync(new URL("../src/api.ts", import.meta.url), "utf8").match(/VERSION = "([^"]+)"/)[1];
    expect(api).toBe(cli);
  });
});
