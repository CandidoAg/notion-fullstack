"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

// ============================================================================
// HELPER DE AUTENTICACIÓN
// ============================================================================

async function getAuthenticatedUser() {
  const session = await auth();
  const userId = session?.user?.id || (session?.user as { id?: string })?.id;

  if (!userId) {
    throw new Error("No autorizado: Falta ID de usuario en la sesión");
  }

  return { session, userId };
}

// ============================================================================
// ENTIDAD: WORKSPACE
// ============================================================================

export async function getOrCreateWorkspace() {
  const { session, userId } = await getAuthenticatedUser();

  let workspace = await db.workspace.findFirst({
    where: { ownerId: userId },
  });

  if (!workspace) {
    workspace = await db.workspace.create({
      data: {
        name: `Workspace de ${session?.user?.name || "Usuario"}`,
        ownerId: userId,
      },
    });
  }

  return workspace;
}

export async function getUserWorkspaces() {
  const { session, userId } = await getAuthenticatedUser();

  const workspaces = await db.workspace.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "asc" },
  });

  if (workspaces.length === 0) {
    const defaultWs = await db.workspace.create({
      data: {
        name: `Workspace de ${session?.user?.name || "Usuario"}`,
        ownerId: userId,
      },
    });
    return [defaultWs];
  }

  return workspaces;
}

export async function createWorkspace(name: string) {
  const { userId } = await getAuthenticatedUser();

  if (!name.trim()) {
    throw new Error("El nombre del workspace es obligatorio");
  }

  const newWorkspace = await db.workspace.create({
    data: {
      name: name.trim(),
      ownerId: userId,
    },
  });

  revalidatePath("/");
  return newWorkspace;
}

