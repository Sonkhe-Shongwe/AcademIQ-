fn main() {
    let attrs=tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["fx09_status","fx09_denied"]));
    tauri_build::try_build(attrs).expect("FX-09 synthetic desktop build configuration failed");
}
