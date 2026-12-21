#!/usr/bin/env python3
"""
CETI: PowerLab — local launcher.

Serves the game on localhost and opens it in your default browser.
Everything runs locally in one self-contained HTML file:

  * the homelab power simulation (solar, UPS bank, Toronto winter)
  * Mya, the custodian — she guards her power reserve, runs contracts,
    plans your skill queue, and narrates the campaign as a visual novel
  * the EVE-style skill queue (trains while the tab is closed)
  * the frontier 8B pipeline — 12 stages, 33-day minimum, 6 endings
  * the PlantLab sound engine (analog synth + EMU8000 sample synthesis)
  * the regula_core identity + signed ledger (ceti-node compatible)

No network use at all. No account, no cloud, no telemetry.

Usage:
    python3 run_local.py              # serve on http://127.0.0.1:8766
    python3 run_local.py --port 9000
    python3 run_local.py --no-browser

Requires Python 3.8+ (standard library only).
"""

import argparse
import functools
import http.server
import os
import socketserver
import sys
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".html": "text/html",
        ".json": "application/json",
        ".webp": "image/webp",
    }

    def log_message(self, fmt, *args):
        pass


def main():
    ap = argparse.ArgumentParser(description="CETI: PowerLab local launcher")
    ap.add_argument("--port", type=int, default=8766)
    ap.add_argument("--no-browser", action="store_true")
    args = ap.parse_args()
    handler = functools.partial(Handler, directory=ROOT)
    with socketserver.TCPServer(("127.0.0.1", args.port), handler) as httpd:
        url = f"http://127.0.0.1:{args.port}/index.html"
        print(f"CETI: PowerLab serving at {url}  (Ctrl-C to stop)")
        if not args.no_browser:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nLab powered down. Mya kept the ledger.")


if __name__ == "__main__":
    main()
