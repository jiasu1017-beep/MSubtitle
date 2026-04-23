import type { SubtitleSegment } from '../types';
import { formatTimestamp } from './time';

export function buildSrt(segments: SubtitleSegment[]): string {
  return segments
    .map((segment, index) => {
      return [
        String(index + 1),
        `${formatTimestamp(segment.start)} --> ${formatTimestamp(segment.end)}`,
        segment.translatedText.trim() || segment.sourceText.trim(),
      ].join('\n');
    })
    .join('\n\n');
}
