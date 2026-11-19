import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/sidebar/Sidebar";
import {
  createDocument,
  getDocuments,
  getOrCreateWorkspace,
  archiveDocument,
  updateDocument,
  createWorkspace,
  getUserWorkspaces,
} from "@/actions/documents";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: pushMock })),
  usePathname: vi.fn(() => "/"),
}));

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
}));

vi.mock("@/actions/documents", () => ({
  createDocument: vi.fn(),
  getDocuments: vi.fn(),
  getOrCreateWorkspace: vi.fn(),
  getUserWorkspaces: vi.fn(),
  archiveDocument: vi.fn(),
  updateDocument: vi.fn(),
  createWorkspace: vi.fn(),
}));

vi.mock("@/components/sidebar/UserMenu", () => ({
  UserMenu: ({
    onOpenSettings,
    onOpenNewWorkspace,
    onSelectWorkspace,
  }: {
    onOpenSettings: () => void;
    onOpenNewWorkspace: () => void;
    onSelectWorkspace: (id: string) => void;
  }) => (
    <div>
      <button type="button" onClick={onOpenSettings}>
        Mock UserMenu Settings
      </button>
      <button type="button" onClick={onOpenNewWorkspace}>
        Mock UserMenu New WS
      </button>
      <button type="button" onClick={() => onSelectWorkspace("ws-2")}>
        Mock Switch WS
      </button>
    </div>
  ),
}));

vi.mock("@/components/modals/SettingsModal", () => ({
  SettingsModal: ({
    isOpen,
    onClose,
    onWorkspaceDeleted,
    onWorkspaceUpdated,
  }: {
    isOpen: boolean;
    onClose?: () => void;
    onWorkspaceDeleted?: (deletedId: string, fallbackId: string) => void;
    onWorkspaceUpdated?: () => void;
  }) =>
    isOpen ? (
      <div data-testid="settings-modal">
        <span>Settings Open</span>
        <button type="button" onClick={() => onClose?.()}>
          Close Settings
        </button>
        <button type="button" onClick={() => void onWorkspaceUpdated?.()}>
          Trigger Update WS
        </button>
        <button
          type="button"
          onClick={() => void onWorkspaceDeleted?.("ws-1", "ws-2")}
        >
          Trigger Delete WS
        </button>
        <button
          type="button"
          onClick={() => void onWorkspaceDeleted?.("ws-99", "ws-2")}
        >
          Trigger Delete Non-Active WS
        </button>
        <button
          type="button"
          onClick={() => void onWorkspaceDeleted?.("ws-2", "ws-1")}
        >
          Trigger Delete Active WS
        </button>
      </div>
    ) : null,
}));

vi.mock("@/components/modals/WorkspaceModal", () => ({
  WorkspaceModal: ({
    isOpen,
    onClose,
    onCreate,
  }: {
    isOpen: boolean;
    onClose?: () => void;
    onCreate: (name: string) => Promise<void>;
  }) =>
    isOpen ? (
      <div data-testid="workspace-modal">
        <button type="button" onClick={() => onClose?.()}>
          Close WS Modal
        </button>
        <button type="button" onClick={() => void onCreate("Nuevo WS")}>
          Confirm Create WS
        </button>
      </div>
    ) : null,
}));

const mockWorkspaces = [{ id: "ws-1", name: "Personal" }];

async function openRenameInput(user: ReturnType<typeof userEvent.setup>, title: string) {
  const docRow = (await screen.findByText(title)).closest("div.group")!;
  await user.click(docRow.querySelector("button")!);
  await user.click(await screen.findByText("Renombrar"));
  return screen.findByDisplayValue(title);
}

