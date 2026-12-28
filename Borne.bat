@echo off
rem Profil separe : la webcam n est a autoriser qu une fois.
start "" msedge --app=http://localhost:8080/borne --start-fullscreen --no-first-run --user-data-dir="%LOCALAPPDATA%\PhotoboothBorne"
