"""T14 · Interpretabilidad de un clasificador de tendencia a 30 sesiones.

Se entrenan dos modelos simples y comparables:
  · regresión logística con 8 características de precio/volumen;
  · referencia ingenua: «siempre SUBE» y «momento a 20 sesiones > 0».
La interpretación sale de coeficientes estandarizados (razón de momios) y de
importancia por permutación en el conjunto de prueba. Sin mirar el futuro:
cada fila usa datos hasta t y la etiqueta usa t+30.
"""
from __future__ import annotations

import sys

import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from comun import REAL, SEMILLA, T15, escribir_json, precios, tickers

HORIZONTE = 30
VENTANA = 60
CARACTERISTICAS = ["ret_5", "ret_20", "ret_60", "vol_20", "vol_60", "volumen_ratio", "rsi_14", "drawdown_60"]


def rsi(cierres, n=14):
    dif = np.diff(cierres)
    sube = np.where(dif > 0, dif, 0.0)
    baja = np.where(dif < 0, -dif, 0.0)
    rs = np.full(len(cierres), np.nan)
    for i in range(n, len(cierres)):
        g = sube[i - n:i].mean()
        p = baja[i - n:i].mean()
        rs[i] = 100.0 if p == 0 else 100.0 - 100.0 / (1.0 + g / p)
    return rs


def filas_activo(tk):
    p = precios(tk)
    c = np.asarray(p["c"], dtype=float)
    v = np.asarray(p.get("v", [0] * len(c)), dtype=float)
    fechas = p["fechas"]
    if len(c) < VENTANA + HORIZONTE + 5:
        return []
    ret = np.concatenate([[np.nan], np.diff(c) / c[:-1]])
    vol20 = pd.Series(ret).rolling(20).std(ddof=0).to_numpy()
    vol60 = pd.Series(ret).rolling(60).std(ddof=0).to_numpy()
    vol_rel = pd.Series(v).rolling(20).mean().to_numpy()
    max60 = pd.Series(c).rolling(60).max().to_numpy()
    rsi14 = rsi(c, 14)
    filas = []
    for t in range(VENTANA, len(c) - HORIZONTE):
        if not np.isfinite(vol60[t]) or not np.isfinite(vol_rel[t]) or vol_rel[t] <= 0:
            continue
        filas.append({
            "fecha": fechas[t], "ticker": tk,
            "ret_5": c[t] / c[t - 5] - 1, "ret_20": c[t] / c[t - 20] - 1,
            "ret_60": c[t] / c[t - 60] - 1, "vol_20": vol20[t], "vol_60": vol60[t],
            "volumen_ratio": v[t] / vol_rel[t], "rsi_14": rsi14[t] / 100.0,
            "drawdown_60": c[t] / max60[t] - 1,
            "objetivo": int(c[t + HORIZONTE] > c[t]),
            "retorno_futuro": c[t + HORIZONTE] / c[t] - 1,
        })
    return filas


def main() -> int:
    datos = []
    for tk in tickers(True):
        datos.extend(filas_activo(tk))
    d = pd.DataFrame(datos).dropna(subset=CARACTERISTICAS + ["objetivo"])
    fechas = np.sort(d["fecha"].unique())
    corte_fecha = fechas[int(len(fechas) * 0.7)]
    train = d[d["fecha"] < corte_fecha]
    test = d[d["fecha"] >= corte_fecha]
    Xtr, ytr = train[CARACTERISTICAS].to_numpy(), train["objetivo"].to_numpy()
    Xte, yte = test[CARACTERISTICAS].to_numpy(), test["objetivo"].to_numpy()
    modelo = make_pipeline(StandardScaler(), LogisticRegression(max_iter=3000, random_state=SEMILLA))
    modelo.fit(Xtr, ytr)
    prob = modelo.predict_proba(Xte)[:, 1]
    pred = (prob >= 0.5).astype(int)
    logit = modelo.named_steps["logisticregression"]
    coef = logit.coef_[0]
    imp = permutation_importance(modelo, Xte, yte, scoring="roc_auc", n_repeats=10, random_state=SEMILLA, n_jobs=1)
    siempre_sube = np.ones_like(yte)
    momento = (test["ret_20"].to_numpy() > 0).astype(int)
    salida = {
        "fecha": "2026-12-08",
        "modo": "real",
        "descripcion": "Clasificador de tendencia a 30 sesiones con interpretación global.",
        "metodo": {"modelo": "regresión logística estandarizada", "horizonte_sesiones": HORIZONTE,
                   "ventana_caracteristicas": VENTANA, "division": "cronológica 70/30 por fecha",
                   "fecha_corte": str(corte_fecha), "semilla": SEMILLA,
                   "sin_mirar_el_futuro": "características hasta t; etiqueta c[t+30] > c[t]"},
        "muestra": {"filas": int(len(d)), "train": int(len(train)), "test": int(len(test)),
                    "tickers": int(d["ticker"].nunique()), "tasa_sube_test": float(yte.mean())},
        "metricas": {
            "auc": float(roc_auc_score(yte, prob)), "exactitud": float(accuracy_score(yte, pred)),
            "exactitud_balanceada": float(balanced_accuracy_score(yte, pred)),
        },
        "coeficientes": [
            {"caracteristica": f, "coeficiente": float(c), "razon_momios": float(np.exp(c)),
             "importancia_permutacion": float(imp.importances_mean[i]),
             "importancia_sd": float(imp.importances_std[i])}
            for i, (f, c) in enumerate(zip(CARACTERISTICAS, coef))
        ],
        "referencia_ingenuas": {
            "siempre_sube": {"exactitud": float(accuracy_score(yte, siempre_sube)),
                             "exactitud_balanceada": 0.5, "auc": 0.5},
            "momento_20_positivo": {"exactitud": float(accuracy_score(yte, momento)),
                                    "exactitud_balanceada": float(balanced_accuracy_score(yte, momento)),
                                    "auc": float(roc_auc_score(yte, test["ret_20"].to_numpy()))},
        },
        "lectura": [
            "La razón de momios es por una desviación estándar de la característica, no por una unidad cruda.",
            "Una importancia cercana a cero (o negativa) significa que esa característica no ayuda a ordenar el test.",
            "El modelo es global y explicativo; no sustituye la validación prospectiva ni una decisión de inversión.",
        ],
    }
    escribir_json(T15 / "17_interpretabilidad.json", salida)
    print(f"T14: AUC={salida['metricas']['auc']:.3f}, exactitud={salida['metricas']['exactitud']:.3f}, "
          f"filas={len(d)}; siempre-sube={salida['referencia_ingenuas']['siempre_sube']['exactitud']:.3f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
