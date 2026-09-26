const MAX_FILE_SIZE = 1024 * 1024;

const SUPPORTED_EXTENSIONS = [".txt", ".md"];

export function validateImportFile(file: File) {
  const lowerName = file.name.toLowerCase();

  const supported = SUPPORTED_EXTENSIONS.some((extension) =>
    lowerName.endsWith(extension)
  );

  if (!supported) {
    return {
      valid: false,
      error: "Only .txt and .md files are supported.",
    };
  }

  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: "File must be 1 MB or smaller.",
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: "The selected file is empty.",
    };
  }

  return {
    valid: true,
    error: null,
  };
}

export function getTitleFromFileName(fileName: string) {
  const title = fileName
    .replace(/\.(txt|md)$/i, "")
    .trim();

  return title || "Imported document";
}

export function textToSafeHtml(text: string) {
  const escaped = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  const normalized = escaped.replace(/\r\n/g, "\n");

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((block) => {
      const withBreaks = block.replace(/\n/g, "<br>");

      return `<p>${withBreaks}</p>`;
    });

  return paragraphs.join("");
}