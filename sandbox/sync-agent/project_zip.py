"""Write a filtered workspace ZIP to stdout. Never emit file contents to logs."""
import os
import re
import shutil
import stat
import sys
import tempfile
import zipfile


EXCLUDED = {"node_modules", ".git", "dist", ".ssh", ".aws", ".kube", ".gnupg",
            ".docker", ".npmrc", ".yarnrc", ".pypirc", ".netrc", ".git-credentials",
            "kubeconfig", "auth.json", "application_default_credentials.json"}
PRIVATE_NAME = re.compile(
    r"\.env|secret|credential|password|private[-_]?key|api[-_]?key|"
    r"service[-_]?account|key(store|chain)|(?:^|[._-])tokens?(?:$|[._-])|"
    r"^id_(rsa|dsa|ecdsa|ed25519)|\.(?:key|pem|p12|pfx|jks|kdbx)$", re.I)
PRIVATE_DATA = re.compile(
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:AKIA|ASIA)[A-Z0-9]{16}|"
    rb"(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|gsk_|xox[baprs]-)[\w-]{16,}|"
    rb"AIza[\w-]{35}|://[^/\s:@]+:[^/\s@]+@|"
    rb"(?:password|passwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token)"
    rb"[\w-]{0,16}['\"]?\s*[:=]\s*['\"][^'\"$\s]{4,}", re.I)


def include(name):
    return (name.casefold() not in EXCLUDED and not PRIVATE_NAME.search(name)
            and "\\" not in name and ":" not in name and all(ord(c) >= 32 for c in name))


def write_archive(root):
    with zipfile.ZipFile(sys.stdout.buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for directory, dirs, files, parent in os.fwalk(root, follow_symlinks=False):
            dirs[:] = [d for d in dirs if include(d)]
            for name in files:
                if not include(name) or not stat.S_ISREG(os.stat(name, dir_fd=parent, follow_symlinks=False).st_mode):
                    continue
                fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=parent)
                with os.fdopen(fd, "rb") as source, tempfile.SpooledTemporaryFile(max_size=1024 * 1024) as copy:
                    if not stat.S_ISREG(os.fstat(fd).st_mode):
                        continue
                    tail = b""
                    for chunk in iter(lambda: source.read(65536), b""):
                        if PRIVATE_DATA.search(tail + chunk):
                            break
                        copy.write(chunk)
                        tail = chunk[-1024:]
                    else:
                        copy.seek(0)
                        relative = os.path.relpath(os.path.join(directory, name), root)
                        with archive.open(relative, "w", force_zip64=True) as entry:
                            shutil.copyfileobj(copy, entry)


if __name__ == "__main__":
    write_archive("/workspace")
