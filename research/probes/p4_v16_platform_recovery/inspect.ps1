$ErrorActionPreference = 'Stop'
$root = git rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'PRIMARY_CLONE_REQUIRED' }
$origin = git -C $root remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notin @('https://github.com/Sonkhe-Shongwe/AcademIQ-.git','https://github.com/Sonkhe-Shongwe/AcademIQ-','git@github.com:Sonkhe-Shongwe/AcademIQ-.git')) { throw 'REPOSITORY_MISMATCH' }
$work = Join-Path $root '.academiq-local\p4-ane-0407'
$names = @('resume-0408.start.json','resume-0408.stdout','resume-0408.receipt.json','receipt.json')
$win = [ordered]@{}
foreach ($n in $names) {
    $p = Join-Path $work $n
    $exists = Test-Path -LiteralPath $p -PathType Leaf
    $entry = [ordered]@{exists=$exists}
    if ($exists) {
        $f = Get-Item -LiteralPath $p
        $entry.bytes = $f.Length
        if ($n -ne 'resume-0408.start.json' -and $f.Length -le 2097152 -and -not ($f.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            $rows = @((Get-Content -LiteralPath $p) | Where-Object { $_.StartsWith('{') })
            if ($rows.Count -eq 1) {
                try {
                    $v = $rows[0] | ConvertFrom-Json
                    if ($v.stage -in @('STOP','RECOVERY_RETURNED')) { $entry.stage = $v.stage }
                    if ($v.reason -match '^[A-Z_]{1,80}$') { $entry.reason = $v.reason }
                    if ($v.result.status -in @('STOP','COMPLETE')) { $entry.status = $v.result.status }
                    if ($v.result.reason -match '^[A-Z_]{1,80}$') { $entry.runnerReason = $v.result.reason }
                    foreach ($k in @('retainedChecks','newChecks','totalChecks')) { if ($v.result.$k -is [int] -or $v.result.$k -is [long]) { $entry[$k] = $v.result.$k } }
                } catch { $entry.parseError = $true }
            }
        }
    }
    $win[$n] = $entry
}
$py = @'
import hashlib,json,os,re,sys
from pathlib import Path
root=Path.home()/'.academiq-p1-verification'/'qa'/'ane-0407'
names=['storage_guards.test.cjs','file_custody.test.cjs','private_backup.test.cjs','restore_staging.test.cjs','academic_activation.test.cjs']
def load(p):
    if not p.is_file() or p.is_symlink() or p.stat().st_size>2*1024*1024:return None
    try:return json.loads(p.read_text())
    except (ValueError,OSError):return None
def sha(p):
    if not p.is_file() or p.is_symlink() or p.stat().st_size>2*1024*1024:return None
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def status(v):return v if v in ('COMPLETE','STOP','PASS') else None
def reason(v):return v if isinstance(v,str) and re.fullmatch('[A-Z_]{1,80}',v) else None
def integer(v):return v if type(v) is int and 0<=v<=10000 else None
def pin(v):return v if isinstance(v,str) and re.fullmatch('[0-9a-f]{40}',v) else None
out={'linuxAttemptExists':os.path.lexists(root),'linuxResultExists':False,'bindingExists':False,'suiteReceipts':[],'runnerProcessesObserved':0}
for proc in Path('/proc').iterdir():
    if not proc.name.isdigit():continue
    try:
        if proc.stat().st_uid!=os.getuid():continue
        args=(proc/'cmdline').read_bytes().split(b'\0')
        cwd=os.readlink(proc/'cwd')
        if any(a.endswith(b'/p4-ane-0407/run.py') for a in args) or cwd==str(root) or cwd.startswith(str(root)+'/'):
            out['runnerProcessesObserved']+=1
    except OSError:pass
if root.is_dir() and not root.is_symlink():
    p=root/'result.json';out['linuxResultExists']=p.is_file()
    b=load(root/'binding.json');out['bindingExists']=isinstance(b,dict)
    if isinstance(b,dict):
        out['bindingRevision']=pin(b.get('revision'))
        out['bindingOriginal']=pin(b.get('original'))
    v=load(p)
    if isinstance(v,dict):
        out['result']={'status':status(v.get('status')),'reason':reason(v.get('reason')),'revision':pin(v.get('revision')),'retainedChecks':integer(v.get('retainedChecks')),'newChecks':integer(v.get('newChecks')),'totalChecks':integer(v.get('totalChecks')),'nativeFixturePassed':v.get('nativeFixturePassed') is True,'sha256':sha(p)}
    for name in names:
        q=load(root/(name+'.result.json'))
        item={'suite':name,'startExists':(root/(name+'.start.json')).is_file(),'receiptExists':isinstance(q,dict)}
        if isinstance(q,dict):
            a=sha(root/(name+'.stdout'));z=sha(root/(name+'.stderr'))
            item.update(status=status(q.get('status')),checks=integer(q.get('checks')),exitCode=integer(q.get('exitCode')),logHashesMatch=bool(a and z and a==q.get('stdoutSha256') and z==q.get('stderrSha256')))
        out['suiteReceipts'].append(item)
print(json.dumps(out,separators=(',',':')))
'@
$payload = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($py))
$code = "import base64;exec(base64.b64decode('$payload'))"
$rows = @(wsl.exe -d Ubuntu-24.04 --exec python3 -S -B -c $code)
$rc = $LASTEXITCODE
$lines = @($rows | Where-Object { $_ -is [string] -and $_.StartsWith('{"linuxAttemptExists":') })
$linux = $null
if ($rc -eq 0 -and $lines.Count -eq 1) { $linux = $lines[0] | ConvertFrom-Json }
[ordered]@{windows=$win;wslExitCode=$rc;linux=$linux} | ConvertTo-Json -Depth 8 -Compress
