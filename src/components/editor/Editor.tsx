"use client";

import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateDocument, updateDocumentBlocks } from "@/actions/documents";

interface EditorProps {
  documentId: string;
  initialTitle: string;
  initialContent?: any[];
}

const MAX_TITLE_LENGTH = 100; // Puedes ajustarlo a 80 si lo prefieres

export function Editor({ documentId, initialTitle, initialContent }: EditorProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [titleLength, setTitleLength] = useState(initialTitle.length);

  const titleTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const contentTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isRemoteUpdateRef = useRef(false);

  // 1. Editor exclusivo para el TÍTULO
  const titleEditor = useCreateBlockNote({
    initialContent: [
      {
        type: "paragraph",
        content: initialTitle && initialTitle !== "Sin título" ? initialTitle : "",
      },
    ],
  });

  // 2. Editor principal para el CONTENIDO
  const contentEditor = useCreateBlockNote({
    initialContent: initialContent && initialContent.length > 0 ? initialContent : undefined,
  });

  // Sincronización desde el Sidebar
  useEffect(() => {
    const handleRemoteUpdate = (e: CustomEvent) => {
      if (e.detail.id === documentId) {
        const newTitle = e.detail.title === "Sin título" ? "" : e.detail.title;
        const currentFirstBlock = titleEditor.document[0];
        
        const currentText = Array.isArray(currentFirstBlock?.content)
          ? currentFirstBlock.content.map((item: any) => item.text || "").join("")
          : "";

        if (currentText !== newTitle && currentFirstBlock) {
          isRemoteUpdateRef.current = true;
          setTitleLength(newTitle.length);
          titleEditor.replaceBlocks(
            [currentFirstBlock],
            [
              {
                type: "paragraph",
                content: newTitle,
              },
            ]
          );
        }
      }
    };

    window.addEventListener("document-title-updated" as any, handleRemoteUpdate);
    return () => {
      window.removeEventListener("document-title-updated" as any, handleRemoteUpdate);
    };
  }, [documentId, titleEditor]);

  // Interceptar Enter en el título para saltar al contenido
  const handleTitleKeyDownCapture = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      contentEditor.focus();
    }
  };

  // Manejador de cambios en el título con límite y contador
  const handleTitleChange = () => {
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    const blocks = titleEditor.document;
    const firstBlock = blocks[0];
    let extractedTitle = "";

    if (firstBlock && Array.isArray(firstBlock.content)) {
      extractedTitle = firstBlock.content
        .map((item: any) => item.text || "")
        .join("");
    }

    // Limpiar saltos de línea y aplicar límite estricto
    const cleanTitle = extractedTitle.replace(/[\r\n]+/g, " ");
    const truncatedTitle = cleanTitle.slice(0, MAX_TITLE_LENGTH);

    setTitleLength(truncatedTitle.length);

    if (extractedTitle !== truncatedTitle || blocks.length > 1) {
      titleEditor.replaceBlocks(
        blocks,
        [{ type: "paragraph", content: truncatedTitle }]
      );
      return;
    }

    const finalTitleForSidebar = truncatedTitle.trim() || "Sin título";

    window.dispatchEvent(
      new CustomEvent("document-title-updated", {
        detail: { id: documentId, title: finalTitleForSidebar },
      })
    );

    setIsSaving(true);
    if (titleTimeoutRef.current) clearTimeout(titleTimeoutRef.current);

    titleTimeoutRef.current = setTimeout(async () => {
      try {
        await updateDocument({ id: documentId, title: finalTitleForSidebar });
        router.refresh();
      } catch (error) {
        console.error("Error al actualizar título:", error);
      } finally {
        setIsSaving(false);
      }
    }, 500);
  };

  const handleContentChange = () => {
    setIsSaving(true);
    if (contentTimeoutRef.current) clearTimeout(contentTimeoutRef.current);

    contentTimeoutRef.current = setTimeout(async () => {
      try {
        const blocks = contentEditor.document;
        await updateDocumentBlocks(documentId, blocks);
      } catch (error) {
        console.error("Error al guardar contenido:", error);
      } finally {
        setIsSaving(false);
      }
    }, 800);
  };

  return (
    <div className="max-w-4xl mx-auto w-full pb-20">
      {/* Barra superior de estado (Guardado + Contador de caracteres del título) */}
      <div className="text-[11px] text-zinc-400 mb-4 flex items-center justify-between">
        <span className={`${titleLength >= MAX_TITLE_LENGTH ? "text-amber-500 font-medium" : ""}`}>
          {titleLength} / {MAX_TITLE_LENGTH} caracteres
        </span>
        <span>{isSaving ? "Guardando..." : "Guardado"}</span>
      </div>

      {/* TÍTULO ENRIQUECIDO */}
      <div
        className="title-editor-wrapper mb-2"
        onKeyDownCapture={handleTitleKeyDownCapture}
      >
        <BlockNoteView
          editor={titleEditor}
          theme="dark"
          onChange={handleTitleChange}
          slashMenu={false}
        />
      </div>

      <hr className="border-zinc-200 dark:border-zinc-800 mb-6" />

      {/* Editor Principal */}
      <div className="min-h-100 text-zinc-900 dark:text-zinc-100">
        <BlockNoteView
          editor={contentEditor}
          theme="dark"
          onChange={handleContentChange}
        />
      </div>
    </div>
  );
}