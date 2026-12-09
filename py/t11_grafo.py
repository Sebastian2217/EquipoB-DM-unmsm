"""T11 · Grafo de correlación entre activos.

Nodos: 26 activos. Arista si la correlación es >= 0,5. Se miden grado, fuerza
(suma de correlaciones), intermediación y comunidades. La referencia ingenua es
el grafo completo, donde todos los nodos son igualmente centrales.
"""
from __future__ import annotations

import sys

import networkx as nx
import numpy as np

from comun import T15, escribir_json, matriz_correlacion

UMBRAL = 0.5


def hhi(valores):
    v = np.asarray(valores, dtype=float)
    s = v.sum()
    return float(np.sum((v / s) ** 2)) if s else None


def main() -> int:
    tickers, corr, _ = matriz_correlacion(True)
    G = nx.Graph()
    G.add_nodes_from(tickers)
    for i, a in enumerate(tickers):
        for j in range(i + 1, len(tickers)):
            c = float(corr[i, j])
            if c >= UMBRAL:
                G.add_edge(a, tickers[j], weight=c)
    grado = dict(G.degree())
    fuerza = {n: float(sum(d["weight"] for _, _, d in G.edges(n, data=True))) for n in G.nodes}
    inter = nx.betweenness_centrality(G, normalized=True) if G.number_of_edges() else {n: 0.0 for n in G.nodes}
    comunidades = []
    if G.number_of_edges():
        for com in nx.algorithms.community.greedy_modularity_communities(G, weight="weight"):
            comunidades.append(sorted(com))
        comunidades.sort(key=lambda g: (-len(g), g[0]))
    completo = nx.complete_graph(tickers)
    inter_completo = nx.betweenness_centrality(completo, normalized=True)
    salida = {
        "fecha": "2026-12-08",
        "modo": "real",
        "descripcion": "Grafo de correlación con aristas para correlación >= 0,50.",
        "metodo": {"umbral": UMBRAL, "peso": "correlación", "centralidad": "intermediación normalizada",
                   "comunidades": "modularidad greedy con pesos"},
        "nodos": [{"ticker": n, "grado": int(grado[n]), "fuerza": round(fuerza[n], 6),
                   "intermediacion": round(float(inter[n]), 6)} for n in sorted(G.nodes)],
        "aristas": [{"a": a, "b": b, "correlacion": round(float(d["weight"]), 6)}
                    for a, b, d in sorted(G.edges(data=True), key=lambda x: -x[2]["weight"])],
        "comunidades": comunidades,
        "resumen": {
            "nodos": G.number_of_nodes(), "aristas": G.number_of_edges(),
            "densidad": round(float(nx.density(G)), 6),
            "grado_medio": round(float(np.mean(list(grado.values()))), 4),
            "hhi_intermediacion": hhi(list(inter.values())),
            "nodo_mas_central": max(inter, key=inter.get) if inter else None,
            "top_intermediacion": sorted(inter.items(), key=lambda kv: -kv[1])[:5],
        },
        "referencia_ingenuas": {
            "grafo_completo": {"aristas": completo.number_of_edges(),
                               "hhi_intermediacion": hhi(list(inter_completo.values())),
                               "lectura": "sin estructura, la intermediación se reparte por igual (HHI = 1/n)"},
            "umbral_alternativo": {
                "0.3": int(np.sum(np.triu(corr, 1) >= 0.3)),
                "0.5": int(np.sum(np.triu(corr, 1) >= 0.5)),
                "0.7": int(np.sum(np.triu(corr, 1) >= 0.7)),
            },
        },
        "lectura": [
            "Una correlación alta no implica causalidad ni una comunidad económica real.",
            "La intermediación en un grafo denso se reparte; un HHI bajo indica que no hay un único puente.",
            "El umbral cambia el número de aristas: se reporta la sensibilidad para no fijar una sola foto.",
        ],
    }
    escribir_json(T15 / "16_grafo_correlacion.json", salida)
    print(f"T11: {G.number_of_nodes()} nodos, {G.number_of_edges()} aristas, "
          f"{len(comunidades)} comunidades, central={salida['resumen']['nodo_mas_central']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
