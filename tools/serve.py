#!/usr/bin/env python3
"""serve.py — a static server for playing locally.

It tells the browser never to cache, so an edited module is always the one that
runs. (Python's plain http.server lets the browser keep old copies of files
that have not changed for a while, which breaks the game after an edit.)

    python3 tools/serve.py [port]        # default 8173
"""
import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8173
    handler = functools.partial(Handler, directory=ROOT)
    print(f"Argent Frame X at http://localhost:{port}")
    # The page asks for all its models at once. The usual queue of five waiting
    # connections is too short for that, and the ones turned away fail to load.
    http.server.ThreadingHTTPServer.request_queue_size = 128
    http.server.ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
