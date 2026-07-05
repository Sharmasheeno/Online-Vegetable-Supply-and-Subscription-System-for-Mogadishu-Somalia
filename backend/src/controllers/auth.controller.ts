import { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { PrismaClient, Role } from "@prisma/client";
import { z } from "zod";
import { isMailerConfigured, sendOTP } from "../utils/mailer";
import { AuthRequest } from "../middlewares/auth";
import { emitRealtimeEvent } from "../utils/realtime";

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || "supersecret_freshsupply_key";

const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.")
  .regex(/[!@#$%^&*]/, "Password must contain at least one symbol (!@#$%^&*).");

const registerSchema = z.object({
  phone: z.string().trim().min(7, "Phone number is required."),
  email: z.string().trim().email("Email must be valid.").optional().or(z.literal("")),
  password: strongPasswordSchema,
  role: z.enum(["ADMIN", "SUPPLIER", "RESTAURANT", "DELIVERY_AGENT"]).default("RESTAURANT"),
  businessName: z.string().trim().min(2, "Business name is required."),
  contactPerson: z.string().trim().optional(),
  warehouseLocation: z.string().trim().optional(),
  vehicleType: z.string().trim().optional(),
  licensePlate: z.string().trim().optional(),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Email or phone is required."),
  password: z.string().min(1, "Password is required."),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("A valid email is required."),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email("A valid email is required."),
  code: z.string().trim().length(6, "Code must be 6 digits."),
  newPassword: strongPasswordSchema,
});

const normalizeEmail = (email?: string) => {
  const value = email?.trim().toLowerCase();
  return value ? value : undefined;
};

const shouldAllowOtpPreview = () =>
  process.env.ALLOW_OTP_PREVIEW === "true" || process.env.NODE_ENV !== "production";

const createAuthToken = (id: string, role: Role) =>
  jwt.sign({ id, role }, JWT_SECRET, { expiresIn: "1d" });

export const register = async (req: Request, res: Response): Promise<void> => {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid registration payload." });
    return;
  }

  try {
    const { phone, password, role, businessName, contactPerson, warehouseLocation, vehicleType, licensePlate } =
      parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const passwordHash = await bcrypt.hash(password, 10);

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
    });

    if (existing) {
      res.status(400).json({ error: "User with this phone or email already exists." });
      return;
    }

    const verifiedRole =
      role === "ADMIN" || role === "SUPPLIER" || role === "DELIVERY_AGENT" ? role : "RESTAURANT";

    const newUser = await prisma.user.create({
      data: {
        phone,
        email,
        passwordHash,
        role: verifiedRole,
      },
    });

    if (verifiedRole === "RESTAURANT") {
      await prisma.restaurantProfile.create({
        data: {
          userId: newUser.id,
          businessName,
          contactPerson: contactPerson || "Primary contact",
          address: warehouseLocation || "Mogadishu, Somalia",
        },
      });
    }

    if (verifiedRole === "SUPPLIER") {
      await prisma.supplierProfile.create({
        data: {
          userId: newUser.id,
          businessName,
          warehouseLocation: warehouseLocation || "Mogadishu",
        },
      });
    }

    if (verifiedRole === "DELIVERY_AGENT") {
      await prisma.deliveryAgentProfile.create({
        data: {
          userId: newUser.id,
          vehicleType: vehicleType || "Motorcycle",
          licensePlate: licensePlate || null,
        },
      });
    }

    const token = createAuthToken(newUser.id, newUser.role);

    emitRealtimeEvent("user.created", {
      userId: newUser.id,
      role: newUser.role,
      email: newUser.email,
      phone: newUser.phone,
      businessName,
    });

    res.status(201).json({
      message: "User registered successfully.",
      token,
      user: { id: newUser.id, role: newUser.role, email: newUser.email },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error during registration." });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid login payload." });
    return;
  }

  try {
    const identifier = parsed.data.identifier.toLowerCase();
    const { password } = parsed.data;

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { phone: parsed.data.identifier.trim() }],
      },
    });

    if (!user?.passwordHash) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);

    if (!isMatch) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const token = createAuthToken(user.id, user.role);

    res.status(200).json({
      message: "Login successful.",
      token,
      user: { id: user.id, role: user.role, email: user.email },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error during login." });
  }
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  const parsed = forgotPasswordSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid email address." });
    return;
  }

  try {
    const email = normalizeEmail(parsed.data.email);
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      res.status(200).json({ message: "If that email exists, a code has been sent." });
      return;
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpVerification.create({
      data: {
        userId: user.id,
        code: otpCode,
        expiresAt,
      },
    });

    const mailConfigured = isMailerConfigured();
    const sent = mailConfigured ? await sendOTP(user.email!, otpCode) : false;

    if (sent) {
      res.status(200).json({ message: "OTP sent successfully to email." });
      return;
    }

    if (shouldAllowOtpPreview()) {
      res.status(200).json({
        message: mailConfigured
          ? "Email delivery failed, so a preview code was returned for local testing."
          : "SMTP is not configured. Use the preview code below for local testing.",
        previewCode: otpCode,
      });
      return;
    }

    res.status(500).json({ error: "Email service configuration issue prevented sending code." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error during OTP trigger." });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const parsed = resetPasswordSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid reset password payload." });
    return;
  }

  try {
    const email = normalizeEmail(parsed.data.email);
    const { code, newPassword } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      res.status(400).json({ error: "Invalid request." });
      return;
    }

    const validOTP = await prisma.otpVerification.findFirst({
      where: {
        userId: user.id,
        code,
        isUsed: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!validOTP) {
      res.status(400).json({ error: "Invalid or expired OTP code." });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction([
      prisma.otpVerification.update({
        where: { id: validOTP.id },
        data: { isUsed: true },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      }),
    ]);

    res.status(200).json({ message: "Password has been successfully reset." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error." });
  }
};

export const getCurrentUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        restaurantProfile: true,
        supplierProfile: true,
        deliveryProfile: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    res.json({
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.isVerified,
      profile: user.restaurantProfile ?? user.supplierProfile ?? user.deliveryProfile ?? null,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load user profile." });
  }
};

export const listUsers = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      include: {
        restaurantProfile: true,
        supplierProfile: true,
        deliveryProfile: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const payload = users.map((user) => {
      const profile = user.restaurantProfile ?? user.supplierProfile ?? user.deliveryProfile;
      const displayName =
        user.restaurantProfile?.businessName ??
        user.supplierProfile?.businessName ??
        (user.deliveryProfile ? `Delivery Agent (${user.deliveryProfile.vehicleType})` : user.email ?? user.phone);
      const location =
        user.restaurantProfile?.address ??
        user.supplierProfile?.warehouseLocation ??
        user.deliveryProfile?.licensePlate ??
        "Mogadishu";

      return {
        id: user.id,
        displayName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
        location,
        profile,
      };
    });

    res.json(payload);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load users." });
  }
};

const adminCreateUserSchema = z.object({
  phone: z.string().trim().min(7, "Phone number is required."),
  email: z.string().trim().email("Email must be valid.").optional().or(z.literal("")),
  password: strongPasswordSchema,
  role: z.enum(["ADMIN", "SUPPLIER", "RESTAURANT", "DELIVERY_AGENT"]),
  businessName: z.string().trim().min(2, "Business name is required."),
  contactPerson: z.string().trim().optional(),
  warehouseLocation: z.string().trim().optional(),
  vehicleType: z.string().trim().optional(),
  licensePlate: z.string().trim().optional(),
});

export const adminCreateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = adminCreateUserSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid user creation payload." });
    return;
  }

  try {
    const { phone, password, role, businessName, contactPerson, warehouseLocation, vehicleType, licensePlate } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const passwordHash = await bcrypt.hash(password, 10);

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
    });

    if (existing) {
      res.status(400).json({ error: "User with this phone or email already exists." });
      return;
    }

    const newUser = await prisma.user.create({
      data: {
        phone,
        email,
        passwordHash,
        role,
        isVerified: true,
      },
    });

    if (role === "RESTAURANT") {
      await prisma.restaurantProfile.create({
        data: {
          userId: newUser.id,
          businessName,
          contactPerson: contactPerson || "Primary contact",
          address: warehouseLocation || "Mogadishu, Somalia",
        },
      });
    }

    if (role === "SUPPLIER") {
      await prisma.supplierProfile.create({
        data: {
          userId: newUser.id,
          businessName,
          warehouseLocation: warehouseLocation || "Mogadishu",
        },
      });
    }

    if (role === "DELIVERY_AGENT") {
      await prisma.deliveryAgentProfile.create({
        data: {
          userId: newUser.id,
          vehicleType: vehicleType || "Motorcycle",
          licensePlate: licensePlate || null,
        },
      });
    }

    emitRealtimeEvent("user.created", {
      userId: newUser.id,
      role: newUser.role,
      email: newUser.email,
      phone: newUser.phone,
      businessName,
    });

    res.status(201).json({
      message: "User created successfully.",
      user: { id: newUser.id, role: newUser.role, email: newUser.email },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error during user creation." });
  }
};

