import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthForm } from "@/components/auth/AuthForm";
import { signIn } from "next-auth/react";

const pushMock = vi.fn();
let searchParamsValue = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => searchParamsValue,
}));

vi.mock("next-auth/react", () => ({
  signIn: vi.fn(),
}));

describe("AuthForm Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchParamsValue = new URLSearchParams();
  });

  it("should render login form elements", () => {
    render(<AuthForm mode="login" />);

    expect(screen.getByPlaceholderText(/correo@ejemplo\.com/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/••••••••/i)).toBeDefined();
    expect(screen.queryByPlaceholderText(/tu nombre/i)).toBeNull();
  });

  it("should render register form elements including username", () => {
    render(<AuthForm mode="register" />);

    expect(screen.getByPlaceholderText(/tu nombre/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/nombre@ejemplo\.com/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/••••••••/i)).toBeDefined();
  });

  it("should show error message when searchParams has error", () => {
    searchParamsValue = new URLSearchParams("error=CredentialsSignin");

    render(<AuthForm mode="login" />);

    expect(
      screen.getByText(/correo electrónico o contraseña incorrectos\./i)
    ).toBeDefined();
  });

  it("should show error message on failed credentials login", async () => {
    vi.mocked(signIn).mockResolvedValueOnce({ error: "CredentialsSignin" } as never);

    render(<AuthForm mode="login" />);

    fireEvent.change(screen.getByPlaceholderText(/correo@ejemplo\.com/i), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: "wrongpass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText(/credenciales incorrectas\./i)).toBeDefined();
    });
  });

  it("should redirect to / on successful credentials login", async () => {
    vi.mocked(signIn).mockResolvedValueOnce({ ok: true } as never);

    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { href: "" },
    });

    render(<AuthForm mode="login" />);

    fireEvent.change(screen.getByPlaceholderText(/correo@ejemplo\.com/i), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(window.location.href).toBe("/");
    });

    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("should register user and redirect to /login on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: "Created" }),
      })
    );

    render(<AuthForm mode="register" />);

    fireEvent.change(screen.getByPlaceholderText(/tu nombre/i), {
      target: { value: "Candi" },
    });
    fireEvent.change(screen.getByPlaceholderText(/nombre@ejemplo\.com/i), {
      target: { value: "candi@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/login");
    });

    vi.unstubAllGlobals();
  });

  it("should show api error message when registration fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: "El correo ya está registrado" }),
      })
    );

    render(<AuthForm mode="register" />);

    fireEvent.change(screen.getByPlaceholderText(/tu nombre/i), {
      target: { value: "Candi" },
    });
    fireEvent.change(screen.getByPlaceholderText(/nombre@ejemplo\.com/i), {
      target: { value: "candi@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    await waitFor(() => {
      expect(screen.getByText(/el correo ya está registrado/i)).toBeDefined();
    });

    vi.unstubAllGlobals();
  });

  it("should show network error message when submit throws", async () => {
    vi.mocked(signIn).mockRejectedValueOnce(new Error("Network down"));

    render(<AuthForm mode="login" />);

    fireEvent.change(screen.getByPlaceholderText(/correo@ejemplo\.com/i), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/ocurrió un error inesperado de red\./i)
      ).toBeDefined();
    });
  });
});