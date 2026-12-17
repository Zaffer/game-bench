"""Start an isolated static deployment with the test's own lifetime."""
import os,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler

class Static(SimpleHTTPRequestHandler):
 # A navigation or closing page cancels downloads midstream.
 def copyfile(self,*args):
  try:super().copyfile(*args)
  except (ConnectionResetError,BrokenPipeError):pass
 def log_message(self,*args):pass

def serve(directory):
 server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(directory)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return f'http://127.0.0.1:{server.server_port}/'

BASE=os.getenv('BRINE_URL') or serve(Path(__file__).resolve().parents[1]/'dist')
