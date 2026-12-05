"""Local entry point for the packaged Atlanticador."""
from pathlib import Path
import os
import json
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser


def open_when_ready(process, url):
    for _ in range(120):
        if process.poll() is not None: return
        try:
            with urllib.request.urlopen(url+'api/distribution/info',timeout=1) as response:
                if response.status==200 and json.load(response).get('distribution') is True:
                    webbrowser.open(url);return
        except OSError: pass
        time.sleep(.25)


def main():
    if sys.version_info<(3,11):
        print('Use Python 3.11 ou mais recente para iniciar o Atlanticador.');return 1
    root=Path(__file__).resolve().parent
    os.chdir(root)
    print('Atlanticador: mantenha esta janela aberta durante o uso. Ctrl+C encerra o servidor.')
    process=subprocess.Popen([sys.executable,'-X','utf8','serve.py','--distribution'],cwd=root)
    threading.Thread(target=open_when_ready,args=(process,'http://127.0.0.1:8787/'),daemon=True).start()
    try:return process.wait()
    except KeyboardInterrupt:
        try:process.wait(timeout=10)
        except subprocess.TimeoutExpired:process.terminate();process.wait()
        return 0


if __name__=='__main__':raise SystemExit(main())
