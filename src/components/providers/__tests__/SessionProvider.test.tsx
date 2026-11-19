import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SessionProvider } from "@/components/providers/SessionProvider";

vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="next-auth-session-provider">{children}</div>
  ),
}));

describe("SessionProvider", () => {
  it("should render children inside NextAuthSessionProvider", () => {
    render(
      <SessionProvider>
        <span>Hijo de sesión</span>
      </SessionProvider>
    );

    expect(screen.getByTestId("next-auth-session-provider")).toBeInTheDocument();
    expect(screen.getByText("Hijo de sesión")).toBeInTheDocument();
  });
});