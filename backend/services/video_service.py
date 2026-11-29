import os
import re
import zipfile
import subprocess
from pathlib import Path
from typing import Dict, Any, Optional, List

try:
    from backend.config import APP_ENV, FFMPEG_EXE, FFMPEG_THREADS, BASE_DIR
    from backend.services.media_source_service import get_isolated_project_dirs
    from backend.services.watermark_service import build_filter_args
except ImportError:
    from config import APP_ENV, FFMPEG_EXE, FFMPEG_THREADS, BASE_DIR
    from services.media_source_service import get_isolated_project_dirs
    from services.watermark_service import build_filter_args

_CACHED_HW_ENCODER: Optional[str] = None


def _detect_hw_h264_encoder() -> str:
    """Probes once whether NVIDIA NVENC hardware encoding works; defaults cleanly to libx264."""
    global _CACHED_HW_ENCODER
    if _CACHED_HW_ENCODER is not None:
        return _CACHED_HW_ENCODER
    try:
        enc_res = subprocess.run(
            [FFMPEG_EXE, "-hide_banner", "-encoders"],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=5,
        )
        if "h264_nvenc" in (enc_res.stdout or ""):
            probe_cmd = [
                FFMPEG_EXE, "-y",
                "-f", "lavfi", "-i", "color=c=black:s=256x256:d=0.1",
                "-c:v", "h264_nvenc", "-f", "null", "-",
            ]
            test_res = subprocess.run(probe_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=5)
            if test_res.returncode == 0:
                _CACHED_HW_ENCODER = "h264_nvenc"
                return _CACHED_HW_ENCODER
    except Exception:
        pass
    _CACHED_HW_ENCODER = "libx264"
    return _CACHED_HW_ENCODER


def get_project_dirs(project_id: str, session_id: Optional[str] = None) -> Dict[str, Path]:
    if session_id:
        return get_isolated_project_dirs(session_id, project_id)
    # Fallback for legacy projects created prior to session isolation
    proj_root = BASE_DIR / "storage" / "projects" / project_id
    dirs = {
        "root": proj_root,
        "source": proj_root / "source",
        "clips": proj_root / "clips",
        "thumbnails": proj_root / "thumbnails",
        "subtitles": proj_root / "subtitles",
        "exports": proj_root / "exports",
        "watermarks": proj_root / "watermarks",
    }
    for d in dirs.values():
        d.mkdir(parents=True, exist_ok=True)
    return dirs


def probe_video_info(filepath: str) -> Dict[str, Any]:
    """Probes width, height, duration, fps, and audio presence using FFmpeg."""
    if not filepath or not os.path.exists(filepath):
        return {"width": 1920, "height": 1080, "duration_sec": 0, "fps": 30.0, "has_audio": True}
    cmd = [FFMPEG_EXE, "-i", filepath, "-hide_banner"]
    res = subprocess.run(cmd, stderr=subprocess.PIPE, stdout=subprocess.DEVNULL, text=True, errors="replace")
    stderr = res.stderr or ""

    duration_sec = 0
    width, height = 1920, 1080
    fps = 30.0
    has_audio = "Audio:" in stderr

    dur_match = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.?\d*)", stderr)
    if dur_match:
        h, m, s = dur_match.groups()
        duration_sec = int(int(h) * 3600 + int(m) * 60 + float(s))

    for line in stderr.splitlines():
        if "Video:" in line:
            dim_match = re.search(r",\s*(\d{3,5})x(\d{3,5})", line)
            if dim_match:
                width, height = int(dim_match.group(1)), int(dim_match.group(2))
            fps_match = re.search(r"(\d+(?:\.\d+)?)\s*fps", line)
            if fps_match:
                fps = float(fps_match.group(1))
            break

    return {
        "width": width,
        "height": height,
        "duration_sec": duration_sec,
        "fps": fps,
        "has_audio": has_audio,
    }


def get_video_dimensions(filepath: str) -> tuple:
    info = probe_video_info(filepath)
    return info["width"], info["height"]


