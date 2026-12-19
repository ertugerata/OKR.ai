"""
AI Kanıt Doğrulama Modülü (ai_verifier.py)

Bu modül, PDF/görsel dosyalarını OCR ile metne dönüştürür ve LLM (OpenRouter/OpenAI uyumlu)
kullanarak kanıtın doğrulanmasını sağlar.

Kullanım:
- rules.yaml içinde `type: "ai_verify"` ile tanımlanır
- `watch_path`: izlenecek klasör
- `ai_prompt`: doğrulama kriterleri (LLM'e gönderilecek prompt)
- `pattern`: dosya deseni (örn: "*.pdf", "*.png")

Akış:
1. Watcher yeni dosya tespit eder
2. ai_verifier.verify_evidence() çağrılır
3. Dosya OCR ile metne dönüştürülür (pytesseract/pdfplumber)
4. Metin + prompt LLM'e gönderilir
5. LLM "doğrulandı/doğrulanmadı" + gerekçe döner
6. Doğrulandıysa webhook ile KR %100 COMPLETED yapılır

Gereksinimler (opsiyonel - yüklenmezse devre dışı):
- pytesseract + tesseract-ocr (sistem paketi)
- pdfplumber (PDF metin çıkarma)
- pillow (görsel işleme)
- openai (OpenRouter/OpenAI API istemcisi)
"""

import os
import logging
from pathlib import Path
from typing import Optional, Tuple
from dataclasses import dataclass

logger = logging.getLogger("okr-ai-verifier")

# Opsiyonel bağımlılıklar - yüklenmezse graceful degradation
try:
    import pytesseract
    from PIL import Image
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False
    logger.warning("pytesseract/PIL yüklü değil; görsel OCR çalışmayacak")

try:
    import pdfplumber
    PDFPLUMBER_AVAILABLE = True
except ImportError:
    PDFPLUMBER_AVAILABLE = False
    logger.warning("pdfplumber yüklü değil; PDF metin çıkarma çalışmayacak")

try:
    from openai import OpenAI
    OPENAI_AVAILABLE = True
except ImportError:
    OPENAI_AVAILABLE = False
    logger.warning("openai kütüphanesi yüklü değil; LLM çağrısı çalışmayacak")


@dataclass
class VerificationResult:
    """Doğrulama sonucu."""
    verified: bool
    confidence: float  # 0.0 - 1.0
    reason: str
    extracted_text: str = ""


def extract_text_from_pdf(file_path: Path) -> str:
    """PDF dosyasından metin çıkarır (pdfplumber ile)."""
    if not PDFPLUMBER_AVAILABLE:
        return ""
    try:
        text_parts = []
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                text = page.extract_text()
                if text:
                    text_parts.append(text)
        return "\n".join(text_parts)
    except Exception as exc:
        logger.error("PDF metin çıkarma hatası [%s]: %s", file_path, exc)
        return ""


def extract_text_from_image(file_path: Path) -> str:
    """Görsel dosyasından OCR ile metin çıkarır (pytesseract ile)."""
    if not TESSERACT_AVAILABLE:
        return ""
    try:
        image = Image.open(file_path)
        text = pytesseract.image_to_string(image, lang="tur+eng")
        return text.strip()
    except Exception as exc:
        logger.error("Görsel OCR hatası [%s]: %s", file_path, exc)
        return ""


def extract_text(file_path: Path) -> str:
    """Dosya uzantısına göre metin çıkarır."""
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        return extract_text_from_pdf(file_path)
    elif suffix in {".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp"}:
        return extract_text_from_image(file_path)
    elif suffix in {".txt", ".md"}:
        try:
            return file_path.read_text(encoding="utf-8")
        except Exception:
            return ""
    else:
        logger.warning("Desteklenmeyen dosya formatı: %s", suffix)
        return ""


