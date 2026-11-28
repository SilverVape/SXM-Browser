import sys
import os

# Restrict threading to prevent SIGSEGV with librosa on Apple Silicon
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
os.environ["VECLIB_MAXIMUM_THREADS"] = "1"
os.environ["NUMEXPR_NUM_THREADS"] = "1"

import json
import numpy as np
import librosa
import warnings

warnings.filterwarnings('ignore')

def get_key_from_chroma(chroma):
    chroma_vals = np.sum(chroma, axis=1)
    
    # Krumhansl-Schmuckler key profiles
    maj_profile = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
    min_profile = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
    
    keys = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    
    best_corr = -1
    best_key = None
    
    for i in range(12):
        # Shift the profiles
        shifted_maj = np.roll(maj_profile, i)
        shifted_min = np.roll(min_profile, i)
        
        corr_maj = np.corrcoef(chroma_vals, shifted_maj)[0, 1]
        corr_min = np.corrcoef(chroma_vals, shifted_min)[0, 1]

        if not np.isnan(corr_maj) and corr_maj > best_corr:
            best_corr = corr_maj
            best_key = f"{keys[i]} Major"
        if not np.isnan(corr_min) and corr_min > best_corr:
            best_corr = corr_min
            best_key = f"{keys[i]} Minor"
            
    return best_key

def analyze(filepath):
    try:
        # Only load the first 30 seconds to speed up analysis
        y, sr = librosa.load(filepath, duration=30.0, sr=22050)
        
        # Extract Key
        chroma = librosa.feature.chroma_stft(y=y, sr=sr)
        key = get_key_from_chroma(chroma)
        
        # Extract Energy (RMS), approximate integrated LUFS, and Peak dBFS
        rms = librosa.feature.rms(y=y)[0]
        mean_rms = float(np.mean(rms))
        rms_total = float(np.sqrt(np.mean(y ** 2))) if len(y) > 0 else 0.0
        peak_amp = float(np.max(np.abs(y))) if len(y) > 0 else 0.0

        lufs = round(20.0 * float(np.log10(rms_total)) - 0.691, 1) if rms_total > 1e-9 else None
        peak_db = round(20.0 * float(np.log10(peak_amp)), 1) if peak_amp > 1e-9 else None

        if mean_rms > 0.15:
            energy = "High"
        elif mean_rms > 0.05:
            energy = "Medium"
        else:
            energy = "Low"
            
        return {
            "success": True,
            "bpm": 0,
            "key": key,
            "energy": energy,
            "mean_rms": mean_rms,
            "lufs": lufs,
            "peak_db": peak_db
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"success": False, "error": "No file path provided"}))
        sys.exit(1)
        
    result = analyze(sys.argv[1])
    print(json.dumps(result))
