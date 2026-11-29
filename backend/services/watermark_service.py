import os
import subprocess
from typing import Dict, Any, Optional, Tuple, List

try:
    from backend.config import FFMPEG_EXE
except ImportError:
    from config import FFMPEG_EXE


ASPECT_DIMENSIONS = {
    "3:4": {"360p": (360, 480), "480p": (480, 640)},
    "9:16": {"360p": (360, 640), "480p": (480, 854), "720p": (720, 1280), "1080p": (1080, 1920), "1440p": (1440, 2560), "2160p": (2160, 3840)},
    "16:9": {"360p": (640, 360), "480p": (854, 480), "720p": (1280, 720), "1080p": (1920, 1080), "1440p": (2560, 1440), "2160p": (3840, 2160)},
    "1:1": {"360p": (360, 360), "480p": (480, 480), "720p": (720, 720), "1080p": (1080, 1080), "1440p": (1440, 1440), "2160p": (2160, 2160)},
    "4:5": {"360p": (360, 450), "480p": (480, 600), "720p": (720, 900), "1080p": (1080, 1350), "1440p": (1440, 1800), "2160p": (2160, 2700)},
}


def resolve_target_dimensions(
    aspect_ratio: str,
    requested_resolution: str,
    src_w: int,
    src_h: int,
) -> Tuple[int, int, str, bool]:
    """
    Returns (target_w, target_h, actual_resolution_label, was_capped).
    Never upscales low-resolution videos and claims higher quality than source supports.
    """
    ratio_key = aspect_ratio if aspect_ratio in {"9:16", "16:9", "1:1", "4:5"} else "9:16"
    res_order = ["360p", "480p", "720p", "1080p", "1440p", "2160p"]
    req_key = requested_resolution if requested_resolution in res_order else "1080p"

    src_short = min(max(src_w, 240), max(src_h, 240))
    src_long = max(max(src_w, 240), max(src_h, 240))

    # Determine max honest resolution supported by source dimensions
    max_supported = "360p"
    if src_long >= 3840 or src_short >= 2160:
        max_supported = "2160p"
    elif src_long >= 2560 or src_short >= 1440:
        max_supported = "1440p"
    elif src_long >= 1920 or src_short >= 1080:
        max_supported = "1080p"
    elif src_long >= 1280 or src_short >= 720:
        max_supported = "720p"
    elif src_long >= 854 or src_short >= 480:
        max_supported = "480p"

    was_capped = res_order.index(req_key) > res_order.index(max_supported)
    effective_res = max_supported if was_capped else req_key
    w, h = ASPECT_DIMENSIONS[ratio_key][effective_res]
    return w, h, effective_res, was_capped


def _escape_drawtext(text: str) -> str:
    return (
        (text or "")
        .replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace("'", "\\'")
        .replace("%", "\\%")
        .replace("\n", " ")
    )


