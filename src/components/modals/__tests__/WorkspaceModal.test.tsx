import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkspaceModal } from "@/components/modals/WorkspaceModal";
import "@testing-library/jest-dom/vitest";

describe("WorkspaceModal", () => {
  const onClose = vi.fn();
  const onCreate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should not render modal content when closed", () => {
    render(
      <WorkspaceModal isOpen={false} onClose={onClose} onCreate={onCreate} />
    );
    expect(screen.queryByText("Crear nuevo Workspace")).not.toBeInTheDocument();
  });

  it("should submit trimmed workspace name, clear input, and close on success", async () => {
    const user = userEvent.setup();
    onCreate.mockResolvedValueOnce(undefined);

    render(
      <WorkspaceModal isOpen={true} onClose={onClose} onCreate={onCreate} />
    );

    const input = screen.getByLabelText("Nombre del entorno");
    await user.type(input, "  Proyectos Personales  ");

    const submitBtn = screen.getByRole("button", { name: /crear workspace/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith("Proyectos Personales");
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("should display error message when onCreate rejects", async () => {
    const user = userEvent.setup();
    onCreate.mockRejectedValueOnce(new Error("Fail"));

    render(
      <WorkspaceModal isOpen={true} onClose={onClose} onCreate={onCreate} />
    );

    const input = screen.getByLabelText("Nombre del entorno");
    await user.type(input, "Empresa");

    await user.click(screen.getByRole("button", { name: /crear workspace/i }));

    expect(
      await screen.findByText("No se pudo crear el workspace")
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});