//! Windows-only trusted synthetic private storage boundary, not a renderer API.
//! Exact owner + protected root DACL; hold directory handles without delete sharing.
//! No same-user/admin isolation, encryption, SQLite opening, or live restore claim.
use super::{StoreError, StoreResult};
use std::{
    ffi::c_void, fs::{File, OpenOptions},
    os::windows::{ffi::OsStrExt, fs::OpenOptionsExt, io::{AsRawHandle, FromRawHandle, OwnedHandle}},
    path::{Component, Path, PathBuf, Prefix}, ptr::null_mut, mem::{size_of, zeroed},
};

type Ptr = *mut c_void;
const REPARSE: u32 = 0x400;
const DIRECTORY: u32 = 0x10;
const READ_ATTRIBUTES: u32 = 0x80;
const READ_CONTROL: u32 = 0x20000;
const OPEN_REPARSE_POINT: u32 = 0x00200000;
const BACKUP_SEMANTICS: u32 = 0x02000000;
const SHARE_READ_WRITE: u32 = 3; // deliberately no FILE_SHARE_DELETE
const FILE_ALL_ACCESS: u32 = 0x001f01ff;
const DACL_PRESENT: u16 = 0x0004;
const DACL_PROTECTED: u16 = 0x1000;

#[repr(C)]
struct TokenUser { sid: Ptr, attributes: u32 }
#[repr(C)]
struct AclInfo { count: u32, bytes_in_use: u32, bytes_free: u32 }
#[repr(C)]
struct FileInfo {
    attributes: u32, created: [u32;2], accessed: [u32;2], modified: [u32;2],
    volume: u32, size_high: u32, size_low: u32, links: u32, index_high: u32, index_low: u32,
}
#[repr(C)]
struct SecurityAttributes { length: u32, descriptor: Ptr, inherit: i32 }

