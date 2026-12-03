import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModalDialog } from "@/components/modals/ModalDialog";

describe("ModalDialog", () => {
  it("renders title, children, hierarchy nodes, and handles cancel/confirm/close actions", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ModalDialog
        isOpen={true}
        onClose={onClose}
        title="Confirmar acción"
        confirmLabel="Aceptar"
        onConfirm={onConfirm}
        hierarchyItems={[
          { id: "root", label: "Padre", depth: 0, emphasis: "muted" },
          { id: "child", label: "Hija", depth: 1, emphasis: "strong" },
        ]}
      >
        <p>¿Deseas continuar?</p>
      </ModalDialog>
    );

    expect(screen.getByText("Confirmar acción")).toBeInTheDocument();
    expect(screen.getByText("¿Deseas continuar?")).toBeInTheDocument();
    expect(screen.getByText("Padre")).toBeInTheDocument();
    expect(screen.getByText("Hija")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Aceptar" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("disables action buttons while loading", () => {
    render(
      <ModalDialog
        isOpen={true}
        onClose={vi.fn()}
        title="Cargando"
        confirmLabel="Eliminar"
        confirmVariant="destructive"
        loading={true}
        onConfirm={vi.fn()}
      >
        <p>Procesando...</p>
      </ModalDialog>
    );

    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /eliminar/i })).toBeDisabled();
  });
});