def render_video_segment(
    source_path: str,
    output_path: str,
    start_sec: Optional[float] = None,
    duration_sec: Optional[float] = None,
    aspect_ratio: str = "9:16",
    resolution: str = "1080p",
    crop_mode: str = "crop",
    watermark: Optional[Dict[str, Any]] = None,
    text_overlay: Optional[Dict[str, Any]] = None,
    subtitle_srt_path: Optional[str] = None,
    subtitle_style: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Cuts a segment (or converts full video when start_sec/duration_sec are None) using FFmpeg,
    preserving A/V sync, Lanczos scaling, H.264 + AAC + MP4 FastStart.
    """
    if not os.path.exists(source_path):
        raise FileNotFoundError("Source video file not found on disk.")

    info = probe_video_info(source_path)
    src_w, src_h = info["width"], info["height"]

    spec = build_filter_args(
        src_w=src_w,
        src_h=src_h,
        aspect_ratio=aspect_ratio,
        resolution=resolution,
        crop_mode=crop_mode,
        watermark=watermark,
        text_overlay=text_overlay,
        subtitle_srt_path=subtitle_srt_path,
        subtitle_style=subtitle_style,
    )

    def _build_encode_cmd(use_nvenc: bool) -> List[str]:
        cmd: List[str] = [FFMPEG_EXE, "-y"]
        if start_sec is not None and start_sec > 0:
            cmd.extend(["-ss", f"{float(start_sec):.3f}"])
        cmd.extend(["-i", source_path])
        cmd.extend(spec["extra_inputs"])

        if duration_sec is not None and duration_sec > 0:
            cmd.extend(["-t", f"{float(duration_sec):.3f}"])

        if spec["filter_complex"]:
            cmd.extend(["-filter_complex", spec["filter_complex"], "-map", spec["map_video"]])
            if info["has_audio"]:
                cmd.extend(["-map", "0:a?"])
        elif spec["vf"]:
            cmd.extend(["-vf", spec["vf"]])

        if use_nvenc:
            cmd.extend([
                "-c:v", "h264_nvenc",
                "-preset", "p4",
                "-cq", "19",
                "-b:v", "0",
                "-pix_fmt", "yuv420p",
            ])
        else:
            x264_preset = "fast" if APP_ENV == "production" else "medium"
            cmd.extend([
                "-c:v", "libx264",
                "-profile:v", "high",
                "-level:v", "4.2",
                "-pix_fmt", "yuv420p",
                "-preset", x264_preset,
                "-crf", "18",
            ])

        cmd.extend([
            "-c:a", "aac",
            "-b:a", "192k",
            "-ar", "48000",
            "-movflags", "+faststart",
        ])
        if not use_nvenc and FFMPEG_THREADS > 0:
            cmd.extend(["-threads", str(FFMPEG_THREADS)])
        cmd.append(output_path)
        return cmd

    use_nvenc = _detect_hw_h264_encoder() == "h264_nvenc"
    res = subprocess.run(_build_encode_cmd(use_nvenc), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, errors="replace")
    if use_nvenc and (res.returncode != 0 or not os.path.exists(output_path) or os.path.getsize(output_path) < 1000):
        res = subprocess.run(_build_encode_cmd(False), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, errors="replace")
    if res.returncode != 0 or not os.path.exists(output_path) or os.path.getsize(output_path) < 1000:
        raise RuntimeError(f"FFmpeg rendering failed: {(res.stderr or '')[-300:]}")

    return {
        "success": True,
        "width": spec["target_w"],
        "height": spec["target_h"],
        "actual_resolution": spec["actual_resolution"],
        "was_capped": spec["was_capped"],
    }


def generate_thumbnail(video_path: str, thumb_path: str, seek_sec: float = 1.0) -> bool:
    info = probe_video_info(video_path)
    dur = max(1, info.get("duration_sec", 1))
    safe_seek = min(max(0.1, seek_sec), max(0.1, dur * 0.35))
    cmd = [
        FFMPEG_EXE, "-y",
        "-ss", f"{safe_seek:.2f}",
        "-i", video_path,
        "-vframes", "1",
        "-q:v", "2",
        thumb_path,
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return res.returncode == 0 and os.path.exists(thumb_path)


def generate_project_zip(project_id: str, project_name: str, session_id: Optional[str] = None, clip_paths: Optional[List[str]] = None) -> str:
    dirs = get_project_dirs(project_id, session_id=session_id)
    safe_name = re.sub(r"[^a-zA-Z0-9_-]", "_", project_name or "tm_clipper")[:60]
    zip_path = dirs["exports"] / f"{safe_name}_clips.zip"

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
        if clip_paths:
            for cp in clip_paths:
                if cp and os.path.exists(cp):
                    zipf.write(cp, arcname=f"clips/{os.path.basename(cp)}")
        elif dirs["clips"].exists():
            for clip_file in sorted(os.listdir(dirs["clips"])):
                if clip_file.endswith(".mp4"):
                    zipf.write(dirs["clips"] / clip_file, arcname=f"clips/{clip_file}")

        meta_file = dirs["root"] / "source_metadata.json"
        if meta_file.exists():
            zipf.write(meta_file, arcname="source_metadata.json")

    return str(zip_path)


def cut_clip(source_path: str, output_path: str, start_sec: float, duration_sec: int, aspect_ratio: str = "9:16") -> bool:
    try:
        render_video_segment(
            source_path=source_path,
            output_path=output_path,
            start_sec=start_sec,
            duration_sec=duration_sec,
            aspect_ratio=aspect_ratio
        )
        return True
    except Exception as e:
        print(f"Error in cut_clip: {e}")
        return False


def create_synthetic_demo_clip(output_path: str, duration_sec: int = 15, title: str = "Preview Clip", aspect_ratio: str = "9:16") -> bool:
    target_w, target_h = (1080, 1920) if aspect_ratio == "9:16" else (1920, 1080)
    cmd = [
        FFMPEG_EXE, "-y",
        "-f", "lavfi", "-i", f"color=c=0x111827:s={target_w}x{target_h}:d={duration_sec}",
        "-f", "lavfi", "-i", f"sine=frequency=440:duration={duration_sec}",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
        "-shortest", "-movflags", "+faststart",
        output_path
    ]
    try:
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        return True
    except Exception:
        return False
