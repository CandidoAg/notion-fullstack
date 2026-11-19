import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsModal } from "@/components/modals/SettingsModal";
import {
  getUserWorkspaces,
  updateWorkspace,
  deleteWorkspace,
} from "@/actions/documents";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(() => ({
    data: {
      user: {
        name: "Candi",
        email: "candi@example.com",
      },
    },
  })),
}));

vi.mock("@/components/ui/ThemeToggle", () => ({
  ThemeToggle: () => <button type="button">Toggle Theme</button>,
}));

vi.mock("@/actions/documents", () => ({
  getUserWorkspaces: vi.fn(),
  updateWorkspace: vi.fn(),
  deleteWorkspace: vi.fn(),
}));

describe("SettingsModal", () => {
  const onClose = vi.fn();
  const onWorkspaceDeleted = vi.fn();
  const onWorkspaceUpdated = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render user info in General tab and load workspaces when opened", async () => {
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Trabajo" },
    ] as never);

    render(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        activeWorkspaceId="ws-1"
        onWorkspaceDeleted={onWorkspaceDeleted}
        onWorkspaceUpdated={onWorkspaceUpdated}
      />
    );

    expect(screen.getByText("Candi")).toBeInTheDocument();
    expect(screen.getByText("candi@example.com")).toBeInTheDocument();

    await waitFor(() => {
      expect(getUserWorkspaces).toHaveBeenCalledTimes(1);
    });
  });

  it("should rename a workspace and dispatch workspaces-updated event", async () => {
    const user = userEvent.setup();
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Trabajo" },
    ] as never);
    vi.mocked(updateWorkspace).mockResolvedValueOnce({} as never);

    render(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        activeWorkspaceId="ws-1"
        onWorkspaceUpdated={onWorkspaceUpdated}
      />
    );

    await user.click(screen.getByRole("tab", { name: /workspaces/i }));
    expect(await screen.findByText("Personal")).toBeInTheDocument();

    const personalRow = screen
      .getByText("Personal")
      .closest("div.flex.items-center.justify-between")!;
    await user.click(within(personalRow as HTMLElement).getByTitle("Renombrar workspace"));

    const input = screen.getByDisplayValue("Personal");
    await user.clear(input);
    await user.type(input, "Notas Personales{Enter}");

    await waitFor(() => {
      expect(updateWorkspace).toHaveBeenCalledWith({
        id: "ws-1",
        name: "Notas Personales",
      });
      expect(onWorkspaceUpdated).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: "workspaces-updated" })
      );
    });

    dispatchSpy.mockRestore();
  });

  it("should confirm and delete a non-active workspace", async () => {
    const user = userEvent.setup();
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Temporal" },
    ] as never);
    vi.mocked(deleteWorkspace).mockResolvedValueOnce({} as never);

    render(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        activeWorkspaceId="ws-1"
        onWorkspaceDeleted={onWorkspaceDeleted}
      />
    );

    await user.click(screen.getByRole("tab", { name: /workspaces/i }));
    await screen.findByText("Temporal");

    const temporalRow = screen
      .getByText("Temporal")
      .closest("div.flex.items-center.justify-between")!;
    await user.click(within(temporalRow as HTMLElement).getByTitle("Eliminar workspace"));

    const confirmBtn = await screen.findByRole("button", { name: /sí, borrar/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(deleteWorkspace).toHaveBeenCalledWith("ws-2");
      expect(onWorkspaceDeleted).toHaveBeenCalledWith("ws-2", "ws-1");
    });
  });

  it("should show appearance tab with ThemeToggle", async () => {
    const user = userEvent.setup();
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([]);

    render(<SettingsModal isOpen={true} onClose={onClose} />);

    await user.click(screen.getByRole("tab", { name: /apariencia/i }));
    expect(screen.getByText("Modo Oscuro / Claro")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toggle Theme" })
    ).toBeInTheDocument();
  });

  it("should handle closed modal and error branches when renaming or deleting workspaces", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <SettingsModal isOpen={false} onClose={onClose} activeWorkspaceId="ws-1" />
    );
    expect(getUserWorkspaces).not.toHaveBeenCalled();

    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Temporal" },
    ] as never);
    vi.mocked(updateWorkspace).mockRejectedValueOnce(new Error("Fallo al renombrar"));
    vi.mocked(deleteWorkspace).mockRejectedValueOnce(new Error("Fallo al borrar"));

    rerender(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        activeWorkspaceId="ws-1"
        onWorkspaceDeleted={onWorkspaceDeleted}
        onWorkspaceUpdated={onWorkspaceUpdated}
      />
    );

    await user.click(screen.getByRole("tab", { name: /workspaces/i }));
    expect(await screen.findByText("Personal")).toBeInTheDocument();

    // Error al renombrar
    const personalRow = screen
      .getByText("Personal")
      .closest("div.flex.items-center.justify-between")!;
    await user.click(within(personalRow as HTMLElement).getByTitle("Renombrar workspace"));
    const input = screen.getByDisplayValue("Personal");
    await user.clear(input);
    await user.type(input, "Nuevo Nombre{Enter}");

    expect(await screen.findByText("Fallo al renombrar")).toBeInTheDocument();

    // Error al borrar
    const temporalRow = screen
      .getByText("Temporal")
      .closest("div.flex.items-center.justify-between")!;
    await user.click(within(temporalRow as HTMLElement).getByTitle("Eliminar workspace"));
    await user.click(await screen.findByRole("button", { name: /sí, borrar/i }));

    expect(await screen.findByText("Fallo al borrar")).toBeInTheDocument();
  });
});