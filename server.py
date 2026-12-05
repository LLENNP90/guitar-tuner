from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
from mpm import detect_pitch, frequency_to_note, NoteInfo
from dataclasses import dataclass

# Type dataclass
@dataclass
class PitchRequest:
    buf: list[float]
    sample_rate: int

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Hello World"}

@app.get("/health")
def health():
    return {"status": "healthy"}

@app.post("/pitch")
def pitch(request: PitchRequest):
    buf = np.asarray(request.buf, dtype=np.float64)
    detected = detect_pitch(buf, request.sample_rate)

    if detected is None or detected.frequency <= 0:
        return {"note": None}

    note = frequency_to_note(detected.frequency)
    return {
        "name": note.name,
        "octave": note.octave,
        "cents": note.cents,
        "frequency": detected.frequency,
        "clarity": detected.clarity
    }