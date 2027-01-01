import { afterAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { app } from "../src/app";
import { checkDatabaseConnection, closeDb, getDb, type Database } from "../src/db";
import { users } from "../src/db/schema";
import {
  DuplicateEmailError,
  InvalidUserInputError,
  registerUser,
} from "../src/services/users-service";

interface CapturedInsert {
  name: string;
  email: string;
  password: string;
}

function createMockDb(options: {
  existingRows?: Array<{ id: number }>;
  insertError?: unknown;
}) {
  const inserted: CapturedInsert[] = [];

  const mockDb = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => options.existingRows ?? [],
        }),
      }),
    }),
    insert: () => ({
      values: async (row: CapturedInsert) => {
        if (options.insertError !== undefined) {
          throw options.insertError;
        }
        inserted.push(row);
      },
    }),
  } as unknown as Database;

  return { mockDb, inserted };
}

function postUsers(body: string | Record<string, unknown>) {
  return app.handle(
    new Request("http://localhost/api/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("registerUser service (unit)", () => {
  test("menormalkan input dan menyimpan hash bcrypt", async () => {
    const { mockDb, inserted } = createMockDb({ existingRows: [] });

    await registerUser(
      {
        name: "  Nico  ",
        email: "  Nico@Localhost  ",
        password: " rahasia ",
      },
      mockDb,
    );

    expect(inserted).toHaveLength(1);
    const saved = inserted[0];
    expect(saved).toBeDefined();
    expect(saved?.name).toBe("Nico");
    expect(saved?.email).toBe("nico@localhost");
    expect(saved?.password).not.toBe(" rahasia ");
    expect(saved?.password.startsWith("$2b$10$")).toBe(true);
    expect(await Bun.password.verify(" rahasia ", saved!.password)).toBe(true);
  });

  test("melempar DuplicateEmailError jika email sudah terdaftar saat pre-check", async () => {
    const { mockDb, inserted } = createMockDb({ existingRows: [{ id: 1 }] });

    await expect(
      registerUser(
        {
          name: "Nico",
          email: "nico@localhost",
          password: "rahasia",
        },
        mockDb,
      ),
    ).rejects.toThrow(DuplicateEmailError);

    expect(inserted).toHaveLength(0);
  });

  test("melempar DuplicateEmailError saat race condition ER_DUP_ENTRY pada error.cause", async () => {
    const wrappedError = new Error("Failed query", {
      cause: { code: "ER_DUP_ENTRY", errno: 1062 },
    });
    const { mockDb } = createMockDb({
      existingRows: [],
      insertError: wrappedError,
    });

    await expect(
      registerUser(
        {
          name: "Nico",
          email: "nico@localhost",
          password: "rahasia",
        },
        mockDb,
      ),
    ).rejects.toMatchObject({
      name: "DuplicateEmailError",
      message: "Email sudah terdaftar",
    });
  });

  test("melempar ulang error database selain duplicate entry", async () => {
    const dbError = new Error("Connection lost");
    const { mockDb } = createMockDb({
      existingRows: [],
      insertError: dbError,
    });

    await expect(
      registerUser(
        {
          name: "Nico",
          email: "nico@localhost",
          password: "rahasia",
        },
        mockDb,
      ),
    ).rejects.toThrow("Connection lost");
  });

  test("melempar InvalidUserInputError jika input kosong setelah trim", async () => {
    const { mockDb } = createMockDb({ existingRows: [] });

    await expect(
      registerUser(
        { name: "   ", email: "nico@localhost", password: "rahasia" },
        mockDb,
      ),
    ).rejects.toThrow(InvalidUserInputError);

    await expect(
      registerUser(
        { name: "Nico", email: "   ", password: "rahasia" },
        mockDb,
      ),
    ).rejects.toThrow(InvalidUserInputError);

    await expect(
      registerUser(
        { name: "Nico", email: "nico@localhost", password: "" },
        mockDb,
      ),
    ).rejects.toThrow(InvalidUserInputError);
  });
});

describe("POST /api/users validation (route)", () => {
  test("menolak name yang hanya berisi spasi tanpa membocorkan password", async () => {
    const res = await postUsers({
      name: "   ",
      email: "nico@localhost",
      password: "rahasia",
    });
    const text = await res.text();

    expect(res.status).toBe(400);
    expect(text).not.toContain("rahasia");
    expect(JSON.parse(text)).toEqual({ error: "Nama wajib diisi" });
  });

  test("menolak format email tanpa @ tanpa membocorkan password", async () => {
    const res = await postUsers({
      name: "Nico",
      email: "nico",
      password: "rahasia",
    });
    const text = await res.text();

    expect(res.status).toBe(400);
    expect(text).not.toContain("rahasia");
    expect(JSON.parse(text)).toEqual({ error: "Format email tidak valid" });
  });

  test("menolak request tanpa field password", async () => {
    const res = await postUsers({
      name: "Nico",
      email: "nico@localhost",
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Password wajib diisi" });
  });

  test("menolak JSON rusak dengan status 400", async () => {
    const res = await postUsers("{bad");

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Format JSON tidak valid" });
  });
});

describe("POST /api/users integration (MySQL)", () => {
  const testEmail = `test-${crypto.randomUUID()}@localhost`;

  afterAll(async () => {
    const health = await checkDatabaseConnection();
    if (health.status === "connected") {
      const db = getDb();
      await db.delete(users).where(eq(users.email, testEmail));
    }
    await closeDb();
  });

  test("GET /health mengembalikan database connected", async () => {
    const res = await app.handle(new Request("http://localhost/health"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      database: { status: string };
    };
    expect(body.status).toBe("ok");
    expect(body.database.status).toBe("connected");
  });

  test("registrasi user baru sukses lalu email duplikat mengembalikan 409", async () => {
    const resSuccess = await postUsers({
      name: "  Nico  ",
      email: testEmail,
      password: "rahasia",
    });
    expect(resSuccess.status).toBe(200);
    expect(await resSuccess.json()).toEqual({ data: "OK" });

    const db = getDb();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, testEmail))
      .limit(1);
    const saved = rows[0];
    expect(saved).toBeDefined();
    expect(saved?.id).toBeGreaterThan(0);
    expect(saved?.name).toBe("Nico");
    expect(saved?.email).toBe(testEmail);
    expect(saved?.password).not.toBe("rahasia");
    expect(saved?.password.startsWith("$2b$10$")).toBe(true);
    expect(await Bun.password.verify("rahasia", saved!.password)).toBe(true);
    expect(saved?.createdAt).toBeInstanceOf(Date);

    const resDuplicate = await postUsers({
      name: "Nico Lain",
      email: testEmail.toUpperCase(),
      password: "rahasia-baru",
    });
    expect(resDuplicate.status).toBe(409);
    expect(await resDuplicate.json()).toEqual({
      error: "Email sudah terdaftar",
    });
  });
});
