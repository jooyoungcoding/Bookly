use tauri_plugin_sql::{Migration, MigrationKind};

pub fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "create_books_table",
        sql: r#"
            CREATE TABLE IF NOT EXISTS books (
                id TEXT PRIMARY KEY NOT NULL,
                title TEXT NOT NULL,
                author TEXT,
                format TEXT NOT NULL CHECK (format IN ('pdf', 'epub')),
                file_hash TEXT NOT NULL UNIQUE,
                stored_path TEXT NOT NULL,
                source_path TEXT,
                file_size INTEGER NOT NULL DEFAULT 0,
                cover_data TEXT,
                total_pages INTEGER,
                progress REAL NOT NULL DEFAULT 0,
                current_page INTEGER NOT NULL DEFAULT 1,
                last_opened_at INTEGER,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_books_created_at ON books(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_books_last_opened_at ON books(last_opened_at DESC);
        "#,
        kind: MigrationKind::Up,
    }]
}
