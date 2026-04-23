type ExportPanelProps = {
  disabled: boolean;
  subtitleCount: number;
  outputFileName: string;
  onDownload: () => void;
};

export function ExportPanel({
  disabled,
  subtitleCount,
  outputFileName,
  onDownload,
}: ExportPanelProps) {
  return (
    <section className="panel export-panel">
      <div className="export-header">
        <p className="eyebrow">Export</p>
        <h2>准备发布的字幕文件</h2>
        <p className="panel-note">
          完成后可直接导出 <code>SRT</code>，文件名会自动带上中文后缀。
        </p>
      </div>

      <div className="export-body">
        <div className="export-meta">
          <div>
            <span>字幕条数</span>
            <strong>{subtitleCount}</strong>
          </div>
          <div>
            <span>输出文件</span>
            <strong>{outputFileName || '--'}</strong>
          </div>
        </div>

        <button className="primary-button" type="button" disabled={disabled} onClick={onDownload}>
          下载 SRT
        </button>
      </div>
    </section>
  );
}
