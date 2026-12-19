"use client";

import {
  useActionState,
  useState,
} from "react";

type LoginState = {
  error: string;
};

type LoginFormProps = {
  loginAction: (
    previousState: LoginState,
    formData: FormData,
  ) => Promise<LoginState>;
};

const initialState: LoginState = {
  error: "",
};

export function LoginForm({
  loginAction,
}: LoginFormProps) {
  const [showPassword, setShowPassword] =
    useState(false);

  const [rememberMe, setRememberMe] =
    useState(false);

  const [state, formAction, pending] =
    useActionState(loginAction, initialState);

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#090d14] py-4 pl-12 pr-4 text-sm text-white outline-none transition duration-200 placeholder:text-[#566174] focus:border-[#d7b56d] focus:ring-2 focus:ring-[#d7b56d]/10 disabled:opacity-60";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070a0f] px-4 py-10 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute -left-52 -top-52 h-[650px] w-[650px] rounded-full bg-[#d7b56d]/[0.05] blur-3xl" />

        <div className="absolute -bottom-52 -right-52 h-[650px] w-[650px] rounded-full bg-[#d7b56d]/[0.04] blur-3xl" />

        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "linear-gradient(#d7b56d 1px, transparent 1px), linear-gradient(90deg, #d7b56d 1px, transparent 1px)",
            backgroundSize: "65px 65px",
          }}
        />

        <svg
          className="absolute bottom-0 left-0 h-[55%] w-full opacity-[0.055]"
          viewBox="0 0 1400 500"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 420 L90 380 L160 410 L245 320 L325 355 L420 260 L490 290 L570 210 L650 260 L740 180 L820 230 L900 145 L980 200 L1070 105 L1150 145 L1240 70 L1320 120 L1400 30"
            stroke="#d7b56d"
            strokeWidth="2"
          />

          <path
            d="M0 460 L80 425 L160 445 L250 390 L330 415 L420 340 L500 365 L575 300 L660 330 L750 260 L820 285 L900 230 L990 270 L1080 190 L1160 220 L1250 145 L1330 175 L1400 110"
            stroke="#d7b56d"
            strokeWidth="1"
            strokeDasharray="8 8"
          />
        </svg>
      </div>

      <div className="relative z-10 w-full max-w-[470px]">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-[#d7b56d]/25 bg-[#d7b56d]/[0.08] shadow-[0_0_50px_rgba(215,181,109,0.08)]">
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 10H40"
                stroke="#d7b56d"
                strokeWidth="3"
                strokeLinecap="round"
              />

              <path
                d="M24 10V39"
                stroke="#d7b56d"
                strokeWidth="3"
                strokeLinecap="round"
              />

              <path
                d="M8 35L17 26L24 31L39 16"
                stroke="#d7b56d"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              <path
                d="M31 16H39V24"
                stroke="#d7b56d"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h1 className="mt-5 text-4xl font-semibold tracking-tight">
            Tshedza
            <span className="text-[#d7b56d]">
              Fx
            </span>
          </h1>

          <p className="mt-3 text-[10px] font-medium uppercase tracking-[0.35em] text-[#9da8b9]">
            Private Trading Workspace
          </p>
        </div>

        <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#10141c] shadow-2xl">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d7b56d]/60 to-transparent" />

          <div className="p-6 sm:p-9">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#d7b56d]/20 bg-[#d7b56d]/[0.07] px-3 py-1.5">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#d7b56d"
                  strokeWidth="1.8"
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

                <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#d7b56d]">
                  Private access
                </span>
              </div>

              <span className="text-[10px] uppercase tracking-[0.15em] text-[#657083]">
                Owner login
              </span>
            </div>

            <h2 className="mt-6 text-3xl font-semibold tracking-tight">
              Welcome back
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#8d98aa]">
              Sign in to access your trading
              workspace, journal and market
              analysis.
            </p>

            {state.error && (
              <div
                role="alert"
                aria-live="polite"
                className="mt-6 flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.06] p-4"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#f87171"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                  />

                  <path d="M12 8v5" />
                  <path d="M12 16h.01" />
                </svg>

                <p className="text-sm leading-6 text-red-300">
                  {state.error}
                </p>
              </div>
            )}

            <form
              action={formAction}
              className="mt-7 space-y-5"
            >
              <div>
                <label
                  htmlFor="email"
                  className="mb-2.5 block text-sm font-medium text-[#dce1e9]"
                >
                  Email address
                </label>

                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[#657083]">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect
                        x="3"
                        y="5"
                        width="18"
                        height="14"
                        rx="3"
                      />

                      <path d="m4 7 8 6 8-6" />
                    </svg>
                  </div>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="Enter your email address"
                    required
                    maxLength={254}
                    disabled={pending}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2.5 block text-sm font-medium text-[#dce1e9]"
                >
                  Password
                </label>

                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[#657083]">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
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

                      <path d="M12 15v2" />
                    </svg>
                  </div>

                  <input
                    id="password"
                    name="password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    maxLength={256}
                    disabled={pending}
                    className={`${inputClass} !pr-14`}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (current) => !current,
                      )
                    }
                    disabled={pending}
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-1 flex w-12 items-center justify-center rounded-lg text-[#8d98aa] transition hover:text-[#d7b56d] focus:outline-none focus:ring-2 focus:ring-[#d7b56d]/40"
                  >
                    {showPassword ? (
                      <svg
                        width="21"
                        height="21"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3 3l18 18" />

                        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />

                        <path d="M9.9 4.2A10 10 0 0 1 12 4c7 0 10 8 10 8a17 17 0 0 1-2.6 3.8" />

                        <path d="M6.5 6.5C3.5 8.5 2 12 2 12s3 8 10 8a10 10 0 0 0 5.5-1.5" />
                      </svg>
                    ) : (
                      <svg
                        width="21"
                        height="21"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8S2 12 2 12Z" />

                        <circle
                          cx="12"
                          cy="12"
                          r="3"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <label
                  htmlFor="rememberMe"
                  className="flex cursor-pointer items-center gap-3"
                >
                  <input
                    id="rememberMe"
                    name="rememberMe"
                    type="checkbox"
                    value="true"
                    checked={rememberMe}
                    disabled={pending}
                    onChange={(event) =>
                      setRememberMe(
                        event.target.checked,
                      )
                    }
                    className="h-4 w-4 cursor-pointer rounded border-white/20 accent-[#d7b56d]"
                  />

                  <span className="text-sm text-[#aab4c4]">
                    Remember me
                  </span>
                </label>

                <span className="text-xs text-[#657083]">
                  {rememberMe
                    ? "30 days"
                    : "12 hours"}
                </span>
              </div>

              {rememberMe && (
                <div className="rounded-xl border border-[#d7b56d]/15 bg-[#d7b56d]/[0.04] px-4 py-3">
                  <p className="text-xs leading-5 text-[#b6a47c]">
                    You will remain signed in
                    for up to 30 days. Only use
                    this option on a trusted
                    personal device.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={pending}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-[#d7b56d] px-5 py-4 text-sm font-semibold text-[#10141c] shadow-[0_5px_25px_rgba(215,181,109,0.10)] transition duration-200 hover:bg-[#e7c988] focus:outline-none focus:ring-2 focus:ring-[#d7b56d]/50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? (
                  <>
                    <svg
                      className="h-5 w-5 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="3"
                        className="opacity-25"
                      />

                      <path
                        d="M4 12a8 8 0 0 1 8-8"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>

                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>

                    <svg
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    >
                      <path d="M5 12h14" />

                      <path d="m12 5 7 7-7 7" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <div className="mt-7 border-t border-white/[0.07] pt-6">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0 text-[#d7b56d]/70">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z" />

                    <path d="m8.5 12 2.5 2.5 4.5-5" />
                  </svg>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#aab4c4]">
                    Authorised access only
                  </p>

                  <p className="mt-1 text-xs leading-5 text-[#657083]">
                    This workspace is reserved
                    for its registered owner.
                    Public registration is
                    disabled.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-7 text-center">
          <p className="text-xs tracking-wide text-[#8d98aa]">
            Discipline. Structure. Consistency.
          </p>

          <div className="mx-auto mt-5 h-px w-16 bg-gradient-to-r from-transparent via-[#d7b56d]/40 to-transparent" />

          <p className="mt-5 text-[11px] text-[#566174]">
            TshedzaFx · Private Trading Workspace
          </p>
        </div>
      </div>
    </main>
  );
}