/* ── Update User ─────────────────────────────────────────── */
const updateUserSchema = z.object({
  role: z.enum(["ADMIN", "SUPPLIER", "RESTAURANT", "DELIVERY_AGENT"]).optional(),
  phone: z.string().trim().min(7).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  businessName: z.string().trim().min(2).optional(),
  warehouseLocation: z.string().trim().optional(),
  isVerified: z.boolean().optional(),
});

export const updateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  const id = req.params.id as string;
  const parsed = updateUserSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid update payload." });
    return;
  }

  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    const { role, phone, email, businessName, warehouseLocation, isVerified } = parsed.data;

    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        ...(role !== undefined && { role }),
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email: email === "" ? null : email.toLowerCase() }),
        ...(isVerified !== undefined && { isVerified }),
      },
    });

    // Update the relevant profile business name / location
    if (businessName || warehouseLocation) {
      const targetRole = role ?? user.role;
      if (targetRole === "SUPPLIER") {
        await prisma.supplierProfile.updateMany({
          where: { userId: id },
          data: {
            ...(businessName && { businessName }),
            ...(warehouseLocation && { warehouseLocation }),
          },
        });
      } else if (targetRole === "RESTAURANT") {
        await prisma.restaurantProfile.updateMany({
          where: { userId: id },
          data: {
            ...(businessName && { businessName }),
            ...(warehouseLocation && { address: warehouseLocation }),
          },
        });
      }
    }

    emitRealtimeEvent("user.updated", { userId: updatedUser.id, role: updatedUser.role });

    res.json({ message: "User updated successfully.", user: { id: updatedUser.id, role: updatedUser.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update user." });
  }
};

/* ── Delete User ─────────────────────────────────────────── */
export const deleteUser = async (req: AuthRequest, res: Response): Promise<void> => {
  const id = req.params.id as string;

  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    // Prevent self-deletion
    if (req.user?.id === id) {
      res.status(400).json({ error: "You cannot delete your own account." });
      return;
    }

    // Delete associated profiles first (cascade handled by Prisma if not set)
    await prisma.supplierProfile.deleteMany({ where: { userId: id } });
    await prisma.restaurantProfile.deleteMany({ where: { userId: id } });
    await prisma.deliveryAgentProfile.deleteMany({ where: { userId: id } });

    await prisma.user.delete({ where: { id } });

    emitRealtimeEvent("user.deleted", { userId: id });

    res.json({ message: "User deleted successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete user." });
  }
};

