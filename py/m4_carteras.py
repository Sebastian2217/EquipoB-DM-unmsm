"""M4 · Clustering de carteras y diversificación efectiva.

Se «envían» al módulo de clustering las carteras que el sistema ya produce:
Conservador, Moderado, Agresivo, Markowitz (máximo Sharpe) y una quinta cartera
de pesos iguales sobre los 26 activos. Todo se calcula desde la matriz 04:
distancia 1 - correlación, enlace promedio, corte 0,5 y sensibilidad 0,3/0,5/0,7.
"""
from __future__ import annotations

import sys

import numpy as np
from scipy.cluster.hierarchy import cophenet, fcluster, linkage
from scipy.spatial.distance import squareform
from sklearn.metrics import silhouette_score

from comun import REAL, SEMILLA, T15, escribir_json, leer_json, matriz_correlacion

CORTE = 0.5
CORTES = [0.3, 0.5, 0.7]
TASA_LIBRE_RIESGO = 0.04


def grupos_de(Z, corte, activos):
    lab = fcluster(Z, t=corte, criterion="distance")
    g = {}
    for e, tk in zip(lab, activos):
        g.setdefault(int(e), []).append(tk)
    return sorted([sorted(x) for x in g.values()], key=lambda x: (-len(x), x[0]))


def metricas_cartera(pesos, activos, corr, cov, corte):
    w = np.asarray([pesos.get(tk, 0.0) for tk in activos], dtype=float)
    w = w / w.sum()
    presentes = [i for i, x in enumerate(w) if x > 0]
    act = [activos[i] for i in presentes]
    wp = w[presentes]
    C = corr[np.ix_(presentes, presentes)]
    S = cov[np.ix_(presentes, presentes)]
    dist = np.clip(1.0 - C, 0.0, 2.0)
    np.fill_diagonal(dist, 0.0)
    Z = linkage(squareform(dist, checks=False), method="average")
    grupos = grupos_de(Z, corte, act)
    wg = np.array([sum(pesos.get(tk, 0.0) for tk in g) for g in grupos])
    wg = wg / wg.sum()
    var = float(wp @ S @ wp)
    vol = float(np.sqrt(max(var, 0.0)))
    vols = np.sqrt(np.diag(S))
    denominador = float(np.sum(wp[:, None] * wp[None, :]) - np.sum(wp ** 2))
    corr_media = float((np.sum(wp[:, None] * wp[None, :] * C) - np.sum(wp ** 2)) / denominador) if denominador > 0 else None
    cof, _ = cophenet(Z, squareform(dist, checks=False))
    sil = float(silhouette_score(dist, fcluster(Z, t=corte, criterion="distance"), metric="precomputed")) if 1 < len(grupos) < len(act) else None
    return {
        "activos": len(act),
        "grupos": len(grupos),
        "ENC": float(1.0 / np.sum(wg ** 2)),
        "peso_mayor_grupo": float(wg.max()),
        "peso_2_mayores": float(np.sort(wg)[-2:].sum()) if len(wg) > 1 else float(wg.sum()),
        "DR": float(np.sum(wp * vols) / vol) if vol > 0 else None,
        "corr_media_pond": corr_media,
        "cofenetica": float(cof),
        "silueta": sil,
        "volatilidad_anual_pct": 100 * vol,
        "detalle_grupos": grupos,
        "pesos_usados": {tk: round(float(x), 6) for tk, x in zip(act, wp)},
    }


def main() -> int:
    activos, corr, cov = matriz_correlacion(True)
    c08 = leer_json(REAL / "08_portafolios_3_niveles_riesgo.json")
    c07 = leer_json(REAL / "07_optimizador_markowitz_nsga.json")
    mark = max(c07["markowitz_elegibles"], key=lambda x: x["sharpe"])
    carteras = {}
    for nivel in c08["niveles"]:
        carteras[nivel["nivel"]] = nivel["pesos"]
    carteras["Markowitz (máx. Sharpe)"] = mark["pesos"]
    carteras["Pesos iguales (26)"] = {tk: 1.0 / len(activos) for tk in activos}

    salida = {
        "fecha": "2026-12-08",
        "modo": "real",
        "descripcion": "Clustering de carteras por distancia de correlación y métricas de diversificación.",
        "contrato": {
            "entrada": "04_matriz_correlacion_covarianza.json, 08_portafolios_3_niveles_riesgo.json y 07_optimizador_markowitz_nsga.json",
            "distancia": "1 - correlación", "enlace": "average", "corte": CORTE,
            "cortes_probados": CORTES, "tolerancia": 1e-6,
            "quinta_cartera": "pesos iguales sobre los 26 activos",
        },
        "carteras": {}, "sensibilidad_corte": [],
        "lectura": [
            "ENC es el número efectivo de grupos: 1 / suma(peso_grupo^2); más alto no siempre es mejor si la cartera no cambia.",
            "El peso de los 2 mayores grupos muestra la concentración que el número de grupos esconde.",
            "DR compara la volatilidad ponderada de los activos con la volatilidad de la cartera; mayor DR, más diversificación descriptiva.",
            "La cofenética valida el árbol, no la decisión; una silueta baja advierte grupos poco separados.",
        ],
    }
    for nombre, pesos in carteras.items():
        m = metricas_cartera(pesos, activos, corr, cov, CORTE)
        m["origen"] = ("08_portafolios" if nombre in [n["nivel"] for n in c08["niveles"]]
                       else "07_markowitz" if nombre.startswith("Markowitz") else "pesos_iguales")
        salida["carteras"][nombre] = m
        for corte in CORTES:
            mm = metricas_cartera(pesos, activos, corr, cov, corte)
            salida["sensibilidad_corte"].append({
                "corte": corte, "cartera": nombre, "grupos": mm["grupos"], "ENC": round(mm["ENC"], 4),
                "peso_mayor_grupo": round(mm["peso_mayor_grupo"], 4),
                "peso_2_mayores": round(mm["peso_2_mayores"], 4), "DR": round(mm["DR"], 4),
            })
    eq = salida["carteras"]["Pesos iguales (26)"]
    salida["quinta_cartera"] = {"nombre": "Pesos iguales (26)", "metricas": {k: v for k, v in eq.items()
                                                                              if k not in ("detalle_grupos", "pesos_usados")},
                                "grupos": eq["detalle_grupos"]}
    salida["comparacion"] = sorted(
        [{"cartera": n, "ENC": round(m["ENC"], 4), "peso_2_mayores": round(m["peso_2_mayores"], 4),
          "DR": round(m["DR"], 4), "volatilidad_anual_pct": round(m["volatilidad_anual_pct"], 4)}
         for n, m in salida["carteras"].items()], key=lambda x: -x["ENC"])
    salida["validacion"] = {
        "referencia": "la página recalcula en el navegador y compara con este JSON con tolerancia 1e-6",
        "regla": "si una métrica difiere, se muestra el valor del navegador y se advierte; no se oculta",
    }
    escribir_json(T15 / "13_clustering_carteras.json", salida)
    print("M4: " + "; ".join(f"{n}: ENC={m['ENC']:.2f}, grupos={m['grupos']}, 2may={m['peso_2_mayores']:.3f}"
                              for n, m in salida["carteras"].items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
