use std::path::PathBuf;

use tauri::ipc::Response;
use tauri::{AppHandle, Manager};

use crate::filesystem::{
    self, PreparedBookFile, collect_books_in_folder, delete_stored_book_file,
    read_stored_book_bytes, stage_files,
};
use crate::services::download_book_from_url;

#[tauri::command]
pub async fn prepare_import_files(
    app: AppHandle,
    paths: Vec<String>,
) -> Result<Vec<PreparedBookFile>, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app data directory: {}", err))?;

    tauri::async_runtime::spawn_blocking(move || {
        let path_bufs: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
        stage_files(&app_data_dir, &path_bufs)
    })
    .await
    .map_err(|err| format!("Import worker failed: {}", err))?
}

#[tauri::command]
pub async fn prepare_import_folder(
    app: AppHandle,
    folder_path: String,
) -> Result<Vec<PreparedBookFile>, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app data directory: {}", err))?;

    tauri::async_runtime::spawn_blocking(move || {
        let root = PathBuf::from(&folder_path);
        if !root.is_dir() {
            return Err(format!("Selected folder does not exist: {}", folder_path));
        }
        let discovered = collect_books_in_folder(&root);
        stage_files(&app_data_dir, &discovered)
    })
    .await
    .map_err(|err| format!("Folder import worker failed: {}", err))?
}

#[tauri::command]
pub async fn prepare_import_url(
    app: AppHandle,
    url: String,
) -> Result<PreparedBookFile, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app data directory: {}", err))?;

    download_book_from_url(&app_data_dir, &url).await
}

#[tauri::command]
pub async fn read_book_bytes(app: AppHandle, stored_path: String) -> Result<Response, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app data directory: {}", err))?;

    let bytes = tauri::async_runtime::spawn_blocking(move || {
        let _ = &filesystem::detect_book_format;
        read_stored_book_bytes(&app_data_dir, &stored_path)
    })
    .await
    .map_err(|err| format!("Read book worker failed: {}", err))??;

    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn remove_stored_book(app: AppHandle, stored_path: String) -> Result<(), String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Failed to resolve app data directory: {}", err))?;

    tauri::async_runtime::spawn_blocking(move || {
        delete_stored_book_file(&app_data_dir, &stored_path)
    })
    .await
    .map_err(|err| format!("Delete book worker failed: {}", err))?
}
