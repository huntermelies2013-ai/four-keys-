#!/usr/bin/env python3
"""Four Keys Games release helper.

Run it from the repo folder before you upload a new version:
    python3 tools/release.py "What's new in this version"

It does three things:
 1. Checks every .js file for typos that would break the site (needs Node.js; skipped if Node isn't installed).
 2. Adds 1 to the number in tools/VERSION and stamps every script and style link with ?v=<number>,
    so browsers load the newest files instead of old saved copies.
 3. Updates README.md: the play links, the version in the site footer, and adds a row to the version history.
"""
import glob, os, re, shutil, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION_FILE = os.path.join("tools", "VERSION")
os.chdir(ROOT)
SITE = "https://huntermelies2013-ai.github.io/four-keys-/"

def check_js():
    node = shutil.which("node")
    if not node:
        print("Node.js not found, skipping the code check.")
        return True
    ok = True
    for f in sorted(glob.glob("js/*.js")):
        r = subprocess.run([node, "--check", f], capture_output=True, text=True)
        if r.returncode:
            ok = False
            print("Problem in", f, "\n", r.stderr.strip())
    return ok

def stamp(v):
    for f in glob.glob("*.html") + glob.glob("games/*.html") + glob.glob("pages/*.html"):
        s = open(f, encoding="utf-8").read()
        t = re.sub(r'((?:src|href)=")((?:\.\./)?(?:js|css)/[A-Za-z0-9_-]+\.(?:js|css))(?:\?v=\w+)?"', lambda m: m.group(1) + m.group(2) + "?v=" + v + '"', s)
        t = re.sub(r'(<span id="ver">)v\d+(</span>)', lambda m: m.group(1) + "v" + v + m.group(2), t)
        if t != s: open(f, "w", encoding="utf-8").write(t)
    for f in glob.glob("js/*.js"):
        s = open(f, encoding="utf-8").read()
        t = re.sub(r'(from\s*"\./)([A-Za-z0-9_-]+\.js)(?:\?v=\w+)?"', lambda m: m.group(1) + m.group(2) + "?v=" + v + '"', s)
        if t != s: open(f, "w", encoding="utf-8").write(t)

def readme(v, note):
    if not os.path.exists("README.md"): return
    s = open("README.md", encoding="utf-8").read()
    s = re.sub(r"latest version \(v\d+\)\]\(([^)?]*)\?v=\d+\)", lambda m: "latest version (v" + v + ")](" + m.group(1) + "?v=" + v + ")", s)
    s = re.sub(r"^Latest: \S+", "Latest: " + SITE + "?v=" + v, s, flags=re.M)
    if note:
        row = "| v%s | %s?v=%s | %s |" % (v, SITE, v, note.replace("|", "/"))
        s = s.replace("|---|---|---|\n", "|---|---|---|\n" + row + "\n", 1)
    open("README.md", "w", encoding="utf-8").write(s)

if __name__ == "__main__":
    note = " ".join(sys.argv[1:]).strip()
    if not check_js():
        sys.exit("Fix the problems above, then run this again. Nothing was changed.")
    v = str(int(open(VERSION_FILE).read().strip() or "0") + 1)
    open(VERSION_FILE, "w").write(v + "\n")
    stamp(v); readme(v, note)
    print("Version v%s is ready (%s). Upload all the changed files." % (v, datetime.date.today()))
    if not note: print('Tip: add what changed, like: python3 tools/release.py "New map for Sumo Smash"')
