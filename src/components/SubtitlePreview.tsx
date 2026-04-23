import type { SubtitleSegment } from '../types';
import { formatTimestamp } from '../utils/time';

type SubtitlePreviewProps = {
  segments: SubtitleSegment[];
};

export function SubtitlePreview({ segments }: SubtitlePreviewProps) {
  return (
    <section className="panel preview-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Preview</p>
          <h2>字幕工作台</h2>
        </div>
        <p className="panel-note">{segments.length} 条字幕分段</p>
      </div>

      {segments.length === 0 ? (
        <div className="empty-state rich-empty">
          <strong>等待结果生成</strong>
          <p>任务完成后，这里会展示原文、中文译文和时间轴，适合直接做发布前检查。</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="subtitle-table">
            <thead>
              <tr>
                <th>#</th>
                <th>开始</th>
                <th>结束</th>
                <th>原文</th>
                <th>中文</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((segment, index) => (
                <tr key={segment.id}>
                  <td>{index + 1}</td>
                  <td>{formatTimestamp(segment.start)}</td>
                  <td>{formatTimestamp(segment.end)}</td>
                  <td className="source-cell">{segment.sourceText}</td>
                  <td className="translated-cell">
                    {segment.translatedText
                      ? segment.translatedText
                      : '待翻译'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
