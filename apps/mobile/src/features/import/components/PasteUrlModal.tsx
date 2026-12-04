import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";

export interface PasteUrlModalProps {
  isOpen: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmitUrl: (
    url: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export function PasteUrlModal({
  isOpen,
  isSubmitting = false,
  onClose,
  onSubmitUrl,
}: PasteUrlModalProps) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setUrl("");
      setError(null);
      return;
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = url.trim();
    if (!trimmed) {
      setError("Please paste a link to a PDF or EPUB file.");
      return;
    }

    setError(null);
    const result = await onSubmitUrl(trimmed);
    if (result.ok) {
      onClose();
    } else {
      setError(result.error);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-url-modal-title"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#000000]/25 px-4"
    >
      <div className="w-full max-w-[380px] rounded-[12px] border-0 bg-[#ffffff] p-5 text-left shadow-none ring-0 outline-none">
        <div className="flex items-center justify-between">
          <h2
            id="paste-url-modal-title"
            className="text-sm font-bold tracking-tight text-[#000000]"
          >
            Import from URL
          </h2>

          <button
            type="button"
            disabled={isSubmitting}
            aria-label="Close"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center justify-center border-0 bg-transparent p-0.5 text-[#000000]/55 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] disabled:cursor-not-allowed disabled:opacity-40 focus:ring-0 focus:outline-none"
          >
            <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1 text-xs font-normal text-[#000000]/55">
          Paste a direct link to a PDF or EPUB file.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-3.5">
          <input
            ref={inputRef}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            value={url}
            disabled={isSubmitting}
            onChange={(event) => {
              setUrl(event.target.value);
              if (error) setError(null);
            }}
            placeholder="https://example.com/book.epub"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-[8px] border-0 bg-[#f5e5cc]/55 px-3.5 py-2.5 text-xs text-[#000000] placeholder:text-[#000000]/40 shadow-none ring-0 outline-none disabled:opacity-60 focus:ring-0 focus:outline-none"
          />

          {error && (
            <p className="mt-2 text-[11px] font-medium leading-snug text-[#f56565]">
              {error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-end gap-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-[#000000]/65 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] disabled:cursor-not-allowed disabled:opacity-40 focus:ring-0 focus:outline-none"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border-0 bg-[#009fff] px-4 py-2 text-xs font-medium text-[#ffffff] shadow-none ring-0 outline-none transition-opacity duration-150 hover:opacity-90 active:opacity-80 disabled:cursor-wait disabled:opacity-70 focus:ring-0 focus:outline-none"
            >
              {isSubmitting && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#ffffff]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              )}
              <span>{isSubmitting ? "Downloading..." : "Import"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
