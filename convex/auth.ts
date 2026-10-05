import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const PBKDF2_ITERATIONS = 100_000;
const encoder = new TextEncoder();

// PBKDF2-SHA256 with a random salt, stored as hex (Web Crypto, Convex-safe).
export async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Creates an account and signs the user in, returning a session token.
 * Returns { error } instead of throwing so the client can show a clean
 * message without Convex's internal error wrapping.
 */
export const createAccount = mutation({
  args: { email: v.string(), name: v.string(), password: v.string() },
  handler: async (ctx, { email, name, password }) => {
    const normalized = normalizeEmail(email);
    if (!normalized.includes("@") || normalized.length < 5) {
      return { error: "Please enter a valid email address." };
    }
    if (name.trim().length < 2) {
      return { error: "Please enter your name." };
    }
    if (password.length < 6) {
      return { error: "Password must be at least 6 characters." };
    }

    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .unique();
    if (existing !== null) {
      return { error: "An account with this email already exists." };
    }

    const salt = randomHex(16);
    const userId = await ctx.db.insert("users", {
      email: normalized,
      name: name.trim(),
      passwordHash: await hashPassword(password, salt),
      salt,
    });

    const token = randomHex(32);
    await ctx.db.insert("sessions", { userId, token, createdAt: Date.now() });

    return { token, user: { id: userId, email: normalized, name: name.trim() } };
  },
});

/** Verifies credentials and returns a session token. */
export const login = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { email, password }) => {
    const normalized = normalizeEmail(email);
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .unique();
    if (user === null || (await hashPassword(password, user.salt)) !== user.passwordHash) {
      return { error: "Incorrect email or password." };
    }

    const token = randomHex(32);
    await ctx.db.insert("sessions", { userId: user._id, token, createdAt: Date.now() });

    return { token, user: { id: user._id, email: user.email, name: user.name } };
  },
});

/** Terminates the caller's session so the token becomes unusable. */
export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (session !== null) {
      await ctx.db.delete(session._id);
    }
    return null;
  },
});

/** Returns the logged-in user for a session token, or null when not logged in. */
export const me = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (session === null) {
      return null;
    }
    const user = await ctx.db.get(session.userId);
    if (user === null) {
      return null;
    }
    return { id: user._id, email: user.email, name: user.name };
  },
});