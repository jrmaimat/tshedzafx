import "server-only";

import {
  createHash,
  timingSafeEqual,
} from "node:crypto";

import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/db";

import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from "@/lib/auth-security";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

export const metadata = {
  title: "Private Account Setup | TshedzaFx",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  secret:
    "The setup security code is incorrect.",

  email:
    "Please enter a valid email address.",

  password:
    "Your password must contain between 12 and 256 characters.",

  mismatch:
    "Your passwords do not match.",

  sameSecret:
    "Your login password must be different from your setup security code.",

  configured:
    "The private account has already been created.",

  disabled:
    "Account setup is disabled or not configured.",

  profile:
    "Account setup requires exactly one existing trader profile.",

  database:
    "Account creation could not be completed. Please check your configuration.",

  unavailable:
    "The authentication database is temporarily unavailable.",
};

function verifySetupSecret(
  provided: string,
): boolean {
  const expected =
    process.env.AUTH_SETUP_SECRET;

  if (
    !expected ||
    expected.length < 64 ||
    !provided ||
    provided.length > 512
  ) {
    return false;
  }

  const expectedHash = createHash("sha256")
    .update(expected)
    .digest();

  const providedHash = createHash("sha256")
    .update(provided)
    .digest();

  return timingSafeEqual(
    expectedHash,
    providedHash,
  );
}

