//! Explicit synthetic worker; no deployment/target authority.
#[cfg(windows)]
fn main(){
    let a:Vec<_>=std::env::args_os().collect();
    if a.len()==4&&a[1].to_str()==Some("--prepare-fixture"){
        let Some(n)=a[3].to_str()else{std::process::exit(2)};
        if academiq_p0_store::await_worker_admission(n).is_err(){std::process::exit(2);}
        if academiq_p0_store::prepare_v16_fixture(std::path::Path::new(&a[2])).is_err(){std::process::exit(2);}
        return;
    }
    if a.len()!=4{std::process::exit(2);}
    let Some(n)=a[3].to_str()else{std::process::exit(2)};
    if academiq_p0_store::await_worker_admission(n).is_err(){std::process::exit(2);}
    if academiq_p0_store::serve_v16_custody_worker(std::path::Path::new(&a[1]),std::path::Path::new(&a[2]),n).is_err(){std::process::exit(2);}
}
#[cfg(not(windows))]
fn main(){std::process::exit(2);}
