"""Verifica los contratos del T15 sin volver a entrenar ni descargar nada.

Comprueba que los archivos existan, que el JSON sea válido, que estén las claves
principales y que se cumplan los invariantes declarados en
docs/CONTRATO_DATOS_T15.md. Sale con código 1 si algo falla.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
T15 = RAIZ / "data_real" / "t15"
UNIVERSO = RAIZ / "data_real" / "01_universo_tickers.json"

errores: list[str] = []
avisos: list[str] = []


def exigir(cond: bool, mensaje: str) -> None:
    if not cond:
        errores.append(mensaje)


def cargar(nombre: str):
    ruta = T15 / nombre
    exigir(ruta.exists(), f"falta {nombre}")
    if not ruta.exists():
        return None
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        errores.append(f"{nombre}: JSON inválido ({type(e).__name__})")
        return None


def claves(d: dict, esperadas: list[str], nombre: str) -> None:
    for k in esperadas:
        exigir(k in d, f"{nombre}: falta la clave '{k}'")


def probabilidad(x, etiqueta: str) -> None:
    exigir(isinstance(x, (int, float)) and 0.0 <= float(x) <= 1.0, f"{etiqueta}: fuera de [0,1]")


def main() -> int:
    tickers = [a["ticker"] for a in json.loads(UNIVERSO.read_text(encoding="utf-8"))]

    m1 = cargar("11_noticias_calidad.json")
    if m1:
        claves(m1, ["fecha_corte", "metodo", "corpus", "fuentes", "tabla_activos", "cobertura", "limites"], "11")
        c = m1["corpus"]
        exigir(c["documentos_unicos"] <= c["documentos"], "11: unicos > documentos")
        exigir(0.0 <= c["pct_repeticion_global"] <= 1.0, "11: pct_repeticion_global fuera de [0,1]")
        exigir({r["ticker"] for r in m1["tabla_activos"]} == set(tickers), "11: la tabla no cubre el universo")

    m2 = cargar("12_senal_texto.json")
    if m2:
        claves(m2, ["modelo", "motores", "quinto_motor", "ablacion", "encogimiento", "activos", "validacion_prospectiva"], "12")
        exigir(set(m2["activos"]) == set(tickers), "12: faltan activos del universo")
        for tk, a in m2["activos"].items():
            probabilidad(a["prob_texto"], f"12.{tk}.prob_texto")
            probabilidad(a["prob_k3"], f"12.{tk}.prob_k3")
            probabilidad(a["prob_k30"], f"12.{tk}.prob_k30")
            exigir(a["senal"] in ("SUBE", "BAJA"), f"12.{tk}: señal inválida")
        vp = m2["validacion_prospectiva"]
        exigir(vp["puede_concluir"] == (vp["instantaneas_prospectivas"] >= vp["minimo_dias"]),
               "12: puede_concluir incoherente con instantaneas/minimo_dias")

    m3 = cargar("18_regla_cuatro_senales.json")
    if m3:
        claves(m3, ["regla", "texto_mediana", "filas", "resumen", "permutacion"], "18")
        exigir(m3["permutacion"]["barajadas"] == 2000, "18: se esperaban 2000 barajadas")
        for r in m3["filas"]:
            exigir(r["rec3"] in ("SUBE", "BAJA") and r["rec4"] in ("SUBE", "BAJA"), f"18.{r['ticker']}: recomendación inválida")
            exigir(r["votos4"] == r["votos3"] + int(bool(r["texto"])), f"18.{r['ticker']}: votos4 != votos3 + texto")
            exigir(r["apoyo4"] in (2, 3, 4), f"18.{r['ticker']}: apoyo4 fuera de {2,3,4}")

    t9 = cargar("14_clustering_activos.json")
    if t9:
        claves(t9, ["tickers", "matriz_distancias", "dendrograma", "grupos", "metricas", "sensibilidad_corte", "referencia_ingenuas"], "14")
        exigir(t9["tickers"] == tickers, "14: orden de tickers distinto al universo")
        n = len(tickers)
        exigir(len(t9["matriz_distancias"]) == n and all(len(f) == n for f in t9["matriz_distancias"]), "14: matriz no es 26x26")
        exigir(all(t9["matriz_distancias"][i][i] == 0 for i in range(n)), "14: diagonal distinta de 0")
        plana = [tk for g in t9["grupos"] for tk in g]
        exigir(sorted(plana) == sorted(tickers), "14: los grupos no particionan el universo")
        s = t9["metricas"]["silueta"]
        exigir(s is None or -1.0 <= s <= 1.0, "14: silueta fuera de [-1,1]")

    t10 = cargar("15_series_tiempo.json")
    if t10:
        claves(t10, ["resumen", "activos", "metodo"], "15")
        exigir(len(t10["activos"]) == len(tickers), "15: faltan activos")
        for a in t10["activos"]:
            s = a["serie"]
            exigir(all(p["banda_inf"] <= p["media"] <= p["banda_sup"] for p in s if p["media"] is not None),
                   f"15.{a['ticker']}: banda incoherente")

    t11 = cargar("16_grafo_correlacion.json")
    if t11:
        claves(t11, ["nodos", "aristas", "comunidades", "resumen", "metodo"], "16")
        nodos = {n["ticker"] for n in t11["nodos"]}
        exigir(nodos <= set(tickers), "16: nodos fuera del universo")
        for e in t11["aristas"]:
            exigir(e["a"] in nodos and e["b"] in nodos, "16: arista con nodo desconocido")
            exigir(e["correlacion"] >= t11["metodo"]["umbral"], "16: arista por debajo del umbral")

    t14 = cargar("17_interpretabilidad.json")
    if t14:
        claves(t14, ["muestra", "metricas", "coeficientes", "referencia_ingenuas"], "17")
        for c in t14["coeficientes"]:
            exigir(abs(math.exp(c["coeficiente"]) - c["razon_momios"]) < 1e-6, f"17.{c['caracteristica']}: razon_momios != exp(coef)")

    m4 = cargar("13_clustering_carteras.json")
    if m4:
        claves(m4, ["contrato", "carteras", "sensibilidad_corte", "quinta_cartera", "comparacion"], "13")
        exigir(len(m4["carteras"]) == 5, "13: se esperaban 5 carteras")
        for nombre, m in m4["carteras"].items():
            # Los pesos publicados están redondeados a 6 decimales: la tolerancia del
            # verificador es 1e-4; la página recalcula desde la matriz y usa 1e-6.
            total = sum(m["pesos_usados"].values())
            exigir(abs(total - 1.0) <= 1e-4, f"13.{nombre}: pesos no suman 1")
            plana = [tk for g in m["detalle_grupos"] for tk in g]
            exigir(sorted(plana) == sorted(m["pesos_usados"]), f"13.{nombre}: los grupos no cubren los activos con peso")
            wg = [sum(m["pesos_usados"][tk] for tk in g) / total for g in m["detalle_grupos"]]
            exigir(abs(m["ENC"] - 1.0 / sum(x ** 2 for x in wg)) < 1e-4, f"13.{nombre}: ENC no coincide con los grupos")

    for nombre, ruta in [("noticias_corpus.csv", T15 / "noticias_corpus.csv"),
                         ("noticias_unificadas.csv", T15 / "noticias_unificadas.csv"),
                         ("evaluacion_sentimiento_551.csv", T15 / "evaluacion_sentimiento_551.csv"),
                         ("historial_senal_texto.csv", T15 / "historial_senal_texto.csv"),
                         ("18_regla_cuatro_senales.csv", T15 / "18_regla_cuatro_senales.csv")]:
        exigir(ruta.exists() and ruta.stat().st_size > 0, f"falta {nombre}")

    if errores:
        print(f"T15: {len(errores)} error(es)")
        for e in errores:
            print("  ·", e)
        return 1
    for a in avisos:
        print("  aviso:", a)
    print(f"T15: contratos correctos ({len(tickers)} activos, 8 JSON y 5 CSV).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