describe("Sidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(usePathname).mockReturnValue("/");
    vi.mocked(useSession).mockReturnValue({
      status: "authenticated",
      data: { user: { name: "Candi", email: "candi@example.com" } },
      update: vi.fn(),
    } as never);
  });

  it("renders empty state when unauthenticated", async () => {
    vi.mocked(useSession).mockReturnValue({
      status: "unauthenticated",
      data: null,
      update: vi.fn(),
    } as never);

    render(<Sidebar />);

    expect(await screen.findByText("No hay páginas")).toBeInTheDocument();
    expect(getUserWorkspaces).not.toHaveBeenCalled();
  });

  it("loads fallback workspace when none exist and renders empty title fallback", async () => {
    localStorage.setItem("opennotion_active_workspace", "ws-invalido");
    vi.mocked(usePathname).mockReturnValue("/doc/doc-1");
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([] as never);
    vi.mocked(getOrCreateWorkspace).mockResolvedValueOnce({
      id: "ws-default",
      name: "Default",
    } as never);
    vi.mocked(getDocuments).mockResolvedValueOnce([
      { id: "doc-1", title: "", icon: null },
    ] as never);

    render(<Sidebar />);

    expect(await screen.findByText("Sin título")).toBeInTheDocument();
    expect(getOrCreateWorkspace).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("opennotion_active_workspace")).toBe("ws-default");
  });

  it("respects valid saved workspace from localStorage and shows loading/creating states", async () => {
    localStorage.setItem("opennotion_active_workspace", "ws-2");

    let resolveWs!: (v: unknown) => void;
    vi.mocked(getUserWorkspaces).mockReturnValueOnce(
      new Promise((r) => {
        resolveWs = r;
      }) as never
    );

    render(<Sidebar />);
    expect(screen.getByText(/cargando/i)).toBeInTheDocument();

    vi.mocked(getDocuments).mockResolvedValueOnce([] as never);
    let resolveCreate!: (v: unknown) => void;
    vi.mocked(createDocument).mockReturnValueOnce(
      new Promise((r) => {
        resolveCreate = r;
      }) as never
    );

    await act(async () => {
      resolveWs([
        { id: "ws-1", name: "Personal" },
        { id: "ws-2", name: "Trabajo" },
      ]);
    });
    await screen.findByText("No hay páginas");
    expect(getDocuments).toHaveBeenCalledWith("ws-2");

    const addBtn = screen.getByText("Privado").parentElement!.querySelector("button")!;
    fireEvent.click(addBtn);
    await waitFor(() => expect(addBtn).toBeDisabled());

    await act(async () => {
      resolveCreate({
        id: "doc-slow",
        title: "Sin título",
        icon: null,
        workspaceId: "ws-2",
      });
    });
    await waitFor(() => expect(addBtn).not.toBeDisabled());
  });

  it("creates documents in active or another workspace, navigates with Enter key, and handles remote title updates", async () => {
    const user = userEvent.setup();
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce(mockWorkspaces as never);
    vi.mocked(getDocuments)
      .mockResolvedValueOnce([{ id: "doc-1", title: "Nota 1", icon: null }] as never)
      .mockResolvedValueOnce([{ id: "doc-2", title: "Doc WS2", icon: null }] as never);
    vi.mocked(createDocument)
      .mockResolvedValueOnce({
        id: "doc-same-ws",
        title: "Nota Mismo WS",
        icon: null,
        workspaceId: "ws-1",
      } as never)
      .mockResolvedValueOnce({
        id: "doc-2",
        title: "Sin título",
        icon: null,
        workspaceId: "ws-2",
      } as never);

    render(<Sidebar />);
    const docLink = await screen.findByRole("link", { name: /nota 1/i });

    fireEvent.keyDown(docLink, { key: "Enter", code: "Enter" });
    expect(pushMock).toHaveBeenCalledWith("/doc/doc-1");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("document-title-updated", {
          detail: { id: "doc-1", title: "Nota Remota" },
        })
      );
    });
    expect(await screen.findByText("Nota Remota")).toBeInTheDocument();

    const addBtn = screen.getByText("Privado").parentElement!.querySelector("button")!;

    // Crear documento en el mismo workspace activo ("ws-1")
    await user.click(addBtn);
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/doc/doc-same-ws");
    });
    expect(await screen.findByText("Nota Mismo WS")).toBeInTheDocument();

    // Crear documento en otro workspace ("ws-2")
    await user.click(addBtn);
    await waitFor(() => {
      expect(getDocuments).toHaveBeenCalledWith("ws-2");
      expect(pushMock).toHaveBeenCalledWith("/doc/doc-2");
    });
  });

  it("renames inline on Enter/blur, debounces changes, ignores empty titles, and handles non-Enter keys", async () => {
    const user = userEvent.setup();
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce(mockWorkspaces as never);
    vi.mocked(getDocuments).mockResolvedValueOnce([
      { id: "doc-1", title: "Borrador", icon: null },
    ] as never);
    vi.mocked(updateDocument).mockResolvedValue({} as never);

    render(<Sidebar />);
    const input = await openRenameInput(user, "Borrador");

    fireEvent.keyDown(input, { key: "Escape", code: "Escape" });
    await user.clear(input);
    fireEvent.blur(input);
    expect(updateDocument).not.toHaveBeenCalled();

    vi.useFakeTimers();
    try {
      fireEvent.change(input, { target: { value: "   " } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(updateDocument).not.toHaveBeenCalled();

      fireEvent.change(input, { target: { value: "Debounce OK" } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(updateDocument).toHaveBeenCalledWith({
        id: "doc-1",
        title: "Debounce OK",
      });
    } finally {
      vi.useRealTimers();
    }

    fireEvent.change(input, { target: { value: "Título Final" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(screen.getByText("Título Final")).toBeInTheDocument();
    });
  });

  it("archives active document redirecting to home and skips redirect for non-active document", async () => {
    const user = userEvent.setup();
    vi.mocked(usePathname).mockReturnValue("/doc/doc-1");
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce(mockWorkspaces as never);
    vi.mocked(getDocuments).mockResolvedValueOnce([
      { id: "doc-1", title: "Activa", icon: null },
      { id: "doc-2", title: "Otra", icon: null },
    ] as never);
    vi.mocked(archiveDocument).mockResolvedValue({} as never);

    render(<Sidebar />);
    const otraRow = (await screen.findByText("Otra")).closest("div.group")!;
    await user.click(otraRow.querySelector("button")!);
    await user.click(await screen.findByText("Eliminar"));
    await waitFor(() => expect(archiveDocument).toHaveBeenCalledWith("doc-2"));
    expect(pushMock).not.toHaveBeenCalledWith("/");

    const activaRow = (await screen.findByText("Activa")).closest("div.group")!;
    await user.click(activaRow.querySelector("button")!);
    await user.click(await screen.findByText("Eliminar"));
    await waitFor(() => {
      expect(archiveDocument).toHaveBeenCalledWith("doc-1");
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("handles navigation, workspace switching, modals, and settings callbacks", async () => {
    const user = userEvent.setup();
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce(mockWorkspaces as never);
    vi.mocked(getDocuments).mockResolvedValue([] as never);
    vi.mocked(createWorkspace).mockResolvedValueOnce({ id: "ws-created" } as never);

    render(<Sidebar />);
    await screen.findByText("No hay páginas");

    await user.click(screen.getByRole("button", { name: /inicio/i }));
    expect(pushMock).toHaveBeenCalledWith("/");

    await user.click(screen.getByRole("button", { name: "Mock Switch WS" }));
    await waitFor(() => expect(getDocuments).toHaveBeenCalledWith("ws-2"));

    await user.click(
      screen.getByRole("button", { name: /personalizar la barra lateral/i })
    );
    await user.click(screen.getByRole("button", { name: "Trigger Update WS" }));
    await waitFor(() => expect(getDocuments).toHaveBeenCalledWith("ws-2"));
    await user.click(screen.getByRole("button", { name: "Trigger Delete Non-Active WS" }));
    await user.click(screen.getByRole("button", { name: "Trigger Delete WS" }));
    await waitFor(() => expect(getDocuments).toHaveBeenCalledWith("ws-2"));
    await user.click(screen.getByRole("button", { name: "Close Settings" }));

    await user.click(screen.getByRole("button", { name: "Mock UserMenu New WS" }));
    await user.click(screen.getByRole("button", { name: "Confirm Create WS" }));
    await waitFor(() => expect(createWorkspace).toHaveBeenCalledWith("Nuevo WS"));
    await user.click(screen.getByRole("button", { name: "Close WS Modal" }));
  });

  it("catches errors across initial load, create, archive, rename, workspace switch, and delete fallback", async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.mocked(getUserWorkspaces).mockRejectedValueOnce(new Error("Init fail"));
    const { unmount } = render(<Sidebar />);
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al cargar documentos:",
        expect.any(Error)
      )
    );
    unmount();

    localStorage.setItem("opennotion_active_workspace", "ws-2");
    vi.mocked(getUserWorkspaces).mockResolvedValueOnce([
      { id: "ws-1", name: "Personal" },
      { id: "ws-2", name: "Trabajo" },
    ] as never);
    vi.mocked(getDocuments)
      .mockResolvedValueOnce([{ id: "doc-1", title: "Nota", icon: null }] as never)
      .mockRejectedValueOnce(new Error("Fallback fail"))
      .mockRejectedValueOnce(new Error("Switch fail"));
    vi.mocked(createDocument).mockRejectedValueOnce(new Error("Create fail"));
    vi.mocked(archiveDocument).mockRejectedValueOnce(new Error("Archive fail"));
    vi.mocked(updateDocument)
      .mockRejectedValueOnce(new Error("Debounce fail"))
      .mockRejectedValueOnce(new Error("Rename fail"));

    render(<Sidebar />);
    const docRow = (await screen.findByText("Nota")).closest("div.group")!;

    const addBtn = screen.getByText("Privado").parentElement!.querySelector("button")!;
    await user.click(addBtn);
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al crear el documento:",
        expect.any(Error)
      )
    );

    await user.click(docRow.querySelector("button")!);
    await user.click(await screen.findByText("Eliminar"));
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al archivar documento:",
        expect.any(Error)
      )
    );

    const input = await openRenameInput(user, "Nota");
    vi.useFakeTimers();
    try {
      fireEvent.change(input, { target: { value: "Live error" } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al actualizar en tiempo real:",
        expect.any(Error)
      )
    );

    await user.type(input, "{Enter}");
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al renombrar:",
        expect.any(Error)
      )
    );

    await user.click(
      screen.getByRole("button", { name: /personalizar la barra lateral/i })
    );
    await user.click(screen.getByRole("button", { name: "Trigger Delete Active WS" }));
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al cargar documentos del workspace alternativo:",
        expect.any(Error)
      )
    );

    await user.click(screen.getByRole("button", { name: "Mock Switch WS" }));
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al cambiar de workspace:",
        expect.any(Error)
      )
    );

    consoleSpy.mockRestore();
  });
});