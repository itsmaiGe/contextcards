import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { installRelease, latestRelease } from "../src/cli/update.mjs";

const good = "// ContextCards ctx 9.9.9\n";
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
let server, base, release, served;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    if (req.url === "/latest") return res.end(JSON.stringify(release));
    res.end(served);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + server.address().port;
  process.env.CONTEXTCARDS_RELEASES = base + "/latest";
});
afterAll(() => {
  delete process.env.CONTEXTCARDS_DIR;
  server.close();
  delete process.env.CONTEXTCARDS_RELEASES;
});
beforeEach(() => {
  process.env.CONTEXTCARDS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "cc-upd-"));
  served = good;
  release = { tag_name: "v9.9.9", assets: [{ name: "ctx.mjs", browser_download_url: base + "/ctx.mjs", digest: "sha256:" + sha(good) }] };
});

describe("self-update", () => {
  it("installs a download that matches the published digest", async () => {
    const rel = await latestRelease();
    expect(rel).toMatchObject({ version: "9.9.9", digest: sha(good) });
    const dest = await installRelease(rel);
    expect(fs.readFileSync(dest, "utf8")).toBe(good);
  });
  it("refuses a download that differs from the digest", async () => {
    served = "// ContextCards tampered\n";
    await expect(installRelease(await latestRelease())).rejects.toThrow(/校验值不一致/);
  });
  it("refuses a release without a digest", async () => {
    delete release.assets[0].digest;
    await expect(installRelease(await latestRelease())).rejects.toThrow(/缺少校验值/);
  });
});
