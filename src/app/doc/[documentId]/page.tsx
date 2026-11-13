import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { EditorWrapper } from "@/components/editor/EditorWrapper";

interface DocumentPageProps {
  params: Promise<{ documentId: string }>;
}

export default async function DocumentPage({ params }: DocumentPageProps) {
  const { documentId } = await params;

  const document = await db.document.findUnique({
    where: { id: documentId },
    include: {
      blocks: true, // Incluimos la relación con la nueva tabla Block
    },
  });

  if (!document || document.isArchived) {
    notFound();
  }

  // Mapeamos los bloques al formato que BlockNote espera
  const initialContent = document.blocks.length > 0 
    ? document.blocks.map((b) => ({
        id: b.id,
        type: b.type,
        props: b.props,
        content: b.content,
        children: b.children,
      }))
    : undefined;

  return (
    <div className="flex h-screen w-full bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col px-12 py-10 overflow-y-auto">
        <EditorWrapper 
          documentId={document.id} 
          initialTitle={document.title} 
          initialContent={initialContent}
        />
      </main>
    </div>
  );
}