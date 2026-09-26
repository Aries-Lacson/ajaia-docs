import { describe, expect, it } from "vitest";

import {
  getTitleFromFileName,
  textToSafeHtml,
  validateImportFile,
} from "./document-import";

function createTestFile(
  name: string,
  size: number
): File {
  return {
    name,
    size,
  } as File;
}

describe("document import", () => {
  describe("validateImportFile", () => {
    it("accepts txt files", () => {
      const file = createTestFile(
        "notes.txt",
        100
      );

      expect(
        validateImportFile(file)
      ).toEqual({
        valid: true,
        error: null,
      });
    });

    it("accepts markdown files", () => {
      const file = createTestFile(
        "plan.md",
        100
      );

      expect(
        validateImportFile(file)
      ).toEqual({
        valid: true,
        error: null,
      });
    });

    it("rejects unsupported files", () => {
      const file = createTestFile(
        "document.pdf",
        100
      );

      expect(
        validateImportFile(file)
      ).toEqual({
        valid: false,
        error:
          "Only .txt and .md files are supported.",
      });
    });

    it("rejects empty files", () => {
      const file = createTestFile(
        "empty.txt",
        0
      );

      expect(
        validateImportFile(file)
      ).toEqual({
        valid: false,
        error:
          "The selected file is empty.",
      });
    });

    it("rejects files larger than 1 MB", () => {
      const file = createTestFile(
        "large.txt",
        1024 * 1024 + 1
      );

      expect(
        validateImportFile(file)
      ).toEqual({
        valid: false,
        error:
          "File must be 1 MB or smaller.",
      });
    });
  });

  describe("getTitleFromFileName", () => {
    it("removes txt extension", () => {
      expect(
        getTitleFromFileName(
          "meeting-notes.txt"
        )
      ).toBe("meeting-notes");
    });

    it("removes markdown extension", () => {
      expect(
        getTitleFromFileName(
          "project-plan.md"
        )
      ).toBe("project-plan");
    });

    it("handles uppercase extensions", () => {
      expect(
        getTitleFromFileName(
          "NOTES.TXT"
        )
      ).toBe("NOTES");
    });
  });

  describe("textToSafeHtml", () => {
    it("converts paragraphs to editor HTML", () => {
      expect(
        textToSafeHtml(
          "First paragraph\n\nSecond paragraph"
        )
      ).toBe(
        "<p>First paragraph</p><p>Second paragraph</p>"
      );
    });

    it("preserves single newlines as breaks", () => {
      expect(
        textToSafeHtml(
          "First line\nSecond line"
        )
      ).toBe(
        "<p>First line<br>Second line</p>"
      );
    });

    it("escapes imported HTML", () => {
      const result = textToSafeHtml(
        '<script>alert("bad")</script>'
      );

      expect(result).not.toContain(
        "<script>"
      );

      expect(result).toContain(
        "&lt;script&gt;"
      );

      expect(result).toContain(
        "&quot;bad&quot;"
      );
    });

    it("escapes HTML formatting instead of trusting it", () => {
      const result = textToSafeHtml(
        "<strong>Important</strong>"
      );

      expect(result).toBe(
        "<p>&lt;strong&gt;Important&lt;/strong&gt;</p>"
      );
    });
  });
});