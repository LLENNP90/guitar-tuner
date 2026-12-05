import math
from dataclasses import dataclass

import numpy as np

NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "Bb", "B"]

MIN_FREQ = 70.0
MAX_FREQ = 1000.0
SILENCE_RMS = 0.01
MIN_CLARITY = 0.6
PEAK_RATIO = 0.9

#Type aliases
@dataclass(frozen=True)
class PitchResult:
    frequency: float
    clarity: float

@dataclass(frozen=True)
class NoteInfo:
    name: str
    octave: int
    midi: int
    cents: float

def rms(buf: np.ndarray) -> float:
    if buf.size == 0:
        return 0.0
    return float(np.sqrt(np.mean(np.square(buf, dtype=np.float64))))

def remove_mean(buf: np.ndarray) -> np.ndarray:
    x = np.asarray(buf, dtype=np.float64)
    return x - x.mean()

def compute_nsdf(buf: np.ndarray, max_lag: int, window: int) -> np.ndarray:
    nsdf = np.zeros(max_lag + 1, dtype=np.float64)
    
    for tau in range(1, max_lag + 1):
        acf = 0
        energy = 0
        for i in range(window):
            a = buf[i]
            b = buf[i + tau]
            acf += a * b 
            energy += np.square(a) + np.square(b)
        nsdf[tau] =2 *  acf / energy if energy > 0 else 0.0
    return nsdf

def detect_pitch(buf: np.ndarray, sample_rate: int) -> PitchResult | None:
    if rms(buf) < SILENCE_RMS:
        return PitchResult(0.0, 0.0)

    x = remove_mean(buf)
    min_lag = math.ceil(sample_rate / MAX_FREQ)
    max_lag = math.ceil(sample_rate / MIN_FREQ)
    window = min(len(x) - max_lag - 2, 2048)
    nsdf = compute_nsdf(x, max_lag + 1, window)

    # Peak picking
    peaks = []
    tau = 1
    # Skip first peak 
    while tau <= max_lag and nsdf[tau] > 0: tau += 1

    while tau <= max_lag:
        while tau <= max_lag and nsdf[tau] <= 0:
            tau += 1

        lobe_max = -1 # -1 means no peak (maximum lag) 
        while tau <= max_lag and nsdf[tau] > 0:
            if lobe_max < 0 or nsdf[tau] > nsdf[lobe_max]:
                lobe_max = tau
            tau += 1
        if lobe_max >= min_lag:
            peaks.append(lobe_max)
    print(peaks)
    if len(peaks) == 0:
        return None
        # return PitchResult(0.0, 0.0)
    
    # Peak picking
    best = 0
    for peak in peaks:
        best = max(best, nsdf[peak]) # find the best peak for threshold
    if best < MIN_CLARITY:
        return None

    chosen = next((peak for peak in peaks if nsdf[peak] >= PEAK_RATIO * best), None)
    print(chosen)

    # Parabolic Interpolation
    # This uses three points so we take +- 1 from the chosen
    # y = ax^2 + bx + c
    
    # a
    
    a = nsdf[chosen - 1]
    b = nsdf[chosen]
    c = nsdf[chosen + 1]
    denom = 2 * (a - 2 * b + c)
    shift = (a - c) / denom if denom != 0 else 0

    exact_lag = chosen + shift

    frequency = sample_rate / exact_lag
    print(frequency, b)
    return PitchResult(frequency, b)

    # dont do this shouldnt take first peak
    # max_idx = np.argmax(nsdf[min_lag:]) + min_lag
    # frequency = sample_rate / max_idx
    # clarity = nsdf[max_idx] if max_idx > 0 else 0.0
    # return PitchResult(frequency, clarity)


# formula: f(n) = 440 * 2^((n-69)/12) where n is MIDI
def frequency_to_note(frequency: float) -> NoteInfo:
    midi = 12 * math.log2(frequency/440) + 69
    exact_midi = round(midi)
    note = NOTES[exact_midi % 12]
    cents = (midi - exact_midi) * 100
    octave = math.ceil((exact_midi - 24 )/ 12)

    # note2 = NOTES[math.ceil(12* math.log2(frequency/440) + 69) % 12]
    print(note)
    return NoteInfo(note, octave, exact_midi, cents)

if __name__ == "__main__":

    sr = 48000 
    t = np.arange(4096) / sr
    x = 0.3 * np.sin(2 * np.pi * 82.75 * t)

    max_lag = math.ceil(sr / 70)
    window = 2048
    
    nsdf = compute_nsdf(remove_mean(x), max_lag + 1, window)
    print("1", nsdf[1])
    print("436", nsdf[436])
    print(detect_pitch(x, sr))
    
    print(frequency_to_note(detect_pitch(x,sr).frequency))