"""T9 · Clustering jerárquico de activos por distancia de correlación.

Referencia ingenua: agrupar por el grupo declarado en 01_universo_tickers.json
(sector/tesis) y comparar la silueta; además, 1 000 agrupaciones aleatorias con
los mismos tamaños de grupo. El corte base es 0,5 y se prueba 0,3/0,5/0,7.
"""
from __future__ import annotations

import sys

import numpy as np
from scipy.cluster.hierarchy import cophenet, fcluster, leaves_list, linkage
from scipy.spatial.distance import squareform
from sklearn.metrics import silhouette_score

from comun import REAL, SEMILLA, T15, escribir_json, leer_json, matriz_correlacion, universo

CORTE = 0.5
CORTES = [0.3, 0.5, 0.7]


def grupos_de(Z, corte, etiquetas):
    lab = fcluster(Z, t=corte, criterion="distance")
    grupos = {}
    for etiqueta, tk in zip(lab, etiquetas):
        grupos.setdefault(int(etiqueta), []).append(tk)
    return sorted([sorted(g) for g in grupos.values()], key=lambda g: (-len(g), g[0]))


def metricas(distancias, etiquetas, grupos):
    tamanos = np.array([len(g) for g in grupos], dtype=float)
    pesos = tamanos / tamanos.sum()

    def etiqueta_de(tk):
        for i, g in enumerate(grupos):
            if tk in g:
                return i
        return -1

    lab = np.array([etiqueta_de(tk) for tk in etiquetas])
    sil = None
    if 1 < len(grupos) < len(etiquetas):
        sil = float(silhouette_score(distancias, lab, metric="precomputed"))
    return {
        "grupos": len(grupos), "tamanos": [int(x) for x in tamanos],
        "ENC": float(1.0 / np.sum(pesos ** 2)),
        "peso_mayor_grupo": float(pesos.max()),
        "peso_2_mayores": float(np.sort(pesos)[-2:].sum()),
        "silueta": sil,
    }


def main() -> int:
    tickers, corr, _ = matriz_correlacion(True)
    dist = np.clip(1.0 - corr, 0.0, 2.0)
    np.fill_diagonal(dist, 0.0)
    condensada = squareform(dist, checks=False)
    Z = linkage(condensada, method="average")
    cof, _ = cophenet(Z, condensada)

    grupos = grupos_de(Z, CORTE, tickers)
    met = metricas(dist, tickers, grupos)
    met["cofenetica"] = float(cof)

    sens = []
    for corte in CORTES:
        g = grupos_de(Z, corte, tickers)
        m = metricas(dist, tickers, g)
        sens.append({"corte": corte, "grupos": m["grupos"], "ENC": round(m["ENC"], 4),
                     "peso_mayor_grupo": round(m["peso_mayor_grupo"], 4), "silueta": m["silueta"],
                     "detalle": g})

    # Referencia ingenua 1: grupos declarados del universo (sector/tesis).
    uni = universo(True)
    por_grupo = {}
    for a in uni:
        por_grupo.setdefault(a["grupo"], []).append(a["ticker"])
    grupos_ingenuos = sorted([sorted(g) for g in por_grupo.values()], key=lambda g: (-len(g), g[0]))
    ref_sector = metricas(dist, tickers, grupos_ingenuos)

    # Referencia ingenua 2: mismos tamaños de grupo, etiquetas al azar.
    rng = np.random.default_rng(SEMILLA)
    tamanos = [len(g) for g in grupos]
    sil_azar = []
    for _ in range(1000):
        lab = np.repeat(np.arange(len(tamanos)), tamanos)
        rng.shuffle(lab)
        if len(set(lab)) > 1:
            sil_azar.append(float(silhouette_score(dist, lab, metric="precomputed")))
    p_valor = float(np.mean(np.asarray(sil_azar) >= met["silueta"])) if sil_azar and met["silueta"] is not None else None

    salida = {
        "fecha": "2026-12-08",
        "modo": "real",
        "descripcion": "Clustering jerárquico de los 26 activos por distancia 1 - correlación (enlace promedio).",
        "metodo": {"distancia": "1 - correlación", "enlace": "average", "corte": CORTE,
                   "cortes_probados": CORTES, "semilla": SEMILLA},
        "tickers": tickers,
        "matriz_distancias": [[round(float(x), 6) for x in fila] for fila in dist],
        "dendrograma": {"orden": [tickers[i] for i in leaves_list(Z)],
                        "merge": [[int(a), int(b), round(float(c), 6), int(d)] for a, b, c, d in Z]},
        "grupos": grupos,
        "metricas": {k: (round(v, 6) if isinstance(v, float) else v) for k, v in met.items()},
        "sensibilidad_corte": sens,
        "referencia_ingenuas": {
            "sector_declarado": {"grupos": grupos_ingenuos, "metricas": ref_sector},
            "aleatoria_mismos_tamanos": {"repeticiones": len(sil_azar),
                                         "silueta_media": float(np.mean(sil_azar)) if sil_azar else None,
                                         "silueta_p95": float(np.percentile(sil_azar, 95)) if sil_azar else None,
                                         "p_valor_silueta": p_valor},
        },
        "lectura": [
            "Un ENC alto con pocos grupos significa que los grupos son parecidos en tamaño, no que sean independientes.",
            "La silueta baja advierte grupos poco separados; el dendrograma y la tabla de correlaciones siguen siendo necesarios.",
            "La referencia por sector no es un modelo: solo comprueba si el clustering aporta una separación que el sector ya no explica.",
        ],
    }
    escribir_json(T15 / "14_clustering_activos.json", salida)
    print(f"T9: {len(grupos)} grupos, ENC={met['ENC']:.2f}, silueta={met['silueta']:.3f}, "
          f"cofenética={met['cofenetica']:.3f}, p_azar={p_valor}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
