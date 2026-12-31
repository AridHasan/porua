#!/usr/bin/env python3
"""Finds the clearest Bangladeshi women's voices in Mozilla Common Voice, so you can listen and choose one.

1. Make a free account on mozilladatacollective.com and download "Common Voice Scripted Speech - Bengali" (one large .tar.gz).
2. Install ffmpeg, then:   python3 find_women.py  the-file.tar.gz
   This writes women/listen.mp3 (every candidate says her number's sentences in turn) and women/list.txt.
3. Tell which number you like, and keep her recordings for training:   python3 find_women.py  the-file.tar.gz  --keep 3

The recordings are free to use (CC0), but the download terms forbid two things: finding out who a speaker is, and putting the recordings online again.
Keep the women/ folder on your own computer."""
import argparse, collections, csv, io, os, re, shutil, struct, subprocess, sys, tarfile, zipfile

NOT_BD = re.compile(r"india|west bengal|kolkata|calcutta|tripura|assam|ভারত|পশ্চিমবঙ্গ|কলকাতা|ত্রিপুরা|আসাম", re.I)
BD = re.compile(r"bangladesh|dhaka|chitta|sylhet|khulna|rajshahi|barisal|rangpur|mymensingh|comilla|noakhali|বাংলাদেশ|ঢাকা|চট্টগ্রাম|সিলেট|খুলনা|রাজশাহী|বরিশাল|রংপুর|ময়মনসিংহ|কুমিল্লা|নোয়াখালী", re.I)

def tables(path):
    """All rows about recordings, from every table in the download."""
    rows, seen = [], set()
    with tarfile.open(path) as tar:
        for m in tar:
            if not re.search(r"/(validated|other|train|dev|test)\.tsv$", m.name): continue
            for r in csv.DictReader(io.TextIOWrapper(tar.extractfile(m), "utf-8", newline=""), delimiter="\t", quoting=csv.QUOTE_NONE):
                if r["path"] not in seen: seen.add(r["path"]); rows.append(r)
    return rows

def choose(rows, need):
    """Women with enough recordings that nobody voted down, those who say they are from Bangladesh first."""
    who = collections.defaultdict(list)
    for r in rows:
        if (r.get("gender") or "").lower().startswith("female") and int(r.get("down_votes") or 0) <= int(r.get("up_votes") or 0): who[r["client_id"]].append(r)
    out = []
    for k, v in who.items():
        a = " ".join({r.get("accents") or "" for r in v})
        if len(v) >= need and not NOT_BD.search(a): out.append((bool(BD.search(a)), len(v), k, a.strip()))
    return who, sorted(out, reverse=True)

def pcm(data):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", "24000", "pipe:1"], input=data, capture_output=True)
    return struct.unpack(f"<{len(p.stdout) // 2}h", p.stdout[: len(p.stdout) // 2 * 2])

def quiet(x):
    """How far the voice stands above the background, in dB. Studio recordings have 40 or more."""
    n = 480; e = sorted((sum(v * v for v in x[i:i + n]) / n) for i in range(0, len(x) - n, n))
    if len(e) < 20: return 0
    import math
    low, high = sum(e[: len(e) // 10 or 1]) / (len(e) // 10 or 1), sum(e[-len(e) // 5:]) / len(e[-len(e) // 5:])
    return 10 * math.log10((high + 1) / (low + 1))

def fetch(path, names):
    names, got = set(names), {}
    with tarfile.open(path) as tar:
        for m in tar:
            b = os.path.basename(m.name)
            if b in names:
                got[b] = tar.extractfile(m).read()
                if len(got) == len(names): break
    return got

def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("file"); a.add_argument("--keep", type=int, help="number from women/list.txt"); a.add_argument("--need", type=int, default=300, help="fewest recordings a woman must have"); a.add_argument("--show", type=int, default=8); a.add_argument("--out", default="women"); o = a.parse_args()
    if not shutil.which("ffmpeg"): sys.exit("Please install ffmpeg first.")
    os.makedirs(o.out, exist_ok=True); listed = os.path.join(o.out, "list.txt")
    print("Reading the tables. This goes through the whole file and takes a while."); who, best = choose(tables(o.file), o.need)
    if o.keep:
        ids = dict(l.split("\t")[:2] for l in open(listed, encoding="utf-8") if l[:1].isdigit())
        if str(o.keep) not in ids: sys.exit(f"There is no number {o.keep} in {listed}.")
        rows = who[ids[str(o.keep)]]; clips = fetch(o.file, [r["path"] for r in rows]); z = os.path.join(o.out, f"woman-{o.keep}.zip")
        with zipfile.ZipFile(z, "w") as f:
            f.writestr("text.tsv", "".join(f"{r['path']}\t{r['sentence']}\n" for r in rows if r["path"] in clips))
            for k, d in clips.items(): f.writestr("clips/" + k, d)
        return print(f"Saved {len(clips)} recordings in {z}.")
    if not best: sys.exit(f"No woman with {o.need} recordings or more. Try --need 150.")
    print(f"{len(best)} women have enough recordings. Listening to the first {min(len(best), o.show * 4)}."); pool = best[: o.show * 4]
    pick = {k: [r["path"] for r in sorted(who[k], key=lambda r: -len(r["sentence"]))[len(who[k]) // 4:][:12]] for _, _, k, _ in pool}; clips = fetch(o.file, [p for v in pick.values() for p in v]); score = []
    for bd, n, k, acc in pool:
        s = [(quiet(x), x) for x in (pcm(clips[p]) for p in pick[k] if p in clips)]; s.sort(key=lambda t: -t[0])
        if s: score.append((sorted(t[0] for t in s)[len(s) // 2], bd, n, k, acc, [t[1] for t in s[:3]]))
    score.sort(key=lambda t: (-t[1], -t[0])); score = score[: o.show]; sound = []
    with open(listed, "w", encoding="utf-8") as f:
        f.write("number\tspeaker code\trecordings\tclearness (dB)\tfrom\n")
        for i, (q, bd, n, k, acc, x) in enumerate(score, 1):
            f.write(f"{i}\t{k}\t{n}\t{q:.0f}\t{acc or 'not said'}\n"); print(f"{i}: {n} recordings, clearness {q:.0f} dB, accent: {acc or 'not said'}")
            for b in range(i): sound += [int(6000 * ((j // 27) % 2 * 2 - 1)) for j in range(1600)] + [0] * 2400 # as many beeps as her number
            for c in x: sound += list(c) + [0] * 9600
            sound += [0] * 14400
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-b:a", "96k", os.path.join(o.out, "listen.mp3")], input=struct.pack(f"<{len(sound)}h", *sound), check=True)
    print(f"Now listen to {os.path.join(o.out, 'listen.mp3')}. Each woman starts with as many beeps as her number.")

if __name__ == "__main__": main()
