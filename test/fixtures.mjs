// Fake secrets assembled at runtime so that no secret-looking literal exists in the repository.
const rep = (c, n) => c.repeat(n);
const j = (...parts) => parts.join("");

export const F = {
  openai: j("sk", "-proj-", rep("Ab1", 10)),
  anthropic: j("sk", "-ant-", "api03-", rep("Zx9", 8)),
  ghToken: j("gh", "p_", rep("aB3", 12)),
  ghPat: j("github", "_pat_", rep("11AB", 6), "_", rep("cd", 12)),
  google: j("AI", "za", rep("Sy0", 11), "Ab"),
  aws: j("AK", "IA", rep("QWER", 4)),
  slack: j("xo", "xb-", "1234567890-", rep("abc", 6)),
  jwt: j("ey", "J", rep("hbGciOiJ", 2), ".", "ey", "J", rep("zdWIiOiI", 2), ".", rep("SflKxwRJ", 3)),
  bearer: rep("f00d", 6),
  urlPass: j("Pa", "ss", "word", "4242"),
  query: j("q", rep("9z", 8)),
  sshpass: j("hun", "ter", "2", "-ssh"),
  mysql: j("My", "Pass", "99x"),
  envPass: j("correct-", "horse-", "battery"),
  jsonSecret: j("zz", "Top", "Secret", "123"),
  yamlToken: j("tok", "_", rep("a1b2", 5)),
  cliPass: j("hunter", "2", "hunter", "2"),
  device: j("cc", "_", rep("AbCdEf12", 5)),
  telegram: j("123456789", ":", "AA", rep("Hq7", 11)),
  pemBody: rep("MIIEowIBAAKCAQEAfake", 4),
};

export const pem = (body = F.pemBody) =>
  ["-----BEGIN ", "RSA ", "PRIVATE KEY-----\n", body, "\n-----END ", "RSA ", "PRIVATE KEY-----"].join("");
