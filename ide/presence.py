"""Identify desktop guests by visible top-level windows, including minimized ones."""
import ctypes as ct
from ctypes import wintypes as w
import os
from pathlib import Path

NAMES = {"gambiarrainfinite.exe": "GambiarraInfinite", "antigravity.exe": "Antigravity App",
         "codex.exe": "Codex App"}

def open_apps():
    apps = set()
    if os.name != "nt":
        return apps
    user, kernel = ct.windll.user32, ct.windll.kernel32
    callback = ct.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
    kernel.OpenProcess.restype = w.HANDLE
    seen = set()

    @callback
    def visit(hwnd, _):
        handle = w.HWND(hwnd)
        if not user.IsWindowVisible(handle) or user.GetWindow(handle, 4):
            return True
        pid = w.DWORD()
        user.GetWindowThreadProcessId(handle, ct.byref(pid))
        if pid.value in seen:
            return True
        seen.add(pid.value)
        proc = kernel.OpenProcess(0x1000, False, pid)
        if proc:
            try:
                size = w.DWORD(32768)
                buf = ct.create_unicode_buffer(size.value)
                if kernel.QueryFullProcessImageNameW(w.HANDLE(proc), 0, buf, ct.byref(size)):
                    path = Path(buf.value)
                    app = NAMES.get(path.name.lower())
                    if app and "antigravity ide" not in str(path).lower():
                        apps.add(app)
            finally:
                kernel.CloseHandle(w.HANDLE(proc))
        return True

    user.EnumWindows(visit, 0)
    return apps

def guests(apps, events, now):
    rows = []
    for app in sorted(apps):
        sid = "desktop:" + app
        active = [e for e in events if app == "GambiarraInfinite"
                  and e["activity"] == "inicio" and now-e["at"] < 12000]
        event = max(active, key=lambda e:e["at"]) if active else {}
        rows.append(dict(session=sid, source=app, id=event.get("id", sid+":open"),
                         activity=event.get("activity","repouso"), tool=event.get("tool"), at=event.get("at",now)))
    return rows
