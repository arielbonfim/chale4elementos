import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "painel_session";

function getSecret(): string {
  return process.env.PAINEL_SECRET || "chale4elementos-painel-secret-2026";
}

export function verifyCredentials(user: string, password: string): boolean {
  const expectedUser = process.env.PAINEL_USER || "chale4elementos";
  const expectedPass = process.env.PAINEL_PASSWORD || "chale2026";
  return user === expectedUser && password === expectedPass;
}

export function createSessionToken(): string {
  const payload = `${Date.now()}`;
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}
