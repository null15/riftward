#!/usr/bin/env python3
"""Password-protected static site for the Riftward preview on Nightveil.

Serves a built game folder (Vite's dist/) behind a password form. Listens on
loopback only; Cloudflare Tunnel terminates TLS in front of it
(riftward.nightveil.dev). Dev-time tooling: never part of the game build.

Environment:
  PREVIEW_ROOT     folder to serve (a symlink to the current release is fine)
  PREVIEW_PORT     loopback port (default 8241)
  PREVIEW_PW_SALT  hex salt for the password hash
  PREVIEW_PW_HASH  hex PBKDF2-HMAC-SHA256 hash of the password
  PREVIEW_SECRET   hex key that signs the session cookie

`server.py --hash` reads a password on stdin and prints the three secret lines.
Install and deploy: tools/nightveil/deploy.sh (usage in its header).
"""

import gzip
import hashlib
import hmac
import os
import re
import secrets
import shutil
import sys
import threading
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote

ITERATIONS = 200_000
COOKIE = "__Host-riftward"
SESSION_SECONDS = 30 * 24 * 3600
MAX_BODY = 4096
WINDOW_SECONDS = 600
MAX_FAILURES = 8
GZIP_MAX_BYTES = 8 * 1024 * 1024
HOST_NAME = re.compile(r"[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?\Z")

COMMON_HEADERS = {
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Content-Security-Policy": "frame-ancestors 'none'",
}

TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".map": "application/json",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".glb": "model/gltf-binary",
    ".gltf": "model/gltf+json",
    ".bin": "application/octet-stream",
    ".wasm": "application/wasm",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".ico": "image/x-icon",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".woff2": "font/woff2",
    ".ktx2": "image/ktx2",
}
COMPRESSIBLE = {".html", ".js", ".mjs", ".css", ".json", ".map", ".svg", ".txt", ".gltf"}

