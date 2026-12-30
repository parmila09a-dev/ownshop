import "server-only";
import { redirect } from "next/navigation";
import { FEATURES, type Feature } from "./features";

/** Send old links to a switched-off screen back to Home. */
export function requireFeature(f: Feature) {
  if (!FEATURES[f]) redirect("/dashboard");
}
