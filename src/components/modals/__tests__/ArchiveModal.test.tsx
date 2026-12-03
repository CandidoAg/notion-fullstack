import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ArchiveModal } from "@/components/modals/ArchiveModal";
import {
  getArchivedDocuments,
  restoreDocument,
  deleteDocumentPermanently,
} from "@/actions/documents";

vi.mock("@/actions/documents", () => ({
  getArchivedDocuments: vi.fn(),
  restoreDocument: vi.fn(),
  deleteDocumentPermanently: vi.fn(),
}));

describe("ArchiveModal (Fase 6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not fetch when closed or when workspaceId is missing", () => {
    render(
      <ArchiveModal isOpen={false} onClose={vi.fn()} workspaceId="ws-1" />
    );
    render(
      <ArchiveModal isOpen={true} onClose={vi.fn()} workspaceId={undefined} />
    );

    expect(getArchivedDocuments).not.toHaveBeenCalled();
  });

  it("shows loading state and empty state when there are no archived documents", async () => {
    let resolveDocs!: (v: unknown) => void;
    vi.mocked(getArchivedDocuments).mockReturnValueOnce(
      new Promise((r) => {
        resolveDocs = r;
      }) as never
    );

    render(
      <ArchiveModal isOpen={true} onClose={vi.fn()} workspaceId="ws-1" />
    );

    expect(screen.getByText(/cargando archivados/i)).toBeInTheDocument();

    await act(async () => {
      resolveDocs([]);
    });

    expect(
      await screen.findByText("No hay documentos archivados")
    ).toBeInTheDocument();
  });

  it("renders full ancestor+descendant restore hierarchy, previews mixed blocks, and deletes family branch", async () => {
    const user = userEvent.setup();
    const onRestored = vi.fn();
    const onDeleted = vi.fn();

    vi.mocked(getArchivedDocuments).mockResolvedValueOnce([
      {
        id: "grandparent-1",
        title: "Abuelo Archivado",
        icon: "🏛️",
        parentDocumentId: null,
        workspaceId: "ws-1",
        blocks: [{ type: "paragraph", content: "Texto directo abuelo" }],
      },
      {
        id: "parent-1",
        title: "Padre Archivado",
        icon: "📁",
        parentDocumentId: "grandparent-1",
        workspaceId: "ws-1",
        blocks: [
          {
            type: "bulletListItem",
            content: ["Punto ", { text: "compuesto" }, {}],
          },
        ],
      },
      {
        id: "child-1",
        title: "Hija Archivada",
        icon: null,
        parentDocumentId: "parent-1",
        workspaceId: "ws-1",
        blocks: [],
      },
      {
        id: "grandchild-1",
        title: "",
        icon: null,
        parentDocumentId: "child-1",
        workspaceId: "ws-1",
        blocks: [],
      },
      {
        id: "orphan-parent",
        title: "Huérfana",
        icon: null,
        parentDocumentId: "missing-parent-id",
        workspaceId: "ws-1",
        blocks: [],
      },
    ] as never);

    vi.mocked(restoreDocument).mockResolvedValueOnce({
      restoredIds: ["grandparent-1", "parent-1", "child-1", "grandchild-1"],
      restoredDocs: [
        {
          id: "child-1",
          title: "Hija Archivada",
          icon: null,
          parentDocumentId: "parent-1",
          workspaceId: "ws-1",
        },
      ],
    } as never);

    vi.mocked(deleteDocumentPermanently).mockResolvedValueOnce({
      deletedIds: ["orphan-parent"],
    } as never);

    render(
      <ArchiveModal
        isOpen={true}
        onClose={vi.fn()}
        workspaceId="ws-1"
        onDocumentRestored={onRestored}
        onDocumentDeletedPermanently={onDeleted}
      />
    );

    expect(await screen.findByText("Abuelo Archivado")).toBeInTheDocument();
    expect(await screen.findByText("Padre Archivado")).toBeInTheDocument();
    expect(await screen.findByText("Hija Archivada")).toBeInTheDocument();
    expect(await screen.findByText("Huérfana")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Ver contenido Abuelo Archivado" })
    );
    expect(await screen.findByText(/Texto directo abuelo/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar" }));

    await user.click(
      screen.getByRole("button", { name: "Ver contenido Padre Archivado" })
    );
    expect(await screen.findByText(/• Punto compuesto/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar" }));

    await user.click(
      screen.getByRole("button", { name: "Restaurar Hija Archivada" })
    );
    expect(
      await screen.findByRole("heading", { name: "Restaurar documento" })
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Confirmar restaurar" })
    );
    await waitFor(() => {
      expect(restoreDocument).toHaveBeenCalledWith("child-1");
      expect(onRestored).toHaveBeenCalled();
    });

    await user.click(
      screen.getByRole("button", { name: "Eliminar permanentemente Huérfana" })
    );
    expect(
      await screen.findByRole("heading", {
        name: "Eliminar permanentemente",
      })
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Confirmar eliminar" })
    );
    await waitFor(() => {
      expect(deleteDocumentPermanently).toHaveBeenCalledWith("orphan-parent");
      expect(onDeleted).toHaveBeenCalledWith(["orphan-parent"]);
    });
  });

  it("handles errors when loading, restoring, or deleting archived documents", async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.mocked(getArchivedDocuments).mockRejectedValueOnce(new Error("Load fail"));
    const { rerender } = render(
      <ArchiveModal isOpen={true} onClose={vi.fn()} workspaceId="ws-1" />
    );
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al cargar documentos archivados:",
        expect.any(Error)
      )
    );

    vi.mocked(getArchivedDocuments).mockResolvedValueOnce([
      {
        id: "doc-1",
        title: "Con Error",
        icon: null,
        parentDocumentId: null,
        workspaceId: "ws-1",
        blocks: [],
      },
    ] as never);
    vi.mocked(restoreDocument).mockRejectedValueOnce(new Error("Restore fail"));
    vi.mocked(deleteDocumentPermanently).mockRejectedValueOnce(
      new Error("Delete fail")
    );

    rerender(
      <ArchiveModal
        isOpen={true}
        onClose={vi.fn()}
        workspaceId="ws-1"
        refreshTrigger={1}
      />
    );

    expect(await screen.findByText("Con Error")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Restaurar Con Error" })
    );
    await user.click(
      screen.getByRole("button", { name: "Confirmar restaurar" })
    );
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al restaurar documento:",
        expect.any(Error)
      )
    );
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    await user.click(
      screen.getByRole("button", {
        name: "Eliminar permanentemente Con Error",
      })
    );
    await user.click(
      screen.getByRole("button", { name: "Confirmar eliminar" })
    );
    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error al eliminar permanentemente:",
        expect.any(Error)
      )
    );

    consoleSpy.mockRestore();
  });
});