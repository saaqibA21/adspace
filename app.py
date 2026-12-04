"""AddSpace - see an advertisement on a 3D street before it goes up.

Run:  python app.py   ->  http://127.0.0.1:5058

The server only hands out the page. Posters are read and kept in the visitor's own browser,
so no advertisement artwork is ever uploaded anywhere.
"""
import os
from pathlib import Path

from flask import Flask, send_from_directory

ROOT = Path(__file__).parent
app = Flask(__name__, static_folder=str(ROOT / "static"), static_url_path="/static")


@app.get("/")
def index():
    return send_from_directory(ROOT / "static", "index.html")


if __name__ == "__main__":
    app.run(host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 5058)), debug=False)
