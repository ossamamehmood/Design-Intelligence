"""DESIGN INTELLIGENCE (DI) — dependency-free Python client for the DI REST API.

Start DI with `npm run serve` (or point at your tunnel), then:

    from di_client import DIClient
    di = DIClient("http://127.0.0.1:4173", token=None)
    result = di.call("di_design_project", brief="Pulse — AI bookkeeping for freelancers. Landing page.")
    print(result["summary"])
    di.download(result["files"][0], "index.html")

Works in any Python agent framework: expose `di.tools()` as function schemas (OpenAI format via
`di.openai_tools()`) and route the model's tool calls to `di.call(name, **arguments)`.
"""
from __future__ import annotations

import json
import urllib.request
from typing import Any


class DIError(RuntimeError):
    pass


class DIClient:
    def __init__(self, base_url: str = "http://127.0.0.1:4173", token: str | None = None, timeout: float = 600.0):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.timeout = timeout

    def _request(self, method: str, path: str, body: Any = None) -> Any:
        data = None if body is None else json.dumps(body).encode("utf-8")
        req = urllib.request.Request(self.base_url + path, data=data, method=method)
        req.add_header("Content-Type", "application/json")
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:  # type: ignore[attr-defined]
            payload = err.read().decode("utf-8", "replace")
            try:
                return json.loads(payload)
            except ValueError:
                raise DIError(f"HTTP {err.code}: {payload[:300]}") from err

    def tools(self) -> list[dict[str, Any]]:
        """Tool catalogue: name, title, description, inputSchema, annotations."""
        return self._request("GET", "/api/tools")

    def openai_tools(self) -> list[dict[str, Any]]:
        """Tool schemas in OpenAI function-calling format (works for most providers)."""
        return [{"type": "function", "function": {"name": t["name"], "description": t["description"], "parameters": t["inputSchema"]}} for t in self.tools()]

    def call(self, tool: str, **arguments: Any) -> dict[str, Any]:
        """Invoke a DI tool. Returns {ok, summary, data, files[], images[]}."""
        result = self._request("POST", f"/api/tools/{tool}", arguments)
        if not result.get("ok", False):
            raise DIError(result.get("summary", "DI tool call failed"))
        return result

    def download(self, url: str, dest: str) -> str:
        req = urllib.request.Request(url)
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        with urllib.request.urlopen(req, timeout=self.timeout) as resp, open(dest, "wb") as fh:
            fh.write(resp.read())
        return dest


if __name__ == "__main__":
    import sys

    client = DIClient()
    brief = " ".join(sys.argv[1:]) or "Kite — a kite-surf school in Tarifa. Bold and energetic. Landing page."
    out = client.call("di_design_project", brief=brief, use_llm=False)
    print(out["summary"])
    for url in out["files"][:10]:
        print(" ", url)
