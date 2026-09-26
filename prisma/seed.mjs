import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const users = [
  {
    name: "Aries Lacson",
    email: "aries@example.com",
  },
  {
    name: "Maya Chen",
    email: "maya@example.com",
  },
  {
    name: "Daniel Kim",
    email: "daniel@example.com",
  },
];

async function main() {
  for (const user of users) {
    await prisma.user.upsert({
      where: {
        email: user.email,
      },
      update: {
        name: user.name,
      },
      create: user,
    });
  }

  console.log("Seeded demo users.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });