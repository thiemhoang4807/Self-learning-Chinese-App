"""Stateless Mandarin speech for the browser edition."""
import asyncio
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

import edge_tts


async def speak(text: str, rate: float) -> bytes:
    voice = edge_tts.Communicate(text, "zh-CN-XiaoxiaoNeural", rate=f"{round(100*(rate-1)):+d}%")
    return b"".join([chunk["data"] async for chunk in voice.stream() if chunk["type"] == "audio"])


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        query = parse_qs(urlparse(self.path).query)
        text = " ".join(query.get("text", [""])[0].split())
        rate = query.get("rate", ["1"])[0]
        if not 0 < len(text) <= 600 or rate not in ("0.85", "1", "1.2"):
            self.send_error(422)
            return
        try:
            async def generate():
                return await asyncio.wait_for(speak(text, float(rate)), timeout=9)
            audio = asyncio.run(generate())
            if not audio:
                raise ValueError("No audio")
        except Exception:
            self.send_error(503)
            return
        self.send_response(200)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Cache-Control", "private, max-age=604800")
        self.send_header("Content-Length", str(len(audio)))
        self.end_headers()
        self.wfile.write(audio)
