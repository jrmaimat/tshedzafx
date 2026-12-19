import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";

import { db } from "@/db";

import {
  AUTH_COOKIE_NAME,
  MAX_LOGIN_ATTEMPTS,
  MAX_PASSWORD_LENGTH,
  generateSessionToken,
  getExpiredCookieOptions,
  getLoginAttemptCutoff,
  getSessionCookieOptions,
  getSessionExpiry,
  hashLoginIdentifier,
  hashSessionToken,
  isValidEmail,
  isValidSessionToken,
  normalizeEmail,
  verifyPassword,
} from "@/lib/auth-security";

export type AuthenticatedUser = {
  id: number;
  traderId: number;
  email: string;
  sessionId: number;
  expiresAt: string;
};

export type LoginResult =
  | {
      success: true;
    }
  | {
      success: false;
      error: string;
    };

type LoginAccount = {
  id: number;
  trader_id: number;
  email: string;
  password_hash: string;
  is_active: boolean;
};

type SessionRecord = {
  session_id: number;
  user_id: number;
  trader_id: number;
  email: string;
  expires_at: Date | string;
};

const INVALID_LOGIN_MESSAGE =
  "Incorrect email or password.";

const LOCKED_LOGIN_MESSAGE =
  "Too many login attempts. Please wait 15 minutes and try again.";

async function findLoginAccount(
  email: string,
): Promise<LoginAccount | null> {
  const result = await db.execute(sql`
    SELECT
      id,
      trader_id,
      email,
      password_hash,
      is_active
    FROM auth_users
    WHERE LOWER(email) = ${normalizeEmail(email)}
    LIMIT 1
  `);

  const row = result.rows[0] as
    | LoginAccount
    | undefined;

  return row ?? null;
}

async function reserveLoginAttempt(
  identifierHash: string,
): Promise<string | null> {
  const cutoff = getLoginAttemptCutoff();

  return db.transaction(async (tx) => {
    await tx.execute(sql`
      SELECT pg_advisory_xact_lock(
        hashtextextended(${identifierHash}, 0)
      )
    `);

    const result = await tx.execute(sql`
      SELECT COUNT(*)::int AS total
      FROM auth_login_attempts
      WHERE identifier_hash = ${identifierHash}
        AND attempted_at >= ${cutoff.toISOString()}::timestamptz
        AND success = FALSE
    `);

    const count = Number(
      result.rows[0]?.total ?? 0,
    );

    if (count >= MAX_LOGIN_ATTEMPTS) {
      return null;
    }

    const inserted = await tx.execute(sql`
      INSERT INTO auth_login_attempts (
        identifier_hash,
        attempted_at,
        success
      )
      VALUES (
        ${identifierHash},
        NOW(),
        FALSE
      )
      RETURNING id
    `);

    const id = inserted.rows[0]?.id;

    if (id === undefined || id === null) {
      throw new Error(
        "Could not record login attempt.",
      );
    }

    return String(id);
  });
}

async function readSessionToken(): Promise<
  string | null
> {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    AUTH_COOKIE_NAME,
  )?.value;

  if (!token || !isValidSessionToken(token)) {
    return null;
  }

  return token;
}

async function writeSessionCookie(
  token: string,
  rememberMe: boolean,
): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(
    AUTH_COOKIE_NAME,
    token,
    getSessionCookieOptions(rememberMe),
  );
}

async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(
    AUTH_COOKIE_NAME,
    "",
    getExpiredCookieOptions(),
  );
}

