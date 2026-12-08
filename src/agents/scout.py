"""Scout Agent: Generates reverse-competitor search queries and runs live public feed discovery."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from typing import List

import httpx

from src.db import ReachBridgeDB
from src.llm_router import FreeLLMRouter
from src.schemas import PartnerCandidate, ScoutQueries, StartupProfile
from src.tools.feeds import (
    USER_AGENT,
    discover_hn_newsletter_blogs,
    discover_newsletters_and_blogs,
    discover_podcasts_itunes,
    discover_saas_github_partners,
    discover_youtube_creators,
)


def run_scout(
    profile: StartupProfile,
    router: FreeLLMRouter,
    db: ReachBridgeDB,
    run_id: str,
) -> List[PartnerCandidate]:
    comp_str = ", ".join(profile.competitors) if profile.competitors else "none listed"
    kw_str = ", ".join(profile.niche_keywords) if profile.niche_keywords else profile.target_icp

    sys_prompt = (
        "You are a startup distribution scout. Generate concise search queries to discover "
        "active podcasts, newsletters/blogs, and complementary tools where the startup's buyers already hang out, "
        "prioritizing channels that have covered or reviewed the listed competitors."
    )
    user_prompt = (
        f"Startup: {profile.name}\n"
        f"One-liner: {profile.one_liner}\n"
        f"Target ICP: {profile.target_icp}\n"
        f"Niche keywords: {kw_str}\n"
        f"Competitors to reverse-engineer: {comp_str}\n"
        "Return 2-4 podcast_queries, 2-4 web_queries (for newsletters/blogs/YouTube), and 1-2 github_queries."
    )

    queries, _, _ = router.call_structured(
        role="scout",
        system_prompt=sys_prompt,
        user_prompt=user_prompt,
        schema_cls=ScoutQueries,
        run_id=run_id,
        node_name="scout_queries",
    )

    with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
        with ThreadPoolExecutor(max_workers=5) as pool:
            f_pod = pool.submit(discover_podcasts_itunes, queries.podcast_queries, db, client, 4)
            f_web = pool.submit(discover_newsletters_and_blogs, queries.web_queries, db, client, 3)
            f_yt = pool.submit(discover_youtube_creators, queries.web_queries, db, client, 3)
            f_gh = pool.submit(
                discover_saas_github_partners,
                queries.github_queries,
                db,
                client,
                profile.competitors,
                4,
            )
            f_hn = pool.submit(
                discover_hn_newsletter_blogs,
                profile.competitors,
                profile.niche_keywords,
                db,
                client,
            )

            all_candidates: List[PartnerCandidate] = []
            for fut in (f_pod, f_web, f_yt, f_gh, f_hn):
                try:
                    all_candidates.extend(fut.result())
                except Exception:
                    continue

    return all_candidates

