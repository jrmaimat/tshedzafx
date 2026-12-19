import "server-only";

import { redirect } from "next/navigation";

import { LoginForm } from "@/components/login-form";

import {
  getCurrentUser,
  loginUser,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

export const metadata = {
  title: "Sign In | TshedzaFx",
  description:
    "Sign in to your private TshedzaFx trading workspace.",
  robots: {
    index: false,
    follow: false,
  },
};

type LoginState = {
  error: string;
};

async function signInAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  "use server";

  const emailValue = formData.get("email");

  const passwordValue =
    formData.get("password");

  const rememberMe =
    formData.get("rememberMe") === "true";

  if (
    typeof emailValue !== "string" ||
    typeof passwordValue !== "string"
  ) {
    return {
      error:
        "Please enter your email address and password.",
    };
  }

  const email = emailValue.trim();

  const password = passwordValue;

  if (!email || !password) {
    return {
      error:
        "Please enter your email address and password.",
    };
  }

  if (
    email.length > 254 ||
    password.length > 256
  ) {
    return {
      error: "Incorrect email or password.",
    };
  }

  const result = await loginUser(
    email,
    password,
    rememberMe,
  );

  if (!result.success) {
    return {
      error: result.error,
    };
  }

  redirect("/workspace");
}

export default async function LoginPage() {
  const currentUser =
    await getCurrentUser();

  if (currentUser) {
    redirect("/workspace");
  }

  return (
    <LoginForm
      loginAction={signInAction}
    />
  );
}
