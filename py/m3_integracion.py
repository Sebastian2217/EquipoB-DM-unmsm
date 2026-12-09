"""M3 · Regla de cuatro señales y despliegue de la señal de texto.

Señales: clasificadores (T13), regresión (T12), tendencia a un mes (dashboard)
y texto (M2). Regla de la Guía 5, sección 15.2.4:
  · 3 o más votos SUBE -> SUBE;
  · 1 o menos votos SUBE -> BAJA;
  · empate 2-2 -> decide la señal de clasificadores.
Se mide cuántos activos cambian frente a la regla de tres señales y si el cambio
es mayor que el de 2 000 barajados de la señal de texto (semilla 2026).
"""
from __future__ import annotations

import sys

import numpy as np
import pandas as pd

from comun import REAL, SEMILLA, T15, escribir_json, leer_json, tickers

BARAJADOS = 2000


def main() -> int:
    c05 = leer_json(REAL / "05_clasificadores_binarios.json")
    c06 = leer_json(REAL / "06_regresores_precio_30d.json")
    c10 = {a["ticker"]: a for a in leer_json(REAL / "10_dashboard_mercado.json")}
    texto = leer_json(T15 / "12_senal_texto.json")
    activos_texto = texto["activos"]
    mediana = float(np.median([v["prob_texto"] for v in activos_texto.values()]))

    filas = []
    for tk in tickers(True):
        p = c05["predicciones"].get(tk)
        r = c06["predicciones"].get(tk)
        t = activos_texto.get(tk)
        d = c10.get(tk)
        if not (p and r and t and d):
            continue
        clasif = p["votos_sube"] > p["votos_baja"] or (p["votos_sube"] == p["votos_baja"] and p["prob_media"] >= 0.5)
        reg = r["ensamble_mediana"][-1] > r["precio_ultimo"]
        tend = d["var_1m_pct"] > 0
        txt = t["prob_texto"] >= mediana
        votos3 = int(clasif) + int(reg) + int(tend)
        rec3 = "SUBE" if votos3 >= 2 else "BAJA"
        votos4 = votos3 + int(txt)
        rec4 = "SUBE" if votos4 >= 3 else ("BAJA" if votos4 <= 1 else ("SUBE" if clasif else "BAJA"))
        apoyo3 = votos3 if rec3 == "SUBE" else 3 - votos3
        apoyo4 = votos4 if rec4 == "SUBE" else 4 - votos4
        filas.append({
            "ticker": tk, "clasificadores": clasif, "regresion": reg, "tendencia": tend, "texto": txt,
            "prob_clasif": float(p["prob_media"]), "prob_texto": float(t["prob_texto"]),
            "n_docs_texto": int(t["n_docs"]), "confianza_texto": t["confianza"],
            "votos3": votos3, "votos4": votos4, "rec3": rec3, "rec4": rec4,
            "cambia": rec3 != rec4, "apoyo3": apoyo3, "apoyo4": apoyo4,
        })
    df = pd.DataFrame(filas).set_index("ticker")
    cambios = int(df["cambia"].sum())

    # Permutación: se baraja el voto de texto entre activos y se repite la regla.
    rng = np.random.default_rng(SEMILLA)
    votos_txt = df["texto"].astype(int).to_numpy()
    base3 = df["votos3"].to_numpy()
    clasif = df["clasificadores"].to_numpy()
    azar = []
    for _ in range(BARAJADOS):
        v4 = base3 + rng.permutation(votos_txt)
        rec = np.where(v4 >= 3, "SUBE", np.where(v4 <= 1, "BAJA", np.where(clasif, "SUBE", "BAJA")))
        azar.append(int((rec != df["rec3"].to_numpy()).sum()))
    azar = np.asarray(azar)
    p_valor = float((azar >= cambios).mean())

    salida = {
        "fecha": texto["fecha"],
        "descripcion": "Regla de cuatro señales: clasificadores, regresión, tendencia y texto.",
        "regla": {
            "votos": 4, "sube_si": "votos SUBE >= 3", "baja_si": "votos SUBE <= 1",
            "empate": "2-2 decide la señal de clasificadores (la de evaluación fuera de muestra más larga)",
            "texto": "vota SUBE si prob_texto >= mediana del universo",
        },
        "texto_mediana": round(mediana, 6),
        "filas": df.reset_index().to_dict(orient="records"),
        "resumen": {
            "activos": int(len(df)),
            "rec3_sube": int((df["rec3"] == "SUBE").sum()), "rec3_baja": int((df["rec3"] == "BAJA").sum()),
            "rec4_sube": int((df["rec4"] == "SUBE").sum()), "rec4_baja": int((df["rec4"] == "BAJA").sum()),
            "cambios": cambios, "activos_que_cambian": df.index[df["cambia"]].tolist(),
            "votos3": {str(k): int(v) for k, v in df["votos3"].value_counts().sort_index().items()},
            "votos4": {str(k): int(v) for k, v in df["votos4"].value_counts().sort_index().items()},
            "apoyo3": {str(k): int(v) for k, v in df["apoyo3"].value_counts().sort_index().items()},
            "apoyo4": {str(k): int(v) for k, v in df["apoyo4"].value_counts().sort_index().items()},
            "texto_arriba": int(df["texto"].sum()),
        },
        "permutacion": {
            "barajadas": BARAJADOS, "cambios_reales": cambios,
            "media_azar": float(azar.mean()), "p95_azar": float(np.percentile(azar, 95)),
            "max_azar": int(azar.max()), "p_valor": p_valor, "semilla": SEMILLA,
            "lectura": "Si p no es pequeño, el cambio real no se distingue de barajar la señal de texto.",
        },
        "lectura": [
            "La señal de texto entra como cuarta señal relativa, no como una probabilidad absoluta.",
            "La fuerza (apoyo) es el número de señales que apoyan la dirección final; sirve para comunicar acuerdo, no certeza.",
            "La decisión final sigue en manos de la persona: el sistema no ejecuta órdenes.",
        ],
    }
    escribir_json(T15 / "18_regla_cuatro_senales.json", salida)
    df.reset_index().to_csv(T15 / "18_regla_cuatro_senales.csv", index=False, encoding="utf-8-sig")
    print(f"M3: {len(df)} activos, {cambios} cambios al añadir texto, p={p_valor:.3f}, "
          f"apoyo4={salida['resumen']['apoyo4']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
