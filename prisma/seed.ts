import { prisma } from "../src/lib/prisma";
import { generateLoginIdentifier, defaultPasswordFor, hashPassword } from "../src/lib/players";

async function main() {
  const roster = [
    { firstName: "John", lastName: "Smith", jerseyNumber: 12, classYear: "So", position: "OF" },
    { firstName: "Mike", lastName: "Smith", jerseyNumber: 34, classYear: "Jr", position: "SS" },
    { firstName: "Alex", lastName: "Johnson", jerseyNumber: 7, classYear: "Fr", position: "C" },
  ];

  for (const p of roster) {
    const loginIdentifier = await generateLoginIdentifier(p.lastName, p.jerseyNumber);
    const passwordHash = await hashPassword(defaultPasswordFor(p.lastName));

    await prisma.player.upsert({
      where: { loginIdentifier },
      update: {},
      create: { ...p, loginIdentifier, passwordHash },
    });
  }

  console.log("Seeded roster. Admin password is set via ADMIN_PASSWORD in .env.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
