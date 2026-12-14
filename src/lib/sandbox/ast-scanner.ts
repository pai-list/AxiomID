/**
 * Lexical + multi-runtime safety scanner for isolated microVM scripts and commands.
 * Embodying tinyminimicrosmallterboquansimualgotoplogy doctrine to eliminate bloat.
 */

// Sensitive filesystem/environment patterns checked BEFORE string stripping so
// payloads like `open('/proc/self/environ')` cannot hide inside quoted literals.
const FORBIDDEN_RAW_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\/proc\/(?:self|\d+)\/(?:environ|cmdline|maps|mem|fd)/i, label: "/proc/ access" },
  { pattern: /\/etc\/(?:passwd|shadow|hosts|ssl)/i, label: "/etc/ sensitive path" },
  { pattern: /(?:^|[\s"'/])\.env(?:\.local|\.production)?(?:[\s"']|$)/i, label: ".env file access" },
  { pattern: /child_process/i, label: "child_process reference" },
  { pattern: /__import__|__subclasses__|__globals__|__builtins__/i, label: "Python introspection escape" },
  { pattern: /\bconstructor\s*[\[\(.]/i, label: "JS constructor escape" },
];

// Forbidden identifiers across JS/TS and Python runtimes.
const FORBIDDEN_TOKENS = new Set([
  // JS / Node / Web dangerous primitives
  "require",
  "import",
  "fs",
  "child_process",
  "net",
  "http",
  "https",
  "dns",
  "tls",
  "dgram",
  "eval",
  "Function",
  "process",
  "global",
  "globalThis",
  "window",
  "document",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "constructor",
  "__proto__",
  "Reflect",
  "Proxy",
  "Deno",
  "Bun",
  // Python dangerous builtins & modules
  "__import__",
  "__builtins__",
  "__subclasses__",
  "__globals__",
  "exec",
  "compile",
  "open",
  "getattr",
  "setattr",
  "delattr",
  "subprocess",
  "os",
  "sys",
  "socket",
  "urllib",
  "requests",
  "shutil",
  "ctypes",
  "importlib",
  "pty",
  "popen",
  "system",
]);

export function scanScript(code: string): { allowed: boolean; reason?: string } {
  // Raw pre-scan catches sensitive paths and escape gadgets hidden in string literals.
  for (const { pattern, label } of FORBIDDEN_RAW_PATTERNS) {
    if (pattern.test(code)) {
      return { allowed: false, reason: `Blocked forbidden pattern: ${label}` };
    }
  }

  // Strip comments: single-line (JS & Python) and multi-line
  let clean = code
    .replace(/\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ");

  // Strip string literals to prevent false positives inside comments/strings.
  // Matches double-quoted and single-quoted literals.
  clean = clean.replace(/"(\\.|[^"\\])*"|'(\\.|[^'\\])*'/g, " ");

  // Strip ONLY the static (non-interpolated) portions of template literals so
  // that code inside `${ ... }` interpolations is still scanned.
  clean = clean.replace(/`(\\.|\$\{[^}]*\}|[^`\\$]|\$(?!\{))*`/g, (match) => {
    const interpolations = match.match(/\$\{[^}]*\}/g) || [];
    return " " + interpolations.map((expr) => expr.slice(2, -1)).join(" ") + " ";
  });

  // Strip regular expression literals
  clean = clean.replace(/\/(\\.|[^\/\\\n])+\/[gimy]*/g, " ");

  // Extract all JS/Python identifiers
  const words = clean.match(/[a-zA-Z_$][a-zA-Z0-9_$]*/g) || [];

  for (const word of words) {
    if (FORBIDDEN_TOKENS.has(word)) {
      return { allowed: false, reason: `Blocked forbidden identifier: "${word}"` };
    }
  }

  return { allowed: true };
}

const FORBIDDEN_INTERPRETER_FLAGS = new Set([
  "-r",
  "--require",
  "--import",
  "--loader",
  "--experimental-loader",
  "--env-file",
  "--env-file-if-exists",
  "--inspect",
  "--inspect-brk",
  "-m",
  "-i",
]);

/**
 * Scans interpreter flags and every individual command argument before sandbox execution.
 */
export function scanCommandArgs(
  command: string,
  args: string[],
): { allowed: boolean; reason?: string } {
  const combined = [command, ...args].join(" ");
  if (!validatePayloadSize(combined)) {
    return { allowed: false, reason: "Command payload exceeds maximum 8KB limit" };
  }

  for (const arg of args) {
    const flagName = arg.split("=")[0];
    if (
      (command === "node" || command === "python3") &&
      FORBIDDEN_INTERPRETER_FLAGS.has(flagName)
    ) {
      return { allowed: false, reason: `Blocked forbidden interpreter flag: "${flagName}"` };
    }

    const argScan = scanScript(arg);
    if (!argScan.allowed) {
      return argScan;
    }
  }

  return scanScript(combined);
}

/**
 * Validates payload size to protect microVM memory boundaries.
 * Max size: 8KB (8192 bytes).
 */
export function validatePayloadSize(payload: string, limitBytes = 8192): boolean {
  const bytes = Buffer.byteLength(payload, "utf8");
  return bytes <= limitBytes;
}
