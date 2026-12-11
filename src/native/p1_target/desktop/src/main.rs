#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use academiq_p0_store::{StoreError,private_path::private_store::academic_private::{Action,DesktopView,desktop_status,desktop_action},private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::restore_activation::desktop_elevated};
use std::{path::PathBuf,sync::{Arc,atomic::{AtomicBool,Ordering}},time::Instant};
use tauri::{Manager,State,WebviewUrl,WebviewWindowBuilder};
struct Fixture{path:PathBuf,busy:Arc<AtomicBool>}
struct Busy(Arc<AtomicBool>);
impl Drop for Busy{fn drop(&mut self){self.0.store(false,Ordering::Release);}}
fn safe(e:StoreError)->String{match e{StoreError::Guard(c)=>c.to_owned(),StoreError::Sql(_)=>"SYNTHETIC_DATABASE_CHECK_FAILED".into()}}
fn observation(tag:&str,v:DesktopView)->Result<String,String>{
    let x=v.view;
    if x.module_id!="M1"||x.review_digest.len()!=129||!x.review_digest.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)||b==b':'){
        return Err("DESKTOP_VIEW_INVALID".into());
    }
    println!("FX06_OBS {tag} epoch={} module=M1 archived={} history={} active={} pending={} generation={}",v.epoch,u8::from(x.archived),x.completed_history,x.active_work,x.pending_reminders,x.reminder_generation);
    Ok(format!(r#"{{"epoch":{},"module":"M1","archived":{},"history":{},"active":{},"pending":{},"generation":{},"review":"{}"}}"#,v.epoch,x.archived,x.completed_history,x.active_work,x.pending_reminders,x.reminder_generation,x.review_digest))
}
async fn run(state:State<'_,Fixture>,request:Option<(u32,Action,String,bool)>,tag:&'static str)->Result<String,String>{
    if state.busy.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){return Err("DESKTOP_BUSY".into());}
    let busy=Busy(state.busy.clone());let path=state.path.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let _busy=busy;
        let result=match request{None=>desktop_status(&path,false),Some((epoch,action,review,confirmed))=>desktop_action(&path,epoch,action,&review,confirmed)};
        match result{Ok(v)=>observation(tag,v),Err(e)=>{let code=safe(e);println!("FX06_FAILED {tag} {code}");Err(code)}}
    }).await.map_err(|_|"DESKTOP_TASK_FAILED".to_owned())?
}
#[tauri::command] async fn academic_status(state:State<'_,Fixture>)->Result<String,String>{run(state,None,"STATUS").await}
#[tauri::command] async fn academic_archive(state:State<'_,Fixture>,epoch:u32,review:String,confirmed:bool)->Result<String,String>{run(state,Some((epoch,Action::Archive,review,confirmed)),"ARCHIVE").await}
#[tauri::command] async fn academic_restore(state:State<'_,Fixture>,epoch:u32,review:String,confirmed:bool)->Result<String,String>{run(state,Some((epoch,Action::Restore,review,confirmed)),"RESTORE").await}
#[tauri::command] async fn academic_review_reminder(state:State<'_,Fixture>,epoch:u32,review:String,confirmed:bool)->Result<String,String>{run(state,Some((epoch,Action::ReviewReminder,review,confirmed)),"REVIEW").await}
#[tauri::command] fn academic_denied()->&'static str{println!("FX06_DENIED_SENTINEL_EXECUTED");"UNEXPECTED_ACCESS"}
fn main(){
    let started=Instant::now();
    let app=tauri::Builder::default().invoke_handler(tauri::generate_handler![academic_status,academic_archive,academic_restore,academic_review_reminder,academic_denied])
    .setup(|app|{
        let root=std::env::current_dir()?;let fixtures=root.join("fixtures");
        let fixture=PathBuf::from(std::env::var_os("ACADEMIQ_P1_FIXTURE").ok_or_else(||std::io::Error::other("fixture required"))?);
        let profile=fixture.join("profile");
        let id=fixture.file_name().and_then(|v|v.to_str()).unwrap_or("");
        if !id.strip_prefix("fx06-").is_some_and(|n|n.len()==3&&n.bytes().all(|b|b.is_ascii_digit()))||
            fixture.parent()!=Some(fixtures.as_path())||
            fixtures.canonicalize()?.parent()!=Some(root.canonicalize()?.as_path())||
            fixture.canonicalize()?.parent()!=Some(fixtures.canonicalize()?.as_path())||
            profile.canonicalize()?.parent()!=Some(fixture.canonicalize()?.as_path()){
            return Err(std::io::Error::other("isolated P1 fixture required").into());
        }
        println!("FX06_ELEVATED={}",u8::from(desktop_elevated().map_err(|e|std::io::Error::other(safe(e)))?));
        let v=desktop_status(&fixture,true).map_err(|e|std::io::Error::other(safe(e)))?;
        observation("START",v).map_err(std::io::Error::other)?;
        app.manage(Fixture{path:fixture,busy:Arc::new(AtomicBool::new(false))});
        WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into())).title("AcademIQ | Academic workspace").inner_size(850.0,700.0).min_inner_size(640.0,560.0).data_directory(profile).devtools(false).build()?;
        Ok(())
    })
    .on_window_event(|w,event|{if let tauri::WindowEvent::CloseRequested{api,..}=event{
        if w.state::<Fixture>().busy.load(Ordering::Acquire){api.prevent_close();println!("FX06_CLOSE_DEFERRED");}
        else{println!("FX06_CLOSE_REQUESTED");}
    }})
    .build(tauri::generate_context!()).expect("P1 synthetic startup failed");
    app.run(move|_,event|{if matches!(event,tauri::RunEvent::Exit){println!("FX06_EXIT_MS={}",started.elapsed().as_millis());}});
}
