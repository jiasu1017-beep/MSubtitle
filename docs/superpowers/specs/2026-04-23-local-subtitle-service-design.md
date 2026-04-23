# MSubtitle 本机字幕服务接入设计

## 1. 目标

将当前依赖在线 OpenAI 兼容接口的纯前端网页，改造成“本地网页 + 本机 Python API 服务”的工具。

用户目标：
- 不再在网页中填写 `API Key`
- 不再配置 `API Base URL`
- 继续通过网页上传音视频并获得中文字幕 `SRT`
- 尽量保留现有网页的预览与下载体验

本次目标：
- 前端改为调用本机 Python 服务
- Python 服务复用 `video-subtitle-translation/generate_subtitles.py` 的核心能力
- 使用 `faster-whisper + deep-translator`
- 支持健康检查、字幕生成、结果预览和 `SRT` 下载

非目标：
- 不做桌面应用打包
- 不做账户系统或任务历史
- 不做多任务队列
- 不做云端部署方案
- 不做多翻译引擎切换

## 2. 运行形态

系统由两部分组成：

1. React + Vite 前端网页
2. 本机 Python API 服务

推荐开发运行方式：

1. 手动启动 Python 服务
2. 启动 Vite 前端
3. 浏览器访问网页并调用本机 API

前端只与本机服务通信，不直接访问第三方转写或翻译接口。

## 3. 方案选择

### 3.1 备选方案

方案 A：前端继续直连在线接口
- 优点：结构最简单
- 缺点：仍需要用户自己填写 `API Key`，不满足本次目标

方案 B：前端接本机 Python API 服务
- 优点：保留现有网页体验，替换调用链成本低，最符合当前 skill 示例
- 缺点：需要额外启动一个本地服务进程

方案 C：改造成桌面应用
- 优点：最终使用体验更完整
- 缺点：范围明显扩大，不适合这次迭代

### 3.2 结论

采用方案 B。

原因：
- 和用户要求完全一致
- 可直接复用现有前端结构
- 可直接复用 `generate_subtitles.py` 的处理流程
- 改造边界清晰，交付速度最快

## 4. 前端设计

### 4.1 页面调整

保留：
- 文件上传
- 源语言选择
- 处理状态展示
- 字幕预览
- `SRT` 下载

删除：
- `API Base URL`
- `API Key`
- 在线翻译模型输入

新增或调整：
- 本机服务连接状态提示
- Whisper 模型大小选择，可默认 `base`
- 本机服务未启动时的引导文案

### 4.2 用户流程

1. 用户打开网页
2. 页面调用 `GET /api/health` 检查本机服务状态
3. 用户上传音视频文件
4. 用户选择源语言与模型大小
5. 用户点击“开始生成字幕”
6. 前端调用 `POST /api/subtitles`
7. 后端执行转写、翻译、SRT 生成
8. 前端展示分段预览并允许下载 `SRT`

### 4.3 前端状态

建议处理阶段：
- `idle`
- `checking_service`
- `validating`
- `uploading`
- `transcribing`
- `translating`
- `complete`
- `error`

说明：
- 前端无法精确拿到后端内部细粒度实时进度时，可以用“处理中”与阶段提示替代假进度条
- 服务不可达时，优先提示启动方式，而不是只显示网络错误

## 5. Python API 设计

### 5.1 接口

#### `GET /api/health`

用途：
- 前端检测本地服务是否可用

返回示例：

```json
{
  "ok": true
}
```

#### `POST /api/subtitles`

请求方式：
- `multipart/form-data`

请求字段：
- `file`: 上传的音视频文件
- `sourceLanguage`: 源语言，支持 `auto`
- `modelSize`: Whisper 模型大小，默认 `base`

返回示例：

```json
{
  "detectedLanguage": "en",
  "outputFileName": "video_zh.srt",
  "segments": [
    {
      "id": "1",
      "start": 0.0,
      "end": 1.5,
      "sourceText": "Hello",
      "translatedText": "你好"
    }
  ],
  "srt": "1\n00:00:00,000 --> 00:00:01,500\n你好\n"
}
```

