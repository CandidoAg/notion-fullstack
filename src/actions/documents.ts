"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function getOrCreateWorkspace() {
  const session = await auth();
  const userId = session?.user?.id || (session?.user as { id?: string })?.id;

  if (!userId) {
    throw new Error("No autorizado: Falta ID de usuario en la sesión");
  }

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

export async function getDocuments(workspaceId: string, parentDocumentId?: string) {
  const session = await auth();
  if (!session) throw new Error("No autorizado");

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
}: {
  title?: string;
  parentDocumentId?: string;
}) {
  const session = await auth();
  const userId = session?.user?.id || (session?.user as { id?: string })?.id;

  if (!userId) {
    throw new Error("No autorizado: Falta ID de usuario en la sesión");
  }

  const workspace = await getOrCreateWorkspace();

  const newDocument = await db.document.create({
    data: {
      title,
      workspaceId: workspace.id,
      authorId: userId,
      parentDocumentId: parentDocumentId || null,
    },
  });

  revalidatePath("/");
  return newDocument;
}

// Actualizar campos generales del documento (como el título)
export async function updateDocument({
  id,
  title,
}: {
  id: string;
  title?: string;
}) {
  const session = await auth();
  if (!session) throw new Error("No autorizado");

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

// NUEVO: Guardar y sincronizar los bloques de BlockNote en la tabla relacional Block
export async function updateDocumentBlocks(documentId: string, blocks: any[]) {
  const session = await auth();
  if (!session) throw new Error("No autorizado");

  try {
    // Transacción: borra los bloques anteriores del documento e inserta los nuevos de golpe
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

// Mover a la papelera (archivar)
export async function archiveDocument(id: string) {
  const session = await auth();
  if (!session) throw new Error("No autorizado");

  const archived = await db.document.update({
    where: { id },
    data: { isArchived: true },
  });

  revalidatePath("/");
  return archived;
}