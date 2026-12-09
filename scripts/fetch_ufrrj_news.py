#!/usr/bin/env python3
"""
Coletor resiliente de notícias e editais oficiais da UFRRJ.
Usa apenas a biblioteca padrão do Python 3 (sem dependências externas).
Saída: portal-faculdade/data/ufrrj-news.json (relativo à raiz do projeto).
"""

from __future__ import annotations

import datetime
import email.utils
import hashlib
import html
import json
import re
import ssl
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

USER_AGENT = "Mozilla/5.0 (compatible; PortalFaculdadeUFRRJ/1.0; +https://portal.ufrrj.br/)"
REQUEST_TIMEOUT = 22
MAX_ITEMS = 100

ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_PATH = ROOT_DIR / "data" / "ufrrj-news.json"

# Prioridade ao escolher a fonte principal quando o mesmo edital aparece em múltiplas fontes
SOURCE_PRIORITY = {
    "Zootecnia (IZ)": 1,
    "PROPPG": 2,
    "PROAES": 3,
    "PROEXT": 4,
    "PROGRAD": 5,
    "UFRRJ": 6,
}

SOURCES_CONFIG = [
    {
        "id": "proppg",
        "name": "PROPPG",
        "label": "PROPPG / Pesquisa",
        "url": "https://portal.ufrrj.br/pro-reitoria-de-pesquisa-e-pos-graduacao/editais/",
        "wp_urls": [
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=39&per_page=25&_fields=id,date,date_gmt,link,title,excerpt",
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?search=PIBIC&per_page=10&_fields=id,date,date_gmt,link,title,excerpt",
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?search=PIBITI&per_page=6&_fields=id,date,date_gmt,link,title,excerpt",
        ],
        "rss_urls": [],
        "html_fallback": "legacy_postado",
    },
    {
        "id": "proaes",
        "name": "PROAES",
        "label": "PROAES / Assistência Estudantil",
        "url": "https://portal.ufrrj.br/pro-reitoria-de-acoes-afirmativas-e-assuntos-estudantis/",
        "wp_urls": [
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=11,5&per_page=20&_fields=id,date,date_gmt,link,title,excerpt",
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=23,86&per_page=15&_fields=id,date,date_gmt,link,title,excerpt",
        ],
        "rss_urls": [
            "https://portal.ufrrj.br/category/assuntos-estudantis/editais-assuntos-estudantis/feed/",
        ],
        "html_fallback": "proaes_cards",
    },
    {
        "id": "proext",
        "name": "PROEXT",
        "label": "PROEXT / Extensão",
        "url": "https://portal.ufrrj.br/category/extensao/editais-extensao/",
        "wp_urls": [
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=38&per_page=25&_fields=id,date,date_gmt,link,title,excerpt",
        ],
        "rss_urls": [
            "https://portal.ufrrj.br/category/extensao/editais-extensao/feed/",
        ],
        "html_fallback": "generic_links",
    },
    {
        "id": "prograd",
        "name": "PROGRAD",
        "label": "PROGRAD / Graduação",
        "url": "https://portal.ufrrj.br/pro-reitoria-de-graduacao/editais/editais-em-andamento/",
        "wp_urls": [
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=165&per_page=20&_fields=id,date,date_gmt,link,title,excerpt",
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=51&per_page=12&_fields=id,date,date_gmt,link,title,excerpt",
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?search=monitoria&per_page=8&_fields=id,date,date_gmt,link,title,excerpt",
        ],
        "rss_urls": [],
        "html_fallback": "legacy_postado",
    },
    {
        "id": "ufrrj_editais",
        "name": "UFRRJ",
        "label": "Todos Editais UFRRJ",
        "url": "https://portal.ufrrj.br/todos-editais/",
        "wp_urls": [],
        "wp_fallback_urls": [
            "https://portal.ufrrj.br/wp-json/wp/v2/posts?categories=10&per_page=25&_fields=id,date,date_gmt,link,title,excerpt",
        ],
        "rss_urls": [],
        "html_primary": "todos_editais",
    },
    {
        "id": "iz",
        "name": "Zootecnia (IZ)",
        "label": "Instituto de Zootecnia (IZ)",
        "url": "https://institutos.ufrrj.br/iz/",
        "extra_urls": [
            "https://institutos.ufrrj.br/iz/category/editais/",
        ],
        "wp_urls": [
            "https://institutos.ufrrj.br/iz/wp-json/wp/v2/posts?categories=15&per_page=15&_fields=id,date,date_gmt,link,title,excerpt",
            "https://institutos.ufrrj.br/iz/wp-json/wp/v2/posts?per_page=20&_fields=id,date,date_gmt,link,title,excerpt",
        ],
        "rss_urls": [
            "https://institutos.ufrrj.br/iz/category/editais/feed/",
            "https://institutos.ufrrj.br/iz/feed/",
        ],
        "html_fallback": "generic_links",
    },
]

