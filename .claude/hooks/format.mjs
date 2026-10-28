import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const path = String(input.tool_input?.file_path ?? "");
  if (/\.(ts|tsx|js|jsx|mjs|json|md)$/.test(path) && !/node_modules/.test(path)) {
    execFileSync("npx", ["--no-install", "prettier", "--write", path], { stdio: "ignore" });
  }
} catch {
  // formatting is best-effort and must never block work
}
process.exit(0);