import {
  NextRequest,
  NextResponse,
} from "next/server";

import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest
) {
  try {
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

    const [ownedRows, sharedRows] =
      await Promise.all([
        prisma.document.findMany({
          where: {
            ownerId: userId,
          },

          orderBy: {
            updatedAt: "desc",
          },

          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        }),

        prisma.document.findMany({
          where: {
            shares: {
              some: {
                userId,
              },
            },

            NOT: {
              ownerId: userId,
            },
          },

          orderBy: {
            updatedAt: "desc",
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
              where: {
                userId,
              },

              select: {
                role: true,
              },
            },
          },
        }),
      ]);

    const owned = ownedRows.map(
      (document) => ({
        ...document,
        accessRole: "OWNER" as const,
      })
    );

    const shared = sharedRows.map(
      ({ shares, ...document }) => ({
        ...document,

        accessRole:
          shares[0]?.role ??
          ("VIEWER" as const),
      })
    );

    return NextResponse.json({
      owned,
      shared,
    });
  } catch (error) {
    console.error(
      "Failed to load documents:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Unable to load documents.",
      },
      {
        status: 500,
      }
    );
  }
}

export async function POST(
  request: NextRequest
) {
  try {
    const body = await request.json();

    const userId =
      typeof body.userId === "string"
        ? body.userId.trim()
        : "";

    const requestedTitle =
      typeof body.title === "string"
        ? body.title.trim()
        : "";

    const content =
      typeof body.content === "string"
        ? body.content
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

    const user =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,
        },
      });

    if (!user) {
      return NextResponse.json(
        {
          error: "User not found.",
        },
        {
          status: 404,
        }
      );
    }

    const document =
      await prisma.document.create({
        data: {
          title:
            requestedTitle ||
            "Untitled document",

          content,
          ownerId: userId,
        },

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

    return NextResponse.json(
      {
        ...document,
        accessRole: "OWNER",
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error(
      "Failed to create document:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Unable to create document.",
      },
      {
        status: 500,
      }
    );
  }
}