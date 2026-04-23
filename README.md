# MSubtitle

本地网页字幕工具：上传视频或音频文件，调用你电脑上的 Python 服务完成转写、翻译，并导出中文字幕 `SRT`。

## 当前方案

- 前端：`React + Vite`
- 本机服务：`Flask`
- 语音识别：`faster-whisper`
- 翻译：`deep-translator`

网页里不再需要填写 `API Key` 或 `API Base URL`。

## 依赖安装

前端依赖：

```bash
npm install
```

Python 依赖：

```bash
pip install flask faster-whisper deep-translator
```

## 启动方式

先启动本机字幕服务：

```bash
npm run backend
```

再启动前端：

```bash
npm run dev
```

或构建后预览：

```bash
npm run build
npm run preview
```

## 使用流程

1. 启动本机 Python 服务
2. 打开网页
3. 上传视频或音频文件
4. 选择源语言和 Whisper 模型
5. 点击“开始生成字幕”
6. 预览结果并下载 `SRT`

## 说明

- 默认本机服务地址为 `http://127.0.0.1:8000`
- 前端文件大小限制为 `512MB`
- 翻译单段失败时会自动回退为原文
- 首次加载 Whisper 模型可能较慢
