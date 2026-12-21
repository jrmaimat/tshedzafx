"use client";

import { useEffect, useRef, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
};

type AppleNavigator = Navigator & {
  standalone?: boolean;
};

type DeviceType = "android" | "ios" | "desktop";

export function InstallApp() {
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [success, setSuccess] = useState(false);
  const [device, setDevice] =
    useState<DeviceType>("desktop");

  const promptRef = useRef<InstallPromptEvent | null>(
    null
  );

  const dialogRef = useRef<HTMLDialogElement | null>(
    null
  );

  useEffect(() => {
    const userAgent = navigator.userAgent;

    const isIOS =
      /iPhone|iPad|iPod/i.test(userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1);

    if (isIOS) {
      setDevice("ios");
    } else if (/Android/i.test(userAgent)) {
      setDevice("android");
    } else {
      setDevice("desktop");
    }

    const standalone = window.matchMedia(
      "(display-mode: standalone)"
    );

    const alreadyInstalled =
      standalone.matches ||
      (navigator as AppleNavigator).standalone === true ||
      window.matchMedia(
        "(display-mode: minimal-ui)"
      ).matches;

    setInstalled(alreadyInstalled);
    setReady(true);

    let successTimer: number | undefined;

    function handleBeforeInstall(event: Event) {
      if (standalone.matches) return;

      event.preventDefault();

      promptRef.current =
        event as InstallPromptEvent;
    }

    function handleInstalled() {
      promptRef.current = null;

      setInstalled(true);
      setInstalling(false);
      setSuccess(true);

      dialogRef.current?.close();

      window.clearTimeout(successTimer);

      successTimer = window.setTimeout(() => {
        setSuccess(false);
      }, 6000);
    }

    function handleDisplayModeChange(
      event: MediaQueryListEvent
    ) {
      if (event.matches) {
        setInstalled(true);
        promptRef.current = null;
        dialogRef.current?.close();
      }
    }

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstall
    );

    window.addEventListener(
      "appinstalled",
      handleInstalled
    );

    standalone.addEventListener(
      "change",
      handleDisplayModeChange
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstall
      );

      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );

      standalone.removeEventListener(
        "change",
        handleDisplayModeChange
      );

      window.clearTimeout(successTimer);
    };
  }, []);

  function showInstructions() {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  async function handleInstall() {
    if (installing || installed) return;

    const installPrompt = promptRef.current;

    if (!installPrompt) {
      showInstructions();
      return;
    }

    promptRef.current = null;
    setInstalling(true);

    try {
      await installPrompt.prompt();

      const choice = await installPrompt.userChoice;

      if (choice.outcome === "accepted") {
        dialogRef.current?.close();
      }
    } catch {
      showInstructions();
    } finally {
      setInstalling(false);
    }
  }

  if (!ready) {
    return null;
  }

  if (success) {
    return (
      <div
        role="status"
        className="mb-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-3"
      >
        <p className="text-sm font-semibold text-emerald-300">
          ✓ App installed
        </p>

        <p className="mt-1 text-[11px] text-emerald-200">
          TshedzaFx has been added to your device.
        </p>
      </div>
    );
  }

  if (installed) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        disabled={installing}
        aria-label="Install TshedzaFx"
        className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-[#d7b56d]/40 bg-[#d7b56d]/10 px-3 py-3 text-left transition-all hover:border-[#d7b56d]/80 hover:bg-[#d7b56d]/20 disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className="h-9 w-9 shrink-0 rounded-xl border border-[#d7b56d]/30 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('/tshedzafx-logo.svg')",
          }}
        />

        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-[#d7b56d]">
            {installing
              ? "Installing..."
              : "Install TshedzaFx"}
          </span>

          <span className="mt-1 block text-[10px] text-white/50">
            {device === "desktop"
              ? "Add to your computer"
              : "Add to home screen"}
          </span>
        </span>

        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0 text-[#d7b56d]"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="install-title"
        className="fixed inset-0 m-auto max-h-[90dvh] w-[92%] max-w-md overflow-y-auto rounded-3xl border border-[#d7b56d]/30 bg-[#10141c] p-0 text-white shadow-2xl backdrop:bg-black/80"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            dialogRef.current?.close();
          }
        }}
      >
        <div className="p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="h-14 w-14 shrink-0 rounded-2xl border border-[#d7b56d]/30 bg-cover bg-center"
                style={{
                  backgroundImage:
                    "url('/tshedzafx-logo.svg')",
                }}
              />

              <div>
                <h2
                  id="install-title"
                  className="text-lg font-semibold text-[#d7b56d]"
                >
                  Install TshedzaFx
                </h2>

                <p className="mt-1 text-xs text-white/50">
                  Your private trading workspace
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                dialogRef.current?.close()
              }
              aria-label="Close installation window"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-xl"
            >
              ×
            </button>
          </div>

          <div className="mt-6 rounded-2xl border border-[#d7b56d]/20 bg-[#d7b56d]/5 p-4">
            <p className="text-sm font-semibold text-[#d7b56d]">
              Free installation
            </p>

            <p className="mt-2 text-xs leading-6 text-white/70">
              Access your trading journal, charts,
              calculators, signal scanner and trading
              tools directly from your device.
            </p>
          </div>

          {device === "android" && (
            <div className="mt-6">
              <h3 className="font-semibold text-[#d7b56d]">
                Android installation
              </h3>

              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-white/80">
                <li>
                  Open TshedzaFx in Google Chrome.
                </li>

                <li>
                  Tap the three dots ⋮ at the top right.
                </li>

                <li>
                  Select Install app or Add to Home screen.
                </li>

                <li>
                  Choose Install if available and confirm.
                </li>

                <li>
                  Open TshedzaFx from your home screen
                  or app drawer.
                </li>
              </ol>
            </div>
          )}

          {device === "ios" && (
            <div className="mt-6">
              <h3 className="font-semibold text-[#d7b56d]">
                iPhone and iPad installation
              </h3>

              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-white/80">
                <li>
                  Open TshedzaFx in Safari.
                </li>

                <li>
                  Tap the Share button.
                </li>

                <li>
                  Select Add to Home Screen.
                </li>

                <li>
                  Enable Open as Web App if offered.
                </li>

                <li>
                  Tap Add.
                </li>

                <li>
                  Open TshedzaFx from your home screen.
                </li>
              </ol>
            </div>
          )}

          {device === "desktop" && (
            <div className="mt-6">
              <h3 className="font-semibold text-[#d7b56d]">
                Computer installation
              </h3>

              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-white/80">
                <li>
                  Open TshedzaFx in Google Chrome
                  or Microsoft Edge.
                </li>

                <li>
                  Look for the installation icon
                  in the browser address bar.
                </li>

                <li>
                  Alternatively, click the three dots
                  in the top-right corner.
                </li>

                <li>
                  In Chrome, open Cast, save and share.
                </li>

                <li>
                  Select Install page as app if available.
                </li>

                <li>
                  In Microsoft Edge, look under Apps.
                </li>

                <li>
                  Confirm the installation.
                </li>
              </ol>
            </div>
          )}

          <div className="mt-6 space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs text-white/70">
              <span className="mr-2 text-[#d7b56d]">
                ✓
              </span>
              Existing TshedzaFx account
            </p>

            <p className="text-xs text-white/70">
              <span className="mr-2 text-[#d7b56d]">
                ✓
              </span>
              No installation subscription
            </p>

            <p className="text-xs text-white/70">
              <span className="mr-2 text-[#d7b56d]">
                ✓
              </span>
              Future website upgrades supported
            </p>

            <p className="text-xs text-white/70">
              <span className="mr-2 text-[#d7b56d]">
                ✓
              </span>
              Existing online journal records
            </p>
          </div>

          <p className="mt-4 text-[11px] leading-5 text-white/50">
            Internet access is required for online
            features. You may need to sign in again
            after installation. If TshedzaFx is already
            installed, open it from your applications.
          </p>

          <button
            type="button"
            onClick={() =>
              dialogRef.current?.close()
            }
            className="mt-6 w-full rounded-2xl bg-[#d7b56d] px-4 py-3 text-sm font-semibold text-[#090d14] transition-colors hover:bg-[#e5c77f]"
          >
            Got it
          </button>
        </div>
      </dialog>
    </>
  );
}
