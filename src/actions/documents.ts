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

  // Validar que el workspace existe y pertenece al usuario (evita error P2003 tras borrar un workspace)
  if (targetWorkspaceId) {
    const wsExists = await db.workspace.findFirst({
      where: { id: targetWorkspaceId, ownerId: userId },
    });
    if (!wsExists) {
      targetWorkspaceId = undefined;
    }
  }

  if (!targetWorkspaceId) {
    const defaultWs = await getOrCreateWorkspace();
    targetWorkspaceId = defaultWs.id;
  }

  const newDocument = await db.document.create({
    data: {
      title,
      workspaceId: targetWorkspaceId,
      authorId: userId,
      parentDocumentId: parentDocumentId || null,
    },
  });

  revalidatePath("/");
  return newDocument;
}

export async function updateDocument({
  id,
  title,
}: {
  id: string;
  title?: string;
}) {
  await getAuthenticatedUser();

  const updated = await db.document.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
    },
  });

  revalidatePath("/");
  revalidatePath(`/doc/${id}`);
  return updated;
}

export async function archiveDocument(id: string) {
  await getAuthenticatedUser();

  const archived = await db.document.update({
    where: { id },
    data: { isArchived: true },
  });

  revalidatePath("/");
  return archived;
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