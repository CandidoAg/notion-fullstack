import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { Editor } from "@/components/editor/Editor";
import { updateDocument, updateDocumentBlocks } from "@/actions/documents";
import "@testing-library/jest-dom/vitest";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({
    refresh: refreshMock,
  })),
}));

vi.mock("@/actions/documents", () => ({
  updateDocument: vi.fn(),
  updateDocumentBlocks: vi.fn(),
}));

const editorState = vi.hoisted(() => ({
  titleDoc: [{ type: "paragraph", content: [{ type: "text", text: "Mi nota" }] }] as any[],
  contentDoc: [{ type: "paragraph", content: [{ type: "text", text: "Cuerpo" }] }] as any[],
  titleReplaceBlocks: vi.fn(),
  contentFocus: vi.fn(),
  callIndex: 0,
}));

vi.mock("@blocknote/react", () => ({
  useCreateBlockNote: vi.fn(() => {
    const isTitle = editorState.callIndex % 2 === 0;
    editorState.callIndex += 1;
    if (isTitle) {
      return {
        get document() {
          return editorState.titleDoc;
        },
        replaceBlocks: editorState.titleReplaceBlocks,
        focus: vi.fn(),
      };
    }
    return {
      get document() {
        return editorState.contentDoc;
      },
      replaceBlocks: vi.fn(),
      focus: editorState.contentFocus,
    };
  }),
}));

vi.mock("@blocknote/mantine", () => ({
  BlockNoteView: ({ onChange }: { onChange?: () => void }) => (
    <div data-testid="blocknote-view" onClick={() => onChange?.()}>
      Mock Editor
    </div>
  ),
}));

describe("Editor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    editorState.callIndex = 0;
    editorState.titleDoc = [
      { type: "paragraph", content: [{ type: "text", text: "Mi nota" }] },
    ];
    editorState.contentDoc = [
      { type: "paragraph", content: [{ type: "text", text: "Cuerpo" }] },
    ];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should render initial character count and Guardado status", () => {
    render(
      <Editor
        documentId="doc-1"
        initialTitle="Mi nota"
        initialContent={[{ type: "paragraph", content: "Hola" }]}
      />
    );

    expect(screen.getByText("7 / 100 caracteres")).toBeInTheDocument();
    expect(screen.getByText("Guardado")).toBeInTheDocument();
  });

  it("should focus contentEditor when pressing Enter in title wrapper", () => {
    const { container } = render(
      <Editor documentId="doc-1" initialTitle="Mi nota" />
    );

    const titleWrapper = container.querySelector(".title-editor-wrapper")!;
    fireEvent.keyDown(titleWrapper, { key: "Enter", code: "Enter" });

    expect(editorState.contentFocus).toHaveBeenCalledTimes(1);
  });

  it("should dispatch title update and call updateDocument after debounce", async () => {
    vi.mocked(updateDocument).mockResolvedValueOnce({} as never);
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");

    render(<Editor documentId="doc-1" initialTitle="Mi nota" />);

    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[0]);

    expect(screen.getByText("Guardando...")).toBeInTheDocument();
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: "document-title-updated" })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(updateDocument).toHaveBeenCalledWith({
      id: "doc-1",
      title: "Mi nota",
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);

    dispatchSpy.mockRestore();
  });

  it("should call updateDocumentBlocks after content debounce", async () => {
    vi.mocked(updateDocumentBlocks).mockResolvedValueOnce({} as never);

    render(<Editor documentId="doc-1" initialTitle="Mi nota" />);

    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[1]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });

    expect(updateDocumentBlocks).toHaveBeenCalledWith(
      "doc-1",
      editorState.contentDoc
    );
  });

  it("should sync remote title updates and ignore next immediate change", () => {
    render(<Editor documentId="doc-1" initialTitle="Mi nota" />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("document-title-updated", {
          detail: { id: "doc-1", title: "Título Remoto" },
        })
      );
    });

    expect(editorState.titleReplaceBlocks).toHaveBeenCalledWith(
      [editorState.titleDoc[0]],
      [{ type: "paragraph", content: "Título Remoto" }]
    );

    // Al disparar onChange justo después de un update remoto, debe ignorarlo
    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[0]);
    expect(screen.getByText("Guardado")).toBeInTheDocument();
  });

  it("should truncate title when exceeding 100 characters or having multiple blocks", () => {
    const longTitle = "A".repeat(120);
    editorState.titleDoc = [
      { type: "paragraph", content: [{ type: "text", text: longTitle }] },
      { type: "paragraph", content: [{ type: "text", text: "Extra" }] },
    ];

    render(<Editor documentId="doc-1" initialTitle="Mi nota" />);

    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[0]);

    expect(screen.getByText("100 / 100 caracteres")).toBeInTheDocument();
    expect(editorState.titleReplaceBlocks).toHaveBeenCalledWith(
      editorState.titleDoc,
      [{ type: "paragraph", content: "A".repeat(100) }]
    );
  });

  it("should handle errors when saving title or content blocks fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(updateDocument).mockRejectedValueOnce(new Error("Error título"));
    vi.mocked(updateDocumentBlocks).mockRejectedValueOnce(new Error("Error bloques"));

    render(<Editor documentId="doc-1" initialTitle="Mi nota" />);

    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[0]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(consoleSpy).toHaveBeenCalledWith(
      "Error al actualizar título:",
      expect.any(Error)
    );

    fireEvent.click(views[1]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(consoleSpy).toHaveBeenCalledWith(
      "Error al guardar contenido:",
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });

  it("should ignore remote updates for other documents and highlight counter at max length", () => {
    const exact100 = "B".repeat(100);
    editorState.titleDoc = [
      { type: "paragraph", content: [{ type: "text", text: exact100 }] },
    ];

    render(<Editor documentId="doc-1" initialTitle={exact100} />);

    // Evento remoto para otro documento -> no debe reemplazar bloques
    act(() => {
      window.dispatchEvent(
        new CustomEvent("document-title-updated", {
          detail: { id: "doc-otro", title: "Otro título" },
        })
      );
    });
    expect(editorState.titleReplaceBlocks).not.toHaveBeenCalled();

    // Disparar cambio con 100 caracteres exactos -> contador en ámbar
    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[0]);

    const counter = screen.getByText(`100 / 100 caracteres`);
    expect(counter).toHaveClass("text-amber-500");
  });

  it("should handle empty initialContent, non-array block content on title change, and non-matching remote id", () => {
    editorState.titleDoc = [{ type: "paragraph", content: "texto-plano" }];

    render(
      <Editor
        documentId="doc-1"
        initialTitle="Sin título"
        initialContent={[]}
      />
    );

    expect(screen.getByText("10 / 100 caracteres")).toBeInTheDocument();

    // Evento remoto con otro id -> no reemplaza bloques
    act(() => {
      window.dispatchEvent(
        new CustomEvent("document-title-updated", {
          detail: { id: "doc-otro", title: "Otro" },
        })
      );
    });
    expect(editorState.titleReplaceBlocks).not.toHaveBeenCalled();

    // Cambio en título cuando el bloque tiene content no-array
    const views = screen.getAllByTestId("blocknote-view");
    fireEvent.click(views[0]);
    expect(screen.getByText("Guardando...")).toBeInTheDocument();
  });
});