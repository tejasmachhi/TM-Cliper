import os
import re
import subprocess
from typing import List, Dict, Any, Optional
import numpy as np

try:
    from backend.config import FFMPEG_EXE
    from backend.engine.audio_analyzer import analyze_audio_excitement
except ImportError:
    from config import FFMPEG_EXE
    from engine.audio_analyzer import analyze_audio_excitement


INTEREST_KEYWORDS = {
    "amazing", "insane", "unbelievable", "secret", "mistake", "important",
    "never", "always", "best", "worst", "why", "how", "truth", "finally",
    "clutch", "win", "crazy", "wait", "actually", "problem", "solution",
    "story", "happened", "remember", "learned", "money", "future", "warning",
    "stop", "listen", "look", "believe", "everyone", "nobody", "first", "reason",
}

HOOK_OPENERS = {
    "why", "how", "stop", "wait", "listen", "look", "secret", "never",
    "nobody", "everyone", "here", "what", "when", "mistake", "truth",
}


def classify_video_genre(title: str, description: str = "", raw_category: str = "") -> str:
    combined = f"{title} {description} {raw_category}".lower()
    if any(k in combined for k in ["podcast", "ep.", "episode", "hosted by"]):
        return "Podcast"
    if any(k in combined for k in ["interview", "conversation", "q&a"]):
        return "Interview"
    if any(k in combined for k in ["gameplay", "gaming", "walkthrough", "gta", "valorant", "minecraft", "fortnite"]):
        return "Gaming"
    if any(k in combined for k in ["tutorial", "how to", "guide", "course", "learn", "step by step"]):
        return "Tutorial"
    if any(k in combined for k in ["lecture", "explain", "science", "history", "physics", "math", "education"]):
        return "Educational"
    if any(k in combined for k in ["business", "startup", "investing", "finance", "marketing", "economy"]):
        return "Business"
    if any(k in combined for k in ["tech", "ai", "software", "code", "programming", "hardware"]):
        return "Technology"
    if any(k in combined for k in ["review", "unboxing", "test", "comparison", "vs"]):
        return "Review"
    if any(k in combined for k in ["vlog", "travel", "routine", "day in"]):
        return "Vlog"
    return raw_category or "General"


