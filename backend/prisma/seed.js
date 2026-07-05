const { PrismaClient, Role } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

async function main() {
  console.log("Starting DB Seed for FreshSupply Mogadishu...");

  const adminPassword = await bcrypt.hash("Admin@Fresh2025!", 10);
  const supplierPassword = await bcrypt.hash("Supply#Mog2025", 10);

  const admin = await prisma.user.upsert({
    where: { phone: "0610000001" },
    update: {
      email: "admin@freshsupply.so",
      passwordHash: adminPassword,
      role: Role.ADMIN,
      isVerified: true,
    },
    create: {
      email: "admin@freshsupply.so",
      phone: "0610000001",
      passwordHash: adminPassword,
      role: Role.ADMIN,
      isVerified: true,
    },
  });

  const supplier = await prisma.user.upsert({
    where: { phone: "0610000002" },
    update: {
      email: "supplier@freshsupply.so",
      passwordHash: supplierPassword,
      role: Role.SUPPLIER,
      isVerified: true,
    },
    create: {
      email: "supplier@freshsupply.so",
      phone: "0610000002",
      passwordHash: supplierPassword,
      role: Role.SUPPLIER,
      isVerified: true,
    },
  });

  const supplierProfile = await prisma.supplierProfile.upsert({
    where: { userId: supplier.id },
    update: {
      businessName: "Somali Agri Imports Ltd",
      warehouseLocation: "Bakaara Market Zone B",
    },
    create: {
      userId: supplier.id,
      businessName: "Somali Agri Imports Ltd",
      warehouseLocation: "Bakaara Market Zone B",
    },
  });



  const restaurantPassword = await bcrypt.hash("Rest#Mog2025!", 10);
  const agentPassword = await bcrypt.hash("Agent#Mog2025!", 10);

  const restaurant = await prisma.user.upsert({
    where: { phone: "0610000003" },
    update: {
      email: "restaurant@freshsupply.so",
      passwordHash: restaurantPassword,
      role: Role.RESTAURANT,
      isVerified: true,
    },
    create: {
      email: "restaurant@freshsupply.so",
      phone: "0610000003",
      passwordHash: restaurantPassword,
      role: Role.RESTAURANT,
      isVerified: true,
    },
  });

  await prisma.restaurantProfile.upsert({
    where: { userId: restaurant.id },
    update: {
      businessName: "Al-Barakaat Restaurant",
      address: "Hodan District, Mogadishu",
      contactPerson: "Primary Contact",
    },
    create: {
      userId: restaurant.id,
      businessName: "Al-Barakaat Restaurant",
      address: "Hodan District, Mogadishu",
      contactPerson: "Primary Contact",
    },
  });

  const agent = await prisma.user.upsert({
    where: { phone: "0610000004" },
    update: {
      email: "agent@freshsupply.so",
      passwordHash: agentPassword,
      role: Role.DELIVERY_AGENT,
      isVerified: true,
    },
    create: {
      email: "agent@freshsupply.so",
      phone: "0610000004",
      passwordHash: agentPassword,
      role: Role.DELIVERY_AGENT,
      isVerified: true,
    },
  });

  await prisma.deliveryAgentProfile.upsert({
    where: { userId: agent.id },
    update: {
      vehicleType: "Motorcycle",
      licensePlate: "MOG-001",
      isAvailable: true,
    },
    create: {
      userId: agent.id,
      vehicleType: "Motorcycle",
      licensePlate: "MOG-001",
      isAvailable: true,
    },
  });

  const categories = await Promise.all(
    [
      {
        name: "Leafy Greens",
        description: "High-turnover fresh greens for daily restaurant prep.",
      },
      {
        name: "Root Vegetables",
        description: "Durable staples suitable for weekly batching.",
      },
      {
        name: "Herbs",
        description: "Flavor herbs and garnish bundles for kitchen use.",
      },
      {
        name: "Fruiting Vegetables",
        description: "Daily-market vegetables for sauces, salads, and stews.",
      },
    ].map((category) =>
      prisma.category.upsert({
        where: { name: category.name },
        update: { description: category.description },
        create: category,
      }),
    ),
  );

  const categoryMap = new Map(categories.map((category) => [category.name, category.id]));

  console.log("Database seeded successfully with roles:");
  console.log({
    Admin: admin.email,
    Supplier: supplier.email,
    Restaurant: restaurant.email,
    DeliveryAgent: agent.email,
    Categories: categories.length,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
