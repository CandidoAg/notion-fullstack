"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ModalDialog, ModalHierarchyNode } from "@/components/modals/ModalDialog";
import {
  getArchivedDocuments,
  restoreDocument,
  deleteDocumentPermanently,
} from "@/actions/documents";
import {
  Archive,
  RotateCcw,
  Trash2,
  FileText,
  Loader2,
  Eye,
  CornerDownRight,
} from "lucide-react";

export interface ArchivedBlockItem {
  id?: string;
  type?: string;
  props?: unknown;
  content?: unknown;
  children?: unknown;
}

export interface ArchivedDocumentItem {
  id: string;
  title: string;
  icon: string | null;
  parentDocumentId: string | null;
  workspaceId: string;
  updatedAt?: Date | string;
  blocks?: ArchivedBlockItem[];
}

export interface RestoredDocumentItem {
  id: string;
  title: string;
  icon: string | null;
  parentDocumentId: string | null;
  workspaceId: string;
  createdAt?: Date | string;
}

interface ArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string;
  onDocumentRestored?: (docs: RestoredDocumentItem[]) => void;
  onDocumentDeletedPermanently?: (deletedIds: string[]) => void;
  refreshTrigger?: number;
}

function renderBlockPreview(blocks: ArchivedBlockItem[] = []): string {
  const lines: string[] = [];

  for (const block of blocks) {
    const rawContent = block?.content;
    if (typeof rawContent === "string") {
      if (rawContent.trim()) lines.push(rawContent.trim());
    } else if (Array.isArray(rawContent)) {
      const text = rawContent
        .map((node) => {
          if (typeof node === "string") return node;
          if (node && typeof node === "object" && "text" in node) {
            return String((node as { text?: unknown }).text ?? "");
          }
          return "";
        })
        .join("")
        .trim();
      if (text) {
        const prefix = block?.type === "bulletListItem" ? "• " : "";
        lines.push(`${prefix}${text}`);
      }
    }
  }

  return lines.join("\n");
}

