import subprocess as sp, tempfile, os, json, hashlib, sys, sqlite3, platform
from pathlib import Path
from importlib.metadata import distribution
results=[]
def check(n,b): results.append({'name':n,'passed':bool(b)})
with tempfile.TemporaryDirectory() as d:
    env={**os.environ,'GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':os.devnull,'GIT_AUTHOR_NAME':'Synthetic','GIT_AUTHOR_EMAIL':'synthetic@example.invalid','GIT_COMMITTER_NAME':'Synthetic','GIT_COMMITTER_EMAIL':'synthetic@example.invalid'}
    def git(*args, data=None): return sp.run(['git','-C',d,*args],input=data,text=True,capture_output=True,env=env)
    def out(*args,data=None):
        p=git(*args,data=data); assert p.returncode==0,p.stderr;return p.stdout.strip()
    out('init','--bare','-q'); tree=out('mktree',data=''); a=out('commit-tree',tree,data='initial\n'); b=out('commit-tree',tree,'-p',a,data='candidate\n'); c=out('commit-tree',tree,'-p',a,data='competing\n')
    ref='refs/heads/probe';out('update-ref',ref,a,'0'*40)
    check('expected initial parent verified',out('rev-parse',ref)==a)
    out('update-ref',ref,b,a)
    check('compare-and-swap update and parent verified',out('rev-parse',ref)==b and out('rev-parse',b+'^')==a)
    check('stale expected parent refused',git('update-ref',ref,c,a).returncode!=0)
    check('stale attempt leaves live ref unchanged',out('rev-parse',ref)==b)
    # Lost response after successful write: independently observe intended result before retry.
    observed=out('rev-parse',ref)
    check('lost response reconciles to committed candidate',observed==b and out('rev-parse',observed+'^')==a)
    check('repeat stale write refused',git('update-ref',ref,b,a).returncode!=0 and out('rev-parse',ref)==b)
    check('competing commit not published',out('rev-parse',ref)!=c)
    check('only synthetic ref exists',out('for-each-ref','--format=%(refname)')==ref)
names=['pypdf','pdfplumber','pdfminer.six','pypdfium2','Pillow','reportlab','cryptography','charset-normalizer','cffi','pycparser']
packages=[]
for n in names:
    dist=distribution(n); files=[]
    for p in dist.files or []:
        if 'dist-info/' in str(p) and ('license' in str(p).lower() or 'copying' in str(p).lower()) and p.locate().is_file():
            files.append({'name':str(p).split('dist-info/',1)[1],'sha256':hashlib.sha256(p.locate().read_bytes()).hexdigest()})
    packages.append({'name':n,'version':dist.version,'license':dist.metadata.get('License-Expression') or (dist.metadata.get('License') or '')[:120],'licenseFiles':len(files),'licenseManifestSha256':hashlib.sha256(json.dumps(sorted(files,key=lambda x:x['name']),sort_keys=True,separators=(',',':')).encode()).hexdigest()})
print(json.dumps({'sourceSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'environment':{'python':platform.python_version(),'sqlite':sqlite3.sqlite_version,'git':sp.check_output(['git','--version'],text=True).strip(),'system':platform.system()},'results':results,'passed':sum(r['passed'] for r in results),'failed':sum(not r['passed'] for r in results),'packages':packages},indent=2))
sys.exit(0 if all(r['passed'] for r in results) else 1)
