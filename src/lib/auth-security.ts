import "server-only";

import {
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

export const AUTH_COOKIE_NAME = "tshedzafx_session";

export const STANDARD_SESSION_SECONDS =
  12 * 60 * 60;

export const REMEMBER_SESSION_SECONDS =
  30 * 24 * 60 * 60;

export const MAX_LOGIN_ATTEMPTS = 5;

export const LOGIN_ATTEMPT_WINDOW_SECONDS =
  15 * 60;

export const MIN_PASSWORD_LENGTH = 12;

export const MAX_PASSWORD_LENGTH = 256;

const SCRYPT_KEY_LENGTH = 64;

const SCRYPT_OPTIONS = {
  N: 131072,
  r: 8,
  p: 1,
  maxmem: 256 * 1024 * 1024,
};

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error(
      "Authentication secret is missing or invalid.",
    );
  }

  return secret;
}

export function normalizeEmail(
  email: string,
): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(
  email: string,
): boolean {
  const normalized = normalizeEmail(email);

  if (
    normalized.length < 5 ||
    normalized.length > 254
  ) {
    return false;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    normalized,
  );
}

export function validatePassword(
  password: string,
): string | null {
  if (
    password.length < MIN_PASSWORD_LENGTH
  ) {
    return `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`;
  }

  if (!password.trim()) {
    return "Password cannot contain only spaces.";
  }

  return null;
}

function derivePasswordKey(
  password: string,
  salt: Buffer,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      SCRYPT_OPTIONS,
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      },
    );
  });
}

export async function hashPassword(
  password: string,
): Promise<string> {
  const validationError =
    validatePassword(password);

  if (validationError) {
    throw new Error(validationError);
  }

  const salt = randomBytes(32);

  const derivedKey =
    await derivePasswordKey(
      password,
      salt,
    );

  return [
    "scrypt",
    "v1",
    salt.toString("hex"),
    derivedKey.toString("hex"),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (
    !password ||
    password.length > MAX_PASSWORD_LENGTH ||
    !storedHash
  ) {
    return false;
  }

  const parts = storedHash.split("$");

  if (parts.length !== 4) {
    return false;
  }

  const [
    algorithm,
    version,
    saltHex,
    hashHex,
  ] = parts;

  if (
    algorithm !== "scrypt" ||
    version !== "v1"
  ) {
    return false;
  }

  if (!/^[a-f0-9]{64}$/i.test(saltHex)) {
    return false;
  }

  if (!/^[a-f0-9]{128}$/i.test(hashHex)) {
    return false;
  }

  const salt = Buffer.from(
    saltHex,
    "hex",
  );

  const expectedHash = Buffer.from(
    hashHex,
    "hex",
  );

  const actualHash =
    await derivePasswordKey(
      password,
      salt,
    );

  if (
    expectedHash.length !==
    actualHash.length
  ) {
    return false;
  }

  return timingSafeEqual(
    expectedHash,
    actualHash,
  );
}

export function generateSessionToken(): string {
  return randomBytes(48).toString(
    "base64url",
  );
}

export function isValidSessionToken(
  token: string,
): boolean {
  return /^[A-Za-z0-9_-]{64}$/.test(
    token,
  );
}

export function hashSessionToken(
  token: string,
): string {
  return createHmac(
    "sha256",
    getAuthSecret(),
  )
    .update("session:")
    .update(token)
    .digest("hex");
}

export function hashLoginIdentifier(
  identifier: string,
): string {
  return createHmac(
    "sha256",
    getAuthSecret(),
  )
    .update("login-attempt:")
    .update(identifier.trim().toLowerCase())
    .digest("hex");
}

export function getSessionDuration(
  rememberMe: boolean,
): number {
  return rememberMe
    ? REMEMBER_SESSION_SECONDS
    : STANDARD_SESSION_SECONDS;
}

export function getSessionExpiry(
  rememberMe: boolean,
): Date {
  const seconds =
    getSessionDuration(rememberMe);

  return new Date(
    Date.now() + seconds * 1000,
  );
}

export function isSessionExpired(
  expiresAt: Date | string,
): boolean {
  const expiry = new Date(
    expiresAt,
  ).getTime();

  return (
    !Number.isFinite(expiry) ||
    expiry <= Date.now()
  );
}

export function getSessionCookieOptions(
  rememberMe: boolean,
) {
  return {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: getSessionDuration(rememberMe),
  };
}

export function getExpiredCookieOptions() {
  return {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  };
}

export function getLoginAttemptCutoff(): Date {
  return new Date(
    Date.now() -
      LOGIN_ATTEMPT_WINDOW_SECONDS * 1000,
  );
}
