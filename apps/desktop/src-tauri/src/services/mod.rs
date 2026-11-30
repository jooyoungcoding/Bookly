use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use std::time::Duration;

use reqwest::header::{CONTENT_DISPOSITION, CONTENT_TYPE};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::filesystem::{PreparedBookFile, clean_title_from_raw_name, ensure_books_dir};

const MAX_BOOK_DOWNLOAD_BYTES: u64 = 500 * 1024 * 1024; // 500 MB

fn decode_percent(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;

    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hi = (bytes[i + 1] as char).to_digit(16);
            let lo = (bytes[i + 2] as char).to_digit(16);
            if let (Some(h), Some(l)) = (hi, lo) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }

    String::from_utf8_lossy(&out).into_owned()
}

fn extract_filename_from_content_disposition(header_val: &str) -> Option<String> {
    for part in header_val.split(';').map(str::trim) {
        let lower = part.to_ascii_lowercase();
        if lower.starts_with("filename*=") {
            let raw = &part["filename*=".len()..].trim_matches('"');
            let encoded = raw
                .split_once("''")
                .map(|(_, rest)| rest)
                .unwrap_or(raw);
            let decoded = decode_percent(encoded).trim().to_string();
            if !decoded.is_empty() {
                return Some(decoded);
            }
        } else if lower.starts_with("filename=") {
            let raw = part["filename=".len()..].trim_matches('"').trim();
            let decoded = decode_percent(raw);
            if !decoded.is_empty() {
                return Some(decoded);
            }
        }
    }
    None
}

fn detect_format_from_name_or_mime(
    filename: Option<&str>,
    content_type: Option<&str>,
    url_path: &str,
) -> Option<&'static str> {
    if let Some(ct) = content_type {
        let lower = ct.to_ascii_lowercase();
        if lower.contains("application/pdf") {
            return Some("pdf");
        }
        if lower.contains("application/epub") {
            return Some("epub");
        }
    }

    for candidate in [filename, Some(url_path)].into_iter().flatten() {
        let lower = candidate.to_ascii_lowercase();
        if lower.ends_with(".pdf") || lower.contains(".pdf") {
            return Some("pdf");
        }
        if lower.ends_with(".epub") || lower.contains(".epub") {
            return Some("epub");
        }
    }

    None
}

fn verify_format_by_magic_bytes(
    header_bytes: &[u8],
    hint: Option<&'static str>,
) -> Result<&'static str, String> {
    if header_bytes.len() < 4 {
        return Err("Downloaded file is empty or corrupted.".to_string());
    }

    // Check PDF magic header (%PDF- anywhere within first 1024 bytes per PDF spec)
    let search_window = &header_bytes[..header_bytes.len().min(1024)];
    if search_window.windows(5).any(|w| w == b"%PDF-") {
        return Ok("pdf");
    }

    // Check ZIP magic header used by EPUB (PK\x03\x04)
    if header_bytes.starts_with(b"PK\x03\x04") {
        let epub_sig_window = &header_bytes[..header_bytes.len().min(256)];
        let has_epub_mime = epub_sig_window
            .windows(b"application/epub+zip".len())
            .any(|w| w == b"application/epub+zip");
        if has_epub_mime || hint == Some("epub") {
            return Ok("epub");
        }
        return Err(
            "This link points to a ZIP archive rather than an EPUB or PDF book.".to_string(),
        );
    }

    let trimmed_ascii = String::from_utf8_lossy(&header_bytes[..header_bytes.len().min(256)])
        .trim_start()
        .to_ascii_lowercase();
    if trimmed_ascii.starts_with("<!doctype html") || trimmed_ascii.starts_with("<html") {
        return Err(
            "This URL returned a web page instead of a direct PDF or EPUB file.".to_string(),
        );
    }

    Err("URL does not point to a valid PDF or EPUB file.".to_string())
}

fn strip_book_extension(name: &str) -> &str {
    let trimmed = name.trim();
    let lower = trimmed.to_ascii_lowercase();
    for suffix in [".pdf", ".epub"] {
        if lower.ends_with(suffix) && trimmed.len() > suffix.len() {
            return &trimmed[..trimmed.len() - suffix.len()];
        }
    }
    trimmed
}

