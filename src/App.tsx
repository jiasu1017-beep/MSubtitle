import { useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, MAX_FILE_SIZE_BYTES, SUPPORTED_FILE_TYPES } from './constants';
import { ExportPanel } from './components/ExportPanel';
import { ProcessStatus } from './components/ProcessStatus';
import { SubtitlePreview } from './components/SubtitlePreview';
import { UploadForm } from './components/UploadForm';
import {
  checkServiceHealth,
  createSubtitleTask,
  fetchTaskResult,
  subscribeTaskEvents,
} from './services/localSubtitleApi';
import type {
  ActivityItem,
  AppConfig,
  ServiceStatus,
  SubtitleResult,
  SubtitleSegment,
  TaskEvent,
  TaskStage,
} from './types';
import { downloadTextFile } from './utils/download';

export default function App() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [file, setFile] = useState<File | null>(null);
  const [taskId, setTaskId] = useState('');
  const [stage, setStage] = useState<TaskStage>('idle');
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus>('checking');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [latestMessage, setLatestMessage] = useState('准备连接本机字幕服务。');
  const [isBusy, setIsBusy] = useState(false);
  const [translatedCount, setTranslatedCount] = useState(0);
  const [transcribedCount, setTranscribedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [detectedLanguage, setDetectedLanguage] = useState('');
  const [activityItems, setActivityItems] = useState<ActivityItem[]>([]);
  const [result, setResult] = useState<SubtitleResult | null>(null);
  const [liveSegments, setLiveSegments] = useState<SubtitleSegment[]>([]);

  const streamCleanupRef = useRef<(() => void) | null>(null);
  const transcribedCountRef = useRef(0);
  const totalCountRef = useRef(0);

  useEffect(() => {
    void refreshServiceHealth();

    return () => {
      streamCleanupRef.current?.();
    };
  }, []);

  async function refreshServiceHealth() {
    setServiceStatus('checking');

    try {
      await checkServiceHealth();
      setServiceStatus('online');
      setError('');
      setLatestMessage('本机字幕服务已就绪，可以开始处理。');
    } catch {
      setServiceStatus('offline');
      setError('未检测到本机字幕服务，请先运行 python backend/app.py。');
      setLatestMessage('等待本机字幕服务连接。');
    }
  }

  async function handleSubmit() {
    setError('');
    setWarning('');
    setResult(null);
    setTranslatedCount(0);
    setTranscribedCount(0);
    setTotalCount(0);
    setLiveSegments([]);
    transcribedCountRef.current = 0;
    totalCountRef.current = 0;
    setDetectedLanguage('');
    setActivityItems([]);

    const validationError = validateInputs(file, serviceStatus);
    if (validationError) {
      setStage('error');
      setError(validationError);
      return;
    }

    setIsBusy(true);
    setStage('queued');
    setLatestMessage('正在创建任务并上传文件到本机服务。');

    try {
      const created = await createSubtitleTask(file!, config);
      setTaskId(created.taskId);
      appendActivity({
        id: crypto.randomUUID(),
        tone: 'neutral',
        title: '任务已创建',
        detail: `任务 ${created.taskId.slice(0, 8)} 已开始处理。`,
      });

      streamCleanupRef.current?.();
      let closedByApp = false;

      streamCleanupRef.current = subscribeTaskEvents(created.taskId, {
        onEvent: (event: TaskEvent) => {
          void handleTaskEvent(event, created.taskId, () => {
            closedByApp = true;
            streamCleanupRef.current?.();
          });
        },
        onError: (streamError: Error) => {
          if (closedByApp) {
            return;
          }

          setStage('error');
          setIsBusy(false);
          setError(streamError.message);
          appendActivity({
            id: crypto.randomUUID(),
            tone: 'error',
            title: '进度流已中断',
            detail: streamError.message,
          });
        },
      });
    } catch (processingError) {
      setStage('error');
      setIsBusy(false);
      setError(
        processingError instanceof Error
          ? processingError.message
          : '任务创建失败，请检查本机服务。',
      );
    }
  }

  async function handleTaskEvent(
    event: TaskEvent,
    currentTaskId: string,
    closeStream: () => void,
  ) {
    setStage(event.stage);
    setLatestMessage(event.message);
    setTranslatedCount(event.translatedCount ?? 0);
    const nextTranscribedCount = event.transcribedCount ?? transcribedCountRef.current;
    const nextTotalCount = event.totalCount ?? totalCountRef.current;
    transcribedCountRef.current = nextTranscribedCount;
    totalCountRef.current = nextTotalCount;
    setTranscribedCount(nextTranscribedCount);
    setTotalCount(nextTotalCount);

    if (event.detectedLanguage) {
      setDetectedLanguage(event.detectedLanguage);
    }

    if (event.segmentStart !== undefined) {
      const segStart = event.segmentStart;
      const segEnd = event.segmentEnd ?? 0;
      const sourceText = event.latestSourceText ?? event.latestText ?? '';
      const translatedText = event.latestTranslatedText ?? '';

      setLiveSegments((prev) => {
        const existing = prev.findIndex((s) => s.start === segStart);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = {
            ...updated[existing],
            sourceText: sourceText || updated[existing].sourceText,
            translatedText: translatedText || updated[existing].translatedText,
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: crypto.randomUUID(),
            start: segStart,
            end: segEnd,
            sourceText,
            translatedText,
          },
        ];
      });
    }

    if (event.usedFallback) {
      setWarning('部分分段翻译失败，系统已自动回退原文，不影响导出。');
    }

    appendActivity(mapEventToActivity(event));

    if (event.stage === 'complete') {
      closeStream();
      const nextResult = event.result ?? (await fetchTaskResult(currentTaskId));
      setResult(nextResult);
      setIsBusy(false);
      return;
    }

    if (event.stage === 'error') {
      closeStream();
      setError(event.message);
      setIsBusy(false);
    }
  }

  function appendActivity(item: ActivityItem) {
    setActivityItems((current) => [item, ...current].slice(0, 8));
  }

  function handleDownload() {
    if (!result) {
      return;
    }

    downloadTextFile(result.srt, result.outputFileName);
  }

  function handleDownloadSource() {
    if (!result) {
      return;
    }

    const sourceFileName = result.outputFileName.replace(/_\w+\.srt$/, '_source.srt');
    downloadTextFile(result.sourceSrt, sourceFileName);
  }

  const progressValue =
    stage === 'translating' && totalCount > 0
      ? Math.round((translatedCount / totalCount) * 100)
      : stage === 'complete'
        ? 100
        : stage === 'transcribing' && transcribedCount > 0
          ? Math.min(95, 10 + transcribedCount * 4)
          : stage === 'queued'
            ? 5
            : 0;

  const previewSegments = result?.segments ?? (stage !== 'idle' && stage !== 'error' ? liveSegments : []);

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">MSubtitle Studio</p>
          <h1>视频字幕自动翻译工具</h1>
          <p className="hero-text">
            现在页面会实时展示本机识别与翻译状态，保留暖色调的同时，把体验打磨成更像正式发布版的字幕工作台。
          </p>
          <div className="hero-actions">
            <button className="primary-button" type="button" onClick={() => void refreshServiceHealth()}>
              检查本机服务
            </button>
            <div className={`service-pill ${serviceStatus}`}>
              {serviceStatus === 'checking' && '连接中'}
              {serviceStatus === 'online' && '服务在线'}
              {serviceStatus === 'offline' && '服务离线'}
            </div>
          </div>
        </div>

        <div className="hero-card spotlight-card">
          <div className="spotlight-head">
            <span className="spotlight-kicker">Live Run</span>
            <strong>{stageLabel(stage)}</strong>
          </div>
          <div className="spotlight-progress">
            <div className="spotlight-ring">
              <span>{progressValue}%</span>
            </div>
            <div>
              <p className="spotlight-text">{latestMessage}</p>
              <p className="spotlight-meta">
                {stage === 'translating' && totalCount > 0
                  ? `已翻译 ${translatedCount} / ${totalCount}`
                  : stage === 'transcribing'
                    ? `已识别 ${transcribedCount} 条分段`
                    : detectedLanguage
                      ? `识别语言：${detectedLanguage}`
                      : '等待任务开始'}
              </p>
            </div>
          </div>
          <div className="spotlight-grid">
            <div>
              <span>任务</span>
              <strong>{taskId ? taskId.slice(0, 8) : '--'}</strong>
            </div>
            <div>
              <span>语言</span>
              <strong>{detectedLanguage || config.sourceLanguage}</strong>
            </div>
            <div>
              <span>模型</span>
              <strong>{config.modelSize}</strong>
            </div>
          </div>
        </div>
      </header>

      <main className="single-column-flow">
        <UploadForm
          config={config}
          file={file}
          disabled={isBusy}
          serviceStatus={serviceStatus}
          onConfigChange={setConfig}
          onFileChange={setFile}
          onSubmit={handleSubmit}
        />
        <ProcessStatus
          stage={stage}
          serviceStatus={serviceStatus}
          error={error}
          warning={warning}
          latestMessage={latestMessage}
          translatedCount={translatedCount}
          transcribedCount={transcribedCount}
          totalCount={totalCount}
          activityItems={activityItems}
        />
        <SubtitlePreview segments={previewSegments} />
        <ExportPanel
          disabled={!result}
          subtitleCount={result?.segments.length ?? liveSegments.length}
          outputFileName={result?.outputFileName ?? ''}
          onDownloadSource={handleDownloadSource}
          onDownloadTranslated={handleDownload}
        />
      </main>
    </div>
  );
}

