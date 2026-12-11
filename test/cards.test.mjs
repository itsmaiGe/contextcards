import { describe, it, expect } from "vitest";
import { filterIndex, inboxName, normalizeSlug, parseCard, parseConfig, renderCard, serializeCard } from "../src/shared/cards.mjs";

describe("cards", () => {
  it("normalizes slugs and rejects bad ones", () => {
    expect(normalizeSlug("Infra/Home Router")).toBe("infra/home-router");
    expect(normalizeSlug("cards/projects/blog.md")).toBe("projects/blog");
    expect(normalizeSlug("other/x")).toBe(null);
    expect(normalizeSlug("infra/")).toBe(null);
  });

  it("round-trips front matter with awkward characters", () => {
    const card = { slug: "infra/vps", title: 'VPS: "东京"', summary: "a | b: c", tags: ["vps", "日本"], updated: "2026-12-12T01:02:03.000Z", body: "## 现状\n- x" };
    const back = parseCard(serializeCard(card), "infra/vps");
    expect(back).toEqual(card);
  });

  it("reads hand-written cards without front matter", () => {
    const c = parseCard("# 我的路由器\n\n- 型号 TR3000\n", "infra/router");
    expect(c.title).toBe("我的路由器");
    expect(c.tags).toEqual([]);
    expect(renderCard(c)).toContain("档案编号：`infra/router`");
  });

  it("reads loose YAML values", () => {
    const c = parseCard("---\ntitle: 手写标题\ntags: [a, b]\n---\nbody", "prefs/x");
    expect(c.title).toBe("手写标题");
    expect(c.tags).toEqual(["a", "b"]);
    expect(c.body).toBe("body");
  });

  it("filters the index", () => {
    const idx = [
      { slug: "infra/router", title: "路由器", summary: "OpenWrt", tags: [] },
      { slug: "projects/blog", title: "博客", summary: "Hugo", tags: ["web"] },
    ];
    expect(filterIndex(idx, { category: "projects" }).map((c) => c.slug)).toEqual(["projects/blog"]);
    expect(filterIndex(idx, { query: "openwrt" }).map((c) => c.slug)).toEqual(["infra/router"]);
  });

  it("makes safe inbox names and fills config defaults", () => {
    expect(inboxName("Mai's Mac mini", new Date("2026-12-12T01:02:03.456Z"))).toMatch(/^inbox\/20261212T010203Z-mai-s-mac-mini-[a-z0-9]{1,6}\.json$/);
    const c = parseConfig('{"model":{"name":"x","base_url":"https://example.org"},"card_max_chars":10}');
    expect(c.model.base_url).toBe("https://example.org");
    expect(c.card_max_chars).toBe(800);
    for (const input of ["not json", "{}", '{"model":{"name":"x"}}', JSON.stringify({ ...c, auto_apply_sessions: "false" })]) {
      expect(() => parseConfig(input)).toThrow();
    }
  });
});