pub async fn download_book_from_url(
    app_data_dir: &Path,
    raw_url: &str,
) -> Result<PreparedBookFile, String> {
    let trimmed_url = raw_url.trim();
    if trimmed_url.is_empty() {
        return Err("Please paste a book URL.".to_string());
    }

    let parsed_url = reqwest::Url::parse(trimmed_url)
        .map_err(|_| "Invalid URL format. Please enter a full http:// or https:// link.".to_string())?;

    match parsed_url.scheme() {
        "http" | "https" => {}
        _ => {
            return Err("Only http:// and https:// URLs are supported.".to_string());
        }
    }

    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (compatible; BooklyDesktop/0.1)")
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(180))
        .build()
        .map_err(|err| format!("Failed to initialize HTTP client: {}", err))?;

    let mut response = client
        .get(parsed_url.clone())
        .send()
        .await
        .map_err(|err| {
            if err.is_timeout() {
                "Connection timed out while downloading the book.".to_string()
            } else {
                format!("Could not reach URL: {}", err)
            }
        })?;

    if !response.status().is_success() {
        return Err(format!(
            "Failed to download file (HTTP {}).",
            response.status().as_u16()
        ));
    }

    if let Some(len) = response.content_length()
        && len > MAX_BOOK_DOWNLOAD_BYTES
    {
        return Err("File is too large (maximum supported size is 500 MB).".to_string());
    }

    let final_url = response.url().clone();
    let disposition_filename = response
        .headers()
        .get(CONTENT_DISPOSITION)
        .and_then(|v| v.to_str().ok())
        .and_then(extract_filename_from_content_disposition);
    let content_type = response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);

    let format_hint = detect_format_from_name_or_mime(
        disposition_filename.as_deref(),
        content_type.as_deref(),
        final_url.path(),
    );

    let books_dir = ensure_books_dir(app_data_dir)?;
    let temp_path = books_dir.join(format!(".download_{}.part", Uuid::new_v4()));

    let download_result: Result<(String, u64, &'static str), String> = async {
        let mut temp_file = File::create(&temp_path)
            .map_err(|err| format!("Failed to create temporary download file: {}", err))?;
        let mut hasher = Sha256::new();
        let mut total_bytes: u64 = 0;
        let mut header_probe: Vec<u8> = Vec::with_capacity(1024);

        while let Some(chunk) = response
            .chunk()
            .await
            .map_err(|err| format!("Network interrupted during download: {}", err))?
        {
            total_bytes += chunk.len() as u64;
            if total_bytes > MAX_BOOK_DOWNLOAD_BYTES {
                return Err("File exceeds maximum supported size (500 MB).".to_string());
            }

            if header_probe.len() < 1024 {
                let needed = 1024 - header_probe.len();
                let take = needed.min(chunk.len());
                header_probe.extend_from_slice(&chunk[..take]);
            }

            hasher.update(&chunk);
            temp_file
                .write_all(&chunk)
                .map_err(|err| format!("Failed to write downloaded data: {}", err))?;
        }

        temp_file
            .flush()
            .map_err(|err| format!("Failed to flush downloaded file: {}", err))?;

        let verified_format = verify_format_by_magic_bytes(&header_probe, format_hint)?;

        let digest = hasher.finalize();
        let bytes: &[u8] = digest.as_ref();
        let mut hex = String::with_capacity(bytes.len() * 2);
        for byte in bytes {
            use std::fmt::Write;
            let _ = write!(&mut hex, "{:02x}", byte);
        }

        Ok((hex, total_bytes, verified_format))
    }
    .await;

    let (file_hash, file_size, format) = match download_result {
        Ok(ok) => ok,
        Err(err) => {
            let _ = fs::remove_file(&temp_path);
            return Err(err);
        }
    };

    let dest_path = books_dir.join(format!("{}.{}", file_hash, format));
    if dest_path.exists() {
        let _ = fs::remove_file(&temp_path);
    } else if let Err(rename_err) = fs::rename(&temp_path, &dest_path) {
        if let Err(copy_err) = fs::copy(&temp_path, &dest_path) {
            let _ = fs::remove_file(&temp_path);
            return Err(format!(
                "Failed to finalize downloaded book ({}): {}",
                rename_err, copy_err
            ));
        }
        let _ = fs::remove_file(&temp_path);
    }

    let url_segment = final_url
        .path_segments()
        .and_then(|mut segments| segments.rfind(|seg| !seg.is_empty()))
        .map(decode_percent);

    let raw_name = disposition_filename
        .as_deref()
        .or(url_segment.as_deref())
        .map(strip_book_extension)
        .unwrap_or("Downloaded Book");

    let title = clean_title_from_raw_name(raw_name);

    Ok(PreparedBookFile {
        id: Uuid::new_v4().to_string(),
        title,
        format: format.to_string(),
        file_hash,
        stored_path: dest_path.to_string_lossy().into_owned(),
        source_path: trimmed_url.to_string(),
        file_size,
    })
}
