import { useCallback, useEffect, useRef, useState } from "react";
import {
  importBookFromUrl,
  pickAndImportFiles,
  pickAndImportFolder,
  type ImportSummary,
} from "../services/importService";

export interface UseBookImportOptions {
  onImported?: () => Promise<void> | void;
}

function getFailureMessage(
  summary: ImportSummary,
  source: "file" | "folder" | "url"
): string | null {
  if (summary.cancelled || summary.importedCount > 0) {
    return null;
  }

  if (summary.totalFound === 0) {
    return source === "folder"
      ? "No PDF or EPUB files found in that folder."
      : "No supported book files found.";
  }

  if (summary.skippedDuplicateCount > 0) {
    return summary.skippedDuplicateCount === 1
      ? "This book is already in your library."
      : "All selected books are already in your library.";
  }

  return "Failed to import book.";
}

function extractErrorMessage(err: unknown): string {
  if (typeof err === "string" && err.trim().length > 0) {
    return err;
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return "Failed to import book.";
}

export function useBookImport({ onImported }: UseBookImportOptions = {}) {
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const showError = useCallback((message: string | null) => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setErrorMessage(message);
    if (message) {
      errorTimerRef.current = window.setTimeout(() => {
        setErrorMessage(null);
      }, 4000);
    }
  }, []);

  const runImport = useCallback(
    async (source: "file" | "folder") => {
      if (isImporting) return;
      setIsImporting(true);
      showError(null);

      try {
        const action =
          source === "file" ? pickAndImportFiles : pickAndImportFolder;
        const summary = await action();

        if (summary.importedCount > 0) {
          await onImported?.();
          return;
        }

        const failure = getFailureMessage(summary, source);
        if (failure) {
          showError(failure);
        }
      } catch (err) {
        showError(extractErrorMessage(err));
      } finally {
        setIsImporting(false);
      }
    },
    [isImporting, onImported, showError]
  );

  const importFiles = useCallback(() => runImport("file"), [runImport]);
  const importFolder = useCallback(() => runImport("folder"), [runImport]);

  const importFromUrl = useCallback(
    async (
      url: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (isImporting) {
        return { ok: false, error: "Another import is already in progress." };
      }

      const trimmed = url.trim();
      if (!trimmed) {
        return { ok: false, error: "Please paste a PDF or EPUB URL." };
      }

      setIsImporting(true);
      showError(null);

      try {
        const summary = await importBookFromUrl(trimmed);

        if (summary.importedCount > 0) {
          await onImported?.();
          return { ok: true };
        }

        const failure =
          getFailureMessage(summary, "url") ?? "Failed to import book.";
        return { ok: false, error: failure };
      } catch (err) {
        return { ok: false, error: extractErrorMessage(err) };
      } finally {
        setIsImporting(false);
      }
    },
    [isImporting, onImported, showError]
  );

  return {
    isImporting,
    errorMessage,
    importFiles,
    importFolder,
    importFromUrl,
  };
}
