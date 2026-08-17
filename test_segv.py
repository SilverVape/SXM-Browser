import sys
import librosa
y, sr = librosa.load(sys.argv[1], duration=30.0, sr=22050)
print("Loaded file")
chroma = librosa.feature.chroma_stft(y=y, sr=sr)
print("Got chroma")
