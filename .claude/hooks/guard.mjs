import { readFileSync } from "node:fs";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const tool = input.tool_name;
const ti = input.tool_input ?? {};
const block = (msg) => {
  process.stderr.write(`BLOCKED by .claude/hooks/guard.mjs: ${msg}\n`);
  process.exit(2);
};

if (tool === "Bash") {
  const cmd = String(ti.command ?? "");
  const rules = [
    [/\bgit\s+(commit|push|reset|clean|rebase)\b/, "Git history-changing commands are forbidden. Print commit messages instead."],
    [/\brm\s+-[a-zA-Z]*r[a-zA-Z]*f|\brm\s+-[a-zA-Z]*f[a-zA-Z]*r/, "Recursive force delete is forbidden."],
    [/\bsupabase\s+(db\s+push|link|secrets|functions\s+deploy|projects)\b/, "Remote Supabase operations must be run by the user. Document them in docs/SETUP.md."],
    [/\bsupabase\s+db\s+reset\s+--(linked|db-url)\b/, "Never reset a remote database."],
    [/\b(vercel|eas)\s+(deploy|build|submit|--prod)\b|^\s*vercel\b/, "Deployments are run by the user. Document them in docs/SETUP.md."],
    [/\b(curl|wget)\b[^|;&]*\|\s*(sh|bash)\b/, "Piping downloads into a shell is forbidden."],
    [/\b(cat|less|more|head|tail|type|grep|rg)\b[^|;&]*\.env(\.local|\.production|\.development)?(\s|$)/, "Reading real .env files is forbidden. Use .env.example."],
  ];
  for (const [re, msg] of rules) if (re.test(cmd)) block(msg);
}

if (["Edit", "Write", "MultiEdit"].includes(tool)) {
  const path = String(ti.file_path ?? "");
  if (/(^|[\\/])\.env(\.local|\.production|\.development)?$/.test(path)) {
    block("Do not edit real .env files. Edit .env.example and tell the user what to set.");
  }
  const content = String(ti.content ?? ti.new_string ?? "");
  const isDoc = /\.md$/.test(path);
  if (!isDoc && /EXPO_PUBLIC_[A-Z0-9_]*(SERVICE|SECRET|OPENROUTER|PRIVATE)/i.test(content)) {
    block("Secrets must never use the EXPO_PUBLIC_ prefix (it ships to the browser).");
  }
  const serverSide = /(^|[\\/])(supabase|tests|scripts)[\\/]/.test(path);
  if (!isDoc && !serverSide && !/\.example$/.test(path) && /SUPABASE_SERVICE_ROLE_KEY|service_role/.test(content)) {
    block("The service-role key must not be referenced in app code. Use it only in supabase/, tests/ or scripts/.");
  }
}

process.exit(0);