# Regras de tags automáticas (ordem de exibição prioritária)
TAG_RULES: list[tuple[str, list[str]]] = [
    (
        "IC / PIBIC / PIBITI / PICV",
        [
            r"iniciacao\s+cientifica",
            r"\bpibic(?:-?af)?\b",
            r"\bpibiti\b",
            r"\bpicv\b",
            r"\bcopesq\b",
            r"bolsa(?:s)?\s+de\s+pesquisa",
            r"\bproppg\b",
        ],
    ),
    (
        "Auxílios (PROAES)",
        [
            r"\bauxilio(?:s)?\b",
            r"\btransporte\b",
            r"\balimentacao\b",
            r"\bmoradia\b",
            r"\bcreche\b",
            r"\bru\b",
            r"restaurante\s+universitario",
            r"\bproaes\b",
            r"\bpermanencia\b",
            r"apoio\s+tecnico",
            r"assistencia\s+estudantil",
            r"\balojamento\b",
            r"vulnerabilidade\s+socioeconomica",
        ],
    ),
    (
        "Extensão (BIEXT)",
        [
            r"\bextensao\b",
            r"\bbiext\b",
            r"\bproext\b",
            r"curricularizacao",
            r"\bsnct\b",
            r"extensionista(?:s)?",
        ],
    ),
    (
        "Monitoria",
        [
            r"\bmonitoria(?:s)?\b",
            r"\bmonitor(?:a|es|as)?\b",
            r"\bdpa\b",
        ],
    ),
    (
        "Zootecnia",
        [
            r"\bzootecnia\b",
            r"\bzootecnico(?:s|a|as)?\b",
            r"\biz\b",
            r"producao\s+animal",
            r"\bruminantes?\b",
            r"\bpastagens?\b",
            r"\bsfca\b",
            r"semana\s+rural",
        ],
    ),
    (
        "Editais",
        [
            r"\bedital\b",
            r"\beditais\b",
            r"\bchamada(?:s)?\b",
            r"\bselecao\b",
            r"\bresultado(?:s)?\b",
            r"\binscricao\b",
            r"\binscricoes\b",
            r"\bprorrogacao\b",
            r"\bretificacao\b",
            r"\bhomologacao\b",
        ],
    ),
]


