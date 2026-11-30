"""Read-only Cloudflare metadata check. Never prints bindings or credentials."""
import json
from pathlib import Path
import sys
from urllib.request import Request, urlopen

BRANCH = "waschmaschine-3d-vorschau"
OLD = "waschmaschine-vorschau"
ALIAS = f"https://{BRANCH}.bildung-in-bildern.pages.dev"
EVIDENCE = Path("qa/waschmaschine-3d")
key = (Path.home() / ".config/cloudflare/api-token").read_text().strip()


def get(path):
    req = Request("https://api.cloudflare.com/client/v4/" + path, headers={"Authorization": f"Bearer {key}"})
    with urlopen(req, timeout=25) as response:
        data = json.load(response)
    if not data.get("success"):
        raise RuntimeError("Cloudflare metadata request failed")
    return data["result"]


def record(deployment):
    if not deployment:
        return None
    metadata = deployment["deployment_trigger"]["metadata"]
    return {
        "id": deployment["id"], "url": deployment["url"], "aliases": deployment.get("aliases"),
        "environment": deployment["environment"], "branch": metadata.get("branch"),
        "commit": metadata.get("commit_hash"), "status": (deployment.get("latest_stage") or {}).get("status"),
    }


def main():
    mode = sys.argv[1]
    assert mode in {"preflight", "verify"}
    accounts = get("accounts?per_page=50")
    assert len(accounts) == 1, "Unexpected account scope"
    path = f"accounts/{accounts[0]['id']}/pages/projects/bildung-in-bildern"
    project = get(path)
    assert project["production_branch"] == "main", "Unexpected production branch"
    preview = project["deployment_configs"]["preview"]
    assert (preview.get("env_vars") or {}).get("ACCESS_TOKEN", {}).get("type") == "secret_text", "Preview ACCESS_TOKEN is not configured as a secret"
    deployments = get(path + "/deployments?per_page=25")
    active = {}
    for deployment in deployments:
        rec = record(deployment)
        if rec is not None:
            active.setdefault(rec["branch"], rec)
    snapshot = {
        "production": record(project["canonical_deployment"]),
        "previous_washer": active.get(OLD), "new_preview": active.get(BRANCH),
        "preview_access_token_configured": True,
    }
    assert snapshot["previous_washer"], "Previous washer preview not found"
    if mode == "preflight":
        assert not snapshot["new_preview"], "Target branch already has a deployment; do not overwrite"
    else:
        before = json.loads((EVIDENCE / "cf-preflight.json").read_text())
        assert snapshot["production"] == before["production"], "Canonical production changed"
        assert snapshot["previous_washer"] == before["previous_washer"], "Previous washer preview changed"
        exact = snapshot["new_preview"]
        assert exact and exact["environment"] == "preview" and exact["branch"] == BRANCH, "Wrong deployment scope"
        assert exact["commit"] == sys.argv[2], "Wrong deployed commit"
        assert exact["status"] == "success", "New deployment not successful"
        assert ALIAS in (exact["aliases"] or []), "Branch alias not attached"
    (EVIDENCE / f"cf-{mode}.json").write_text(json.dumps(snapshot, indent=2) + "\n")
    print(f"Cloudflare {mode}: preview binding exists; scope verified.")


if __name__ == "__main__":
    main()
