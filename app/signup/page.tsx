import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Sign up · Year-in-Review Analyst" };

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
