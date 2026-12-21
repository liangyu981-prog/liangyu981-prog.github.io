from errno import EADDRINUSE
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
import webbrowser


ROOT = Path(__file__).resolve().parent


class OfflineRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)


def create_server():
    for port in range(8000, 8020):
        try:
            return ThreadingHTTPServer(("127.0.0.1", port), OfflineRequestHandler)
        except OSError as error:
            if error.errno != EADDRINUSE:
                raise
    raise RuntimeError("No available local port in the range 8000-8019.")


def main():
    server = create_server()
    url = f"http://127.0.0.1:{server.server_port}/index.html"
    print(f"Offline game running at {url}")
    print("Keep this window open; press Ctrl+C to stop the server.")
    browser_timer = threading.Timer(1, webbrowser.open, args=(url,))
    browser_timer.start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping the offline game server.")
    finally:
        browser_timer.cancel()
        server.server_close()


if __name__ == "__main__":
    main()
