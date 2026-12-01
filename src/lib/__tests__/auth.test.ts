import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

const authState = vi.hoisted(() => ({
  capturedConfig: null as any,
}));

vi.mock("next-auth", () => ({
  default: vi.fn((config: any) => {
    authState.capturedConfig = config;
    return {
      handlers: { GET: vi.fn(), POST: vi.fn() },
      auth: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
    };
  }),
}));

vi.mock("@auth/prisma-adapter", () => ({
  PrismaAdapter: vi.fn(() => ({})),
}));

vi.mock("next-auth/providers/credentials", () => ({
  default: vi.fn((options) => ({ id: "credentials", ...options })),
}));

vi.mock("next-auth/providers/github", () => ({
  default: vi.fn((options) => ({ id: "github", ...options })),
}));

vi.mock("next-auth/providers/google", () => ({
  default: vi.fn((options) => ({ id: "google", ...options })),
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findFirst: vi.fn(),
    },
    workspace: {
      create: vi.fn(),
    },
  },
}));

vi.mock("bcryptjs", () => ({
  default: {
    compare: vi.fn(),
  },
}));

import "@/lib/auth";

describe("lib/auth configuration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function getCredentialsAuthorize() {
    const config = authState.capturedConfig;
    const credentialsProvider = config.providers.find(
      (p: { id?: string; authorize?: unknown }) => p.id === "credentials"
    );
    return credentialsProvider.authorize as (
      credentials?: Record<string, unknown>
    ) => Promise<any>;
  }

  it("should initialize NextAuth with expected providers, callbacks, and events", () => {
    const config = authState.capturedConfig;
    expect(config).toBeTruthy();
    expect(config.session).toEqual({ strategy: "jwt" });
    expect(config.pages).toEqual({ signIn: "/login" });
    expect(config.providers).toHaveLength(3);
    expect(config.events?.createUser).toBeTypeOf("function");
  });

  it("should handle logger errors for CredentialsSignin and other errors", () => {
    const config = authState.capturedConfig;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const credsError = new Error("CredentialsSignin");
    credsError.name = "CredentialsSignin";
    config.logger.error(credsError);
    expect(warnSpy).toHaveBeenCalledWith(
      "[AUTH] Intento de inicio de sesión fallido con credenciales."
    );

    const otherError = new Error("Unexpected auth failure");
    config.logger.error(otherError);
    expect(errorSpy).toHaveBeenCalledWith(otherError);

    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("should return null when credentials are missing", async () => {
    const authorize = getCredentialsAuthorize();
    expect(await authorize({})).toBeNull();
    expect(await authorize({ email: "a@b.com" })).toBeNull();
    expect(await authorize({ password: "123" })).toBeNull();
  });

  it("should return null when user is not found or has no password", async () => {
    const authorize = getCredentialsAuthorize();

    vi.mocked(db.user.findFirst).mockResolvedValueOnce(null as never);
    expect(
      await authorize({ email: "nobody@example.com", password: "secret" })
    ).toBeNull();

    vi.mocked(db.user.findFirst).mockResolvedValueOnce({
      id: "u-1",
      name: "OAuth User",
      email: "oauth@example.com",
      password: null,
    } as never);
    expect(
      await authorize({ email: "oauth@example.com", password: "secret" })
    ).toBeNull();
  });

  it("should return null when password is invalid or compare throws", async () => {
    const authorize = getCredentialsAuthorize();

    vi.mocked(db.user.findFirst).mockResolvedValueOnce({
      id: "u-1",
      name: "Candi",
      email: "candi@example.com",
      password: "hashed-password",
    } as never);
    vi.mocked(bcrypt.compare).mockResolvedValueOnce(false as never);

    expect(
      await authorize({ email: "candi@example.com", password: "wrong" })
    ).toBeNull();

    vi.mocked(db.user.findFirst).mockRejectedValueOnce(new Error("DB error"));
    expect(
      await authorize({ email: "candi@example.com", password: "secret" })
    ).toBeNull();
  });

  it("should return user object when credentials are valid", async () => {
    const authorize = getCredentialsAuthorize();

    vi.mocked(db.user.findFirst).mockResolvedValueOnce({
      id: "u-1",
      name: "Candi",
      email: "candi@example.com",
      password: "hashed-password",
    } as never);
    vi.mocked(bcrypt.compare).mockResolvedValueOnce(true as never);

    const user = await authorize({
      email: "candi@example.com",
      password: "secret",
    });

    expect(user).toEqual({
      id: "u-1",
      name: "Candi",
      email: "candi@example.com",
    });
  });

  it("should populate token id in jwt callback and user id in session callback", async () => {
    const config = authState.capturedConfig;

    const tokenWithUser = await config.callbacks.jwt({
      token: {},
      user: { id: "user-99" },
    });
    expect(tokenWithUser.id).toBe("user-99");

    const tokenWithoutUser = await config.callbacks.jwt({
      token: { id: "user-99" },
      user: undefined,
    });
    expect(tokenWithoutUser.id).toBe("user-99");

    const session = await config.callbacks.session({
      session: { user: { name: "Candi", email: "candi@example.com" } },
      token: { id: "user-99" },
    });
    expect(session.user.id).toBe("user-99");
  });

  it("should create a default workspace on createUser event", async () => {
    const config = authState.capturedConfig;
    vi.mocked(db.workspace.create).mockResolvedValueOnce({ id: "ws-1" } as never);

    await config.events.createUser({
      user: { id: "user-oauth-1", name: "Candi" },
    });

    expect(db.workspace.create).toHaveBeenCalledWith({
      data: {
        name: "Workspace de Candi",
        icon: "📝",
        ownerId: "user-oauth-1",
      },
    });
  });

  it("should use fallback workspace name when user has no name and skip if no id", async () => {
    const config = authState.capturedConfig;
    vi.mocked(db.workspace.create).mockResolvedValueOnce({ id: "ws-2" } as never);

    await config.events.createUser({
      user: { id: "user-oauth-2", name: null },
    });

    expect(db.workspace.create).toHaveBeenCalledWith({
      data: {
        name: "Mi Workspace",
        icon: "📝",
        ownerId: "user-oauth-2",
      },
    });

    await config.events.createUser({
      user: { id: undefined, name: "Ghost" },
    });

    expect(db.workspace.create).toHaveBeenCalledTimes(1);
  });
});