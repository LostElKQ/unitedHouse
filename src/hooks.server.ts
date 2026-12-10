import type { Handle, HandleServerError, ServerInit } from "@sveltejs/kit/hooks";
import { building, dev } from "$app/env";
import { purgeDeletedAnnouncements } from "#lib/server/announcements.js";
import { auth } from "#lib/server/auth.js";
import { retryProfilePhotoCleanup } from "#lib/server/profiles.js";
import { svelteKitHandler } from "better-auth/svelte-kit";
import z from "zod";
import { ru } from "zod/locales";

const handleBetterAuth: Handle = async ({ event, resolve }) => {
  const session = await auth.api.getSession({ headers: event.request.headers });

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = handleBetterAuth;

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
