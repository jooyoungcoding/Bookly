mod commands;
mod db;
mod filesystem;
mod services;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:bookly.db", db::migrations())
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::prepare_import_files,
            commands::prepare_import_folder,
            commands::prepare_import_url,
            commands::read_book_bytes,
            commands::remove_stored_book,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
