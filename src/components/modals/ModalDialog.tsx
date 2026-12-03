"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CornerDownRight, Loader2 } from "lucide-react";

export interface ModalHierarchyNode {
  id: string;
  label: string;
  depth?: number;
  emphasis?: "muted" | "strong";
}

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  hierarchyItems?: ModalHierarchyNode[];
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  confirmDisabled?: boolean;
  loading?: boolean;
  onConfirm?: () => void;
  maxWidthClassName?: string;
}

export function ModalDialog({
  isOpen,
  onClose,
  title,
  children,
  footer,
  hierarchyItems,
  confirmLabel,
  cancelLabel = "Cancelar",
  confirmVariant = "default",
  confirmDisabled = false,
  loading = false,
  onConfirm,
  maxWidthClassName = "sm:max-w-md",
}: ModalDialogProps) {
  const hasHierarchy = Boolean(hierarchyItems && hierarchyItems.length > 0);
  const resolvedFooter =
    footer !== undefined
      ? footer
      : onConfirm && confirmLabel ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={onClose}
            >
              {cancelLabel}
            </Button>
            <Button
              type="button"
              variant={confirmVariant}
              size="sm"
              disabled={confirmDisabled || loading}
              onClick={onConfirm}
            >
              {loading && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              {confirmLabel}
            </Button>
          </>
        ) : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={`${maxWidthClassName} bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100`}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            {title}
          </DialogTitle>
        </DialogHeader>

        {(children || hasHierarchy) && (
          <div className="space-y-3 py-1 text-xs">
            {children}

            {hasHierarchy && (
              <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-2.5 space-y-1">
                {hierarchyItems!.map((item, idx) => {
                  const depth = item.depth ?? idx;
                  return (
                    <div
                      key={item.id}
                      style={{ paddingLeft: `${depth * 12}px` }}
                      className={`flex items-center gap-1.5 ${
                        item.emphasis === "strong"
                          ? "font-semibold text-zinc-900 dark:text-zinc-100"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {depth > 0 && (
                        <CornerDownRight className="h-3 w-3 text-zinc-400 shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {resolvedFooter && (
          <DialogFooter className="flex flex-row justify-end gap-2 pt-2">
            {resolvedFooter}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}