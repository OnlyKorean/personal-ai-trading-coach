import { NextResponse } from "next/server";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { getTopMistakesForUser } from "@/analytics/statsService";
import { db } from "@/db";
import { lessons } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getOrCreateDefaultUser();
  const mistakes = await getTopMistakesForUser(user.id, 50);
  const lessonRows = await db.select().from(lessons).where(eq(lessons.userId, user.id)).orderBy(desc(lessons.createdAt)).limit(50);
  return NextResponse.json({ mistakes, lessons: lessonRows });
}