class PlainTextExtractor(HTMLParser):
    """Converte trechos HTML em texto limpo sem dependências externas."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._chunks: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("script", "style", "noscript"):
            self._skip_depth += 1
        elif tag in ("p", "br", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6", "tr"):
            self._chunks.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "noscript") and self._skip_depth > 0:
            self._skip_depth -= 1

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0 and data:
            self._chunks.append(data)

    def get_text(self) -> str:
        raw = "".join(self._chunks)
        return re.sub(r"\s+", " ", raw).strip()


def strip_html(raw: str) -> str:
    if not raw:
        return ""
    parser = PlainTextExtractor()
    try:
        parser.feed(raw)
        parser.close()
        text = parser.get_text()
    except Exception:
        text = re.sub(r"<[^>]+>", " ", raw)
    text = html.unescape(text)
    text = text.replace("\xa0", " ").replace("\u200b", "")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def normalize_for_match(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", str(text or ""))
    without_accents = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", without_accents).lower().strip()


def clean_summary(raw: str, max_len: int = 220) -> str:
    text = strip_html(raw)
    text = re.sub(r"\[\s*(?:\.\.\.|…)\s*\]$", "…", text).strip()
    if len(text) > max_len:
        cut = text[: max_len - 1].rsplit(" ", 1)[0].rstrip(" ,;:-")
        text = (cut if len(cut) > 40 else text[: max_len - 1]) + "…"
    return text


def is_safe_http_url(url: str) -> bool:
    if not url or not isinstance(url, str):
        return False
    parsed = urllib.parse.urlparse(url.strip())
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def normalize_url(url: str) -> str:
    raw = str(url or "").strip()
    if not is_safe_http_url(raw):
        return ""
    parsed = urllib.parse.urlparse(raw)
    scheme = "https" if parsed.netloc.lower().endswith("ufrrj.br") else parsed.scheme.lower()
    netloc = parsed.netloc.lower()
    path = re.sub(r"/{2,}", "/", parsed.path or "/")
    if path != "/" and path.endswith("/"):
        path = path[:-1]
    query_pairs = [
        (k, v)
        for k, v in urllib.parse.parse_qsl(parsed.query, keep_blank_values=False)
        if not k.lower().startswith(("utm_", "fbclid", "gclid", "mc_"))
    ]
    query = urllib.parse.urlencode(query_pairs)
    return urllib.parse.urlunparse((scheme, netloc, path, "", query, ""))


def stable_item_id(url: str) -> str:
    norm = normalize_url(url) or str(url)
    digest = hashlib.sha1(norm.encode("utf-8")).hexdigest()[:12]
    return f"ufrrj_{digest}"


def parse_br_date_to_iso(date_str: str) -> str:
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", str(date_str or ""))
    if not m:
        return ""
    day, month, year = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        dt = datetime.date(year, month, day)
        return dt.isoformat()
    except ValueError:
        return ""


def parse_any_date_to_iso(raw: str) -> str:
    text = str(raw or "").strip()
    if not text:
        return ""
    # ISO 8601 (WP API: 2026-12-08T14:14:10)
    m_iso = re.match(r"^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}:\d{2}))?", text)
    if m_iso:
        date_part = m_iso.group(1)
        time_part = m_iso.group(2)
        return f"{date_part}T{time_part}" if time_part else date_part
    # DD/MM/YYYY
    br = parse_br_date_to_iso(text)
    if br:
        return br
    # RFC 2822 (RSS pubDate)
    try:
        dt = email.utils.parsedate_to_datetime(text)
        if dt is not None:
            if dt.tzinfo is not None:
                dt = dt.astimezone(datetime.timezone(datetime.timedelta(hours=-3))).replace(tzinfo=None)
            return dt.strftime("%Y-%m-%dT%H:%M:%S")
    except Exception:
        pass
    return ""


def extract_deadline_from_text(text: str) -> str:
    """Tenta detectar prazo/encerramento em textos de editais (formato ISO YYYY-MM-DD)."""
    if not text:
        return ""
    patterns = [
        r"(?:encerramento|inscri[cç][oõ]es\s+at[eé]|prazo\s+at[eé]|prorrogad[oa]s?\s+at[eé]|at[eé]\s+(?:o\s+dia\s+)?)(\d{1,2}/\d{1,2}/\d{4})",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            iso = parse_br_date_to_iso(m.group(1))
            if iso:
                return iso
    return ""


def infer_tags(title: str, summary: str, source: str, extra_hint: str = "") -> list[str]:
    blob = normalize_for_match(f"{title} {summary} {extra_hint}")
    tags: list[str] = []

    for tag_name, patterns in TAG_RULES:
        for pat in patterns:
            if re.search(pat, blob):
                tags.append(tag_name)
                break

    # Garante tag Zootecnia para itens do Instituto de Zootecnia (IZ)
    if source == "Zootecnia (IZ)" and "Zootecnia" not in tags:
        tags.append("Zootecnia")

    # Mantém ordem canônica de TAG_RULES
    order_map = {name: idx for idx, (name, _) in enumerate(TAG_RULES)}
    tags = sorted(set(tags), key=lambda t: order_map.get(t, 99))

    if not tags:
        tags = ["Geral"]
    return tags


def map_gov_category_to_source(gov_cat: str) -> str:
    norm = normalize_for_match(gov_cat)
    if "pesquisa" in norm or "pos-graduacao" in norm or "pos graduacao" in norm or "proppg" in norm:
        return "PROPPG"
    if "estudant" in norm or "afirmativ" in norm or "proaes" in norm:
        return "PROAES"
    if "extensao" in norm or "proext" in norm:
        return "PROEXT"
    if "graduacao" in norm or "prograd" in norm:
        return "PROGRAD"
    if "zootecnia" in norm:
        return "Zootecnia (IZ)"
    return "UFRRJ"


def fetch_url_text(url: str, timeout: int = REQUEST_TIMEOUT, max_bytes: int = 4_500_000) -> str:
    """Busca URL com fallback automático de SSL caso a cadeia de certificados .gov.br falhe."""
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, application/rss+xml, application/xml, text/html;q=0.9, */*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5",
    }

    def _do_request(ctx: ssl.SSLContext) -> str:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            raw = resp.read(max_bytes)
            charset = resp.headers.get_content_charset() or "utf-8"
            try:
                return raw.decode(charset, errors="replace")
            except LookupError:
                return raw.decode("utf-8", errors="replace")

    verified_ctx = ssl.create_default_context()
    try:
        return _do_request(verified_ctx)
    except urllib.error.URLError as exc:
        reason = exc.reason
        is_ssl = isinstance(reason, ssl.SSLError) or "SSL" in str(reason).upper() or "CERTIFICATE" in str(reason).upper()
        if not is_ssl:
            raise
    except ssl.SSLError:
        pass

    # Fallback para cadeias SSL intermediárias ausentes em alguns ambientes Linux/Windows
    fallback_ctx = ssl.create_default_context()
    fallback_ctx.check_hostname = False
    fallback_ctx.verify_mode = ssl.CERT_NONE
    return _do_request(fallback_ctx)


def parse_wp_posts(json_text: str, source_name: str, extra_hint: str = "") -> list[dict[str, Any]]:
    cleaned = json_text.strip()
    if not cleaned:
        return []
    data = json.loads(cleaned)
    if not isinstance(data, list):
        return []

    items: list[dict[str, Any]] = []
    for post in data:
        if not isinstance(post, dict):
            continue
        link = str(post.get("link") or "").strip()
        if not is_safe_http_url(link):
            continue
        title_obj = post.get("title") or {}
        excerpt_obj = post.get("excerpt") or {}
        title = strip_html(title_obj.get("rendered", "") if isinstance(title_obj, dict) else str(title_obj))
        if not title:
            continue
        summary = clean_summary(excerpt_obj.get("rendered", "") if isinstance(excerpt_obj, dict) else str(excerpt_obj))
        published_at = parse_any_date_to_iso(post.get("date") or post.get("date_gmt") or "")
        deadline = extract_deadline_from_text(f"{title} {summary}")
        status = ""
        if deadline:
            today_iso = datetime.date.today().isoformat()
            status = "Vigente" if deadline >= today_iso else "Encerrado"

        items.append(
            {
                "id": stable_item_id(link),
                "title": title,
                "summary": summary,
                "url": link,
                "publishedAt": published_at,
                "status": status,
                "deadline": deadline,
                "source": source_name,
                "sources": [source_name],
                "tags": infer_tags(title, summary, source_name, extra_hint),
            }
        )
    return items


def parse_rss_feed(xml_text: str, source_name: str, extra_hint: str = "") -> list[dict[str, Any]]:
    cleaned = xml_text.strip()
    # Remove eventual lixo antes da declaração XML
    xml_start = cleaned.find("<?xml")
    if xml_start > 0:
        cleaned = cleaned[xml_start:]
    elif xml_start == -1:
        rss_start = cleaned.find("<rss")
        if rss_start > 0:
            cleaned = cleaned[rss_start:]

    root = ET.fromstring(cleaned)
    items: list[dict[str, Any]] = []

    for node in root.findall(".//item")[:25]:
        title = strip_html(node.findtext("title") or "")
        link = (node.findtext("link") or "").strip()
        if not title or not is_safe_http_url(link):
            continue
        desc = clean_summary(node.findtext("description") or "")
        pub_date = parse_any_date_to_iso(node.findtext("pubDate") or "")
        cats = " ".join(strip_html(c.text or "") for c in node.findall("category"))
        deadline = extract_deadline_from_text(f"{title} {desc}")
        status = ""
        if deadline:
            today_iso = datetime.date.today().isoformat()
            status = "Vigente" if deadline >= today_iso else "Encerrado"

        items.append(
            {
                "id": stable_item_id(link),
                "title": title,
                "summary": desc,
                "url": link,
                "publishedAt": pub_date,
                "status": status,
                "deadline": deadline,
                "source": source_name,
                "sources": [source_name],
                "tags": infer_tags(title, desc, source_name, f"{extra_hint} {cats}"),
            }
        )
    return items


def parse_todos_editais_html(html_text: str) -> list[dict[str, Any]]:
    """Extrai os cards estruturados de https://portal.ufrrj.br/todos-editais/."""
    parts = re.split(r'(?=<div[^>]+class="[^"]*card-edital-item[^"]*")', html_text)
    items: list[dict[str, Any]] = []

    # Limita a leitura aos primeiros 90 cards (página já ordena vigentes/mais recentes primeiro)
    for chunk in parts[1:95]:
        status_match = re.search(r'data-status="([^"]+)"', chunk)
        raw_status = (status_match.group(1) if status_match else "").strip().upper()
        if raw_status == "VIGENTE":
            status = "Vigente"
        elif raw_status == "ENCERRADO":
            status = "Encerrado"
        elif raw_status == "NAO_INICIADO":
            status = "Em breve"
        else:
            status = ""

        href_match = re.search(r'<a[^>]+href="([^"]+)"', chunk)
        link = html.unescape(href_match.group(1)).strip() if href_match else ""
        if not is_safe_http_url(link):
            continue

        title_match = re.search(r'<h6[^>]+gov-title[^>]*>(.*?)</h6>', chunk, re.S)
        if not title_match:
            title_match = re.search(r'<a[^>]+title="([^"]+)"', chunk)
            title = strip_html(title_match.group(1)) if title_match else ""
        else:
            title = strip_html(title_match.group(1))
        if not title:
            continue

        cat_match = re.search(r'<span[^>]+gov-category[^>]*>(.*?)</span>', chunk, re.S)
        gov_cat = strip_html(cat_match.group(1)) if cat_match else ""

        date_match = re.search(r'<span[^>]+gov-date[^>]*>(.*?)</span>', chunk, re.S)
        published_at = parse_br_date_to_iso(strip_html(date_match.group(1))) if date_match else ""

        open_match = re.search(r'Abertura</small>\s*<strong>(.*?)</strong>', chunk, re.S | re.I)
        close_match = re.search(r'Encerramento</small>\s*<strong>(.*?)</strong>', chunk, re.S | re.I)
        countdown_match = re.search(r'<div[^>]+gov-countdown[^>]*>(.*?)</div>', chunk, re.S)

        open_str = strip_html(open_match.group(1)) if open_match else ""
        close_str = strip_html(close_match.group(1)) if close_match else ""
        countdown_str = strip_html(countdown_match.group(1)) if countdown_match else ""

        deadline = parse_br_date_to_iso(close_str)
        if not published_at and open_str:
            published_at = parse_br_date_to_iso(open_str)

        summary_parts = []
        if gov_cat:
            summary_parts.append(f"Setor: {gov_cat.title()}")
        if open_str and close_str:
            summary_parts.append(f"Período: {open_str} a {close_str}")
        elif close_str:
            summary_parts.append(f"Encerramento: {close_str}")
        if countdown_str:
            summary_parts.append(countdown_str)
        summary = " • ".join(summary_parts)

        mapped_source = map_gov_category_to_source(gov_cat)
        sources = ["UFRRJ"] if mapped_source == "UFRRJ" else [mapped_source, "UFRRJ"]
        tags = infer_tags(title, summary, mapped_source, f"{gov_cat} edital")
        if "Editais" not in tags:
            tags.append("Editais")

        items.append(
            {
                "id": stable_item_id(link),
                "title": title,
                "summary": summary,
                "url": link,
                "publishedAt": published_at,
                "status": status,
                "deadline": deadline,
                "source": mapped_source,
                "sources": sources,
                "tags": tags,
            }
        )
    return items


