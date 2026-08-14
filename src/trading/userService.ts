import { db } from "@/db";
import { userProfiles, users } from "@/db/schema";
import { eq } from "drizzle-orm";

export const DEFAULT_TELEGRAM_ID = "only_korean_default";

/**
 * The system is designed for a single primary user (Only_Korean) but the
 * schema supports multiple users. This helper gets-or-creates the default
 * profile so dashboard/API routes always have a valid user to operate on.
 */
export async function getOrCreateDefaultUser() {
  const existing = await db.select().from(users).where(eq(users.telegramId, DEFAULT_TELEGRAM_ID));
  if (existing.length > 0) return existing[0];

  const [created] = await db
    .insert(users)
    .values({ telegramId: DEFAULT_TELEGRAM_ID, username: "only_korean", role: "ADMIN" })
    .returning();

  await db.insert(userProfiles).values({
    userId: created.id,
    preferredName: "Only_Korean",
    experienceLevel: "intermediate",
    tradingStrategy: "ICT",
    markets: ["XAUUSD", "EURUSD", "Forex"],
    favoriteSymbols: ["XAUUSD", "EURUSD"],
    preferredSessions: ["LONDON", "NEW_YORK"],
    preferredTimeframes: ["M5", "M15", "H1"],
    riskPerTrade: "1.0",
    maxDailyLoss: "3.0",
    maxTradesPerDay: 5,
    maxConsecutiveLosses: 3,
    accountBalance: "1000",
    baseCurrency: "USD",
    tradingGoals: "ICT/SMC asosida barqaror, intizomli va risklarni boshqargan holda trading qilishni o'rganish.",
  });

  return created;
}

export async function getUserByTelegramId(telegramId: string) {
  const existing = await db.select().from(users).where(eq(users.telegramId, telegramId));
  return existing[0] ?? null;
}

/**
 * Resolves the Telegram sender to a user row. If ADMIN_TELEGRAM_ID matches
 * the sender (or is unset), the personal "Only_Korean" profile is used and
 * bound to this Telegram id on first contact. Otherwise a lightweight
 * secondary user is created so the architecture supports multiple users in
 * the future without any code changes.
 */
export async function resolveTelegramUser(telegramId: string, username?: string) {
  const existing = await getUserByTelegramId(telegramId);
  if (existing) return existing;

  const adminId = process.env.ADMIN_TELEGRAM_ID;
  const isAdmin = !adminId || adminId === telegramId;

  if (isAdmin) {
    const defaultUser = await getOrCreateDefaultUser();
    if (defaultUser.telegramId === DEFAULT_TELEGRAM_ID) {
      const [updated] = await db
        .update(users)
        .set({ telegramId, username: username ?? defaultUser.username, updatedAt: new Date() })
        .where(eq(users.id, defaultUser.id))
        .returning();
      return updated;
    }
    return defaultUser;
  }

  const [created] = await db
    .insert(users)
    .values({ telegramId, username: username ?? `user_${telegramId}`, role: "USER" })
    .returning();
  await db.insert(userProfiles).values({
    userId: created.id,
    preferredName: username ?? "Trader",
    tradingStrategy: "ICT",
    markets: [],
    riskPerTrade: "1.0",
    maxDailyLoss: "3.0",
    maxTradesPerDay: 5,
    maxConsecutiveLosses: 3,
    accountBalance: "0",
  });
  return created;
}

export async function getProfile(userId: number) {
  const rows = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  return rows[0] ?? null;
}
