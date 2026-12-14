//! Native directory/file custody primitives for a future trusted v16 host.
//! No schema-v2 substitution, renderer API, arbitrary SQL, or target launch.
//! Same-user hostile concurrency and power-loss guarantees are not claimed.
use super::*;
use std::collections::BTreeSet;
use super::super::ane_private_journal::ordinary_owner;

const MAX_BYTES:usize=32*1024*1024;
const MAX_ENTRIES:usize=3004;

fn leaf(name:&str)->StoreResult<()> {
    if name.is_empty()||name.len()>192||name=="."||name==".."||name.ends_with('.')||
        !name.bytes().all(|c|c.is_ascii_alphanumeric()||matches!(c,b'-'|b'_'|b'.')) {return guard("V16_NAME");}
    let stem=name.split('.').next().unwrap_or("").to_ascii_uppercase();
    if matches!(stem.as_str(),"CON"|"PRN"|"AUX"|"NUL")||
        (stem.len()==4&&(stem.starts_with("COM")||stem.starts_with("LPT"))&&stem.as_bytes()[3].is_ascii_digit()) {
        return guard("V16_NAME");
    }
    Ok(())
}

/// A trusted controller retains this object for as long as it uses a directory.
/// Existing private root ACL and no-delete-sharing directory handles are reused.
pub(crate) struct V16PrivateDirectory { root:PrivateRoot }
impl V16PrivateDirectory {
    pub(crate) fn open(path:&Path)->StoreResult<Self>{
        ordinary_owner()?;
        Ok(Self{root:PrivateRoot::open(path)?})
    }
    pub(crate) fn create(path:&Path)->StoreResult<Self>{
        ordinary_owner()?;
        Ok(Self{root:PrivateRoot::create_new(path)?})
    }
    fn boundary(&self)->StoreResult<()>{
        ordinary_owner()?;
        dir_check(&self.root)
    }
    pub(crate) fn names(&self)->StoreResult<Vec<String>>{
        self.boundary()?;
        let mut names=Vec::new();let mut folded=BTreeSet::new();
        for entry in io(fs::read_dir(&self.root.path))? {
            if names.len()>=MAX_ENTRIES{return guard("V16_DIRECTORY_LIMIT");}
            let name=io(entry)?.file_name().into_string().map_err(|_|StoreError::Guard("V16_NAME"))?;
            leaf(&name)?;
            if !folded.insert(name.to_ascii_lowercase()){return guard("V16_CASE_ALIAS");}
            names.push(name);
        }
        names.sort();self.boundary()?;Ok(names)
    }
    fn present(&self,name:&str)->StoreResult<bool>{
        leaf(name)?;
        for n in self.names()?{
            if n.eq_ignore_ascii_case(name){if n!=name{return guard("V16_CASE_ALIAS");}return Ok(true);}
        }
        Ok(false)
    }
    pub(crate) fn child(&self,name:&str,create:bool)->StoreResult<Self>{
        if self.present(name)?==create{return guard("V16_DIRECTORY_STATE");}
        let path=self.root.path.join(name);
        if create{Self::create(&path)}else{Self::open(&path)}
    }
    pub(crate) fn read(&self,name:&str,max:usize)->StoreResult<Option<Vec<u8>>>{
        if max>MAX_BYTES{return guard("V16_FILE_LIMIT");}
        if !self.present(name)?{return Ok(None);}
        let value=required(&self.root,name,max)?;
        self.boundary()?;
        Ok(Some(value))
    }
    pub(crate) fn write_new(&self,name:&str,bytes:&[u8])->StoreResult<()>{
        if bytes.len()>MAX_BYTES{return guard("V16_FILE_LIMIT");}
        if self.present(name)?{return guard("V16_FILE_EXISTS");}
        write_new(&self.root,name,bytes)?;
        if self.read(name,MAX_BYTES)?.as_deref()!=Some(bytes){return guard("V16_FILE_CHANGED");}
        Ok(())
    }
    /// Only a verified generated intent may become a commit, or a verified
    /// staged file may become a content-addressed blob. No replacement/copy.
    pub(crate) fn move_new(&self,source:&str,target_dir:&Self,target:&str,expected:&[u8])->StoreResult<()>{
        let intent=source.starts_with("intent-")&&source.ends_with(".json")&&target.starts_with("commit-")&&target.ends_with(".json");
        let blob=source.ends_with(".stage")&&target.ends_with(".blob")&&target==format!("{}.blob",hash(expected));
        if !intent&&!blob{return guard("V16_MOVE_SCOPE");}
        if expected.is_empty()||expected.len()>MAX_BYTES{return guard("V16_FILE_LIMIT");}
        if self.read(source,MAX_BYTES)?.as_deref()!=Some(expected)||target_dir.present(target)?{return guard("V16_MOVE_STATE");}
        if unsafe{MoveFileExW(wide(&self.root.path.join(source))?.as_ptr(),wide(&target_dir.root.path.join(target))?.as_ptr(),8)}==0{
            return guard("V16_MOVE");
        }
        if self.present(source)?||target_dir.read(target,MAX_BYTES)?.as_deref()!=Some(expected){return guard("V16_MOVE_UNKNOWN");}
        Ok(())
    }
    /// Check only the v16 snapshot/lease database family, with exact spelling,
    /// owner ACL, regular file type, and one link. This is admission, not a VFS.
    pub(crate) fn database_family(&self,name:&str,allow_missing:bool)->StoreResult<()>{
        if !matches!(name,"snapshot.sqlite"|"lease.sqlite"){return guard("V16_DATABASE_NAME");}
        let main=self.present(name)?;
        if !main&&!allow_missing{return guard("V16_DATABASE_MISSING");}
        for suffix in ["","-wal","-shm","-journal"]{
            let file=format!("{name}{suffix}");
            if self.present(&file)?{
                if !main{return guard("V16_DATABASE_ORPHAN");}
                let handle=open_checked(&self.root.path.join(&file),false,true)?;
                check_acl(&handle,&self.root.user,false)?;
            }
        }
        self.boundary()
    }
    pub(crate) fn reserve_database(&self,name:&str)->StoreResult<()>{
        self.database_family(name,true)?;
        self.write_new(name,&[])?;
        self.database_family(name,false)
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn rejects_unsafe_names(){
        for name in ["",".","..","a/..","a\\b","x:stream","NUL.txt","com1.sqlite","LPT9","name.","name "]{
            assert!(leaf(name).is_err(),"{name}");
        }
        for name in ["snapshot.sqlite","lease.sqlite-wal","active-Initial",".verify-123","commit-0001.json"]{
            assert!(leaf(name).is_ok(),"{name}");
        }
    }
    #[test]
    #[ignore = "requires separately authorised ordinary-user Windows target"]
    fn protected_v16_files_and_database_family(){
        let base=PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use admitted runner")).join("v16-private-files");
        let root=V16PrivateDirectory::create(&base).unwrap();
        let active=root.child("active-Initial",true).unwrap();
        active.write_new("intent-Initial.json",b"synthetic").unwrap();
        assert!(active.read("INTENT-INITIAL.JSON",1024).is_err());
        assert!(active.write_new("intent-Initial.json",b"other").is_err());
        active.move_new("intent-Initial.json",&active,"commit-0001.json",b"synthetic").unwrap();
        assert_eq!(active.read("commit-0001.json",1024).unwrap().unwrap(),b"synthetic");
        active.reserve_database("snapshot.sqlite").unwrap();
        assert!(active.reserve_database("snapshot.sqlite").is_err());
        assert!(active.database_family("other.sqlite",true).is_err());
        active.database_family("snapshot.sqlite",false).unwrap();
    }
}


// Synthetic fixed-root worker. Cooperative trusted host, no renderer or SQL API.
const CHUNK:usize=65536;
const FRAME:usize=524288;
fn uint(s:&str,max:usize)->StoreResult<usize>{
    let n=s.parse::<usize>().map_err(|_|StoreError::Guard("V16_WIRE_NUMBER"))?;
    if n>max||n.to_string()!=s{return guard("V16_WIRE_NUMBER");}Ok(n)
}
fn unhex(s:&str)->StoreResult<Vec<u8>>{
    if s.is_empty()||s.len()>CHUNK*2||s.len()%2!=0||!s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return guard("V16_WIRE_CHUNK");}
    (0..s.len()).step_by(2).map(|i|u8::from_str_radix(&s[i..i+2],16).map_err(|_|StoreError::Guard("V16_WIRE_CHUNK"))).collect()
}
fn hex(b:&[u8])->String{b.iter().map(|x|format!("{x:02x}")).collect()}
enum Transfer { None, Read(Vec<u8>,usize), Write(Vec<u8>,usize) }
struct V16Worker {
    roots:[V16PrivateDirectory;2], transfer:Transfer, probes:BTreeSet<String>,
}
impl V16Worker {
    fn parts<'a>(r:&'a str)->StoreResult<(usize,Vec<&'a str>)>{
        let mut it=r.split('/');
        let i=match it.next(){Some("0")=>0,Some("1")=>1,_=>return guard("V16_WIRE_ROOT")};
        let parts:Vec<_>=it.collect();if parts.len()>24{return guard("V16_WIRE_PATH");}
        for p in &parts{leaf(p)?;}Ok((i,parts))
    }
    fn directory(&self,r:&str)->StoreResult<V16PrivateDirectory>{
        let (i,parts)=Self::parts(r)?;
        self.roots[i].boundary()?;
        let mut d=V16PrivateDirectory::open(&self.roots[i].root.path)?;
        for p in parts {d=d.child(p,false)?;}Ok(d)
    }
    fn parent<'a>(&self,r:&'a str)->StoreResult<(V16PrivateDirectory,&'a str)>{
        let (base,name)=r.rsplit_once('/').ok_or(StoreError::Guard("V16_WIRE_PATH"))?;
        leaf(name)?;Ok((self.directory(base)?,name))
    }
    fn exists(&self,r:&str)->StoreResult<bool>{
        if matches!(r,"0"|"1"){self.directory(r)?;return Ok(true);}
        let (d,n)=self.parent(r)?;
        if !d.present(n)?{return Ok(false);}
        let p=d.root.path.join(n);
        let m=io(fs::symlink_metadata(&p))?;
        let f=open_checked(&p,m.is_dir(),true)?;
        check_acl(&f,&d.root.user,m.is_dir())?;
        Ok(true)
    }
    fn finish_snapshot(&self,r:&str)->StoreResult<()>{
        let(d,n)=self.parent(r)?;
        if n!="snapshot.sqlite"{return guard("V16_SNAPSHOT_NAME");}
        d.database_family(n,false)?;
        for suffix in ["-wal","-shm","-journal"]{if d.present(&format!("{n}{suffix}"))?{return guard("V16_SNAPSHOT_SIDECAR");}}
        let bytes=d.read(n,MAX_BYTES)?.ok_or(StoreError::Guard("V16_SNAPSHOT_MISSING"))?;
        if bytes.len()<100||&bytes[..16]!=b"SQLite format 3\0"||bytes[18]!=1||bytes[19]!=1{return guard("V16_SNAPSHOT_FORMAT");}
        let f=io(OpenOptions::new().read(true).write(true).access_mode(0xc0000000|READ_CONTROL|READ_ATTRIBUTES).share_mode(1).custom_flags(OPEN_REPARSE_POINT).open(d.root.path.join(n)))?;
        check_info(&f,false)?;check_acl(&f,&d.root.user,false)?;io(f.sync_all())?;drop(f);
        d.database_family(n,false)
    }
    fn promote(&self,source:&str,target:&str,digest:&str,len:usize)->StoreResult<()>{
        if len==0||len>8*1024*1024||!digest_ok(digest){return guard("V16_PROMOTION");}
        let (a,s) = self.parent(source)?;let(b,t)=self.parent(target)?;
        if !s.ends_with(".stage")||t!=format!("{digest}.blob"){return guard("V16_PROMOTION");}
        let x=a.read(s,len)?;let y=b.read(t,len)?;
        for v in [&x,&y].into_iter().flatten(){if v.len()!=len||hash(v)!=digest{return guard("V16_PROMOTION_INTEGRITY");}}
        match (x,y){
            (Some(x),None)=>a.move_new(s,&b,t,&x)?,
            (Some(_),Some(_))=>{io(fs::remove_file(a.root.path.join(s)))?;a.boundary()?;},
            (None,Some(_))=>{},
            _=>return guard("V16_PROMOTION_MISSING"),
        }
        if a.present(s)?||b.read(t,len)?.is_none_or(|v|v.len()!=len||hash(&v)!=digest){return guard("V16_PROMOTION_UNKNOWN");}
        Ok(())
    }
    fn command(&mut self,op:&str,a:&[&str])->StoreResult<String>{
        ordinary_owner()?;
        for r in &self.roots{r.boundary()?;}
        let ok=||Ok("OK".to_owned());
        match (&mut self.transfer,op,a){
            (Transfer::Read(bytes,off),"PULL",[start,size])=>{
                let n=uint(size,CHUNK)?;if uint(start,MAX_BYTES)?!=*off||n==0||n>bytes.len()-*off{return guard("V16_WIRE_CHUNK");}
                let out=hex(&bytes[*off..*off+n]);*off+=n;return Ok(out);
            },
            (Transfer::Read(bytes,off),"READ_END",[]) if *off==bytes.len()=>{self.transfer=Transfer::None;return ok();},
            (Transfer::Write(bytes,limit),"PUSH",[start,data])=>{
                let chunk=unhex(data)?;
                if uint(start,MAX_BYTES)?!=bytes.len()||chunk.len()>*limit-bytes.len(){return guard("V16_WIRE_CHUNK");}
                bytes.extend(chunk);return ok();
            },
            (Transfer::Write(bytes,limit),"WRITE_END",[_])|(Transfer::Write(bytes,limit),"MOVE",[_,_]) if bytes.len()==*limit=>{},
            (Transfer::None,_,_)=>{},
            _=>return guard("V16_WIRE_STATE"),
        }
        match (op,a){
            ("READY",[])|("CLOSE",[])=>ok(),
            ("DIR",[r])|("SYNC",[r])=>{self.directory(r)?.boundary()?;ok()},
            ("EXISTS",[r])=>Ok(if self.exists(r)?{"1"}else{"0"}.into()),
            ("LIST",[r])=>Ok(self.directory(r)?.names()?.join("|")),
            ("MKDIR",[r])=>{let(d,n)=self.parent(r)?;d.child(n,true)?;ok()},
            ("DB",[r])=>{let(d,n)=self.parent(r)?;d.database_family(n,true)?;ok()},
            ("RESERVE",[r])=>{let(d,n)=self.parent(r)?;d.reserve_database(n)?;ok()},
            ("SNAPSHOT",[r])=>{self.finish_snapshot(r)?;ok()},
            ("READ",[r,max])=>{let(d,n)=self.parent(r)?;let b=d.read(n,uint(max,MAX_BYTES)?)?.ok_or(StoreError::Guard("V16_FILE_MISSING"))?;let len=b.len();self.transfer=Transfer::Read(b,0);Ok(len.to_string())},
            ("WRITE",[size])=>{let n=uint(size,MAX_BYTES)?;self.transfer=Transfer::Write(Vec::with_capacity(n),n);ok()},
            ("WRITE_END",[r])=>{let Transfer::Write(b,_)=std::mem::replace(&mut self.transfer,Transfer::None)else{return guard("V16_WIRE_STATE")};let(d,n)=self.parent(r)?;d.write_new(n,&b)?;ok()},
            ("MOVE",[source,target])=>{let Transfer::Write(bytes,_)=std::mem::replace(&mut self.transfer,Transfer::None)else{return guard("V16_WIRE_STATE")};let(a,s)=self.parent(source)?;let(b,t)=self.parent(target)?;a.move_new(s,&b,t,&bytes)?;ok()},
            ("PROMOTE",[s,t,d,n])=>{self.promote(s,t,d,uint(n,8*1024*1024)?)?;ok()},
            ("PROBE",[r,name])=>{
                let suffix=name.strip_prefix(".verify-").ok_or(StoreError::Guard("V16_PROBE_NAME"))?;
                if suffix.len()!=32||!suffix.bytes().all(|c|c.is_ascii_digit()||(b'a'..=b'f').contains(&c))||self.probes.len()>=1000{return guard("V16_PROBE_NAME");}
                self.directory(r)?.child(name,true)?;self.probes.insert(format!("{r}/{name}"));ok()
            },
            ("REMOVE_PROBE",[r])=>{
                if !self.probes.contains(*r){return guard("V16_PROBE_SCOPE");}
                let d=self.directory(r)?;
                if d.names()?!=vec!["snapshot.sqlite".to_owned()]{return guard("V16_PROBE_INVENTORY");}
                self.finish_snapshot(&format!("{r}/snapshot.sqlite"))?;
                io(fs::remove_file(d.root.path.join("snapshot.sqlite")))?;
                let path=d.root.path.clone();drop(d);io(fs::remove_dir(path))?;
                self.probes.remove(*r);ok()
            },
            _=>guard("V16_WIRE_OPERATION"),
        }
    }
}
pub(crate) fn serve_v16_custody(active:&Path,generations:&Path,nonce:&str)->StoreResult<()>{
    use std::io::{Read,Write};
    ordinary_owner()?;
    if nonce.len()!=32||!nonce.bytes().all(|c|c.is_ascii_digit()||(b'a'..=b'f').contains(&c)){return guard("V16_WIRE_IDENTITY");}
    // Roots must be independent, pre-admitted private directories.
    let a=active.to_str().ok_or(StoreError::Guard("V16_WIRE_ROOT"))?.to_ascii_lowercase();
    let g=generations.to_str().ok_or(StoreError::Guard("V16_WIRE_ROOT"))?.to_ascii_lowercase();
    if a==g||a.starts_with(&(g.clone()+"\\"))||g.starts_with(&(a+"\\")){return guard("V16_WIRE_ROOT");}
    let mut worker=V16Worker{roots:[V16PrivateDirectory::open(active)?,V16PrivateDirectory::open(generations)?],transfer:Transfer::None,probes:BTreeSet::new()};
    let stdin=std::io::stdin();let stdout=std::io::stdout();let mut reader=stdin.lock();let mut writer=stdout.lock();
    for seq in 1..=65536usize{
        let mut header=[0u8;4];io(reader.read_exact(&mut header))?;
        let size=u32::from_be_bytes(header) as usize;if size==0||size>FRAME{return guard("V16_WIRE_FRAME");}
        let mut raw=vec![0;size];io(reader.read_exact(&mut raw))?;
        if !raw.iter().all(|b|*b==9||(32..=126).contains(b)){return guard("V16_WIRE_FRAME");}
        let frame=std::str::from_utf8(&raw).map_err(|_|StoreError::Guard("V16_WIRE_FRAME"))?;
        let fields:Vec<_>=frame.split('\t').collect();
        if fields.len()<3||fields[0]!=nonce||uint(fields[1],65536)?!=seq||(seq==1)!=(fields[2]=="READY"){return guard("V16_WIRE_IDENTITY");}
        let op=fields[2];let value=worker.command(op,&fields[3..])?;
        let reply=format!("{nonce}\t{seq}\t{op}\t{value}");
        if reply.len()>FRAME{return guard("V16_WIRE_FRAME");}
        if op=="CLOSE"{
            drop(worker);io(writer.write_all(&(reply.len() as u32).to_be_bytes()))?;io(writer.write_all(reply.as_bytes()))?;io(writer.flush())?;
            let mut extra=[0];if io(reader.read(&mut extra))?!=0{return guard("V16_WIRE_AFTER_CLOSE");}return Ok(());
        }
        io(writer.write_all(&(reply.len() as u32).to_be_bytes()))?;io(writer.write_all(reply.as_bytes()))?;io(writer.flush())?;
    }
    guard("V16_WIRE_LIMIT")
}

// Fixed synthetic target bootstrap, only for a fresh separately admitted run.
// Preserve partial creation on failure; never reopen, delete or change an ACL.
pub(crate) fn prepare_v16_fixture(path:&Path)->StoreResult<()>{
    ordinary_owner()?;
    if path.file_name().and_then(|n|n.to_str())!=Some("v16-fixture"){return guard("V16_FIXTURE_NAME");}
    let root=V16PrivateDirectory::create(path)?;
    root.child("active",true)?;
    root.child("fixture-data",true)?;
    Ok(())
}