LOGIN_HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Riftward - private preview</title>
<style nonce="{nonce}">
* {{ box-sizing: border-box; }}
body {{ margin: 0; min-height: 100svh; display: grid; place-items: center; padding: 24px; background: #15181b; color: #e3e8ec; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }}
form {{ width: 100%; max-width: 22rem; display: flex; flex-direction: column; gap: 12px; padding: 28px; background: #22272c; border: 1px solid #3a4148; border-radius: 10px; }}
h1 {{ margin: 0; font-size: 28px; line-height: 1.2; letter-spacing: 0.02em; }}
.lead {{ margin: 0 0 8px; color: #9aa6b0; }}
label {{ font-size: 14px; font-weight: 600; }}
input {{ width: 100%; height: 40px; padding: 0 12px; border: 1px solid #4a535c; border-radius: 6px; background: #15181b; color: inherit; font: inherit; }}
button {{ height: 40px; border: 0; border-radius: 6px; background: #2f8f80; color: #f2fbf9; font: inherit; font-weight: 700; cursor: pointer; }}
button:hover {{ background: #36a392; }}
input:focus-visible, button:focus-visible {{ outline: 2px solid #8fd6c8; outline-offset: 2px; }}
.error {{ margin: 0; font-size: 14px; color: #f08a8a; }}
</style>
</head>
<body>
<form method="post" action="/login">
<h1>Riftward</h1>
<p class="lead">Private preview. Enter the password to play.</p>
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
<input id="next" name="next" type="hidden" value="/">
{message}<button type="submit">Play</button>
</form>
<script nonce="{nonce}">document.getElementById("next").value = location.pathname + location.search;</script>
</body>
</html>
"""


def hash_password(password: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)


def safe_next(value: str) -> str:
    """A same-site path to return to after login, or "/"."""
    if not value.startswith("/") or value.startswith("//") or "\\" in value or len(value) > 512:
        return "/"
    if any(ord(c) < 0x21 or ord(c) == 0x7F for c in value):
        return "/"
    return value


class Limiter:
    """Counts failed logins per client inside a sliding window."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.failures: dict[str, list[float]] = {}

    def blocked_for(self, key: str) -> int:
        """Seconds until the client may try again, or 0."""
        now = time.time()
        with self.lock:
            recent = [t for t in self.failures.get(key, []) if now - t < WINDOW_SECONDS]
            if recent:
                self.failures[key] = recent
            else:
                self.failures.pop(key, None)
            if len(recent) < MAX_FAILURES:
                return 0
            return max(1, int(WINDOW_SECONDS - (now - recent[0])))

    def record(self, key: str) -> None:
        now = time.time()
        with self.lock:
            if len(self.failures) > 5000:
                self.failures = {k: v for k, v in self.failures.items() if now - v[-1] < WINDOW_SECONDS}
            self.failures.setdefault(key, []).append(now)


class Packed:
    """Gzipped copies of text files, rebuilt when the file changes."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.cache: dict[str, tuple[tuple[float, int], bytes]] = {}

    def get(self, path: str, stamp: tuple[float, int]) -> bytes:
        with self.lock:
            hit = self.cache.get(path)
            if hit and hit[0] == stamp:
                return hit[1]
        with open(path, "rb") as handle:
            packed = gzip.compress(handle.read(), 9, mtime=0)
        with self.lock:
            if len(self.cache) > 200:
                self.cache.clear()
            self.cache[path] = (stamp, packed)
        return packed


class App:
    def __init__(self, root: str, salt: bytes, pw_hash: bytes, secret: bytes) -> None:
        self.root = root
        self.salt = salt
        self.pw_hash = pw_hash
        self.secret = secret
        self.limiter = Limiter()
        self.packed = Packed()
        self.hash_lock = threading.Lock()

    def password_ok(self, candidate: str) -> bool:
        if not candidate or len(candidate) > 200:
            return False
        with self.hash_lock:
            digest = hash_password(candidate, self.salt)
        return hmac.compare_digest(digest, self.pw_hash)

    def sign(self, expires: int) -> str:
        # The password hash is part of the message, so a new password ends old sessions.
        message = f"{expires}|{self.pw_hash.hex()}".encode()
        return hmac.new(self.secret, message, hashlib.sha256).hexdigest()

    def new_token(self) -> str:
        expires = int(time.time()) + SESSION_SECONDS
        return f"{expires}.{self.sign(expires)}"

    def token_ok(self, token: str) -> bool:
        expires_text, _, signature = token.partition(".")
        if not expires_text.isascii() or not expires_text.isdigit() or len(expires_text) > 12:
            return False
        expires = int(expires_text)
        if expires < time.time():
            return False
        return hmac.compare_digest(signature.encode("utf-8"), self.sign(expires).encode())

    def resolve(self, url_path: str) -> str | None:
        """The file a URL path names inside the current release, or None."""
        root = os.path.realpath(self.root)
        parts = [p for p in unquote(url_path).split("/") if p]
        if any(p.startswith(".") or "\x00" in p or "\\" in p for p in parts):
            return None
        candidate = os.path.realpath(os.path.join(root, *parts))
        if candidate != root and not candidate.startswith(root + os.sep):
            return None
        if os.path.isdir(candidate):
            candidate = os.path.join(candidate, "index.html")
        return candidate if os.path.isfile(candidate) else None


class Handler(BaseHTTPRequestHandler):
    server_version = "riftward-preview"
    sys_version = ""
    timeout = 30
    protocol_version = "HTTP/1.1"

    @property
    def app(self) -> App:
        return self.server.app  # type: ignore[attr-defined]

    def client_key(self) -> str:
        return (self.headers.get("CF-Connecting-IP") or self.client_address[0]).strip()[:64]

    def log_message(self, format: str, *args) -> None:
        client = self.client_key() if getattr(self, "headers", None) else self.client_address[0]
        sys.stdout.write(f"{client} {format % args}\n")
        sys.stdout.flush()

    def cookie(self, name: str) -> str:
        for part in (self.headers.get("Cookie") or "").split(";"):
            key, _, value = part.strip().partition("=")
            if key == name:
                return value
        return ""

    def respond(self, status: int, body: bytes, content_type: str, headers: dict[str, str]) -> None:
        self.send_response(status)
        merged = {**COMMON_HEADERS, **headers}
        for key, value in merged.items():
            self.send_header(key, value)
        if status != HTTPStatus.NOT_MODIFIED:
            if content_type:
                self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD" and body and status != HTTPStatus.NOT_MODIFIED:
            self.wfile.write(body)

    def text(self, status: int, message: str, headers: dict[str, str] | None = None) -> None:
        self.respond(status, (message + "\n").encode("utf-8"), "text/plain; charset=utf-8", {"Cache-Control": "no-store", **(headers or {})})

    def login_page(self, status: int, message: str = "", headers: dict[str, str] | None = None) -> None:
        nonce = secrets.token_urlsafe(16)
        note = f'<p class="error" role="alert">{message}</p>\n' if message else ""
        body = LOGIN_HTML.format(nonce=nonce, message=note).encode("utf-8")
        csp = (
            f"default-src 'none'; style-src 'nonce-{nonce}'; script-src 'nonce-{nonce}'; "
            "form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
        )
        self.respond(status, body, "text/html; charset=utf-8", {"Cache-Control": "no-store", "Content-Security-Policy": csp, **(headers or {})})

    def send_file(self, path: str, url_path: str) -> None:
        stat = os.stat(path)
        stamp = (stat.st_mtime, stat.st_size)
        ext = os.path.splitext(path)[1].lower()
        content_type = TYPES.get(ext, "application/octet-stream")
        etag = f'"{stat.st_size:x}-{int(stat.st_mtime * 1000):x}"'
        immutable = url_path.startswith("/assets/")
        headers = {
            "Cache-Control": "private, max-age=31536000, immutable" if immutable else "private, no-cache",
            "ETag": etag,
        }
        compress = ext in COMPRESSIBLE and stat.st_size <= GZIP_MAX_BYTES
        if compress:
            headers["Vary"] = "Accept-Encoding"
        seen = [tag.strip().removeprefix("W/") for tag in (self.headers.get("If-None-Match") or "").split(",")]
        if etag in seen:
            self.respond(HTTPStatus.NOT_MODIFIED, b"", "", headers)
            return
        if compress and "gzip" in (self.headers.get("Accept-Encoding") or "").lower():
            headers["Content-Encoding"] = "gzip"
            self.respond(HTTPStatus.OK, self.app.packed.get(path, stamp), content_type, headers)
            return
        self.send_response(HTTPStatus.OK)
        for key, value in {**COMMON_HEADERS, **headers}.items():
            self.send_header(key, value)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(stat.st_size))
        self.end_headers()
        if self.command != "HEAD":
            with open(path, "rb") as handle:
                shutil.copyfileobj(handle, self.wfile, 256 * 1024)

    def sent_to_https(self) -> bool:
        """Redirects a visitor who reached the proxy over plain HTTP. True if handled.

        The session cookie is Secure, so a login over HTTP could never stick.
        Cloudflare reports the visitor's scheme in X-Forwarded-Proto and CF-Visitor.
        """
        forwarded = (self.headers.get("X-Forwarded-Proto") or "").split(",")[0].strip().lower()
        visitor = (self.headers.get("CF-Visitor") or "").replace(" ", "").lower()
        if forwarded != "http" and '"scheme":"http"' not in visitor:
            return False
        self.close_connection = True
        host = (self.headers.get("Host") or "").strip().lower()
        if not HOST_NAME.match(host):
            self.text(HTTPStatus.BAD_REQUEST, "Bad request.")
            return True
        if self.command == "POST" or not self.path.startswith("/"):
            status, target = HTTPStatus.SEE_OTHER, "/"
        else:
            status, target = HTTPStatus.MOVED_PERMANENTLY, self.path
        self.respond(status, b"", "text/plain; charset=utf-8", {"Location": f"https://{host}{target}"})
        return True

    def route(self) -> None:
        if self.sent_to_https():
            return
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path == "/robots.txt":
            self.text(HTTPStatus.OK, "User-agent: *\nDisallow: /")
            return
        if path == "/healthz":
            self.text(HTTPStatus.OK, "ok")
            return
        if path == "/login":
            self.respond(HTTPStatus.SEE_OTHER, b"", "text/plain; charset=utf-8", {"Location": "/", "Cache-Control": "no-store"})
            return
        if not self.app.token_ok(self.cookie(COOKIE)):
            self.login_page(HTTPStatus.OK if path == "/" else HTTPStatus.UNAUTHORIZED)
            return
        file = self.app.resolve(path)
        if file is None:
            self.text(HTTPStatus.NOT_FOUND, "Not found.")
            return
        self.send_file(file, path)

    def do_GET(self) -> None:
        self.route()

    def do_HEAD(self) -> None:
        self.route()

    def do_POST(self) -> None:
        if self.sent_to_https():
            return
        if self.path.split("?", 1)[0] != "/login":
            self.text(HTTPStatus.NOT_FOUND, "Not found.")
            return
        try:
            length = int(self.headers.get("Content-Length") or "")
        except ValueError:
            self.text(HTTPStatus.LENGTH_REQUIRED, "Length required.")
            return
        if length < 0 or length > MAX_BODY:
            self.text(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "Request too large.")
            return
        try:
            fields = parse_qs(self.rfile.read(length).decode("utf-8", "replace"), keep_blank_values=True, max_num_fields=5)
        except ValueError:
            self.text(HTTPStatus.BAD_REQUEST, "Bad request.")
            return

        key = self.client_key()
        wait = self.app.limiter.blocked_for(key)
        if wait:
            minutes = max(1, round(wait / 60))
            self.login_page(HTTPStatus.TOO_MANY_REQUESTS, f"Too many tries. Wait {minutes} min and try again.", {"Retry-After": str(wait)})
            return
        if self.app.password_ok(fields.get("password", [""])[0]):
            cookie = f"{COOKIE}={self.app.new_token()}; Path=/; Max-Age={SESSION_SECONDS}; HttpOnly; Secure; SameSite=Lax"
            target = safe_next(fields.get("next", ["/"])[0])
            self.respond(HTTPStatus.SEE_OTHER, b"", "text/plain; charset=utf-8", {"Location": target, "Set-Cookie": cookie, "Cache-Control": "no-store"})
            return
        self.app.limiter.record(key)
        self.login_page(HTTPStatus.UNAUTHORIZED, "Wrong password. Try again.")


def make_server(app: App, port: int) -> ThreadingHTTPServer:
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = True
    server.app = app  # type: ignore[attr-defined]
    return server


def main() -> None:
    if sys.argv[1:] == ["--hash"]:
        password = sys.stdin.readline().rstrip("\r\n")
        if not password:
            sys.exit("no password on stdin")
        salt = secrets.token_bytes(16)
        print(f"PREVIEW_PW_SALT={salt.hex()}")
        print(f"PREVIEW_PW_HASH={hash_password(password, salt).hex()}")
        print(f"PREVIEW_SECRET={secrets.token_hex(32)}")
        return

    app = App(
        os.environ["PREVIEW_ROOT"],
        bytes.fromhex(os.environ["PREVIEW_PW_SALT"]),
        bytes.fromhex(os.environ["PREVIEW_PW_HASH"]),
        bytes.fromhex(os.environ["PREVIEW_SECRET"]),
    )
    port = int(os.environ.get("PREVIEW_PORT", "8241"))
    server = make_server(app, port)
    print(f"listening on 127.0.0.1:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
