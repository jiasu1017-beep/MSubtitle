export type SourceLanguage = 'auto' | 'en' | 'ja' | 'ko' | 'fr' | 'de' | 'es';

export type WhisperModelSize = 'tiny' | 'base' | 'small' | 'medium' | 'large';

export type SubtitleSegment = {
  id: string;
  start: number;
  end: number;
  sourceText: string;
  translatedText: string;
};

export type SubtitleResult = {
  detectedLanguage: string;
  outputFileName: string;
  srt: string;
  sourceSrt: string;
  segments: SubtitleSegment[];
};

export type AppConfig = {
  sourceLanguage: SourceLanguage;
  modelSize: WhisperModelSize;
};

export type ServiceStatus = 'checking' | 'online' | 'offline';

export type TaskStage =
  | 'idle'
  | 'queued'
  | 'transcribing'
  | 'translating'
  | 'complete'
  | 'error';

export type TaskEvent = {
  taskId: string;
  status: string;
  type: string;
  stage: Exclude<TaskStage, 'idle'>;
  message: string;
  transcribedCount?: number;
  translatedCount?: number;
  totalCount?: number;
  detectedLanguage?: string;
  latestText?: string;
  latestSourceText?: string;
  latestTranslatedText?: string;
  segmentStart?: number;
  segmentEnd?: number;
  usedFallback?: boolean;
  result?: SubtitleResult;
};

export type ActivityItem = {
  id: string;
  tone: 'neutral' | 'success' | 'warning' | 'error';
  title: string;
  detail: string;
};
