"""Small optional ctypes bridge to the native Diagnostics C ABI.

The host application must remain fully functional when the native library is
missing, incompatible, or unable to initialize. Only allowlisted numeric
lifecycle events are emitted; no free-form text or business data is accepted.
"""
from __future__ import annotations

import ctypes
import os
import sys
from pathlib import Path
from typing import Optional


DIAG_ABI_VERSION_V1 = 0x00010000
DIAG_OK = 0
DIAG_S_ACCEPTED = 1
DIAG_EVENT_APP_START = 1
DIAG_EVENT_APP_SHUTDOWN = 6
DIAG_SEVERITY_INFO = 1


class _DiagConfig(ctypes.Structure):
    _fields_ = [
        ("struct_size", ctypes.c_uint32),
        ("abi_version", ctypes.c_uint32),
        ("flags", ctypes.c_uint32),
        ("reserved0", ctypes.c_uint32),
        ("application_id", ctypes.c_char_p),
        ("application_id_size", ctypes.c_uint32),
        ("reserved1", ctypes.c_uint32),
        ("storage_directory", ctypes.c_char_p),
        ("storage_directory_size", ctypes.c_uint32),
    ]


class _DiagEvent(ctypes.Structure):
    _fields_ = [
        ("struct_size", ctypes.c_uint32),
        ("event_code", ctypes.c_uint32),
        ("severity", ctypes.c_uint32),
        ("operation_code", ctypes.c_uint32),
        ("result_code", ctypes.c_int32),
        ("flags", ctypes.c_uint32),
        ("duration_ms", ctypes.c_uint64),
        ("correlation_id", ctypes.c_uint8 * 16),
    ]


class DiagnosticsRuntime:
    """Best-effort lifecycle adapter; never owns or controls the CIO process."""

    def __init__(self, storage_directory: Optional[Path] = None) -> None:
        self._library = None
        self._handle = ctypes.c_void_p()
        self._available = False
        self._storage_directory = storage_directory or self._default_storage_directory()

    @staticmethod
    def _default_storage_directory() -> Path:
        if os.name == "nt":
            root = os.environ.get("LOCALAPPDATA")
            base = Path(root) if root else Path.home() / "AppData" / "Local"
            return base / "CIO" / "Diagnostics"
        root = os.environ.get("XDG_STATE_HOME")
        base = Path(root) if root else Path.home() / ".local" / "state"
        return base / "cio" / "diagnostics"

    @staticmethod
    def _candidate_paths() -> list[Path]:
        if os.name == "nt":
            names = ("diagnostics_runtime.dll",)
        elif sys.platform == "darwin":
            names = ("libdiagnostics_runtime.dylib",)
        else:
            names = ("libdiagnostics_runtime.so",)
        roots: list[Path] = []
        bundle_root = getattr(sys, "_MEIPASS", None)
        if bundle_root:
            roots.append(Path(bundle_root) / "diagnostics")
        roots.extend(
            [
                Path(sys.executable).resolve().parent / "diagnostics",
                Path(__file__).resolve().parents[2] / "vendor" / "diagnostics",
                Path(__file__).resolve().parents[2] / "vendor" / "diagnostics" / "bin",
            ]
        )
        return [root / name for root in roots for name in names]

    def start(self) -> bool:
        """Load and initialize if packaged; absence is a supported disabled state."""
        if self._available:
            return True
        library_path = next((p for p in self._candidate_paths() if p.is_file()), None)
        if library_path is None:
            return False
        try:
            library = ctypes.CDLL(str(library_path))
            library.diag_get_abi_version.argtypes = [ctypes.POINTER(ctypes.c_uint32)]
            library.diag_get_abi_version.restype = ctypes.c_int32
            library.diag_initialize.argtypes = [ctypes.POINTER(_DiagConfig), ctypes.POINTER(ctypes.c_void_p)]
            library.diag_initialize.restype = ctypes.c_int32
            library.diag_emit_event.argtypes = [
                ctypes.c_void_p,
                ctypes.POINTER(_DiagEvent),
                ctypes.POINTER(ctypes.c_uint64),
            ]
            library.diag_emit_event.restype = ctypes.c_int32
            library.diag_shutdown.argtypes = [ctypes.POINTER(ctypes.c_void_p), ctypes.c_uint32]
            library.diag_shutdown.restype = ctypes.c_int32

            version = ctypes.c_uint32()
            if library.diag_get_abi_version(ctypes.byref(version)) != DIAG_OK:
                return False
            if version.value != DIAG_ABI_VERSION_V1:
                return False

            app_id = b"cio"
            storage = str(self._storage_directory).encode("utf-8")
            config = _DiagConfig(
                ctypes.sizeof(_DiagConfig),
                DIAG_ABI_VERSION_V1,
                0,
                0,
                app_id,
                len(app_id),
                0,
                storage,
                len(storage),
            )
            handle = ctypes.c_void_p()
            result = library.diag_initialize(ctypes.byref(config), ctypes.byref(handle))
            if result != DIAG_OK or not handle:
                return False
            self._library = library
            self._handle = handle
            self._available = True
            return True
        except (OSError, AttributeError, TypeError, ValueError):
            self._library = None
            self._handle = ctypes.c_void_p()
            self._available = False
            return False

    @property
    def available(self) -> bool:
        return self._available

    def emit_lifecycle(self, event_code: int) -> bool:
        """Emit only the two lifecycle codes currently enabled for CIO."""
        if not self._available or self._library is None:
            return False
        if event_code not in (DIAG_EVENT_APP_START, DIAG_EVENT_APP_SHUTDOWN):
            return False
        event = _DiagEvent()
        event.struct_size = ctypes.sizeof(_DiagEvent)
        event.event_code = event_code
        event.severity = DIAG_SEVERITY_INFO
        event.operation_code = 0
        event.result_code = 0
        event.flags = 0
        event.duration_ms = 0
        event.correlation_id = (ctypes.c_uint8 * 16)()
        event_id = ctypes.c_uint64()
        try:
            result = self._library.diag_emit_event(
                self._handle, ctypes.byref(event), ctypes.byref(event_id)
            )
            return result in (DIAG_OK, DIAG_S_ACCEPTED)
        except (OSError, AttributeError, TypeError, ValueError):
            return False

    def close(self, timeout_ms: int = 250) -> None:
        """Bounded shutdown; a failed Diagnostics shutdown never affects CIO."""
        if not self._available or self._library is None:
            return
        try:
            self.emit_lifecycle(DIAG_EVENT_APP_SHUTDOWN)
            self._library.diag_shutdown(ctypes.byref(self._handle), max(0, int(timeout_ms)))
        except (OSError, AttributeError, TypeError, ValueError):
            pass
        finally:
            self._available = False
            self._library = None
            self._handle = ctypes.c_void_p()
