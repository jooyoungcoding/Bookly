use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};

use serde::Serialize;
use sha2::{Digest, Sha256};
use uuid::Uuid;
use walkdir::{DirEntry, WalkDir};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreparedBookFile {
    pub id: String,
    pub title: String,
    pub format: String,
    pub file_hash: String,
    pub stored_path: String,
    pub source_path: String,
    pub file_size: u64,
}

pub fn detect_book_format(path: &Path) -> Option<&'static str> {
    let ext = path.extension()?.to_str()?.to_ascii_lowercase();
    match ext.as_str() {
        "pdf" => Some("pdf"),
        "epub" => Some("epub"),
        _ => None,
    }
}

pub(crate) fn clean_title_from_raw_name(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return "Untitled Book".to_string();
    }

    let normalized = if !trimmed.contains(' ') && (trimmed.contains('_') || trimmed.contains('-')) {
        trimmed.replace(['_', '-'], " ")
    } else {
        trimmed.replace('_', " ")
    };

    let collapsed = normalized
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");

    if collapsed.is_empty() {
        "Untitled Book".to_string()
    } else {
        collapsed
    }
}

fn clean_title_from_path(path: &Path) -> String {
    let raw = path
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("Untitled Book");
    clean_title_from_raw_name(raw)
}

fn hash_file_sha256(path: &Path) -> Result<(String, u64), String> {
    let mut file =
        File::open(path).map_err(|err| format!("Failed to open {}: {}", path.display(), err))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    let mut total_bytes: u64 = 0;

    loop {
        let read_count = file
            .read(&mut buffer)
            .map_err(|err| format!("Failed to read {}: {}", path.display(), err))?;
        if read_count == 0 {
            break;
        }
        hasher.update(&buffer[..read_count]);
        total_bytes += read_count as u64;
    }

    let digest = hasher.finalize();
    let bytes: &[u8] = digest.as_ref();
    let mut hex = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        use std::fmt::Write;
        let _ = write!(&mut hex, "{:02x}", byte);
    }

    Ok((hex, total_bytes))
}

pub(crate) fn ensure_books_dir(app_data_dir: &Path) -> Result<PathBuf, String> {
    let books_dir = app_data_dir.join("books");
    fs::create_dir_all(&books_dir)
        .map_err(|err| format!("Failed to create offline books directory: {}", err))?;
    Ok(books_dir)
}

pub fn stage_files(
    app_data_dir: &Path,
    paths: &[PathBuf],
) -> Result<Vec<PreparedBookFile>, String> {
    let books_dir = ensure_books_dir(app_data_dir)?;
    let mut seen_hashes = HashSet::new();
    let mut prepared = Vec::new();

    for path in paths {
        if !path.is_file() {
            continue;
        }

        let Some(format) = detect_book_format(path) else {
            continue;
        };

        let (file_hash, file_size) = hash_file_sha256(path)?;
        if file_size == 0 || !seen_hashes.insert(file_hash.clone()) {
            continue;
        }

        let dest_path = books_dir.join(format!("{}.{}", file_hash, format));
        if !dest_path.exists() {
            fs::copy(path, &dest_path).map_err(|err| {
                format!(
                    "Failed to copy {} to offline library: {}",
                    path.display(),
                    err
                )
            })?;
        }

        prepared.push(PreparedBookFile {
            id: Uuid::new_v4().to_string(),
            title: clean_title_from_path(path),
            format: format.to_string(),
            file_hash,
            stored_path: dest_path.to_string_lossy().into_owned(),
            source_path: path.to_string_lossy().into_owned(),
            file_size,
        });
    }

    Ok(prepared)
}

fn is_ignored_dir(entry: &DirEntry, root: &Path) -> bool {
    if entry.path() == root {
        return false;
    }
    if !entry.file_type().is_dir() {
        return false;
    }
    let Some(name) = entry.file_name().to_str() else {
        return false;
    };
    name.starts_with('.') || name == "node_modules" || name == "target"
}

pub fn collect_books_in_folder(folder: &Path) -> Vec<PathBuf> {
    let mut files: Vec<PathBuf> = WalkDir::new(folder)
        .follow_links(false)
        .into_iter()
        .filter_entry(|entry| !is_ignored_dir(entry, folder))
        .filter_map(|entry| entry.ok())
        .filter(|entry| entry.file_type().is_file())
        .map(|entry| entry.into_path())
        .filter(|path| detect_book_format(path).is_some())
        .collect();

    files.sort();
    files
}

pub fn read_stored_book_bytes(app_data_dir: &Path, stored_path: &str) -> Result<Vec<u8>, String> {
    let books_dir = ensure_books_dir(app_data_dir)?;
    let canonical_books_dir = books_dir
        .canonicalize()
        .map_err(|err| format!("Failed to resolve books directory: {}", err))?;
    let canonical_target = Path::new(stored_path)
        .canonicalize()
        .map_err(|err| format!("Book file not found at {}: {}", stored_path, err))?;

    if !canonical_target.starts_with(&canonical_books_dir) {
        return Err("Access denied: path is outside offline books directory".to_string());
    }

    fs::read(&canonical_target)
        .map_err(|err| format!("Failed to read book bytes: {}", err))
}

pub fn delete_stored_book_file(app_data_dir: &Path, stored_path: &str) -> Result<(), String> {
    let books_dir = ensure_books_dir(app_data_dir)?;
    let Ok(canonical_books_dir) = books_dir.canonicalize() else {
        return Ok(());
    };
    let Ok(canonical_target) = Path::new(stored_path).canonicalize() else {
        return Ok(());
    };

    if !canonical_target.starts_with(&canonical_books_dir) {
        return Err("Access denied: path is outside offline books directory".to_string());
    }

    if canonical_target.exists() {
        let _ = fs::remove_file(&canonical_target);
    }
    Ok(())
}
