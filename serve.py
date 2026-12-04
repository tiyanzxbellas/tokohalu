import http.server, socketserver, os, posixpath, mimetypes, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "site")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("application/json", ".json")

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_GET(self):
        path = self.path.split("?")[0].split("#")[0]
        if path == "/":
            path = "/index.html"
        # map known routes to .html files
        if path.startswith("/p/"):
            cand = os.path.join(ROOT, path.lstrip("/") + ".html")
            if os.path.isfile(cand):
                self.path = path + ".html"
                super().do_GET()
                return
        elif path in ("/tentang","/syarat","/privasi","/cari","/keranjang","/notifikasi","/kredit-foto"):
            self.path = path + ".html"
            super().do_GET()
            return
        # fallback to file, then index.html for SPA
        if not os.path.isfile(os.path.join(ROOT, path.lstrip("/"))):
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *a):
        pass

with socketserver.ThreadingTCPServer(("0.0.0.0", PORT), Handler) as httpd:
    print(f"Serving {ROOT} on http://0.0.0.0:{PORT}")
    httpd.serve_forever()