def parse_legacy_postado_html(html_text: str, source_name: str) -> list[dict[str, Any]]:
    """Fallback HTML para páginas clássicas da UFRRJ (PROPPG / PROGRAD editais)."""
    items: list[dict[str, Any]] = []
    # Captura blocos <h5>...<a href="..." title="...">...</a></h5> seguidos por Postado em DD/MM/YYYY
    pattern = re.compile(
        r'<h5[^>]*>.*?<a[^>]*href="([^"]*)"[^>]*>(.*?)</a>.*?</h5>\s*(?:</p>)?\s*'
        r'<h6[^>]*>.*?Postado\s+em\s+(\d{1,2}/\d{1,2}/\d{4}).*?</h6>\s*'
        r'(?:<p[^>]*>(.*?)</p>)?'
        r'(?:.*?data-a2a-url="([^"]+)")?',
        re.S | re.I,
    )
    for m in pattern.finditer(html_text):
        href = html.unescape(m.group(1) or "").strip()
        title = strip_html(m.group(2) or "")
        date_br = m.group(3) or ""
        excerpt = clean_summary(m.group(4) or "")
        a2a_url = html.unescape(m.group(5) or "").strip()

        link = href if is_safe_http_url(href) else (a2a_url if is_safe_http_url(a2a_url) else "")
        if not title or not link:
            continue
        published_at = parse_br_date_to_iso(date_br)
        deadline = extract_deadline_from_text(f"{title} {excerpt}")
        status = ""
        if deadline:
            status = "Vigente" if deadline >= datetime.date.today().isoformat() else "Encerrado"

        items.append(
            {
                "id": stable_item_id(link),
                "title": title,
                "summary": excerpt,
                "url": link,
                "publishedAt": published_at,
                "status": status,
                "deadline": deadline,
                "source": source_name,
                "sources": [source_name],
                "tags": infer_tags(title, excerpt, source_name, "edital"),
            }
        )
        if len(items) >= 25:
            break
    return items


