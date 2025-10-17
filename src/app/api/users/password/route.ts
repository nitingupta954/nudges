import { prisma } from "@/server/db/prisma";
import { hashPassword, verifyPassword } from "@/server/auth/session";
import { ValidationError } from "@/server/http/errors";
import { authedRoute, parseBody } from "@/server/http/route";
import { ChangePasswordSchema } from "@/server/http/validation";

export const PUT = authedRoute("AUTH", async (req, user) => {
  const { currentPassword, newPassword } = await parseBody(req, ChangePasswordSchema);
  const { password } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { password: true } });
  // 400, not 401: the session is fine, and a 401 would sign the user out
  if (!(await verifyPassword(currentPassword, password))) throw new ValidationError("Current password is incorrect");
  await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(newPassword) } });
  return { success: true, message: "Password changed successfully" };
}, { allowPending: true });
export const POST = PUT;
