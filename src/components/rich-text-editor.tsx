"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import type { DocumentItem } from "@/lib/types";

type RichTextEditorProps = {
  document: DocumentItem;
  currentUserId: string;
  onDocumentUpdated: (document: DocumentItem) => void;
};

type SaveState = "saved" | "saving" | "error";

type DocumentChanges = {
  title?: string;
  content?: string;
};

export default function RichTextEditor({
  document,
  currentUserId,
  onDocumentUpdated,
}: RichTextEditorProps) {
  const [title, setTitle] = useState(document.title);
  const [saveState, setSaveState] = useState<SaveState>("saved");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingChangesRef = useRef<DocumentChanges>({});
  const generationRef = useRef(0);

  async function saveChanges(
    changes: DocumentChanges,
    generation: number
  ) {
    try {
      const response = await fetch(`/api/documents/${document.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: currentUserId,
          ...changes,
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(body?.error ?? "Unable to save document.");
      }

      onDocumentUpdated(body);

      if (generation === generationRef.current) {
        setSaveState("saved");
      }
    } catch (error) {
      console.error("Failed to save document:", error);

      if (generation === generationRef.current) {
        setSaveState("error");
      }
    }
  }

  function queueSave(changes: DocumentChanges) {
    pendingChangesRef.current = {
      ...pendingChangesRef.current,
      ...changes,
    };

    generationRef.current += 1;
    const generation = generationRef.current;

    setSaveState("saving");

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      const pendingChanges = pendingChangesRef.current;
      pendingChangesRef.current = {};

      void saveChanges(pendingChanges, generation);
    }, 650);
  }

  function saveNow(changes: DocumentChanges) {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    pendingChangesRef.current = {
      ...pendingChangesRef.current,
      ...changes,
    };

    const pendingChanges = pendingChangesRef.current;
    pendingChangesRef.current = {};

    generationRef.current += 1;
    const generation = generationRef.current;

    setSaveState("saving");

    void saveChanges(pendingChanges, generation);
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
    ],
    content: document.content || "<p></p>",
    editorProps: {
      attributes: {
        class: "tiptap",
      },
    },
    onUpdate({ editor }) {
      queueSave({
        content: editor.getHTML(),
      });
    },
    onBlur({ editor }) {
      saveNow({
        content: editor.getHTML(),
      });
    },
  });

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.08em] text-[#98a2b3]">
            {document.ownerId === currentUserId
              ? "Owned by you"
              : `Shared by ${document.owner.name}`}
          </p>

          <input
            value={title}
            aria-label="Document title"
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            onBlur={() => {
              const trimmedTitle = title.trim();

              if (!trimmedTitle) {
                const fallbackTitle = "Untitled document";

                setTitle(fallbackTitle);

                saveNow({
                  title: fallbackTitle,
                });

                return;
              }

              setTitle(trimmedTitle);

              if (trimmedTitle !== document.title) {
                saveNow({
                  title: trimmedTitle,
                });
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            className="w-full border-0 bg-transparent p-0 text-2xl font-semibold tracking-tight text-[#172033] outline-none"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-5">
          <SaveIndicator state={saveState} />

          <button
            type="button"
            className="rounded-lg border border-[#d8dee9] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition hover:bg-[#f8fafc]"
          >
            Share
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e3e8f0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-1 border-b border-[#e9edf3] bg-[#fbfcfe] px-4 py-2">
          <ToolbarButton
            label="B"
            title="Bold"
            active={editor?.isActive("bold")}
            onClick={() =>
              editor?.chain().focus().toggleBold().run()
            }
          />

          <ToolbarButton
            label="I"
            title="Italic"
            active={editor?.isActive("italic")}
            onClick={() =>
              editor?.chain().focus().toggleItalic().run()
            }
          />

          <ToolbarButton
            label="U"
            title="Underline"
            active={editor?.isActive("underline")}
            onClick={() =>
              editor?.chain().focus().toggleUnderline().run()
            }
          />

          <div className="mx-1 h-6 w-px bg-[#e3e8f0]" />

          <ToolbarButton
            label="H1"
            title="Heading 1"
            active={editor?.isActive("heading", { level: 1 })}
            onClick={() =>
              editor
                ?.chain()
                .focus()
                .toggleHeading({ level: 1 })
                .run()
            }
          />

          <ToolbarButton
            label="H2"
            title="Heading 2"
            active={editor?.isActive("heading", { level: 2 })}
            onClick={() =>
              editor
                ?.chain()
                .focus()
                .toggleHeading({ level: 2 })
                .run()
            }
          />

          <div className="mx-1 h-6 w-px bg-[#e3e8f0]" />

          <ToolbarButton
            label="•"
            title="Bulleted list"
            active={editor?.isActive("bulletList")}
            onClick={() =>
              editor?.chain().focus().toggleBulletList().run()
            }
          />

          <ToolbarButton
            label="1."
            title="Numbered list"
            active={editor?.isActive("orderedList")}
            onClick={() =>
              editor?.chain().focus().toggleOrderedList().run()
            }
          />
        </div>

        <div className="min-h-[620px] px-12 py-10">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}

type ToolbarButtonProps = {
  label: string;
  title: string;
  active?: boolean;
  onClick: () => void;
};

function ToolbarButton({
  label,
  title,
  active = false,
  onClick,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-medium transition ${
        active
          ? "bg-[#e8edff] text-[#3157d5]"
          : "text-[#475467] hover:bg-[#eef1f5]"
      }`}
    >
      {label}
    </button>
  );
}

function SaveIndicator({
  state,
}: {
  state: SaveState;
}) {
  if (state === "saving") {
    return (
      <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
        Saving...
      </span>
    );
  }

  if (state === "error") {
    return (
      <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
        Save failed
      </span>
    );
  }

  return (
    <span className="rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-medium text-[#3157d5]">
      Saved
    </span>
  );
}