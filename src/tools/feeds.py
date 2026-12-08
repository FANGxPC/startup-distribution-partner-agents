"""Live public feed & API ingestion (zero mock/static data; real HTTP caching only)."""

from __future__ import annotations

import hashlib
import json
import os
import re
from typing import Dict, List, Optional, Tuple
from urllib.parse import urljoin, urlparse

import feedparser
import httpx
from bs4 import BeautifulSoup

from src.config import HTTP_TIMEOUT_SECONDS
from src.db import ReachBridgeDB
from src.schemas import ChannelType, EvidenceItem, PartnerCandidate, utc_now_iso

USER_AGENT = "ReachBridgeBot/1.0 (+https://github.com/reachbridge-hackathon; public-rss-research)"


def make_candidate_id(channel_type: str, identifier: str) -> str:
    digest = hashlib.sha256(f"{channel_type}:{identifier.lower().strip()}".encode("utf-8")).hexdigest()[:12]
    return f"{channel_type}_{digest}"


def clean_html_text(raw_html: str, max_len: int = 1200) -> str:
    if not raw_html:
        return ""
    soup = BeautifulSoup(raw_html, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()
    return text[:max_len]


def fetch_url_with_meta(
    url: str,
    db: ReachBridgeDB,
    client: httpx.Client,
    use_cache: bool = True,
) -> Tuple[int, str, str, str]:
    """Fetch a URL using genuine HTTP requests, returning (status, body, source_label, fetched_at_iso)."""
    if not url or not url.startswith(("http://", "https://")):
        return 0, "", "invalid_url", utc_now_iso()

    if use_cache:
        cached = db.get_http_cache_with_meta(url)
        if cached is not None:
            status_code, body, cached_at_iso = cached
            return (
                status_code,
                body,
                "cached_live" if 200 <= status_code < 400 else f"cached_http_{status_code}",
                cached_at_iso,
            )

    now_iso = utc_now_iso()
    try:
        resp = client.get(url, follow_redirects=True, timeout=HTTP_TIMEOUT_SECONDS)
        body = resp.text or ""
        if resp.status_code < 500:
            db.set_http_cache(url, resp.status_code, body)
        status_label = "live_ok" if 200 <= resp.status_code < 400 else f"http_{resp.status_code}"
        return resp.status_code, body, status_label, now_iso
    except httpx.TimeoutException:
        return 0, "", "timeout", now_iso
    except httpx.HTTPError as exc:
        return 0, "", f"http_error:{type(exc).__name__}", now_iso


def fetch_url_live_or_cached(
    url: str,
    db: ReachBridgeDB,
    client: httpx.Client,
    use_cache: bool = True,
) -> Tuple[int, str, str]:
    """Fetch a URL using genuine HTTP requests, caching only real responses."""
    status_code, body, label, _ = fetch_url_with_meta(url, db, client, use_cache=use_cache)
    return status_code, body, label


def parse_rss_entries(
    feed_xml: str,
    feed_url: str,
    http_status: int,
    max_items: int = 5,
    fetched_at: str = "",
    fetch_source: str = "live_ok",
) -> List[EvidenceItem]:
    parsed = feedparser.parse(feed_xml)
    ts = fetched_at or utc_now_iso()
    items: List[EvidenceItem] = []
    for entry in parsed.entries[:max_items]:
        title = str(entry.get("title", "")).strip()
        link = str(entry.get("link", "") or feed_url).strip()
        pub = str(
            entry.get("published", "")
            or entry.get("updated", "")
            or entry.get("pubDate", "")
        ).strip()
        raw_desc = str(
            entry.get("summary", "")
            or entry.get("description", "")
            or (entry.get("content", [{}])[0].get("value", "") if entry.get("content") else "")
        )
        excerpt = clean_html_text(raw_desc, max_len=1000)
        if title:
            items.append(
                EvidenceItem(
                    source_url=link,
                    title=title,
                    published_at=pub,
                    fetched_at=ts,
                    fetch_source=fetch_source,
                    raw_excerpt=excerpt or title,
                    http_status=http_status,
                )
            )
    return items


def discover_podcasts_itunes(
    queries: List[str],
    db: ReachBridgeDB,
    client: httpx.Client,
    limit_per_query: int = 5,
) -> List[PartnerCandidate]:
    """Query Apple iTunes Search API (free, unauthenticated) and parse real RSS feeds."""
    seen_feeds: set[str] = set()
    results: List[PartnerCandidate] = []

    for q in queries[:4]:
        api_url = str(
            httpx.URL(
                "https://itunes.apple.com/search",
                params={"term": q, "entity": "podcast", "limit": str(limit_per_query)},
            )
        )
        status_code, body, fetch_label = fetch_url_live_or_cached(api_url, db, client)
        if status_code != 200 or not body:
            continue
        try:
            payload = json.loads(body)
        except json.JSONDecodeError:
            continue

        for pod in payload.get("results", []):
            feed_url = str(pod.get("feedUrl", "")).strip()
            name = str(pod.get("collectionName", "")).strip()
            homepage = str(pod.get("collectionViewUrl", "")).strip()
            if not feed_url or not name or feed_url in seen_feeds:
                continue
            seen_feeds.add(feed_url)

            rss_status, rss_xml, rss_label, rss_fetched_at = fetch_url_with_meta(feed_url, db, client)
            evidence = (
                parse_rss_entries(rss_xml, feed_url, rss_status, fetched_at=rss_fetched_at, fetch_source=rss_label)
                if rss_status == 200
                else []
            )
            cand_status = "discovered" if evidence else "killed_unreachable"
            kill_reason = "" if evidence else f"RSS unreachable or empty ({rss_label})"

            results.append(
                PartnerCandidate(
                    id=make_candidate_id("podcast", feed_url),
                    name=name,
                    channel_type="podcast",
                    feed_url=feed_url,
                    homepage_url=homepage or feed_url,
                    fetch_status=rss_label,
                    http_status=rss_status,
                    status=cand_status,
                    kill_reason=kill_reason,
                    evidence_items=evidence,
                )
            )
    return results


def _find_rss_url_from_html(base_url: str, html_text: str) -> Optional[str]:
    soup = BeautifulSoup(html_text, "html.parser")
    for link in soup.find_all("link", rel=True):
        rels = [r.lower() for r in (link.get("rel") or [])]
        ltype = str(link.get("type", "")).lower()
        href = str(link.get("href", "")).strip()
        if "alternate" in rels and ("rss" in ltype or "atom" in ltype or "xml" in ltype) and href:
            return urljoin(base_url, href)
    parsed = urlparse(base_url)
    if "substack.com" in parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}/feed"
    return None


