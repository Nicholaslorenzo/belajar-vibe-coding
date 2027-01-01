import { eq } from "drizzle-orm";
import { getDb, type Database } from "../db";
import { users } from "../db/schema";

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

export class DuplicateEmailError extends Error {
  constructor(message = "Email sudah terdaftar") {
    super(message);
    this.name = "DuplicateEmailError";
  }
}

export class InvalidUserInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidUserInputError";
  }
}

function isDuplicateEntryError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as {
    code?: unknown;
    errno?: unknown;
    cause?: unknown;
  };

  if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) {
    return true;
  }

  if (candidate.cause && typeof candidate.cause === "object") {
    return isDuplicateEntryError(candidate.cause);
  }

  return false;
}

export async function registerUser(
  input: RegisterUserInput,
  db: Database = getDb(),
): Promise<void> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  if (name.length === 0) {
    throw new InvalidUserInputError("Nama wajib diisi");
  }

  if (email.length === 0) {
    throw new InvalidUserInputError("Email wajib diisi");
  }

  if (input.password.length === 0) {
    throw new InvalidUserInputError("Password wajib diisi");
  }

  const existingUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUsers.length > 0) {
    throw new DuplicateEmailError();
  }

  const passwordHash = await Bun.password.hash(input.password, {
    algorithm: "bcrypt",
    cost: 10,
  });

  try {
    await db.insert(users).values({
      name,
      email,
      password: passwordHash,
    });
  } catch (error) {
    if (isDuplicateEntryError(error)) {
      throw new DuplicateEmailError();
    }
    throw error;
  }
}