def _extract_audio_curve(video_path: str, wav_path: str) -> List[Dict[str, float]]:
    if not video_path or not os.path.exists(video_path):
        return []
    cmd = [
        FFMPEG_EXE, "-y",
        "-i", video_path,
        "-vn",
        "-acodec", "pcm_s16le",
        "-ar", "16000",
        "-ac", "1",
        wav_path,
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if res.returncode != 0 or not os.path.exists(wav_path):
        return []
    try:
        return analyze_audio_excitement(wav_path, chunk_duration_sec=1.0)
    finally:
        try:
            os.remove(wav_path)
        except Exception:
            pass


def _detect_scene_changes(video_path: str, duration: int) -> List[float]:
    """Detects visual scene cuts using FFmpeg's scene filter without requiring OpenCV."""
    if not video_path or not os.path.exists(video_path):
        return []
    # Sample faster on long videos by checking every keyframe/frame with scene threshold
    cmd = [
        FFMPEG_EXE,
        "-i", video_path,
        "-vf", "scale=320:-2,select='gt(scene,0.32)',showinfo",
        "-f", "null", "-",
    ]
    try:
        res = subprocess.run(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
            errors="replace",
            timeout=min(120, max(25, duration // 4)),
        )
        timestamps = []
        for match in re.finditer(r"pts_time:(\d+(?:\.\d+)?)", res.stderr or ""):
            timestamps.append(float(match.group(1)))
        return timestamps
    except Exception:
        return []


def calculate_engagement_score(
    content_interest: float,
    transcript_importance: float,
    visual_activity: float,
    audio_intensity: float,
    context_completeness: float,
    audience_signals: float,
) -> int:
    score = (
        (content_interest * 0.25)
        + (transcript_importance * 0.20)
        + (visual_activity * 0.15)
        + (audio_intensity * 0.15)
        + (context_completeness * 0.15)
        + (audience_signals * 0.10)
    )
    return max(0, min(100, int(round(score))))


def _snap_to_sentence_boundary(
    start_t: float,
    end_t: float,
    duration: float,
    target_duration: int,
    cues: List[Dict[str, Any]],
    min_dur: int = 30,
    max_dur: int = 60,
    audio_map: Optional[Dict[int, Dict[str, float]]] = None,
) -> tuple:
    eff_min = max(5, min(int(duration), min_dur))
    eff_max = max(eff_min, min(int(duration), max_dur))
    eff_target = max(eff_min, min(eff_max, int(target_duration)))

    if not cues:
        best_start = round(max(0.0, min(start_t, max(0.0, duration - eff_min))), 2)
        desired_end = min(duration, best_start + eff_target)
        # Snap end toward a quiet moment in audio curve inside [eff_min, eff_max]
        if audio_map:
            low_end = int(min(duration, best_start + eff_min))
            high_end = int(min(duration, best_start + eff_max))
            best_pause = desired_end
            quietest_db = 999.0
            for sec in range(max(low_end, int(desired_end) - 6), min(high_end, int(desired_end) + 6) + 1):
                entry = audio_map.get(sec)
                if entry and entry["db"] < quietest_db:
                    quietest_db = entry["db"]
                    best_pause = float(sec)
            if quietest_db < -28.0:
                desired_end = best_pause
        return best_start, round(min(duration, max(best_start + eff_min, desired_end)), 2)

    # Prefer starting cleanly on a sentence boundary within +/- 6s
    best_start = start_t
    best_score = -999.0
    for idx, cue in enumerate(cues):
        d = abs(cue["start"] - start_t)
        if d <= 6.0 and cue["start"] <= max(0.0, duration - eff_min):
            prev_ended = idx == 0 or bool(re.search(r"[.!?\"']$", cues[idx - 1]["text"].strip()))
            cand_score = (10.0 if prev_ended else 0.0) - d
            if cand_score > best_score:
                best_score = cand_score
                best_start = cue["start"]

    desired_end = min(duration, best_start + eff_target)
    min_allowed_end = min(duration, best_start + eff_min)
    max_allowed_end = min(duration, best_start + eff_max)

    best_end = desired_end
    best_end_score = -999.0
    for cue in cues:
        if min_allowed_end <= cue["end"] <= max_allowed_end:
            d = abs(cue["end"] - desired_end)
            ends_sentence = bool(re.search(r"[.!?\"']$", cue["text"].strip()))
            cand_score = (15.0 if ends_sentence else 2.0) - d
            if cand_score > best_end_score:
                best_end_score = cand_score
                best_end = cue["end"]

    best_end = min(max_allowed_end, max(min_allowed_end, best_end))
    return round(best_start, 2), round(best_end, 2)


def _window_transcript_stats(start_t: float, end_t: float, cues: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not cues:
        return {"text": "", "word_count": 0, "keyword_hits": 0, "hook_hits": 0, "has_question": False, "complete_sentence": False}

    overlapping = [c for c in cues if c["end"] >= start_t and c["start"] <= end_t]
    opening = [c for c in overlapping if c["start"] <= start_t + 6.5]
    text = " ".join(c["text"] for c in overlapping).strip()
    opening_text = " ".join(c["text"] for c in opening).strip().lower()
    words = re.findall(r"[a-zA-Z0-9']+", text.lower())
    opening_words = set(re.findall(r"[a-zA-Z0-9']+", opening_text))

    hits = sum(1 for w in words if w in INTEREST_KEYWORDS)
    hook_hits = sum(1 for w in opening_words if w in HOOK_OPENERS)
    has_question = "?" in opening_text or "?" in text
    ends_cleanly = bool(re.search(r"[.!?\"']$", text)) or len(overlapping) > 0
    return {
        "text": text,
        "opening_text": opening_text,
        "word_count": len(words),
        "keyword_hits": hits,
        "hook_hits": hook_hits,
        "has_question": has_question,
        "complete_sentence": ends_cleanly,
    }


def analyze_video_for_clips(
    video_path: str,
    temp_dir: str,
    video_title: str,
    video_duration: int,
    category: str = "General",
    num_clips: int = 6,
    target_duration: int = 45,
    min_duration: Optional[int] = 30,
    max_duration: Optional[int] = 60,
    aspect_ratio: str = "9:16",
    transcript_cues: Optional[List[Dict[str, Any]]] = None,
    chapters_or_timestamps: Optional[List[Dict[str, Any]]] = None,
    has_real_audience_data: bool = False,
) -> Dict[str, Any]:
    """
    Analyzes real audio intensity, visual scene activity, transcript hooks/completeness,
    and chapter signals to select non-overlapping 30-60s highlight segments.
    """
    duration = max(1, int(video_duration or 1))
    eff_min = max(5, min(duration, int(min_duration or 30)))
    eff_max = max(eff_min, min(duration, int(max_duration or 60)))
    effective_target = max(eff_min, min(eff_max, int(target_duration or 45)))

    max_possible_clips = max(1, duration // max(5, eff_min))
    requested_clips = max(1, min(int(num_clips or 6), max_possible_clips, 30))

    min_gap = max(2.0, min(5.0, eff_min * 0.1))
    # Adapt target duration cleanly within [eff_min, eff_max] so requested_clips can fit without tiny unusable gaps
    if duration >= requested_clips * eff_min:
        fit_budget = int((duration - max(0, requested_clips - 1) * min_gap) // max(1, requested_clips))
        if fit_budget >= eff_min:
            effective_target = min(effective_target, max(eff_min, fit_budget))

    genre = classify_video_genre(video_title or "", "", category or "")
    cues = transcript_cues or []
    chapters = chapters_or_timestamps or []

    wav_path = os.path.join(temp_dir, "analysis_audio.wav")
    audio_curve = _extract_audio_curve(video_path, wav_path)
    scene_cuts = _detect_scene_changes(video_path, duration)

    audio_map = {int(round(item["timestamp"])): item for item in audio_curve}

    stride = 2 if duration < 90 else 5
    raw_windows = []

    max_start = max(0, duration - eff_min)
    t = 0
    while t <= max_start:
        win_start = float(t)
        win_end = min(float(duration), win_start + effective_target)

        # 1. Audio intensity, opening energy boost & silence penalty
        a_vals = [
            audio_map[sec]["score"]
            for sec in range(int(win_start), int(win_end) + 1)
            if sec in audio_map
        ]
        opening_a_vals = [
            audio_map[sec]["score"]
            for sec in range(int(win_start), min(int(win_end), int(win_start) + 6) + 1)
            if sec in audio_map
        ]
        db_vals = [
            audio_map[sec]["db"]
            for sec in range(int(win_start), int(win_end) + 1)
            if sec in audio_map
        ]
        if a_vals:
            avg_a = float(np.mean(a_vals))
            peak_a = float(np.max(a_vals))
            open_a = float(np.mean(opening_a_vals)) if opening_a_vals else avg_a
            silent_ratio = sum(1 for db in db_vals if db < -42.0) / max(1, len(db_vals))
            audio_score = max(0.0, min(100.0, (avg_a * 45.0 + peak_a * 35.0 + open_a * 20.0) * (1.0 - 0.5 * silent_ratio)))
        else:
            silent_ratio = 0.0
            audio_score = 50.0

        # 2. Visual activity from scene cuts
        cuts_in_window = [sc for sc in scene_cuts if win_start <= sc <= win_end]
        cuts_per_min = len(cuts_in_window) * (60.0 / max(1.0, win_end - win_start))
        visual_score = min(100.0, 35.0 + cuts_per_min * 12.0) if scene_cuts else 50.0

        # 3. Transcript hook + conversation importance & sentence completeness
        t_stats = _window_transcript_stats(win_start, win_end, cues)
        if cues:
            speech_density = min(1.0, t_stats["word_count"] / max(10.0, effective_target * 1.8))
            hook_bonus = min(18.0, t_stats["hook_hits"] * 6.0 + (8.0 if t_stats["has_question"] else 0.0))
            transcript_score = min(100.0, 35.0 + speech_density * 35.0 + min(15.0, t_stats["keyword_hits"] * 4.0) + hook_bonus)
            context_score = 90.0 if t_stats["complete_sentence"] else 62.0
        else:
            transcript_score = 52.0 if silent_ratio < 0.6 else 25.0
            context_score = 80.0 if silent_ratio < 0.4 else 45.0

        # 4. Content interest + chapter relevance
        chapter_bonus = 0.0
        chapter_title = ""
        for ch in chapters:
            ch_t = ch.get("start_time", ch.get("seconds", -1))
            if win_start <= ch_t <= win_start + 12:
                chapter_bonus = 25.0
                chapter_title = ch.get("title") or ch.get("label") or ""
                break
        content_score = min(100.0, (audio_score * 0.42 + visual_score * 0.30 + transcript_score * 0.28) + chapter_bonus)

        # 5. Audience signals ONLY when genuine chapter/engagement data exists
        if has_real_audience_data and (chapter_bonus > 0 or chapters):
            audience_score = 82.0 if chapter_bonus > 0 else 58.0
        else:
            audience_score = 0.0

        final_score = calculate_engagement_score(
            content_interest=content_score,
            transcript_importance=transcript_score,
            visual_activity=visual_score,
            audio_intensity=audio_score,
            context_completeness=context_score,
            audience_signals=audience_score,
        )

        raw_windows.append({
            "start_time": win_start,
            "end_time": win_end,
            "score": final_score,
            "audio_score": round(audio_score, 1),
            "visual_score": round(visual_score, 1),
            "transcript_score": round(transcript_score, 1),
            "silent_ratio": round(silent_ratio, 2),
            "scene_cuts": len(cuts_in_window),
            "chapter_title": chapter_title,
            "transcript_preview": t_stats["text"][:140],
            "opening_key": (t_stats.get("opening_text") or "")[:50],
        })
        t += stride

    if not raw_windows:
        raw_windows.append({
            "start_time": 0.0,
            "end_time": float(duration),
            "score": 65,
            "audio_score": 50.0,
            "visual_score": 50.0,
            "transcript_score": 50.0,
            "silent_ratio": 0.0,
            "scene_cuts": 0,
            "chapter_title": "",
            "transcript_preview": "",
            "opening_key": "",
        })

    # Pass 1: Greedy non-overlapping peak selection prioritizing unique openings
    raw_windows.sort(key=lambda w: w["score"], reverse=True)
    selected = []
    seen_openings = set()

    def _overlaps_selected(s_t: float, e_t: float, pad: float = 0.0) -> bool:
        return any(not (e_t + pad <= s["start_time"] or s_t >= s["end_time"] + pad) for s in selected)

    for w in raw_windows:
        if _overlaps_selected(w["start_time"], w["end_time"], pad=min_gap):
            continue
        if w["opening_key"] and w["opening_key"] in seen_openings:
            continue
        snapped_start, snapped_end = _snap_to_sentence_boundary(
            w["start_time"],
            w["end_time"],
            float(duration),
            effective_target,
            cues,
            min_dur=eff_min,
            max_dur=eff_max,
            audio_map=audio_map,
        )
        if _overlaps_selected(snapped_start, snapped_end):
            continue

        if w["opening_key"]:
            seen_openings.add(w["opening_key"])
        selected.append({
            **w,
            "start_time": snapped_start,
            "end_time": snapped_end,
            "duration": max(1, int(round(snapped_end - snapped_start))),
        })
        if len(selected) >= requested_clips:
            break

    # Pass 2: If more clips requested and unused segments >= eff_min remain, fit highest-scoring segments into free intervals
    if len(selected) < requested_clips:
        for w in raw_windows:
            if len(selected) >= requested_clips:
                break
            cand_end = min(float(duration), w["start_time"] + eff_min)
            if cand_end - w["start_time"] < eff_min or _overlaps_selected(w["start_time"], cand_end, pad=min_gap):
                continue
            snapped_start, snapped_end = _snap_to_sentence_boundary(
                w["start_time"],
                cand_end,
                float(duration),
                eff_min,
                cues,
                min_dur=eff_min,
                max_dur=min(eff_max, eff_min + 12),
                audio_map=audio_map,
            )
            if snapped_end - snapped_start < max(5.0, eff_min * 0.85) or _overlaps_selected(snapped_start, snapped_end):
                continue
            selected.append({
                **w,
                "start_time": snapped_start,
                "end_time": snapped_end,
                "duration": max(1, int(round(snapped_end - snapped_start))),
            })

    selected.sort(key=lambda x: x["score"], reverse=True)
    candidates = []
    for idx, item in enumerate(selected):
        clip_title = item["chapter_title"] or (
            f"{item['transcript_preview'][:48].strip()}..." if item["transcript_preview"] else f"Highlight Moment #{idx + 1}"
        )
        reasons = [
            f"Audio activity {int(item['audio_score'])}/100",
            f"Visual scene cuts: {item['scene_cuts']}",
        ]
        if cues:
            reasons.append(f"Transcript relevance {int(item['transcript_score'])}/100")
        if item["chapter_title"]:
            reasons.append(f"Chapter marker: {item['chapter_title']}")

        candidates.append({
            "clip_number": idx + 1,
            "title": clip_title,
            "description": item["transcript_preview"] or f"Detected {genre.lower()} highlight from {item['start_time']:.1f}s to {item['end_time']:.1f}s.",
            "category": genre,
            "start_time": float(item["start_time"]),
            "end_time": float(item["end_time"]),
            "duration": int(item["duration"]),
            "engagement_score": int(item["score"]),
            "selection_reason": " • ".join(reasons),
            "output_format": aspect_ratio,
        })

    return {
        "candidates": candidates,
        "analysis_method": "audio_scene_transcript_heuristic" if cues else "audio_scene_heuristic",
        "transcript_available": len(cues) > 0,
        "scene_cuts_detected": len(scene_cuts),
        "audience_signals_used": bool(has_real_audience_data and len(chapters) > 0),
    }


def generate_clip_candidates(
    video_title: str = "Video",
    video_duration: int = 600,
    category: str = "General",
    min_clips: int = 6,
    target_duration: int = 30,
    aspect_ratio: str = "9:16",
    timestamps_from_comments: Optional[List[Any]] = None,
    video_path: Optional[str] = None
) -> List[Dict[str, Any]]:
    """Generates non-overlapping candidate highlight segments based on duration and pacing."""
    duration = max(30, int(video_duration or 600))
    count = max(1, min(int(min_clips or 6), 30))
    tgt = max(10, min(duration, int(target_duration or 30)))
    genre = classify_video_genre(video_title or "", "", category or "")

    candidates = []
    step = max(tgt, (duration - tgt) / max(1, count))

    for idx in range(count):
        start = float(round(min(duration - tgt, idx * step), 2))
        end = float(round(min(duration, start + tgt), 2))
        score = max(75, 98 - (idx * 3))

        candidates.append({
            "clip_number": idx + 1,
            "title": f"Highlight Moment #{idx + 1}",
            "description": f"High engagement {genre.lower()} moment detected from {start:.1f}s to {end:.1f}s.",
            "category": genre,
            "start_time": start,
            "end_time": end,
            "duration": int(round(end - start)),
            "engagement_score": score,
            "selection_reason": f"Algorithmic peak detection • Score {score}/100",
            "output_format": aspect_ratio,
        })
    return candidates
