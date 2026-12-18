import { Fragment, type ReactNode } from "react";

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = re.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(
        <strong key={idx++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*")) {
      nodes.push(
        <em key={idx++} className="italic text-white/90">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("`")) {
      nodes.push(
        <code
          key={idx++}
          className="rounded-md border border-line bg-white/6 px-1.5 py-0.5 font-mono text-[0.88em] text-[#a9c7ff]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function MarkdownBlock({
  text,
  className = "",
}: {
  text?: string;
  className?: string;
}) {
  if (!text) return null;
  const cleaned = text.replace(/<a\s+id="[^"]*"\s*><\/a>/gi, "").replace(/\r/g, "");
  const lines = cleaned.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed === "---" || trimmed === "***") {
      blocks.push(<hr key={key++} className="my-4 border-line" />);
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(
        <pre
          key={key++}
          className="my-3 overflow-x-auto rounded-xl border border-line bg-canvas p-3.5 font-mono text-xs leading-6 text-[#dfebe3]"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const cls =
        level === 1
          ? "mt-5 mb-2 text-xl font-semibold text-white"
          : level === 2
            ? "mt-5 mb-2 text-lg font-semibold text-white"
            : "mt-4 mb-1.5 text-base font-medium text-white";
      blocks.push(
        <div key={key++} className={cls}>
          {renderInline(heading[2])}
        </div>,
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        const cells = lines[i]
          .trim()
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());
        const isSep = cells.every((c) => /^:?-+:?$/.test(c));
        if (!isSep) rows.push(cells);
        i++;
      }
      if (rows.length) {
        blocks.push(
          <div key={key++} className="my-3 overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <tbody>
                {rows.map((cells, ri) => (
                  <tr
                    key={ri}
                    className={
                      ri === 0
                        ? "border-b border-line bg-white/[0.04] font-medium text-white"
                        : "border-b border-line/60 last:border-b-0"
                    }
                  >
                    {cells.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 align-top text-white/85">
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
      }
      continue;
    }

    if (/^[-•*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="my-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-white/85">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={key++} className="my-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-white/85">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("|") &&
      !lines[i].trim().startsWith("```") &&
      !/^[-•*]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim()) &&
      lines[i].trim() !== "---"
    ) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={key++} className="my-2 text-sm leading-relaxed text-white/85">
        {para.map((part, idx) => (
          <Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(part)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return <div className={className}>{blocks}</div>;
}
