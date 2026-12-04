import { useEffect, useRef, useState } from "react";
import {
  FilePlus,
  FolderOpen,
  Link,
  Loader2,
  NotebookPen,
  Settings,
} from "lucide-react";
import booklyLogo from "../../../assets/bookly-logo.png";
import { ImportButton } from "../../import/components/ImportButton";
import { PasteUrlModal } from "../../import/components/PasteUrlModal";
import { useBookImport } from "../../import/hooks/useBookImport";
import { BookCard } from "../components/BookCard";
import { useLibrary, type LibraryState } from "../hooks/useLibrary";
import type { BookRecord } from "../services/libraryDb";

export interface HomeScreenProps {
  library?: LibraryState;
  onSelectBook?: (book: BookRecord) => void;
  onOpenNotes?: () => void;
}

export function HomeScreen({
  library,
  onSelectBook,
  onOpenNotes,
}: HomeScreenProps) {
  if (!library) {
    return (
      <StandaloneHomeScreen
        onSelectBook={onSelectBook}
        onOpenNotes={onOpenNotes}
      />
    );
  }
  return (
    <HomeScreenContent
      library={library}
      onSelectBook={onSelectBook}
      onOpenNotes={onOpenNotes}
    />
  );
}

function StandaloneHomeScreen({
  onSelectBook,
  onOpenNotes,
}: {
  onSelectBook?: (book: BookRecord) => void;
  onOpenNotes?: () => void;
}) {
  const library = useLibrary();
  return (
    <HomeScreenContent
      library={library}
      onSelectBook={onSelectBook}
      onOpenNotes={onOpenNotes}
    />
  );
}

