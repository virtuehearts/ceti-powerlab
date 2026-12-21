#!/usr/bin/env python3
"""Run a command with HF_TOKEN loaded from Jero's Google Doc "Api".

The doc is fetched into memory via hatch_gws_cli, the Kaggle token is
parsed out, and the target command is exec'd with the token in its
environment only. The token value is never printed, logged, or written
to a file. Usage:

    python3 run_with_kaggle_token.py <cmd> [args...]
"""
import json
import os
import re
import subprocess
import sys

DOC_ID = "1i1EmB4r-73PdXqHB0yh9i5zhmMqNnz7zslD6VjDALj8"


def fetch_doc_text():
    # Export the doc as text/plain into an anonymous memfd (never disk).
    fd = os.memfd_create("api-doc", 0)
    try:
        r = subprocess.run(
            ["hatch_gws_cli", "drive", "files", "export",
             "--params", json.dumps({"fileId": DOC_ID,
                                     "mimeType": "text/plain"}),
             "-o", "/proc/self/fd/%d" % fd],
            capture_output=True, text=True, timeout=180, pass_fds=(fd,))
        if r.returncode != 0:
            print("FAIL: doc export failed:", r.stderr.strip()[:300],
                  file=sys.stderr)
            raise SystemExit(1)
        os.lseek(fd, 0, os.SEEK_SET)
        chunks = []
        while True:
            b = os.read(fd, 65536)
            if not b:
                break
            chunks.append(b)
        return b"".join(chunks).decode("utf-8", "replace")
    finally:
        os.close(fd)


def find_hf_token(text):
    # Hugging Face tokens: hf_ + alnum tail.
    m = re.findall(r"hf_[A-Za-z0-9]{20,}", text)
    if m:
        return m[0]
    for line in text.splitlines():
        if "hugging" in line.lower() or "hf_" in line:
            cand = re.findall(r"[A-Za-z0-9_\-]{24,}", line)
            if cand:
                return cand[-1]
    return None


def main():
    if len(sys.argv) < 2:
        print("usage: run_with_hf_token.py <cmd> [args...]",
              file=sys.stderr)
        raise SystemExit(2)
    text = fetch_doc_text()
    tok = find_hf_token(text)
    if not tok:
        print("FAIL: no HF token found in Api doc", file=sys.stderr)
        raise SystemExit(1)
    print("hf token loaded from Api doc (len %d, value withheld)"
          % len(tok), file=sys.stderr)
    env = dict(os.environ)
    env["HF_TOKEN"] = tok
    os.execvpe(sys.argv[1], sys.argv[1:], env)


if __name__ == "__main__":
    main()
