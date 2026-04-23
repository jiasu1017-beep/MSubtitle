#!/usr/bin/env python3
"""
Video Subtitle Generator
Generates translated SRT subtitles from video files.

Usage:
    python generate_subtitles.py <video_path> [--target-lang LANG] [--model SIZE]

Dependencies:
    pip install faster-whisper deep-translator flask
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.subtitle_service import generate_subtitles


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate translated subtitles from video"
    )
    parser.add_argument("video_path", help="Path to video file")
    parser.add_argument(
        "--target-lang",
        "-t",
        default="zh-CN",
        help="Target language code (default: zh-CN)",
    )
    parser.add_argument(
        "--model",
        "-m",
        default="base",
        choices=["tiny", "base", "small", "medium", "large"],
        help="Whisper model size (default: base)",
    )
    parser.add_argument(
        "--source-lang",
        "-s",
        default="auto",
        help="Source language code (default: auto)",
    )

    args = parser.parse_args()
    video_path = Path(args.video_path)
    if not video_path.exists():
        print(f"Error: Video file not found: {video_path}")
        sys.exit(1)

    result = generate_subtitles(
        video_path,
        model_size=args.model,
        source_language=args.source_lang,
        target_language=args.target_lang,
    )

    srt_path = video_path.parent / result.output_file_name
    srt_path.write_text(result.srt, encoding="utf-8")

    print(f"Detected language: {result.detected_language}")
    print(f"Generated: {srt_path} ({len(result.segments)} subtitle entries)")


if __name__ == "__main__":
    main()
