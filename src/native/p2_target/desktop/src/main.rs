#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use academiq_p0_store::{StoreError,private_path::private_store::fx09_private::{Fx09Store,Overview,FIXTURE_DAY,FIXTURE_ZONE},private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::restore_activation::desktop_elevated};
use std::{path::PathBuf,sync::{Arc,atomic::{AtomicBool,Ordering}},time::Instant};
use tauri::{Manager,State,WebviewUrl,WebviewWindowBuilder};
struct Fixture{path:PathBuf,busy:Arc<AtomicBool>}
struct Busy(Arc<AtomicBool>);
impl Drop for Busy{fn drop(&mut self){self.0.store(false,Ordering::Release);}}
fn safe(e:StoreError)->String{match e{StoreError::Guard(c)=>c.to_owned(),StoreError::Sql(_)=>"SYNTHETIC_DATABASE_CHECK_FAILED".into()}}
// No new serialization dependency; escape every untrusted string, including controls.
fn quoted(s:&str)->String{
    let mut out=String::from("\"");
    for c in s.chars(){match c {
        '"'=>out.push_str("\\\""),'\\'=>out.push_str("\\\\"),
        c if c<'\u{20}'=>out.push_str(&format!("\\u{:04x}",c as u32)),
        _=>out.push(c)
    }}out.push('"');out
}
fn optional(s:Option<&str>)->String{s.map(quoted).unwrap_or_else(||"null".into())}
fn observation(tag:&str,v:Overview)->String{
    let rows=v.rows.iter().map(|r|format!(
        "{{\"kind\":{},\"id\":{},\"title\":{},\"due\":{},\"personal\":{},\"submission\":{},\"priority\":{},\"minutes\":{},\"bucket\":{}}}",
        quoted(&r.kind),quoted(&r.id),quoted(&r.title),quoted(&r.due_label),optional(r.personal_label.as_deref()),optional(r.submission.as_deref()),quoted(&r.priority),r.remaining_minutes.map(|n|n.to_string()).unwrap_or_else(||"null".into()),quoted(&r.bucket)
    )).collect::<Vec<_>>().join(",");
    println!("FX09_OBS {tag} counts={},{},{},{} history={} rows={}",v.counts[0],v.counts[1],v.counts[2],v.counts[3],v.completed_history,v.rows.len());
    format!("{{\"day\":{},\"zone\":{},\"counts\":[{},{},{},{}],\"history\":{},\"rows\":[{}]}}",quoted(FIXTURE_DAY),quoted(FIXTURE_ZONE),v.counts[0],v.counts[1],v.counts[2],v.counts[3],v.completed_history,rows)
}
fn read(path:&std::path::Path,create:bool)->Result<Overview,StoreError>{
    let mut store=if create{Fx09Store::create_new(path)?}else{Fx09Store::open_existing(path)?};
    let view=store.view();
    let closed=store.close();
    closed?;view
}
#[tauri::command]
async fn fx09_status(state:State<'_,Fixture>)->Result<String,String>{
    if state.busy.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){return Err("DESKTOP_BUSY".into());}
    let busy=Busy(state.busy.clone());let path=state.path.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let _busy=busy;
        match read(&path,false){
            Ok(v)=>Ok(observation("STATUS",v)),
            Err(e)=>{let code=safe(e);println!("FX09_FAILED STATUS {code}");Err(code)}
        }
    }).await.map_err(|_|"DESKTOP_TASK_FAILED".to_owned())?
}
#[tauri::command] fn fx09_denied()->&'static str{println!("FX09_DENIED_SENTINEL_EXECUTED");"UNEXPECTED_ACCESS"}
fn main(){
    let started=Instant::now();
    let app=tauri::Builder::default().invoke_handler(tauri::generate_handler![fx09_status,fx09_denied])
    .setup(|app|{
        let root=std::env::current_dir()?;let fixtures=root.join("fixtures");
        let fixture=PathBuf::from(std::env::var_os("ACADEMIQ_P2_FIXTURE").ok_or_else(||std::io::Error::other("fixture required"))?);
        let mode=std::env::var("ACADEMIQ_P2_MODE")?;
        let create=match mode.as_str(){"create"=>true,"open"=>false,_=>return Err(std::io::Error::other("explicit fixture mode required").into())};
        let profile=fixture.join("profile");let store=fixture.join("store");
        let id=fixture.file_name().and_then(|v|v.to_str()).unwrap_or("");
        if !id.strip_prefix("fx09-").is_some_and(|n|n.len()==3&&n.bytes().all(|b|b.is_ascii_digit()))||
            fixture.parent()!=Some(fixtures.as_path())||
            fixtures.canonicalize()?.parent()!=Some(root.canonicalize()?.as_path())||
            fixture.canonicalize()?.parent()!=Some(fixtures.canonicalize()?.as_path())||
            profile.canonicalize()?.parent()!=Some(fixture.canonicalize()?.as_path()){
            return Err(std::io::Error::other("isolated P2 fixture required").into());
        }
        if desktop_elevated().map_err(|e|std::io::Error::other(safe(e)))?!=true{return Err(std::io::Error::other("Administrator target required").into());}
        println!("FX09_ELEVATED=1");
        let v=read(&store,create).map_err(|e|std::io::Error::other(safe(e)))?;
        observation(if create{"CREATE"}else{"OPEN"},v);
        app.manage(Fixture{path:store,busy:Arc::new(AtomicBool::new(false))});
        WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into())).title("AcademIQ | Today & Overview (synthetic)").inner_size(850.0,700.0).min_inner_size(640.0,560.0).data_directory(profile).devtools(false).build()?;
        Ok(())
    })
    .on_window_event(|w,event|{if let tauri::WindowEvent::CloseRequested{api,..}=event{
        if w.state::<Fixture>().busy.load(Ordering::Acquire){api.prevent_close();println!("FX09_CLOSE_DEFERRED");}
        else{println!("FX09_CLOSE_REQUESTED");}
    }})
    .build(tauri::generate_context!()).expect("FX-09 synthetic startup failed");
    app.run(move|_,event|{if matches!(event,tauri::RunEvent::Exit){println!("FX09_EXIT_MS={}",started.elapsed().as_millis());}});
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test] fn fx09_json_escapes_controls_and_quotes(){
        assert_eq!(quoted("a\"\\\n\t\u{1}"),"\"a\\\"\\\\\\u000a\\u0009\\u0001\"");
        assert_eq!(optional(None),"null");
    }
}
