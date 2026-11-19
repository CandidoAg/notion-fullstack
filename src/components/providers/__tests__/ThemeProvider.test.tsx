import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/providers/ThemeProvider";

vi.mock("next-themes", () => ({
  ThemeProvider: ({
    children,
    attribute,
    defaultTheme,
  }: {
    children: React.ReactNode;
    attribute?: string;
    defaultTheme?: string;
  }) => (
    <div
      data-testid="next-themes-provider"
      data-attribute={attribute}
      data-default-theme={defaultTheme}
    >
      {children}
    </div>
  ),
}));

describe("ThemeProvider", () => {
  it("should render children and forward theme props to NextThemesProvider", () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="system">
        <span>Hijo de tema</span>
      </ThemeProvider>
    );

    const provider = screen.getByTestId("next-themes-provider");
    expect(provider).toBeInTheDocument();
    expect(provider).toHaveAttribute("data-attribute", "class");
    expect(provider).toHaveAttribute("data-default-theme", "system");
    expect(screen.getByText("Hijo de tema")).toBeInTheDocument();
  });
});