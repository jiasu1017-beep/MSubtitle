import { LOCAL_API_BASE_URL } from '../constants';
import type { AppConfig, SubtitleResult, TaskEvent } from '../types';

export async function checkServiceHealth(): Promise<void> {
  const response = await fetch(`${LOCAL_API_BASE_URL}/api/health`);

  if (!response.ok) {
    throw new Error('本机字幕服务不可用。');
  }
}

export async function createSubtitleTask(
  file: File,
  config: AppConfig,
): Promise<{ taskId: string }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('sourceLanguage', config.sourceLanguage);
  formData.append('modelSize', config.modelSize);

  const response = await fetch(`${LOCAL_API_BASE_URL}/api/tasks`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, '任务创建失败，请稍后重试。'));
  }

  return (await response.json()) as { taskId: string };
}

export function subscribeTaskEvents(
  taskId: string,
  handlers: {
    onEvent: (event: TaskEvent) => void;
    onError: (error: Error) => void;
  },
): () => void {
  const eventSource = new EventSource(`${LOCAL_API_BASE_URL}/api/tasks/${taskId}/events`);

  eventSource.addEventListener('progress', (rawEvent) => {
    const event = JSON.parse((rawEvent as MessageEvent<string>).data) as TaskEvent;
    handlers.onEvent(event);
  });

  eventSource.addEventListener('heartbeat', () => {
    return;
  });

  eventSource.onerror = () => {
    handlers.onError(new Error('进度流连接中断，请检查本机服务是否仍在运行。'));
    eventSource.close();
  };

  return () => {
    eventSource.close();
  };
}

export async function fetchTaskResult(taskId: string): Promise<SubtitleResult> {
  const response = await fetch(`${LOCAL_API_BASE_URL}/api/tasks/${taskId}/result`);

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, '读取字幕结果失败。'));
  }

  return (await response.json()) as SubtitleResult;
}

async function extractErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string };
    return data.message || fallback;
  } catch {
    return fallback;
  }
}
