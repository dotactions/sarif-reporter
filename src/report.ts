export interface Finding {
    ruleId: string;
    level: "error" | "warning" | "note";
    file: string;
    line: number;
    message: string;
}

const icons = { error: "🔴 Error", warning: "🟡 Warning", note: "🟢 Note" };

function escapeTableCell(val: unknown): string {
    return String(val ?? "")
        .replace(/\r?\n|\r/g, " ")
        .replace(/\|/g, "\\|")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

export function truncate(message: string): string {
    const max = 150;
    if (message.length <= max) return message;
    const head = message.slice(0, max + 1);
    const space = head.lastIndexOf(" ");
    // why: a cut without a space may land inside an emoji, leaving half a surrogate pair
    const kept =
        space > 0
            ? head.slice(0, space)
            : head.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
    return `${kept}…`;
}

export function findingsTable(
    findings: Finding[],
    maxRows: number,
    describe: (message: string) => string,
    link = "",
): string {
    const displayed = findings.slice(0, maxRows);
    const hidden = findings.length - displayed.length;
    let md = `<details>\n<summary><b>View Findings (${displayed.length}${hidden ? ` of ${findings.length}` : ""})</b></summary>\n\n`;
    md += `| Severity | Location | Rule | Description |\n| :--- | :--- | :--- | :--- |\n`;

    for (const f of displayed) {
        md += `| ${icons[f.level]} | \`${escapeTableCell(f.file)}:${f.line}\` | \`${escapeTableCell(f.ruleId)}\` | ${escapeTableCell(describe(f.message))} |\n`;
    }

    const more = hidden ? `...and ${hidden} more findings.` : "";
    const note = [more, link].filter(Boolean).join(" ");
    if (note) md += `\n*${note}*\n`;
    return `${md}\n</details>\n`;
}
