"""Serve the local workshop with correct ES-module MIME types on Windows."""
from pathlib import Path
import argparse,functools,http.server,mimetypes
ROOT=Path(__file__).resolve().parents[2]
def main():
 p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8000);a=p.parse_args()
 mimetypes.add_type('text/javascript','.mjs')
 handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT))
 with http.server.ThreadingHTTPServer(('127.0.0.1',a.port),handler) as server:
  print(f'Workshop: http://127.0.0.1:{server.server_port}/previews/sound-workshop/',flush=True)
  try:server.serve_forever()
  except KeyboardInterrupt:pass
if __name__=='__main__':main()
