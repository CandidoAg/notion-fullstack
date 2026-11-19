import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getOrCreateWorkspace,
  getUserWorkspaces,
  createWorkspace,
  updateWorkspace,
  deleteWorkspace,
  getDocuments,
  createDocument,
  updateDocument,
  archiveDocument,
  updateDocumentBlocks,
} from "@/actions/documents";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    workspace: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    document: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    block: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe("Documents Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", name: "Candi" },
    } as never);
  });

  it("should throw if user is not authenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    await expect(getOrCreateWorkspace()).rejects.toThrow("No autorizado");
  });

  it("should return existing workspace or create a default one", async () => {
    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({
      id: "ws-1",
      name: "Mi Workspace",
    } as never);

    const existing = await getOrCreateWorkspace();
    expect(existing.id).toBe("ws-1");

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce(null as never);
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-default",
      name: "Workspace de Candi",
    } as never);

    const created = await getOrCreateWorkspace();
    expect(created.id).toBe("ws-default");
  });

  it("should return user workspaces or create default when empty", async () => {
    vi.mocked(db.workspace.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-new",
      name: "Workspace de Candi",
    } as never);

    const result = await getUserWorkspaces();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("ws-new");
  });

  it("should create, update, and delete workspaces", async () => {
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-2",
      name: "Proyecto",
    } as never);
    const created = await createWorkspace("  Proyecto  ");
    expect(created.name).toBe("Proyecto");
    expect(revalidatePath).toHaveBeenCalledWith("/");

    await expect(createWorkspace("   ")).rejects.toThrow(
      "El nombre del workspace es obligatorio"
    );

    vi.mocked(db.workspace.update).mockResolvedValueOnce({
      id: "ws-2",
      name: "Renombrado",
    } as never);
    const updated = await updateWorkspace({ id: "ws-2", name: "Renombrado" });
    expect(updated.name).toBe("Renombrado");

    await expect(updateWorkspace({ id: "ws-2", name: "" })).rejects.toThrow(
      "El nombre no puede estar vacío"
    );

    vi.mocked(db.workspace.count).mockResolvedValueOnce(1 as never);
    await expect(deleteWorkspace("ws-2")).rejects.toThrow(
      "No puedes eliminar tu único workspace activo."
    );

    vi.mocked(db.workspace.count).mockResolvedValueOnce(2 as never);
    vi.mocked(db.workspace.delete).mockResolvedValueOnce({} as never);
    const deleted = await deleteWorkspace("ws-2");
    expect(deleted).toEqual({ success: true });
  });

  it("should list, create, update, and archive documents", async () => {
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      { id: "doc-1", title: "Nota 1" },
    ] as never);
    const docs = await getDocuments("ws-1");
    expect(docs).toHaveLength(1);

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({
      id: "ws-1",
    } as never);
    vi.mocked(db.document.create).mockResolvedValueOnce({
      id: "doc-2",
      title: "Sin título",
    } as never);
    const createdDoc = await createDocument({ workspaceId: "ws-1" });
    expect(createdDoc.id).toBe("doc-2");

    vi.mocked(db.document.update).mockResolvedValueOnce({
      id: "doc-2",
      title: "Actualizado",
    } as never);
    const updatedDoc = await updateDocument({
      id: "doc-2",
      title: "Actualizado",
    });
    expect(updatedDoc.title).toBe("Actualizado");
    expect(revalidatePath).toHaveBeenCalledWith("/doc/doc-2");

    vi.mocked(db.document.update).mockResolvedValueOnce({
      id: "doc-2",
      isArchived: true,
    } as never);
    const archived = await archiveDocument("doc-2");
    expect(archived.isArchived).toBe(true);
  });

  it("should save document blocks via transaction and handle errors", async () => {
    vi.mocked(db.$transaction).mockResolvedValueOnce([] as never);
    const res = await updateDocumentBlocks("doc-1", [
      { id: "b-1", type: "paragraph" },
    ]);
    expect(res).toEqual({ success: true });

    vi.mocked(db.$transaction).mockRejectedValueOnce(new Error("DB error"));
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(updateDocumentBlocks("doc-1", [])).rejects.toThrow(
      "No se pudieron guardar los bloques"
    );
    consoleSpy.mockRestore();
  });
});