export async function updateWorkspace({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const { userId } = await getAuthenticatedUser();

  if (!name.trim()) {
    throw new Error("El nombre no puede estar vacío");
  }

  const updated = await db.workspace.update({
    where: {
      id,
      ownerId: userId,
    },
    data: {
      name: name.trim(),
    },
  });

  revalidatePath("/");
  return updated;
}

export async function deleteWorkspace(id: string) {
  const { userId } = await getAuthenticatedUser();

  const count = await db.workspace.count({
    where: { ownerId: userId },
  });

  if (count <= 1) {
    throw new Error("No puedes eliminar tu único workspace activo.");
  }

  await db.workspace.delete({
    where: {
      id,
      ownerId: userId,
    },
  });

  revalidatePath("/");
  return { success: true };
}

// ============================================================================
// ENTIDAD: DOCUMENT
// ============================================================================

export async function getDocuments(workspaceId: string, parentDocumentId?: string) {
  await getAuthenticatedUser();

  return await db.document.findMany({
    where: {
      workspaceId,
      parentDocumentId: parentDocumentId || null,
      isArchived: false,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getWorkspaceDocuments(workspaceId: string) {
  const { userId } = await getAuthenticatedUser();

  const workspace = await db.workspace.findFirst({
    where: { id: workspaceId, ownerId: userId },
    select: { id: true },
  });

  if (!workspace) {
    throw new Error("Workspace no encontrado o sin permisos");
  }

  return await db.document.findMany({
    where: {
      workspaceId,
      isArchived: false,
    },
    select: {
      id: true,
      title: true,
      icon: true,
      parentDocumentId: true,
      workspaceId: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function getArchivedDocuments(workspaceId: string) {
  const { userId } = await getAuthenticatedUser();

  const workspace = await db.workspace.findFirst({
    where: { id: workspaceId, ownerId: userId },
    select: { id: true },
  });

  if (!workspace) {
    throw new Error("Workspace no encontrado o sin permisos");
  }

  return await db.document.findMany({
    where: {
      workspaceId,
      isArchived: true,
    },
    select: {
      id: true,
      title: true,
      icon: true,
      parentDocumentId: true,
      workspaceId: true,
      updatedAt: true,
      blocks: {
        select: {
          id: true,
          type: true,
          props: true,
          content: true,
          children: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function createDocument({
  title = "Sin título",
  parentDocumentId,
  workspaceId,
}: {
  title?: string;
  parentDocumentId?: string;
  workspaceId?: string;
}) {
  const { userId } = await getAuthenticatedUser();

  let targetWorkspaceId = workspaceId;

  if (targetWorkspaceId) {
    const wsExists = await db.workspace.findFirst({
      where: { id: targetWorkspaceId, ownerId: userId },
      select: { id: true },
    });
    if (!wsExists) {
      targetWorkspaceId = undefined;
    }
  }

  if (!targetWorkspaceId) {
    const defaultWs = await getOrCreateWorkspace();
    targetWorkspaceId = defaultWs.id;
  }

  if (parentDocumentId) {
    const parentDoc = await db.document.findFirst({
      where: {
        id: parentDocumentId,
        workspaceId: targetWorkspaceId,
        isArchived: false,
      },
      select: { id: true },
    });

    if (!parentDoc) {
      throw new Error("El documento padre no existe en este workspace");
    }
  }

  const newDocument = await db.document.create({
    data: {
      title,
      workspaceId: targetWorkspaceId,
      authorId: userId,
      parentDocumentId: parentDocumentId || null,
    },
    select: {
      id: true,
      title: true,
      icon: true,
      parentDocumentId: true,
      workspaceId: true,
      createdAt: true,
    },
  });

  revalidatePath("/");
  return newDocument;
}

export async function updateDocument({
  id,
  title,
  icon,
  coverImage,
}: {
  id: string;
  title?: string;
  icon?: string | null;
  coverImage?: string | null;
}) {
  await getAuthenticatedUser();

  const updated = await db.document.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(icon !== undefined && { icon }),
      ...(coverImage !== undefined && { coverImage }),
    },
  });

  revalidatePath("/");
  revalidatePath(`/doc/${id}`);
  return updated;
}

export async function archiveDocument(id: string) {
  const { userId } = await getAuthenticatedUser();

  const target = await db.document.findFirst({
    where: {
      id,
      workspace: { ownerId: userId },
    },
    select: { id: true, workspaceId: true },
  });

  if (!target) {
    throw new Error("Documento no encontrado o sin permisos");
  }

  const workspaceDocs = await db.document.findMany({
    where: { workspaceId: target.workspaceId, isArchived: false },
    select: { id: true, parentDocumentId: true },
  });

  const idsToArchive = new Set<string>([id]);
  let added = true;

  while (added) {
    added = false;
    for (const doc of workspaceDocs) {
      if (
        doc.parentDocumentId &&
        idsToArchive.has(doc.parentDocumentId) &&
        !idsToArchive.has(doc.id)
      ) {
        idsToArchive.add(doc.id);
        added = true;
      }
    }
  }

  const archivedIds = Array.from(idsToArchive);

  await db.document.updateMany({
    where: { id: { in: archivedIds } },
    data: { isArchived: true },
  });

  revalidatePath("/");
  return { archivedIds };
}

export async function restoreDocument(id: string) {
  const { userId } = await getAuthenticatedUser();

  const target = await db.document.findFirst({
    where: {
      id,
      workspace: { ownerId: userId },
    },
    select: { id: true, workspaceId: true },
  });

  if (!target) {
    throw new Error("Documento no encontrado o sin permisos");
  }

  const workspaceDocs = await db.document.findMany({
    where: { workspaceId: target.workspaceId },
    select: {
      id: true,
      title: true,
      icon: true,
      parentDocumentId: true,
      workspaceId: true,
      isArchived: true,
      createdAt: true,
    },
  });

  const byId = new Map(workspaceDocs.map((d) => [d.id, d]));
  const idsToRestore = new Set<string>([id]);

  // 1) Subir hacia ancestros archivados
  let current = byId.get(id);
  const visitedAncestors = new Set<string>([id]);
  while (current?.parentDocumentId && !visitedAncestors.has(current.parentDocumentId)) {
    const parentId = current.parentDocumentId;
    visitedAncestors.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    if (parent.isArchived) {
      idsToRestore.add(parent.id);
    }
    current = parent;
  }

  // 2) Bajar hacia descendientes archivados
  let added = true;
  while (added) {
    added = false;
    for (const doc of workspaceDocs) {
      if (
        doc.isArchived &&
        doc.parentDocumentId &&
        idsToRestore.has(doc.parentDocumentId) &&
        !idsToRestore.has(doc.id)
      ) {
        idsToRestore.add(doc.id);
        added = true;
      }
    }
  }

  const restoredIds = Array.from(idsToRestore);

  await db.document.updateMany({
    where: {
      id: { in: restoredIds },
      workspaceId: target.workspaceId,
    },
    data: { isArchived: false },
  });

  const restoredDocs = workspaceDocs
    .filter((d) => restoredIds.includes(d.id))
    .map(({ isArchived: _archived, ...rest }) => rest);

  revalidatePath("/");
  for (const docId of restoredIds) {
    revalidatePath(`/doc/${docId}`);
  }

  return { restoredDocs, restoredIds };
}

export async function deleteDocumentPermanently(id: string) {
  const { userId } = await getAuthenticatedUser();

  const target = await db.document.findFirst({
    where: {
      id,
      workspace: { ownerId: userId },
    },
    select: { id: true, workspaceId: true },
  });

  if (!target) {
    throw new Error("Documento no encontrado o sin permisos");
  }

  const workspaceDocs = await db.document.findMany({
    where: { workspaceId: target.workspaceId },
    select: { id: true, parentDocumentId: true },
  });

  const idsToDelete = new Set<string>([id]);
  let added = true;

  while (added) {
    added = false;
    for (const doc of workspaceDocs) {
      if (
        doc.parentDocumentId &&
        idsToDelete.has(doc.parentDocumentId) &&
        !idsToDelete.has(doc.id)
      ) {
        idsToDelete.add(doc.id);
        added = true;
      }
    }
  }

  const deletedIds = Array.from(idsToDelete);

  await db.document.deleteMany({
    where: {
      id: { in: deletedIds },
      workspaceId: target.workspaceId,
    },
  });

  revalidatePath("/");
  return { deletedIds };
}

// ============================================================================
// ENTIDAD: BLOCK
// ============================================================================

export async function updateDocumentBlocks(documentId: string, blocks: any[]) {
  await getAuthenticatedUser();

  try {
    await db.$transaction([
      db.block.deleteMany({ where: { documentId } }),
      db.block.createMany({
        data: blocks.map((block) => ({
          id: block.id,
          documentId,
          type: block.type,
          props: block.props || {},
          content: block.content || [],
          children: block.children || [],
        })),
      }),
    ]);

    revalidatePath(`/doc/${documentId}`);
    return { success: true };
  } catch (error) {
    console.error("Error al guardar bloques en la base de datos:", error);
    throw new Error("No se pudieron guardar los bloques");
  }
}