import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const action = fileURLToPath(new URL("../dist/index.cjs", import.meta.url));
const runUrl = "https://github.com/o/r/actions/runs/42";
const runEnv = {
    GITHUB_SERVER_URL: "https://github.com",
    GITHUB_REPOSITORY: "o/r",
    GITHUB_RUN_ID: "42",
};

function report(messages, env = runEnv) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sarif-reporter-"));
    const file = (name, content = "") => {
        fs.writeFileSync(path.join(dir, name), content);
        return path.join(dir, name);
    };
    const results = messages.map((text) => ({ message: { text } }));
    const summary = file("summary.md");
    execFileSync(process.execPath, [action], {
        cwd: dir,
        env: {
            ...env,
            "INPUT_SARIF-FILE": file(
                "in.sarif",
                JSON.stringify({ runs: [{ results }] }),
            ),
            "INPUT_POST-COMMENT": "true",
            GITHUB_STEP_SUMMARY: summary,
            GITHUB_OUTPUT: file("output"),
        },
    });
    const read = (p) => fs.readFileSync(p, "utf8");
    const result = {
        comment: read(path.join(dir, "security-report-summary.md")),
        summary: read(summary),
    };
    fs.rmSync(dir, { recursive: true });
    return result;
}

const rows = (md) => md.split("\n").filter((l) => l.startsWith("| 🟡")).length;
const long = `${"word ".repeat(60)}THE-END`;

test("long description: cut and linked in the comment, whole in the summary", () => {
    const { comment, summary } = report([long]);
    assert.ok(comment.includes(`| ${"word ".repeat(29)}word… |`));
    assert.ok(!comment.includes("THE-END"));
    assert.ok(comment.includes(`[Full report in the workflow run](${runUrl})`));
    assert.ok(summary.includes(`| ${long} |`));
    assert.ok(!summary.includes("Full report in the workflow run"));
});

test("findings are expanded in the summary only", () => {
    const { comment, summary } = report(["short"]);
    assert.ok(summary.includes("<details open>"));
    assert.ok(comment.includes("<details>"));
});

test("a cut without spaces does not split a surrogate pair", () => {
    const { comment } = report([`${"x".repeat(149)}😀tail`]);
    assert.ok(comment.includes(`| ${"x".repeat(149)}… |`));
});

test("short report has no link line", () => {
    const { comment } = report(["short"]);
    assert.ok(comment.includes("| short |"));
    assert.ok(!comment.includes("Full report in the workflow run"));
});

test("more than 25 findings: all of them are in the summary", () => {
    const { comment, summary } = report(Array(30).fill("short"));
    assert.equal(rows(comment), 25);
    assert.ok(
        comment.includes(
            `*...and 5 more findings. [Full report in the workflow run](${runUrl})*`,
        ),
    );
    assert.equal(rows(summary), 30);
    assert.ok(!summary.includes("more findings"));
});

test("summary stops at 1000 findings and says so", () => {
    const { summary } = report(Array(1001).fill("short"));
    assert.equal(rows(summary), 1000);
    assert.ok(summary.includes("*...and 1 more findings."));
});

test("no run URL: no link", () => {
    const { comment } = report(Array(30).fill(long), {});
    assert.ok(comment.includes("*...and 5 more findings.*"));
    assert.ok(!comment.includes("Full report in the workflow run"));
});
