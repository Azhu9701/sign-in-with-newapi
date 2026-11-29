"""Zero-dependency Sign in with New API (SIWNA) client."""

from __future__ import annotations

import base64
import hashlib
import json
import secrets
import threading
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any, Callable, Dict, List, Optional, Tuple


class SiwnaError(Exception):
    def __init__(self, message: str, status: Optional[int] = None, code: Optional[str] = None) -> None:
        super().__init__(message)
        self.status = status
        self.code = code


def normalize_site_url(site: str) -> str:
    raw = (site or "").strip()
    if not raw:
        raise SiwnaError("站点地址不能为空", code="invalid_site")
    if not raw.startswith(("http://", "https://")):
        raw = "https://" + raw
    parsed = urllib.parse.urlparse(raw)
    return f"{parsed.scheme}://{parsed.netloc}"


def _http_json(url: str, *, method: str = "GET", headers: Optional[Dict[str, str]] = None, body: Optional[Dict[str, Any]] = None, timeout: float = 15.0) -> Dict[str, Any]:
    req_headers = {"Accept": "application/json", **(headers or {})}
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        req_headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        payload = {}
        try:
            payload = json.loads(exc.read().decode("utf-8"))
        except Exception:
            pass
        raise SiwnaError(payload.get("message") or f"HTTP {exc.code}", status=exc.code, code=payload.get("code")) from exc


def discover(site: str, timeout: float = 15.0) -> Dict[str, Any]:
    origin = normalize_site_url(site)
    doc = _http_json(f"{origin}/.well-known/newapi-auth.json", timeout=timeout)
    if not isinstance(doc, dict) or "authorization_endpoint" not in doc or "api_base" not in doc:
        raise SiwnaError("站点 SIWNA 发现文档格式无效", code="invalid_discovery")
    return doc


def create_pkce() -> Tuple[str, str]:
    verifier = base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode("ascii")
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode("ascii")
    return verifier, challenge


def build_authorize_url(
    discovery: Dict[str, Any],
    *,
    app: Optional[str] = None,
    app_name: Optional[str] = None,
    redirect_uri: Optional[str] = None,
    state: Optional[str] = None,
    profile: Optional[str] = None,
    code_challenge: Optional[str] = None,
    default_quota: Optional[float] = None,
    expires_in_days: Optional[int] = None,
    models: Optional[List[str]] = None,
    group: Optional[str] = None,
) -> str:
    params: Dict[str, str] = {}
    for k, v in (
        ("app", app),
        ("app_name", app_name),
        ("redirect_uri", redirect_uri),
        ("state", state),
        ("profile", profile),
        ("code_challenge", code_challenge),
        ("code_challenge_method", "S256" if code_challenge else None),
        ("default_quota", default_quota),
        ("expires_in_days", expires_in_days),
        ("models", ",".join(models) if models else None),
        ("group", group),
    ):
        if v is not None and v != "":
            params[k] = str(v)
    base = discovery["authorization_endpoint"]
    sep = "&" if "?" in base else "?"
    return f"{base}{sep}{urllib.parse.urlencode(params)}" if params else base


def exchange_code(discovery: Dict[str, Any], *, code: str, code_verifier: str, redirect_uri: str, timeout: float = 15.0) -> Dict[str, Any]:
    endpoint = discovery.get("token_endpoint")
    if not endpoint:
        raise SiwnaError("站点未启用 PKCE token_endpoint", code="pkce_unsupported")
    data = _http_json(
        endpoint,
        method="POST",
        body={"grant_type": "authorization_code", "code": code, "code_verifier": code_verifier, "redirect_uri": redirect_uri},
        timeout=timeout,
    )
    if not data.get("api_key"):
        raise SiwnaError("换取令牌响应缺少 api_key", code="exchange_failed")
    return data


def get_token_info(discovery_or_endpoint: Any, api_key: str, timeout: float = 15.0) -> Dict[str, Any]:
    endpoint = discovery_or_endpoint if isinstance(discovery_or_endpoint, str) else discovery_or_endpoint.get("token_info_endpoint")
    if not endpoint:
        raise SiwnaError("站点未提供 token_info_endpoint", code="token_info_unsupported")
    return _http_json(endpoint, headers={"Authorization": f"Bearer {api_key}"}, timeout=timeout)


def verify_revocation(discovery_or_endpoint: Any, api_key: str, timeout: float = 15.0) -> Dict[str, Any]:
    """撤销实弹校验（SPEC §7.2）：发一次真实 token_info 请求，当场确认是否 401。

    返回 {"revoked": bool, "status": int}。UI 只有在 revoked 为 True 时才允许显示「已撤销」。
    """
    endpoint = discovery_or_endpoint if isinstance(discovery_or_endpoint, str) else discovery_or_endpoint.get("token_info_endpoint")
    if not endpoint:
        raise SiwnaError("站点未提供 token_info_endpoint", code="token_info_unsupported")
    try:
        _http_json(endpoint, headers={"Authorization": f"Bearer {api_key}", "Cache-Control": "no-store"}, timeout=timeout)
        return {"revoked": False, "status": 200}
    except SiwnaError as e:
        if getattr(e, "status", None) == 401:
            return {"revoked": True, "status": 401}
        raise


def login_with_loopback(
    discovery: Dict[str, Any],
    *,
    on_authorize_url: Callable[[str, str], None],
    app: Optional[str] = None,
    app_name: Optional[str] = None,
    default_quota: Optional[float] = None,
    expires_in_days: Optional[int] = None,
    models: Optional[List[str]] = None,
    group: Optional[str] = None,
    timeout: float = 180.0,
) -> Dict[str, Any]:
    use_pkce = bool(discovery.get("token_endpoint") and "pkce" in discovery.get("profiles_supported", []))
    verifier, challenge = create_pkce() if use_pkce else (None, None)
    state = secrets.token_hex(16)
    done = threading.Event()
    outcome: Dict[str, Any] = {}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            return

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path != "/callback":
                self.send_response(404)
                self.end_headers()
                return
            qs = urllib.parse.parse_qs(parsed.query)
            if (qs.get("state") or [""])[0] != state:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(b"Invalid state")
                return
            outcome["code"] = (qs.get("code") or [None])[0]
            outcome["sk"] = (qs.get("sk") or [None])[0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write("<!doctype html><meta charset='utf-8'><p>授权完成，请关闭此页面返回应用。</p>".encode("utf-8"))
            done.set()

    server = HTTPServer(("127.0.0.1", 0), Handler)
    redirect_uri = f"http://127.0.0.1:{server.server_port}/callback"
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        auth_url = build_authorize_url(
            discovery,
            app=app,
            app_name=app_name,
            redirect_uri=redirect_uri,
            state=state,
            profile="pkce" if use_pkce else "lite",
            code_challenge=challenge,
            default_quota=default_quota,
            expires_in_days=expires_in_days,
            models=models,
            group=group,
        )
        on_authorize_url(auth_url, redirect_uri)
        if not done.wait(timeout):
            raise SiwnaError("等待浏览器授权超时", code="timeout")
    finally:
        server.shutdown()
        server.server_close()

    if outcome.get("code") and verifier:
        return exchange_code(discovery, code=outcome["code"], code_verifier=verifier, redirect_uri=redirect_uri)
    if outcome.get("sk"):
        return {"api_key": outcome["sk"], "api_base": discovery["api_base"]}
    raise SiwnaError("回调缺少 code 或 sk 参数", code="invalid_callback")
