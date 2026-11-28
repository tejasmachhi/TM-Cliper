import os
from typing import List, Dict, Any, Optional


def is_local_stt_available() -> bool:
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception:
        return False


def format_srt_timestamp(seconds: float) -> str:
    seconds = max(0.0, float(seconds))
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    ms = int(round((seconds - int(seconds)) * 1000))
    if ms >= 1000:
        ms = 999
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_cues_to_srt(cues: List[Dict[str, Any]], output_srt: str, clip_offset: float = 0.0, clip_duration: Optional[float] = None) -> bool:
    """Writes subtitle cues to an SRT file, shifting timestamps relative to clip_offset if provided."""
    filtered = []
    for cue in cues or []:
        start = float(cue.get("start", 0)) - clip_offset
        end = float(cue.get("end", 0)) - clip_offset
        text = (cue.get("text") or "").strip()
        if not text:
            continue
        if clip_duration is not None:
            if end <= 0 or start >= clip_duration:
                continue
            start = max(0.0, start)
            end = min(float(clip_duration), end)
        if end > start:
            filtered.append({"start": start, "end": end, "text": text})

    if not filtered:
        return False

    os.makedirs(os.path.dirname(output_srt), exist_ok=True)
    with open(output_srt, "w", encoding="utf-8") as f:
        for idx, c in enumerate(filtered, start=1):
            f.write(f"{idx}\n")
            f.write(f"{format_srt_timestamp(c['start'])} --> {format_srt_timestamp(c['end'])}\n")
            f.write(f"{c['text']}\n\n")
    return True


def transcribe_audio_if_available(wav_path: str) -> Dict[str, Any]:
    """Runs local Faster-Whisper if installed; otherwise honestly reports unavailability."""
    if not is_local_stt_available():
        return {
            "available": False,
            "cues": [],
            "reason": "Local automatic speech-to-text (faster-whisper) is not installed on this server. YouTube captions are imported when available, or you can add/edit subtitles manually.",
        }
    try:
        from faster_whisper import WhisperModel
        model = WhisperModel("base", device="auto", compute_type="default")
        segments, _ = model.transcribe(wav_path, beam_size=5)
        cues = [
            {
                "index": i + 1,
                "start": round(float(seg.start), 3),
                "end": round(float(seg.end), 3),
                "text": seg.text.strip(),
            }
            for i, seg in enumerate(segments)
            if seg.text.strip()
        ]
        return {"available": True, "cues": cues, "reason": "Transcribed locally."}
    except Exception as exc:
        return {
            "available": False,
            "cues": [],
            "reason": f"Automatic transcription could not run: {exc}",
        }
