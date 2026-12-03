"use client";

import React from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  ChevronRight,
  ChevronDown,
  FileText,
  Plus,
  MoreHorizontal,
  Archive,
  Edit2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface SidebarDocument {
  id: string;
  title: string;
  icon: string | null;
  parentDocumentId: string | null;
  workspaceId: string;
  createdAt?: Date | string;
}

interface DocumentTreeItemProps {
  doc: SidebarDocument;
  level: number;
  childrenByParent: Record<string, SidebarDocument[]>;
  expandedIds: Record<string, boolean>;
  onToggleExpand: (id: string) => void;
  onCreateChild: (e: React.MouseEvent, parentId: string) => void;
  onArchive: (e: React.MouseEvent, id: string) => void;
  onStartRename: (e: React.MouseEvent, doc: SidebarDocument) => void;
  editingId: string | null;
  editTitle: string;
  onTitleChange: (id: string, value: string) => void;
  onRenameSubmit: (id: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

export function DocumentTreeItem({
  doc,
  level,
  childrenByParent,
  expandedIds,
  onToggleExpand,
  onCreateChild,
  onArchive,
  onStartRename,
  editingId,
  editTitle,
  onTitleChange,
  onRenameSubmit,
  inputRef,
}: DocumentTreeItemProps) {
  const router = useRouter();
  const pathname = usePathname();

  const children = childrenByParent[doc.id] || [];
  const hasChildren = children.length > 0;
  const isExpanded = Boolean(expandedIds[doc.id]);
  const isActive = pathname === `/doc/${doc.id}`;
  const isEditing = editingId === doc.id;

  return (
    <div>
      <div
        role="link"
        tabIndex={isEditing ? -1 : 0}
        aria-current={isActive ? "page" : undefined}
        aria-expanded={hasChildren ? isExpanded : undefined}
        style={{ paddingLeft: `${level * 12 + 8}px` }}
        onClick={() => {
          if (!isEditing) {
            router.push(`/doc/${doc.id}`);
          }
        }}
        onKeyDown={(e) => {
          if (!isEditing && e.target === e.currentTarget && e.key === "Enter") {
            router.push(`/doc/${doc.id}`);
          }
        }}
        className={`group w-full flex items-center justify-between pr-2 py-1 rounded-md text-xs cursor-pointer transition-colors ${
          isActive
            ? "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium"
            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60"
        }`}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            aria-label={isExpanded ? "Colapsar subpáginas" : "Expandir subpáginas"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(doc.id);
            }}
            className={`h-4 w-4 rounded-sm flex items-center justify-center hover:bg-zinc-300/70 dark:hover:bg-zinc-700/70 transition-colors shrink-0 ${
              hasChildren
                ? "visible text-zinc-500"
                : "invisible group-hover:visible text-zinc-400"
            }`}
          >
            {isExpanded ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {doc.icon ? (
            <span className="text-xs leading-none shrink-0" aria-hidden="true">
              {doc.icon}
            </span>
          ) : (
            <FileText className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
          )}

          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              value={editTitle}
              onChange={(e) => onTitleChange(doc.id, e.target.value)}
              onBlur={() => void onRenameSubmit(doc.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  void onRenameSubmit(doc.id);
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  e.currentTarget.blur();
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="bg-transparent border-b border-zinc-400 outline-none w-full text-xs ml-1"
            />
          ) : (
            <span className="truncate ml-0.5">{doc.title || "Sin título"}</span>
          )}
        </div>

        {!isEditing && (
          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Añadir subpágina"
              onClick={(e) => onCreateChild(e, doc.id)}
              className="h-5 w-5 p-0 hover:bg-zinc-300 dark:hover:bg-zinc-700"
            >
              <Plus className="h-3 w-3 text-zinc-500" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 p-0 hover:bg-zinc-300 dark:hover:bg-zinc-700"
                >
                  <MoreHorizontal className="h-3 w-3 text-zinc-500" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-36 text-xs">
                <DropdownMenuItem
                  onClick={(e) => onStartRename(e, doc)}
                  className="cursor-pointer gap-2"
                >
                  <Edit2 className="h-3 w-3" /> Renombrar
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => void onArchive(e, doc.id)}
                  className="cursor-pointer gap-2 text-amber-600 dark:text-amber-400"
                >
                  <Archive className="h-3 w-3" /> Archivar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {isExpanded && hasChildren && (
        <div className="mt-0.5 space-y-0.5">
          {children.map((child) => (
            <DocumentTreeItem
              key={child.id}
              doc={child}
              level={level + 1}
              childrenByParent={childrenByParent}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onCreateChild={onCreateChild}
              onArchive={onArchive}
              onStartRename={onStartRename}
              editingId={editingId}
              editTitle={editTitle}
              onTitleChange={onTitleChange}
              onRenameSubmit={onRenameSubmit}
              inputRef={inputRef}
            />
          ))}
        </div>
      )}
    </div>
  );
}