def _ddgs_search(query: str, max_results: int = 5) -> List[Dict[str, str]]:
    try:
        from ddgs import DDGS

        with DDGS() as ddgs:
            raw = list(ddgs.text(query, max_results=max_results))
            return [
                {
                    "title": str(r.get("title", "")),
                    "href": str(r.get("href", "") or r.get("link", "")),
                    "body": str(r.get("body", "") or r.get("snippet", "")),
                }
                for r in raw
                if r.get("href") or r.get("link")
            ]
    except Exception:
        return []


def discover_newsletters_and_blogs(
    queries: List[str],
    db: ReachBridgeDB,
    client: httpx.Client,
    limit_per_query: int = 4,
) -> List[PartnerCandidate]:
    """Discover real newsletters/blogs via DuckDuckGo and verify live RSS or HTML feeds."""
    seen_domains: set[str] = set()
    results: List[PartnerCandidate] = []

    for q in queries[:4]:
        hits = _ddgs_search(q, max_results=limit_per_query)
        for hit in hits:
            href = hit["href"].strip()
            parsed = urlparse(href)
            if not parsed.netloc or parsed.netloc in seen_domains:
                continue
            if any(skip in parsed.netloc for skip in ("youtube.com", "youtu.be", "linkedin.com", "facebook.com", "twitter.com", "x.com", "reddit.com")):
                continue
            seen_domains.add(parsed.netloc)
            root_url = f"{parsed.scheme}://{parsed.netloc}"

            status_code, html_body, fetch_label = fetch_url_live_or_cached(root_url, db, client)
            if status_code < 200 or status_code >= 400 or not html_body:
                # Try the exact hit URL if root returned 403/404
                status_code, html_body, fetch_label = fetch_url_live_or_cached(href, db, client)

            if status_code < 200 or status_code >= 400 or not html_body:
                results.append(
                    PartnerCandidate(
                        id=make_candidate_id("newsletter", root_url),
                        name=hit["title"][:80] or parsed.netloc,
                        channel_type="newsletter",
                        homepage_url=root_url,
                        fetch_status=fetch_label,
                        http_status=status_code,
                        status="killed_unreachable",
                        kill_reason=f"Site fetch failed ({fetch_label})",
                    )
                )
                continue

            soup = BeautifulSoup(html_body, "html.parser")
            page_title = (soup.title.string.strip() if soup.title and soup.title.string else parsed.netloc)[:90]
            rss_url = _find_rss_url_from_html(root_url, html_body)
            evidence: List[EvidenceItem] = []

            if rss_url:
                rss_status, rss_xml, rss_label, rss_fetched_at = fetch_url_with_meta(rss_url, db, client)
                if rss_status == 200 and rss_xml:
                    evidence = parse_rss_entries(rss_xml, rss_url, rss_status, fetched_at=rss_fetched_at, fetch_source=rss_label)

            if not evidence:
                # Fallback to parsing the specific article page metadata if no RSS feed is exposed
                art_status, art_html, art_label, art_fetched_at = fetch_url_with_meta(href, db, client)
                if art_status == 200 and art_html:
                    art_soup = BeautifulSoup(art_html, "html.parser")
                    pub_meta = art_soup.find("meta", {"property": "article:published_time"}) or art_soup.find("time")
                    pub_at = ""
                    if pub_meta:
                        pub_at = str(pub_meta.get("content") or pub_meta.get("datetime") or pub_meta.get_text(strip=True))
                    art_title = (art_soup.title.string.strip() if art_soup.title and art_soup.title.string else hit["title"])[:140]
                    excerpt = clean_html_text(art_html, max_len=1000)
                    if art_title and excerpt:
                        evidence.append(
                            EvidenceItem(
                                source_url=href,
                                title=art_title,
                                published_at=pub_at,
                                fetched_at=art_fetched_at,
                                fetch_source=art_label,
                                raw_excerpt=excerpt,
                                http_status=art_status,
                            )
                        )

            results.append(
                PartnerCandidate(
                    id=make_candidate_id("newsletter", root_url),
                    name=page_title,
                    channel_type="newsletter",
                    feed_url=rss_url or "",
                    homepage_url=root_url,
                    fetch_status=fetch_label,
                    http_status=status_code,
                    status="discovered" if evidence else "killed_unreachable",
                    kill_reason="" if evidence else "No verifiable articles or RSS entries extracted",
                    evidence_items=evidence,
                )
            )
    return results


