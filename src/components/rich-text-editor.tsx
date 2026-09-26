"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  EditorContent,
  useEditor,
} from "@tiptap/react";

import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";

import {
  downloadMarkdownFile,
} from "@/lib/markdown-export";

import type {
  DocumentItem,
  User,
} from "@/lib/types";

type RichTextEditorProps = {
  document: DocumentItem;
  currentUserId: string;
  onDocumentUpdated: (
    document: DocumentItem
  ) => void;
};

type SaveState =
  | "saved"
  | "saving"
  | "error";

type DocumentChanges = {
  title?: string;
  content?: string;
};

type SharePermission =
  | "EDITOR"
  | "VIEWER";

type SharedAccess = {
  id: string;
  documentId: string;
  userId: string;
  role: SharePermission;
  createdAt: string;
  user: User;
};

export default function RichTextEditor({
  document,
  currentUserId,
  onDocumentUpdated,
}: RichTextEditorProps) {
  const [title, setTitle] =
    useState(document.title);

  const [saveState, setSaveState] =
    useState<SaveState>("saved");

  const [shareOpen, setShareOpen] =
    useState(false);

  const [shareUsers, setShareUsers] =
    useState<User[]>([]);

  const [
    currentShares,
    setCurrentShares,
  ] = useState<SharedAccess[]>([]);

  const [
    recipientId,
    setRecipientId,
  ] = useState("");

  const [
    shareRole,
    setShareRole,
  ] =
    useState<SharePermission>(
      "EDITOR"
    );

  const [
    loadingShareUsers,
    setLoadingShareUsers,
  ] = useState(false);

  const [sharing, setSharing] =
    useState(false);

  const [
    revokingUserId,
    setRevokingUserId,
  ] = useState("");

  const [shareError, setShareError] =
    useState("");

  const [
    shareSuccess,
    setShareSuccess,
  ] = useState("");

  const timerRef =
    useRef<
      ReturnType<typeof setTimeout> | null
    >(null);

  const pendingChangesRef =
    useRef<DocumentChanges>({});

  const generationRef =
    useRef(0);

  const isOwner =
    document.ownerId ===
    currentUserId;

  const canEdit =
    isOwner ||
    document.accessRole ===
      "EDITOR";

  async function saveChanges(
    changes: DocumentChanges,
    generation: number
  ) {
    try {
      const response = await fetch(
        `/api/documents/${document.id}`,
        {
          method: "PATCH",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            userId: currentUserId,
            ...changes,
          }),
        }
      );

      const body =
        await response.json();

      if (!response.ok) {
        throw new Error(
          body?.error ??
            "Unable to save document."
        );
      }

      onDocumentUpdated(body);

      if (
        generation ===
        generationRef.current
      ) {
        setSaveState("saved");
      }
    } catch (error) {
      console.error(
        "Failed to save document:",
        error
      );

      if (
        generation ===
        generationRef.current
      ) {
        setSaveState("error");
      }
    }
  }

  function queueSave(
    changes: DocumentChanges
  ) {
    if (!canEdit) {
      return;
    }

    pendingChangesRef.current = {
      ...pendingChangesRef.current,
      ...changes,
    };

    generationRef.current += 1;

    const generation =
      generationRef.current;

    setSaveState("saving");

    if (timerRef.current) {
      clearTimeout(
        timerRef.current
      );
    }

    timerRef.current =
      setTimeout(() => {
        const pendingChanges =
          pendingChangesRef.current;

        pendingChangesRef.current =
          {};

        void saveChanges(
          pendingChanges,
          generation
        );
      }, 650);
  }

  function saveNow(
    changes: DocumentChanges
  ) {
    if (!canEdit) {
      return;
    }

    if (timerRef.current) {
      clearTimeout(
        timerRef.current
      );

      timerRef.current = null;
    }

    pendingChangesRef.current = {
      ...pendingChangesRef.current,
      ...changes,
    };

    const pendingChanges =
      pendingChangesRef.current;

    pendingChangesRef.current = {};

    generationRef.current += 1;

    const generation =
      generationRef.current;

    setSaveState("saving");

    void saveChanges(
      pendingChanges,
      generation
    );
  }

  async function openShareModal() {
    try {
      setShareOpen(true);
      setLoadingShareUsers(true);
      setShareError("");
      setShareSuccess("");
      setRecipientId("");
      setShareRole("EDITOR");

      const [
        usersResponse,
        documentResponse,
      ] = await Promise.all([
        fetch("/api/users"),

        fetch(
          `/api/documents/${document.id}?userId=${encodeURIComponent(
            currentUserId
          )}`,
          {
            cache: "no-store",
          }
        ),
      ]);

      if (!usersResponse.ok) {
        throw new Error(
          "Unable to load users."
        );
      }

      if (!documentResponse.ok) {
        throw new Error(
          "Unable to load document access."
        );
      }

      const users: User[] =
        await usersResponse.json();

      const documentDetails =
        await documentResponse.json();

      const shares: SharedAccess[] =
        documentDetails.shares ??
        [];

      setCurrentShares(shares);

      const alreadySharedIds =
        new Set(
          shares.map(
            (share) =>
              share.userId
          )
        );

      const availableUsers =
        users.filter(
          (user) =>
            user.id !==
              document.ownerId &&
            !alreadySharedIds.has(
              user.id
            )
        );

      setShareUsers(
        availableUsers
      );

      setRecipientId(
        availableUsers[0]?.id ??
          ""
      );
    } catch (error) {
      setShareError(
        error instanceof Error
          ? error.message
          : "Unable to load sharing information."
      );
    } finally {
      setLoadingShareUsers(
        false
      );
    }
  }

  async function shareDocument() {
    if (
      !recipientId ||
      sharing
    ) {
      return;
    }

    try {
      setSharing(true);
      setShareError("");
      setShareSuccess("");

      const response = await fetch(
        `/api/documents/${document.id}/share`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            ownerId:
              currentUserId,

            userId:
              recipientId,

            role:
              shareRole,
          }),
        }
      );

      const body:
        SharedAccess & {
          error?: string;
        } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          body.error ??
            "Unable to share document."
        );
      }

      setCurrentShares(
        (current) => [
          ...current,
          body,
        ]
      );

      const remainingUsers =
        shareUsers.filter(
          (user) =>
            user.id !==
            recipientId
        );

      setShareUsers(
        remainingUsers
      );

      setRecipientId(
        remainingUsers[0]?.id ??
          ""
      );

      setShareRole("EDITOR");

      setShareSuccess(
        `Shared with ${
          body.user?.name ??
          "selected user"
        } as ${
          body.role === "VIEWER"
            ? "Viewer"
            : "Editor"
        }.`
      );
    } catch (error) {
      setShareError(
        error instanceof Error
          ? error.message
          : "Unable to share document."
      );
    } finally {
      setSharing(false);
    }
  }

  async function revokeAccess(
    userId: string
  ) {
    if (revokingUserId) {
      return;
    }

    try {
      setRevokingUserId(
        userId
      );

      setShareError("");
      setShareSuccess("");

      const removedShare =
        currentShares.find(
          (share) =>
            share.userId ===
            userId
        );

      const response =
        await fetch(
          `/api/documents/${document.id}/share`,
          {
            method: "DELETE",

            headers: {
              "Content-Type":
                "application/json",
            },

            body: JSON.stringify({
              ownerId:
                currentUserId,

              userId,
            }),
          }
        );

      const body =
        await response.json();

      if (!response.ok) {
        throw new Error(
          body?.error ??
            "Unable to revoke access."
        );
      }

      setCurrentShares(
        (current) =>
          current.filter(
            (share) =>
              share.userId !==
              userId
          )
      );

      if (removedShare) {
        const restoredUsers = [
          ...shareUsers,
          removedShare.user,
        ].sort((a, b) =>
          a.name.localeCompare(
            b.name
          )
        );

        setShareUsers(
          restoredUsers
        );

        if (!recipientId) {
          setRecipientId(
            restoredUsers[0]
              ?.id ?? ""
          );
        }
      }

      setShareSuccess(
        `Removed access for ${
          removedShare?.user
            .name ??
          "selected user"
        }.`
      );
    } catch (error) {
      setShareError(
        error instanceof Error
          ? error.message
          : "Unable to revoke access."
      );
    } finally {
      setRevokingUserId("");
    }
  }

  const editor = useEditor({
    immediatelyRender: false,

    editable: canEdit,

    extensions: [
      StarterKit,
      Underline,
    ],

    content:
      document.content ||
      "<p></p>",

    editorProps: {
      attributes: {
        class: "tiptap",
      },
    },

    onUpdate({
      editor:
        currentEditor,
    }) {
      if (!canEdit) {
        return;
      }

      queueSave({
        content:
          currentEditor.getHTML(),
      });
    },

    onBlur({
      editor:
        currentEditor,
    }) {
      if (!canEdit) {
        return;
      }

      saveNow({
        content:
          currentEditor.getHTML(),
      });
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }

    editor.setEditable(canEdit);
  }, [editor, canEdit]);

  function exportAsMarkdown() {
    const html =
      editor?.getHTML() ??
      document.content;

    downloadMarkdownFile(
      title,
      html
    );
  }

  return (
    <>
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-xs font-medium uppercase tracking-[0.08em] text-[#98a2b3]">
              {isOwner
                ? "Owned by you"
                : `Shared by ${document.owner.name}`}
            </p>

            <input
              value={title}
              readOnly={!canEdit}
              aria-label="Document title"
              onChange={(
                event
              ) => {
                if (!canEdit) {
                  return;
                }

                setTitle(
                  event.target.value
                );
              }}
              onBlur={() => {
                if (!canEdit) {
                  return;
                }

                const trimmedTitle =
                  title.trim();

                if (
                  !trimmedTitle
                ) {
                  const fallbackTitle =
                    "Untitled document";

                  setTitle(
                    fallbackTitle
                  );

                  saveNow({
                    title:
                      fallbackTitle,
                  });

                  return;
                }

                setTitle(
                  trimmedTitle
                );

                if (
                  trimmedTitle !==
                  document.title
                ) {
                  saveNow({
                    title:
                      trimmedTitle,
                  });
                }
              }}
              onKeyDown={(
                event
              ) => {
                if (!canEdit) {
                  return;
                }

                if (
                  event.key ===
                  "Enter"
                ) {
                  event.preventDefault();

                  event.currentTarget.blur();
                }
              }}
              className={`w-full border-0 bg-transparent p-0 text-2xl font-semibold tracking-tight text-[#172033] outline-none ${
                !canEdit
                  ? "cursor-default"
                  : ""
              }`}
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 pt-5">
            {canEdit && (
              <SaveIndicator
                state={saveState}
              />
            )}

            {!isOwner && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  canEdit
                    ? "bg-green-50 text-green-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {canEdit
                  ? "Editor access"
                  : "View only"}
              </span>
            )}

            <button
              type="button"
              title="Export as Markdown"
              onClick={
                exportAsMarkdown
              }
              className="rounded-lg border border-[#d8dee9] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition hover:bg-[#f8fafc]"
            >
              Export .md
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  void openShareModal();
                }}
                className="rounded-lg border border-[#d8dee9] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition hover:bg-[#f8fafc]"
              >
                Share
              </button>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#e3e8f0] bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-1 border-b border-[#e9edf3] bg-[#fbfcfe] px-4 py-2">
            <ToolbarButton
              label="B"
              title="Bold"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "bold"
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleBold()
                  .run()
              }
            />

            <ToolbarButton
              label="I"
              title="Italic"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "italic"
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleItalic()
                  .run()
              }
            />

            <ToolbarButton
              label="U"
              title="Underline"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "underline"
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleUnderline()
                  .run()
              }
            />

            <div className="mx-1 h-6 w-px bg-[#e3e8f0]" />

            <ToolbarButton
              label="H1"
              title="Heading 1"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "heading",
                  {
                    level: 1,
                  }
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleHeading({
                    level: 1,
                  })
                  .run()
              }
            />

            <ToolbarButton
              label="H2"
              title="Heading 2"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "heading",
                  {
                    level: 2,
                  }
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleHeading({
                    level: 2,
                  })
                  .run()
              }
            />

            <div className="mx-1 h-6 w-px bg-[#e3e8f0]" />

            <ToolbarButton
              label="•"
              title="Bulleted list"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "bulletList"
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleBulletList()
                  .run()
              }
            />

            <ToolbarButton
              label="1."
              title="Numbered list"
              disabled={!canEdit}
              active={
                editor?.isActive(
                  "orderedList"
                )
              }
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .toggleOrderedList()
                  .run()
              }
            />
          </div>

          <div className="min-h-[620px] px-12 py-10">
            <EditorContent
              editor={editor}
            />
          </div>
        </div>
      </div>

      {shareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-dialog-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="share-dialog-title"
                  className="text-lg font-semibold text-[#172033]"
                >
                  Share document
                </h2>

                <p className="mt-1 text-sm text-[#667085]">
                  Manage access to{" "}
                  <span className="font-medium text-[#344054]">
                    {document.title}
                  </span>
                  .
                </p>
              </div>

              <button
                type="button"
                aria-label="Close share dialog"
                onClick={() =>
                  setShareOpen(
                    false
                  )
                }
                className="rounded-md px-2 py-1 text-xl leading-none text-[#98a2b3] hover:bg-[#f2f4f7] hover:text-[#475467]"
              >
                ×
              </button>
            </div>

            {loadingShareUsers ? (
              <p className="py-4 text-sm text-[#667085]">
                Loading access...
              </p>
            ) : (
              <>
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#344054]">
                    Share with
                  </label>

                  {shareUsers.length >
                  0 ? (
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={
                          recipientId
                        }
                        onChange={(
                          event
                        ) => {
                          setRecipientId(
                            event.target
                              .value
                          );

                          setShareError(
                            ""
                          );

                          setShareSuccess(
                            ""
                          );
                        }}
                        className="min-w-[180px] flex-1 rounded-lg border border-[#d8dee9] bg-white px-3 py-2.5 text-sm text-[#344054] outline-none focus:border-[#3157d5] focus:ring-2 focus:ring-[#3157d5]/10"
                      >
                        {shareUsers.map(
                          (user) => (
                            <option
                              key={
                                user.id
                              }
                              value={
                                user.id
                              }
                            >
                              {
                                user.name
                              }{" "}
                              —{" "}
                              {
                                user.email
                              }
                            </option>
                          )
                        )}
                      </select>

                      <select
                        value={
                          shareRole
                        }
                        onChange={(
                          event
                        ) =>
                          setShareRole(
                            event
                              .target
                              .value as SharePermission
                          )
                        }
                        className="rounded-lg border border-[#d8dee9] bg-white px-3 py-2.5 text-sm text-[#344054] outline-none focus:border-[#3157d5] focus:ring-2 focus:ring-[#3157d5]/10"
                      >
                        <option value="EDITOR">
                          Editor
                        </option>

                        <option value="VIEWER">
                          Viewer
                        </option>
                      </select>

                      <button
                        type="button"
                        disabled={
                          !recipientId ||
                          sharing
                        }
                        onClick={() => {
                          void shareDocument();
                        }}
                        className="rounded-lg bg-[#3157d5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2748bb] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {sharing
                          ? "Sharing..."
                          : "Share"}
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-[#f8fafc] px-3 py-3 text-sm text-[#667085]">
                      All available demo
                      users already have
                      access.
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-[#e9edf3] pt-5">
                  <h3 className="mb-3 text-sm font-medium text-[#344054]">
                    People with access
                  </h3>

                  {currentShares.length ===
                  0 ? (
                    <p className="text-sm text-[#98a2b3]">
                      This document has
                      not been shared yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {currentShares.map(
                        (share) => (
                          <div
                            key={
                              share.id
                            }
                            className="flex items-center justify-between gap-3 rounded-lg border border-[#e9edf3] px-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[#344054]">
                                {
                                  share
                                    .user
                                    .name
                                }
                              </p>

                              <p className="truncate text-xs text-[#98a2b3]">
                                {
                                  share
                                    .user
                                    .email
                                }
                              </p>

                              <span className="mt-1 inline-block text-xs font-medium text-[#667085]">
                                {share.role ===
                                "VIEWER"
                                  ? "Viewer"
                                  : "Editor"}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={
                                revokingUserId ===
                                share.userId
                              }
                              onClick={() => {
                                void revokeAccess(
                                  share.userId
                                );
                              }}
                              className="shrink-0 rounded-md px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {revokingUserId ===
                              share.userId
                                ? "Removing..."
                                : "Remove"}
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>

                {shareError && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {shareError}
                  </div>
                )}

                {shareSuccess && (
                  <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                    {shareSuccess}
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setShareOpen(
                        false
                      )
                    }
                    className="rounded-lg border border-[#d8dee9] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition hover:bg-[#f8fafc]"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

type ToolbarButtonProps = {
  label: string;
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

function ToolbarButton({
  label,
  title,
  active = false,
  disabled = false,
  onClick,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-medium transition ${
        disabled
          ? "cursor-not-allowed text-[#c4c9d2]"
          : active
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