### 5.2 服务职责拆分

建议新增：
- `backend/app.py`：HTTP 服务入口
- `backend/subtitle_service.py`：转写、翻译、SRT 生成
- `backend/models.py`：请求与响应结构，可选

也可以先用更轻的方案：
- `server.py`
- `subtitle_service.py`

核心原则：
- HTTP 层只负责接收请求、参数校验和返回结果
- 字幕处理逻辑集中在服务模块，方便测试和复用

## 6. 与现有脚本的关系

`video-subtitle-translation/generate_subtitles.py` 当前是命令行脚本，已经具备：
- Whisper 转写
- Google Translator 翻译
- `SRT` 生成

本次不建议前端直接调用脚本命令行输出。

建议做法：
- 提取其核心逻辑到可复用函数
- API 服务直接调用这些函数

这样可以避免：
- 解析命令行日志
- 处理临时文件耦合过重
- 错误信息不结构化

建议保留脚本命令行能力，但把逻辑抽到共享模块中。

## 7. 前端代码改造点

### 7.1 类型

调整 `src/types.ts`：
- 删除 `AppConfig` 中的 `apiKey`、`baseUrl`、`translationModel`
- 新增 `modelSize`
- 可新增服务状态类型

### 7.2 常量

调整 `src/constants.ts`：
- 删除 OpenAI 默认配置
- 增加本地 API 基础地址，例如 `http://127.0.0.1:8000`
- 增加可选 Whisper 模型列表

### 7.3 服务层

替换 `src/services/openaiCompatible.ts` 为：
- `src/services/localSubtitleApi.ts`

职责：
- `checkServiceHealth()`
- `generateSubtitles(file, config)`

### 7.4 组件

重点改动：
- `UploadForm.tsx`：移除 API 相关输入，改为本地处理参数
- `ProcessStatus.tsx`：增加服务未启动提示
- `App.tsx`：启动时检查服务，提交流程切换到本地 API

## 8. 错误处理

需要覆盖：

### 8.1 服务不可用

场景：
- Python 服务未启动
- 端口错误

前端提示：
- 明确说明未检测到本机服务
- 给出启动命令或启动说明

### 8.2 依赖缺失

场景：
- 未安装 `faster-whisper`
- 未安装 `deep-translator`

后端返回清晰错误信息，前端直接展示。

### 8.3 转写或翻译失败

策略：
- 转写失败则本次任务失败
- 翻译单段失败时保留原文，不中断整体任务

### 8.4 文件问题

场景：
- 文件类型不支持
- 文件过大
- 上传为空

前后端都应做校验，避免只靠单侧兜底。

## 9. 跨域与开发联调

开发环境中前端和 Python 服务很可能运行在不同端口，因此需要：
- 后端启用本地开发 CORS
或
- Vite 配置开发代理，把 `/api` 转发到 Python 服务

推荐优先使用 Vite 代理，这样前端代码里可以统一使用相对路径 `/api/...`。

## 10. 测试范围

本次至少验证：
- 服务已启动时，页面可正常生成字幕
- 服务未启动时，页面能给出明确提示
- 英文视频可以生成中文字幕 `SRT`
- 翻译失败时仍能保留原文字幕
- 生成的 `SRT` 可以正常下载

建议测试输入：
- 短英文视频
- 短音频文件
- 一个无效文件

## 11. 实施顺序

1. 抽取 Python 字幕处理逻辑为可复用模块
2. 新增本机 Python API 服务
3. 本地验证 API 可返回分段与 `SRT`
4. 改造前端类型、常量和服务层
5. 调整页面表单与状态提示
6. 联调并编译预览

## 12. 风险

- `faster-whisper` 首次加载模型较慢
- 本机 Python 环境和依赖安装可能成为使用门槛
- 长视频处理时间较久，前端需要避免让用户误以为卡死
- `deep-translator` 依赖外部翻译服务，可用性不一定完全稳定

## 13. 后续迭代

后续可考虑：
- 自动启动本机服务
- 桌面应用打包
- 双语字幕导出
- 任务历史记录
- 更多导出格式
