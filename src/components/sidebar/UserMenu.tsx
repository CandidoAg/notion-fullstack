"use client";

import { useState, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, Settings, Plus, Check, ChevronsUpDown } from "lucide-react";
import { getUserWorkspaces } from "@/actions/documents";

interface UserMenuProps {
  onOpenSettings: () => void;
  onOpenNewWorkspace: () => void;
  activeWorkspaceId?: string;
  onSelectWorkspace: (workspaceId: string) => void;
}

export function UserMenu({
  onOpenSettings,
  onOpenNewWorkspace,
  activeWorkspaceId,
  onSelectWorkspace,
}: UserMenuProps) {
  const { data: session, status } = useSession();
  const [workspaces, setWorkspaces] = useState<any[]>([]);

  const userName = session?.user?.name || "Usuario";
  const userEmail = session?.user?.email || "";
  const initial = userName.charAt(0).toUpperCase();

  useEffect(() => {
    if (status !== "authenticated") return;

    async function loadWorkspaces() {
      try {
        const list = await getUserWorkspaces();
        setWorkspaces(list);
      } catch (error) {
        console.error("Error al cargar workspaces:", error);
      }
    }
    void loadWorkspaces();

    window.addEventListener("workspaces-updated", loadWorkspaces);
    return () => {
      window.removeEventListener("workspaces-updated", loadWorkspaces);
    };
  }, [status, activeWorkspaceId]);

  const activeWs =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="w-full flex items-center justify-between p-1.5 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 rounded-md transition-colors outline-none text-left">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar className="h-5 w-5 rounded-sm">
            <AvatarImage src={session?.user?.image || ""} alt={userName} />
            <AvatarFallback className="bg-zinc-300 dark:bg-zinc-700 text-[10px] font-semibold rounded-sm">
              {initial}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs font-medium truncate text-zinc-800 dark:text-zinc-200">
            {activeWs ? activeWs.name : `Workspace de ${userName}`}
          </span>
        </div>
        <ChevronsUpDown className="h-3 w-3 text-zinc-400 shrink-0" />
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-64" side="top" align="start" sideOffset={8}>
        <DropdownMenuLabel className="font-normal text-xs text-zinc-500 dark:text-zinc-400 py-1.5 px-2">
          {userEmail}
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Workspaces
        </div>

        {workspaces.map((ws) => {
          const isSelected = ws.id === (activeWorkspaceId || workspaces[0]?.id);
          return (
            <DropdownMenuItem
              key={ws.id}
              onClick={() => onSelectWorkspace(ws.id)}
              className="flex items-center justify-between text-xs py-1.5 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-5 w-5 rounded-sm bg-zinc-800 dark:bg-zinc-200 text-zinc-100 dark:text-zinc-900 flex items-center justify-center font-bold text-[10px]">
                  {ws.name.charAt(0).toUpperCase()}
                </div>
                <span className="truncate font-medium">{ws.name}</span>
              </div>
              {isSelected && (
                <Check className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" />
              )}
            </DropdownMenuItem>
          );
        })}

        <DropdownMenuItem
          onClick={onOpenNewWorkspace}
          className="text-xs text-zinc-500 dark:text-zinc-400 py-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 mr-2" />
          Crear o unirse a workspace
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem onClick={onOpenSettings} className="text-xs py-1.5 cursor-pointer">
          <Settings className="h-3.5 w-3.5 mr-2" />
          Ajustes
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="text-xs text-red-600 dark:text-red-400 py-1.5 cursor-pointer"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className="h-3.5 w-3.5 mr-2" />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}