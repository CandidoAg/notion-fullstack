"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { User, Palette, Settings as SettingsIcon, Layers, Edit2, Trash2, Check, X, Loader2 } from "lucide-react";
import { getUserWorkspaces, updateWorkspace, deleteWorkspace } from "@/actions/documents";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspaceId?: string;
  onWorkspaceDeleted?: (deletedId: string, fallbackId: string) => void;
  onWorkspaceUpdated?: () => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  activeWorkspaceId,
  onWorkspaceDeleted,
  onWorkspaceUpdated,
}: SettingsModalProps) {
  const { data: session } = useSession();
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [loadingWs, setLoadingWs] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    async function load() {
      setLoadingWs(true);
      setErrorMsg(null);
      setEditingId(null);
      setConfirmDeleteId(null);
      try {
        const list = await getUserWorkspaces();
        setWorkspaces(list);
      } catch (error) {
        console.error("Error cargando workspaces:", error);
      } finally {
        setLoadingWs(false);
      }
    }
    void load();
  }, [isOpen]);

  const handleSaveRename = async (id: string) => {
    if (!editName.trim()) return;
    try {
      setSavingId(id);
      setErrorMsg(null);
      await updateWorkspace({ id, name: editName });
      setWorkspaces((prev) =>
        prev.map((ws) => (ws.id === id ? { ...ws, name: editName.trim() } : ws))
      );
      setEditingId(null);
      window.dispatchEvent(new CustomEvent("workspaces-updated")); // <--- AQUÍ
      onWorkspaceUpdated?.();
    } catch (error: any) {
      setErrorMsg(error.message || "Error al renombrar el workspace");
    } finally {
      setSavingId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
  try {
    setSavingId(id);
    setErrorMsg(null);
    await deleteWorkspace(id);
    const remaining = workspaces.filter((ws) => ws.id !== id);
    setWorkspaces(remaining);
    setConfirmDeleteId(null);
    window.dispatchEvent(new CustomEvent("workspaces-updated")); 

    if (remaining.length > 0) {
      onWorkspaceDeleted?.(id, remaining[0].id);
    }
  } catch (error: any) {
    setErrorMsg(error.message || "No se pudo eliminar el workspace");
    setConfirmDeleteId(null);
  } finally {
    setSavingId(null);
  }
};

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-150 bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <SettingsIcon className="h-4 w-4" />
            Configuración de OpenNotion
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="general" className="w-full mt-2">
          <TabsList className="grid w-full grid-cols-3 bg-zinc-100 dark:bg-zinc-800/60 p-1">
            <TabsTrigger value="general" className="gap-2 text-xs">
              <User className="h-3.5 w-3.5" />
              General
            </TabsTrigger>
            <TabsTrigger value="workspaces" className="gap-2 text-xs">
              <Layers className="h-3.5 w-3.5" />
              Workspaces
            </TabsTrigger>
            <TabsTrigger value="appearance" className="gap-2 text-xs">
              <Palette className="h-3.5 w-3.5" />
              Apariencia
            </TabsTrigger>
          </TabsList>

          {/* Pestaña General */}
          <TabsContent value="general" className="space-y-4 py-4 text-xs">
            <div className="space-y-1">
              <h3 className="font-medium text-zinc-900 dark:text-zinc-100">Perfil de Usuario</h3>
              <p className="text-zinc-500 dark:text-zinc-400">Información de tu cuenta conectada en OpenNotion.</p>
            </div>
            <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 space-y-2">
              <div>
                <span className="text-zinc-400 block text-[10px] uppercase font-semibold">Nombre</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{session?.user?.name || "No definido"}</span>
              </div>
              <div>
                <span className="text-zinc-400 block text-[10px] uppercase font-semibold">Correo Electrónico</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{session?.user?.email}</span>
              </div>
            </div>
          </TabsContent>

          {/* Pestaña Workspaces */}
          <TabsContent value="workspaces" className="space-y-4 py-4 text-xs">
            <div className="space-y-1">
              <h3 className="font-medium text-zinc-900 dark:text-zinc-100">Gestión de Workspaces</h3>
              <p className="text-zinc-500 dark:text-zinc-400">
                Renombra o elimina tus espacios de trabajo. Eliminar un workspace borrará todos sus documentos de forma permanente.
              </p>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {loadingWs ? (
                <div className="flex items-center gap-2 text-zinc-400 py-4 justify-center">
                  <Loader2 className="h-4 w-4 animate-spin" /> Cargando workspaces...
                </div>
              ) : (
                workspaces.map((ws) => {
                  const isEditing = editingId === ws.id;
                  const isConfirmingDelete = confirmDeleteId === ws.id;
                  const isBusy = savingId === ws.id;
                  const isOnlyWorkspace = workspaces.length <= 1;

                  return (
                    <div
                      key={ws.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 gap-2"
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-2 flex-1">
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void handleSaveRename(ws.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            autoFocus
                            className="h-7 text-xs bg-white dark:bg-zinc-900"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-emerald-600"
                            disabled={isBusy}
                            onClick={() => void handleSaveRename(ws.id)}
                          >
                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-zinc-400"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="flex items-center justify-between w-full gap-2">
                          <span className="text-red-600 dark:text-red-400 font-medium truncate">
                            ¿Borrar &quot;{ws.name}&quot; y sus notas?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-6 px-2 text-[11px]"
                              disabled={isBusy}
                              onClick={() => void handleConfirmDelete(ws.id)}
                            >
                              {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Sí, borrar"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[11px]"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="h-6 w-6 rounded-sm bg-zinc-800 dark:bg-zinc-200 text-zinc-100 dark:text-zinc-900 flex items-center justify-center font-bold text-[11px] shrink-0">
                              {ws.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium truncate text-zinc-800 dark:text-zinc-200">
                              {ws.name}
                            </span>
                            {ws.id === activeWorkspaceId && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0">
                                Activo
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                              onClick={() => {
                                setEditingId(ws.id);
                                setEditName(ws.name);
                                setConfirmDeleteId(null);
                              }}
                              title="Renombrar workspace"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>

                            {!isOnlyWorkspace && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                                onClick={() => {
                                  setConfirmDeleteId(ws.id);
                                  setEditingId(null);
                                }}
                                title="Eliminar workspace"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>

          {/* Pestaña Apariencia */}
          <TabsContent value="appearance" className="space-y-4 py-4 text-xs">
            <div className="space-y-1">
              <h3 className="font-medium text-zinc-900 dark:text-zinc-100">Tema de la Interfaz</h3>
              <p className="text-zinc-500 dark:text-zinc-400">Personaliza cómo se ve OpenNotion en tu pantalla.</p>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40">
              <span className="font-medium">Modo Oscuro / Claro</span>
              <ThemeToggle />
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}