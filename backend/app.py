from __future__ import annotations

import json
import sys
import tempfile
import threading
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from flask import Flask, Response, jsonify, request, stream_with_context

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.subtitle_service import generate_subtitles, serialize_result

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 512 * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".mp3",
    ".mp4",
    ".wav",
    ".webm",
    ".mov",
    ".mkv",
    ".m4a",
}


@dataclass
class TaskState:
    id: str
    source_language: str
    model_size: str
    file_name: str
    temp_path: str
    status: str = "queued"
    events: list[dict[str, Any]] = field(default_factory=list)
    result: dict[str, Any] | None = None
    error: str | None = None
    condition: threading.Condition = field(default_factory=threading.Condition)

    def publish(self, event: dict[str, Any]) -> None:
        payload = {
            "taskId": self.id,
            "status": self.status,
            **event,
        }
        with self.condition:
            self.events.append(payload)
            self.condition.notify_all()


TASKS: dict[str, TaskState] = {}
TASKS_LOCK = threading.Lock()


@app.after_request
def add_cors_headers(response: Response) -> Response:
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
    return response


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"ok": True})


@app.route("/api/tasks", methods=["OPTIONS"])
@app.route("/api/tasks/<task_id>/events", methods=["OPTIONS"])
@app.route("/api/tasks/<task_id>/result", methods=["OPTIONS"])
def options(task_id: str | None = None):
    return ("", 204)


@app.route("/api/tasks", methods=["POST"])
def create_task():
    uploaded_file = request.files.get("file")
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify({"message": "请先选择一个音频或视频文件。"}), 400

    extension = Path(uploaded_file.filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify({"message": f"当前文件格式 {extension or '未知'} 暂不支持。"}), 400

    source_language = request.form.get("sourceLanguage", "auto")
    model_size = request.form.get("modelSize", "base")

    with tempfile.NamedTemporaryFile(delete=False, suffix=extension) as temp_file:
        uploaded_file.save(temp_file)
        temp_path = temp_file.name

    task = TaskState(
        id=str(uuid.uuid4()),
        source_language=source_language,
        model_size=model_size,
        file_name=uploaded_file.filename,
        temp_path=temp_path,
    )
    task.publish(
        {
            "type": "queued",
            "stage": "queued",
            "message": f"任务已创建，准备处理 {uploaded_file.filename}。",
        }
    )

    with TASKS_LOCK:
        TASKS[task.id] = task

    threading.Thread(target=run_task, args=(task.id,), daemon=True).start()

    return jsonify({"taskId": task.id})


@app.route("/api/tasks/<task_id>/events", methods=["GET"])
def stream_events(task_id: str):
    task = get_task(task_id)
    if task is None:
        return jsonify({"message": "任务不存在。"}), 404

    def generate():
        index = 0
        while True:
            with task.condition:
                while index >= len(task.events) and task.status not in {"complete", "error"}:
                    task.condition.wait(timeout=15)
                    if index >= len(task.events):
                        yield "event: heartbeat\ndata: {}\n\n"

                pending = task.events[index:]

            for event in pending:
                index += 1
                yield f"event: progress\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"

            if task.status in {"complete", "error"} and index >= len(task.events):
                break

    response = Response(stream_with_context(generate()), mimetype="text/event-stream")
    response.headers["Cache-Control"] = "no-cache"
    response.headers["X-Accel-Buffering"] = "no"
    return response


@app.route("/api/tasks/<task_id>/result", methods=["GET"])
def get_result(task_id: str):
    task = get_task(task_id)
    if task is None:
        return jsonify({"message": "任务不存在。"}), 404

    if task.status == "error":
        return jsonify({"message": task.error or "任务执行失败。"}), 500

    if task.status != "complete" or task.result is None:
        return jsonify({"message": "任务尚未完成。"}), 202

    return jsonify(task.result)


def run_task(task_id: str) -> None:
    task = get_task(task_id)
    if task is None:
        return

    task.status = "running"

    def progress_callback(event: dict[str, Any]) -> None:
        event_type = str(event.get("type", "progress"))
        stage = str(event.get("stage", "running"))

        if event_type == "completed":
            task.status = "complete"
            task.result = event.get("result") if isinstance(event.get("result"), dict) else None
        else:
            task.status = "running"

        task.publish(event)

    try:
        result = generate_subtitles(
            task.temp_path,
            model_size=task.model_size,
            source_language=task.source_language,
            target_language="zh-CN",
            progress_callback=progress_callback,
        )
        task.result = serialize_result(result)
        task.status = "complete"
    except Exception as exc:
        task.error = str(exc)
        task.status = "error"
        task.publish(
            {
                "type": "failed",
                "stage": "error",
                "message": task.error,
            }
        )
    finally:
        temp_path = Path(task.temp_path)
        if temp_path.exists():
            temp_path.unlink(missing_ok=True)


def get_task(task_id: str) -> TaskState | None:
    with TASKS_LOCK:
        return TASKS.get(task_id)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False, threaded=True)
