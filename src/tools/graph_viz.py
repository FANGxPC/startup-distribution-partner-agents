"""Plotly + NetworkX Interactive Distribution Overlap Graph."""

from __future__ import annotations

import math
from typing import Dict, List

import networkx as nx
import plotly.graph_objects as go

from src.schemas import PartnerCandidate, StartupProfile


def build_overlap_graph_figure(
    profile: StartupProfile,
    candidates: List[PartnerCandidate],
) -> go.Figure:
    G = nx.Graph()
    startup_node = f"START:{profile.name}"
    G.add_node(startup_node, label=profile.name, kind="startup")

    comp_nodes: Dict[str, str] = {}
    for comp in profile.competitors:
        c_key = f"COMP:{comp}"
        comp_nodes[comp.lower()] = c_key
        G.add_node(c_key, label=comp, kind="competitor")
        G.add_edge(startup_node, c_key)

    for cand in candidates:
        G.add_node(cand.id, label=cand.name, kind="partner", cand=cand)
        G.add_edge(startup_node, cand.id)
        for overlap in cand.competitor_overlap:
            c_key = comp_nodes.get(overlap.lower())
            if c_key:
                G.add_edge(c_key, cand.id)

    # Deterministic concentric layout for clarity
    pos: Dict[str, tuple[float, float]] = {startup_node: (0.0, 0.0)}
    comp_list = list(comp_nodes.values())
    for idx, c_key in enumerate(comp_list):
        angle = (2 * math.pi * idx) / max(1, len(comp_list))
        pos[c_key] = (0.95 * math.cos(angle), 0.95 * math.sin(angle))

    total_p = max(1, len(candidates))
    for idx, cand in enumerate(candidates):
        angle = (2 * math.pi * idx) / total_p + 0.25
        radius = 2.15 if cand.status not in ("killed_inactive", "killed_unreachable", "killed_critic") else 2.55
        pos[cand.id] = (radius * math.cos(angle), radius * math.sin(angle))

    edge_x, edge_y = [], []
    for u, v in G.edges():
        x0, y0 = pos[u]
        x1, y1 = pos[v]
        edge_x.extend([x0, x1, None])
        edge_y.extend([y0, y1, None])

    edge_trace = go.Scatter(
        x=edge_x,
        y=edge_y,
        line=dict(width=1.1, color="rgba(148, 163, 184, 0.35)"),
        hoverinfo="none",
        mode="lines",
    )

    node_x, node_y, node_text, node_hover, node_color, node_size = [], [], [], [], [], []
    for n, attrs in G.nodes(data=True):
        x, y = pos[n]
        node_x.append(x)
        node_y.append(y)
        kind = attrs.get("kind")
        if kind == "startup":
            node_text.append(attrs["label"])
            node_hover.append(f"<b>{attrs['label']}</b><br>Your Startup")
            node_color.append("#38bdf8")
            node_size.append(28)
        elif kind == "competitor":
            node_text.append(f"Comp: {attrs['label']}")
            node_hover.append(f"<b>{attrs['label']}</b><br>Tracked Competitor")
            node_color.append("#a855f7")
            node_size.append(22)
        else:
            cand: PartnerCandidate = attrs["cand"]
            short_name = cand.name[:22] + ("…" if len(cand.name) > 22 else "")
            node_text.append(short_name)
            if cand.status in ("killed_inactive", "killed_unreachable", "killed_critic", "rejected_human"):
                color = "#ef4444"
                badge = f"Killed: {cand.kill_reason}"
            elif cand.competitor_overlap or cand.status == "approved":
                color = "#22c55e"
                badge = f"Verified Overlap ({len(cand.competitor_overlap)} competitors)"
            else:
                color = "#f59e0b"
                badge = f"Adjacent Fit ({cand.posts_per_month}/mo)"
            node_color.append(color)
            node_size.append(16 if cand.status.startswith("killed") else 20)
            days_txt = f"{cand.days_inactive}d ago" if cand.days_inactive is not None else "unknown"
            reach_txt = f"{cand.estimated_reach:,}" if cand.estimated_reach else "unknown"
            node_hover.append(
                f"<b>{cand.name}</b><br>Type: {cand.channel_type}<br>"
                f"Last Post: {days_txt}<br>Reach: {reach_txt}<br>{badge}"
            )

    node_trace = go.Scatter(
        x=node_x,
        y=node_y,
        mode="markers+text",
        text=node_text,
        textposition="top center",
        textfont=dict(size=10, color="#e2e8f0"),
        hovertext=node_hover,
        hoverinfo="text",
        marker=dict(
            color=node_color,
            size=node_size,
            line=dict(width=1.5, color="#0f172a"),
        ),
    )

    fig = go.Figure(
        data=[edge_trace, node_trace],
        layout=go.Layout(
            title=dict(
                text="Competitor-to-Partner Distribution Overlap Map (Green = Overlap/Approved · Amber = Review · Red = Killed)",
                font=dict(size=14, color="#f8fafc"),
            ),
            showlegend=False,
            hovermode="closest",
            margin=dict(b=10, l=10, r=10, t=42),
            paper_bgcolor="#0f172a",
            plot_bgcolor="#0f172a",
            xaxis=dict(showgrid=False, zeroline=False, showticklabels=False),
            yaxis=dict(showgrid=False, zeroline=False, showticklabels=False),
            height=520,
        ),
    )
    return fig