def parse_proaes_cards_html(html_text: str, source_name: str) -> list[dict[str, Any]]:
    """Fallback HTML para cards de notícias da página principal da PROAES."""
    items: list[dict[str, Any]] = []
    articles = re.findall(r'<article[^>]+noticia-card-proreitorias[^>]*>(.*?)</article>', html_text, re.S | re.I)
    for art in articles[:25]:
        href_m = re.search(r'<a[^>]+href="([^"]+)"', art)
        title_m = re.search(r'<h\d[^>]*>(.*?)</h\d>', art, re.S) or re.search(r'title="([^"]+)"', art)
        date_m = re.search(r'(\d{1,2}/\d{1,2}/\d{4})', art)
        link = html.unescape(href_m.group(1)).strip() if href_m else ""
        title = strip_html(title_m.group(1)) if title_m else ""
        if not title or not is_safe_http_url(link):
            continue
        published_at = parse_br_date_to_iso(date_m.group(1)) if date_m else ""
        items.append(
            {
                "id": stable_item_id(link),
                "title": title,
                "summary": "",
                "url": link,
                "publishedAt": published_at,
                "status": "",
                "deadline": "",
                "source": source_name,
                "sources": [source_name],
                "tags": infer_tags(title, "", source_name, "proaes"),
            }
        )
    return items


