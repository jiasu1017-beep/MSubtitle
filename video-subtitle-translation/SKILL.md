---
name: video-subtitle-translation
description: Use when user asks to recognize video subtitles, transcribe audio to text, translate subtitles to another language, or generate timed subtitle files (SRT/ASS/VTT)
---

# Video Subtitle Recognition and Translation

## Overview

Generate translated subtitles with time labels from video files using Whisper for transcription and deep-translator for translation.

## When to Use

- User says "识别视频字幕"
- User says "翻译字幕"
- User says "generate subtitles for video"
- User says "add Chinese subtitles to video"
- User provides video and asks for translated subtitle file

## Core Workflow

```
Video File → Whisper Transcription → Translation → SRT Output
```

## Implementation

### Step 1: Install Dependencies

```bash
pip install faster-whisper deep-translator
```

### Step 2: Transcribe Video with Whisper

```python
from faster_whisper import WhisperModel

model = WhisperModel('base', device='cpu', compute_type='int8')
segments, info = model.transcribe(video_path, word_timestamps=True)

results = []
for seg in segments:
    results.append({
        'start': seg.start,
        'end': seg.end,
        'text': seg.text.strip()
    })
```

**Model sizes:** `tiny`, `base`, `small`, `medium`, `large` (smaller = faster, larger = more accurate)

### Step 3: Translate Segments

```python
from deep_translator import GoogleTranslator

translator = GoogleTranslator(source='en', target='zh-CN')
translations = []

for seg in results:
    try:
        trans = translator.translate(seg['text'])
    except Exception:
        trans = seg['text']  # fallback to original
    translations.append({
        'start': seg['start'],
        'end': seg['end'],
        'text_en': seg['text'],
        'text_zh': trans
    })
```

### Step 4: Generate SRT File

```python
def format_time(seconds):
    """Convert seconds to SRT time format HH:MM:SS,mmm"""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"

srt_lines = []
for i, seg in enumerate(translations, 1):
    start = format_time(seg['start'])
    end = format_time(seg['end'])
    srt_lines.append(f"{i}\n{start} --> {end}\n{sec['text_zh']}\n")

with open('output.srt', 'w', encoding='utf-8') as f:
    f.write('\n'.join(srt_lines))
```

## Quick Reference

| Format | Time Format | Example |
|--------|-------------|---------|
| SRT | HH:MM:SS,mmm | 00:01:23,456 |
| VTT | HH:MM:SS.mmm | 00:01:23.456 |
| ASS | H:MM:SS.cc | 1:01:23.45 |

## Common Mistakes

1. **Long videos timeout** - Process in batches or increase timeout
2. **Special chars in filename** - Use raw string `r"path"` or escape properly
3. **API rate limits** - Add `time.sleep(0.3)` between translations
4. **Translation fails** - Fallback to original text, don't skip segment

## Output File Naming

```
Original: video.mp4
SRT:      video_zh.srt
```

## Example Session

```bash
# Install
pip install faster-whisper deep-translator

# Run Python script to:
# 1. Transcribe video with Whisper
# 2. Translate with Google Translator
# 3. Output SRT file with time labels
```
