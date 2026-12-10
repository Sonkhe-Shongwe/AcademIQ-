#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use tauri::{WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
fn probe_status() -> &'static str {
    "READY_SYNTHETIC"
}

// Test-only inert sentinel. Its execution would prove ACL enforcement failed.
#[tauri::command]
fn probe_denied() -> &'static str {
    "UNEXPECTED_ACCESS"
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![probe_status, probe_denied])
        .setup(|app| {
            let root = std::env::current_dir()?.canonicalize()?;
            let profile = root.join("profile");
            if !profile.is_dir() || profile.canonicalize()?.parent() != Some(root.as_path()) {
                return Err(std::io::Error::other("isolated probe profile required").into());
            }
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("AcademIQ P0 synthetic native probe")
                .inner_size(760.0, 520.0)
                .data_directory(profile)
                .devtools(false)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("native probe startup failed");
}
