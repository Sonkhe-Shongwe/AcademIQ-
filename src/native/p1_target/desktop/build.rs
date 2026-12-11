fn main() {
    let attrs=tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["academic_status", "academic_archive", "academic_restore", "academic_review_reminder", "academic_denied"]));
    tauri_build::try_build(attrs).expect("P1 synthetic desktop build configuration failed");
}