function validateInputs(file: File | null, serviceStatus: ServiceStatus): string {
  if (serviceStatus !== 'online') {
    return '本机字幕服务未连接，请先启动 python backend/app.py。';
  }

  if (!file) {
    return '请先选择一个视频或音频文件。';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `当前文件超过 ${(MAX_FILE_SIZE_BYTES / 1024 / 1024).toFixed(0)}MB，请先压缩或裁剪后再试。`;
  }

  if (file.type && !SUPPORTED_FILE_TYPES.includes(file.type)) {
    return `当前文件类型 ${file.type} 暂未列入支持范围，请尝试 MP4、WebM、MP3、M4A 或 WAV。`;
  }

  return '';
}

function mapEventToActivity(event: TaskEvent): ActivityItem {
  if (event.stage === 'error') {
    return {
      id: crypto.randomUUID(),
      tone: 'error',
      title: '任务失败',
      detail: event.message,
    };
  }

  if (event.stage === 'complete') {
    return {
      id: crypto.randomUUID(),
      tone: 'success',
      title: '字幕已生成',
      detail: event.message,
    };
  }

  if (event.usedFallback) {
    return {
      id: crypto.randomUUID(),
      tone: 'warning',
      title: '翻译已回退原文',
      detail: event.message,
    };
  }

  return {
    id: crypto.randomUUID(),
    tone: 'neutral',
    title: eventTitle(event),
    detail: event.message,
  };
}

function eventTitle(event: TaskEvent): string {
  switch (event.type) {
    case 'queued':
      return '任务排队中';
    case 'transcribing_started':
      return '开始识别';
    case 'transcribing_progress':
      return '识别进行中';
    case 'transcribing_finished':
      return '识别完成';
    case 'translating_started':
      return '开始翻译';
    case 'translating_progress':
      return '翻译进行中';
    default:
      return '任务更新';
  }
}

function stageLabel(stage: TaskStage): string {
  switch (stage) {
    case 'queued':
      return '任务排队';
    case 'transcribing':
      return '识别中';
    case 'translating':
      return '翻译中';
    case 'complete':
      return '已完成';
    case 'error':
      return '处理中断';
    default:
      return '准备就绪';
  }
}
