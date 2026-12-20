import { headers } from "next/headers";

/** Endereço público do painel (ex.: https://minha-central.vercel.app). */
export async function origem(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