function HomeScreenContent({
  library,
  onSelectBook,
  onOpenNotes,
}: {
  library: LibraryState;
  onSelectBook?: (book: BookRecord) => void;
  onOpenNotes?: () => void;
}) {
  const {
    books,
    leftOnReadBooks,
    isLoading,
    refreshBooks,
    markBookOpened,
    removeFromLeftOnRead,
  } = library;

  const handleBookClick = (selected: BookRecord) => {
    if (onSelectBook) {
      onSelectBook(selected);
    } else {
      void markBookOpened(selected.id);
    }
  };

  const {
    isImporting,
    errorMessage,
    importFiles,
    importFolder,
    importFromUrl,
  } = useBookImport({
    onImported: refreshBooks,
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSettingsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        settingsRef.current &&
        !settingsRef.current.contains(event.target as Node)
      ) {
        setIsSettingsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSettingsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSettingsOpen]);

  const handleSettingsAction = (callback?: () => void) => {
    setIsSettingsOpen(false);
    callback?.();
  };

  const hasBooks = books.length > 0;

  return (
    <div className="animate-fade-in relative flex min-h-dvh w-full flex-col bg-[#f5e5cc]">
      {hasBooks ? (
        <>
          <header className="flex w-full items-center justify-between pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-4 pl-[calc(env(safe-area-inset-left,0px)+1.5rem)]">
            <img
              src={booklyLogo}
              alt="Bookly"
              draggable={false}
              className="h-9 w-9 object-contain select-none"
            />

            <div className="flex items-center gap-5">
              <button
                type="button"
                aria-label="Notes"
                onClick={onOpenNotes}
                className="inline-flex cursor-pointer items-center justify-center border-0 bg-transparent p-1 text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:opacity-75 focus:ring-0 focus:outline-none"
              >
                <NotebookPen
                  className="h-[18px] w-[18px]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:opacity-75 focus:ring-0 focus:outline-none"
              >
                Log in
              </button>
            </div>
          </header>

          <aside
            aria-label="Sidebar settings"
            className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] left-[calc(env(safe-area-inset-left,0px)+1.25rem)] z-20 flex w-9 flex-col items-center"
          >
            <div ref={settingsRef} className="relative flex items-center">
              <button
                type="button"
                disabled={isImporting}
                aria-label="Settings"
                aria-haspopup="menu"
                aria-expanded={isSettingsOpen}
                onClick={() => setIsSettingsOpen((prev) => !prev)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-[#f5e5cc]/90 p-1 text-[#000000]/80 shadow-none ring-0 outline-none backdrop-blur-xs transition-colors duration-150 hover:text-[#f56565] active:opacity-75 disabled:cursor-wait disabled:opacity-60 focus:ring-0 focus:outline-none"
              >
                {isImporting ? (
                  <Loader2
                    className="h-[19px] w-[19px] animate-spin"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                ) : (
                  <Settings
                    className="h-[19px] w-[19px]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                )}
              </button>

              {isSettingsOpen && !isImporting && (
                <div
                  role="menu"
                  className="animate-fade-in absolute bottom-0 left-full z-30 ml-2.5 flex min-w-[152px] flex-col rounded-[10px] border-0 bg-[#ffffff] py-1.5 shadow-none ring-0 outline-none"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSettingsAction(importFiles)}
                    className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 py-2 text-left text-xs font-medium whitespace-nowrap text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus-visible:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
                  >
                    <FilePlus
                      className="h-4 w-4 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Import file</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSettingsAction(importFolder)}
                    className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 py-2 text-left text-xs font-medium whitespace-nowrap text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus-visible:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
                  >
                    <FolderOpen
                      className="h-4 w-4 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Import folder</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSettingsAction(() => setIsUrlModalOpen(true))
                    }
                    className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 py-2 text-left text-xs font-medium whitespace-nowrap text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus-visible:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
                  >
                    <Link
                      className="h-4 w-4 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Paste URL</span>
                  </button>
                </div>
              )}
            </div>
          </aside>

          <main className="mx-auto flex w-full max-w-[960px] flex-1 flex-col gap-8 pt-2 pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+5rem)] pl-[calc(env(safe-area-inset-left,0px)+1.5rem)]">
            {leftOnReadBooks.length > 0 && (
              <section aria-labelledby="section-left-on-read">
                <h2
                  id="section-left-on-read"
                  className="mb-3.5 text-[19px] font-bold tracking-tight text-[#000000]"
                >
                  Your left on read
                </h2>

                <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-5">
                  {leftOnReadBooks.map((book) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      onSelect={handleBookClick}
                      onRemove={(item) => void removeFromLeftOnRead(item.id)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="section-your-library">
              <h2
                id="section-your-library"
                className="mb-3.5 text-[19px] font-bold tracking-tight text-[#000000]"
              >
                Your library
              </h2>

              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-5">
                {books.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    onSelect={handleBookClick}
                  />
                ))}
              </div>
            </section>
          </main>
        </>
      ) : (
        <>
          <header className="absolute top-0 left-0 pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-5 pl-[calc(env(safe-area-inset-left,0px)+1.5rem)]">
            <img
              src={booklyLogo}
              alt="Bookly"
              draggable={false}
              className="h-9 w-9 object-contain select-none"
            />
          </header>

          <main className="flex flex-1 flex-col items-center justify-center px-6 pt-[calc(env(safe-area-inset-top,0px)+3.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] text-center">
            {!isLoading && (
              <>
                <FolderOpen
                  className="h-14 w-14 text-[#000000]"
                  strokeWidth={2}
                  aria-hidden="true"
                />

                <h1 className="mt-5 text-[24px] font-bold tracking-tight text-[#000000]">
                  Your bookshelf is giving... empty 📚
                </h1>

                <p className="mt-2 text-[14px] font-normal text-[#000000]/65">
                  Drop some books in and let the reading era begin.
                </p>

                <ImportButton
                  className="mt-8"
                  isImporting={isImporting}
                  onImportFile={importFiles}
                  onImportFolder={importFolder}
                  onPasteUrl={() => setIsUrlModalOpen(true)}
                />

                <button
                  type="button"
                  className="group mt-3.5 cursor-pointer text-xs font-normal text-[#000000]/55 transition-colors duration-150 hover:text-[#f56565] active:opacity-75 focus:outline-none"
                >
                  Already got a stash?{" "}
                  <span className="font-medium text-[#000000]/80 underline decoration-[#000000]/30 underline-offset-4 transition-colors duration-150 group-hover:text-[#f56565] group-hover:decoration-[#f56565]">
                    Log in to sync up
                  </span>
                </button>
              </>
            )}
          </main>
        </>
      )}

      <PasteUrlModal
        isOpen={isUrlModalOpen}
        isSubmitting={isImporting}
        onClose={() => setIsUrlModalOpen(false)}
        onSubmitUrl={importFromUrl}
      />

      {errorMessage && !isUrlModalOpen && (
        <div
          role="alert"
          className="animate-fade-in fixed bottom-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] left-1/2 z-30 inline-flex max-w-[90vw] -translate-x-1/2 items-center rounded-[10px] bg-[#ffffff] px-4 py-2.5 text-xs font-medium text-[#f56565]"
        >
          <span className="truncate">{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
