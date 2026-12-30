import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OwnShop",
    short_name: "OwnShop",
    description: "Billing, stock, udhaar, expenses and profit for your shop.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f2f5f3",
    theme_color: "#0a6b52",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
    shortcuts: [
      { name: "New bill", url: "/sales/new" },
      { name: "Udhaar", url: "/udhaar" },
    ],
  };
}
