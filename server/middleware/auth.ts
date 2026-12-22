import type { NextFunction, Request, Response } from "express";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { ApiError } from "../lib/errors.js";
import { db } from "../db/postgres.js";
import type { AuthenticatedUser } from "../lib/types.js";

let firebaseReady = false;

function initFirebase() {
  if (firebaseReady || getApps().length > 0) {
    firebaseReady = true;
    return;
  }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) return;

  initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  firebaseReady = true;
}

// Read per request rather than at import time, so the flag works however the
// environment is populated (dotenv, test runner, platform settings).
function devTokensAllowed(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_TOKENS === "true";
}

function parseDevToken(token: string): AuthenticatedUser | null {
  if (!devTokensAllowed() || !token.startsWith("dev:")) return null;
  const [, uid, email] = token.split(":");
  if (!uid || !email) return null;
  return { uid, email, displayName: uid };
}

async function resolveUser(token: string): Promise<AuthenticatedUser> {
  const dev = parseDevToken(token);
  if (dev) return dev;

  initFirebase();
  if (!firebaseReady) {
    throw ApiError.unauthorized("Authentication is not configured on this server.");
  }

  try {
    const decoded = await getAuth().verifyIdToken(token);
    if (!decoded.email) throw ApiError.unauthorized("This account has no email address.");
    return {
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name ?? decoded.email.split("@")[0],
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.unauthorized("Your session has expired. Sign in again.");
  }
}

function bearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = bearer(req);
    if (!token) throw ApiError.unauthorized();
    const user = await resolveUser(token);

    await db("users")
      .insert({
        uid: user.uid,
        email: user.email,
        display_name: user.displayName ?? null,
      })
      .onConflict("uid")
      .merge({ email: user.email, updated_at: db.fn.now() });

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = bearer(req);
  if (!token) return next();
  try {
    req.user = await resolveUser(token);
  } catch {
    req.user = undefined;
  }
  next();
}

export function currentUser(req: Request): AuthenticatedUser {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}
