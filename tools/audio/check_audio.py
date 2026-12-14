"""Check every recording with speech recognition (Whisper) and list the ones that don't match.

For each question, the recording is transcribed and compared word by word with the text.
Recordings whose word error rate is above the limit are written to tools/audio/check.json,
so they can be re-recorded (make_audio.py <ids>, with a different SEED) or skipped.

Needs: pip install transformers torch librosa soundfile
Run:   python3 tools/audio/check_audio.py [limit, default 0.2] [ids...]
"""
import json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_audio import ROOT, OUT, load_items, file_for, speech_text, ORD

NUM = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten"}
SAME = {"ad": "add", "ads": "adds", "ok": "okay", "mr": "mister", "mrs": "missus", "dr": "doctor", "vs": "versus", "percent": "%"}


def words(t):
    t = unicodedata.normalize("NFKD", t).lower().replace("’", "'").replace("‘", "'")
    t = re.sub(r"(\d),(\d)", r"\1\2", t)
    t = re.sub(r"\b(\d{1,2})(st|nd|rd|th)\b", lambda m: ORD[int(m.group(1))] if int(m.group(1)) < len(ORD) else m.group(0), t)
    t = t.replace("twenty-", "twenty ").replace("thirty-", "thirty ").replace("u.s.", "u s")
    t = t.replace("%", " percent ")
    t = re.sub(r"\b([abcd])(\d)", r"\1 \2", t)  # Whisper writes "A: 8." as "A8"
    ws = re.findall(r"[a-z0-9']+", t)
    out = []
    for w in ws:
        w = w.strip("'")
        w = NUM.get(w, w)
        w = SAME.get(w, w)
        if w: out.append(w)
    return out


def wer(ref, hyp):
    r, h = words(ref), words(hyp)
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            cur = min(d[j] + 1, d[j - 1] + 1, prev + (r[i - 1] != h[j - 1]))
            prev, d[j] = d[j], cur
    return d[len(h)] / max(1, len(r))


def main():
    import numpy as np, librosa
    from transformers import pipeline
    limit = float(sys.argv[1]) if len(sys.argv) > 1 and re.match(r"^[\d.]+$", sys.argv[1]) else 0.2
    only = set(a for a in sys.argv[1:] if not re.match(r"^[\d.]+$", a))
    asr = pipeline("automatic-speech-recognition", model="openai/whisper-small.en", device="cpu")
    report, seen = {}, {}
    cpath = os.path.join(ROOT, "tools", "audio", "heard.json")  # what Whisper heard, by file, so a run can resume
    cache = json.load(open(cpath)) if os.path.exists(cpath) else {}
    items = [(i, t) for i, t in load_items() if (not only or i in only)]
    for n, (iid, text) in enumerate(items, 1):
        f = os.path.join(OUT, file_for(text))
        if not os.path.exists(f): continue
        if f in seen: report[iid] = dict(report[seen[f]], same_as=seen[f]); continue
        name = os.path.basename(f)
        if name in cache: heard = cache[name]
        else:
            a, _ = librosa.load(f, sr=16000, mono=True)
            # long-form mode: chunked mode often stopped before the A-D choices
            heard = cache[name] = asr(a.astype(np.float32), return_timestamps=True)["text"].strip()
            json.dump(cache, open(cpath, "w"), ensure_ascii=False)
        e = wer(speech_text(text), heard)
        report[iid] = {"wer": round(e, 3), "heard": heard, "text": text}
        seen[f] = iid
        if e > limit: print(f"{n}/{len(items)} {iid} WER {e:.2f}\n   text:  {text}\n   heard: {heard}", flush=True)
    bad = {k: v for k, v in report.items() if v["wer"] > limit}
    path = os.path.join(ROOT, "tools", "audio", "check.json")
    json.dump({"limit": limit, "bad": bad, "checked": len(report)}, open(path, "w"), indent=1, ensure_ascii=False)
    print(len(report), "checked,", len(bad), "above", limit)


if __name__ == "__main__":
    main()
