import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getOrCreateWorkspace,
  getUserWorkspaces,
  createWorkspace,
  updateWorkspace,
  deleteWorkspace,
  getDocuments,
  getWorkspaceDocuments,
  getArchivedDocuments,
  createDocument,
  updateDocument,
  archiveDocument,
  restoreDocument,
  deleteDocumentPermanently,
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
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    block: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe("Documents Actions (Fase 6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", name: "Candi" },
    } as never);
  });

  it("throws when user is not authenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    await expect(getOrCreateWorkspace()).rejects.toThrow("No autorizado");
  });

  it("returns existing workspace or creates a default one", async () => {
    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({
      id: "ws-1",
      name: "Mi Workspace",
    } as never);
    expect((await getOrCreateWorkspace()).id).toBe("ws-1");

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce(null as never);
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-default",
      name: "Workspace de Candi",
    } as never);
    expect((await getOrCreateWorkspace()).id).toBe("ws-default");
  });

  it("lists user workspaces or creates default when none exist", async () => {
    vi.mocked(db.workspace.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-new",
      name: "Workspace de Candi",
    } as never);

    const list = await getUserWorkspaces();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("ws-new");
  });

  it("creates, updates, and deletes workspaces with validation", async () => {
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
    expect(await deleteWorkspace("ws-2")).toEqual({ success: true });
  });

  it("lists workspace documents and rejects unauthorized workspace", async () => {
    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce(null as never);
    await expect(getWorkspaceDocuments("ws-missing")).rejects.toThrow(
      "Workspace no encontrado o sin permisos"
    );

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({ id: "ws-1" } as never);
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      {
        id: "doc-1",
        title: "Raíz",
        icon: null,
        parentDocumentId: null,
        workspaceId: "ws-1",
      },
      {
        id: "doc-2",
        title: "Hija",
        icon: "📄",
        parentDocumentId: "doc-1",
        workspaceId: "ws-1",
      },
    ] as never);

    const docs = await getWorkspaceDocuments("ws-1");
    expect(docs).toHaveLength(2);
  });

  it("creates root and child documents, validates parent, updates metadata, and archives recursively", async () => {
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      { id: "doc-1", title: "Nota 1" },
    ] as never);
    expect(await getDocuments("ws-1")).toHaveLength(1);

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({ id: "ws-1" } as never);
    vi.mocked(db.document.findFirst).mockResolvedValueOnce(null as never);
    await expect(
      createDocument({ workspaceId: "ws-1", parentDocumentId: "missing-parent" })
    ).rejects.toThrow("El documento padre no existe en este workspace");

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({ id: "ws-1" } as never);
    vi.mocked(db.document.findFirst).mockResolvedValueOnce({ id: "parent-1" } as never);
    vi.mocked(db.document.create).mockResolvedValueOnce({
      id: "child-1",
      title: "Subpágina",
      parentDocumentId: "parent-1",
    } as never);
    const createdChild = await createDocument({
      title: "Subpágina",
      workspaceId: "ws-1",
      parentDocumentId: "parent-1",
    });
    expect(createdChild.parentDocumentId).toBe("parent-1");

    vi.mocked(db.document.update).mockResolvedValueOnce({
      id: "child-1",
      title: "Actualizado",
      icon: "🚀",
    } as never);
    const updated = await updateDocument({
      id: "child-1",
      title: "Actualizado",
      icon: "🚀",
    });
    expect(updated.title).toBe("Actualizado");
    expect(revalidatePath).toHaveBeenCalledWith("/doc/child-1");

    vi.mocked(db.document.findFirst).mockResolvedValueOnce({
      id: "parent-1",
      workspaceId: "ws-1",
    } as never);
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      { id: "parent-1", parentDocumentId: null },
      { id: "child-1", parentDocumentId: "parent-1" },
      { id: "grandchild-1", parentDocumentId: "child-1" },
      { id: "other-root", parentDocumentId: null },
    ] as never);
    vi.mocked(db.document.updateMany).mockResolvedValueOnce({ count: 3 } as never);

    const archived = await archiveDocument("parent-1");
    expect(archived.archivedIds).toEqual(
      expect.arrayContaining(["parent-1", "child-1", "grandchild-1"])
    );
    expect(archived.archivedIds).not.toContain("other-root");
  });

  it("loads archived documents with blocks, restores ancestors and descendants recursively, and deletes descendants permanently", async () => {
    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce(null as never);
    await expect(getArchivedDocuments("ws-missing")).rejects.toThrow(
      "Workspace no encontrado o sin permisos"
    );

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({ id: "ws-1" } as never);
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      {
        id: "doc-arch",
        title: "Archivada",
        icon: "📝",
        parentDocumentId: null,
        workspaceId: "ws-1",
        blocks: [
          { id: "b-1", type: "paragraph", content: [{ text: "Bloque guardado" }] },
        ],
      },
    ] as never);

    const archivedDocs = await getArchivedDocuments("ws-1");
    expect(archivedDocs).toHaveLength(1);
    expect(archivedDocs[0].blocks).toHaveLength(1);

    vi.mocked(db.document.findFirst).mockResolvedValueOnce({
      id: "grandchild-1",
      workspaceId: "ws-1",
    } as never);
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      {
        id: "parent-1",
        title: "Abuelo",
        icon: null,
        parentDocumentId: null,
        workspaceId: "ws-1",
        isArchived: true,
        createdAt: new Date(),
      },
      {
        id: "child-1",
        title: "Padre",
        icon: null,
        parentDocumentId: "parent-1",
        workspaceId: "ws-1",
        isArchived: true,
        createdAt: new Date(),
      },
      {
        id: "grandchild-1",
        title: "Nieta",
        icon: null,
        parentDocumentId: "child-1",
        workspaceId: "ws-1",
        isArchived: true,
        createdAt: new Date(),
      },
      {
        id: "great-grandchild-1",
        title: "Bisnieta",
        icon: null,
        parentDocumentId: "grandchild-1",
        workspaceId: "ws-1",
        isArchived: true,
        createdAt: new Date(),
      },
      {
        id: "active-cousin-1",
        title: "Prima Activa",
        icon: null,
        parentDocumentId: "grandchild-1",
        workspaceId: "ws-1",
        isArchived: false,
        createdAt: new Date(),
      },
    ] as never);
    vi.mocked(db.document.updateMany).mockResolvedValueOnce({ count: 4 } as never);

    const restored = await restoreDocument("grandchild-1");
    expect(restored.restoredIds).toEqual(
      expect.arrayContaining([
        "grandchild-1",
        "child-1",
        "parent-1",
        "great-grandchild-1",
      ])
    );
    expect(restored.restoredIds).not.toContain("active-cousin-1");
    expect(restored.restoredDocs).toHaveLength(4);

    vi.mocked(db.document.findFirst).mockResolvedValueOnce({
      id: "parent-1",
      workspaceId: "ws-1",
    } as never);
    vi.mocked(db.document.findMany).mockResolvedValueOnce([
      { id: "parent-1", parentDocumentId: null },
      { id: "child-1", parentDocumentId: "parent-1" },
      { id: "grandchild-1", parentDocumentId: "child-1" },
      { id: "unrelated-1", parentDocumentId: null },
    ] as never);
    vi.mocked(db.document.deleteMany).mockResolvedValueOnce({ count: 3 } as never);

    const deleted = await deleteDocumentPermanently("parent-1");
    expect(deleted.deletedIds).toEqual(
      expect.arrayContaining(["parent-1", "child-1", "grandchild-1"])
    );
    expect(deleted.deletedIds).not.toContain("unrelated-1");
  });

  it("saves document blocks in a transaction and throws friendly error on failure", async () => {
    vi.mocked(db.$transaction).mockResolvedValueOnce([] as never);
    const res = await updateDocumentBlocks("doc-1", [
      { id: "b-1", type: "paragraph", content: [{ text: "Hola" }] },
    ]);
    expect(res).toEqual({ success: true });

    vi.mocked(db.$transaction).mockRejectedValueOnce(new Error("Tx error"));
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(updateDocumentBlocks("doc-1", [])).rejects.toThrow(
      "No se pudieron guardar los bloques"
    );
    consoleSpy.mockRestore();
  });

  it("covers fallback branches for missing names, workspaces, documents, and block defaults", async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { id: "user-1", name: null },
    } as never);
    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce(null as never);
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-anon",
      name: "Workspace de Usuario",
    } as never);
    const anonWs = await getOrCreateWorkspace();
    expect(anonWs.name).toBe("Workspace de Usuario");

    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce(null as never);
    vi.mocked(db.workspace.findFirst).mockResolvedValueOnce({
      id: "ws-fallback",
      name: "Fallback WS",
    } as never);
    vi.mocked(db.document.create).mockResolvedValueOnce({
      id: "doc-fb",
      title: "Sin título",
      parentDocumentId: null,
      workspaceId: "ws-fallback",
    } as never);
    const createdFb = await createDocument({ workspaceId: "ws-no-owner" });
    expect(createdFb.workspaceId).toBe("ws-fallback");

    vi.mocked(db.document.update).mockResolvedValueOnce({
      id: "doc-fb",
      title: "Solo Título",
      icon: null,
    } as never);
    await updateDocument({ id: "doc-fb", title: "Solo Título" });

    vi.mocked(db.document.findFirst).mockResolvedValueOnce(null as never);
    await expect(archiveDocument("missing-doc")).rejects.toThrow(
      "Documento no encontrado o sin permisos"
    );

    vi.mocked(db.document.findFirst).mockResolvedValueOnce(null as never);
    await expect(restoreDocument("missing-doc")).rejects.toThrow(
      "Documento no encontrado o sin permisos"
    );

    vi.mocked(db.document.findFirst).mockResolvedValueOnce(null as never);
    await expect(deleteDocumentPermanently("missing-doc")).rejects.toThrow(
      "Documento no encontrado o sin permisos"
    );

    vi.mocked(db.$transaction).mockResolvedValueOnce([] as never);
    await updateDocumentBlocks("doc-fb", [{ id: "b-empty", type: "paragraph" }]);
    expect(db.block.createMany).toHaveBeenCalledWith({
      data: [
        {
          id: "b-empty",
          documentId: "doc-fb",
          type: "paragraph",
          props: {},
          content: [],
          children: [],
        },
      ],
    });
  });

  it("covers undefined user name in getUserWorkspaces default workspace creation", async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { id: "user-1" },
    } as never);
    vi.mocked(db.workspace.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(db.workspace.create).mockResolvedValueOnce({
      id: "ws-undef-name",
      name: "Workspace de Usuario",
    } as never);

    const list = await getUserWorkspaces();
    expect(list[0].name).toBe("Workspace de Usuario");
  });
});