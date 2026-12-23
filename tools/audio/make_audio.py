"""Record every question as an MP3 in Orbit's reading voice: category, question and the four choices.

Voice: Chatterbox TTS (Resemble AI, MIT license), matched to a short reference clip
(tools/audio/voice-reference.wav, spoken by Kokoro's "af_heart" voice, Apache 2.0).

Files are named by a hash of the spoken text, so changing a question's text makes a new
recording and old ones are never used by mistake. Already-made files are skipped, so the
script can be stopped and started again.

Needs: pip install chatterbox-tts num2words   (and ffmpeg)
Run:   python3 tools/audio/make_audio.py            then  python3 tools/audio/make_manifest.py
"""
import hashlib, json, os, re, subprocess, sys, tempfile, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "audio")
REF = os.path.join(ROOT, "tools", "audio", "voice-reference.wav")
VOICE = "cb-heart-1"          # part of the hash: change it to re-record everything
GREETING = "Hi, reporter! This is how I will read each question. Listen closely!"
L = "ABCD"


SPELL_TEXTS = set()   # texts of the questions listed in spell.txt: their numbers are read as words


def load_items():
    """Every question in js/data/questions.js, with the same ids and words the app uses (Engine.sayText)."""
    src = open(os.path.join(ROOT, "js", "data", "questions.js"), encoding="utf-8").read()
    data = {k: json.loads(v) for k, v in re.findall(r"^window\.(CATS|QUESTIONS) = (.*?);$", src, re.M | re.S)}
    items = [("greeting", GREETING)]
    for q in data["QUESTIONS"]:
        items.append((q["id"], say_text(q, data["CATS"])))
    sp = os.path.join(ROOT, "tools", "audio", "spell.txt")
    ids = set(l.split()[0] for l in open(sp) if l.strip() and not l.startswith("#")) if os.path.exists(sp) else set()
    SPELL_TEXTS.update(t for i, t in items if i in ids)
    return items


def say_text(q, cats):
    def dot(s):
        return s if re.search(r"[.!?][\"”’)]*$", s) else s + "."
    t = cats[q["cat"]]["name"] + ". " + dot(q["q"]) + " " + " ".join(L[i] + ": " + dot(c) for i, c in enumerate(q["c"]))
    return t.replace("&", "and")


ORD = ("zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth "
       "fifteenth sixteenth seventeenth eighteenth nineteenth twentieth twenty-first twenty-second twenty-third twenty-fourth "
       "twenty-fifth twenty-sixth twenty-seventh twenty-eighth twenty-ninth thirtieth thirty-first").split()
MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December"


# Numbers the voice misread; spelled out here so it says them right.
SAY = {
    "A: 430,000 years. B: 4,300 years. C: 430 years. D: 43 million years.":
    "A: four hundred thirty thousand years. B: four thousand three hundred years. C: four hundred thirty years. D: forty-three million years.",
    # The voice read this one as "Artemis the second"; NASA says "Artemis two".
    "flew around the Moon on Artemis II.": "flew around the Moon on Artemis two.",
    # A short pause after "once", so it isn't heard as "one secret".
    "released once-secret documents": "released once, secret documents",
}


ROMAN = {
    "Super Bowl LX": "Super Bowl sixty", "Super Bowl LXI": "Super Bowl sixty-one",
    "Leo XIV": "Leo the fourteenth", "Haakon VIII": "Haakon the eighth",
    "Charles III": "Charles the third", "Felipe VI": "Felipe the sixth", "Harald V": "Harald the fifth",
    "World War II": "World War two", "Division II": "Division two",
}


def spell_numbers(t):
    """Write the numbers out in words ("150" -> "one hundred fifty"). The voice misreads some
    numbers written as digits, for example "200th" as "two thousandth"."""
    from num2words import num2words
    def w(n, **kw): return num2words(n, **kw).replace(" and ", " ").replace(",", "")
    def money(m):
        n = m.group(1).replace(",", ""); big = m.group(2) or ""
        return w(float(n) if "." in n else int(n)) + big + " dollars"
    N = r"\d{1,3}(?:,\d{3})+|\d+"                     # 1,500 or 1500, but not the comma in "July 4, 2026"
    t = re.sub(r"([A-Za-z])(\d)", r"\1 \2", t)        # "EF5" -> "EF 5"
    t = re.sub(r"\b(" + MONTHS + r") (\d{1,2})\b", lambda m: m.group(1) + " " + w(int(m.group(2)), to="ordinal"), t)
    t = re.sub(r"\$(" + N + r"(?:\.\d+)?)( (?:million|billion|trillion))?", money, t)
    t = re.sub(r"(" + N + r")(st|nd|rd|th)\b", lambda m: w(int(m.group(1).replace(",", "")), to="ordinal"), t)
    t = re.sub(r"(\d+\.\d+)", lambda m: w(float(m.group(1))), t)
    t = re.sub(r"\b(1[89]\d\d|20\d\d)\b(?!,\d)", lambda m: w(int(m.group(1)), to="year"), t)
    t = re.sub(N, lambda m: w(int(m.group(0).replace(",", ""))), t)
    return t.replace("%", " percent")


def speech_text(t):
    """Small fixes so the reader says things the way a person would."""
    spell = t in SPELL_TEXTS
    for k, v in SAY.items(): t = t.replace(k, v)
    # Roman numerals the voice would spell out as letters ("Super Bowl L X").
    for k, v in ROMAN.items(): t = re.sub(r"\b" + k + r"\b", v, t)
    t = re.sub(r"\bEF(?=\d)", "E F ", t)           # tornado ratings: "EF5" is said "E F five"
    t = re.sub(r"\bEF\b", "E F", t)
    t = t.replace("U.S.", "U S").replace("°F", " degrees Fahrenheit").replace("°C", " degrees Celsius")
    t = re.sub(r"(?<=\d)–(?=\d)", " to ", t).replace("–", " ")
    # "January 1" can come out sounding like another number; read dates as "January first".
    t = re.sub(r"\b(" + MONTHS + r") (\d{1,2})\b(?!,? ?\d{3})", lambda m: m.group(1) + " " + ORD[int(m.group(2))] if int(m.group(2)) <= 31 else m.group(0), t)
    return spell_numbers(t) if spell else t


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
    items = load_items()
    # Optional SHARD="k/n": record only every n-th item, starting at k, so n machines can split the work.
    if os.environ.get("SHARD"):
        k, n = map(int, os.environ["SHARD"].split("/"))
        items = [it for j, it in enumerate(items) if j % n == k]
    todo = [(i, t) for i, t in items if (i in only) or (not only and not os.path.exists(os.path.join(OUT, file_for(t))))]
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
