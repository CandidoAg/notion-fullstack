"use client";

import dynamic from "next/dynamic";

const Editor = dynamic(() => import("./Editor").then((mod) => mod.Editor), {
  ssr: false,
  loading: () => <div className="p-8 text-zinc-400 text-sm">Cargando editor...</div>,
});

interface EditorWrapperProps {
  documentId: string;
  initialTitle: string;
  initialContent?: any[]; 
}

export function EditorWrapper(props: EditorWrapperProps) {
  return <Editor {...props} />;
}