/* ── Supplier: Manage Restaurant users ──────────────────────────────── */

export const supplierListRestaurants = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const supplierProfile = await prisma.supplierProfile.findUnique({ where: { userId: req.user!.id } });
    if (!supplierProfile) {
      res.status(404).json({ error: "Supplier profile not found." });
      return;
    }

    const users = await prisma.user.findMany({
      where: { 
        role: "RESTAURANT",
        restaurantProfile: {
          assignedSupplierId: supplierProfile.id
        }
      },
      include: { restaurantProfile: true },
      orderBy: { createdAt: "desc" },
    });
    const payload = users.map((user) => ({
      id: user.id,
      displayName: user.restaurantProfile?.businessName ?? user.email ?? user.phone,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      location: user.restaurantProfile?.address ?? "Mogadishu",
    }));
    res.json(payload);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load restaurant users." });
  }
};

const supplierCreateRestaurantSchema = z.object({
  phone: z.string().trim().min(7, "Phone number is required."),
  email: z.string().trim().email("Email must be valid.").optional().or(z.literal("")),
  password: strongPasswordSchema,
  businessName: z.string().trim().min(2, "Business name is required."),
  contactPerson: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

export const supplierCreateRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = supplierCreateRestaurantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid payload." });
    return;
  }
  try {
    const { phone, password, businessName, contactPerson, address } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const passwordHash = await bcrypt.hash(password, 10);

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
    });
    if (existing) {
      res.status(400).json({ error: "User with this phone or email already exists." });
      return;
    }

    const newUser = await prisma.user.create({
      data: { phone, email, passwordHash, role: "RESTAURANT", isVerified: true },
    });

    const supplierProfile = await prisma.supplierProfile.findUnique({
      where: { userId: req.user!.id }
    });

    await prisma.restaurantProfile.create({
      data: {
        userId: newUser.id,
        businessName,
        contactPerson: contactPerson || "Primary contact",
        address: address || "Mogadishu, Somalia",
        assignedSupplierId: supplierProfile?.id,
      },
    });

    emitRealtimeEvent("user.created", { userId: newUser.id, role: "RESTAURANT", email: newUser.email, phone: newUser.phone, businessName });

    res.status(201).json({ message: "Restaurant user created successfully.", user: { id: newUser.id, role: newUser.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error during restaurant user creation." });
  }
};

const supplierUpdateRestaurantSchema = z.object({
  phone: z.string().trim().min(7).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  businessName: z.string().trim().min(2).optional(),
  address: z.string().trim().optional(),
  isVerified: z.boolean().optional(),
});

export const supplierUpdateRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  const id = req.params.id as string;
  const parsed = supplierUpdateRestaurantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid update payload." });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== "RESTAURANT") {
      res.status(404).json({ error: "Restaurant user not found." });
      return;
    }
    const { phone, email, businessName, address, isVerified } = parsed.data;
    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email: email === "" ? null : email.toLowerCase() }),
        ...(isVerified !== undefined && { isVerified }),
      },
    });
    if (businessName || address) {
      await prisma.restaurantProfile.updateMany({
        where: { userId: id },
        data: {
          ...(businessName && { businessName }),
          ...(address && { address }),
        },
      });
    }
    emitRealtimeEvent("user.updated", { userId: updatedUser.id, role: updatedUser.role });
    res.json({ message: "Restaurant user updated successfully.", user: { id: updatedUser.id } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update restaurant user." });
  }
};