def _find_font_file(font_family: str = "sans", bold: bool = False) -> Optional[str]:
    candidates = []
    if os.name == "nt":
        win_fonts = "C:/Windows/Fonts"
        fam = (font_family or "").lower()
        if "mono" in fam:
            candidates = [f"{win_fonts}/consolab.ttf" if bold else f"{win_fonts}/consola.ttf"]
        elif "serif" in fam:
            candidates = [f"{win_fonts}/georgiab.ttf" if bold else f"{win_fonts}/georgia.ttf"]
        else:
            candidates = [
                f"{win_fonts}/arialbd.ttf" if bold else f"{win_fonts}/arial.ttf",
                f"{win_fonts}/segoeui.ttf",
            ]
    else:
        candidates = [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    for path in candidates:
        if os.path.exists(path):
            return path.replace("\\", "/").replace(":", "\\:")
    return None


def _hex_to_ffmpeg_color(hex_color: str, opacity: float = 1.0) -> str:
    c = (hex_color or "#ffffff").strip().lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6:
        c = "ffffff"
    alpha = max(0.05, min(1.0, float(opacity)))
    return f"0x{c}@{alpha:.2f}"


def _hex_to_ass_color(hex_color: str) -> str:
    """Converts #RRGGBB to ASS &H00BBGGRR&."""
    c = (hex_color or "#ffffff").strip().lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6:
        c = "ffffff"
    rr, gg, bb = c[0:2], c[2:4], c[4:6]
    return f"&H00{bb.upper()}{gg.upper()}{rr.upper()}&"


def _position_xy(position: str, margin: int, x_pct: Optional[float], y_pct: Optional[float], is_overlay: bool = False) -> Tuple[str, str]:
    pos = (position or "bottom-right").lower()
    m = max(0, int(margin or 24))
    w_var = "w" if is_overlay else "text_w"
    h_var = "h" if is_overlay else "text_h"
    W_var = "W" if is_overlay else "w"
    H_var = "H" if is_overlay else "h"

    if pos == "custom" and x_pct is not None and y_pct is not None:
        xf = max(0.0, min(100.0, float(x_pct))) / 100.0
        yf = max(0.0, min(100.0, float(y_pct))) / 100.0
        return f"({W_var}-{w_var})*{xf:.3f}", f"({H_var}-{h_var})*{yf:.3f}"
    if pos == "top-left":
        return f"{m}", f"{m}"
    if pos == "top-right":
        return f"{W_var}-{w_var}-{m}", f"{m}"
    if pos == "bottom-left":
        return f"{m}", f"{H_var}-{h_var}-{m}"
    if pos == "center":
        return f"({W_var}-{w_var})/2", f"({H_var}-{h_var})/2"
    if pos == "top":
        return f"({W_var}-{w_var})/2", f"{m}"
    if pos == "bottom":
        return f"({W_var}-{w_var})/2", f"{H_var}-{h_var}-{m}"
    return f"{W_var}-{w_var}-{m}", f"{H_var}-{h_var}-{m}"


def build_filter_args(
    src_w: int,
    src_h: int,
    aspect_ratio: str = "9:16",
    resolution: str = "1080p",
    crop_mode: str = "crop",
    watermark: Optional[Dict[str, Any]] = None,
    text_overlay: Optional[Dict[str, Any]] = None,
    subtitle_srt_path: Optional[str] = None,
    subtitle_style: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Builds FFmpeg input extra args and -filter_complex / -vf arguments cleanly."""
    target_w, target_h, actual_res, was_capped = resolve_target_dimensions(aspect_ratio, resolution, src_w, src_h)

    filters: List[str] = []
    if crop_mode == "fit":
        filters.append(
            f"scale={target_w}:{target_h}:force_original_aspect_ratio=decrease:flags=lanczos,"
            f"pad={target_w}:{target_h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1"
        )
    else:
        # Center crop preserving aspect ratio (never stretches)
        filters.append(
            f"scale={target_w}:{target_h}:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop={target_w}:{target_h}:(iw-{target_w})/2:(ih-{target_h})/2,setsar=1"
        )

    # Subtitle burning
    if subtitle_srt_path and os.path.exists(subtitle_srt_path):
        st = subtitle_style or {}
        esc_srt = subtitle_srt_path.replace("\\", "/").replace(":", "\\:")
        fsize = max(12, min(48, int(st.get("font_size", 22))))
        color_ass = _hex_to_ass_color(st.get("color", "#FFFFFF"))
        bg_enabled = bool(st.get("background", True))
        pos = (st.get("position") or "bottom").lower()
        align = 2 if pos == "bottom" else (5 if pos == "middle" else 8)
        margin_v = 55 if pos == "bottom" else (20 if pos == "top" else 0)
        border_style = 4 if bg_enabled else 1
        filters.append(
            f"subtitles='{esc_srt}':force_style='FontSize={fsize},PrimaryColour={color_ass},"
            f"OutlineColour=&H000000&,BackColour=&H80000000&,BorderStyle={border_style},Outline=2,Alignment={align},MarginV={margin_v}'"
        )

    # Text overlay
    if text_overlay and text_overlay.get("enabled") and (text_overlay.get("text") or "").strip():
        txt = _escape_drawtext(text_overlay["text"].strip())
        fsize = max(14, min(120, int(text_overlay.get("font_size", 36))))
        opacity = float(text_overlay.get("opacity", 1.0))
        color = _hex_to_ffmpeg_color(text_overlay.get("color", "#ffffff"), opacity)
        font_file = _find_font_file(text_overlay.get("font_family", "sans"), bold=str(text_overlay.get("font_weight", "bold")).lower() == "bold")
        x_expr, y_expr = _position_xy(
            text_overlay.get("position", "top"),
            int(text_overlay.get("margin", 40)),
            text_overlay.get("x_pct"),
            text_overlay.get("y_pct"),
            is_overlay=False,
        )
        parts = [f"text='{txt}'", f"fontsize={fsize}", f"fontcolor={color}", f"x={x_expr}", f"y={y_expr}"]
        if font_file:
            parts.append(f"fontfile='{font_file}'")
        if text_overlay.get("background"):
            bg_col = _hex_to_ffmpeg_color(text_overlay.get("background_color", "#000000"), 0.55)
            parts.append(f"box=1:boxcolor={bg_col}:boxborderw=10")
        if text_overlay.get("outline"):
            parts.append("borderw=2:bordercolor=0x000000@0.85")
        if text_overlay.get("shadow"):
            parts.append("shadowx=2:shadowy=2:shadowcolor=0x000000@0.75")
        filters.append("drawtext=" + ":".join(parts))

    # Text watermark
    if watermark and watermark.get("enabled") and watermark.get("type", "text") == "text" and (watermark.get("text") or "").strip():
        wtxt = _escape_drawtext(watermark["text"].strip())
        wsize = max(12, min(96, int(watermark.get("size", 24))))
        wop = max(0.05, min(1.0, float(watermark.get("opacity", 0.65))))
        wcol = _hex_to_ffmpeg_color(watermark.get("color", "#ffffff"), wop)
        font_file = _find_font_file("sans", bold=True)
        wx, wy = _position_xy(
            watermark.get("position", "bottom-right"),
            int(watermark.get("margin", 24)),
            watermark.get("x_pct"),
            watermark.get("y_pct"),
            is_overlay=False,
        )
        wparts = [f"text='{wtxt}'", f"fontsize={wsize}", f"fontcolor={wcol}", f"x={wx}", f"y={wy}", "shadowx=1:shadowy=1:shadowcolor=0x000000@0.5"]
        if font_file:
            wparts.append(f"fontfile='{font_file}'")
        filters.append("drawtext=" + ":".join(wparts))

    # Logo image watermark (requires filter_complex with second input)
    logo_path = watermark.get("logo_path") if watermark else None
    if watermark and watermark.get("enabled") and watermark.get("type") == "image" and logo_path and os.path.exists(logo_path):
        logo_width = max(32, min(int(target_w * 0.45), int(target_w * float(watermark.get("logo_scale_pct", 16)) / 100.0)))
        wop = max(0.05, min(1.0, float(watermark.get("opacity", 0.75))))
        ox, oy = _position_xy(
            watermark.get("position", "bottom-right"),
            int(watermark.get("margin", 24)),
            watermark.get("x_pct"),
            watermark.get("y_pct"),
            is_overlay=True,
        )
        base_chain = ",".join(filters)
        filter_complex = (
            f"[0:v]{base_chain}[vbase];"
            f"[1:v]scale={logo_width}:-1:flags=lanczos,format=rgba,colorchannelmixer=aa={wop:.2f}[wm];"
            f"[vbase][wm]overlay={ox}:{oy}[vout]"
        )
        return {
            "extra_inputs": ["-i", logo_path],
            "filter_complex": filter_complex,
            "map_video": "[vout]",
            "vf": None,
            "target_w": target_w,
            "target_h": target_h,
            "actual_resolution": actual_res,
            "was_capped": was_capped,
        }

    return {
        "extra_inputs": [],
        "filter_complex": None,
        "map_video": None,
        "vf": ",".join(filters),
        "target_w": target_w,
        "target_h": target_h,
        "actual_resolution": actual_res,
        "was_capped": was_capped,
    }


def render_watermark_preview_frame(
    source_video: str,
    output_image: str,
    timestamp_sec: float = 1.0,
    src_w: int = 1920,
    src_h: int = 1080,
    aspect_ratio: str = "9:16",
    resolution: str = "720p",
    crop_mode: str = "crop",
    watermark: Optional[Dict[str, Any]] = None,
    text_overlay: Optional[Dict[str, Any]] = None,
) -> bool:
    """Renders a single JPEG frame preview with live watermark, text overlay, and crop settings."""
    spec = build_filter_args(
        src_w=src_w,
        src_h=src_h,
        aspect_ratio=aspect_ratio,
        resolution=resolution,
        crop_mode=crop_mode,
        watermark=watermark,
        text_overlay=text_overlay,
    )
    cmd = [FFMPEG_EXE, "-y", "-ss", str(max(0.0, timestamp_sec)), "-i", source_video]
    cmd.extend(spec["extra_inputs"])
    if spec["filter_complex"]:
        cmd.extend(["-filter_complex", spec["filter_complex"], "-map", spec["map_video"]])
    elif spec["vf"]:
        cmd.extend(["-vf", spec["vf"]])
    cmd.extend(["-vframes", "1", "-q:v", "2", output_image])
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, errors="replace")
    return res.returncode == 0 and os.path.exists(output_image)
