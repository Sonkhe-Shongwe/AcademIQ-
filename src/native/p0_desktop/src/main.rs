#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use academiq_p0_store::{StoreError,private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::restore_activation::{desktop_worker_entry,desktop_elevated,desktop_fixture_status,desktop_fixture_run}};
use std::{path::PathBuf,sync::{Arc,atomic::{AtomicBool,Ordering}},time::Instant};
use tauri::{Manager,State,WebviewUrl,WebviewWindowBuilder};

struct Fixture {path:PathBuf,busy:Arc<AtomicBool>}
struct Busy(Arc<AtomicBool>);
impl Drop for Busy{fn drop(&mut self){self.0.store(false,Ordering::Release);}}
fn safe_error(e:StoreError)->String {
    match e {StoreError::Guard(code)=>code.to_owned(),StoreError::Sql(_)=>"SYNTHETIC_DATABASE_CHECK_FAILED".into()}
}
#[tauri::command]
fn probe_status()->&'static str{println!("DESKTOP_BRIDGE_READY");"READY_SYNTHETIC"}
#[tauri::command]
fn probe_denied()->&'static str{println!("DESKTOP_DENIED_SENTINEL_EXECUTED");"UNEXPECTED_ACCESS"}
#[tauri::command]
async fn probe_database(state:State<'_,Fixture>)->Result<String,String>{
    if state.busy.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){
        return Err("DESKTOP_BUSY".into());
    }
    let busy=Busy(state.busy.clone());
    let path=state.path.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let _busy=busy;
        println!("DESKTOP_JOURNEY_BEGIN");
        match desktop_fixture_run(&path){
            Ok(epoch)=>Ok(format!("PASS: private SQLite, replay, worker tree cancellation, restore and reopen; start epoch {epoch}, end epoch 2")),
            Err(e)=>{let code=safe_error(e);println!("DESKTOP_JOURNEY_FAILED {code}");Err(code)}
        }
    }).await.map_err(|_|"DESKTOP_TASK_FAILED".to_owned())?
}
fn main(){
    if let Some(code)=desktop_worker_entry(){std::process::exit(code);}
    let started=Instant::now();
    let app=tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![probe_status,probe_database,probe_denied])
        .setup(|app|{
            let root=std::env::current_dir()?;
            let fixtures=root.join("fixtures");
            let fixture=PathBuf::from(std::env::var_os("ACADEMIQ_INTEGRATED_FIXTURE").ok_or_else(||std::io::Error::other("fixture required"))?);
            let profile=fixture.join("profile");
            if fixture.parent()!=Some(fixtures.as_path())||
                fixtures.canonicalize()?.parent()!=Some(root.canonicalize()?.as_path())||
                fixture.canonicalize()?.parent()!=Some(fixtures.canonicalize()?.as_path())||
                profile.canonicalize()?.parent()!=Some(fixture.canonicalize()?.as_path()){
                return Err(std::io::Error::other("isolated fixture required").into());
            }
            println!("DESKTOP_ELEVATED={}",u8::from(desktop_elevated().map_err(|e|std::io::Error::other(safe_error(e)))?));
            let epoch=desktop_fixture_status(&fixture).map_err(|e|std::io::Error::other(safe_error(e)))?;
            println!("DESKTOP_START_EPOCH={epoch}");
            app.manage(Fixture{path:fixture,busy:Arc::new(AtomicBool::new(false))});
            WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into()))
                .title("AcademIQ P0 private integration")
                .inner_size(760.0,520.0).data_directory(profile).devtools(false).build()?;
            Ok(())
        })
        .on_window_event(|window,event|{
            if let tauri::WindowEvent::CloseRequested{api,..}=event{
                if window.state::<Fixture>().busy.load(Ordering::Acquire){
                    api.prevent_close();println!("DESKTOP_CLOSE_DEFERRED");
                }else{println!("WINDOW_CLOSE_REQUESTED");}
            }
        })
        .build(tauri::generate_context!()).expect("integrated probe startup failed");
    app.run(move |_,event|match event{
        tauri::RunEvent::ExitRequested{..}=>println!("EXIT_REQUESTED_MS={}",started.elapsed().as_millis()),
        tauri::RunEvent::Exit=>println!("EXIT_MS={}",started.elapsed().as_millis()),
        _=>(),
    });
}
