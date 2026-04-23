import type { ActivityItem, ServiceStatus, TaskStage } from '../types';

type ProcessStatusProps = {
  stage: TaskStage;
  serviceStatus: ServiceStatus;
  error: string;
  warning: string;
  latestMessage: string;
  translatedCount: number;
  transcribedCount: number;
  totalCount: number;
  activityItems: ActivityItem[];
};

const steps: Array<{ key: Exclude<TaskStage, 'idle' | 'error'>; label: string }> = [
  { key: 'queued', label: '任务已创建' },
  { key: 'transcribing', label: '语音识别' },
  { key: 'translating', label: '字幕翻译' },
  { key: 'complete', label: '结果生成' },
];

export function ProcessStatus({
  stage,
  serviceStatus,
  error,
  warning,
  latestMessage,
  translatedCount,
  transcribedCount,
  totalCount,
  activityItems,
}: ProcessStatusProps) {
  const activeIndex = steps.findIndex((step) => step.key === stage);

  return (
    <section className="panel process-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Progress</p>
          <h2>实时进度面板</h2>
        </div>
        <p className="panel-note">阶段推送来自本机服务，翻译部分会实时显示已完成分段数。</p>
      </div>

      <div className="status-track">
        {steps.map((step, index) => {
          const isDone = stage === 'complete' || (activeIndex >= 0 && index <= activeIndex);
          const isCurrent = step.key === stage;

          return (
            <div
              key={step.key}
              className={`status-step${isDone ? ' done' : ''}${isCurrent ? ' current' : ''}`}
            >
              <span>{index + 1}</span>
              <strong>{step.label}</strong>
            </div>
          );
        })}
      </div>

      <div className="metric-row">
        <div className="metric-card">
          <span>当前状态</span>
          <strong>{latestMessage}</strong>
        </div>
        <div className="metric-card">
          <span>识别分段</span>
          <strong>{transcribedCount}</strong>
        </div>
        <div className="metric-card">
          <span>翻译进度</span>
          <strong>{totalCount > 0 ? `${translatedCount} / ${totalCount}` : '--'}</strong>
        </div>
      </div>

      {serviceStatus === 'offline' ? (
        <div className="banner error">
          未检测到本机服务。请先运行 <code>python backend/app.py</code>，然后刷新页面重试。
        </div>
      ) : null}
      {warning ? <div className="banner warning">{warning}</div> : null}
      {error ? <div className="banner error">{error}</div> : null}

      <div className="activity-list">
        <div className="activity-head">
          <strong>活动日志</strong>
          <span>{activityItems.length} 条最新事件</span>
        </div>
        {activityItems.length === 0 ? (
          <div className="activity-empty">任务开始后，这里会持续更新识别和翻译日志。</div>
        ) : (
          activityItems.map((item) => (
            <div key={item.id} className={`activity-item ${item.tone}`}>
              <div className="activity-dot" />
              <div>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
