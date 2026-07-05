import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Persist a notification in the database for a specific user.
 * Called alongside emitRealtimeEvent() so users see the notification
 * in the bell panel even if they weren't connected at that moment.
 */
export async function createNotification(
  userId: string,
  title: string,
  message: string,
): Promise<void> {
  try {
    await prisma.notification.create({
      data: { userId, title, message },
    });
  } catch (err) {
    // Non-critical — don't crash the request if notification write fails
    console.error("[notification] Failed to persist notification:", err);
  }
}
