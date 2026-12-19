@echo off
REM Deepmarg - local test server (needs Python 3). Opens http://127.0.0.1:5500
cd /d "%~dp0"
start "" http://127.0.0.1:5500/index.html
python -m http.server 5500 --bind 127.0.0.1
