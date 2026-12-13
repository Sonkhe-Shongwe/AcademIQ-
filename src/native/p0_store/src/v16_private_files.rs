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