def discover_youtube_creators(
    queries: List[str],
    db: ReachBridgeDB,
    client: httpx.Client,
    limit_per_query: int = 3,
) -> List[PartnerCandidate]:
    """Find YouTube channels via search and read their free public Atom RSS feed."""
    seen_channels: set[str] = set()
    results: List[PartnerCandidate] = []

    for q in queries[:3]:
        hits = _ddgs_search(f"site:youtube.com {q}", max_results=limit_per_query)
        for hit in hits:
            href = hit["href"].strip()
            status_code, html_body, fetch_label = fetch_url_live_or_cached(href, db, client)
            if status_code != 200 or not html_body:
                continue

            m = re.search(r'"externalId":"(UC[a-zA-Z0-9_-]{20,})"', html_body) or re.search(
                r'channel_id=(UC[a-zA-Z0-9_-]{20,})', html_body
            )
            if not m:
                continue
            channel_id = m.group(1)
            if channel_id in seen_channels:
                continue
            seen_channels.add(channel_id)

            atom_url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
            rss_status, rss_xml, rss_label = fetch_url_live_or_cached(atom_url, db, client)
            if rss_status != 200 or not rss_xml:
                continue

            parsed = feedparser.parse(rss_xml)
            channel_name = str(parsed.feed.get("title", "")).strip() or f"YouTube Channel {channel_id}"
            channel_link = f"https://www.youtube.com/channel/{channel_id}"
            evidence = parse_rss_entries(rss_xml, atom_url, rss_status)

            results.append(
                PartnerCandidate(
                    id=make_candidate_id("youtube", channel_id),
                    name=channel_name,
                    channel_type="youtube",
                    feed_url=atom_url,
                    homepage_url=channel_link,
                    fetch_status=rss_label,
                    http_status=rss_status,
                    status="discovered" if evidence else "killed_unreachable",
                    kill_reason="" if evidence else "YouTube Atom feed empty",
                    evidence_items=evidence,
                )
            )
    return results