export const supplierDeleteRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
  const id = req.params.id as string;
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== "RESTAURANT") {
      res.status(404).json({ error: "Restaurant user not found." });
      return;
    }
    await prisma.restaurantProfile.deleteMany({ where: { userId: id } });
    await prisma.user.delete({ where: { id } });
    emitRealtimeEvent("user.deleted", { userId: id });
    res.json({ message: "Restaurant user deleted successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete restaurant user." });
  }
};

/* ── Restaurant: Manage Delivery Agent users ────────────────────────── */

export const restaurantListAgents = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      where: { role: "DELIVERY_AGENT" },
      include: { deliveryProfile: true },
      orderBy: { createdAt: "desc" },
    });
    const payload = users.map((user) => ({
      id: user.id,
      displayName: `Delivery Agent (${user.deliveryProfile?.vehicleType ?? "Motorcycle"})`,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      location: user.deliveryProfile?.licensePlate ?? "No plate",
      vehicleType: user.deliveryProfile?.vehicleType,
      licensePlate: user.deliveryProfile?.licensePlate,
    }));
    res.json(payload);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load delivery agent users." });
  }
};

const restaurantCreateAgentSchema = z.object({
  phone: z.string().trim().min(7, "Phone number is required."),
  email: z.string().trim().email("Email must be valid.").optional().or(z.literal("")),
  password: strongPasswordSchema,
  businessName: z.string().trim().min(2, "Agent name is required."),
  vehicleType: z.string().trim().optional(),
  licensePlate: z.string().trim().optional(),
});

