// The action against a stand-in for the CLI: node --test
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, test } from "node:test";

const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

/** Runs index.mjs with a CLI that records how it was called and answers `answer`. */
function run(inputs, answer = { status: "live", url: "https://my-app.figala.app", deployment_id: "D1" }, exit = 0) {
  const dir = mkdtempSync(join(tmpdir(), "figala-action-"));
  dirs.push(dir);
  mkdirSync(join(dir, "cli"));
  cpSync(new URL("../index.mjs", import.meta.url), join(dir, "index.mjs"));
  writeFileSync(join(dir, "cli/figala.mjs"), `import { writeFileSync } from "node:fs";
writeFileSync(${JSON.stringify(join(dir, "call.json"))}, JSON.stringify({ args: process.argv.slice(2), token: process.env.FIGALA_TOKEN, input: process.env.INPUT_TOKEN ?? null }));
console.error("uploading…"); process.stdout.write(${JSON.stringify(typeof answer === "string" ? answer : JSON.stringify(answer))}); process.exitCode = ${exit};`);
  for (const f of ["out", "summary"]) writeFileSync(join(dir, f), "");
  const env = { PATH: process.env.PATH, GITHUB_WORKSPACE: "/work", GITHUB_OUTPUT: join(dir, "out"), GITHUB_STEP_SUMMARY: join(dir, "summary"), RUNNER_TEMP: dir };
  for (const [k, v] of Object.entries({ token: "fgl_test", project: "my-app", directory: ".", environment: "production", timeout: "2400", ...inputs })) env[`INPUT_${k.toUpperCase()}`] = v;
  const r = spawnSync(process.execPath, [join(dir, "index.mjs")], { env, encoding: "utf8" });
  const out = Object.fromEntries([...readFileSync(join(dir, "out"), "utf8").matchAll(/^(.+?)<<(end-.+)\n([\s\S]*?)\n\2$/gm)].map((m) => [m[1], m[3]]));
  let call = null;
  try { call = JSON.parse(readFileSync(join(dir, "call.json"), "utf8")); } catch { /* not started */ }
  return { code: r.status, log: r.stdout, out, call, summary: readFileSync(join(dir, "summary"), "utf8") };
}

test("a live deployment: outputs, summary, exit code 0", () => {
  const r = run({});
  assert.equal(r.code, 0);
  assert.deepEqual(r.out, { "deployment-id": "D1", url: "https://my-app.figala.app", status: "live" });
  assert.match(r.summary, /Deployed to Figala/);
  assert.deepEqual(r.call.args, ["deploy", resolve("/work"), "--project=my-app", "--timeout=2400", "--json"]);
});

test("the token goes to the CLI as FIGALA_TOKEN only, and is masked", () => {
  const r = run({});
  assert.equal(r.call.token, "fgl_test");
  assert.equal(r.call.input, null);
  assert.equal(r.log.split("\n")[0], "::add-mask::fgl_test");
  assert.equal(r.log.split("fgl_test").length, 2);
});

test("service, environment and folder", () => {
  const r = run({ service: "api", environment: "staging", directory: "apps/api", timeout: "60" });
  assert.deepEqual(r.call.args, ["deploy", resolve("/work/apps/api"), "--project=my-app", "--timeout=60", "--env=staging", "--service=api", "--json"]);
});

test("without a token nothing starts", () => {
  const r = run({ token: "" });
  assert.equal(r.code, 1);
  assert.equal(r.call, null);
  assert.equal(r.out.status, "token.missing");
});

test("a bad timeout and a missing project stop before the CLI", () => {
  for (const i of [{ timeout: "10m" }, { timeout: "0" }, { project: " " }]) {
    const r = run(i);
    assert.equal(r.code, 1);
    assert.equal(r.call, null);
  }
});

test("a failed build: the reason and the next step, on one escaped line", () => {
  const r = run({}, { error: { message: "the deployment failed: 100% broken\nline two ::set-output::", code: "build.failed", next_step: "Read the log: GET /v1/builds", build_id: "B2", deployment_id: "D2", explanation: { docs: "https://figala.dev/docs/errors/build.failed", evidence: ["password=hunter2"] } } }, 1);
  assert.equal(r.code, 1);
  assert.equal(r.out.status, "build.failed");
  assert.equal(r.out["deployment-id"], "D2");
  assert.match(r.log, /^::error title=Figala%3A build\.failed::the deployment failed: 100%25 broken%0Aline two ::set-output::%0ASee why: npx figala logs --build B2 --project my-app%0Ahttps:\/\/figala\.dev\/docs\/errors\/build\.failed$/m);
  assert.doesNotMatch(r.log + r.summary, /hunter2/);
  assert.match(r.summary, /Not deployed to Figala/);
});

test("an answer that is not JSON is a failure", () => {
  const r = run({}, "Segmentation fault", 0);
  assert.equal(r.code, 1);
  assert.equal(r.out.status, "deploy.failed");
});

test("a live app that answers with an error is a warning", () => {
  const r = run({}, { status: "live", url: "https://x", deployment_id: "D3", first_answer: { status: 500, message: "The app is live, and it answers 500." }, next_step: "Read its log." });
  assert.equal(r.code, 0);
  assert.match(r.log, /::warning title=Figala::The app is live, and it answers 500\./);
});

test("an app that keeps stopping: the running app's log; before a deployment exists: the CLI's own advice", () => {
  const crash = run({ service: "api" }, { error: { message: "the app keeps exiting", code: "deploy.crash_loop", build_id: "B4", deployment_id: "D4", next_step: "x" } }, 1);
  assert.match(crash.log, /See why: npx figala logs --project my-app --service api$/m);
  const early = run({}, { error: { message: "The token is invalid.", code: "auth.invalid_token", next_step: "Make a new token." } }, 3);
  assert.match(early.log, /The token is invalid\.%0AMake a new token\.$/m);
});
