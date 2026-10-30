"""Four directed checks for negotiated map-state compression."""
import gzip,io,json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from serve import Handler
class CompressionChecks(unittest.TestCase):
    def response(self,encoding,method='GET',path='/api/map-state'):
        handler=object.__new__(Handler);handler.path=path;handler.command=method;handler.headers={'Accept-Encoding':encoding};handler.wfile=io.BytesIO();headers={};handler.send_response=lambda status:None;handler.send_header=lambda key,value:headers.__setitem__(key,value);handler.end_headers=lambda:None
        payload={'sources':[{'name':'Fictitious '*3000}]};handler.reply(200,payload)
        return headers,handler.wfile.getvalue(),payload
    def test_gzip_round_trip_and_length(self):
        h,b,p=self.response('br, gzip');self.assertEqual(h['Content-Encoding'],'gzip');self.assertEqual(len(b),int(h['Content-Length']));self.assertEqual(json.loads(gzip.decompress(b)),p);self.assertEqual(h['Vary'],'Accept-Encoding')
    def test_identity_and_explicit_rejection(self):
        for accept in ('','identity','gzip;q=0, *;q=1','gzip;q=invalid','gzip;q=NaN'):
            h,b,p=self.response(accept);self.assertNotIn('Content-Encoding',h);self.assertEqual(json.loads(b),p)
    def test_head_advertises_same_representation_without_body(self):
        h,b,_=self.response('gzip','HEAD');g,_,_=self.response('gzip');self.assertEqual(h,g);self.assertEqual(b,b'')
    def test_wildcard_and_other_routes(self):
        h,b,p=self.response('*;q=0.5');self.assertEqual(json.loads(gzip.decompress(b)),p)
        h,b,p=self.response('gzip',path='/api/session');self.assertNotIn('Content-Encoding',h);self.assertNotIn('Vary',h);self.assertEqual(json.loads(b),p)
if __name__=='__main__':unittest.main(verbosity=2)
