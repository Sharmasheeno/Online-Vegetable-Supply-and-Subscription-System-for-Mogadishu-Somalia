const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;

async function main() {
  const args = process.argv.slice(2);
  const params = {};

  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].substring(2);
      const value = args[i + 1];
      if (value && !value.startsWith('--')) {
        params[key] = value;
        i++;
      } else {
        params[key] = true;
      }
    }
  }

  if (params.help || !params.phone || !params.password || !params.role || !params.businessName) {
    console.log(`
Usage: node create-user.js --phone <phone> --password <password> --role <role> --businessName <name> [--email <email>]

Required flags:
  --phone          User phone number (e.g. 0610000010)
  --password       Strong password (min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 symbol)
  --role           User role (ADMIN, SUPPLIER, RESTAURANT, DELIVERY_AGENT)
  --businessName   Name of the business or agent

Optional flags:
  --email          User email
  --contactPerson  Contact person name
  --warehouse      Warehouse location or address
  --vehicle        Vehicle type (for delivery agents)
  --licensePlate   License plate (for delivery agents)
    `);
    process.exit(0);
  }

  if (!strongPasswordRegex.test(params.password)) {
    console.error("Error: Password does not meet strength requirements.");
    console.error("Must be ≥ 8 chars, with at least 1 uppercase, 1 lowercase, 1 digit, 1 symbol (!@#$%^&*).");
    process.exit(1);
  }

  const validRoles = ["ADMIN", "SUPPLIER", "RESTAURANT", "DELIVERY_AGENT"];
  if (!validRoles.includes(params.role)) {
    console.error(`Error: Role must be one of: ${validRoles.join(", ")}`);
    process.exit(1);
  }

  try {
    const passwordHash = await bcrypt.hash(params.password, 10);
    const email = params.email ? params.email.trim().toLowerCase() : null;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone: params.phone }, ...(email ? [{ email }] : [])] },
    });

    if (existing) {
      console.error("Error: User with this phone or email already exists.");
      process.exit(1);
    }

    const newUser = await prisma.user.create({
      data: {
        phone: params.phone,
        email,
        passwordHash,
        role: params.role,
        isVerified: true,
      },
    });

    if (params.role === "RESTAURANT") {
      await prisma.restaurantProfile.create({
        data: {
          userId: newUser.id,
          businessName: params.businessName,
          contactPerson: params.contactPerson || "Primary contact",
          address: params.warehouse || "Mogadishu, Somalia",
        },
      });
    }

    if (params.role === "SUPPLIER") {
      await prisma.supplierProfile.create({
        data: {
          userId: newUser.id,
          businessName: params.businessName,
          warehouseLocation: params.warehouse || "Mogadishu",
        },
      });
    }

    if (params.role === "DELIVERY_AGENT") {
      await prisma.deliveryAgentProfile.create({
        data: {
          userId: newUser.id,
          vehicleType: params.vehicle || "Motorcycle",
          licensePlate: params.licensePlate || null,
        },
      });
    }

    console.log(`Successfully created user:`);
    console.log(`- ID: ${newUser.id}`);
    console.log(`- Role: ${newUser.role}`);
    console.log(`- Phone: ${newUser.phone}`);
    if (newUser.email) console.log(`- Email: ${newUser.email}`);
  } catch (error) {
    console.error("Failed to create user:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
