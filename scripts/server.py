#!/usr/bin/env python3
"""Zero-dependency Python fallback static server for QuC."""
import argparse
import http.server
import os
import socketserver
import webbrowser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, format, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description="QuC local static server")
    parser.add_argument("--port", type=int, default=8899)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--open", dest="open_page", default="", help="Optional path to open in browser")
    args = parser.parse_args()

    socketserver.TCPServer.allow_reuse_address = True
    url = f"http://{args.host}:{args.port}/{args.open_page.lstrip('/')}"
    try:
        with socketserver.TCPServer((args.host, args.port), QuietHandler) as httpd:
            print(f"QuC local server running at http://{args.host}:{args.port}")
            if args.open_page:
                webbrowser.open(url)
            httpd.serve_forever()
    except OSError as exc:
        if "address already in use" in str(exc).lower() or getattr(exc, "errno", None) == 10048:
            if args.open_page:
                webbrowser.open(url)
        else:
            raise


if __name__ == "__main__":
    main()