export async function loginUser(
  email: string,
  password: string,
  rememberMe: boolean = false,
): Promise<LoginResult> {
  if (
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return {
      success: false,
      error: INVALID_LOGIN_MESSAGE,
    };
  }

  const normalizedEmail =
    normalizeEmail(email);

  if (
    !isValidEmail(normalizedEmail) ||
    !password ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return {
      success: false,
      error: INVALID_LOGIN_MESSAGE,
    };
  }

  try {
    const account = await findLoginAccount(
      normalizedEmail,
    );

    if (!account || !account.is_active) {
      return {
        success: false,
        error: INVALID_LOGIN_MESSAGE,
      };
    }

    const identifierHash =
      hashLoginIdentifier(
        `account:${account.id}`,
      );

    const attemptId =
      await reserveLoginAttempt(
        identifierHash,
      );

    if (!attemptId) {
      return {
        success: false,
        error: LOCKED_LOGIN_MESSAGE,
      };
    }

    const passwordMatches =
      await verifyPassword(
        password,
        account.password_hash,
      );

    if (!passwordMatches) {
      return {
        success: false,
        error: INVALID_LOGIN_MESSAGE,
      };
    }

    const token = generateSessionToken();

    const tokenHash =
      hashSessionToken(token);

    const expiresAt =
      getSessionExpiry(rememberMe);

    const previousToken =
      await readSessionToken();

    const previousTokenHash = previousToken
      ? hashSessionToken(previousToken)
      : null;

    await db.transaction(async (tx) => {
      const activeUser = await tx.execute(sql`
        SELECT id
        FROM auth_users
        WHERE id = ${account.id}
          AND is_active = TRUE
          AND password_hash = ${account.password_hash}
        FOR UPDATE
      `);

      if (activeUser.rows.length === 0) {
        throw new Error(
          "Account is no longer available.",
        );
      }

      await tx.execute(sql`
        UPDATE auth_login_attempts
        SET success = TRUE
        WHERE id = ${attemptId}::bigint
          AND identifier_hash = ${identifierHash}
      `);

      await tx.execute(sql`
        DELETE FROM auth_login_attempts
        WHERE identifier_hash = ${identifierHash}
          AND success = FALSE
          AND id < ${attemptId}::bigint
      `);

      if (previousTokenHash) {
        await tx.execute(sql`
          UPDATE auth_sessions
          SET revoked_at = NOW()
          WHERE token_hash = ${previousTokenHash}
            AND revoked_at IS NULL
        `);
      }

      await tx.execute(sql`
        INSERT INTO auth_sessions (
          user_id,
          token_hash,
          created_at,
          expires_at
        )
        VALUES (
          ${account.id},
          ${tokenHash},
          NOW(),
          ${expiresAt.toISOString()}::timestamptz
        )
      `);

      await tx.execute(sql`
        UPDATE auth_users
        SET last_login_at = NOW()
        WHERE id = ${account.id}
      `);

      await tx.execute(sql`
        DELETE FROM auth_sessions
        WHERE user_id = ${account.id}
          AND (
            expires_at <= NOW()
            OR revoked_at IS NOT NULL
          )
      `);

      await tx.execute(sql`
        DELETE FROM auth_login_attempts
        WHERE attempted_at <
          NOW() - INTERVAL '7 days'
      `);
    });

    await writeSessionCookie(
      token,
      rememberMe,
    );

    return {
      success: true,
    };
  } catch {
    console.error(
      "TshedzaFx authentication failed.",
    );

    return {
      success: false,
      error:
        "Unable to sign in right now. Please try again.",
    };
  }
}

export async function getCurrentUser(): Promise<
  AuthenticatedUser | null
> {
  const token = await readSessionToken();

  if (!token) {
    return null;
  }

  const tokenHash =
    hashSessionToken(token);

  const result = await db.execute(sql`
    SELECT
      s.id AS session_id,
      u.id AS user_id,
      u.trader_id,
      u.email,
      s.expires_at
    FROM auth_sessions AS s
    INNER JOIN auth_users AS u
      ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND u.is_active = TRUE
    LIMIT 1
  `);

  const row = result.rows[0] as
    | SessionRecord
    | undefined;

  if (!row) {
    return null;
  }

  return {
    id: Number(row.user_id),
    traderId: Number(row.trader_id),
    email: row.email,
    sessionId: Number(row.session_id),
    expiresAt: new Date(
      row.expires_at,
    ).toISOString(),
  };
}

export async function requireAuth(): Promise<
  AuthenticatedUser
> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function isAuthenticated(): Promise<boolean> {
  const user = await getCurrentUser();

  return user !== null;
}

export async function logoutUser(): Promise<void> {
  const token = await readSessionToken();

  try {
    if (token) {
      const tokenHash =
        hashSessionToken(token);

      await db.execute(sql`
        UPDATE auth_sessions
        SET revoked_at = NOW()
        WHERE token_hash = ${tokenHash}
          AND revoked_at IS NULL
      `);
    }
  } finally {
    await clearSessionCookie();
  }
}

export async function logoutAllSessions(): Promise<void> {
  const user = await getCurrentUser();

  try {
    if (user) {
      await db.execute(sql`
        UPDATE auth_sessions
        SET revoked_at = NOW()
        WHERE user_id = ${user.id}
          AND revoked_at IS NULL
      `);
    }
  } finally {
    await clearSessionCookie();
  }
}

export async function getActiveSessionCount(): Promise<number> {
  const user = await getCurrentUser();

  if (!user) {
    return 0;
  }

  const result = await db.execute(sql`
    SELECT COUNT(*)::int AS total
    FROM auth_sessions
    WHERE user_id = ${user.id}
      AND revoked_at IS NULL
      AND expires_at > NOW()
  `);

  return Number(
    result.rows[0]?.total ?? 0,
  );
}
