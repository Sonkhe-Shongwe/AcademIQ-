"""Linux-only bounded capture for trusted synthetic suites; no shell or uploads."""
import os
import selectors
import signal
import subprocess
import time
from pathlib import Path


class CaptureError(RuntimeError):
    pass


def require(ok, code):
    if not ok:
        raise CaptureError(code)


def live_group(pgid):
    """Linux process-group snapshot, excluding zombies (no executing code)."""
    members = []
    for entry in Path('/proc').iterdir():
        if not entry.name.isdigit():
            continue
        try:
            fields = (entry / 'stat').read_text().rsplit(')', 1)[1].split()
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            continue
        if int(fields[2]) == pgid and fields[0] not in ('Z', 'X'):
            members.append(int(entry.name))
    return members


def capture(argv, cwd, env, mask, timeout, out, err, cap=2*1024*1024):
    """Separate per-stream caps, monotonic deadline, owned process-group settlement.

    Caller owns exclusive files/fixture and fixed command. Linux procfs required.
    Trusted suites must not escape their session. No containment of hostile code.
    Do not reap group leader until group has settled, to anchor its numeric ID.
    """
    require(os.name == 'posix' and os.getuid() != 0 and Path('/proc/self/stat').is_file(), 'LINUX_NONROOT_REQUIRED')
    require(isinstance(argv, list) and argv and Path(argv[0]).is_absolute() and all(isinstance(x, str) for x in argv), 'COMMAND_REQUIRED')
    require(mask in (0o022, 0o077) and 0 < timeout <= 300 and type(cap) is int and 1 <= cap <= 2*1024*1024, 'CAPTURE_LIMIT')
    start = time.monotonic()
    deadline = start + timeout
    counts = [0, 0]
    status = 'PROCESS_COMPLETE'
    exit_code = None
    proc = None
    sel = selectors.DefaultSelector()
    try:
        proc = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                start_new_session=True, umask=mask, close_fds=True)
        for i, pipe in enumerate((proc.stdout, proc.stderr)):
            os.set_blocking(pipe.fileno(), False)
            sel.register(pipe, selectors.EVENT_READ, i)
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                status = 'TIMEOUT'
                break
            for key, _ in sel.select(min(remaining, 0.05)) if sel.get_map() else ():
                try:
                    chunk = os.read(key.fileobj.fileno(), 65536)
                except BlockingIOError:
                    continue
                if not chunk:
                    sel.unregister(key.fileobj)
                    continue
                i = key.data
                keep = chunk[:cap-counts[i]]
                (out, err)[i].write(keep)
                counts[i] += len(keep)
                if len(keep) != len(chunk):
                    status = 'OUTPUT_LIMIT'
                    break
            if status != 'PROCESS_COMPLETE':
                break
            exited = os.waitid(os.P_PID, proc.pid, os.WEXITED | os.WNOHANG | os.WNOWAIT)
            if exited is not None and not sel.get_map():
                if live_group(proc.pid):
                    status = 'DESCENDANT_ACTIVE'
                break
            if not sel.get_map():
                time.sleep(min(0.02, max(0, remaining)))
    except OSError:
        status = 'EXECUTION_ERROR'
    except BaseException:
        status = 'INTERRUPTED'
        raise
    finally:
        sel.close()
        if proc is not None:
            # The unreaped leader anchors its group ID. No kill by name or global process scan action.
            if status != 'PROCESS_COMPLETE' or live_group(proc.pid):
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            settle = time.monotonic() + 2
            while live_group(proc.pid) and time.monotonic() < settle:
                time.sleep(0.02)
            if live_group(proc.pid):
                status = 'PROCESS_CUSTODY_UNKNOWN'
            try:
                exit_code = proc.wait(timeout=max(0.01, settle-time.monotonic()))
            except subprocess.TimeoutExpired:
                status = 'PROCESS_CUSTODY_UNKNOWN'
            for pipe in (proc.stdout, proc.stderr):
                pipe.close()
    if status == 'PROCESS_COMPLETE' and exit_code != 0:
        status = 'PROCESS_FAILED'
    return {'status': status, 'exitCode': exit_code, 'stdoutBytes': counts[0],
            'stderrBytes': counts[1], 'elapsedMs': int((time.monotonic()-start)*1000)}
