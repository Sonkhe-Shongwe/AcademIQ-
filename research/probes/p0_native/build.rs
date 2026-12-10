fn main() {
    let attrs = tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(&["probe_status", "probe_denied"]));
    tauri_build::try_build(attrs).expect("native probe build configuration failed");
}