def call_llm_for_verification(
    prompt: str,
    evidence_text: str,
    api_key: str,
    model: str = "google/gemini-2.5-flash",
    base_url: str = "https://openrouter.ai/api/v1",
) -> Tuple[bool, float, str]:
    """
    LLM'i çağırarak kanıt doğrulama yapar.
    
    Returns:
        (verified: bool, confidence: float, reason: str)
    """
    if not OPENAI_AVAILABLE:
        return False, 0.0, "openai kütüphanesi yüklü değil"

    if not api_key:
        return False, 0.0, "API key tanımlı değil"

    system_prompt = (
        "Sen bir belge denetçisisin. Verilen kanıt metni ve doğrulama kriterlerine göre, "
        "kanıtın kriterleri karşılayıp karşılamadığını değerlendir. "
        "Yanıtını SADECE JSON formatında ver: "
        '{"verified": true/false, "confidence": 0.0-1.0, "reason": "gerekçe"}'
    )

    user_prompt = f"DOĞRULAMA KRİTERLERİ:\n{prompt}\n\nKANIT METNİ:\n{evidence_text[:8000]}"

    try:
        client = OpenAI(api_key=api_key, base_url=base_url)
        response = client.chat.completions.create(
            model=model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            max_tokens=500,
        )
        content = response.choices[0].message.content
        import json
        result = json.loads(content)
        return (
            bool(result.get("verified", False)),
            float(result.get("confidence", 0.0)),
            str(result.get("reason", "Gerekçe yok")),
        )
    except Exception as exc:
        logger.error("LLM çağrısı hatası: %s", exc)
        return False, 0.0, f"LLM hatası: {exc}"


def verify_evidence(
    file_path: Path,
    ai_prompt: str,
    api_key: Optional[str] = None,
    model: str = "google/gemini-2.5-flash",
    base_url: str = "https://openrouter.ai/api/v1",
) -> VerificationResult:
    """
    Ana doğrulama fonksiyonu.
    
    Args:
        file_path: Doğrulanacak dosya yolu
        ai_prompt: Doğrulama kriterleri (LLM prompt'u)
        api_key: OpenRouter/OpenAI API key (None ise env'den okunur)
        model: Kullanılacak model
        base_url: API base URL
    
    Returns:
        VerificationResult
    """
    # API key priority: arg > env
    api_key = api_key or os.getenv("OPENROUTER_API_KEY") or os.getenv("OPENAI_API_KEY")

    # 1. Metin çıkar
    extracted_text = extract_text(file_path)
    if not extracted_text:
        return VerificationResult(
            verified=False,
            confidence=0.0,
            reason="Metin çıkarılamadı (desteklenmeyen format veya boş dosya)",
            extracted_text="",
        )

    # 2. LLM ile doğrula
    if not OPENAI_AVAILABLE or not api_key:
        return VerificationResult(
            verified=False,
            confidence=0.0,
            reason="LLM yapılandırması eksik (openai kütüphanesi veya API key)",
            extracted_text=extracted_text[:500],
        )

    verified, confidence, reason = call_llm_for_verification(
        prompt=ai_prompt,
        evidence_text=extracted_text,
        api_key=api_key,
        model=model,
        base_url=base_url,
    )

    return VerificationResult(
        verified=verified,
        confidence=confidence,
        reason=reason,
        extracted_text=extracted_text[:500],
    )


# Watcher entegrasyonu için yardımcı fonksiyon
async def verify_and_send_progress(
    rule: dict,
    file_path: Path,
    pb_url: str,
    webhook_secret: str,
) -> None:
    """
    Watcher'dan çağrılacak yardımcı fonksiyon.
    Dosyayı doğrular ve doğrulandıysa webhook gönderir.
    """
    import httpx

    ai_prompt = rule.get("ai_prompt", "")
    node_id = rule.get("node_id", "")
    model = rule.get("model", "google/gemini-2.5-flash")
    base_url = rule.get("base_url", "https://openrouter.ai/api/v1")

    if not ai_prompt or not node_id:
        logger.error("ai_verify kuralı için ai_prompt ve node_id gerekli")
        return

    result = verify_evidence(file_path, ai_prompt, model=model, base_url=base_url)

    if result.verified:
        # Webhook gönder
        payload = {
            "node_id": node_id,
            "current_value": 1.0,  # %100 tamamla
            "note": f"AI doğrulama: {result.reason}",
            "evidence_source": f"ai_verify:{file_path.name}",
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{pb_url.rstrip('/')}/api/webhooks/progress",
                    json=payload,
                    headers={
                        "Content-Type": "application/json",
                        "X-OKR-Secret": webhook_secret,
                    },
                )
                if resp.status_code == 200:
                    logger.info("AI doğrulama başarılı -> KR tamamlandı: %s", node_id)
                else:
                    logger.warning("AI doğrulama webhook hatası (%s): %s", resp.status_code, resp.text)
        except Exception as exc:
            logger.error("AI doğrulama webhook bağlantı hatası: %s", exc)
    else:
        logger.info("AI doğrulama başarısız: %s", result.reason)