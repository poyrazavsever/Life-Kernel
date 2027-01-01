"""Writes down speech with a Whisper model on this computer. One line of JSON and the sound come in, one line of JSON goes out."""
import json
import os
import re
import sys

import numpy as np
import faster_whisper.transcribe as engine
from faster_whisper import WhisperModel
from faster_whisper.vad import VadOptions, get_speech_timestamps

RATE = 16000
# What the model makes up when it hears only noise: credits of the subtitles it learned from.
MADE_UP = re.compile(r"^\W*(altyaz[ıi].{0,20}|izlediğiniz için teşekkür.{0,12}|abone ol.{0,40}|thanks? (you )?for watching.{0,10}|subtitles by.{0,60})\W*$", re.IGNORECASE)
frames = 3000


def fitted(array, length=3000, *, axis=-1):
    """Whisper looks at 30 seconds whatever it gets. A sentence needs only its own length, which takes a fraction of the time."""
    size = array.shape[axis]
    if size >= frames:
        return array[..., :frames]
    return np.pad(array, [(0, 0)] * (array.ndim - 1) + [(0, frames - size)])


engine.pad_or_trim = fitted


def write(model, sound, ask):
    global frames
    if not get_speech_timestamps(sound, VadOptions(threshold=0.35, min_speech_duration_ms=120)):
        return ""
    seconds = len(sound) / RATE
    frames = min(3000, int((seconds + 3) * 50) * 2)
    segments, _ = model.transcribe(
        sound, language=ask["lang"], beam_size=3, repetition_penalty=1.1, temperature=[0.0, 0.4], initial_prompt=ask.get("prompt") or None,
        without_timestamps=True, condition_on_previous_text=False, max_new_tokens=min(220, int(seconds * 9) + 24),
    )
    text = " ".join(part.text.strip() for part in segments).strip()
    return "" if MADE_UP.match(text) else text


def main():
    if hasattr(os, "nice"):
        os.nice(5)
    source, out = sys.stdin.buffer, sys.stdout
    sys.stdout = sys.stderr
    out.reconfigure(encoding="utf-8")
    model = WhisperModel(sys.argv[1], device="cpu", compute_type="int8", cpu_threads=int(sys.argv[2]), local_files_only=True)

    def answer(value):
        out.write(json.dumps(value, ensure_ascii=False) + "\n")
        out.flush()

    answer({"ready": True})
    for line in iter(source.readline, b""):
        ask = json.loads(line)
        sound = np.frombuffer(source.read(ask["bytes"]), dtype="<i2").astype(np.float32) / 32768
        try:
            answer({"id": ask["id"], "text": write(model, sound, ask)})
        except Exception as error:  # the next sentence may work
            answer({"id": ask["id"], "error": str(error)[:300]})


main()
