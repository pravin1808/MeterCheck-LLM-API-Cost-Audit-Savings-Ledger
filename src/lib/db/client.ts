import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

export type SqlClient = NeonQueryFunction<false, false>;

let cachedClient: SqlClient | null = null;
let cachedUrl: string | null = null;

export function getSql(): SqlClient | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;

  if (cachedClient && cachedUrl === url) {
    return cachedClient;
  }

  cachedUrl = url;
  cachedClient = neon(url);
  return cachedClient;
}
