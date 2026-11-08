"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { fields, run, UserError, type ActionResult } from "@/src/lib/action";
import { prisma } from "@/src/lib/db";
import { appUrl, sendEmail } from "@/src/lib/email";
import { communityTarget, platformTarget, track } from "@/src/lib/meta/capi";
import { communitySlugFromPath } from "@/src/lib/meta/events";
import { rateLimit } from "@/src/lib/rate-limit";
import { optionalHttpsUrl } from "@/src/lib/validation";
import { DUMMY_HASH, hashPassword, verifyPassword } from "@/src/lib/auth/password";
import { createSession, destroySession, requireUser } from "@/src/lib/auth/session";
import { createToken, hashToken } from "@/src/lib/auth/tokens";

const email = z.email("Escribe un correo válido.").trim().toLowerCase();
const password = z.string().min(10, "La contraseña debe tener al menos 10 caracteres.").max(200);

async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

/** Solo rutas internas: evita redirecciones abiertas a través de ?next=. */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/dashboard";
}

export async function register(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({
        name: z.string().trim().min(2, "Escribe tu nombre.").max(80),
        email,
        password,
        accountType: z.enum(["STUDENT", "CREATOR", "INSTITUTION"]).default("STUDENT"),
      })
      .parse(fields(formData));
    await rateLimit(`register:${await clientIp()}`, 10, 3600);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new UserError("Ya existe una cuenta con ese correo. Prueba iniciar sesión.");

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        accountType: data.accountType,
        passwordHash: await hashPassword(data.password),
      },
    });
    await createSession(user.id);
    // Quien viene a crear su comunidad sigue directo al formulario que le corresponde.
    const next =
      data.accountType === "CREATOR"
        ? "/new?type=creator"
        : data.accountType === "INSTITUTION"
          ? "/new?type=institution"
          : safeNext(formData.get("next"));
    await trackRegistration(user, next);
    redirect(next);
  });
}

/** El registro cuenta para Koru Hub y, si vino desde una comunidad, también para su Pixel. */
async function trackRegistration(user: { id: string; email: string }, next: string) {
  const slug = communitySlugFromPath(next);
  const community = slug
    ? await prisma.community.findFirst({ where: { slug, deletedAt: null, suspendedAt: null }, select: { id: true } })
    : null;
  await track([platformTarget()], { name: "CompleteRegistration", path: "/register", user });
  if (community) {
    await track([await communityTarget(community.id)], { name: "CompleteRegistration", path: next, user });
  }
}

export async function login(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z
      .object({ email, password: z.string().min(1, "Escribe tu contraseña.").max(200) })
      .parse(fields(formData));
    await rateLimit(`login:${data.email}`, 8, 900);
    await rateLimit(`login-ip:${await clientIp()}`, 40, 900);

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    const valid = await verifyPassword(data.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) throw new UserError("Correo o contraseña incorrectos.");
    if (user.suspendedAt) throw new UserError("Esta cuenta está suspendida.");

    await createSession(user.id);
    redirect(safeNext(formData.get("next")));
  });
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function requestPasswordReset(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ email }).parse(fields(formData));
    await rateLimit(`reset:${data.email}`, 3, 3600);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (user) {
      const token = createToken();
      await prisma.passwordReset.create({
        data: {
          tokenHash: hashToken(token),
          userId: user.id,
          expiresAt: new Date(Date.now() + 3_600_000),
        },
      });
      await sendEmail(
        user.email,
        "Recupera tu contraseña de Koru Hub",
        `Abre este enlace para crear una contraseña nueva. Vence en una hora.\n\n${appUrl(`/reset/${token}`)}`,
      );
    }
    // La respuesta es igual exista o no la cuenta.
    return "Si ese correo tiene una cuenta, te enviamos un enlace para recuperarla.";
  });
}

export async function resetPassword(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const data = z.object({ token: z.string().min(10), password }).parse(fields(formData));
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(data.token) } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      throw new UserError("El enlace venció o ya se usó. Solicita uno nuevo.");
    }
    const passwordHash = await hashPassword(data.password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
      prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      prisma.session.deleteMany({ where: { userId: reset.userId } }),
    ]);
    redirect("/login?reset=1");
  });
}

export async function updateProfile(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    const data = z
      .object({
        name: z.string().trim().min(2, "Escribe tu nombre.").max(80),
        bio: z.string().trim().max(280, "La bio admite hasta 280 caracteres."),
        image: optionalHttpsUrl,
      })
      .parse(fields(formData));
    await prisma.user.update({
      where: { id: user.id },
      data: { name: data.name, bio: data.bio || null, image: data.image },
    });
    revalidatePath("/", "layout");
    return "Perfil actualizado.";
  });
}

export async function changePassword(_: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => {
    const session = await requireUser();
    const data = z
      .object({ current: z.string().min(1, "Escribe tu contraseña actual."), password })
      .parse(fields(formData));
    await rateLimit(`password:${session.id}`, 5, 900);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id } });
    if (!(await verifyPassword(data.current, user.passwordHash))) {
      throw new UserError("Tu contraseña actual no es correcta.");
    }
    const passwordHash = await hashPassword(data.password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    await createSession(user.id);
    return "Contraseña actualizada. Cerramos tus otras sesiones.";
  });
}