#[link(name="kernel32")]
unsafe extern "system" {
    fn GetCurrentProcess() -> Ptr;
    fn LocalFree(p: Ptr) -> Ptr;
    fn GetFileInformationByHandle(h: Ptr, info: *mut FileInfo) -> i32;
    fn GetFileType(h: Ptr) -> u32;
    fn GetDriveTypeW(root: *const u16) -> u32;
    fn CreateDirectoryW(path: *const u16, attrs: *const SecurityAttributes) -> i32;
    fn CreateFileW(path: *const u16, access: u32, share: u32, attrs: *const SecurityAttributes,
        disposition: u32, flags: u32, template: Ptr) -> Ptr;
}
#[link(name="advapi32")]
unsafe extern "system" {
    fn OpenProcessToken(process: Ptr, access: u32, token: *mut Ptr) -> i32;
    fn GetTokenInformation(token: Ptr, class: u32, buffer: Ptr, length: u32, returned: *mut u32) -> i32;
    fn IsValidSid(sid: Ptr) -> i32;
    fn EqualSid(left: Ptr, right: Ptr) -> i32;
    fn IsWellKnownSid(sid: Ptr, kind: u32) -> i32;
    fn ConvertSidToStringSidW(sid: Ptr, text: *mut *mut u16) -> i32;
    fn ConvertStringSecurityDescriptorToSecurityDescriptorW(text: *const u16, revision: u32,
        descriptor: *mut Ptr, length: *mut u32) -> i32;
    fn GetSecurityInfo(handle: Ptr, object_type: u32, information: u32, owner: *mut Ptr,
        group: *mut Ptr, dacl: *mut Ptr, sacl: *mut Ptr, descriptor: *mut Ptr) -> u32;
    fn GetSecurityDescriptorControl(descriptor: Ptr, control: *mut u16, revision: *mut u32) -> i32;
    #[cfg(test)]
    fn SetSecurityInfo(handle: Ptr, object_type: u32, information: u32, owner: Ptr,
        group: Ptr, dacl: Ptr, sacl: Ptr) -> u32;
    fn IsValidAcl(acl: Ptr) -> i32;
    fn GetAclInformation(acl: Ptr, info: Ptr, length: u32, class: u32) -> i32;
    fn GetAce(acl: Ptr, index: u32, ace: *mut Ptr) -> i32;
}
fn guard<T>(code: &'static str) -> StoreResult<T> { Err(StoreError::Guard(code)) }

// LocalAlloc-owned allocations from security APIs are released on every path.
struct Local(Ptr);
impl Drop for Local {
    fn drop(&mut self) { if !self.0.is_null() { unsafe { LocalFree(self.0); } } }
}
struct UserSid(Vec<usize>);
impl UserSid {
    fn current() -> StoreResult<Self> {
        unsafe {
            let mut token = null_mut();
            if OpenProcessToken(GetCurrentProcess(), 8, &mut token) == 0 || token.is_null() {
                return guard("TOKEN_QUERY");
            }
            let token = OwnedHandle::from_raw_handle(token);
            let mut needed = 0u32;
            GetTokenInformation(token.as_raw_handle(), 1, null_mut(), 0, &mut needed);
            if needed < size_of::<TokenUser>() as u32 || needed > 4096 { return guard("TOKEN_SIZE"); }
            // usize allocation guarantees pointer alignment for TOKEN_USER.
            let mut data = vec![0usize; (needed as usize).div_ceil(size_of::<usize>())];
            let cap = (data.len()*size_of::<usize>()) as u32;
            if GetTokenInformation(token.as_raw_handle(), 1, data.as_mut_ptr().cast(), cap, &mut needed) == 0 {
                return guard("TOKEN_QUERY");
            }
            let user = Self(data);
            if user.ptr().is_null() || IsValidSid(user.ptr()) == 0 { return guard("TOKEN_SID"); }
            Ok(user)
        }
    }
    fn ptr(&self) -> Ptr { unsafe { (*(self.0.as_ptr().cast::<TokenUser>())).sid } }
    fn text(&self) -> StoreResult<String> {
        unsafe {
            let mut p = null_mut();
            if ConvertSidToStringSidW(self.ptr(), &mut p) == 0 || p.is_null() { return guard("TOKEN_SID"); }
            let _owned = Local(p.cast());
            let mut n = 0usize;
            while n < 256 && *p.add(n) != 0 { n += 1; }
            if n == 256 { return guard("TOKEN_SID"); }
            String::from_utf16(std::slice::from_raw_parts(p,n)).map_err(|_|StoreError::Guard("TOKEN_SID"))
        }
    }
}

fn wide(path: &Path) -> StoreResult<Vec<u16>> {
    let mut v: Vec<u16> = path.as_os_str().encode_wide().collect();
    if v.contains(&0) { return guard("TRUSTED_PATH_REQUIRED"); }
    v.push(0);
    Ok(v)
}
fn descriptor(sddl: &str) -> StoreResult<Local> {
    let text: Vec<u16> = sddl.encode_utf16().chain(Some(0)).collect();
    let mut p = null_mut();
    unsafe {
        if ConvertStringSecurityDescriptorToSecurityDescriptorW(text.as_ptr(),1,&mut p,null_mut()) == 0 || p.is_null() {
            return guard("SECURITY_DESCRIPTOR");
        }
    }
    Ok(Local(p))
}
fn private_sddl(user: &UserSid, directory: bool) -> StoreResult<String> {
    let sid = user.text()?;
    let flags = if directory { "OICI" } else { "" };
    Ok(format!("O:{sid}D:P(A;{flags};FA;;;{sid})(A;{flags};FA;;;SY)"))
}
fn security_attributes(sd: &Local) -> SecurityAttributes {
    SecurityAttributes { length: size_of::<SecurityAttributes>() as u32, descriptor: sd.0, inherit: 0 }
}

fn check_info(f: &File, directory: bool) -> StoreResult<()> {
    unsafe {
        let mut info: FileInfo = zeroed();
        if GetFileType(f.as_raw_handle()) != 1 || GetFileInformationByHandle(f.as_raw_handle(),&mut info) == 0 {
            return guard("PATH_INFO");
        }
        if info.attributes & REPARSE != 0 { return guard("REPARSE_POINT"); }
        if (info.attributes & DIRECTORY != 0) != directory { return guard("PATH_TYPE"); }
        if !directory && info.links != 1 { return guard("HARD_LINK"); }
    }
    Ok(())
}
fn open_checked(p: &Path, directory: bool, acl: bool) -> StoreResult<File> {
    let f = OpenOptions::new().read(true)
        .access_mode(READ_ATTRIBUTES | if acl { READ_CONTROL } else { 0 })
        .share_mode(SHARE_READ_WRITE).custom_flags(OPEN_REPARSE_POINT | BACKUP_SEMANTICS)
        .open(p).map_err(|_|StoreError::Guard("PATH_OPEN"))?;
    check_info(&f,directory)?;
    Ok(f)
}

// Only normal absolute drive paths on a fixed drive; reject alternate data streams,
// device/UNC namespaces, dot segments and spelling that Windows could normalize.
// Hold each ancestor handle while the returned root is in use.
fn chain(p: &Path, final_acl: bool) -> StoreResult<Vec<File>> {
    let mut it = p.components();
    let prefix = match it.next() {
        Some(Component::Prefix(pre)) if matches!(pre.kind(),Prefix::Disk(_)) => pre,
        _ => return guard("TRUSTED_PATH_REQUIRED"),
    };
    if it.next() != Some(Component::RootDir) { return guard("TRUSTED_PATH_REQUIRED"); }
    let mut current = PathBuf::from(prefix.as_os_str());
    current.push("\\");
    if unsafe { GetDriveTypeW(wide(&current)?.as_ptr()) } != 3 { return guard("FIXED_DRIVE_REQUIRED"); }
    let mut names = Vec::new();
    for c in it {
        let Component::Normal(n) = c else { return guard("TRUSTED_PATH_REQUIRED"); };
        let chars: Vec<u16> = n.encode_wide().collect();
        if chars.is_empty() || chars.iter().any(|v| *v < 32 || [58,60,62,34,124,63,42].contains(v))
            || matches!(chars.last(),Some(&32)|Some(&46)) { return guard("TRUSTED_PATH_REQUIRED"); }
        names.push(n);
    }
    let mut rebuilt = current.clone();
    for n in &names { rebuilt.push(n); }
    if rebuilt.as_os_str() != p.as_os_str() || (final_acl && names.is_empty()) {
        return guard("TRUSTED_PATH_REQUIRED");
    }
    let mut handles = vec![open_checked(&current,true,false)?];
    for (i,n) in names.iter().enumerate() {
        current.push(n);
        handles.push(open_checked(&current,true,final_acl && i+1==names.len())?);
    }
    Ok(handles)
}

// Deliberately narrow ACL policy: current token user owns object; exactly one full
// allow ACE each for that user and LocalSystem; no other principals, deny, callback
// or object-specific ACEs. Root inheritance protected and OI/CI required.
// Child files may inherit only those same principals. Fail closed on unknown form.
fn check_acl(f: &File, user: &UserSid, directory: bool) -> StoreResult<()> {
    unsafe {
        let (mut owner,mut acl,mut sd)=(null_mut(),null_mut(),null_mut());
        let rc=GetSecurityInfo(f.as_raw_handle(),1,5,&mut owner,null_mut(),&mut acl,null_mut(),&mut sd);
        let _owned=Local(sd);
        if rc!=0 || sd.is_null() || owner.is_null() || IsValidSid(owner)==0 {
            #[cfg(test)]
            println!("PRIVATE_ACL_QUERY_FAILURE rc={rc}");
            return guard("ACL_OWNER");
        }
        if EqualSid(owner,user.ptr())==0 {
            #[cfg(test)]
            println!("PRIVATE_ACL_OWNER_MISMATCH class={}",if IsWellKnownSid(owner,26)!=0 {"administrators"} else {"other"});
            return guard("ACL_OWNER");
        }
        let (mut control,mut revision)=(0u16,0u32);
        if GetSecurityDescriptorControl(sd,&mut control,&mut revision)==0 || control&DACL_PRESENT==0 || acl.is_null() {
            return guard("ACL_MISSING");
        }
        if directory && control&DACL_PROTECTED==0 { return guard("ACL_INHERITANCE"); }
        let mut info=AclInfo { count:0,bytes_in_use:0,bytes_free:0 };
        if IsValidAcl(acl)==0 || GetAclInformation(acl,(&mut info as *mut AclInfo).cast(),size_of::<AclInfo>() as u32,2)==0 {
            return guard("ACL_INVALID");
        }
        if info.count!=2 { return guard("ACL_PRINCIPAL"); }
        let (mut own,mut system)=(false,false);
        for i in 0..info.count {
            let mut ace=null_mut();
            if GetAce(acl,i,&mut ace)==0 || ace.is_null() { return guard("ACL_INVALID"); }
            let p=ace.cast::<u8>();
            let flags=*p.add(1);
            let length=u16::from_le_bytes([*p.add(2),*p.add(3)]) as usize;
            if *p!=0 || length<16 || (if directory { flags!=3 } else { flags&!0x10!=0 }) {
                return guard("ACL_ACE");
            }
            let mask=u32::from_le_bytes([*p.add(4),*p.add(5),*p.add(6),*p.add(7)]);
            // ACCESS_ALLOWED_ACE has SID at offset 8; validate bounds before SID APIs.
            let sid=p.add(8);
            let subs=*sid.add(1) as usize;
            if *sid!=1 || subs>15 || 16+4*subs>length || mask!=FILE_ALL_ACCESS || IsValidSid(sid.cast())==0 {
                return guard("ACL_ACE");
            }
            if EqualSid(sid.cast(),user.ptr())!=0 && !own { own=true; }
            else if IsWellKnownSid(sid.cast(),22)!=0 && !system { system=true; } // WinLocalSystemSid
            else { return guard("ACL_PRINCIPAL"); }
        }
        if !own || !system { return guard("ACL_PRINCIPAL"); }
    }
    Ok(())
}

/// Trusted, synthetic path boundary. Caller selects a generated fixture root,
/// never a renderer path. The held handles reduce rename/reparse substitution;
/// same-user/admin mutation and SQLite's later path opens need separate controls.
pub struct PrivateRoot { path: PathBuf, user: UserSid, _ancestors: Vec<File> }
impl PrivateRoot {
    pub fn open(path: &Path) -> StoreResult<Self> {
        let handles=chain(path,true)?;
        let user=UserSid::current()?;
        check_acl(handles.last().ok_or(StoreError::Guard("PATH_OPEN"))?,&user,true)?;
        Ok(Self { path:path.to_path_buf(),user,_ancestors:handles })
    }
    pub fn create_new(path: &Path) -> StoreResult<Self> {
        let parent=path.parent().ok_or(StoreError::Guard("TRUSTED_PATH_REQUIRED"))?;
        let _parent_handles=chain(parent,false)?;
        // Check leaf spelling before any write. Reconstructing components rejects
        // explicit dot/parent segments and alternate stream spellings.
        let name=path.file_name().ok_or(StoreError::Guard("TRUSTED_PATH_REQUIRED"))?;
        let chars:Vec<u16>=name.encode_wide().collect();
        if parent.join(name).as_os_str()!=path.as_os_str() || chars.is_empty()
            || chars.iter().any(|v| *v<32 || [58,60,62,34,124,63,42].contains(v))
            || matches!(chars.last(),Some(&32)|Some(&46)) {
            return guard("TRUSTED_PATH_REQUIRED");
        }
        let user=UserSid::current()?;
        let sd=descriptor(&private_sddl(&user,true)?)?;
        let attrs=security_attributes(&sd);
        if unsafe { CreateDirectoryW(wide(path)?.as_ptr(),&attrs) }==0 { return guard("PRIVATE_CREATE"); }
        // Never remove a failed creation or modify an existing ACL.
        Self::open(path)
    }
    /// Read-only check of a fixed synthetic database family. Main file required;
    /// missing sidecars allowed. Does not open SQLite or assert ongoing custody.
    pub fn verify_database_family(&self) -> StoreResult<()> {
        check_acl(self._ancestors.last().ok_or(StoreError::Guard("PATH_OPEN"))?,&self.user,true)?;
        for (i,name) in ["store.sqlite","store.sqlite-wal","store.sqlite-shm","store.sqlite-journal"].iter().enumerate() {
            let p=self.path.join(name);
            let result=OpenOptions::new().read(true).access_mode(READ_ATTRIBUTES|READ_CONTROL)
                .share_mode(SHARE_READ_WRITE).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS).open(&p);
            let f=match result {
                Ok(f)=>f,
                Err(e) if i!=0 && e.raw_os_error()==Some(2)=>continue,
                Err(_)=>return guard("DATABASE_PATH_OPEN"),
            };
            check_info(&f,false)?;
            if let Err(e)=check_acl(&f,&self.user,false) {
                #[cfg(test)]
                println!("PRIVATE_ACL_MEMBER_FAILURE member={name} error={e:?}");
                return Err(e);
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs,io::Write,os::windows::fs::{symlink_dir,symlink_file}};
    fn fixture(name:&str)->PathBuf {
        PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner")).join(name)
    }
    fn make_dir(p:&Path, sddl:&str) {
        let sd=descriptor(sddl).unwrap();
        assert_ne!(unsafe { CreateDirectoryW(wide(p).unwrap().as_ptr(),&security_attributes(&sd)) },0);
    }
    fn make_file(p:&Path, sddl:&str) {
        let sd=descriptor(sddl).unwrap();
        let h=unsafe { CreateFileW(wide(p).unwrap().as_ptr(),0x40000000,0,&security_attributes(&sd),1,0x80,null_mut()) };
        assert_ne!(h as isize,-1);
        assert!(!h.is_null());
        let mut f=unsafe { File::from_raw_handle(h) };
        f.write_all(b"synthetic").unwrap();
        f.sync_all().unwrap();
    }
    fn private_file(r:&PrivateRoot,name:&str) {
        make_file(&r.path.join(name),&private_sddl(&r.user,false).unwrap());
    }
    #[test] fn creates_and_reopens_protected_root() {
        let p=fixture("private-create"); let r=PrivateRoot::create_new(&p).unwrap();
        drop(r); assert!(PrivateRoot::open(&p).is_ok());
    }
    #[test] fn rejects_missing_and_noncanonical_paths() {
        let p=fixture("private-missing"); assert!(PrivateRoot::open(&p).is_err()); assert!(!p.exists());
        assert!(PrivateRoot::open(Path::new("relative")).is_err());
        assert!(PrivateRoot::create_new(&fixture("private-ads:stream")).is_err());
        assert!(PrivateRoot::create_new(&fixture("private-dot.")).is_err());
    }
    #[test] fn refuses_existing_root_without_mutation() {
        let p=fixture("private-existing"); let r=PrivateRoot::create_new(&p).unwrap();
        private_file(&r,"store.sqlite");
        assert!(matches!(PrivateRoot::create_new(&p),Err(StoreError::Guard("PRIVATE_CREATE"))));
        assert!(r.verify_database_family().is_ok());
        assert_eq!(fs::read(p.join("store.sqlite")).unwrap(),b"synthetic");
    }
    #[test] fn rejects_broad_root_acl() {
        let p=fixture("private-broad"); let u=UserSid::current().unwrap();
        let mut s=private_sddl(&u,true).unwrap(); s.push_str("(A;OICI;FR;;;WD)");
        make_dir(&p,&s);
        assert!(matches!(PrivateRoot::open(&p),Err(StoreError::Guard("ACL_PRINCIPAL"))));
    }
    #[test] fn rejects_unprotected_root() {
        // Use a fresh, verified private parent: the inherited ACEs are limited
        // to the current user and System. Never alter an existing owner directory.
        let parent=PrivateRoot::create_new(&fixture("private-inherit")).unwrap();
        let p=parent.path.join("child");
        let child=PrivateRoot::create_new(&p).unwrap();
        drop(child);
        let h=OpenOptions::new().read(true)
            .access_mode(READ_CONTROL|0x40000|READ_ATTRIBUTES) // WRITE_DAC, test only
            .share_mode(SHARE_READ_WRITE).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS)
            .open(&p).unwrap();
        check_info(&h,true).unwrap();
        unsafe {
            let (mut owner,mut acl,mut sd)=(null_mut(),null_mut(),null_mut());
            let rc=GetSecurityInfo(h.as_raw_handle(),1,5,&mut owner,null_mut(),&mut acl,null_mut(),&mut sd);
            let _before=Local(sd);
            assert_eq!(rc,0,"fixture security read failed");
            assert!(!sd.is_null() && !owner.is_null() && !acl.is_null(),"fixture descriptor incomplete");
            assert_ne!(IsValidSid(owner),0);
            assert_ne!(EqualSid(owner,parent.user.ptr()),0);
            assert_ne!(IsValidAcl(acl),0);
            let (mut control,mut revision)=(0u16,0u32);
            assert_ne!(GetSecurityDescriptorControl(sd,&mut control,&mut revision),0);
            assert_ne!(control&DACL_PROTECTED,0,"initial fixture not protected");
            // Explicitly enable inheritance on this empty synthetic child.
            // Never pass a null DACL. The parent remains private and unchanged.
            let rc=SetSecurityInfo(h.as_raw_handle(),1,0x20000004,
                null_mut(),null_mut(),acl,null_mut());
            assert_eq!(rc,0,"fixture inheritance transition failed: {rc}");
            let (mut owner2,mut acl2,mut sd2)=(null_mut(),null_mut(),null_mut());
            let rc=GetSecurityInfo(h.as_raw_handle(),1,5,&mut owner2,null_mut(),&mut acl2,null_mut(),&mut sd2);
            let _after=Local(sd2);
            assert_eq!(rc,0,"fixture security reread failed");
            assert!(!sd2.is_null() && !owner2.is_null() && !acl2.is_null(),"fixture descriptor incomplete");
            assert_ne!(IsValidSid(owner2),0);
            assert_ne!(EqualSid(owner2,parent.user.ptr()),0);
            assert_ne!(IsValidAcl(acl2),0);
            let (mut after,mut revision2)=(0u16,0u32);
            assert_ne!(GetSecurityDescriptorControl(sd2,&mut after,&mut revision2),0);
            println!("PRIVATE_INHERITANCE_FIXTURE before=0x{control:04x} after=0x{after:04x}");
            assert_ne!(after&DACL_PRESENT,0,"fixture DACL absent");
            assert_eq!(after&DACL_PROTECTED,0,"fixture still protected after transition");
        }
        drop(h);
        match PrivateRoot::open(&p) {
            Err(StoreError::Guard("ACL_INHERITANCE"))=>println!("PRIVATE_UNPROTECTED_REJECTED"),
            Err(e)=>panic!("wrong rejection: {e:?}"),
            Ok(_)=>panic!("unprotected synthetic child incorrectly admitted"),
        }
        check_acl(parent._ancestors.last().unwrap(),&parent.user,true).unwrap();
    }
    #[test] fn verifies_fixed_database_family() {
        let r=PrivateRoot::create_new(&fixture("private-family")).unwrap();
        assert!(r.verify_database_family().is_err());
        for n in ["store.sqlite","store.sqlite-wal","store.sqlite-shm","store.sqlite-journal"] { private_file(&r,n); }
        assert!(r.verify_database_family().is_ok());
        println!("PRIVATE_FAMILY_VERIFIED");
    }
    #[test] fn rejects_hardlinked_database() {
        let r=PrivateRoot::create_new(&fixture("private-hardlink")).unwrap();
        private_file(&r,"store.sqlite"); fs::hard_link(r.path.join("store.sqlite"),r.path.join("alias")).unwrap();
        assert!(matches!(r.verify_database_family(),Err(StoreError::Guard("HARD_LINK"))));
    }
    #[test] fn rejects_directory_sidecar() {
        let r=PrivateRoot::create_new(&fixture("private-sidecar-dir")).unwrap();
        private_file(&r,"store.sqlite"); fs::create_dir(r.path.join("store.sqlite-wal")).unwrap();
        assert!(matches!(r.verify_database_family(),Err(StoreError::Guard("PATH_TYPE"))));
    }
    #[test] fn rejects_reparse_root_and_sidecar() {
        let r=PrivateRoot::create_new(&fixture("private-reparse-real")).unwrap();
        let link=fixture("private-reparse-link");
        symlink_dir(&r.path,&link).expect("Synthetic symlink creation must succeed; no skipped test");
        assert!(matches!(PrivateRoot::open(&link),Err(StoreError::Guard("REPARSE_POINT"))));
        private_file(&r,"store.sqlite");
        symlink_file(r.path.join("missing"),r.path.join("store.sqlite-wal")).unwrap();
        assert!(matches!(r.verify_database_family(),Err(StoreError::Guard("REPARSE_POINT"))));
        println!("PRIVATE_REPARSE_REJECTED");
    }
    #[test] fn rejects_broad_database_acl() {
        let r=PrivateRoot::create_new(&fixture("private-broad-file")).unwrap();
        let mut s=private_sddl(&r.user,false).unwrap(); s.push_str("(A;;FR;;;WD)");
        make_file(&r.path.join("store.sqlite"),&s);
        assert!(matches!(r.verify_database_family(),Err(StoreError::Guard("ACL_PRINCIPAL"))));
        println!("PRIVATE_BROAD_ACL_REJECTED");
    }
}

// Synthetic integration of this guard with real SQLite files.
#[path = "private_store.rs"]
pub mod private_store;
