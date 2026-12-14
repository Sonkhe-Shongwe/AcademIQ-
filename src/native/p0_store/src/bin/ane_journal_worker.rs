//! Explicit synthetic worker candidate; not an installed application command.
#[cfg(windows)]
fn main(){
    let a:Vec<_>=std::env::args_os().collect();
    if a.len()!=5{std::process::exit(2);}
    let (Some(w),Some(n),Some(mode))=(a[2].to_str(),a[3].to_str(),a[4].to_str())else{std::process::exit(2);};
    let create=match mode{"create"=>true,"open"=>false,_=>std::process::exit(2)};
    if academiq_p0_store::await_worker_admission(n).is_err(){std::process::exit(2);}
    if academiq_p0_store::serve_ane_journal_worker(std::path::Path::new(&a[1]),w,n,create).is_err(){std::process::exit(2);}
}
#[cfg(not(windows))]
fn main(){std::process::exit(2);}
