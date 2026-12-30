import { LogIn } from "lucide-react";
import { AuthSwitch, AuthTitle } from "@/components/auth/AuthSwitch";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <AuthTitle title="Create your account" sub="Free for 14 days. Takes under a minute." />
      <SignupForm />
      <AuthSwitch question="Already have an account?" href="/login" icon={<LogIn />} label="Log in" />
    </>
  );
}
