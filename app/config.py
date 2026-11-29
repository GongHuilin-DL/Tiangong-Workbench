import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_YAML = ROOT / "config" / "default.yaml"
DEFAULT_THEME = ROOT / "config" / "default_theme.json"


class Settings:
    def __init__(self) -> None:
        with open(DEFAULT_YAML, "r", encoding="utf-8") as f:
            self.raw = yaml.safe_load(f) or {}

    @property
    def host(self) -> str:
        return self.raw.get("server", {}).get("host", "127.0.0.1")

    @property
    def port(self) -> int:
        return int(self.raw.get("server", {}).get("port", 8760))

    @property
    def app_name(self) -> str:
        return self.raw.get("app", {}).get("name", "天工台")

    @property
    def app_name_en(self) -> str:
        return self.raw.get("app", {}).get("name_en", "Tiangong Workbench")

    @property
    def version(self) -> str:
        return self.raw.get("app", {}).get("version", "0.1.0")

    @property
    def open_browser_on_start(self) -> bool:
        return bool(self.raw.get("app", {}).get("open_browser_on_start", True))

    @property
    def data_dir(self) -> Path:
        return ROOT / self.raw.get("paths", {}).get("data_dir", "data")

    @property
    def static_dir(self) -> Path:
        return ROOT / self.raw.get("paths", {}).get("static_dir", "app/static")

    @property
    def user_config_path(self) -> Path:
        return self.data_dir / "config.json"

    def ensure_user_config(self) -> None:
        if self.user_config_path.exists():
            return
        self.data_dir.mkdir(parents=True, exist_ok=True)
        with open(DEFAULT_THEME, "r", encoding="utf-8") as f:
            default = json.load(f)
        self.user_config_path.write_text(
            json.dumps(default, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def load_user_config(self) -> dict:
        self.ensure_user_config()
        with open(self.user_config_path, "r", encoding="utf-8") as f:
            return json.load(f)

    def save_user_config(self, cfg: dict) -> dict:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.user_config_path.write_text(
            json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        return cfg


settings = Settings()