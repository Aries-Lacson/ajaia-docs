export type User = {
  id: string;
  name: string;
  email: string;
};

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
};

export type DocumentCollection = {
  owned: DocumentItem[];
  shared: DocumentItem[];
};