import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { SessionUser } from "./types";

const SESSION_KEY = "reciperush_session";

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null; // storage unavailable (private window, blocked site data, …)
  }
}

function storeToken(token: string | null) {
  try {
    if (token === null) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, token);
    }
  } catch {
    // ignore — the session still works for this page load
  }
}

export type Session = {
  token: string;
  user: SessionUser;
};

/**
 * Auth state backed by a Convex session token kept in localStorage.
 * The token is validated server-side; a stale token (e.g. a terminated
 * session) is treated as logged out.
 */
export function useSession(): {
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, name: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
} {
  const [token, setToken] = useState(readStoredToken);

  // An empty token looks up to nothing server-side; harmless no-op query.
  const user = useQuery(api.auth.me, { token: token ?? "" });
  const logoutMutation = useMutation(api.auth.logout);
  const loginMutation = useMutation(api.auth.login);
  const createAccountMutation = useMutation(api.auth.createAccount);

  useEffect(() => {
    if (token !== null && user === null) {
      // Session no longer valid server-side — drop the stale token from storage.
      storeToken(null);
    }
  }, [token, user]);

  const acceptToken = (newToken: string) => {
    storeToken(newToken);
    setToken(newToken);
  };

  const signIn = async (email: string, password: string) => {
    const result = await loginMutation({ email, password });
    if ("error" in result) {
      throw new Error(result.error);
    }
    acceptToken(result.token);
  };

  const signUp = async (email: string, name: string, password: string) => {
    const result = await createAccountMutation({ email, name, password });
    if ("error" in result) {
      throw new Error(result.error);
    }
    acceptToken(result.token);
  };

  const signOut = async () => {
    if (token !== null) {
      await logoutMutation({ token });
    }
    storeToken(null);
    setToken(null);
  };

  return {
    session: token !== null && user ? { token, user } : null,
    loading: token !== null && user === undefined,
    signIn,
    signUp,
    signOut,
  };
}