def discover_saas_github_partners(
    queries: List[str],
    db: ReachBridgeDB,
    client: httpx.Client,
    competitors: List[str],
    limit_per_query: int = 4,
) -> List[PartnerCandidate]:
    """Discover complementary tools/projects via GitHub public REST API."""
    seen_repos: set[str] = set()
    results: List[PartnerCandidate] = []
    comp_lower = {c.lower() for c in competitors}
    headers = {"Accept": "application/vnd.github+json", "User-Agent": USER_AGENT}
    gh_token = os.getenv("GITHUB_TOKEN", "").strip()
    if gh_token:
        headers["Authorization"] = f"Bearer {gh_token}"

    for q in queries[:2]:
        api_url = str(
            httpx.URL(
                "https://api.github.com/search/repositories",
                params={"q": f"{q} stars:>25", "sort": "stars", "order": "desc", "per_page": str(limit_per_query)},
            )
        )
        cached = db.get_http_cache(api_url)
        if cached:
            status_code, body = cached
        else:
            try:
                resp = client.get(api_url, headers=headers, timeout=HTTP_TIMEOUT_SECONDS)
                status_code, body = resp.status_code, resp.text or ""
                if status_code < 500:
                    db.set_http_cache(api_url, status_code, body)
            except httpx.HTTPError:
                continue

        if status_code != 200 or not body:
            continue
        try:
            items = json.loads(body).get("items", [])
        except json.JSONDecodeError:
            continue

        for repo in items:
            full_name = str(repo.get("full_name", "")).strip()
            repo_name = str(repo.get("name", "")).strip()
            if not full_name or full_name in seen_repos:
                continue
            if repo_name.lower() in comp_lower:
                continue  # Do not pitch direct competitors as partners
            seen_repos.add(full_name)

            html_url = str(repo.get("html_url", "")).strip()
            homepage = str(repo.get("homepage", "") or html_url).strip()
            desc = str(repo.get("description", "") or "").strip()
            pushed_at = str(repo.get("pushed_at", "")).strip()

            evidence = [
                EvidenceItem(
                    source_url=html_url,
                    title=f"{full_name} ({repo.get('stargazers_count', 0)} stars)",
                    published_at=pushed_at,
                    raw_excerpt=desc or full_name,
                    http_status=200,
                )
            ]
            results.append(
                PartnerCandidate(
                    id=make_candidate_id("saas_partner", full_name),
                    name=full_name,
                    channel_type="saas_partner",
                    feed_url=f"https://github.com/{full_name}/releases.atom",
                    homepage_url=homepage if homepage.startswith("http") else html_url,
                    submission_url=html_url,
                    fetch_status="live_ok",
                    http_status=200,
                    status="discovered",
                    evidence_items=evidence,
                )
            )
    return results


def discover_hn_newsletter_blogs(
    competitors: List[str],
    niche_keywords: List[str],
    db: ReachBridgeDB,
    client: httpx.Client,
) -> List[PartnerCandidate]:
    """Query free HN Algolia API for recent articles mentioning competitors/niche and check their source blogs."""
    results: List[PartnerCandidate] = []
    seen_domains: set[str] = set()
    terms = competitors[:2] + niche_keywords[:1]

    for term in terms:
        api_url = str(
            httpx.URL(
                "https://hn.algolia.com/api/v1/search_by_date",
                params={"query": term, "tags": "story", "hitsPerPage": "5"},
            )
        )
        status_code, body, _ = fetch_url_live_or_cached(api_url, db, client)
        if status_code != 200 or not body:
            continue
        try:
            hits = json.loads(body).get("hits", [])
        except json.JSONDecodeError:
            continue

        for h in hits:
            url = str(h.get("url", "") or "").strip()
            title = str(h.get("title", "") or "").strip()
            created_at = str(h.get("created_at", "") or "").strip()
            if not url or not title:
                continue
            parsed = urlparse(url)
            if not parsed.netloc or parsed.netloc in seen_domains:
                continue
            if any(skip in parsed.netloc for skip in ("github.com", "youtube.com", "twitter.com", "x.com", "ycombinator.com")):
                continue
            seen_domains.add(parsed.netloc)
            root_url = f"{parsed.scheme}://{parsed.netloc}"

            art_status, art_html, art_label, art_fetched_at = fetch_url_with_meta(url, db, client)
            if art_status < 200 or art_status >= 400 or not art_html:
                continue

            excerpt = clean_html_text(art_html, max_len=1000)
            results.append(
                PartnerCandidate(
                    id=make_candidate_id("newsletter", root_url),
                    name=parsed.netloc,
                    channel_type="newsletter",
                    homepage_url=root_url,
                    fetch_status=art_label,
                    http_status=art_status,
                    status="discovered",
                    evidence_items=[
                        EvidenceItem(
                            source_url=url,
                            title=title,
                            published_at=created_at,
                            fetched_at=art_fetched_at,
                            fetch_source=art_label,
                            raw_excerpt=excerpt or title,
                            http_status=art_status,
                        )
                    ],
                )
            )
    return results

