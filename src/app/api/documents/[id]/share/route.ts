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

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const ownerId =
      typeof body.ownerId === "string"
        ? body.ownerId.trim()
        : "";

    const userId =
      typeof body.userId === "string"
        ? body.userId.trim()
        : "";

    const role =
      body.role === "VIEWER"
        ? "VIEWER"
        : body.role === "EDITOR"
          ? "EDITOR"
          : null;

    if (!ownerId || !userId) {
      return NextResponse.json(
        {
          error: "ownerId and userId are required.",
        },
        {
          status: 400,
        }
      );
    }

    if (!role) {
      return NextResponse.json(
        {
          error: "role must be VIEWER or EDITOR.",
        },
        {
          status: 400,
        }
      );
    }

    if (ownerId === userId) {
      return NextResponse.json(
        {
          error: "A document owner already has access.",
        },
        {
          status: 400,
        }
      );
    }

    const document =
      await prisma.document.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          ownerId: true,
        },
      });

    if (!document) {
      return NextResponse.json(
        {
          error: "Document not found.",
        },
        {
          status: 404,
        }
      );
    }

    if (document.ownerId !== ownerId) {
      return NextResponse.json(
        {
          error:
            "Only the document owner can share this document.",
        },
        {
          status: 403,
        }
      );
    }

    const recipient =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
        },
      });

    if (!recipient) {
      return NextResponse.json(
        {
          error: "Recipient user not found.",
        },
        {
          status: 404,
        }
      );
    }

    const existingShare =
      await prisma.documentShare.findUnique({
        where: {
          documentId_userId: {
            documentId: id,
            userId,
          },
        },
      });

    if (existingShare) {
      return NextResponse.json(
        {
          error:
            "Document is already shared with this user.",
        },
        {
          status: 409,
        }
      );
    }

    const share =
      await prisma.documentShare.create({
        data: {
          documentId: id,
          userId,
          role,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

    return NextResponse.json(
      share,
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error(
      "Failed to share document:",
      error
    );

    return NextResponse.json(
      {
        error: "Unable to share document.",
      },
      {
        status: 500,
      }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const ownerId =
      typeof body.ownerId === "string"
        ? body.ownerId.trim()
        : "";

    const userId =
      typeof body.userId === "string"
        ? body.userId.trim()
        : "";

    if (!ownerId || !userId) {
      return NextResponse.json(
        {
          error: "ownerId and userId are required.",
        },
        {
          status: 400,
        }
      );
    }

    const document =
      await prisma.document.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          ownerId: true,
        },
      });

    if (!document) {
      return NextResponse.json(
        {
          error: "Document not found.",
        },
        {
          status: 404,
        }
      );
    }

    if (document.ownerId !== ownerId) {
      return NextResponse.json(
        {
          error:
            "Only the document owner can revoke access.",
        },
        {
          status: 403,
        }
      );
    }

    const existingShare =
      await prisma.documentShare.findUnique({
        where: {
          documentId_userId: {
            documentId: id,
            userId,
          },
        },
      });

    if (!existingShare) {
      return NextResponse.json(
        {
          error:
            "This user does not currently have shared access.",
        },
        {
          status: 404,
        }
      );
    }

    await prisma.documentShare.delete({
      where: {
        documentId_userId: {
          documentId: id,
          userId,
        },
      },
    });

    return NextResponse.json({
      success: true,
      userId,
    });
  } catch (error) {
    console.error(
      "Failed to revoke document access:",
      error
    );

    return NextResponse.json(
      {
        error: "Unable to revoke document access.",
      },
      {
        status: 500,
      }
    );
  }
}