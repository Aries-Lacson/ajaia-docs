export type User = {
  id: string;
  name: string;
  email: string;
};

export type ShareRole =
  | "OWNER"
  | "EDITOR"
  | "VIEWER";

export type DocumentOwner = {
  id: string;
  name: string;
  email: string;
};

export type DocumentItem = {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner: DocumentOwner;
  accessRole?: ShareRole;
};

export type DocumentCollection = {
  owned: DocumentItem[];
  shared: DocumentItem[];
};