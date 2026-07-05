/**
 * Creates the two default system users (Admin + Supplier).
 * Safe to run multiple times — upsert keeps existing data intact.
 *
 * Usage (from the backend/ folder):
 *   node scripts/create-default-users.js
 *   npm run create-default-users
 *
 * Requires: DATABASE_URL in .env (or already in environment)
 */

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const DEFAULT_USERS = [
  {
    phone: '0610000001',
    email: 'admin@freshsupply.so',
    password: 'Admin@Fresh2025!',
    role: 'ADMIN',
  },
  {
    phone: '0610000002',
    email: 'supplier@freshsupply.so',
    password: 'Supply#Mog2025',
    role: 'SUPPLIER',
    supplierProfile: {
      businessName: 'Somali Agri Imports Ltd',
      warehouseLocation: 'Bakaara Market Zone B',
    },
  },
];

async function main() {
  console.log('\n======================================');
  console.log('  FreshSupply — Create Default Users');
  console.log('======================================\n');

  // Verify DB connection before doing any work
  try {
    await prisma.$connect();
    console.log('[OK] Database connected\n');
  } catch (err) {
    console.error('[FAIL] Cannot connect to database.');
    console.error('       Check DATABASE_URL in your .env file.');
    console.error('       Error:', err.message);
    process.exit(1);
  }

  const created = [];

  for (const u of DEFAULT_USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone: u.phone }, { email: u.email }] },
    });

    const user = await prisma.user.upsert({
      where: { phone: u.phone },
      update: {
        email: u.email,
        passwordHash,
        role: u.role,
        isVerified: true,
      },
      create: {
        phone: u.phone,
        email: u.email,
        passwordHash,
        role: u.role,
        isVerified: true,
      },
    });

    if (u.role === 'SUPPLIER' && u.supplierProfile) {
      await prisma.supplierProfile.upsert({
        where: { userId: user.id },
        update: u.supplierProfile,
        create: { userId: user.id, ...u.supplierProfile },
      });
    }

    const status = existing ? 'updated' : 'created';
    console.log(`[${status.toUpperCase()}] ${u.role} — ${u.email}`);
    created.push({ role: u.role, email: u.email, password: u.password, status });
  }

  console.log('\n--------------------------------------');
  console.log('  Login Credentials');
  console.log('--------------------------------------');
  for (const u of created) {
    console.log(`\n  Role    : ${u.role}`);
    console.log(`  Email   : ${u.email}`);
    console.log(`  Password: ${u.password}`);
  }
  console.log('\n--------------------------------------');
  console.log('  All default users are ready.');
  console.log('======================================\n');
}

main()
  .catch((err) => {
    console.error('\n[FAIL] Script failed:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
