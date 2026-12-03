"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { UserMenu } from "./UserMenu";
import {
  DocumentTreeItem,
  SidebarDocument,
} from "@/components/sidebar/DocumentTreeItem";
import { SettingsModal } from "@/components/modals/SettingsModal";
import { WorkspaceModal } from "@/components/modals/WorkspaceModal";
import { ArchiveModal } from "@/components/modals/ArchiveModal";
import {
  createDocument,
  getWorkspaceDocuments,
  getOrCreateWorkspace,
  getUserWorkspaces,
  archiveDocument,
  updateDocument,
  createWorkspace,
} from "@/actions/documents";
import {
  Plus,
  Home,
  Search,
  SlidersHorizontal,
  Loader2,
  Archive,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useSession();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [archiveRefreshKey, setArchiveRefreshKey] = useState(0);
  const [documents, setDocuments] = useState<SidebarDocument[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | undefined>(
    undefined
  );
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);

  const renameTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const childrenByParent = useMemo(() => {
    const map: Record<string, SidebarDocument[]> = {};
    for (const doc of documents) {
      const key = doc.parentDocumentId ?? "root";
      if (!map[key]) {
        map[key] = [];
      }
      map[key].push(doc);
    }
    return map;
  }, [documents]);

  useEffect(() => {
    async function loadWorkspaceData() {
      if (status !== "authenticated") return;
      try {
        const userWorkspaces = await getUserWorkspaces();
        const defaultWorkspace =
          userWorkspaces[0] || (await getOrCreateWorkspace());

        const savedWsId = localStorage.getItem("opennotion_active_workspace");
        const isValidSavedWs =
          savedWsId && userWorkspaces.some((ws) => ws.id === savedWsId);

        const targetWsId = isValidSavedWs ? savedWsId : defaultWorkspace.id;

        if (targetWsId !== savedWsId) {
          localStorage.setItem("opennotion_active_workspace", targetWsId);
        }

        setActiveWorkspaceId(targetWsId);
        const docs = await getWorkspaceDocuments(targetWsId);
        setDocuments(docs);
      } catch (error) {
        console.error("Error al cargar documentos:", error);
      } finally {
        setLoading(false);
      }
    }

    if (status === "authenticated") {
      void loadWorkspaceData();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    if (!pathname.startsWith("/doc/") || documents.length === 0) return;

    const currentDocId = pathname.replace("/doc/", "");
    const byId = new Map(documents.map((d) => [d.id, d]));

    const ancestors: string[] = [];
    let current = byId.get(currentDocId);
    while (current?.parentDocumentId) {
      ancestors.push(current.parentDocumentId);
      current = byId.get(current.parentDocumentId);
    }

    if (ancestors.length > 0) {
      setExpandedIds((prev) => {
        const next = { ...prev };
        for (const id of ancestors) {
          next[id] = true;
        }
        return next;
      });
    }
  }, [pathname, documents]);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const handleToggleExpand = (id: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleCreateWorkspace = async (name: string) => {
    const newWs = await createWorkspace(name);
    setActiveWorkspaceId(newWs.id);
    localStorage.setItem("opennotion_active_workspace", newWs.id);
    const docs = await getWorkspaceDocuments(newWs.id);
    setDocuments(docs);
    setExpandedIds({});
    setArchiveRefreshKey((k) => k + 1);
    router.push("/");
  };

  const handleSelectWorkspace = async (wsId: string) => {
    setActiveWorkspaceId(wsId);
    localStorage.setItem("opennotion_active_workspace", wsId);
    setLoading(true);
    try {
      const docs = await getWorkspaceDocuments(wsId);
      setDocuments(docs);
      setExpandedIds({});
      setArchiveRefreshKey((k) => k + 1);
      router.push("/");
    } catch (error) {
      console.error("Error al cambiar de workspace:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDocument = async (parentDocumentId?: string) => {
    try {
      setCreating(true);
      const newDoc = await createDocument({
        title: "Sin título",
        workspaceId: activeWorkspaceId,
        parentDocumentId,
      });

      if (newDoc.workspaceId !== activeWorkspaceId) {
        setActiveWorkspaceId(newDoc.workspaceId);
        localStorage.setItem("opennotion_active_workspace", newDoc.workspaceId);
        const updatedDocs = await getWorkspaceDocuments(newDoc.workspaceId);
        setDocuments(updatedDocs);
      } else {
        setDocuments((prev) => [...prev, newDoc]);
      }

      if (parentDocumentId) {
        setExpandedIds((prev) => ({
          ...prev,
          [parentDocumentId]: true,
        }));
      }

      router.push(`/doc/${newDoc.id}`);
    } catch (error) {
      console.error("Error al crear el documento:", error);
    } finally {
      setCreating(false);
    }
  };

  const handleCreateChildDocument = (e: React.MouseEvent, parentId: string) => {
    e.stopPropagation();
    void handleCreateDocument(parentId);
  };

  const handleArchiveDocument = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const { archivedIds } = await archiveDocument(id);
      const archivedSet = new Set(archivedIds);

      setDocuments((prev) => prev.filter((doc) => !archivedSet.has(doc.id)));
      setArchiveRefreshKey((k) => k + 1);

      const currentDocId = pathname.startsWith("/doc/")
        ? pathname.replace("/doc/", "")
        : null;

      if (currentDocId && archivedSet.has(currentDocId)) {
        router.push("/");
      }
    } catch (error) {
      console.error("Error al archivar documento:", error);
    }
  };

  const handleDocumentRestored = (restoredDocs: SidebarDocument[]) => {
    setDocuments((prev) => {
      const existingIds = new Set(prev.map((d) => d.id));
      const additions = restoredDocs.filter((doc) => !existingIds.has(doc.id));
      return [...prev, ...additions];
    });
  };

  const handleDocumentDeletedPermanently = (deletedIds: string[]) => {
    const deletedSet = new Set(deletedIds);
    setDocuments((prev) => prev.filter((d) => !deletedSet.has(d.id)));

    const currentDocId = pathname.startsWith("/doc/")
      ? pathname.replace("/doc/", "")
      : null;

    if (currentDocId && deletedSet.has(currentDocId)) {
      router.push("/");
    }
  };

  const handleStartRename = (e: React.MouseEvent, doc: SidebarDocument) => {
    e.stopPropagation();
    setEditingId(doc.id);
    setEditTitle(doc.title);
  };

  const handleRenameSubmit = async (id: string) => {
    if (renameTimeoutRef.current) {
      clearTimeout(renameTimeoutRef.current);
    }
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    try {
      await updateDocument({ id, title: trimmed });

      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, title: trimmed } : doc))
      );

      window.dispatchEvent(
        new CustomEvent("document-title-updated", {
          detail: { id, title: trimmed },
        })
      );

      setEditingId(null);
    } catch (error) {
      console.error("Error al renombrar:", error);
    }
  };

  const handleTitleInputChange = (docId: string, newTitle: string) => {
    setEditTitle(newTitle);

    if (renameTimeoutRef.current) {
      clearTimeout(renameTimeoutRef.current);
    }

    renameTimeoutRef.current = setTimeout(async () => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      try {
        await updateDocument({ id: docId, title: trimmed });

        setDocuments((prev) =>
          prev.map((d) => (d.id === docId ? { ...d, title: trimmed } : d))
        );

        window.dispatchEvent(
          new CustomEvent("document-title-updated", {
            detail: { id: docId, title: trimmed },
          })
        );
      } catch (error) {
        console.error("Error al actualizar en tiempo real:", error);
      }
    }, 500);
  };

  const handleWorkspaceDeleted = async (
    deletedId: string,
    fallbackId: string
  ) => {
    if (activeWorkspaceId === deletedId) {
      setActiveWorkspaceId(fallbackId);
      localStorage.setItem("opennotion_active_workspace", fallbackId);
      try {
        const docs = await getWorkspaceDocuments(fallbackId);
        setDocuments(docs);
        setExpandedIds({});
        setArchiveRefreshKey((k) => k + 1);
      } catch (error) {
        console.error(
          "Error al cargar documentos del workspace alternativo:",
          error
        );
      }
    }
    router.push("/");
  };

  const handleWorkspaceUpdated = async () => {
    if (activeWorkspaceId) {
      try {
        const docs = await getWorkspaceDocuments(activeWorkspaceId);
        setDocuments(docs);
      } catch (error) {
        console.error("Error al actualizar documentos:", error);
      }
    }
  };

  useEffect(() => {
    const handleRemoteTitleUpdate = (e: Event) => {
      const { id, title } = (
        e as CustomEvent<{ id: string; title: string }>
      ).detail;
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, title } : doc))
      );
    };

    const handleRemoteIconUpdate = (e: Event) => {
      const { id, icon } = (
        e as CustomEvent<{ id: string; icon: string | null }>
      ).detail;
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, icon } : doc))
      );
    };

    window.addEventListener("document-title-updated", handleRemoteTitleUpdate);
    window.addEventListener("document-icon-updated", handleRemoteIconUpdate);
    return () => {
      window.removeEventListener(
        "document-title-updated",
        handleRemoteTitleUpdate
      );
      window.removeEventListener("document-icon-updated", handleRemoteIconUpdate);
    };
  }, []);

  const rootDocuments = childrenByParent["root"] || [];

  return (
    <>
      <aside className="w-60 bg-zinc-100/70 dark:bg-zinc-900/60 border-r border-zinc-200/80 dark:border-zinc-800/80 flex flex-col justify-between h-screen select-none">
        <div className="p-2 space-y-3 overflow-y-auto">
          <button className="w-full flex items-center justify-between px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 rounded-md transition-colors">
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Buscar o preguntar</span>
            </div>
            <kbd className="text-[10px] bg-zinc-200 dark:bg-zinc-800 px-1 rounded text-zinc-500">
              Ctrl K
            </kbd>
          </button>

          <div className="space-y-0.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            <button
              onClick={() => router.push("/")}
              className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 rounded-md transition-colors"
            >
              <Home className="h-4 w-4 text-zinc-500" />
              <span>Inicio</span>
            </button>
          </div>

          <div className="pt-2">
            <div className="flex items-center justify-between px-2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 mb-1">
              <span>Privado</span>
              <Button
                variant="ghost"
                size="icon"
                title="Nueva página"
                className="h-4 w-4"
                onClick={() => void handleCreateDocument()}
                disabled={creating}
              >
                {creating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Plus className="h-3 w-3" />
                )}
              </Button>
            </div>

            <div className="space-y-0.5">
              {loading ? (
                <div className="px-2 py-1 text-xs text-zinc-400 flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Cargando...
                </div>
              ) : rootDocuments.length === 0 ? (
                <p className="px-2 py-1 text-[11px] text-zinc-400 italic">
                  No hay páginas
                </p>
              ) : (
                rootDocuments.map((doc) => (
                  <DocumentTreeItem
                    key={doc.id}
                    doc={doc}
                    level={0}
                    childrenByParent={childrenByParent}
                    expandedIds={expandedIds}
                    onToggleExpand={handleToggleExpand}
                    onCreateChild={handleCreateChildDocument}
                    onArchive={handleArchiveDocument}
                    onStartRename={handleStartRename}
                    editingId={editingId}
                    editTitle={editTitle}
                    onTitleChange={handleTitleInputChange}
                    onRenameSubmit={handleRenameSubmit}
                    inputRef={inputRef}
                  />
                ))
              )}
            </div>
          </div>
        </div>

        <div className="p-2 border-t border-zinc-200/60 dark:border-zinc-800/60 space-y-1">
          <button
            type="button"
            onClick={() => setIsArchiveOpen(true)}
            className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 rounded-md text-xs text-zinc-500 dark:text-zinc-400 transition-colors"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Archivados</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 rounded-md text-xs text-zinc-500 dark:text-zinc-400 transition-colors"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Personalizar la barra lateral</span>
          </button>

          <UserMenu
            onOpenSettings={() => setIsSettingsOpen(true)}
            activeWorkspaceId={activeWorkspaceId}
            onSelectWorkspace={handleSelectWorkspace}
            onOpenNewWorkspace={() => setIsWorkspaceModalOpen(true)}
          />
        </div>
      </aside>

      <ArchiveModal
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        workspaceId={activeWorkspaceId}
        refreshTrigger={archiveRefreshKey}
        onDocumentRestored={handleDocumentRestored}
        onDocumentDeletedPermanently={handleDocumentDeletedPermanently}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        activeWorkspaceId={activeWorkspaceId}
        onWorkspaceDeleted={handleWorkspaceDeleted}
        onWorkspaceUpdated={handleWorkspaceUpdated}
      />
      <WorkspaceModal
        isOpen={isWorkspaceModalOpen}
        onClose={() => setIsWorkspaceModalOpen(false)}
        onCreate={handleCreateWorkspace}
      />
    </>
  );
}