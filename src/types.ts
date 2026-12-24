export type Kind = "rules" | "skill" | "agent" | "mcp-server" | "mcp-tool";
export type Scope = "project" | "user";
export type Loading = "always" | "on-demand" | "unmeasured";

/** One thing an agent may put into its context window. */
export interface Item {
  agent: string;
  kind: Kind;
  name: string;
  path: string;
  scope: Scope;
  loading: Loading;
  tokens: number | null;
  /** Short extra info, e.g. an MCP server's transport. Never contains config values. */
  detail?: string;
  /** MCP servers measured with --mcp: tokens if every tool schema were loaded. */
  fullTokens?: number;
}

export interface ScanContext {
  /** Absolute path of the project being scanned. */
  project: string;
  /** Absolute path of the home directory. */
  home: string;
  /** Absolute CODEX_HOME override, when --home is not specified. */
  codexHome?: string;
  /** False with --no-user: skip everything under `home`. */
  includeUser: boolean;
  /** Context window in tokens (--window). Default: CONTEXT_WINDOW. */
  window?: number;
}

export interface Adapter {
  id: string;
  label: string;
  /** True once paths and formats were checked against the agent's official docs. */
  verified: boolean;
  /** Config folder relative to home, or a function returning its absolute path. */
  homeDir: string | ((ctx: ScanContext) => string);
  scan(ctx: ScanContext): Item[];
}
