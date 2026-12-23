import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sign in — CareSync",
  description: "Sign in to your CareSync account to manage appointments and care.",
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
