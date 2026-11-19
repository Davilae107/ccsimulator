"use server";

import { z } from "zod";
import { markNotificationsRead } from "@/lib/services/player";
import { getCurrentUser } from "@/lib/session";

export async function markNotificationsReadAction(ids: string[]) {
  const user = await getCurrentUser();
  if (!user) return;
  const parsed = z.array(z.string().max(64)).max(50).safeParse(ids);
  if (!parsed.success) return;
  await markNotificationsRead(user.id, parsed.data);
}
