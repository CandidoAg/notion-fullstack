import { Sidebar } from "@/components/sidebar/Sidebar";

export default function HomePage() {
  return (
    <div className="flex h-screen w-full bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Barra lateral navegable */}
      <Sidebar />

      {/* Área principal del editor / vista vacía */}
      <main className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
        <div className="text-center space-y-3 max-w-sm">
          <h1 className="text-xl font-semibold tracking-tight">
            Selecciona o crea una página
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Utiliza la barra lateral para explorar tus notas o crear tu primer documento en OpenNotion.
          </p>
        </div>
      </main>
    </div>
  );
}