import {
  NextRequest,
  NextResponse,
} from "next/server";

import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

async function getDocument(
  id: string
) {
  return prisma.document.findUnique({
    where: {
      id,
    },

    include: {
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },

      shares: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } =
      await context.params;

    const userId =
      request.nextUrl.searchParams.get(
        "userId"
      );

    if (!userId) {
      return NextResponse.json(
        {
          error: "userId is required.",
        },
        {
          status: 400,
        }
      );
    }

    const document =
      await getDocument(id);

    if (!document) {
      return NextResponse.json(
        {
          error:
            "Document not found.",
        },
        {
          status: 404,
        }
      );
    }

    const isOwner =
      document.ownerId === userId;

    const share =
      document.shares.find(
        (item) =>
          item.userId === userId
      );

    if (!isOwner && !share) {
      return NextResponse.json(
        {
          error:
            "Document not found or access denied.",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json({
      ...document,

      accessRole: isOwner
        ? "OWNER"
        : share?.role,
    });
  } catch (error) {
    console.error(
      "Failed to load document:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Unable to load document.",
      },
      {
        status: 500,
      }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } =
      await context.params;

    const body = await request.json();

    const userId =
      typeof body.userId === "string"
        ? body.userId.trim()
        : "";

    if (!userId) {
      return NextResponse.json(
        {
          error: "userId is required.",
        },
        {
          status: 400,
        }
      );
    }

    const existingDocument =
      await getDocument(id);

    if (!existingDocument) {
      return NextResponse.json(
        {
          error:
            "Document not found.",
        },
        {
          status: 404,
        }
      );
    }

    const isOwner =
      existingDocument.ownerId ===
      userId;

    const share =
      existingDocument.shares.find(
        (item) =>
          item.userId === userId
      );

    if (!isOwner && !share) {
      return NextResponse.json(
        {
          error:
            "Document not found or access denied.",
        },
        {
          status: 404,
        }
      );
    }

    if (
      !isOwner &&
      share?.role !== "EDITOR"
    ) {
      return NextResponse.json(
        {
          error:
            "You have view-only access to this document.",
        },
        {
          status: 403,
        }
      );
    }

    const data: {
      title?: string;
      content?: string;
    } = {};

    if (
      typeof body.title === "string"
    ) {
      const title =
        body.title.trim();

      if (!title) {
        return NextResponse.json(
          {
            error:
              "Document title cannot be empty.",
          },
          {
            status: 400,
          }
        );
      }

      data.title = title;
    }

    if (
      typeof body.content === "string"
    ) {
      data.content =
        body.content;
    }

    if (
      Object.keys(data).length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "No document changes were provided.",
        },
        {
          status: 400,
        }
      );
    }

    const updatedDocument =
      await prisma.document.update({
        where: {
          id,
        },

        data,

        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

    return NextResponse.json({
      ...updatedDocument,

      accessRole: isOwner
        ? "OWNER"
        : "EDITOR",
    });
  } catch (error) {
    console.error(
      "Failed to update document:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Unable to update document.",
      },
      {
        status: 500,
      }
    );
  }
}