export const restaurantCreateAgent = async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = restaurantCreateAgentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid payload." });
    return;
  }
  try {
    const { phone, password, businessName, vehicleType, licensePlate } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const passwordHash = await bcrypt.hash(password, 10);

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
    });
    if (existing) {
      res.status(400).json({ error: "User with this phone or email already exists." });
      return;
    }

    const newUser = await prisma.user.create({
      data: { phone, email, passwordHash, role: "DELIVERY_AGENT", isVerified: true },
    });
    await prisma.deliveryAgentProfile.create({
      data: {
        userId: newUser.id,
        vehicleType: vehicleType || "Motorcycle",
        licensePlate: licensePlate || null,
      },
    });

    emitRealtimeEvent("user.created", { userId: newUser.id, role: "DELIVERY_AGENT", email: newUser.email, phone: newUser.phone, businessName });

    res.status(201).json({ message: "Delivery agent created successfully.", user: { id: newUser.id, role: newUser.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error during delivery agent creation." });
  }
};

const restaurantUpdateAgentSchema = z.object({
  phone: z.string().trim().min(7).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  vehicleType: z.string().trim().optional(),
  licensePlate: z.string().trim().optional(),
  isVerified: z.boolean().optional(),
});

export const restaurantUpdateAgent = async (req: AuthRequest, res: Response): Promise<void> => {
  const id = req.params.id as string;
  const parsed = restaurantUpdateAgentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid update payload." });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== "DELIVERY_AGENT") {
      res.status(404).json({ error: "Delivery agent not found." });
      return;
    }
    const { phone, email, vehicleType, licensePlate, isVerified } = parsed.data;
    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email: email === "" ? null : email.toLowerCase() }),
        ...(isVerified !== undefined && { isVerified }),
      },
    });
    if (vehicleType || licensePlate !== undefined) {
      await prisma.deliveryAgentProfile.updateMany({
        where: { userId: id },
        data: {
          ...(vehicleType && { vehicleType }),
          ...(licensePlate !== undefined && { licensePlate }),
        },
      });
    }
    emitRealtimeEvent("user.updated", { userId: updatedUser.id, role: updatedUser.role });
    res.json({ message: "Delivery agent updated successfully.", user: { id: updatedUser.id } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update delivery agent." });
  }
};

export const restaurantDeleteAgent = async (req: AuthRequest, res: Response): Promise<void> => {
  const id = req.params.id as string;
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== "DELIVERY_AGENT") {
      res.status(404).json({ error: "Delivery agent not found." });
      return;
    }
    await prisma.deliveryAgentProfile.deleteMany({ where: { userId: id } });
    await prisma.user.delete({ where: { id } });
    emitRealtimeEvent("user.deleted", { userId: id });
    res.json({ message: "Delivery agent deleted successfully." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete delivery agent." });
  }
};

