import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EditorWrapper } from "@/components/editor/EditorWrapper";

vi.mock("next/dynamic", () => ({
  default: vi.fn(
    (
      loader: () => Promise<{ Editor: React.ComponentType<Record<string, unknown>> }>,
      options?: { loading?: () => React.ReactNode }
    ) => {
      void loader();
      options?.loading?.();
      return function MockDynamicEditor({
        documentId,
        initialTitle,
      }: {
        documentId: string;
        initialTitle: string;
      }) {
        return (
          <div data-testid="dynamic-editor">
            {documentId} - {initialTitle}
          </div>
        );
      };
    }
  ),
}));

vi.mock("@/components/editor/Editor", () => ({
  Editor: () => null,
}));

describe("EditorWrapper", () => {
  it("should render dynamic Editor with passed props and invoke loader and loading fallback", () => {
    render(<EditorWrapper documentId="doc-42" initialTitle="Mi Guía" />);

    expect(screen.getByTestId("dynamic-editor")).toHaveTextContent(
      "doc-42 - Mi Guía"
    );
  });
});