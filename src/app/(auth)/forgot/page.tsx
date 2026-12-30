import Link from "next/link";
import { resetAvailable } from "@/lib/sms";
import { ForgotForm } from "./ForgotForm";

export const metadata = { title: "Forgot Shop ID or password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-[28px] leading-tight font-bold tracking-tight sm:text-[32px]">Forgot Shop ID or password?</h1>
      {resetAvailable() ? (
        <>
          <p className="mt-1 text-sm text-ink-3">We&apos;ll send a 6-digit code to the mobile number on your account. After you set a new password you are logged in, and your Shop ID is shown in Settings.</p>
          <ForgotForm />
        </>
      ) : (
        <p className="mt-3 text-sm text-ink-2">
          Reset by SMS is not set up yet. Please contact OwnShop support from your registered mobile number and we will reset it for you.
        </p>
      )}
      <p className="mt-6 text-center text-sm text-ink-3">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
