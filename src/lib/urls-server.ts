import "server-only";
import { headers } from "next/headers";
import { appUrl } from "./urls";

/** Base URL for links that leave the app: APP_URL, else the current request's host. */
export async function publicBaseUrl() {
  const fixed = appUrl();
  if (fixed) return fixed;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
