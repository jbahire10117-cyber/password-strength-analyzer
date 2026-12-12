"""Launch JPass Studio: local web server + browser window."""

import threading
import webbrowser

from server import HOST, PORT, main


def open_browser() -> None:
    webbrowser.open(f"http://127.0.0.1:8080")


if __name__ == "__main__":
    threading.Timer(0.8, open_browser).start()
    main()
