import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { TextDecoder } from "node:util";

const textExtensions = new Set([
  ".ts", ".tsx", ".md", ".json", ".toml", ".prisma", ".mjs", ".js", ".css",
  ".scss", ".sql", ".txt", ".yml", ".yaml",
]);
const powershellWrite = /\b(?:Set-Content|Out-File)\b/i;
const textTarget = /\.(?:ts|tsx|md|json|toml|prisma|mjs|js|css|scss|sql|txt|yml|yaml)\b/i;
const suspiciousText = /[\ufffd\u0080-\u009f\u0400\u0402-\u040f\u0450\u0452-\u04ff]/u;
const utf8 = new TextDecoder("utf-8", { fatal: true });

function readHookInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

function fileEncodingProblem(file) {
  let bytes;
  try {
    bytes = readFileSync(file);
  } catch {
    return;
  }

  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return "UTF-8 BOM";
  }

  let content;
  try {
    content = utf8.decode(bytes);
  } catch {
    return "invalid UTF-8";
  }

  const match = suspiciousText.exec(content);
  if (match) {
    const line = content.slice(0, match.index).split("\n").length;
    return `possible mojibake on line ${line}`;
  }
}

const hook = readHookInput();
const command = hook?.tool_input?.command;
if (typeof command !== "string") process.exit(0);

if (hook.hook_event_name === "PreToolUse" && hook.tool_name === "Bash") {
  if (powershellWrite.test(command) && textTarget.test(command) &&
      !/WriteAllText|UTF8Encoding/i.test(command)) {
    process.stderr.write(
      "Use apply_patch or WriteAllText with UTF8Encoding(false) for project text files. " +
      "PowerShell Set-Content and Out-File can introduce encoding errors.\n",
    );
    process.exit(2);
  }
  process.exit(0);
}

if (hook.hook_event_name === "PostToolUse" && hook.tool_name === "apply_patch") {
  const patchedFiles = new Set();
  for (const [, file] of command.matchAll(/^\*\*\* (?:Add File|Update File|Move to): (.+?)\r?$/gm)) {
    if (textExtensions.has(extname(file).toLowerCase())) patchedFiles.add(file);
  }

  const problems = [];
  for (const file of patchedFiles) {
    const problem = fileEncodingProblem(resolve(hook.cwd ?? process.cwd(), file));
    if (problem) problems.push(`${file} (${problem})`);
  }
  if (problems.length) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: `Rewrite affected files as UTF-8 without BOM. ${problems.join(", ")}`,
      },
    }) + "\n");
  }
}
