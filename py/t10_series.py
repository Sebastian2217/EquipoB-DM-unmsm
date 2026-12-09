"""T10 · Series de tiempo: media móvil con banda y referencia ingenua.

Para cada activo se evalúa, sin mirar el futuro, un pronóstico de un paso:
  · modelo: media móvil de 20 sesiones;
  · referencia ingenua: persistencia (el último cierre).
La banda es media ± 2 desviaciones estándar de la ventana. Se reporta MAE, RMSE
y cobertura de la banda, además de la serie reciente para dibujarla.
"""
from __future__ import annotations

import sys

import numpy as np

from comun import T15, escribir_json, precios, tickers

VENTANA = 20
BANDA = 2.0
PUNTOS_SERIE = 120
INICIO_PRUEBA = 60


def evaluar(tk):
    p = precios(tk)
    fechas, c = p["fechas"], np.asarray(p["c"], dtype=float)
    if len(c) < INICIO_PRUEBA + 10:
        return None
    media = np.full(len(c), np.nan)
    sd = np.full(len(c), np.nan)
    for i in range(VENTANA - 1, len(c)):
        ventana = c[i - VENTANA + 1:i + 1]
        media[i] = ventana.mean()
        sd[i] = ventana.std(ddof=0)
    err_ma, err_naive, cob_ma, cob_naive = [], [], [], []
    for t in range(INICIO_PRUEBA, len(c) - 1):
        real = c[t + 1]
        err_ma.append(abs(real - media[t]))
        err_naive.append(abs(real - c[t]))
        cob_ma.append(abs(real - media[t]) <= BANDA * sd[t])
        ret = np.diff(c[t - VENTANA + 1:t + 2]) / c[t - VENTANA + 1:t + 1]
        sd_ret = float(np.std(ret, ddof=0)) if len(ret) else 0.0
        cob_naive.append(abs(real - c[t]) <= BANDA * sd_ret * c[t])
    err_ma, err_naive = np.asarray(err_ma), np.asarray(err_naive)
    mae_ma, mae_naive = float(err_ma.mean()), float(err_naive.mean())
    i0 = max(VENTANA - 1, len(c) - PUNTOS_SERIE)
    serie = []
    for i in range(i0, len(c)):
        serie.append({"fecha": fechas[i], "cierre": round(float(c[i]), 4),
                      "media": round(float(media[i]), 4) if not np.isnan(media[i]) else None,
                      "banda_inf": round(float(media[i] - BANDA * sd[i]), 4) if not np.isnan(media[i]) else None,
                      "banda_sup": round(float(media[i] + BANDA * sd[i]), 4) if not np.isnan(media[i]) else None})
    return {
        "ticker": tk,
        "n_observaciones": int(len(c)),
        "n_prueba": int(len(err_ma)),
        "mae_modelo": round(mae_ma, 6), "rmse_modelo": round(float(np.sqrt(np.mean(err_ma ** 2))), 6),
        "mae_persistencia": round(mae_naive, 6), "rmse_persistencia": round(float(np.sqrt(np.mean(err_naive ** 2))), 6),
        "mejora_mae_pct": round(100 * (mae_naive - mae_ma) / mae_naive, 4) if mae_naive else None,
        "cobertura_banda": round(float(np.mean(cob_ma)), 6),
        "cobertura_banda_persistencia": round(float(np.mean(cob_naive)), 6),
        "serie": serie,
    }


def main() -> int:
    filas = [r for r in (evaluar(tk) for tk in tickers(True)) if r]
    mejor = max(filas, key=lambda r: r["mejora_mae_pct"]) if filas else None
    peor = min(filas, key=lambda r: r["mejora_mae_pct"]) if filas else None
    salida = {
        "fecha": "2026-12-08",
        "modo": "real",
        "descripcion": "Pronóstico de un paso con media móvil de 20 sesiones y banda ±2 desviaciones.",
        "metodo": {"ventana": VENTANA, "banda_sd": BANDA, "inicio_prueba": INICIO_PRUEBA,
                   "sin_mirar_el_futuro": True,
                   "referencia": "persistencia: el pronóstico es el último cierre"},
        "resumen": {
            "activos": len(filas),
            "mejora_media_pct": round(float(np.mean([r["mejora_mae_pct"] for r in filas])), 4),
            "mejoran": int(sum(1 for r in filas if r["mejora_mae_pct"] > 0)),
            "cobertura_media_banda": round(float(np.mean([r["cobertura_banda"] for r in filas])), 4),
            "mejor": {"ticker": mejor["ticker"], "mejora_pct": mejor["mejora_mae_pct"]} if mejor else None,
            "peor": {"ticker": peor["ticker"], "mejora_pct": peor["mejora_mae_pct"]} if peor else None,
        },
        "activos": filas,
        "lectura": [
            "La media móvil suele perder frente a la persistencia en precios diarios: no es un modelo de retorno.",
            "La cobertura de la banda mide calibración descriptiva, no una garantía de rango futuro.",
            "La comparación es de un paso; no se extrapola a 30 sesiones.",
        ],
    }
    escribir_json(T15 / "15_series_tiempo.json", salida)
    print(f"T10: {len(filas)} activos, mejoran {salida['resumen']['mejoran']}, "
          f"mejora media {salida['resumen']['mejora_media_pct']}%")
    return 0


if __name__ == "__main__":
    sys.exit(main())
