const DEFAULT_PORT = 3000;

function parsePort(rawPort: string | undefined): number {
  if (!rawPort) {
    return DEFAULT_PORT;
  }

  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawPort}"`);
  }

  return parsed;
}

export const env = {
  PORT: parsePort(Bun.env.PORT),
  DATABASE_URL: Bun.env.DATABASE_URL?.trim() || undefined,
} as const;
