import { UserPlus } from "lucide-react";
import { AuthSwitch, AuthTitle } from "@/components/auth/AuthSwitch";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <>
      <AuthTitle title="Welcome back" sub="Log in to manage your shop." />
      <LoginForm next={typeof next === "string" ? next : undefined} />
      <AuthSwitch question="New to OwnShop?" href="/signup" icon={<UserPlus />} label="Create an account" />
    </>
  );
}
