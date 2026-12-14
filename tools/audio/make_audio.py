"""Record every example as an MP3 in Iris's reading voice.

Voice: Chatterbox TTS (Resemble AI, MIT license), matched to a short reference clip
(tools/audio/voice-reference.wav, spoken by Kokoro's "af_heart" voice, Apache 2.0).

Files are named by a hash of the spoken text, so changing an example's text makes a new
recording and old ones are never used by mistake. Already-made files are skipped, so the
script can be stopped and started again.

Needs: pip install chatterbox-tts   (and ffmpeg)
Run:   python3 tools/audio/make_audio.py            then  python3 tools/audio/make_manifest.py
"""
import hashlib, json, os, re, subprocess, sys, tempfile, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "audio")
REF = os.path.join(ROOT, "tools", "audio", "voice-reference.wav")
VOICE = "cb-heart-1"          # part of the hash: change it to re-record everything
GREETING = "Hi, detective! This is how I will read each example. Listen closely!"


def load_items():
    """Every example in js/data/content.js, with the same ids the app uses."""
    data = {}
    for line in open(os.path.join(ROOT, "js", "data", "content.js"), encoding="utf-8"):
        m = re.match(r"window\.(\w+) = (.*);$", line.strip())
        if m:
            data[m.group(1)] = json.loads(m.group(2))
    items = [("greeting", GREETING)]
    for s in data["SETS"]:
        for i, it in enumerate(s["items"]):
            items.append((s["id"] + ":" + str(i), it[0]))
    for sec, lst in data["GUIDE"].items():
        for i, it in enumerate(lst):
            items.append(("G" + sec + ":" + str(i), it[0]))
    return items


def speech_text(t):
    """Small fixes so the reader says things the way a person would."""
    t = re.sub(r"^(TV |Radio |Magazine |Newspaper |Billboard |Television )?[Aa]d( for [^:]{1,60})?:", lambda m: m.group(0)[:-1] + ".", t)
    # A long run of capital letters gets spelled out letter by letter, so read it as normal words.
    t = re.sub(r"\b[A-Z][A-Z’']+(?:\s+[A-Z][A-Z’']*){3,}\b", lambda m: m.group(0)[0] + m.group(0)[1:].lower(), t)
    return t


def file_for(text):
    h = hashlib.sha1((VOICE + "|" + speech_text(text)).encode("utf-8")).hexdigest()[:16]
    return h + ".mp3"


def chunks(text):
    """Lines, then sentences, packed into pieces of at most ~280 characters."""
    out = []
    # The model sometimes stops where a quote opens, so a quote starts its own piece.
    lines = []
    for line in speech_text(text).split("\n"):
        lines += [p for p in re.split(r"(?<=[:,.])\s+(?=[“\"])", line) if p.strip()]
    for line in lines:
        sents = re.findall(r"[^.!?]+[.!?]+[\"”’')]*\s*|[^.!?]+$", line) or [line]
        cur = ""
        for s in sents:
            if cur and len(cur) + len(s) > 280:
                out.append((cur.strip(), False)); cur = ""
            cur += s
        if cur.strip():
            out.append((cur.strip(), True))   # True: end of a line, so a longer pause follows
    return out


def main():
    import torch, torchaudio as ta
    torch.set_num_threads(int(os.environ.get("THREADS", "4")))
    import perth
    if perth.PerthImplicitWatermarker is None:      # optional component; skip if it can't load
        perth.PerthImplicitWatermarker = perth.DummyWatermarker
    from chatterbox.tts import ChatterboxTTS
    model = ChatterboxTTS.from_pretrained(device="cpu")
    model.prepare_conditionals(REF, exaggeration=0.4)
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])       # optional: ids to (re)record, e.g. after a failed check
    seed = int(os.environ.get("SEED", "7"))
    todo = [(i, t) for i, t in load_items() if (i in only) or (not only and not os.path.exists(os.path.join(OUT, file_for(t))))]
    print(len(todo), "to record", flush=True)
    start = time.time()
    for n, (iid, text) in enumerate(todo, 1):
        parts = []
        for piece, eol in chunks(text):
            torch.manual_seed(seed)
            # Quote marks aren't spoken, and a piece that starts with one can come out garbled.
            w = model.generate(re.sub(r"[“”\"]", "", piece).strip(), exaggeration=0.4, cfg_weight=0.5)
            parts += [w, torch.zeros(1, int(model.sr * (0.55 if eol else 0.3)))]
        wav = torch.cat(parts[:-1], dim=1)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            ta.save(tmp.name, wav, model.sr)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse",
                        "-ac", "1", "-b:a", "40k", os.path.join(OUT, file_for(text))], check=True)
        os.unlink(tmp.name)
        el = time.time() - start
        print(f"{n}/{len(todo)} {iid} {wav.shape[-1] / model.sr:.1f}s  (elapsed {el / 60:.0f} min, left ~{el / n * (len(todo) - n) / 60:.0f} min)", flush=True)


if __name__ == "__main__":
    main()
