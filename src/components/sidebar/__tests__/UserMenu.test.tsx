import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserMenu } from "@/components/sidebar/UserMenu";
import { getUserWorkspaces } from "@/actions/documents";
import { signOut, useSession } from "next-auth/react";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/actions/documents", () => ({
  getUserWorkspaces: vi.fn(),
}));

describe("UserMenu", () => {
  const onOpenSettings = vi.fn();
  const onOpenNewWorkspace = vi.fn();
  const onSelectWorkspace = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReturnValue({
      status: "authenticated",
      data: {
        user: {
          name: "Candi",
          email: "candi@example.com",
          image: "",
        },
      },
      update: vi.fn(),
    } as never);
  });

  it("should not load workspaces when user is unauthenticated", () => {
    vi.mocked(useSession).mockReturnValueOnce({
      status: "unauthenticated",
      data: null,
      update: vi.fn(),
    } as never);

    render(
      <UserMenu
        onOpenSettings={onOpenSettings}
        onOpenNewWorkspace={onOpenNewWorkspace}
        onSelectWorkspace={onSelectWorkspace}
      />
    );

    expect(screen.getByText("Workspace de Usuario")).toBeInTheDocument();
    expect(getUserWorkspaces).not.toHaveBeenCalled();
  });

  it("should render active workspace name and load workspaces on mount", async () => {
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Trabajo" },
    ] as never);

    render(
      <UserMenu
        activeWorkspaceId="ws-2"
        onOpenSettings={onOpenSettings}
        onOpenNewWorkspace={onOpenNewWorkspace}
        onSelectWorkspace={onSelectWorkspace}
      />
    );

    expect(await screen.findByText("Trabajo")).toBeInTheDocument();
    expect(getUserWorkspaces).toHaveBeenCalledTimes(1);
  });

  it("should allow selecting a workspace, opening new workspace modal, settings, and signing out", async () => {
    const user = userEvent.setup();
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Trabajo" },
    ] as never);

    render(
      <UserMenu
        activeWorkspaceId="ws-1"
        onOpenSettings={onOpenSettings}
        onOpenNewWorkspace={onOpenNewWorkspace}
        onSelectWorkspace={onSelectWorkspace}
      />
    );

    await screen.findByText("Personal");

    // Abrir menú desplegable
    await user.click(screen.getByRole("button", { name: /personal/i }));
    expect(await screen.findByText("candi@example.com")).toBeInTheDocument();

    // Seleccionar otro workspace
    await user.click(screen.getByText("Trabajo"));
    expect(onSelectWorkspace).toHaveBeenCalledWith("ws-2");

    // Abrir crear workspace
    await user.click(screen.getByRole("button", { name: /personal/i }));
    await user.click(screen.getByText(/crear o unirse a workspace/i));
    expect(onOpenNewWorkspace).toHaveBeenCalledTimes(1);

    // Abrir ajustes
    await user.click(screen.getByRole("button", { name: /personal/i }));
    await user.click(screen.getByText(/ajustes/i));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);

    // Cerrar sesión
    await user.click(screen.getByRole("button", { name: /personal/i }));
    await user.click(screen.getByText(/cerrar sesión/i));
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/login" });
  });

  it("should use fallback user info, handle errors, and refresh workspaces on workspaces-updated event", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.mocked(useSession).mockReturnValue({
      status: "authenticated",
      data: { user: { name: null, email: null, image: null } },
      update: vi.fn(),
    } as never);

    vi.mocked(getUserWorkspaces)
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce([{ id: "ws-1", name: "Actualizado" }] as never);

    render(
      <UserMenu
        onOpenSettings={onOpenSettings}
        onOpenNewWorkspace={onOpenNewWorkspace}
        onSelectWorkspace={onSelectWorkspace}
      />
    );

    expect(await screen.findByText("Workspace de Usuario")).toBeInTheDocument();
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al cargar workspaces:",
        expect.any(Error)
      );
    });

    await act(async () => {
      window.dispatchEvent(new Event("workspaces-updated"));
    });

    expect(await screen.findByText("Actualizado")).toBeInTheDocument();
    expect(getUserWorkspaces).toHaveBeenCalledTimes(2);

    consoleSpy.mockRestore();
  });
});