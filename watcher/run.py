import os
import time
import glob
import logging
logging.basicConfig(

logger = logging.getLogger("okr-watcher")
import csv
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
import yaml
from openpyxl import load_workbook
from watchdog.events import FileSystemEventHandler
from watchdog.observers import Observer

try:
    from jsonpath_ng import parse as jsonpath_parse
except ImportError:
    jsonpath_parse = None
    logger.warning("jsonpath-ng not installed; http_json rule type will not work")

try:
    from ai_verifier import verify_evidence
    AI_VERIFIER_AVAILABLE = True
except ImportError:
    AI_VERIFIER_AVAILABLE = False
    logger.warning("ai_verifier modülü yüklenemedi; ai_verify kuralı çalışmayacak")



RULES_PATH = Path(os.getenv("RULES_FILE", "/app/rules.yaml"))
WEBHOOK_SECRET = os.getenv("OKR_WEBHOOK_SECRET", "")
PB_URL_OVERRIDE = os.getenv("POCKETBASE_URL", "")
PB_WATCHER_EMAIL = os.getenv("PB_WATCHER_EMAIL", "")
PB_WATCHER_PASSWORD = os.getenv("PB_WATCHER_PASSWORD", "")
POLL_INTERVAL_SECONDS = int(os.getenv("POLL_INTERVAL_SECONDS", "15"))


def load_fallback_config() -> Dict[str, Any]:
    """rules.yaml dosyasını yedek yapılandırma olarak yükler."""
    if not RULES_PATH.is_file():
        logger.warning("rules.yaml bulunamadı veya dizin, fallback yapılandırma kullanılıyor: %s", RULES_PATH)
        return {"pocketbase_url": "http://pocketbase:8090", "rules": []}
    with RULES_PATH.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


class PocketBaseClient:
    """PocketBase REST API istemcisi - kural çekimi ve kimlik doğrulama için."""

    def __init__(self, base_url: str, email: str = "", password: str = ""):
        self.base_url = base_url.rstrip("/")
        self.email = email
        self.password = password
        self._token: Optional[str] = None
        self._client = httpx.Client(timeout=30.0)

    def _auth_headers(self) -> Dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self._token:
            headers["Authorization"] = f"Bearer {self._token}"
        return headers

    def authenticate(self) -> bool:
        """Email/password ile kimlik doğrulama yapar."""
        if not self.email or not self.password:
            logger.debug("PB_WATCHER_EMAIL/PASSWORD tanımlı değil; anonim erişim deneniyor")
            return True
        try:
            resp = self._client.post(
                f"{self.base_url}/api/collections/users/auth-with-password",
                json={"identity": self.email, "password": self.password},
                timeout=15.0,
            )
            if resp.status_code == 200:
                self._token = resp.json().get("token")
                logger.info("PocketBase kimlik doğrulaması başarılı")
                return True
            else:
                logger.warning("PocketBase kimlik doğrulaması başarısız (%s): %s", resp.status_code, resp.text)
                return False
        except Exception as exc:
            logger.error("PocketBase kimlik doğrulaması hatası: %s", exc)
            return False

    def fetch_kr_rules(self, period: str = "") -> List[Dict[str, Any]]:
        """KEY_RESULT düğümlerinden verification_rule'ları çeker."""
        filter_str = "node_type = 'KEY_RESULT'"
        if period:
            filter_str += f" && period = '{period}'"
        try:
            resp = self._client.get(
                f"{self.base_url}/api/collections/okr_nodes/records",
                params={"filter": filter_str, "perPage": 500},
                headers=self._auth_headers(),
                timeout=15.0,
            )
            if resp.status_code == 401:
                logger.warning("Token süresi doldu; yeniden kimlik doğrulama denanıyorum")
                if self.pb_client.authenticate():
                    logger.info("Yeniden kimlik doğrulama başarılı; istek tekrar deneniyor")
                    resp = self._client.get(
                        f"{self.base_url}/api/collections/okr_nodes/records",
                        params={"filter": filter_str, "perPage": 500},
                        headers=self._auth_headers(),
                        timeout=15.0,
                    )
                else:
                    logger.error("Yeniden kimlik doğrulama başarısız")
                    return []
            if resp.status_code != 200:
                logger.warning("KR kural çekimi başarısız (%s): %s", resp.status_code, resp.text)
                return []
            data = resp.json()
            items = data.get("items", [])
            rules = []
            for item in items:
                rule = item.get("verification_rule")
                if rule and rule.get("enabled") is not False:
                    # PocketBase'ten gelen kuralı watcher formatına dönüştür
                    rule_copy = dict(rule)
                    rule_copy["node_id"] = item["id"]
                    rule_copy["id"] = f"rule_{item['id']}"
                    # node_type alanını ekle
                    rule_copy["node_type"] = "KEY_RESULT"
                    rules.append(rule_copy)
            logger.info("PocketBase'den %d aktif kural çekildi", len(rules))
            return rules
        except Exception as exc:
            logger.error("KR kural çekimi hatası: %s", exc)
            return []


def load_fallback_config() -> Dict[str, Any]:
    """rules.yaml dosyasını yedek yapılandırma olarak yükler."""
    if not RULES_PATH.is_file():
        logger.warning("rules.yaml bulunamadı veya dizin, fallback yapılandırma kullanılıyor: %s", RULES_PATH)
        return {"pocketbase_url": "http://pocketbase:8090", "rules": []}
    with RULES_PATH.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def send_progress(pb_url: str, node_id: str, value: float, note: str, evidence_source: str = "unknown") -> None:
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
        "evidence_source": "file"'  # default, will be overridden by call sites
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

    # webhook_only tipinde yerel dosya tarama yapma
    if rule_type == "webhook":
        logger.debug("Webhook kuralı algılandı (harici sistemden bekleniyor): %s", rule_id)
        return

    if rule_type != "http_json" and rule_type != "webhook":
        # SSRF protection: resolve path and validate it's under EVIDENCE_ROOT
    real_watch_path = os.path.realpath(watch_path)
    evidence_root = os.path.realpath("/data/evidence")
    if not real_watch_path.startswith(evidence_root + os.sep) and real_watch_path != evidence_root:
        logger.warning("SSRF risk: watch_path %s outside EVIDENCE_ROOT %s", watch_path, evidence_root)
        return
    if not os.path.exists(real_watch_path):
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

        elif rule_type == "csv_or_excel":
            sheet_name = rule.get("sheet_name")
            col_letter = rule.get("column_letter", "A").upper()
            row_index = int(rule.get("row_index", 1))
            skip_header = bool(rule.get("skip_header", True))
            try:
                if watch_path.lower().endswith((".xlsx", ".xls")):
                    wb = load_workbook(watch_path, data_only=True, read_only=True)
                    ws = wb[sheet_name] if sheet_name and sheet_name in wb.sheetnames else wb.active
                    cell = ws[f"{col_letter}{row_index + (1 if skip_header else 0)}"]
                    wb.close()
                    new_value = float(cell.value) if isinstance(cell.value, (int, float)) else 0.0
                else:
                    # CSV
                    with open(watch_path, "r", encoding="utf-8") as f:
                        reader = list(csv.reader(f))
                    start_row = 1 if skip_header else 0
                    col_idx = ord(col_letter.upper()) - ord("A")
                    target_row = start_row + row_index - 1
                    if target_row < len(reader) and col_idx < len(reader[target_row]):
                        val = reader[target_row][col_idx]
                        try:
                        # Turkish decimal comma supported: replace comma with dot
                        val_normalized = val.replace(",", ".")
                        new_value = float(val_normalized)
                    except (ValueError, TypeError):
                        # Allow negative numbers - check if starts with -
                        try:
                            val_stripped = val.strip()
                            if val_stripped.startswith("-"):
                                new_value = float(val_stripped)
                            else:
                                new_value = 0.0
                        except (ValueError, TypeError):
                            new_value = 0.0
                    else:
                        new_value = 0.0
                note = f"CSV/Excel hücre değeri ({os.path.basename(watch_path)} [{col_letter}{row_index}]): {new_value}"
            except Exception as exc:
                logger.error("CSV/Excel okuma hatası [%s]: %s", rule_id, exc)
                return

        elif rule_type == "http_json":
            url = rule.get("url")
            headers = rule.get("headers", {})
            json_path = rule.get("json_path")
            if not url or not json_path:
                logger.error("http_json kuralı için url ve json_path gerekli [%s]", rule_id)
                return
            if jsonpath_parse is None:
                logger.error("jsonpath-ng kütüphanesi yüklü değil; http_json çalışmayacak [%s]", rule_id)
                return
            try:
                resp = httpx.get(url, headers=headers, timeout=30.0)
                resp.raise_for_status()
                data = resp.json()
                jsonpath_expr = jsonpath_parse(json_path)
                matches = jsonpath_expr.find(data)
                if matches:
                    val = matches[0].value
                    new_value = float(val) if isinstance(val, (int, float)) else 0.0
                else:
                    new_value = 0.0
                note = f"API JSONPath ({json_path}): {new_value}"
            except Exception as exc:
                logger.error("HTTP JSON okuma hatası [%s]: %s", rule_id, exc)
                return

        elif rule_type == "ai_verify":
            if not AI_VERIFIER_AVAILABLE:
                logger.error("ai_verify için ai_verifier modülü gerekli [%s]", rule_id)
                return

            ai_prompt = rule.get("ai_prompt", "")
            node_id = rule.get("node_id", "")
            model = rule.get("model", "google/gemini-2.5-flash")
            base_url = rule.get("base_url", "https://openrouter.ai/api/v1")

            if not ai_prompt or not node_id:
                logger.error("ai_verify kuralı için ai_prompt ve node_id gerekli [%s]", rule_id)
                return

            # Watch_path'ta pattern'e uygun dosyaları bul
            pattern = rule.get("pattern", "*")
            matches = [
                p for p in glob.glob(os.path.join(watch_path, pattern))
                if os.path.isfile(p)
            ]

            for file_path_str in matches:
                file_path = Path(file_path_str)
                # Her dosya için ayrı ayrı doğrula
                result = verify_evidence(
                    file_path=file_path,
                    ai_prompt=ai_prompt,
                    model=model,
                    base_url=base_url,
                )

                if result.verified:
                    new_value = 1.0
                    note = f"AI doğrulama başarılı: {result.reason} (dosya: {file_path.name})"
                else:
                    new_value = 0.0
                    note = f"AI doğrulama başarısız: {result.reason} (dosya: {file_path.name})"

                if last_state.get(f"{rule_id}:{file_path_str}") != new_value:
                    last_state[f"{rule_id}:{file_path_str}"] = new_value
                    send_progress(pb_url, node_id, new_value, note, evidence_source=f"file:{node_id}")

    except Exception as exc:
        logger.error("Kural değerlendirme hatası [%s]: %s", rule_id, exc)
        return

    if new_value is not None and last_state.get(rule_id) != new_value:
        last_state[rule_id] = new_value
        send_progress(pb_url, node_id, new_value, note, evidence_source=f"file:{node_id}")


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


class RuleManager:
    """Dinamik kural yönetimi: PocketBase'den çekme, watchdog güncelleme."""

    def __init__(self, pb_client: PocketBaseClient, fallback_rules: List[Dict[str, Any]], pb_url: str, poll_interval: int):
        self.pb_client = pb_client
        self.fallback_rules = fallback_rules
        self.pb_url = pb_url
        self.poll_interval = poll_interval
        self.rules: List[Dict[str, Any]] = []
        self.last_rules_hash = ""
        self.watched_dirs: set = set()
        self.observer = Observer()
        self.handler: Optional[EvidenceEventHandler] = None
        self.last_state: Dict[str, float] = {}

    def compute_rules_hash(self, rules: List[Dict[str, Any]]) -> str:
        """Kural listesinin hash'ini hesaplar (değişiklik tespiti için)."""
        import hashlib
        content = json.dumps([r.get("id") for r in rules], sort_keys=True)
        return hashlib.md5(content.encode()).hexdigest()

    def load_rules_from_pocketbase(self) -> List[Dict[str, Any]]:
        """PocketBase'den kuralları çek, başarısız olursa fallback'e dön."""
        rules = self.pb_client.fetch_kr_rules()
        if rules:
            logger.info("Kurallar PocketBase'den yüklendi (%d kural)", len(rules))
            return rules
        else:
            logger.warning("PocketBase'den kural çekilemedi, rules.yaml fallback kullanılıyor")
            return self.fallback_rules

    def update_watchdog(self, rules: List[Dict[str, Any]]) -> None:
        """watchdog gözlemcilerini yeni kurallara göre güncelle."""
        # Mevcut gözlemcileri temizle
        self.observer.unschedule_all()
        self.watched_dirs.clear()

        # Yeni handler oluştur
        self.handler = EvidenceEventHandler(rules, self.pb_url, self.last_state)
        
        watched_dirs = set()
        for rule in rules:
            if rule.get("type") in ("webhook", "http_json"):
                continue  # Bu tipler dosya sistemi izlemez
            wp = rule.get("watch_path", "")
            if not wp:
                continue
            target_dir = wp if os.path.isdir(wp) else os.path.dirname(wp)
            if target_dir and os.path.isdir(target_dir) and target_dir not in watched_dirs:
                self.observer.schedule(self.handler, target_dir, recursive=False)
                watched_dirs.add(target_dir)
                logger.info("İzlenen dizin: %s (kural: %s)", target_dir, rule.get("id"))
        
        self.watched_dirs = watched_dirs
        logger.info("Watchdog güncellendi: %d dizin izleniyor", len(watched_dirs))

    def evaluate_all_rules(self, rules: List[Dict[str, Any]]) -> None:
        """Tüm kuralları değerlendir (polling ve başlangıç)."""
        for rule in rules:
            evaluate_rule(rule, self.pb_url, self.last_state)

    def maybe_refresh_rules(self) -> bool:
        """PocketBase'den kuralları yeniden çek, değişmişse watchdog'u güncelle."""
        new_rules = self.pb_client.fetch_kr_rules()
        if not new_rules:
            # PB başarısız, mevcut kuralları koru
            return False
        
        new_hash = self.compute_rules_hash(new_rules)
        if new_hash != self.last_rules_hash:
            logger.info("Kural değişikliği tespit edildi, watchdog güncelleniyor...")
            self.rules = new_rules
            self.last_rules_hash = new_hash
            self.update_watchdog(new_rules)
            return True
        return False


def main() -> None:
    # Yapılandırma
    fallback_config = load_fallback_config()
    pb_url = PB_URL_OVERRIDE or os.getenv("POCKETBASE_URL", fallback_config.get("pocketbase_url", "http://pocketbase:8090"))
    fallback_rules = fallback_config.get("rules", [])
    poll_interval = POLL_INTERVAL_SECONDS

    # PocketBase istemcisi
    pb_client = PocketBaseClient(pb_url, PB_WATCHER_EMAIL, PB_WATCHER_PASSWORD)
    if not PB_WATCHER_EMAIL or not PB_WATCHER_PASSWORD:
        logger.warning("PB_WATCHER_EMAIL/PASSWORD tanımlı değil; PocketBase'e erişim kısıtlı - sadece okumalı mod")
    if PB_WATCHER_EMAIL and PB_WATCHER_PASSWORD:
        if pb_client.authenticate():
            logger.info("PocketBase kimlik doğrulaması başarılı")
        else:
            logger.error("PocketBase kimlik doğrulaması başarısız; sadece okumalı mod")
        pb_client.authenticate()

    # Kural yöneticisi
    rule_manager = RuleManager(pb_client, fallback_rules, pb_url, poll_interval)

    # İlk kural yüklemesi
    initial_rules = rule_manager.load_rules_from_pocketbase()
    rule_manager.rules = initial_rules
    rule_manager.last_rules_hash = rule_manager.compute_rules_hash(initial_rules)
    rule_manager.update_watchdog(initial_rules)

    # İlk açılış taraması
    rule_manager.evaluate_all_rules(initial_rules)

    # Observer'ı başlat
    rule_manager.observer.start()
    logger.info("OKR Evidence Watcher başlatıldı. Kural sayısı: %d | PB: %s", len(initial_rules), pb_url)

    try:
        while True:
            time.sleep(poll_interval)
            # Periyodik kural yenileme ve değerlendirme
            rule_manager.maybe_refresh_rules()
            rule_manager.evaluate_all_rules(rule_manager.rules)
    except KeyboardInterrupt:
        logger.info("Kapatma sinyali alındı...")
    finally:
        rule_manager.observer.stop()
        rule_manager.observer.join()
        logger.info("OKR Evidence Watcher durduruldu.")


if __name__ == "__main__":
    main()