def parse_generic_links_html(html_text: str, source_name: str) -> list[dict[str, Any]]:
    """Fallback genérico HTML para artigos/listagens caso WP-JSON e RSS falhem."""
    items: list[dict[str, Any]] = []
    for m in re.finditer(r'<h[2345][^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>\s*</h[2345]>', html_text, re.S | re.I):
        link = html.unescape(m.group(1)).strip()
        title = strip_html(m.group(2))
        if not title or len(title) < 12 or not is_safe_http_url(link):
            continue
        items.append(
            {
                "id": stable_item_id(link),
                "title": title,
                "summary": "",
                "url": link,
                "publishedAt": "",
                "status": "",
                "deadline": "",
                "source": source_name,
                "sources": [source_name],
                "tags": infer_tags(title, "", source_name),
            }
        )
        if len(items) >= 20:
            break
    return items


def collect_source(cfg: dict[str, Any]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    source_name = cfg["name"]
    errors: list[str] = []
    collected: list[dict[str, Any]] = []
    method_used = ""

    # 1) Fonte HTML estruturada primária (ex.: todos-editais)
    if cfg.get("html_primary") == "todos_editais":
        try:
            body = fetch_url_text(cfg["url"])
            collected = parse_todos_editais_html(body)
            if collected:
                method_used = "html-structured"
        except Exception as exc:
            errors.append(f"HTML primary: {type(exc).__name__}: {exc}")

        if not collected:
            for wp_url in cfg.get("wp_fallback_urls", []):
                try:
                    body = fetch_url_text(wp_url)
                    parsed = parse_wp_posts(body, source_name, "edital")
                    if parsed:
                        collected.extend(parsed)
                        method_used = "wp-json-fallback"
                except Exception as exc:
                    errors.append(f"WP fallback: {type(exc).__name__}: {exc}")

    # 2) Fontes com WP REST API primário -> RSS -> HTML fallback
    else:
        for wp_url in cfg.get("wp_urls", []):
            try:
                body = fetch_url_text(wp_url)
                parsed = parse_wp_posts(body, source_name)
                if parsed:
                    collected.extend(parsed)
                    method_used = "wp-json"
            except Exception as exc:
                errors.append(f"WP-JSON ({wp_url}): {type(exc).__name__}: {exc}")

        if not collected:
            for rss_url in cfg.get("rss_urls", []):
                try:
                    body = fetch_url_text(rss_url)
                    parsed = parse_rss_feed(body, source_name)
                    if parsed:
                        collected.extend(parsed)
                        method_used = "rss"
                except Exception as exc:
                    errors.append(f"RSS ({rss_url}): {type(exc).__name__}: {exc}")

        if not collected:
            fb_type = cfg.get("html_fallback", "generic_links")
            urls_to_try = [cfg["url"]] + list(cfg.get("extra_urls", []))
            for page_url in urls_to_try:
                try:
                    body = fetch_url_text(page_url)
                    if fb_type == "legacy_postado":
                        parsed = parse_legacy_postado_html(body, source_name)
                    elif fb_type == "proaes_cards":
                        parsed = parse_proaes_cards_html(body, source_name)
                    else:
                        parsed = parse_generic_links_html(body, source_name)
                    if parsed:
                        collected.extend(parsed)
                        method_used = "html-fallback"
                except Exception as exc:
                    errors.append(f"HTML ({page_url}): {type(exc).__name__}: {exc}")

    # Deduplica internamente na fonte para contagem fiel
    seen_local: set[str] = set()
    unique_local: list[dict[str, Any]] = []
    for item in collected:
        key = normalize_url(item["url"])
        if key and key not in seen_local:
            seen_local.add(key)
            unique_local.append(item)

    status_info = {
        "id": cfg["id"],
        "name": source_name,
        "label": cfg["label"],
        "url": cfg["url"],
        "status": "ok" if unique_local else "error",
        "method": method_used or "none",
        "count": len(unique_local),
        "error": None if unique_local else ("; ".join(errors[:2]) if errors else "Nenhum item encontrado"),
    }
    return unique_local, status_info


def load_previous_payload(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def merge_two_items(existing: dict[str, Any], incoming: dict[str, Any], tag_order: dict[str, int]) -> None:
    combined_sources = list(
        dict.fromkeys(
            (existing.get("sources") or [existing.get("source", "UFRRJ")])
            + (incoming.get("sources") or [incoming.get("source", "UFRRJ")])
        )
    )
    combined_sources.sort(key=lambda s: SOURCE_PRIORITY.get(s, 99))
    existing["sources"] = combined_sources
    existing["source"] = combined_sources[0]

    combined_tags = set(existing.get("tags") or []) | set(incoming.get("tags") or [])
    if len(combined_tags) > 1 and "Geral" in combined_tags:
        combined_tags.discard("Geral")
    existing["tags"] = sorted(combined_tags, key=lambda t: tag_order.get(t, 99))

    if len(incoming.get("summary", "")) > len(existing.get("summary", "")):
        existing["summary"] = incoming["summary"]

    # Prefere status explícito ("Vigente" tem prioridade sobre vazio; "Encerrado" sobre vazio)
    inc_status = incoming.get("status", "")
    cur_status = existing.get("status", "")
    if inc_status and (not cur_status or inc_status == "Vigente"):
        existing["status"] = inc_status

    if incoming.get("deadline") and not existing.get("deadline"):
        existing["deadline"] = incoming["deadline"]

    if len(incoming.get("publishedAt", "")) > len(existing.get("publishedAt", "")):
        existing["publishedAt"] = incoming["publishedAt"]
    elif incoming.get("publishedAt", "") > existing.get("publishedAt", ""):
        existing["publishedAt"] = incoming["publishedAt"]

    # Prefere URL amigável sobre slugs temporários ("rascunho-automatico")
    cur_url = existing.get("url", "")
    inc_url = incoming.get("url", "")
    if "rascunho-automatico" in cur_url and inc_url and "rascunho-automatico" not in inc_url:
        existing["url"] = inc_url
        existing["id"] = stable_item_id(inc_url)


def merge_and_deduplicate(all_items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    merged_by_url: dict[str, dict[str, Any]] = {}
    tag_order = {name: idx for idx, (name, _) in enumerate(TAG_RULES)}

    for item in all_items:
        url = item.get("url", "")
        key = normalize_url(url)
        if not key:
            continue

        if key not in merged_by_url:
            copy = dict(item)
            copy["id"] = stable_item_id(key)
            copy["sources"] = list(dict.fromkeys(item.get("sources") or [item.get("source", "UFRRJ")]))
            copy["tags"] = list(dict.fromkeys(item.get("tags") or ["Geral"]))
            merged_by_url[key] = copy
            continue

        merge_two_items(merged_by_url[key], item, tag_order)

    # Deduplicação secundária por título normalizado + data (evita duplicatas de /rascunho-automatico-XX/)
    merged_by_title_day: dict[tuple[str, str], dict[str, Any]] = {}
    for entry in merged_by_url.values():
        t_key = normalize_for_match(entry.get("title", ""))
        d_key = str(entry.get("publishedAt") or "")[:10]
        pair = (t_key, d_key)
        if t_key and pair in merged_by_title_day:
            merge_two_items(merged_by_title_day[pair], entry, tag_order)
        else:
            merged_by_title_day[pair] = entry

    result = list(merged_by_title_day.values())

    def sort_key(entry: dict[str, Any]) -> tuple[str, int, str]:
        pub = str(entry.get("publishedAt") or "")
        sort_date = pub if len(pub) >= 19 else (f"{pub}T00:00:00" if len(pub) == 10 else "0000-00-00T00:00:00")
        is_vigente = 1 if entry.get("status") == "Vigente" else 0
        return (sort_date, is_vigente, entry.get("title", "").lower())

    result.sort(key=sort_key, reverse=True)
    return result[:MAX_ITEMS]


def main() -> int:
    previous_payload = load_previous_payload(OUTPUT_PATH)
    previous_items = (
        previous_payload.get("items")
        if isinstance(previous_payload, dict) and isinstance(previous_payload.get("items"), list)
        else []
    )
    collected_all: list[dict[str, Any]] = []
    sources_meta: list[dict[str, Any]] = []

    print("[UFRRJ News] Iniciando coleta das fontes oficiais...")
    for cfg in SOURCES_CONFIG:
        items, meta = collect_source(cfg)
        if items:
            collected_all.extend(items)
            print(f"  [OK] {meta['name']:15s} ({meta['method']:16s}): {meta['count']} itens")
        else:
            # Preserva itens anteriores da fonte que falhou
            preserved = [
                prev for prev in previous_items
                if prev.get("source") == cfg["name"] or cfg["name"] in (prev.get("sources") or [])
            ]
            if preserved:
                collected_all.extend(preserved)
                meta["status"] = "cached"
                meta["count"] = len(preserved)
                print(f"  [CACHE] {meta['name']:12s}: falha na coleta ({meta['error']}), preservados {len(preserved)} itens anteriores")
            else:
                print(f"  [ERRO] {meta['name']:13s}: {meta['error']}")
        sources_meta.append(meta)

    final_items = merge_and_deduplicate(collected_all)

    # Se todas as fontes falharam completamente e tínhamos cache, preserva o cache inteiro
    if not final_items and previous_items:
        final_items = previous_items[:MAX_ITEMS]
        print("[UFRRJ News] Aviso: todas as fontes falharam; mantendo feed anterior integralmente.")

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    now_brt = now_utc.astimezone(datetime.timezone(datetime.timedelta(hours=-3)))

    prev_meta = previous_payload.get("meta") if isinstance(previous_payload, dict) else {}
    prev_sources = prev_meta.get("sources") if isinstance(prev_meta, dict) else None
    unchanged = (final_items == previous_items) and (sources_meta == prev_sources)

    generated_at = (
        prev_meta.get("generatedAt")
        if unchanged and isinstance(prev_meta, dict) and prev_meta.get("generatedAt")
        else now_brt.isoformat(timespec="seconds")
    )
    generated_at_utc = (
        prev_meta.get("generatedAtUtc")
        if unchanged and isinstance(prev_meta, dict) and prev_meta.get("generatedAtUtc")
        else now_utc.isoformat(timespec="seconds").replace("+00:00", "Z")
    )

    payload = {
        "meta": {
            "generatedAt": generated_at,
            "generatedAtUtc": generated_at_utc,
            "totalItems": len(final_items),
            "sources": sources_meta,
        },
        "items": final_items,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    ok_count = sum(1 for s in sources_meta if s["status"] == "ok")
    print(f"[UFRRJ News] Concluído: {len(final_items)} itens únicos salvos em {OUTPUT_PATH} ({ok_count}/{len(sources_meta)} fontes OK).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
