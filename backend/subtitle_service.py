from __future__ import annotations

import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Callable

from deep_translator import GoogleTranslator
from faster_whisper import WhisperModel

ProgressCallback = Callable[[dict[str, object]], None]


@dataclass
class SubtitleSegment:
    id: str
    start: float
    end: float
    source_text: str
    translated_text: str


@dataclass
class SubtitleResult:
    detected_language: str
    segments: list[SubtitleSegment]
    srt: str
    source_srt: str
    output_file_name: str


def format_srt_time(seconds: float) -> str:
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def transcribe_video(
    video_path: str | Path,
    model_size: str = "base",
    source_language: str = "auto",
    progress_callback: ProgressCallback | None = None,
) -> tuple[list[dict[str, float | str]], str]:
    if progress_callback:
        progress_callback(
            {
                "type": "transcribing_started",
                "stage": "transcribing",
                "message": f"正在加载 Whisper {model_size} 模型。",
            }
        )

    model = WhisperModel(model_size, device="cpu", compute_type="int8")

    transcribe_options: dict[str, object] = {
        "word_timestamps": True,
    }
    if source_language and source_language != "auto":
        transcribe_options["language"] = source_language

    segments, info = model.transcribe(str(video_path), **transcribe_options)

    results: list[dict[str, float | str]] = []
    for index, seg in enumerate(segments, 1):
        text = seg.text.strip()
        if not text:
            continue

        result = {
            "start": seg.start,
            "end": max(seg.end, seg.start + 0.1),
            "text": text,
        }
        results.append(result)

        if progress_callback:
            progress_callback(
                {
                    "type": "transcribing_progress",
                    "stage": "transcribing",
                    "message": f"已识别 {len(results)} 条字幕分段。",
                    "transcribedCount": len(results),
                    "latestText": text[:80],
                    "segmentStart": seg.start,
                    "segmentEnd": max(seg.end, seg.start + 0.1),
                }
            )

    detected_language = info.language or source_language or "auto"
    if progress_callback:
        progress_callback(
            {
                "type": "transcribing_finished",
                "stage": "transcribing",
                "message": f"语音识别完成，共 {len(results)} 条分段。",
                "transcribedCount": len(results),
                "totalCount": len(results),
                "detectedLanguage": detected_language,
            }
        )

    return results, detected_language


def translate_segments(
    segments: list[dict[str, float | str]],
    source_lang: str = "auto",
    target_lang: str = "zh-CN",
    progress_callback: ProgressCallback | None = None,
) -> list[dict[str, float | str]]:
    translator_source = "auto" if source_lang == "auto" else source_lang
    translator = GoogleTranslator(source=translator_source, target=target_lang)

    total = len(segments)
    if progress_callback:
        progress_callback(
            {
                "type": "translating_started",
                "stage": "translating",
                "message": f"开始翻译字幕，共 {total} 条。",
                "translatedCount": 0,
                "totalCount": total,
            }
        )

    translations: list[dict[str, float | str]] = []
    for index, seg in enumerate(segments, 1):
        source_text = str(seg["text"])
        used_fallback = False

        try:
            translated_text = translator.translate(source_text)
        except Exception:
            translated_text = source_text
            used_fallback = True

        translations.append(
            {
                "start": float(seg["start"]),
                "end": float(seg["end"]),
                "source_text": source_text,
                "translated_text": translated_text,
            }
        )

        if progress_callback:
            message = f"已翻译 {index}/{total} 条字幕。"
            if used_fallback:
                message = f"第 {index} 条翻译失败，已回退原文。"

            progress_callback(
                {
                    "type": "translating_progress",
                    "stage": "translating",
                    "message": message,
                    "translatedCount": index,
                    "totalCount": total,
                    "latestText": translated_text[:80],
                    "latestSourceText": source_text[:80],
                    "segmentStart": float(seg["start"]),
                    "segmentEnd": float(seg["end"]),
                    "usedFallback": used_fallback,
                }
            )

        time.sleep(0.3)

    return translations


def build_srt(segments: list[SubtitleSegment]) -> str:
    srt_lines: list[str] = []

    for index, seg in enumerate(segments, 1):
        start = format_srt_time(seg.start)
        end = format_srt_time(seg.end)
        srt_lines.append(str(index))
        srt_lines.append(f"{start} --> {end}")
        srt_lines.append(seg.translated_text or seg.source_text)
        srt_lines.append("")

    return "\n".join(srt_lines)


def build_source_srt(segments: list[SubtitleSegment]) -> str:
    srt_lines: list[str] = []

    for index, seg in enumerate(segments, 1):
        start = format_srt_time(seg.start)
        end = format_srt_time(seg.end)
        srt_lines.append(str(index))
        srt_lines.append(f"{start} --> {end}")
        srt_lines.append(seg.source_text)
        srt_lines.append("")

    return "\n".join(srt_lines)


def generate_subtitles(
    video_path: str | Path,
    model_size: str = "base",
    source_language: str = "auto",
    target_language: str = "zh-CN",
    progress_callback: ProgressCallback | None = None,
) -> SubtitleResult:
    path = Path(video_path)
    raw_segments, detected_language = transcribe_video(
        path,
        model_size=model_size,
        source_language=source_language,
        progress_callback=progress_callback,
    )

    if not raw_segments:
        raise ValueError("未识别到可用的字幕分段，请尝试更换文件或模型大小。")

    translations = translate_segments(
        raw_segments,
        source_lang=detected_language if detected_language else source_language,
        target_lang=target_language,
        progress_callback=progress_callback,
    )

    segments = [
        SubtitleSegment(
            id=str(index),
            start=float(item["start"]),
            end=float(item["end"]),
            source_text=str(item["source_text"]),
            translated_text=str(item["translated_text"]),
        )
        for index, item in enumerate(translations, 1)
    ]

    output_file_name = f"{path.stem}_{target_language}.srt"
    srt = build_srt(segments)
    source_srt = build_source_srt(segments)
    result = SubtitleResult(
        detected_language=detected_language,
        segments=segments,
        srt=srt,
        source_srt=source_srt,
        output_file_name=output_file_name,
    )

    if progress_callback:
        progress_callback(
            {
                "type": "completed",
                "stage": "complete",
                "message": f"字幕生成完成，共 {len(segments)} 条。",
                "translatedCount": len(segments),
                "totalCount": len(segments),
                "detectedLanguage": detected_language,
                "result": serialize_result(result),
            }
        )

    return result


def serialize_result(result: SubtitleResult) -> dict[str, object]:
    return {
        "detectedLanguage": result.detected_language,
        "outputFileName": result.output_file_name,
        "srt": result.srt,
        "sourceSrt": result.source_srt,
        "segments": [
            {
                "id": segment.id,
                "start": segment.start,
                "end": segment.end,
                "sourceText": segment.source_text,
                "translatedText": segment.translated_text,
            }
            for segment in result.segments
        ],
    }


def serialize_segment(segment: SubtitleSegment) -> dict[str, object]:
    return asdict(segment)
