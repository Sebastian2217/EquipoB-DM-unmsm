"""Utilidades comunes del pipeline del Tema 15 (TG15 · Investing AI).

Todo el cómputo pesado vive aquí (Python). El sitio es estático y solo lee los
JSON que este pipeline escribe en data_real/t15/. Reglas del proyecto:
  · data/ no se toca nunca (es el escenario fijo del Modo DataLab);
  · ninguna cifra se escribe a mano en el sitio: sale de estos JSON;
  · semilla global 2026 y versiones de librerías declaradas en py/requirements.txt.
"""
from __future__ import annotations

import json
import math
import re
import unicodedata
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
DATA = RAIZ / "data"
REAL = RAIZ / "data_real"
T15 = REAL / "t15"
SEMILLA = 2026
HORIZONTE = 30  # sesiones, igual que la Guía 5


def leer_json(ruta: Path):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def escribir_json(ruta: Path, obj) -> None:
    """Escribe JSON estable, sin NaN (JSON no los admite) y con acentos legibles."""
    ruta.parent.mkdir(parents=True, exist_ok=True)

    def limpio(x):
        if isinstance(x, dict):
            return {str(k): limpio(v) for k, v in x.items()}
        if isinstance(x, (list, tuple)):
            return [limpio(v) for v in x]
        if isinstance(x, (np.integer,)):
            return int(x)
        if isinstance(x, (np.floating, float)):
            v = float(x)
            return None if (math.isnan(v) or math.isinf(v)) else v
        if isinstance(x, np.bool_):
            return bool(x)
        return x

    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        json.dump(limpio(obj), f, ensure_ascii=False, indent=1)
        f.write("\n")


def universo(real: bool = True):
    return leer_json((REAL if real else DATA) / "01_universo_tickers.json")


def tickers(real: bool = True):
    return [a["ticker"] for a in universo(real)]


def nombre_activo(ticker: str, real: bool = True) -> str:
    for a in universo(real):
        if a["ticker"] == ticker:
            return a["nombre"]
    return ticker


def sin_acentos(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def tokens_nombre(nombre: str):
    """Palabras útiles del nombre de un activo (para la ablación de M2)."""
    vacias = {"inc", "corp", "corporation", "company", "the", "plc", "ltd", "etf", "trust", "fund", "index", "class", "and", "of"}
    partes = re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{3,}", sin_acentos(nombre))
    return {p.lower() for p in partes if p.lower() not in vacias}


def matriz_correlacion(real: bool = True):
    d = leer_json((REAL if real else DATA) / "04_matriz_correlacion_covarianza.json")
    return d["tickers"], np.asarray(d["correlacion"], dtype=float), np.asarray(d["covarianza_anual"], dtype=float)


def precios(ticker: str):
    return leer_json(REAL / "precios" / f"{ticker}.json")


def alpha_recortado(p: float) -> float:
    return min(max(float(p), 0.0), 1.0)


def redondear(x, d=6):
    if x is None:
        return None
    return round(float(x), d)
