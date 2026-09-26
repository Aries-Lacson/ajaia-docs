function childNodesToMarkdown(
  element: Element,
  depth: number
): string {
  return Array.from(element.childNodes)
    .map((node) => nodeToMarkdown(node, depth))
    .join("");
}

function listToMarkdown(
  element: Element,
  ordered: boolean,
  depth: number
): string {
  const items = Array.from(element.children).filter(
    (child) => child.tagName.toLowerCase() === "li"
  );

  const lines = items.map((item, index) => {
    const indent = "  ".repeat(depth);
    const marker = ordered ? `${index + 1}. ` : "- ";

    let mainContent = "";
    const nestedLists: Element[] = [];

    for (const child of Array.from(item.childNodes)) {
      if (
        child instanceof Element &&
        ["ul", "ol"].includes(child.tagName.toLowerCase())
      ) {
        nestedLists.push(child);
        continue;
      }

      mainContent += nodeToMarkdown(child, depth);
    }

    mainContent = mainContent
      .replace(/\n+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();

    let result = `${indent}${marker}${mainContent}\n`;

    for (const nestedList of nestedLists) {
      result += listToMarkdown(
        nestedList,
        nestedList.tagName.toLowerCase() === "ol",
        depth + 1
      );
    }

    return result;
  });

  return `${lines.join("")}\n`;
}

function nodeToMarkdown(
  node: Node,
  depth = 0
): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }

  if (!(node instanceof Element)) {
    return "";
  }

  const tag = node.tagName.toLowerCase();
  const content = childNodesToMarkdown(node, depth);

  switch (tag) {
    case "p":
      return content.trim()
        ? `${content.trim()}\n\n`
        : "\n";

    case "h1":
      return `# ${content.trim()}\n\n`;

    case "h2":
      return `## ${content.trim()}\n\n`;

    case "h3":
      return `### ${content.trim()}\n\n`;

    case "strong":
    case "b":
      return `**${content}**`;

    case "em":
    case "i":
      return `*${content}*`;

    case "u":
      /*
       * Markdown has no standard underline syntax.
       * Inline HTML preserves underline semantics while
       * remaining valid in common Markdown renderers.
       */
      return `<u>${content}</u>`;

    case "br":
      return "\n";

    case "ul":
      return listToMarkdown(node, false, depth);

    case "ol":
      return listToMarkdown(node, true, depth);

    case "blockquote":
      return content
        .trim()
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n")
        .concat("\n\n");

    case "code":
      return `\`${content}\``;

    default:
      return content;
  }
}

export function htmlToMarkdown(html: string): string {
  const parser = new DOMParser();

  const parsed = parser.parseFromString(
    html,
    "text/html"
  );

  const markdown = Array.from(parsed.body.childNodes)
    .map((node) => nodeToMarkdown(node))
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return markdown ? `${markdown}\n` : "";
}

export function getMarkdownFileName(
  title: string
): string {
  const normalized = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+|\.+$/g, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

  return `${normalized || "document"}.md`;
}

export function downloadMarkdownFile(
  title: string,
  html: string
) {
  const markdown = htmlToMarkdown(html);

  const blob = new Blob([markdown], {
    type: "text/markdown;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);

  const anchor = window.document.createElement("a");

  anchor.href = url;
  anchor.download = getMarkdownFileName(title);

  window.document.body.appendChild(anchor);

  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}