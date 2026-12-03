import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  DocumentTreeItem,
  SidebarDocument,
} from "@/components/sidebar/DocumentTreeItem";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: pushMock })),
  usePathname: vi.fn(() => "/doc/child-1"),
}));

const parentDoc: SidebarDocument = {
  id: "parent-1",
  title: "Guía principal",
  icon: "📘",
  parentDocumentId: null,
  workspaceId: "ws-1",
};

const childDoc: SidebarDocument = {
  id: "child-1",
  title: "Subsección",
  icon: null,
  parentDocumentId: "parent-1",
  workspaceId: "ws-1",
};

const childrenByParent: Record<string, SidebarDocument[]> = {
  root: [parentDoc],
  "parent-1": [childDoc],
};

describe("DocumentTreeItem (Fase 6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("expands and collapses children and highlights active route", async () => {
    const user = userEvent.setup();
    const onToggleExpand = vi.fn();
    const inputRef = { current: null };

    const { rerender } = render(
      <DocumentTreeItem
        doc={parentDoc}
        level={0}
        childrenByParent={childrenByParent}
        expandedIds={{}}
        onToggleExpand={onToggleExpand}
        onCreateChild={vi.fn()}
        onArchive={vi.fn()}
        onStartRename={vi.fn()}
        editingId={null}
        editTitle=""
        onTitleChange={vi.fn()}
        onRenameSubmit={vi.fn()}
        inputRef={inputRef}
      />
    );

    expect(screen.queryByText("Subsección")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /expandir subpáginas/i })
    );
    expect(onToggleExpand).toHaveBeenCalledWith("parent-1");

    rerender(
      <DocumentTreeItem
        doc={parentDoc}
        level={0}
        childrenByParent={childrenByParent}
        expandedIds={{ "parent-1": true }}
        onToggleExpand={onToggleExpand}
        onCreateChild={vi.fn()}
        onArchive={vi.fn()}
        onStartRename={vi.fn()}
        editingId={null}
        editTitle=""
        onTitleChange={vi.fn()}
        onRenameSubmit={vi.fn()}
        inputRef={inputRef}
      />
    );

    const childLink = screen.getByRole("link", { name: /subsección/i });
    expect(childLink).toBeInTheDocument();
    expect(childLink).toHaveAttribute("aria-current", "page");

    fireEvent.click(childLink);
    expect(pushMock).toHaveBeenCalledWith("/doc/child-1");
  });

  it("triggers create child subpage on '+', archive from menu, and inline rename input events", async () => {
    const user = userEvent.setup();
    const onCreateChild = vi.fn();
    const onArchive = vi.fn();
    const onTitleChange = vi.fn();
    const onRenameSubmit = vi.fn();
    const inputRef = { current: null };

    const { rerender } = render(
      <DocumentTreeItem
        doc={parentDoc}
        level={0}
        childrenByParent={childrenByParent}
        expandedIds={{}}
        onToggleExpand={vi.fn()}
        onCreateChild={onCreateChild}
        onArchive={onArchive}
        onStartRename={vi.fn()}
        editingId={null}
        editTitle=""
        onTitleChange={onTitleChange}
        onRenameSubmit={onRenameSubmit}
        inputRef={inputRef}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /añadir subpágina/i })
    );
    expect(onCreateChild).toHaveBeenCalledWith(expect.any(Object), "parent-1");

    const row = screen.getByText("Guía principal").closest("div.group")!;
    const buttons = row.querySelectorAll("button");
    await user.click(buttons[buttons.length - 1]!);
    await user.click(await screen.findByText("Archivar"));
    expect(onArchive).toHaveBeenCalledWith(expect.any(Object), "parent-1");

    rerender(
      <DocumentTreeItem
        doc={parentDoc}
        level={0}
        childrenByParent={childrenByParent}
        expandedIds={{}}
        onToggleExpand={vi.fn()}
        onCreateChild={onCreateChild}
        onArchive={onArchive}
        onStartRename={vi.fn()}
        editingId="parent-1"
        editTitle="Guía principal"
        onTitleChange={onTitleChange}
        onRenameSubmit={onRenameSubmit}
        inputRef={inputRef}
      />
    );

    const input = screen.getByDisplayValue("Guía principal");
    fireEvent.change(input, { target: { value: "Guía editada" } });
    expect(onTitleChange).toHaveBeenCalledWith("parent-1", "Guía editada");

    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    fireEvent.keyDown(input, { key: "Escape", code: "Escape" });
    fireEvent.blur(input);
    expect(onRenameSubmit).toHaveBeenCalledWith("parent-1");
  });
});