async function accountExists(): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT EXISTS (
      SELECT 1
      FROM auth_users
    ) AS configured
  `);

  return result.rows[0]?.configured === true;
}

async function createPrivateAccount(
  formData: FormData,
): Promise<void> {
  "use server";

  const setupSecret = String(
    formData.get("setupSecret") ?? "",
  ).trim();

  const email = normalizeEmail(
    String(formData.get("email") ?? ""),
  );

  const password = String(
    formData.get("password") ?? "",
  );

  const confirmPassword = String(
    formData.get("confirmPassword") ?? "",
  );

  const configuredSecret =
    process.env.AUTH_SETUP_SECRET;

  const authSecret =
    process.env.AUTH_SECRET;

  if (
    !configuredSecret ||
    configuredSecret.length < 64 ||
    !authSecret ||
    authSecret.length < 64 ||
    configuredSecret === authSecret
  ) {
    redirect("/setup?error=disabled");
  }

  if (!verifySetupSecret(setupSecret)) {
    redirect("/setup?error=secret");
  }

  if (!isValidEmail(email)) {
    redirect("/setup?error=email");
  }

  if (validatePassword(password)) {
    redirect("/setup?error=password");
  }

  if (password !== confirmPassword) {
    redirect("/setup?error=mismatch");
  }

  if (
    password === setupSecret ||
    password === authSecret
  ) {
    redirect("/setup?error=sameSecret");
  }

  let outcome:
    | "success"
    | "configured"
    | "profile"
    | "database" = "database";

  try {
    const alreadyConfigured =
      await accountExists();

    if (alreadyConfigured) {
      outcome = "configured";
    } else {
      const passwordHash =
        await hashPassword(password);

      outcome = await db.transaction(
        async (tx) => {
          await tx.execute(sql`
            LOCK TABLE auth_users
            IN SHARE ROW EXCLUSIVE MODE
          `);

          const existing =
            await tx.execute(sql`
              SELECT id
              FROM auth_users
              LIMIT 1
            `);

          if (existing.rows.length > 0) {
            return "configured" as const;
          }

          const traderResult =
            await tx.execute(sql`
              SELECT id
              FROM traders
              ORDER BY id ASC
              LIMIT 2
              FOR UPDATE
            `);

          if (
            traderResult.rows.length !== 1
          ) {
            return "profile" as const;
          }

          const traderId = Number(
            traderResult.rows[0]?.id,
          );

          if (
            !Number.isSafeInteger(traderId) ||
            traderId <= 0
          ) {
            return "profile" as const;
          }

          const created =
            await tx.execute(sql`
              INSERT INTO auth_users (
                email,
                password_hash,
                trader_id,
                is_active,
                created_at
              )
              VALUES (
                ${email},
                ${passwordHash},
                ${traderId},
                TRUE,
                NOW()
              )
              RETURNING id
            `);

          if (created.rows.length !== 1) {
            throw new Error(
              "Account creation failed.",
            );
          }

          return "success" as const;
        },
      );
    }
  } catch {
    console.error(
      "Private account setup could not be completed.",
    );

    outcome = "database";
  }

  if (outcome === "success") {
    redirect("/setup?success=1");
  }

  redirect(`/setup?error=${outcome}`);
}

export default async function SetupPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const setupSecret =
    process.env.AUTH_SETUP_SECRET;

  const authSecret =
    process.env.AUTH_SECRET;

  const setupEnabled = Boolean(
    setupSecret &&
      setupSecret.length >= 64 &&
      authSecret &&
      authSecret.length >= 64 &&
      setupSecret !== authSecret,
  );

  let configured = false;

  let databaseAvailable = true;

  try {
    configured = await accountExists();
  } catch {
    databaseAvailable = false;
  }

  const errorMessage =
    params.error &&
    Object.prototype.hasOwnProperty.call(
      ERROR_MESSAGES,
      params.error,
    )
      ? ERROR_MESSAGES[params.error]
      : null;

  const success =
    params.success === "1" && configured;

  const inputClass =
    "mt-2 w-full rounded-xl border border-white/10 bg-[#090d14] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-[#596477] focus:border-[#d7b56d] focus:ring-2 focus:ring-[#d7b56d]/10";

  const labelClass =
    "text-sm font-medium text-[#dce1e9]";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070a0f] px-4 py-12 text-white">
      <div className="pointer-events-none absolute -left-52 -top-52 h-[600px] w-[600px] rounded-full bg-[#d7b56d]/[0.045] blur-3xl" />

      <div className="pointer-events-none absolute -bottom-52 -right-52 h-[600px] w-[600px] rounded-full bg-[#d7b56d]/[0.035] blur-3xl" />

      <div className="relative z-10 w-full max-w-[510px]">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#d7b56d]/30 bg-[#d7b56d]/10">
            <svg
              width="38"
              height="38"
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 10H34M20 10V32"
                stroke="#d7b56d"
                strokeWidth="3"
                strokeLinecap="round"
              />

              <path
                d="M8 30L15 23L21 27L32 16"
                stroke="#d7b56d"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              <path
                d="M25 16H32V23"
                stroke="#d7b56d"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h1 className="mt-5 text-3xl font-semibold tracking-tight">
            Tshedza
            <span className="text-[#d7b56d]">
              Fx
            </span>
          </h1>

          <p className="mt-2 text-[10px] uppercase tracking-[0.3em] text-[#8b96a8]">
            Private Trading Workspace
          </p>
        </div>

        <section className="rounded-3xl border border-white/10 bg-[#10141c] p-6 shadow-2xl md:p-9">
          {!databaseAvailable ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-amber-400/20 bg-amber-400/10 text-2xl text-amber-300">
                !
              </div>

              <h2 className="mt-5 text-xl font-semibold">
                Database unavailable
              </h2>

              <p className="mt-3 text-sm leading-6 text-[#9da8b9]">
                The authentication database
                could not be reached. Please
                check your database configuration
                and try again.
              </p>
            </div>
          ) : configured ? (
            <div className="py-5 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10">
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </div>

              <h2 className="mt-6 text-2xl font-semibold">
                {success
                  ? "Account created successfully"
                  : "Private account configured"}
              </h2>

              <p className="mt-4 text-sm leading-6 text-[#9da8b9]">
                Your private account has been
                registered. Additional account
                registration is disabled.
              </p>

              <div className="mt-6 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-4">
                <p className="text-sm font-medium text-emerald-400">
                  Account registration locked
                </p>

                <p className="mt-2 text-xs leading-5 text-[#9da8b9]">
                  Your password has been securely
                  hashed. No additional accounts
                  can be created through this
                  page.
                </p>
              </div>

              <div className="mt-5 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-4">
                <p className="text-xs leading-5 text-amber-300">
                  Creating an account does not
                  automatically restrict access
                  to the workspace. Login
                  enforcement must also be
                  installed.
                </p>
              </div>
            </div>
          ) : !setupEnabled ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#d7b56d]/20 bg-[#d7b56d]/10 text-[#d7b56d]">
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect
                    x="4"
                    y="11"
                    width="16"
                    height="10"
                    rx="2"
                  />

                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
              </div>

              <h2 className="mt-5 text-2xl font-semibold">
                Setup unavailable
              </h2>

              <p className="mt-4 text-sm leading-6 text-[#9da8b9]">
                Private account setup has not
                been enabled or the server
                configuration is incomplete.
              </p>
            </div>
          ) : (
            <>
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d7b56d]/20 bg-[#d7b56d]/10 px-3 py-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d7b56d]" />

                  <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#d7b56d]">
                    Owner setup
                  </span>
                </div>

                <h2 className="mt-5 text-2xl font-semibold tracking-tight">
                  Create your private account
                </h2>

                <p className="mt-3 text-sm leading-6 text-[#8d98aa]">
                  Register the owner account
                  for your TshedzaFx trading
                  workspace.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm leading-6 text-red-300"
                >
                  {errorMessage}
                </div>
              )}

              <form
                action={createPrivateAccount}
                className="mt-7 space-y-5"
              >
                <div>
                  <label
                    htmlFor="setupSecret"
                    className={labelClass}
                  >
                    Setup security code
                  </label>

                  <input
                    id="setupSecret"
                    name="setupSecret"
                    type="password"
                    autoComplete="off"
                    required
                    minLength={64}
                    maxLength={512}
                    placeholder="Enter your private setup code"
                    className={inputClass}
                  />

                  <p className="mt-2 text-xs leading-5 text-[#7d899d]">
                    Use the temporary security
                    code saved in Vercel.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className={labelClass}
                  >
                    Email address
                  </label>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    placeholder="Enter your email address"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className={labelClass}
                  >
                    Create password
                  </label>

                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={256}
                    placeholder="Create your login password"
                    className={inputClass}
                  />

                  <p className="mt-2 text-xs leading-5 text-[#7d899d]">
                    Use at least 12 characters.
                    Choose a unique password or
                    passphrase.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className={labelClass}
                  >
                    Confirm password
                  </label>

                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={256}
                    placeholder="Repeat your login password"
                    className={inputClass}
                  />
                </div>

                <div className="rounded-xl border border-white/5 bg-[#090d14] p-4">
                  <p className="text-xs font-medium text-[#d7b56d]">
                    Private account protection
                  </p>

                  <div className="mt-3 space-y-2 text-xs leading-5 text-[#8d98aa]">
                    <p>
                      • One-time owner registration
                    </p>

                    <p>
                      • Secure password hashing
                    </p>

                    <p>
                      • Existing trading records
                      preserved
                    </p>

                    <p>
                      • No public registration
                      after setup
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#d7b56d] px-5 py-4 text-sm font-semibold text-[#10141c] transition hover:bg-[#e7c988] focus:outline-none focus:ring-2 focus:ring-[#d7b56d]/50"
                >
                  Create Private Account
                </button>
              </form>
            </>
          )}
        </section>

        <div className="mt-6 text-center">
          <p className="text-xs text-[#657083]">
            TshedzaFx · Private Workspace
          </p>

          <p className="mt-2 text-[11px] text-[#505b6e]">
            Discipline. Structure. Consistency.
          </p>
        </div>
      </div>
    </main>
  );
}
