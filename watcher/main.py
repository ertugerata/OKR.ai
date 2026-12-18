import os
import time
import glob
import logging
from pathlib import Path
from typing import Any, Dict, List

import httpx
import yaml
from openpyxl import load_workbook
from watchdog.events import FileSystemEventHandler
from watchdog.observers import Observer

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("okr-watcher")

RULES_PATH = Path(os.getenv("RULES_FILE", "/app/rules.yaml"))
WEBHOOK_SECRET = os.getenv("OKR_WEBHOOK_SECRET", "")
PB_URL_OVERRIDE = os.getenv("POCKETBASE_URL", "")


def load_config() -> Dict[str, Any]:
    if not RULES_PATH.exists():
        logger.warning("rules.yaml bulunamadı, rules.yaml.example bekleniyor: %s", RULES_PATH)
        return {"pocketbase_url": "http://pocketbase:8090", "rules": []}
    with RULES_PATH.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def send_progress(pb_url: str, node_id: str, value: float, note: str) -> None:
    if not WEBHOOK_SECRET:
        logger.error("OKR_WEBHOOK_SECRET ortam değişkeni tanımlı değil!")
        return
    if not node_id or node_id.startswith("BURAYA_"):
        return

    endpoint = f"{pb_url.rstrip('/')}/api/webhooks/progress"
    headers = {
        "Content-Type": "application/json",
        "X-OKR-Secret": WEBHOOK_SECRET,
    }
    payload = {
        "node_id": node_id,
        "current_value": value,
        "note": note,
    }
    try:
        resp = httpx.post(endpoint, json=payload, headers=headers, timeout=15.0)
        if resp.status_code == 200:
            logger.info("Güncellendi | node=%s value=%s -> %s", node_id, value, resp.json())
        else:
            logger.warning("Webhook hatası (%s): %s", resp.status_code, resp.text)
    except Exception as exc:
        logger.error("Webhook bağlantı hatası: %s", exc)


def evaluate_rule(rule: Dict[str, Any], pb_url: str, last_state: Dict[str, float]) -> None:
    rule_id = rule.get("id", "unknown")
    rule_type = rule.get("type", "")
    node_id = rule.get("node_id", "")
    watch_path = rule.get("watch_path", "")

    if not watch_path or not os.path.exists(watch_path):
        return

    new_value = None
    note = ""

    try:
        if rule_type == "file_exists":
            pattern = rule.get("pattern", "*")
            target_val = float(rule.get("target_value", 1))
            matches = glob.glob(os.path.join(watch_path, pattern))
            new_value = target_val if matches else 0.0
            note = (
                f"Kanıt dosyası tespit edildi: {os.path.basename(matches[0])}"
                if matches
                else "Kanıt dosyası henüz bulunamadı"
            )

        elif rule_type == "file_count":
            pattern = rule.get("pattern", "*")
            matches = [
                p for p in glob.glob(os.path.join(watch_path, pattern))
                if os.path.isfile(p)
            ]
            new_value = float(len(matches))
            note = f"Otomatik belge sayımı ({pattern}): {len(matches)} dosya bulundu."

        elif rule_type == "excel_sum":
            sheet_name = rule.get("sheet_name")
            col_letter = rule.get("column_letter", "A").upper()
            skip_header = bool(rule.get("skip_header", True))
            wb = load_workbook(watch_path, data_only=True, read_only=True)
            ws = wb[sheet_name] if sheet_name and sheet_name in wb.sheetnames else wb.active
            total = 0.0
            for idx, cell in enumerate(ws[col_letter]):
                if skip_header and idx == 0:
                    continue
                if isinstance(cell.value, (int, float)):
                    total += float(cell.value)
            wb.close()
            new_value = round(total, 2)
            note = f"Excel toplamı ({os.path.basename(watch_path)} [{col_letter}]): {new_value}"

    except Exception as exc:
        logger.error("Kural değerlendirme hatası [%s]: %s", rule_id, exc)
        return

    if new_value is not None and last_state.get(rule_id) != new_value:
        last_state[rule_id] = new_value
        send_progress(pb_url, node_id, new_value, note)


class EvidenceEventHandler(FileSystemEventHandler):
    def __init__(self, rules: List[Dict[str, Any]], pb_url: str, last_state: Dict[str, float]):
        self.rules = rules
        self.pb_url = pb_url
        self.last_state = last_state

    def on_any_event(self, event):
        if event.is_directory:
            return
        for rule in self.rules:
            watch_path = rule.get("watch_path", "")
            if watch_path and event.src_path.startswith(os.path.dirname(watch_path) if os.path.isfile(watch_path) else watch_path):
                evaluate_rule(rule, self.pb_url, self.last_state)


def main() -> None:
    config = load_config()
    pb_url = PB_URL_OVERRIDE or config.get("pocketbase_url", "http://pocketbase:8090")
    rules = config.get("rules", [])
    poll_interval = int(config.get("poll_interval_seconds", 15))
    last_state: Dict[str, float] = {}

    logger.info("OKR Evidence Watcher başlatıldı. Kural sayısı: %d | PB: %s", len(rules), pb_url)

    # İlk açılış taraması
    for rule in rules:
        evaluate_rule(rule, pb_url, last_state)

    observer = Observer()
    handler = EvidenceEventHandler(rules, pb_url, last_state)
    watched_dirs = set()

    for rule in rules:
        wp = rule.get("watch_path", "")
        if not wp:
            continue
        target_dir = wp if os.path.isdir(wp) else os.path.dirname(wp)
        if target_dir and os.path.isdir(target_dir) and target_dir not in watched_dirs:
            observer.schedule(handler, target_dir, recursive=False)
            watched_dirs.add(target_dir)
            logger.info("İzlenen dizin: %s", target_dir)

    observer.start()
    try:
        while True:
            time.sleep(poll_interval)
            for rule in rules:
                evaluate_rule(rule, pb_url, last_state)
    except KeyboardInterrupt:
        observer.stop()
    observer.join()


if __name__ == "__main__":
    main()
