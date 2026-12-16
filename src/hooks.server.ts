import type { Handle, HandleServerError, ServerInit } from "@sveltejs/kit/hooks";
import { building, dev } from "$app/env";
import { ORIGIN } from "$app/env/private";
import { purgeDeletedAnnouncements } from "#lib/server/announcements.js";
import { auth } from "#lib/server/auth.js";
import { retryProfilePhotoCleanup } from "#lib/server/profiles.js";
import { svelteKitHandler } from "better-auth/svelte-kit";
import z from "zod";
import { ru } from "zod/locales";

const apiOrigin = new URL(ORIGIN).origin;
const writeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const handle: Handle = async ({ event, resolve }) => {
  // Better Auth обрабатывает свой маршрут отдельно от файловых маршрутов SvelteKit.
  if (
    event.route.id?.startsWith("/api/") &&
    writeMethods.has(event.request.method) &&
    event.request.headers.get("origin") !== apiOrigin
  ) {
    return Response.json({ message: "Недопустимый источник запроса" }, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: event.request.headers });

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

export const handleError: HandleServerError = async ({ error, kind }) => {
  if (kind === "unknown") {
    if (error instanceof z.ZodError) {
      const { formErrors, fieldErrors } = z.flattenError(error);
      return { status: 400, message: "Bad request", formErrors, fieldErrors };
    }
    console.error(error);
    return {};
  }
  return error;
};

export const init: ServerInit = () => {
  z.config(ru());
  if (!building && !dev) {
    const cleanup = (): void => {
      void purgeDeletedAnnouncements().catch(() =>
        console.error("Не удалось очистить удалённые объявления"),
      );
      void retryProfilePhotoCleanup().catch(() =>
        console.error("Не удалось завершить очистку фотографий"),
      );
    };
    cleanup();
    setInterval(cleanup, 24 * 60 * 60 * 1000).unref();
  }
};
