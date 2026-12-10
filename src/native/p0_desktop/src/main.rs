#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use academiq_p0_store::{prepare_schema, StoreError, transaction::{initialize_fixture, rename_fixture}};
use rusqlite::{Connection, OpenFlags};
use std::{path::{Path, PathBuf}, sync::Mutex, time::Instant};
use tauri::{Manager, State, WebviewUrl, WebviewWindowBuilder};

struct Fixture(Mutex<PathBuf>);
fn failure() -> String { "SYNTHETIC_DATABASE_CHECK_FAILED".into() }
fn open(path: &Path) -> Result<Connection,String> {
    let m = std::fs::symlink_metadata(path).map_err(|_|failure())?;
    if !m.is_file() || m.file_type().is_symlink() { return Err(failure()); }
    let mut db = Connection::open_with_flags(path,OpenFlags::SQLITE_OPEN_READ_WRITE).map_err(|_|failure())?;
    prepare_schema(&mut db,0).map_err(|_|failure())?;
    let mode: String = db.query_row("PRAGMA journal_mode=WAL",[],|r|r.get(0)).map_err(|_|failure())?;
    db.pragma_update(None,"synchronous","FULL").map_err(|_|failure())?;
    let sync: i64 = db.query_row("PRAGMA synchronous",[],|r|r.get(0)).map_err(|_|failure())?;
    if mode != "wal" || sync != 2 { return Err(failure()); }
    Ok(db)
}
fn counts(db:&Connection)->Result<(i64,i64,i64),String> {
    db.query_row("SELECT version,(SELECT count(*) FROM operation_receipt),(SELECT count(*) FROM domain_event) FROM workspace WHERE id='p0-fixture'",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).map_err(|_|failure())
}
#[tauri::command]
fn probe_status() -> &'static str { "READY_SYNTHETIC" }
#[tauri::command]
fn probe_denied() -> &'static str { "UNEXPECTED_ACCESS" }
#[tauri::command]
fn probe_database(state: State<'_,Fixture>) -> Result<String,String> {
    let path=state.0.lock().map_err(|_|failure())?;
    let mut db=open(&path)?;
    let before=counts(&db)?;
    if before!=(1,0,0) && before!=(2,1,1) { return Err(failure()); }
    let a=rename_fixture(&mut db,"desktop-one",1,"Desktop verified",1).map_err(|_|failure())?;
    let b=rename_fixture(&mut db,"desktop-one",1,"Desktop verified",2).map_err(|_|failure())?;
    if a!=b || a.version!=2 { return Err(failure()); }
    if !matches!(rename_fixture(&mut db,"desktop-one",1,"Changed",3),Err(StoreError::Guard("IDEMPOTENCY_MISMATCH"))) ||
       !matches!(rename_fixture(&mut db,"desktop-stale",1,"Stale",3),Err(StoreError::Guard("STALE_VERSION"))) { return Err(failure()); }
    drop(db);
    let db=open(&path)?;
    if counts(&db)?!=(2,1,1) { return Err(failure()); }
    let name:String=db.query_row("SELECT name FROM workspace WHERE id='p0-fixture'",[],|r|r.get(0)).map_err(|_|failure())?;
    if name!="Desktop verified" { return Err(failure()); }
    let msg=format!("PASS: SQLite transaction, replay, conflicts and reopen; before={} after=2 receipts=1 events=1",before.0);
    println!("{msg}");
    Ok(msg)
}
fn main() {
    let started=Instant::now();
    let app=tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![probe_status,probe_database,probe_denied])
        .setup(|app| {
            let root=std::env::current_dir()?.canonicalize()?;
            let fixtures=root.join("fixtures").canonicalize()?;
            let fixture=PathBuf::from(std::env::var_os("ACADEMIQ_INTEGRATED_FIXTURE").ok_or_else(||std::io::Error::other("fixture required"))?).canonicalize()?;
            let profile=fixture.join("profile");
            if fixture.parent()!=Some(fixtures.as_path()) || fixtures.parent()!=Some(root.as_path()) || !profile.is_dir() || profile.canonicalize()?.parent()!=Some(fixture.as_path()) {
                return Err(std::io::Error::other("isolated fixture required").into());
            }
            let path=fixture.join("desktop.sqlite");
            let mut created=false;
            match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
                Ok(_) => created=true,
                Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>(),
                Err(e)=>return Err(e.into()),
            }
            let mut db=open(&path).map_err(std::io::Error::other)?;
            if created { initialize_fixture(&mut db).map_err(|_|std::io::Error::other("fixture initialization failed"))?; }
            let c=counts(&db).map_err(std::io::Error::other)?;
            if c!=(1,0,0) && c!=(2,1,1) { return Err(std::io::Error::other("unexpected fixture state").into()); }
            println!("START_VERSION={}",c.0);
            drop(db);
            app.manage(Fixture(Mutex::new(path)));
            WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into()))
                .title("AcademIQ P0 integrated SQLite probe")
                .inner_size(760.0,520.0)
                .data_directory(profile)
                .devtools(false)
                .build()?;
            Ok(())
        })
        .on_window_event(|_,event| {
            if matches!(event,tauri::WindowEvent::CloseRequested{..}) { println!("WINDOW_CLOSE_REQUESTED"); }
        })
        .build(tauri::generate_context!()).expect("integrated probe startup failed");
    app.run(move |_,event| match event {
        tauri::RunEvent::ExitRequested{..}=>println!("EXIT_REQUESTED_MS={}",started.elapsed().as_millis()),
        tauri::RunEvent::Exit=>println!("EXIT_MS={}",started.elapsed().as_millis()),
        _=>(),
    });
}
