import "server-only";
import QRCode from "qrcode";
import { upiLink } from "@/lib/upi";

/** Scan-to-pay QR for a UPI amount, drawn as inline SVG on the server. */
export async function UpiQr({
  upiId,
  name,
  amount,
  note,
  className,
}: {
  upiId: string;
  name: string;
  amount?: number;
  note?: string;
  className?: string;
}) {
  const svg = await QRCode.toString(upiLink({ upiId, name, amount, note }), {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#000000", light: "#ffffff" },
  });
  return (
    <div
      className={className}
      role="img"
      aria-label={`UPI QR code to pay ${upiId}`}
      // qrcode returns a self-contained <svg>; nothing user-typed is inserted as markup.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
