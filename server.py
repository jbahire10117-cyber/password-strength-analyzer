"""
JPass Studio - local HTTP + JSON API server.

Binds to 127.0.0.1 only. Serves the static app and a small REST API backed by
jpass.db. Standard library only.
"""

from __future__ import annotations

import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import database as store

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8080

# Only these files are served. The database file and Python sources are never
# exposed over HTTP.
PUBLIC_FILES = {"index.html", "app.js", "styles.css", "db.js"}


class JPassHandler(BaseHTTPRequestHandler):
    server_version = "JPassStudio/1.0"

    # -- helpers ------------------------------------------------------------

    def _send_json(self, payload, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _error(self, message: str, status: int = 400) -> None:
        self._send_json({"ok": False, "error": message}, status)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        if length > 1_000_000:
            raise ValueError("request payload too large")
        raw = self.rfile.read(length)
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("JSON object expected")
        return data

    def _serve_static(self, path: str) -> None:
        name = path.lstrip("/") or "index.html"
        if name not in PUBLIC_FILES:
            self._error("Not found", 404)
            return
        target = ROOT / name
        if not target.is_file():
            self._error("Not found", 404)
            return

        content = target.read_bytes()
        content_type = mimetypes.guess_type(name)[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type == "application/javascript":
            content_type += "; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(content)

    def log_message(self, fmt, *args) -> None:
        print(f"[jpass] {self.address_string()} - {fmt % args}")

    # -- routes -------------------------------------------------------------

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)

        try:
            if path == "/api/health":
                self._send_json({"ok": True, "status": "running", "database": str(store.DB_PATH)})
            elif path == "/api/stats":
                self._send_json({"ok": True, "stats": store.get_stats()})
            elif path == "/api/dictionary":
                self._send_json({"ok": True, **store.list_dictionary()})
            elif path == "/api/analysis":
                limit = int(query.get("limit", ["50"])[0])
                self._send_json({"ok": True, "items": store.list_analysis(limit)})
            elif path == "/api/vault/meta":
                self._send_json({"ok": True, "meta": store.get_vault_meta()})
            elif path == "/api/vault/items":
                self._send_json({"ok": True, "items": store.list_vault_items()})
            elif path.startswith("/api/"):
                self._error("Unknown API endpoint", 404)
            else:
                self._serve_static(path)
        except Exception as exc:  # noqa: BLE001
            self._error(str(exc), 500)

    def do_POST(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        try:
            payload = self._read_json()
            if path == "/api/analysis":
                record_id = store.save_analysis(payload)
                self._send_json({"ok": True, "id": record_id}, 201)
            elif path == "/api/dictionary":
                added = store.add_dictionary_entry(payload.get("kind", ""), payload.get("value", ""))
                self._send_json({"ok": True, "added": added}, 201 if added else 200)
            elif path == "/api/vault/meta":
                created = store.init_vault(payload)
                self._send_json({"ok": True, "created": created}, 201 if created else 200)
            elif path == "/api/vault/items":
                record_id = store.save_vault_item(payload)
                self._send_json({"ok": True, "id": record_id}, 201)
            else:
                self._error("Unknown API endpoint", 404)
        except ValueError as exc:
            self._error(str(exc), 400)
        except Exception as exc:  # noqa: BLE001
            self._error(str(exc), 500)

    def do_DELETE(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)
        raw_id = query.get("id", [None])[0]
        record_id = int(raw_id) if raw_id and raw_id.isdigit() else None

        try:
            if path == "/api/analysis":
                removed = store.delete_analysis(record_id)
                self._send_json({"ok": True, "deleted": removed})
            elif path == "/api/vault/items":
                removed = store.delete_vault_item(record_id)
                self._send_json({"ok": True, "deleted": removed})
            elif path.startswith("/api/"):
                self._error("Unknown API endpoint", 404)
            else:
                self._error("Not found", 404)
        except Exception as exc:  # noqa: BLE001
            self._error(str(exc), 500)


def main() -> None:
    store.init_db()
    server = ThreadingHTTPServer((HOST, PORT), JPassHandler)
    server.daemon_threads = True
    print(f"JPass Studio running at http://{HOST}:{PORT}/")
    print(f"Database: {store.DB_PATH}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping JPass Studio...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
