import { describe, it, expect } from "vitest";
import { redact, REDACTED } from "../src/shared/redact.mjs";
import { F, pem } from "./fixtures.mjs";

const cases = [
  ["openai key", `export OPENAI_API_KEY=${F.openai}`, F.openai],
  ["anthropic key", `key is ${F.anthropic}`, F.anthropic],
  ["github token in url", `git clone https://${F.ghToken}@github.com/x/y`, F.ghToken],
  ["github pat", `token ${F.ghPat}`, F.ghPat],
  ["google key", `key ${F.google}`, F.google],
  ["aws key", `aws_access_key_id = ${F.aws}`, F.aws],
  ["slack", F.slack, F.slack],
  ["jwt", `jwt ${F.jwt}`, F.jwt],
  ["bearer header", `curl -H "Authorization: Bearer ${F.bearer}" https://x`, F.bearer],
  ["url credentials", `postgres://admin:${F.urlPass}@db.example.com:5432/app`, F.urlPass],
  ["url query token", `https://api.example.com/v1?token=${F.query}`, F.query],
  ["sshpass", `sshpass -p '${F.sshpass}' ssh root@1.2.3.4`, F.sshpass],
  ["mysql -p", `mysql -uroot -p${F.mysql} -h 127.0.0.1`, F.mysql],
  ["env password", `DB_PASSWORD=${F.envPass}`, F.envPass],
  ["json secret", `{"client_secret": "${F.jsonSecret}", "name": "app"}`, F.jsonSecret],
  ["yaml token", `  auth_token: ${F.yamlToken}`, F.yamlToken],
  ["cli flag", `tool login --password ${F.cliPass}`, F.cliPass],
  ["device token", `Bearer ${F.device}`, F.device],
  ["telegram bot token", `bot ${F.telegram}`, F.telegram],
  ["chinese password", `路由器管理密码：${F.cliPass}，记得改`, F.cliPass],
  ["chinese passphrase", `WiFi 密码是 ${F.envPass}`, F.envPass],
];

describe("redact", () => {
  for (const [name, input, secret] of cases) {
    it(`removes ${name}`, () => {
      const out = redact(input);
      expect(out).not.toContain(secret);
      expect(out).toContain(REDACTED);
    });
  }

  it("removes private key blocks", () => {
    const out = redact(`key:\n${pem()}\nend`);
    expect(out).not.toContain(F.pemBody);
    expect(out).toMatch(/^key:\n\[REDACTED PRIVATE KEY\]\nend$/);
  });

  it("keeps ordinary infrastructure facts", () => {
    const text = [
      "OpenWrt 24.10 网关 192.168.31.1，SSH 端口 2222，AdGuard 监听 :5353",
      "ssh root@203.0.113.7 -p 22",
      "max_tokens: 4096",
      "input_tokens: 1200",
      "password: $DB_PASSWORD",
      'api_key = "${OPENAI_API_KEY}"',
      'PW="$(bw get password 0b1c2d3e-item)"',
      "https://github.com/example-user/example-repo",
      "commit 9f8e7d6c5b4a39281706f5e4d3c2b1a098765432",
      "密码存在密码管理器条目 TR3000 里",
      "SSH 仅密钥登录，密码：见 Bitwarden 条目",
    ].join("\n");
    expect(redact(text)).toBe(text);
  });
});
