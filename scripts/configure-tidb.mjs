import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(projectRoot, ".env");
const examplePath = path.join(projectRoot, ".env.local.example");
const dbHost = "gateway01.ap-northeast-1.prod.aws.tidbcloud.com";
const dbUser = "m6SJ53sP2K2EBnY.root";
const dbName = "test";
const dbPort = 4000;

if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
  throw new Error("Run this from an interactive terminal so the password can be entered without echoing it.");
}

function readHiddenPassword() {
  return new Promise((resolve, reject) => {
    let password = "";
    const input = process.stdin;
    const output = process.stdout;
    const restore = () => {
      input.removeListener("data", onData);
      input.setRawMode(false);
      input.pause();
    };
    const onData = (chunk) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          restore();
          output.write("\n");
          reject(new Error("Cancelled; .env was not changed."));
          return;
        }
        if (character === "\r" || character === "\n") {
          restore();
          output.write("\n");
          resolve(password);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          if (password.length > 0) {
            password = Array.from(password).slice(0, -1).join("");
            output.write("\b \b");
          }
          continue;
        }
        if (character >= " ") {
          password += character;
          output.write("*");
        }
      }
    };
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

function setEnvValue(lines, key, value) {
  const pattern = new RegExp(`^${key}=`);
  const index = lines.findIndex((line) => pattern.test(line));
  if (index === -1) lines.push(`${key}=${value}`);
  else lines[index] = `${key}=${value}`;
}

process.stdout.write("TiDB password (hidden; saved only in the ignored .env file): ");
let password = await readHiddenPassword();
if (!password) throw new Error("No password entered; .env was not changed.");

try {
  const databaseUrl = `mysql://${encodeURIComponent(dbUser)}:${encodeURIComponent(password)}@${dbHost}:${dbPort}/${dbName}`;
  let content;
  try {
    content = await readFile(envPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    content = await readFile(examplePath, "utf8");
  }
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/);
  setEnvValue(lines, "DATABASE_URL", databaseUrl);
  setEnvValue(lines, "DATABASE_SSL", "true");
  await writeFile(envPath, lines.join("\n").replace(/\n*$/, "\n"), { encoding: "utf8", mode: 0o600 });
  process.stdout.write("Database settings saved to .env. The password was not printed.\n");
} finally {
  password = "";
}
