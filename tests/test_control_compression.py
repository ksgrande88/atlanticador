import gzip
import json
import threading
import unittest
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from serve import Handler


class CompressionTests(unittest.TestCase):
    def test_control_payload_gzip_and_identity_roundtrip(self):
        payload={'elements':[{'name':'Tropa fictícia','description':'x'*200} for _ in range(200)]}
        class Endpoint(BaseHTTPRequestHandler):
            reply=Handler.reply
            def do_GET(self): self.reply(200,payload)
            def log_message(self,*args): pass
        server=ThreadingHTTPServer(('127.0.0.1',0),Endpoint)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            for path in ('effects','elements'):
                for encoding in ('gzip','identity'):
                    req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}/api/control/{path}',headers={'Accept-Encoding':encoding})
                    with urllib.request.urlopen(req) as response:
                        data=response.read()
                        if encoding=='gzip':
                            self.assertEqual(response.headers['Content-Encoding'],'gzip')
                            self.assertLess(len(data),2000);data=gzip.decompress(data)
                        else:self.assertIsNone(response.headers['Content-Encoding'])
                        self.assertEqual(json.loads(data),payload)
                        self.assertEqual(response.headers['Vary'],'Accept-Encoding')
        finally:
            server.shutdown();server.server_close()