export function ArchiveModal({
  isOpen,
  onClose,
  workspaceId,
  onDocumentRestored,
  onDocumentDeletedPermanently,
  refreshTrigger = 0,
}: ArchiveModalProps) {
  const [documents, setDocuments] = useState<ArchivedDocumentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<ArchivedDocumentItem | null>(null);
  const [pendingRestoreDoc, setPendingRestoreDoc] =
    useState<ArchivedDocumentItem | null>(null);
  const [pendingDeleteDoc, setPendingDeleteDoc] =
    useState<ArchivedDocumentItem | null>(null);

  useEffect(() => {
    async function loadArchived() {
      if (!isOpen || !workspaceId) return;
      setLoading(true);
      try {
        const items = await getArchivedDocuments(workspaceId);
        setDocuments(items as ArchivedDocumentItem[]);
      } catch (error) {
        console.error("Error al cargar documentos archivados:", error);
      } finally {
        setLoading(false);
      }
    }

    void loadArchived();
  }, [isOpen, workspaceId, refreshTrigger]);

  const byId = useMemo(
    () => new Map(documents.map((doc) => [doc.id, doc])),
    [documents]
  );

  const childrenByParent = useMemo(() => {
    const map: Record<string, ArchivedDocumentItem[]> = {};
    for (const doc of documents) {
      const hasArchivedParent =
        doc.parentDocumentId && byId.has(doc.parentDocumentId);
      const key = hasArchivedParent ? doc.parentDocumentId! : "root";
      if (!map[key]) {
        map[key] = [];
      }
      map[key].push(doc);
    }
    return map;
  }, [documents, byId]);

  const getAncestors = (doc: ArchivedDocumentItem): ArchivedDocumentItem[] => {
    const ancestors: ArchivedDocumentItem[] = [];
    const visited = new Set<string>([doc.id]);
    let currentId = doc.parentDocumentId;

    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const parent = byId.get(currentId);
      if (!parent) break;
      ancestors.unshift(parent);
      currentId = parent.parentDocumentId;
    }

    return ancestors;
  };

  const getDescendants = (
    rootId: string
  ): Array<{ doc: ArchivedDocumentItem; depth: number }> => {
    const result: Array<{ doc: ArchivedDocumentItem; depth: number }> = [];
    const visited = new Set<string>([rootId]);

    const walk = (parentId: string, depth: number) => {
      const children = childrenByParent[parentId] || [];
      for (const child of children) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        result.push({ doc: child, depth });
        walk(child.id, depth + 1);
      }
    };

    walk(rootId, 1);
    return result;
  };

  const executeRestore = async (doc: ArchivedDocumentItem) => {
    try {
      setBusyId(doc.id);
      const { restoredDocs, restoredIds } = await restoreDocument(doc.id);
      const restoredSet = new Set(restoredIds);
      setDocuments((prev) => prev.filter((item) => !restoredSet.has(item.id)));
      setPendingRestoreDoc(null);
      onDocumentRestored?.(restoredDocs);
    } catch (error) {
      console.error("Error al restaurar documento:", error);
    } finally {
      setBusyId(null);
    }
  };

  const executeDelete = async (doc: ArchivedDocumentItem) => {
    try {
      setBusyId(doc.id);
      const { deletedIds } = await deleteDocumentPermanently(doc.id);
      const deletedSet = new Set(deletedIds);
      setDocuments((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      if (previewDoc && deletedSet.has(previewDoc.id)) {
        setPreviewDoc(null);
      }
      setPendingDeleteDoc(null);
      onDocumentDeletedPermanently?.(deletedIds);
    } catch (error) {
      console.error("Error al eliminar permanentemente:", error);
    } finally {
      setBusyId(null);
    }
  };

  const renderArchivedTree = (
    parentKey: string,
    level: number
  ): React.ReactNode => {
    const items = childrenByParent[parentKey] || [];
    if (items.length === 0) return null;

    return items.map((doc) => {
      const isRowBusy = busyId === doc.id;
      const nestedChildren = childrenByParent[doc.id] || [];

      return (
        <div key={doc.id} className="space-y-1">
          <div
            style={{ paddingLeft: `${level * 14 + 10}px` }}
            className={`flex items-center justify-between gap-2 pr-2 py-1.5 rounded-md text-xs transition-colors ${
              level > 0
                ? "border-l border-zinc-300 dark:border-zinc-700 bg-zinc-100/50 dark:bg-zinc-800/30"
                : "border border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/60"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {level > 0 && (
                <CornerDownRight className="h-3 w-3 text-zinc-400 shrink-0" />
              )}
              {doc.icon ? (
                <span aria-hidden="true" className="shrink-0">
                  {doc.icon}
                </span>
              ) : (
                <FileText className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              )}
              <span className="truncate font-medium">
                {doc.title || "Sin título"}
              </span>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Ver contenido"
                aria-label={`Ver contenido ${doc.title || "Sin título"}`}
                disabled={isRowBusy}
                onClick={() => setPreviewDoc(doc)}
                className="h-7 w-7 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <Eye className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Restaurar"
                aria-label={`Restaurar ${doc.title || "Sin título"}`}
                disabled={isRowBusy}
                onClick={() => setPendingRestoreDoc(doc)}
                className="h-7 w-7 text-zinc-600 dark:text-zinc-300"
              >
                {isRowBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Eliminar permanentemente"
                aria-label={`Eliminar permanentemente ${doc.title || "Sin título"}`}
                disabled={isRowBusy}
                onClick={() => setPendingDeleteDoc(doc)}
                className="h-7 w-7 text-red-600 dark:text-red-400 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {nestedChildren.length > 0 && renderArchivedTree(doc.id, level + 1)}
        </div>
      );
    });
  };

  const restoreHierarchy: ModalHierarchyNode[] = useMemo(() => {
    if (!pendingRestoreDoc) return [];
    const ancestors = getAncestors(pendingRestoreDoc);
    const descendants = getDescendants(pendingRestoreDoc.id);
    if (ancestors.length === 0 && descendants.length === 0) return [];

    return [
      ...ancestors.map((anc, idx) => ({
        id: anc.id,
        label: anc.title || "Sin título",
        depth: idx,
        emphasis: "muted" as const,
      })),
      {
        id: pendingRestoreDoc.id,
        label: pendingRestoreDoc.title || "Sin título",
        depth: ancestors.length,
        emphasis: "strong" as const,
      },
      ...descendants.map(({ doc: desc, depth }) => ({
        id: desc.id,
        label: desc.title || "Sin título",
        depth: ancestors.length + depth,
        emphasis: "muted" as const,
      })),
    ];
  }, [pendingRestoreDoc, byId, childrenByParent]);

  const deleteHierarchy: ModalHierarchyNode[] = useMemo(() => {
    if (!pendingDeleteDoc) return [];
    const descendants = getDescendants(pendingDeleteDoc.id);
    if (descendants.length === 0) return [];

    return [
      {
        id: pendingDeleteDoc.id,
        label: pendingDeleteDoc.title || "Sin título",
        depth: 0,
        emphasis: "strong" as const,
      },
      ...descendants.map(({ doc: desc, depth }) => ({
        id: desc.id,
        label: desc.title || "Sin título",
        depth,
        emphasis: "muted" as const,
      })),
    ];
  }, [pendingDeleteDoc, childrenByParent]);

  const previewContent = previewDoc ? renderBlockPreview(previewDoc.blocks) : "";

  return (
    <>
      <ModalDialog
        isOpen={isOpen}
        onClose={onClose}
        title={
          <>
            <Archive className="h-4 w-4" />
            Documentos archivados
          </>
        }
      >
        <div className="max-h-72 overflow-y-auto space-y-1.5">
          {loading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando archivados...
            </div>
          ) : documents.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-400 italic">
              No hay documentos archivados
            </p>
          ) : (
            renderArchivedTree("root", 0)
          )}
        </div>
      </ModalDialog>

      <ModalDialog
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        maxWidthClassName="sm:max-w-lg"
        title={
          <>
            {previewDoc?.icon ? (
              <span aria-hidden="true">{previewDoc.icon}</span>
            ) : (
              <FileText className="h-4 w-4 text-zinc-400" />
            )}
            <span>{previewDoc?.title || "Sin título"}</span>
          </>
        }
        footer={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPreviewDoc(null)}
          >
            Cerrar
          </Button>
        }
      >
        <div className="max-h-80 overflow-y-auto rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-3 text-xs whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
          {previewContent || "Este documento no tiene contenido de texto."}
        </div>
      </ModalDialog>

      <ModalDialog
        isOpen={Boolean(pendingRestoreDoc)}
        onClose={() => setPendingRestoreDoc(null)}
        title="Restaurar documento"
        hierarchyItems={restoreHierarchy}
        confirmLabel="Confirmar restaurar"
        loading={Boolean(pendingRestoreDoc && busyId === pendingRestoreDoc.id)}
        onConfirm={() =>
          pendingRestoreDoc && void executeRestore(pendingRestoreDoc)
        }
      >
        <p className="text-zinc-600 dark:text-zinc-300">
          ¿Quieres restaurar{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {pendingRestoreDoc?.title || "Sin título"}
          </span>
          ?
        </p>
      </ModalDialog>

      <ModalDialog
        isOpen={Boolean(pendingDeleteDoc)}
        onClose={() => setPendingDeleteDoc(null)}
        title="Eliminar permanentemente"
        hierarchyItems={deleteHierarchy}
        confirmLabel="Confirmar eliminar"
        confirmVariant="destructive"
        loading={Boolean(pendingDeleteDoc && busyId === pendingDeleteDoc.id)}
        onConfirm={() =>
          pendingDeleteDoc && void executeDelete(pendingDeleteDoc)
        }
      >
        <p className="text-zinc-600 dark:text-zinc-300">
          ¿Quieres eliminar permanentemente{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {pendingDeleteDoc?.title || "Sin título"}
          </span>
          ?
        </p>
      </ModalDialog>
    </>
  );
}