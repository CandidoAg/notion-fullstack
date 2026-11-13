"use client";

import { useSession } from "next-auth/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { User, Palette, Settings as SettingsIcon } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { data: session } = useSession();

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
          <TabsList className="grid w-full grid-cols-2 bg-zinc-100 dark:bg-zinc-800/60 p-1">
            <TabsTrigger value="general" className="gap-2 text-xs">
              <User className="h-3.5 w-3.5" />
              General
            </TabsTrigger>
            <TabsTrigger value="appearance" className="gap-2 text-xs">
              <Palette className="h-3.5 w-3.5" />
              Apariencia y Temas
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