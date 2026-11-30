export interface DeleteBookModalProps {
  isOpen: boolean;
  bookTitle: string;
  isDeleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteBookModal({
  isOpen,
  bookTitle,
  isDeleting = false,
  onCancel,
  onConfirm,
}: DeleteBookModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-book-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#000000]/40 px-4"
    >
      <div className="w-full max-w-[440px] rounded-[18px] border-0 bg-[#f5e5cc] px-7 py-6 text-left shadow-none ring-0 outline-none">
        <h2
          id="delete-book-modal-title"
          className="text-[20px] font-bold tracking-tight text-[#000000]"
        >
          Wait... yeet this book fr?
        </h2>

        <p className="mt-3 text-[14px] leading-[1.6] font-normal text-[#000000]/70">
          Are you lowkey sure about throwing{" "}
          <strong className="font-semibold text-[#000000]">
            “{bookTitle}”
          </strong>{" "}
          into the void? Once it’s gone from your library, it’s gone — no
          take-backs, no cap.
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="cursor-pointer rounded-[10px] border-0 bg-[#f4dbb8] px-5 py-2.5 text-[14px] font-bold text-[#000000] shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 focus:ring-0 focus:outline-none"
          >
            Keep
          </button>

          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="cursor-pointer rounded-[10px] border-0 bg-[#f56565] px-5 py-2.5 text-[14px] font-bold text-[#ffffff] shadow-none ring-0 outline-none transition-opacity duration-150 hover:opacity-90 active:opacity-80 disabled:cursor-wait disabled:opacity-60 focus:ring-0 focus:outline-none"
          >
            {isDeleting ? "Throwing..." : "Throw"}
          </button>
        </div>
      </div>
    </div>
  );
}
