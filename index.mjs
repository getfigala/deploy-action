// Deploy to Figala: runs the bundled CLI (cli/figala.mjs) and hands its result to the workflow. No dependencies.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const env = process.env;
const input = (name) => (env[`INPUT_${name.toUpperCase()}`] ?? "").trim();

// Workflow commands are single lines: these characters have to be escaped.
const data = (s) => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const property = (s) => data(s).replace(/:/g, "%3A").replace(/,/g, "%2C");
const command = (name, message, title) => process.stdout.write(`::${name}${title ? ` title=${property(title)}` : ""}::${data(message)}\n`);

const append = (file, text) => { if (file) appendFileSync(file, text); };
function output(name, value) {
  const end = `end-${randomUUID()}`;
  append(env.GITHUB_OUTPUT, `${name}<<${end}\n${value ?? ""}\n${end}\n`);
}

const cell = (s) => String(s).replace(/[\r\n]+/g, " ").replace(/[\\|`<>[\]*_]/g, "\\$&");
const block = (s) => {
  const text = String(s).slice(0, 4000);
  const fence = "`".repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `${fence}text\n${text}\n${fence}\n`;
};
const table = (rows) => ["| | |", "|---|---|", ...rows.filter(([, v]) => v).map(([k, v]) => `| ${k} | ${v} |`), ""].join("\n");

function fail(status, message, next, rows = []) {
  output("status", status);
  command("error", next ? `${message}\n${next}` : message, `Figala: ${status}`);
  append(env.GITHUB_STEP_SUMMARY, `### Not deployed to Figala\n\n${table([...rows, ["Reason", cell(status)]])}\n${block(next ? `${message}\n\n${next}` : message)}`);
  process.exitCode = 1;
}

/** Runs the CLI: its progress goes to the log, its JSON result comes back. */
function deploy(args, token) {
  const { INPUT_TOKEN, ...rest } = env;
  const child = spawn(process.execPath, [fileURLToPath(new URL("cli/figala.mjs", import.meta.url)), "deploy", ...args, "--json"], {
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...rest, FIGALA_TOKEN: token, FIGALA_NO_INPUT: "1", FIGALA_CONFIG_DIR: join(env.RUNNER_TEMP || tmpdir(), "figala-cli") },
  });
  return new Promise((done, failed) => {
    let out = "";
    child.stdout.setEncoding("utf8").on("data", (d) => { out += d; });
    child.on("error", failed);
    child.on("close", (code) => {
      let result = null;
      try { result = JSON.parse(out); } catch { /* the caller reports it */ }
      done({ code, result });
    });
  });
}

async function main() {
  const token = input("token");
  const project = input("project");
  if (token) command("add-mask", token);
  // Without a token the CLI would make an app that is deleted after a short time: in a workflow that is never what is meant.
  if (!token) {
    return fail("token.missing", "The token input is empty.",
      "Create an API token with the Deploy permission in the Figala dashboard, save it as a repository secret, and pass it: token: ${{ secrets.FIGALA_TOKEN }}. Workflows started by a pull request from a fork do not get secrets.");
  }
  if (!project) return fail("project.missing", "The project input is empty.", "Give the project's short name, for example: project: my-app");
  const timeout = input("timeout") || "2400";
  if (!/^[1-9]\d*$/.test(timeout)) return fail("timeout.invalid", `The timeout input is not a whole number of seconds: ${timeout}`);

  const environment = input("environment") || "production";
  const service = input("service");
  // Production is the CLI's own default; naming it would keep a new project from getting its first service.
  // "--name=value" keeps a value that starts with a dash from being read as another option.
  const args = [resolve(env.GITHUB_WORKSPACE || ".", input("directory") || "."), `--project=${project}`, `--timeout=${timeout}`, ...(environment === "production" ? [] : [`--env=${environment}`]), ...(service ? [`--service=${service}`] : [])];
  const { code, result } = await deploy(args, token);
  const r = result?.error ?? result ?? {};
  output("deployment-id", r.deployment_id);
  output("url", r.url);
  const rows = [["Project", cell(project)], ["Service", service && cell(service)], ["Environment", cell(environment)], ["Address", r.url && cell(r.url)], ["Deployment", r.deployment_id && cell(r.deployment_id)]];

  if (code !== 0 || result?.status !== "live") {
    // The log lines themselves stay out of here: the workflow log of a public repository is public.
    const where = `--project ${project}${service ? ` --service ${service}` : ""}`;
    const log = !r.deployment_id ? null : /build/.test(r.code ?? "") && r.build_id ? `npx figala logs --build ${r.build_id} ${where}` : `npx figala logs ${where}`;
    const next = log ? `See why: ${log}` : r.next_step;
    return fail(r.code ?? "deploy.failed", r.message ?? `The Figala CLI stopped with exit code ${code}.`, [next, r.explanation?.docs].filter(Boolean).join("\n"), rows);
  }
  output("status", "live");
  for (const note of [r.hint?.message, r.first_answer && r.first_answer.status !== 404 ? r.first_answer.message : null, r.next_step]) if (note) command("warning", note, "Figala");
  process.stdout.write(`Live${r.url ? `: ${r.url}` : ""}\n`);
  append(env.GITHUB_STEP_SUMMARY, `### Deployed to Figala\n\n${table(rows)}\n`);
}

await main();
