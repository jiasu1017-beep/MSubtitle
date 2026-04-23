import { WHISPER_MODEL_OPTIONS } from '../constants';
import type { AppConfig, ServiceStatus, SourceLanguage } from '../types';

type UploadFormProps = {
  config: AppConfig;
  file: File | null;
  disabled: boolean;
  serviceStatus: ServiceStatus;
  onConfigChange: (nextConfig: AppConfig) => void;
  onFileChange: (file: File | null) => void;
  onSubmit: () => void;
};

const languageOptions: Array<{ value: SourceLanguage; label: string }> = [
  { value: 'auto', label: '自动检测' },
  { value: 'en', label: '英语' },
  { value: 'ja', label: '日语' },
  { value: 'ko', label: '韩语' },
  { value: 'fr', label: '法语' },
  { value: 'de', label: '德语' },
  { value: 'es', label: '西班牙语' },
];

export function UploadForm({
  config,
  file,
  disabled,
  serviceStatus,
  onConfigChange,
  onFileChange,
  onSubmit,
}: UploadFormProps) {
  return (
    <section className="panel form-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2>上传文件并开始本机任务</h2>
        </div>
        <p className="panel-note">
          整个流程在你的电脑上执行。这里保留必要参数，但不再暴露 API Key 和供应商配置。
        </p>
      </div>

      <div className={`service-chip ${serviceStatus}`}>
        {serviceStatus === 'checking' && '正在检查本机字幕服务状态...'}
        {serviceStatus === 'online' && '本机字幕服务已连接，支持实时推送进度'}
        {serviceStatus === 'offline' && '本机字幕服务未启动，请先运行 python backend/app.py'}
      </div>

      <label className="dropzone">
        <input
          type="file"
          accept="audio/*,video/*"
          disabled={disabled}
          onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
        />
        <span className="dropzone-kicker">Media Input</span>
        <strong>{file ? file.name : '拖入或点击选择音视频文件'}</strong>
        <p>支持 MP4、WebM、MOV、MP3、M4A、WAV 等常见格式。</p>
      </label>

      <div className="field-grid">
        <label className="field">
          <span>源语言</span>
          <select
            value={config.sourceLanguage}
            disabled={disabled}
            onChange={(event) =>
              onConfigChange({
                ...config,
                sourceLanguage: event.target.value as SourceLanguage,
              })
            }
          >
            {languageOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Whisper 模型</span>
          <select
            value={config.modelSize}
            disabled={disabled}
            onChange={(event) =>
              onConfigChange({
                ...config,
                modelSize: event.target.value as AppConfig['modelSize'],
              })
            }
          >
            {WHISPER_MODEL_OPTIONS.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-footer">
        <div className="value-points">
          <span>无需 API Key</span>
          <span>真实进度流</span>
          <span>生成即下载</span>
        </div>
        <button
          className="primary-button"
          type="button"
          disabled={disabled || serviceStatus !== 'online'}
          onClick={onSubmit}
        >
          开始生成字幕
        </button>
      </div>
    </section>
  );
}
