#!/usr/bin/env python3
"""Send a Python file to the open Blender through its official MCP add-on.

Usage: python3 tools/blender_run.py script.py [timeout-seconds]
Blender must be open with the add-on running on localhost:9876.
The script may set `result = {...}`; that and anything printed is shown here.
"""
import json
import socket
import sys


def run(code: str, timeout: float = 600) -> dict:
    with socket.create_connection(("localhost", 9876), timeout=timeout) as s:
        s.sendall(json.dumps({"type": "execute", "strict_json": False, "code": code}).encode() + b"\0")
        buf = bytearray()
        while b"\0" not in buf:
            chunk = s.recv(65536)
            if not chunk:
                break
            buf.extend(chunk)
    return json.loads(bytes(buf).split(b"\0")[0])


if __name__ == "__main__":
    src = sys.stdin.read() if sys.argv[1] == "-" else open(sys.argv[1], encoding="utf-8").read()
    r = run(src, float(sys.argv[2]) if len(sys.argv) > 2 else 600)
    for k in ("stdout", "stderr", "message"):
        if r.get(k):
            print(r[k])
    print(r.get("status"), json.dumps(r.get("result", {}), indent=1))
    sys.exit(0 if r.get("status") == "ok" else 1)
