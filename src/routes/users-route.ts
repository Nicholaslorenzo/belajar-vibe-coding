import { Elysia, status, t } from "elysia";
import {
  DuplicateEmailError,
  InvalidUserInputError,
  registerUser,
} from "../services/users-service";

export const usersRoutes = new Elysia({ name: "users-routes" })
  .onError(({ code, error }) => {
    if (code === "VALIDATION") {
      const message =
        "customError" in error && typeof error.customError === "string"
          ? error.customError
          : "Input tidak valid";
      return status(400, { error: message });
    }

    if (code === "PARSE") {
      return status(400, { error: "Format JSON tidak valid" });
    }
  })
  .post(
    "/api/users",
    async ({ body }) => {
      try {
        await registerUser(body);
        return { data: "OK" };
      } catch (error) {
        if (error instanceof DuplicateEmailError) {
          return status(409, { error: error.message });
        }

        if (error instanceof InvalidUserInputError) {
          return status(400, { error: error.message });
        }

        console.error(
          "Failed to register user:",
          error instanceof Error ? error.message : "Unknown error",
        );
        return status(500, { error: "Terjadi kesalahan pada server" });
      }
    },
    {
      body: t.Object(
        {
          name: t.String({
            minLength: 1,
            maxLength: 255,
            pattern: "\\S",
            error: "Nama wajib diisi",
          }),
          email: t.String({
            minLength: 3,
            maxLength: 255,
            pattern: "^[^\\s@]+@[^\\s@]+$",
            error: "Format email tidak valid",
          }),
          password: t.String({
            minLength: 1,
            error: "Password wajib diisi",
          }),
        },
        { error: "Request body harus berupa objek JSON yang valid" },
      ),
    },
  );
