import { clerkClient, getAuth } from "@clerk/express";
import { verifyToken as verifyClerkToken } from "@clerk/backend";
import { verifyToken as verifyLocalToken } from "../lib/auth.js";
import { findUserByEmail, findUserById, upsertAuthUser } from "../lib/mongoStore.js";

function splitList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
const isProduction = process.env.NODE_ENV === "production";
const clerkProfileCache = new Map();
const clerkProfileCacheTtlMs = 60_000;

function getAuthorizedParties() {
  const configuredParties = splitList(process.env.CLERK_AUTHORIZED_PARTIES);
  return configuredParties.length ? configuredParties : undefined;
}

function getClaimEmail(claims = {}) {
  return (
    claims.email ||
    claims.email_address ||
    claims.primary_email_address ||
    claims?.emailAddress ||
    claims?.primaryEmailAddress ||
    claims?.public_metadata?.email ||
    claims?.private_metadata?.email ||
    claims?.publicMetadata?.email ||
    claims?.privateMetadata?.email ||
    ""
  );
}

function getClaimName(claims = {}) {
  return claims.name || claims.full_name || [claims.first_name, claims.last_name].filter(Boolean).join(" ") || "";
}

function getClaimUserId(claims = {}) {
  return claims.sub || claims.userId || claims.user_id || "";
}

async function hydrateClerkUser(authUser) {
  if (!authUser.id || authUser.email) {
    return authUser;
  }

  const cached = clerkProfileCache.get(authUser.id);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...authUser, ...(await cached.profile) };
  }

  const profile = clerkClient.users.getUser(authUser.id)
    .then((clerkUser) => {
      const primaryEmail = clerkUser.emailAddresses?.find((email) => email.id === clerkUser.primaryEmailAddressId);
      return {
        email: primaryEmail?.emailAddress || clerkUser.emailAddresses?.[0]?.emailAddress || "",
        name: clerkUser.fullName || [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ")
      };
    })
    .catch((error) => {
      clerkProfileCache.delete(authUser.id);
      throw error;
    });
  clerkProfileCache.set(authUser.id, { profile, expiresAt: Date.now() + clerkProfileCacheTtlMs });

  try {
    const clerkProfile = await profile;
    return {
      ...authUser,
      email: clerkProfile.email || authUser.email || "",
      name: authUser.name || clerkProfile.name || ""
    };
  } catch (error) {
    console.warn("Unable to hydrate Clerk user:", error?.message || error);
    return authUser;
  }
}


function isLocalDevRequest(req) {
  const origin = req.headers.origin || "";
  return process.env.NODE_ENV === "development" && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}

async function loadLocalDevUser(req) {
  const email = String(req.headers["x-user-email"] || "").trim().toLowerCase();
  if (!email || !isLocalDevRequest(req)) return null;
  return upsertAuthUser({ id: `local-${email}`, email, name: email });
}
async function loadStoredUser(authUser) {
  const hydratedUser = await hydrateClerkUser(authUser);
  const storedUser = await upsertAuthUser(hydratedUser);
  return {
    ...hydratedUser,
    ...storedUser,
    id: storedUser?.id || hydratedUser.id,
    email: storedUser?.email || hydratedUser.email,
    role: storedUser?.role || "customer"
  };
}

export async function optionalAuth(req, _res, next) {
  try {
    const auth = getAuth(req, { acceptsToken: "any" });

    if (auth?.userId) {
      req.user = await loadStoredUser({
        id: auth.userId,
        email: getClaimEmail(auth.sessionClaims),
        name: getClaimName(auth.sessionClaims),
        claims: auth.sessionClaims
      });
      return next();
    }
  } catch (error) {
    console.warn("Unable to read Clerk auth from request:", error?.message || error);
    // Clerk middleware is optional so local JWT auth can still work in older sessions.
  }

  // Production accepts Clerk sessions only; legacy local JWTs are development-only.
  if (isProduction) return next();

  const localDevUser = await loadLocalDevUser(req);
  if (localDevUser?.id) {
    req.user = localDevUser;
    return next();
  }

  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return next();
  }

  const token = authHeader.slice(7);

  try {
    if (!process.env.CLERK_SECRET_KEY) {
      throw new Error("CLERK_SECRET_KEY is not configured.");
    }

    const clerkClaims = await verifyClerkToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
      authorizedParties: getAuthorizedParties()
    });
    const clerkUserId = getClaimUserId(clerkClaims);

    if (clerkUserId) {
      req.user = await loadStoredUser({
        id: clerkUserId,
        email: getClaimEmail(clerkClaims),
        name: getClaimName(clerkClaims),
        claims: clerkClaims
      });
      return next();
    }
  } catch (error) {
    console.warn("Unable to verify Clerk bearer token:", error?.message || error);
    // Not a Clerk token; try the legacy local JWT fallback below.
  }

  try {
    const localDevUser = await loadLocalDevUser(req);
    if (localDevUser?.id) {
      req.user = localDevUser;
      return next();
    }

    const tokenUser = verifyLocalToken(token);
    const storedUser = (await findUserById(tokenUser.id)) || (await findUserByEmail(tokenUser.email));

    if (!storedUser?.id) {
      return next();
    }

    req.user = {
      ...storedUser,
      id: storedUser.id,
      email: storedUser.email,
      role: storedUser.role || "customer"
    };
    return next();
  } catch {
    return next();
  }
}

export async function requireAuth(req, res, next) {
  await optionalAuth(req, res, () => {});

  if (!req.user?.id) {
    if (!req.headers.authorization?.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authentication required." });
    }

    return res.status(401).json({
      message: "Invalid or expired token. Please sign out, check your system clock, then sign in again."
    });
  }

  return next();
}

export async function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Admin access required." });
  }

  return next();
}




