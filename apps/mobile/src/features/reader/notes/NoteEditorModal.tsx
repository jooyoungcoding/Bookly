import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";

export interface NoteEditorModalProps {
  isOpen: boolean;
  selectedText: string;
  onClose: () => void;
  onSave: (noteText: string) => void;
}

export function NoteEditorModal({
  isOpen,
  selectedText,
  onClose,
  onSave,
}: NoteEditorModalProps) {
  const [noteText, setNoteText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setNoteText("");
      return;
    }

    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const submitNote = () => {
    const trimmed = noteText.trim();
    if (!trimmed) return;
    onSave(trimmed);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitNote();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-note-modal-title"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#000000]/30 px-4"
    >
      <div className="w-full max-w-[400px] rounded-[14px] border-0 bg-[#ffffff] p-5 text-left shadow-[0_12px_32px_rgba(0,0,0,0.18)] ring-0 outline-none">
        <div className="flex items-center justify-between text-left">
          <h2
            id="reader-note-modal-title"
            className="m-0 text-[15px] font-bold tracking-tight text-[#000000]"
          >
            Add note
          </h2>

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/55 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus:ring-0 focus:outline-none"
          >
            <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {selectedText && (
          <p className="mt-2.5 mb-0 line-clamp-2 rounded-[8px] border-0 bg-[#FFEA00]/45 px-3 py-1.5 text-[12px] leading-relaxed text-[#000000]/80 shadow-none ring-0">
            “{selectedText}”
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-3">
          <textarea
            ref={textareaRef}
            rows={3}
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submitNote();
              }
            }}
            placeholder="Write your note..."
            className="w-full resize-none rounded-[8px] border-0 bg-[#f5e5cc]/55 px-3.5 py-2.5 text-[14px] leading-relaxed text-[#000000] placeholder:text-[#000000]/40 shadow-none ring-0 outline-none focus:ring-0 focus:outline-none"
          />

          <div className="mt-4 flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer border-0 bg-transparent px-1 py-1 text-[13px] font-medium text-[#000000]/65 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus:ring-0 focus:outline-none"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!noteText.trim()}
              className="inline-flex cursor-pointer items-center justify-center rounded-[10px] border-0 bg-[#009fff] px-4 py-2 text-[13px] font-medium text-[#ffffff] shadow-none ring-0 outline-none transition-opacity duration-150 hover:opacity-90 active:opacity-80 disabled:cursor-not-allowed disabled:opacity-45 focus:ring-0 focus:outline-none"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
