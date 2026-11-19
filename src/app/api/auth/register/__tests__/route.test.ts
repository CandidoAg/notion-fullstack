import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/auth/register/route";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn(),
  },
}));

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 400 when required fields are missing", async () => {
    const res = await POST(makeRequest({ email: "test@example.com" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.message).toBe(
      "Faltan datos obligatorios (nombre, email y contraseña)."
    );
  });

  it("should return 400 when email is already registered", async () => {
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({
      id: "user-1",
      email: "test@example.com",
    } as never);

    const res = await POST(
      makeRequest({
        name: "Candi",
        email: "test@example.com",
        password: "secret123",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.message).toBe("El correo electrónico ya está registrado.");
  });

  it("should hash password, create user, and return 201 on success", async () => {
    vi.mocked(db.user.findUnique).mockResolvedValueOnce(null as never);
    vi.mocked(bcrypt.hash).mockResolvedValueOnce("hashed-password" as never);
    vi.mocked(db.user.create).mockResolvedValueOnce({
      id: "user-123",
      name: "Candi",
      email: "candi@example.com",
      password: "hashed-password",
    } as never);

    const res = await POST(
      makeRequest({
        name: "Candi",
        email: "candi@example.com",
        password: "secret123",
      })
    );
    const data = await res.json();

    expect(bcrypt.hash).toHaveBeenCalledWith("secret123", 10);
    expect(db.user.create).toHaveBeenCalledWith({
      data: {
        name: "Candi",
        email: "candi@example.com",
        password: "hashed-password",
      },
    });
    expect(res.status).toBe(201);
    expect(data.message).toBe("Usuario creado correctamente");
    expect(data.user).toEqual({
      id: "user-123",
      email: "candi@example.com",
    });
  });

  it("should return 500 when an unexpected error occurs", async () => {
    vi.mocked(db.user.findUnique).mockRejectedValueOnce(new Error("DB down"));

    const res = await POST(
      makeRequest({
        name: "Candi",
        email: "candi@example.com",
        password: "secret123",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.message).toBe("Error interno del servidor al registrar.");
  });
});