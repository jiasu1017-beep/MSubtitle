import type { AppConfig, WhisperModelSize } from './types';

export const DEFAULT_CONFIG: AppConfig = {
  sourceLanguage: 'auto',
  modelSize: 'base',
};

export const LOCAL_API_BASE_URL =
  import.meta.env.VITE_LOCAL_API_BASE_URL || 'http://127.0.0.1:8000';

export const WHISPER_MODEL_OPTIONS: WhisperModelSize[] = [
  'tiny',
  'base',
  'small',
  'medium',
  'large',
];

export const MAX_FILE_SIZE_BYTES = 512 * 1024 * 1024;

export const SUPPORTED_FILE_TYPES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/webm',
  'audio/x-m4a',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
];
