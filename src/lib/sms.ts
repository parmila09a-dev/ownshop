import "server-only";

/**
 * SMS for password-reset codes. Uses MSG91's Flow API when configured:
 *   MSG91_AUTH_KEY      your MSG91 auth key
 *   MSG91_TEMPLATE_ID   a DLT-approved template, e.g. "##otp## is your OwnShop code. It expires in 10 minutes."
 *   MSG91_OTP_VAR       the variable name used in that template (default "otp")
 * Without these, development (or SMS_PROVIDER=log, for testing a production build)
 * prints the code in the server log, and production reports that SMS is not set up.
 */
const logOnly = () => process.env.NODE_ENV !== "production" || process.env.SMS_PROVIDER === "log";

export function smsConfigured() {
  return !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);
}

export async function sendResetCode(phone: string, code: string): Promise<boolean> {
  const digits = phone.replace(/\D/g, "");
  const mobile = digits.length === 10 ? `91${digits}` : digits;
  if (!smsConfigured()) {
    if (logOnly()) {
      console.info(`[sms] Password reset code for ${mobile}: ${code}`);
      return true;
    }
    return false;
  }
  try {
    const res = await fetch("https://control.msg91.com/api/v5/flow", {
      method: "POST",
      headers: { authkey: process.env.MSG91_AUTH_KEY!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        template_id: process.env.MSG91_TEMPLATE_ID,
        short_url: "0",
        recipients: [{ mobiles: mobile, [process.env.MSG91_OTP_VAR || "otp"]: code }],
      }),
    });
    return res.ok;
  } catch (e) {
    console.error("[sms] send failed", e);
    return false;
  }
}

/** Whether the reset-by-SMS screen can be offered at all. */
export function resetAvailable() {
  return smsConfigured() || logOnly();
}
