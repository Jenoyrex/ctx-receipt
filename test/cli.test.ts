import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";

// Runs the built CLI, so `npm run build` must come first.
const cli = (...args: string[]) =>
  spawnSync(process.execPath, ["dist/cli.js", ...args], { encoding: "utf8" });

test("--version prints the package.json version", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const r = cli("--version");
  expect(r.status).toBe(0);
  expect(r.stdout.trim()).toBe(pkg.version);
});

test("scans a project and prints a receipt", () => {
  const r = cli("test/fixtures/claude-code/project", "--home", "test/fixtures/claude-code/home");
  expect(r.status).toBe(0);
  expect(r.stdout).toContain("CLAUDE CODE");
  expect(r.stdout).toContain("~/.claude/CLAUDE.md");
  expect(r.stdout).toContain("TOTAL ALWAYS LOADED");
});

describe("CODEX_HOME", () => {
  const tmp = mkdtempSync(join(tmpdir(), "ctx-receipt-codex-home-"));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const emptyHome = join(tmp, "empty-home");
  const home = join(tmp, "home");
  const custom = join(tmp, "custom");
  const project = join(tmp, "project");
  mkdirSync(emptyHome);
  mkdirSync(project);
  for (const [dir, name] of [
    [join(home, ".codex"), "default"],
    [custom, "custom"],
  ]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "AGENTS.md"), "# Fixture rules\n");
    writeFileSync(
      join(dir, "config.toml"),
      `[mcp_servers.${name}]\nurl = "https://example.com/mcp"\n`,
    );
  }

  const items = (userHome: string, codexHome: string | undefined, ...args: string[]) => {
    const r = spawnSync(process.execPath, ["dist/cli.js", project, "--json", ...args], {
      encoding: "utf8",
      env: { ...process.env, HOME: userHome, USERPROFILE: userHome, CODEX_HOME: codexHome },
    });
    expect(r.status).toBe(0);
    return JSON.parse(r.stdout).items.filter(
      (i: { agent: string; scope: string }) => i.agent === "codex" && i.scope === "user",
    );
  };

  test("discovers Codex in CODEX_HOME when ~/.codex does not exist", () => {
    expect(items(emptyHome, custom)).toEqual([
      expect.objectContaining({ kind: "rules", file: "../custom/AGENTS.md" }),
      expect.objectContaining({ kind: "mcp-server", name: "custom" }),
    ]);
  });

  test("CODEX_HOME takes precedence over an existing ~/.codex", () => {
    expect(items(home, custom)).toEqual([
      expect.objectContaining({ kind: "rules", file: "../custom/AGENTS.md" }),
      expect.objectContaining({ kind: "mcp-server", name: "custom" }),
    ]);
  });

  test("an explicit --home ignores CODEX_HOME", () => {
    expect(items(emptyHome, custom, "--home", home)).toEqual([
      expect.objectContaining({ kind: "rules", file: "~/.codex/AGENTS.md" }),
      expect.objectContaining({ kind: "mcp-server", name: "default" }),
    ]);
  });

  test.each([undefined, ""])("uses ~/.codex when CODEX_HOME is %s", (codexHome) => {
    expect(items(home, codexHome)).toEqual([
      expect.objectContaining({ kind: "rules", file: "~/.codex/AGENTS.md" }),
      expect.objectContaining({ kind: "mcp-server", name: "default" }),
    ]);
  });

  test("a missing CODEX_HOME does not fall back to ~/.codex", () => {
    expect(items(home, join(tmp, "missing"))).toEqual([]);
  });

  test("--no-user skips CODEX_HOME", () => {
    expect(items(emptyHome, custom, "--no-user")).toEqual([]);
  });
});

test.each([["--bogus"], ["does/not/exist"], ["--agent", "nope"]])(
  "usage error exits 2: %s",
  (...args) => {
    expect(cli(...args).status).toBe(2);
  },
);
