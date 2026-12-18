"""Private local review. Serve only public routes and simulate form acknowledgement."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import io
import os
import sys
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
FILES={urlsplit(e.text).path for e in ET.parse(ROOT/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}
FILES.update('/'+item for item in ('404.html','favicon.ico','favicon.png','robots.txt','llms.txt','llms-full.txt','style.css','style-v2.css','sitemap.xml','scripts/site-ui.js','scripts/analytics.js'))
FILES.update('/'+str(p.relative_to(ROOT)) for p in (ROOT/'assets').rglob('*') if p.is_file() and
            (p.suffix.lower() in {'.svg','.png','.webp','.jpg','.jpeg','.woff','.woff2','.avif','.gif','.ico'} or p.name=='checklist-convencao-corporativa-union-mind.pdf'))
LOCAL = rb"""<script>
window.fetch = async () => new Response(null, {status: 200});
document.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('form').forEach(form=>{
   const label = document.createElement('small');
   label.style.cssText="color:#172f56;background:#e5eeff;padding:.75rem;display:block;margin:.5rem 0";
   label.textContent=document.documentElement.lang==='en'?'Local preview. Submissions are simulated.':'Pr\u00e9via local. Envio simulado, sem transmitir seus dados.';
   form.prepend(label);
 });
});
</script>"""
class Preview(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Robots-Tag','noindex, nofollow')
        self.send_header('Content-Security-Policy',"connect-src 'none'; form-action 'none'; script-src 'self' 'unsafe-inline'; base-uri 'none'")
        super().end_headers()
    def send_head(self):
        key=urlsplit(self.path).path
        if key.endswith('/index.html'):key=key[:-10]
        if key not in FILES:
            self.send_error(404)
            return
        path=(ROOT/(key[1:]+('index.html' if key.endswith('/') else ''))).resolve()
        if ROOT not in path.parents:
            self.send_error(404)
            return
        if path.suffix!='.html': return super().send_head()
        data=path.read_bytes().replace(b'</head>',LOCAL+b'</head>',1)
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        return io.BytesIO(data)
if __name__=='__main__':
    os.chdir(ROOT)
    port=int(sys.argv[1]) if len(sys.argv)>1 else 8787
    print('Local preview http://127.0.0.1:%d/'%port,flush=True)
    ThreadingHTTPServer(('127.0.0.1',port), Preview).serve_forever()
