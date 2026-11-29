import base64
import hashlib
import json
import threading
import unittest
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

from siwna import SiwnaError, discover, get_token_info, verify_revocation, login_with_loopback


class TestSiwnaPythonClient(unittest.TestCase):
    def test_discover_pkce_loopback_and_token_info(self) -> None:
        issued = {}
        mock_key = "sk-" + "py_siwna_test_key_123456"

        class Provider(BaseHTTPRequestHandler):
            def log_message(self, fmt, *args):
                return

            def do_GET(self):
                origin = f"http://127.0.0.1:{self.server.server_port}"
                if self.path == "/.well-known/newapi-auth.json":
                    body = {
                        "spec_version": "0.1",
                        "provider_name": "MockPy",
                        "issuer": origin,
                        "api_base": origin + "/v1",
                        "authorization_endpoint": origin + "/authorize",
                        "token_endpoint": origin + "/siwna/token",
                        "token_info_endpoint": origin + "/siwna/token-info",
                        "profiles_supported": ["lite", "pkce"],
                        "currency": "CNY",
                    }
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(json.dumps(body).encode())
                    return
                if self.path == "/siwna/token-info":
                    if self.headers.get("Authorization") != f"Bearer {mock_key}":
                        self.send_response(401)
                        self.end_headers()
                        self.wfile.write(b'{"code":"token_invalid"}')
                        return
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(json.dumps({"status": "active", "remaining_quota": 18.8, "used_quota": 1.2}).encode())
                    return
                self.send_response(404)
                self.end_headers()

            def do_POST(self):
                origin = f"http://127.0.0.1:{self.server.server_port}"
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length).decode())
                rec = issued.pop(payload["code"], None)
                expected = base64.urlsafe_b64encode(hashlib.sha256(payload["code_verifier"].encode()).digest()).rstrip(b"=").decode()
                if not rec or rec["challenge"] != expected or rec["redirect_uri"] != payload["redirect_uri"]:
                    self.send_response(400)
                    self.end_headers()
                    return
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"api_key": mock_key, "api_base": origin + "/v1"}).encode())

        srv = HTTPServer(("127.0.0.1", 0), Provider)
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()
        try:
            doc = discover(f"http://127.0.0.1:{srv.server_port}")
            self.assertEqual(doc["spec_version"], "0.1")

            def simulate_browser(auth_url: str, redirect_uri: str) -> None:
                qs = urllib.parse.parse_qs(urllib.parse.urlparse(auth_url).query)
                code = "py_once_code"
                issued[code] = {"challenge": qs["code_challenge"][0], "redirect_uri": redirect_uri}
                cb = f"{redirect_uri}?code={code}&state={qs['state'][0]}"
                threading.Thread(target=lambda: urllib.request.urlopen(cb).read(), daemon=True).start()

            res = login_with_loopback(doc, app_name="PyAgent", default_quota=20, on_authorize_url=simulate_browser, timeout=10)
            self.assertEqual(res["api_key"], mock_key)

            info = get_token_info(doc, mock_key)
            self.assertEqual(info["remaining_quota"], 18.8)

            with self.assertRaises(SiwnaError) as ctx:
                get_token_info(doc, "sk-revoked-000000000")
            self.assertEqual(ctx.exception.status, 401)

            # SPEC §7.2 撤销实弹校验：撤销后探测必须当场 401
            revoked = verify_revocation(doc, "sk-revoked-000000000")
            self.assertTrue(revoked["revoked"])
            self.assertEqual(revoked["status"], 401)
            alive = verify_revocation(doc, mock_key)
            self.assertFalse(alive["revoked"])
            self.assertEqual(alive["status"], 200)
        finally:
            srv.shutdown()
            srv.server_close()


if __name__ == "__main__":
    unittest.main()
