import json

from app.ui.lovable_webview import CioLocalBridge
from app.workspace.store import WorkspaceStore


def test_lovable_bridge_round_trips_local_workspace(tmp_path):
    store = WorkspaceStore(tmp_path / "cio-local.db")
    bridge = CioLocalBridge(store)

    initial = json.loads(bridge.loadWorkspace())
    assert initial == {"ok": True, "tables": []}

    payload = [{
        "id": "local-123",
        "name": "Quantitativos de concreto",
        "collection": "Estruturas de concreto",
        "description": "Importação de teste",
        "rows": [
            {"id": "OB-001", "comprimento_m": 12.5, "volume_m3": 8.2},
            {"id": "OB-002", "comprimento_m": 9.0, "volume_m3": 4.1},
        ],
        "updated": "15/12/2026",
        "source": "CSV",
        "status": "Validada",
    }]
    saved = json.loads(bridge.saveWorkspace(json.dumps(payload)))
    assert saved["ok"] is True
    assert saved["id_map"]["local-123"]
    assert len(saved["record_ids"]["local-123"]) == 2

    loaded = json.loads(bridge.loadWorkspace())
    assert loaded["ok"] is True
    assert len(loaded["tables"]) == 1
    table = loaded["tables"][0]
    assert table["name"] == "Quantitativos de concreto"
    assert table["collection"] == "Estruturas de concreto"
    assert len(table["rows"]) == 2
    assert table["rows"][0]["comprimento_m"] == 12.5
    assert table["rows"][0]["__record_id"]

    loaded["tables"][0]["rows"][0]["volume_m3"] = 10.75
    saved = json.loads(bridge.saveWorkspace(json.dumps(loaded["tables"])))
    assert saved["ok"] is True
    refreshed = json.loads(bridge.loadWorkspace())
    assert refreshed["tables"][0]["rows"][0]["volume_m3"] == 10.75

    deleted = json.loads(bridge.saveWorkspace("[]"))
    assert deleted["ok"] is True
    assert json.loads(bridge.loadWorkspace())["tables"] == []
