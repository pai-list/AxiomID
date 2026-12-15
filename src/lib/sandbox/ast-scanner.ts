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

/**
 * O(n) single-pass comment, quote, and template-literal stripper (zero regex backtracking).
 * Preserves `${...}` template interpolation bodies so hidden code inside them is still scanned.
 */
function stripCommentsAndStringsLinear(code: string): string {
  const out: string[] = [];
  let i = 0;
  const len = code.length;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // Block comment /* ... */
    if (ch === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      out.push(" ");
      i = end === -1 ? len : end + 2;
      continue;
    }

    // Single-line comment // ... or Python # ...
    if ((ch === "/" && next === "/") || ch === "#") {
      const nl = code.indexOf("\n", i + 1);
      out.push(" ");
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    // Quoted string '...' or "..."
    if (ch === '"' || ch === "'") {
      out.push(" ");
      i += 1;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === ch) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    // Template literal `...` — strip static text, keep `${...}` expressions
    if (ch === "`") {
      out.push(" ");
      i += 1;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === "`") {
          i += 1;
          break;
        }
        if (code[i] === "$" && code[i + 1] === "{") {
          i += 2;
          let depth = 1;
          out.push(" ");
          while (i < len && depth > 0) {
            if (code[i] === "{") depth += 1;
            else if (code[i] === "}") {
              depth -= 1;
              if (depth === 0) {
                i += 1;
                break;
              }
            }
            out.push(code[i]);
            i += 1;
          }
          out.push(" ");
          continue;
        }
        i += 1;
      }
      continue;
    }

    out.push(ch);
    i += 1;
  }

  return out.join("");
}

export function scanScript(code: string): { allowed: boolean; reason?: string } {
  // Raw pre-scan catches sensitive paths and escape gadgets hidden in string literals.
  for (const { pattern, label } of FORBIDDEN_RAW_PATTERNS) {
    if (pattern.test(code)) {
      return { allowed: false, reason: `Blocked forbidden pattern: ${label}` };
    }
  }

  const clean = stripCommentsAndStringsLinear(code);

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
 * Scans interpreter flags (before positional program / `--` boundary) and every
 * individual command argument before sandbox execution.
 */
export function scanCommandArgs(
  command: string,
  args: string[],
): { allowed: boolean; reason?: string } {
  const combined = [command, ...args].join(" ");
  if (!validatePayloadSize(combined)) {
    return { allowed: false, reason: "Command payload exceeds maximum 8KB limit" };
  }

  const isInterpreter = command === "node" || command === "python3";
  let pastFlagBoundary = false;

  for (const arg of args) {
    if (isInterpreter && !pastFlagBoundary) {
      if (arg === "--" || !arg.startsWith("-")) {
        pastFlagBoundary = true;
      } else {
        const flagName = arg.split("=")[0];
        if (FORBIDDEN_INTERPRETER_FLAGS.has(flagName)) {
          return { allowed: false, reason: `Blocked forbidden interpreter flag: "${flagName}"` };
        }
      }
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
