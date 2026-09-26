"use client";

import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import RichTextEditor from "@/components/rich-text-editor";

import {
  getTitleFromFileName,
  textToSafeHtml,
  validateImportFile,
} from "@/lib/document-import";

import type {
  DocumentCollection,
  DocumentItem,
  User,
} from "@/lib/types";

const emptyCollection: DocumentCollection = {
  owned: [],
  shared: [],
};

export default function DocumentWorkspace() {
  const [users, setUsers] =
    useState<User[]>([]);

  const [
    currentUserId,
    setCurrentUserId,
  ] = useState("");

  const [documents, setDocuments] =
    useState<DocumentCollection>(
      emptyCollection
    );

  const [
    selectedDocumentId,
    setSelectedDocumentId,
  ] = useState<string | null>(null);

  const [
    loadingUsers,
    setLoadingUsers,
  ] = useState(true);

  const [
    loadingDocuments,
    setLoadingDocuments,
  ] = useState(false);

  const [
    creatingDocument,
    setCreatingDocument,
  ] = useState(false);

  const [
    importingFile,
    setImportingFile,
  ] = useState(false);

  const [error, setError] =
    useState("");

  const fileInputRef =
    useRef<HTMLInputElement | null>(
      null
    );

  const currentUser = useMemo(
    () =>
      users.find(
        (user) =>
          user.id === currentUserId
      ),
    [users, currentUserId]
  );

  const allDocuments = useMemo(
    () => [
      ...documents.owned,
      ...documents.shared,
    ],
    [documents]
  );

  const selectedDocument =
    useMemo<DocumentItem | undefined>(
      () =>
        allDocuments.find(
          (document) =>
            document.id ===
            selectedDocumentId
        ),
      [
        allDocuments,
        selectedDocumentId,
      ]
    );

  useEffect(() => {
    async function loadUsers() {
      try {
        setLoadingUsers(true);

        const response =
          await fetch("/api/users");

        if (!response.ok) {
          throw new Error(
            "Unable to load demo users."
          );
        }

        const data: User[] =
          await response.json();

        setUsers(data);

        const aries =
          data.find(
            (user) =>
              user.email ===
              "aries@example.com"
          ) ?? data[0];

        if (aries) {
          setCurrentUserId(
            aries.id
          );
        }
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load users."
        );
      } finally {
        setLoadingUsers(false);
      }
    }

    void loadUsers();
  }, []);

  const loadDocuments =
    useCallback(async () => {
      if (!currentUserId) {
        return;
      }

      try {
        setLoadingDocuments(true);
        setError("");

        const response = await fetch(
          `/api/documents?userId=${encodeURIComponent(
            currentUserId
          )}`,
          {
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error(
            "Unable to load documents."
          );
        }

        const data: DocumentCollection =
          await response.json();

        setDocuments(data);

        const availableDocuments = [
          ...data.owned,
          ...data.shared,
        ];

        setSelectedDocumentId(
          (currentSelection) => {
            if (
              currentSelection &&
              availableDocuments.some(
                (document) =>
                  document.id ===
                  currentSelection
              )
            ) {
              return currentSelection;
            }

            return (
              availableDocuments[0]
                ?.id ?? null
            );
          }
        );
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load documents."
        );
      } finally {
        setLoadingDocuments(false);
      }
    }, [currentUserId]);

  useEffect(() => {
    const timeoutId =
      window.setTimeout(() => {
        void loadDocuments();
      }, 0);

    return () => {
      window.clearTimeout(
        timeoutId
      );
    };
  }, [loadDocuments]);

  async function createDocument() {
    if (
      !currentUserId ||
      creatingDocument
    ) {
      return;
    }

    try {
      setCreatingDocument(true);
      setError("");

      const response = await fetch(
        "/api/documents",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            userId: currentUserId,
            title:
              "Untitled document",
          }),
        }
      );

      if (!response.ok) {
        const body =
          await response
            .json()
            .catch(() => null);

        throw new Error(
          body?.error ??
            "Unable to create document."
        );
      }

      const document: DocumentItem =
        await response.json();

      await loadDocuments();

      setSelectedDocumentId(
        document.id
      );
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create document."
      );
    } finally {
      setCreatingDocument(false);
    }
  }

  async function importDocument(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    event.target.value = "";

    if (
      !file ||
      !currentUserId ||
      importingFile
    ) {
      return;
    }

    const validation =
      validateImportFile(file);

    if (!validation.valid) {
      setError(
        validation.error ??
          "Unable to import file."
      );

      return;
    }

    try {
      setImportingFile(true);
      setError("");

      const text =
        await file.text();

      const response = await fetch(
        "/api/documents",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            userId: currentUserId,

            title:
              getTitleFromFileName(
                file.name
              ),

            content:
              textToSafeHtml(text),
          }),
        }
      );

      const body =
        await response.json();

      if (!response.ok) {
        throw new Error(
          body?.error ??
            "Unable to import document."
        );
      }

      const importedDocument =
        body as DocumentItem;

      await loadDocuments();

      setSelectedDocumentId(
        importedDocument.id
      );
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Unable to import document."
      );
    } finally {
      setImportingFile(false);
    }
  }

  function handleDocumentUpdated(
    updatedDocument: DocumentItem
  ) {
    setDocuments(
      (currentDocuments) => ({
        owned:
          currentDocuments.owned.map(
            (document) =>
              document.id ===
              updatedDocument.id
                ? {
                    ...updatedDocument,
                    accessRole:
                      document.accessRole,
                  }
                : document
          ),

        shared:
          currentDocuments.shared.map(
            (document) =>
              document.id ===
              updatedDocument.id
                ? {
                    ...updatedDocument,
                    accessRole:
                      document.accessRole,
                  }
                : document
          ),
      })
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb]">
      <header className="flex h-16 items-center justify-between border-b border-[#e3e8f0] bg-white px-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#172033]">
            Ajaia Docs
          </h1>

          <p className="text-xs text-[#667085]">
            Lightweight collaborative
            workspace
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-[#667085] sm:inline">
            Working as
          </span>

          <select
            value={currentUserId}
            disabled={loadingUsers}
            onChange={(event) => {
              setCurrentUserId(
                event.target.value
              );

              setSelectedDocumentId(
                null
              );

              setError("");
            }}
            className="rounded-lg border border-[#d8dee9] bg-white px-3 py-2 text-sm font-medium text-[#344054] outline-none transition focus:border-[#3157d5] focus:ring-2 focus:ring-[#3157d5]/10"
          >
            {loadingUsers && (
              <option>
                Loading...
              </option>
            )}

            {users.map((user) => (
              <option
                key={user.id}
                value={user.id}
              >
                {user.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside className="w-[300px] shrink-0 border-r border-[#e3e8f0] bg-white p-4">
          <button
            type="button"
            onClick={createDocument}
            disabled={
              !currentUserId ||
              creatingDocument ||
              importingFile
            }
            className="mb-3 w-full rounded-lg bg-[#3157d5] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2748bb] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creatingDocument
              ? "Creating..."
              : "+ New document"}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={(event) => {
              void importDocument(
                event
              );
            }}
            className="hidden"
          />

          <button
            type="button"
            disabled={
              !currentUserId ||
              importingFile ||
              creatingDocument
            }
            onClick={() => {
              setError("");

              fileInputRef.current?.click();
            }}
            className="mb-6 w-full rounded-lg border border-[#d8dee9] bg-white px-4 py-2.5 text-sm font-medium text-[#475467] transition hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {importingFile
              ? "Importing..."
              : "Import file"}
          </button>

          <DocumentSection
            title="My documents"
            documents={
              documents.owned
            }
            selectedDocumentId={
              selectedDocumentId
            }
            loading={
              loadingDocuments
            }
            onSelect={
              setSelectedDocumentId
            }
          />

          <div className="mt-7">
            <DocumentSection
              title="Shared with me"
              documents={
                documents.shared
              }
              selectedDocumentId={
                selectedDocumentId
              }
              loading={
                loadingDocuments
              }
              onSelect={
                setSelectedDocumentId
              }
              showOwner
            />
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          {error && (
            <div className="mx-8 mt-5 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>

              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() =>
                  setError("")
                }
                className="shrink-0 rounded px-1 text-red-500 hover:bg-red-100"
              >
                ×
              </button>
            </div>
          )}

          {selectedDocument ? (
            <div className="flex-1 p-8">
              <RichTextEditor
                key={
                  selectedDocument.id
                }
                document={
                  selectedDocument
                }
                currentUserId={
                  currentUserId
                }
                onDocumentUpdated={
                  handleDocumentUpdated
                }
              />
            </div>
          ) : (
            <EmptyState
              currentUserName={
                currentUser?.name
              }
              loading={
                loadingDocuments
              }
              onCreate={
                createDocument
              }
            />
          )}
        </section>
      </div>
    </main>
  );
}

type DocumentSectionProps = {
  title: string;
  documents: DocumentItem[];
  selectedDocumentId:
    | string
    | null;
  loading: boolean;
  showOwner?: boolean;
  onSelect: (
    documentId: string
  ) => void;
};

function DocumentSection({
  title,
  documents,
  selectedDocumentId,
  loading,
  showOwner = false,
  onSelect,
}: DocumentSectionProps) {
  return (
    <section>
      <h3 className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#98a2b3]">
        {title}
      </h3>

      {loading ? (
        <p className="px-2 py-3 text-sm text-[#98a2b3]">
          Loading...
        </p>
      ) : documents.length === 0 ? (
        <p className="px-2 py-3 text-sm text-[#98a2b3]">
          No documents
        </p>
      ) : (
        <div className="space-y-1">
          {documents.map(
            (document) => {
              const selected =
                document.id ===
                selectedDocumentId;

              return (
                <button
                  key={document.id}
                  type="button"
                  onClick={() =>
                    onSelect(
                      document.id
                    )
                  }
                  className={`w-full rounded-lg px-3 py-2.5 text-left transition ${
                    selected
                      ? "bg-[#eef2ff] text-[#243f9f]"
                      : "text-[#344054] hover:bg-[#f7f8fa]"
                  }`}
                >
                  <div className="truncate text-sm font-medium">
                    {document.title}
                  </div>

                  {showOwner && (
                    <div className="mt-0.5 truncate text-xs text-[#98a2b3]">
                      Shared by{" "}
                      {
                        document.owner
                          .name
                      }

                      {document.accessRole ===
                        "VIEWER" &&
                        " · Viewer"}

                      {document.accessRole ===
                        "EDITOR" &&
                        " · Editor"}
                    </div>
                  )}
                </button>
              );
            }
          )}
        </div>
      )}
    </section>
  );
}

type EmptyStateProps = {
  currentUserName?: string;
  loading: boolean;
  onCreate: () => void;
};

function EmptyState({
  currentUserName,
  loading,
  onCreate,
}: EmptyStateProps) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eef2ff] text-xl text-[#3157d5]">
          ✦
        </div>

        <h2 className="text-xl font-semibold text-[#172033]">
          {loading
            ? "Loading documents..."
            : "Create your first document"}
        </h2>

        {!loading && (
          <>
            <p className="mt-2 text-sm leading-6 text-[#667085]">
              {currentUserName
                ? `${currentUserName}, create or import a document to start writing and collaborating.`
                : "Create or import a document to start writing and collaborating."}
            </p>

            <button
              type="button"
              onClick={onCreate}
              className="mt-5 rounded-lg bg-[#3157d5] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2748bb]"
            >
              Create document
            </button>
          </>
        )}
      </div>
    </div>
  );
}