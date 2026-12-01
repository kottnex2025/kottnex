import jwt from "jsonwebtoken";

const TOKEN_EXPIRES_IN = "7d";

function getJwtSecret() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Local JWT authentication is disabled in production.");
  }
  return process.env.JWT_SECRET || "kotnex-dev-secret";
}

export function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: TOKEN_EXPIRES_IN });
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}
