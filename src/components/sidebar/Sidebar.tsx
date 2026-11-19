"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { UserMenu } from "./UserMenu";
import { SettingsModal } from "@/components/modals/SettingsModal";
import {
  createDocument,
  getDocuments,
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
  FileText,
  Loader2,
  MoreHorizontal,
  Trash2,
  Edit2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { WorkspaceModal } from "@/components/modals/WorkspaceModal";

interface DocumentItem {
  id: string;
  title: string;
  icon: string | null;
}

export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useSession();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | undefined>(undefined);
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);

  // Referencia para el debounce al renombrar desde el Sidebar
  const renameTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Carga inicial y validación de workspaces
  useEffect(() => {
    async function loadWorkspaceData() {
      if (status !== "authenticated") return;
      try {
        const userWorkspaces = await getUserWorkspaces();
        const defaultWorkspace = userWorkspaces[0] || (await getOrCreateWorkspace());

        const savedWsId = localStorage.getItem("opennotion_active_workspace");
        const isValidSavedWs = savedWsId && userWorkspaces.some((ws) => ws.id === savedWsId);

        const targetWsId = isValidSavedWs ? savedWsId : defaultWorkspace.id;

        if (targetWsId !== savedWsId) {
          localStorage.setItem("opennotion_active_workspace", targetWsId);
        }

        setActiveWorkspaceId(targetWsId);
        const docs = await getDocuments(targetWsId);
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

  // Manejadores de acciones
  const handleCreateWorkspace = async (name: string) => {
    const newWs = await createWorkspace(name);
    setActiveWorkspaceId(newWs.id);
    localStorage.setItem("opennotion_active_workspace", newWs.id);
    const docs = await getDocuments(newWs.id);
    setDocuments(docs);
    router.push("/");
  };

  const handleSelectWorkspace = async (wsId: string) => {
    setActiveWorkspaceId(wsId);
    localStorage.setItem("opennotion_active_workspace", wsId);
    setLoading(true);
    try {
      const docs = await getDocuments(wsId);
      setDocuments(docs);
      router.push("/");
    } catch (error) {
      console.error("Error al cambiar de workspace:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDocument = async () => {
    try {
      setCreating(true);
      const newDoc = await createDocument({
        title: "Sin título",
        workspaceId: activeWorkspaceId,
      });

      if (newDoc.workspaceId !== activeWorkspaceId) {
        setActiveWorkspaceId(newDoc.workspaceId);
        localStorage.setItem("opennotion_active_workspace", newDoc.workspaceId);
        const updatedDocs = await getDocuments(newDoc.workspaceId);
        setDocuments(updatedDocs);
      } else {
        setDocuments((prev) => [newDoc, ...prev]);
      }

      router.push(`/doc/${newDoc.id}`);
    } catch (error) {
      console.error("Error al crear el documento:", error);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteDocument = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await archiveDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      if (pathname === `/doc/${id}`) {
        router.push("/");
      }
    } catch (error) {
      console.error("Error al archivar documento:", error);
    }
  };

  const handleRenameSubmit = async (id: string) => {
    if (renameTimeoutRef.current) {
      clearTimeout(renameTimeoutRef.current);
    }
    if (!editTitle.trim()) return;
    try {
      await updateDocument({ id, title: editTitle });

      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, title: editTitle } : doc))
      );

      window.dispatchEvent(
        new CustomEvent("document-title-updated", {
          detail: { id, title: editTitle },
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
      if (!newTitle.trim()) return;
      try {
        await updateDocument({ id: docId, title: newTitle });

        setDocuments((prev) =>
          prev.map((d) => (d.id === docId ? { ...d, title: newTitle } : d))
        );

        window.dispatchEvent(
          new CustomEvent("document-title-updated", {
            detail: { id: docId, title: newTitle },
          })
        );
      } catch (error) {
        console.error("Error al actualizar en tiempo real:", error);
      }
    }, 500);
  };

  const handleWorkspaceDeleted = async (deletedId: string, fallbackId: string) => {
    if (activeWorkspaceId === deletedId) {
      setActiveWorkspaceId(fallbackId);
      localStorage.setItem("opennotion_active_workspace", fallbackId);
      try {
        const docs = await getDocuments(fallbackId);
        setDocuments(docs);
      } catch (error) {
        console.error("Error al cargar documentos del workspace alternativo:", error);
      }
    }
    router.push("/");
  };

  const handleWorkspaceUpdated = async () => {
    if (activeWorkspaceId) {
      try {
        const docs = await getDocuments(activeWorkspaceId);
        setDocuments(docs);
      } catch (error) {
        console.error("Error al actualizar documentos:", error);
      }
    }
  };

  // Escuchar eventos globales cuando el título cambia desde el Editor
  useEffect(() => {
    const handleRemoteTitleUpdate = (e: CustomEvent) => {
      const { id, title } = e.detail;
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, title } : doc))
      );
    };

    window.addEventListener("document-title-updated" as any, handleRemoteTitleUpdate);
    return () => {
      window.removeEventListener("document-title-updated" as any, handleRemoteTitleUpdate);
    };
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  return (
    <>
      <aside className="w-60 bg-zinc-100/70 dark:bg-zinc-900/60 border-r border-zinc-200/80 dark:border-zinc-800/80 flex flex-col justify-between h-screen select-none">
        <div className="p-2 space-y-3 overflow-y-auto">
          {/* Búsqueda */}
          <button className="w-full flex items-center justify-between px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 rounded-md transition-colors">
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Buscar o preguntar</span>
            </div>
            <kbd className="text-[10px] bg-zinc-200 dark:bg-zinc-800 px-1 rounded text-zinc-500">
              Ctrl K
            </kbd>
          </button>

          {/* Inicio */}
          <div className="space-y-0.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            <button
              onClick={() => router.push("/")}
              className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 rounded-md transition-colors"
            >
              <Home className="h-4 w-4 text-zinc-500" />
              <span>Inicio</span>
            </button>
          </div>

          {/* Sección Privado */}
          <div className="pt-2">
            <div className="flex items-center justify-between px-2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 mb-1">
              <span>Privado</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4"
                onClick={handleCreateDocument}
                disabled={creating}
              >
                {creating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Plus className="h-3 w-3" />
                )}
              </Button>
            </div>

            {/* Lista de Documentos */}
            <div className="space-y-0.5">
              {loading ? (
                <div className="px-2 py-1 text-xs text-zinc-400 flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Cargando...
                </div>
              ) : documents.length === 0 ? (
                <p className="px-2 py-1 text-[11px] text-zinc-400 italic">No hay páginas</p>
              ) : (
                documents.map((doc) => {
                  const isActive = pathname === `/doc/${doc.id}`;
                  const isEditing = editingId === doc.id;

                  return (
                    <div
                      key={doc.id}
                      role="link"
                      tabIndex={isEditing ? -1 : 0}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => !isEditing && router.push(`/doc/${doc.id}`)}
                      onKeyDown={(e) => {
                        if (!isEditing && e.target === e.currentTarget && e.key === "Enter") {
                          router.push(`/doc/${doc.id}`);
                        }
                      }}
                      className={`group w-full flex items-center justify-between px-2 py-1 rounded-md text-xs cursor-pointer transition-colors ${
                        isActive
                          ? "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium"
                          : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <FileText className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        {isEditing ? (
                          <input
                            ref={inputRef}
                            type="text"
                            value={editTitle}
                            onChange={(e) => handleTitleInputChange(doc.id, e.target.value)}
                            onBlur={() => handleRenameSubmit(doc.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                void handleRenameSubmit(doc.id);
                                e.currentTarget.blur();
                              }
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-transparent border-b border-zinc-400 outline-none w-full text-xs"
                          />
                        ) : (
                          <span className="truncate">{doc.title || "Sin título"}</span>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5 p-0 hover:bg-zinc-300 dark:hover:bg-zinc-700"
                              >
                                <MoreHorizontal className="h-3 w-3 text-zinc-500" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-36 text-xs">
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingId(doc.id);
                                  setEditTitle(doc.title);
                                }}
                                className="cursor-pointer gap-2"
                              >
                                <Edit2 className="h-3 w-3" /> Renombrar
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => void handleDeleteDocument(e, doc.id)}
                                className="cursor-pointer gap-2 text-red-600 dark:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" /> Eliminar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Parte Inferior */}
        <div className="p-2 border-t border-zinc-200/60 dark:border-zinc-800/60 space-y-1">
          <button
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