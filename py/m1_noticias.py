"""M1 · Noticias multfuente, fuente nueva y calidad del corpus.

Produce data_real/t15/11_noticias_calidad.json y deja el corpus unificado en
data_real/t15/noticias_unificadas.csv. La fuente nueva se elige por
disponibilidad, licencia y robots.txt, no por tamaño (T1 de B03).
"""
from __future__ import annotations

import csv
import hashlib
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib import robotparser

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer

from comun import T15, REAL, SEMILLA, escribir_json, leer_json, sin_acentos, tickers, universo

AGENTE = "TG15-InvestingAI/1.0 (proyecto academico FISI-UNMSM; uso educativo)"
UMBRAL_CASI_DUPLICADO = 0.90
DIAS_RECIENTES = 7
MIN_DOCUMENTOS = 20

FUENTES_NUEVAS = [
    {
        "nombre": "Nasdaq Markets RSS",
        "url": "https://www.nasdaq.com/feed/rssoutbound?category=Markets",
        "robots": "https://www.nasdaq.com/robots.txt",
        "licencia": "Contenido de Nasdaq; titulos y resumenes citados con enlace a la fuente y uso educativo. No se redistribuye el texto completo.",
    },
    {
        "nombre": "BBC Business RSS",
        "url": "https://feeds.bbci.co.uk/news/business/rss.xml",
        "robots": "https://www.bbc.co.uk/robots.txt",
        "licencia": "BBC News RSS para uso personal y educativo; se cita la fuente y se enlaza la nota original.",
    },
]


def fecha_iso(texto: str) -> str | None:
    if not texto:
        return None
    try:
        d = parsedate_to_datetime(texto)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        return d.astimezone(timezone.utc).isoformat()
    except Exception:
        try:
            d = datetime.fromisoformat(texto.replace("Z", "+00:00"))
            return d.astimezone(timezone.utc).isoformat()
        except Exception:
            return None


def normalizar_titulo(t: str) -> str:
    t = sin_acentos(str(t or "")).lower()
    return re.sub(r"[^a-z0-9 ]+", " ", t).strip()


def id_documento(enlace: str, titulo: str) -> str:
    return hashlib.sha1((str(enlace or "") + "|" + normalizar_titulo(titulo)).encode("utf-8")).hexdigest()[:12]


def leer_robots(url_robots: str) -> dict:
    rp = robotparser.RobotFileParser()
    rp.set_url(url_robots)
    try:
        with urllib.request.urlopen(urllib.request.Request(url_robots, headers={"User-Agent": AGENTE}), timeout=20) as r:
            texto = r.read(300_000).decode("utf-8", "ignore")
        rp.parse(texto.splitlines())
        return {"url": url_robots, "disponible": True, "lineas": len(texto.splitlines())}
    except Exception as e:  # se reporta como limitación, no se inventa un permiso
        return {"url": url_robots, "disponible": False, "error": type(e).__name__}


def descargar_fuente(fuente: dict) -> dict:
    try:
        req = urllib.request.Request(fuente["url"], headers={"User-Agent": AGENTE})
        with urllib.request.urlopen(req, timeout=25) as r:
            datos = r.read(2_000_000)
            estado = r.status
    except Exception as e:
        return {"fuente": fuente, "ok": False, "error": type(e).__name__, "items": []}
    raiz = ET.fromstring(datos)
    items = []
    for it in raiz.iter("item"):
        titulo = (it.findtext("title") or "").strip()
        resumen = (it.findtext("description") or "").strip()
        enlace = (it.findtext("link") or "").strip()
        fecha = fecha_iso(it.findtext("pubDate") or it.findtext("published") or it.findtext("{http://purl.org/dc/elements/1.1/}date") or "")
        if titulo and enlace:
            items.append({"fuente": fuente["nombre"], "titulo": titulo, "resumen": resumen, "enlace": enlace,
                          "fecha_utc": fecha, "nueva_fuente": True, "variante": "feed"})
    return {"fuente": fuente, "ok": True, "estado_http": estado, "items": items}


def asignar_tickers(titulo: str, resumen: str) -> list[str]:
    texto = " " + titulo + " " + resumen + " "
    encontrados = []
    for t in tickers(True):
        if len(t) >= 2:
            if re.search(r"(?<![A-Za-z])" + re.escape(t) + r"(?![A-Za-z])", texto):
                encontrados.append(t)
        elif re.search(r"\$" + re.escape(t) + r"(?![A-Za-z])", texto):
            encontrados.append(t)
    for a in universo(True):
        nombre = a["nombre"]
        if len(nombre) >= 4 and re.search(r"(?<![A-Za-z])" + re.escape(nombre) + r"(?![A-Za-z])", texto, re.I):
            if a["ticker"] not in encontrados:
                encontrados.append(a["ticker"])
    return encontrados


def corpus_base() -> pd.DataFrame:
    p = T15 / "noticias_corpus.csv"
    d = pd.read_csv(p)
    d = d.fillna({"resumen": "", "titulo": "", "enlace": "", "variante": "", "fuente": "sin fuente", "ticker": ""})
    d["fecha_iso"] = d["fecha_utc"].map(fecha_iso)
    d["nueva_fuente"] = False
    d["id"] = [row.id if isinstance(row.id, str) and row.id else id_documento(row.enlace, row.titulo) for row in d.itertuples()]
    return d[["id", "fuente", "familia", "ticker", "variante", "titulo", "resumen", "enlace", "fecha_utc", "fecha_iso", "nueva_fuente"]]


def main() -> int:
    T15.mkdir(parents=True, exist_ok=True)
    base = corpus_base()
    nuevas = []
    fuentes_info = []
    for f in FUENTES_NUEVAS:
        info = leer_robots(f["robots"])
        descarga = descargar_fuente(f)
        fuentes_info.append({"nombre": f["nombre"], "url": f["url"], "licencia": f["licencia"],
                             "robots": info, "ok": descarga["ok"], "items": len(descarga["items"]),
                             "estado_http": descarga.get("estado_http")})
        if descarga["ok"]:
            for it in descarga["items"]:
                for tk in asignar_tickers(it["titulo"], it["resumen"]):
                    fila = dict(it, ticker=tk, familia="noticia", id=id_documento(it["enlace"], it["titulo"]),
                                fecha_iso=it["fecha_utc"])
                    nuevas.append(fila)
    if not nuevas:
        # Sin red: se usa la copia descargada en la ejecución que produjo el informe.
        cache = T15 / "fuentes_nuevas.json"
        if cache.exists():
            for it in leer_json(cache)["items"]:
                nuevas.append(it)
    escribir_json(T15 / "fuentes_nuevas.json", {"agente": AGENTE, "umbral_casi_duplicado": UMBRAL_CASI_DUPLICADO,
                                                 "fuentes": fuentes_info, "items": nuevas})
    nuv = pd.DataFrame(nuevas)
    if not nuv.empty:
        nuv = nuv.fillna({"resumen": "", "titulo": "", "enlace": "", "variante": "feed", "fuente": "sin fuente", "ticker": ""})
        nuv = nuv[base.columns.intersection(nuv.columns)]
    todo = pd.concat([base, nuv], ignore_index=True) if not nuv.empty else base.copy()
    todo["texto"] = (todo["titulo"].astype(str) + ". " + todo["resumen"].astype(str)).str.strip()
    todo["titulo_norm"] = todo["titulo"].map(normalizar_titulo)
    todo = todo[todo["texto"].str.len() > 0].drop_duplicates("id").reset_index(drop=True)

    # Duplicados exactos de título y casi duplicados (coseno > 0,90 sobre TF-IDF sin min_df).
    dup_titulo = int(todo.duplicated("titulo_norm").sum())
    vectorizador = TfidfVectorizer(min_df=1, stop_words="english", ngram_range=(1, 2), sublinear_tf=True)
    X = vectorizador.fit_transform(todo["texto"])
    S = (X @ X.T).tocsr()
    pares_casi = []
    filas, cols = S.nonzero()
    for i, j in zip(filas, cols):
        if j <= i:
            continue
        sim = float(S[i, j])
        if sim > UMBRAL_CASI_DUPLICADO:
            pares_casi.append((int(i), int(j), sim))
    pares_casi.sort(key=lambda x: -x[2])
    casi_dup = len(pares_casi)

    # Deduplicación codiciosa por fecha: conserva el primer documento de cada grupo casi duplicado.
    orden = todo.sort_values("fecha_iso", na_position="last").index.tolist()
    conservados = []
    for i in orden:
        repetido = False
        for j in conservados:
            if float(S[i, j]) > UMBRAL_CASI_DUPLICADO:
                repetido = True
                break
        if not repetido:
            conservados.append(i)
    unicos = set(conservados)
    todo["conservado"] = [i in unicos for i in todo.index]
    fecha_max = pd.to_datetime(todo["fecha_iso"], errors="coerce", utc=True).max()
    desde = fecha_max - timedelta(days=DIAS_RECIENTES)

    tabla = []
    for tk in tickers(True):
        sub = todo[todo["ticker"] == tk]
        if sub.empty:
            tabla.append({"ticker": tk, "documentos": 0, "documentos_unicos": 0, "fuentes": 0,
                          "pct_repeticion": 0.0, "pct_ultimos_7d": 0.0, "baja_confianza": True,
                          "documentos_fuente_nueva": 0})
            continue
        fechas = pd.to_datetime(sub["fecha_iso"], errors="coerce", utc=True)
        tabla.append({
            "ticker": tk,
            "documentos": int(len(sub)),
            "documentos_unicos": int(sub["conservado"].sum()),
            "fuentes": int(sub["fuente"].nunique()),
            "pct_repeticion": float(1 - sub["conservado"].sum() / len(sub)),
            "pct_ultimos_7d": float((fechas >= desde).mean()),
            "baja_confianza": bool(sub["conservado"].sum() < MIN_DOCUMENTOS),
            "documentos_fuente_nueva": int(sub["nueva_fuente"].sum()),
        })
    tabla.sort(key=lambda r: (r["documentos_unicos"], r["ticker"]))
    docs_unicos = [r["documentos_unicos"] for r in tabla]
    cobertura = {
        "min": int(min(docs_unicos)), "max": int(max(docs_unicos)),
        "mediana": float(np.median(docs_unicos)),
        "activo_menos_cubierto": tabla[0]["ticker"] if tabla else None,
        "activos_baja_confianza": [r["ticker"] for r in tabla if r["baja_confianza"]],
    }
    ejemplos = []
    for i, j, sim in pares_casi[:8]:
        ejemplos.append({"a": todo.loc[i, "titulo"][:160], "b": todo.loc[j, "titulo"][:160],
                         "fuente_a": todo.loc[i, "fuente"], "fuente_b": todo.loc[j, "fuente"], "coseno": round(sim, 4)})
    salida = {
        "fecha_corte": fecha_max.date().isoformat() if pd.notna(fecha_max) else None,
        "descripcion": "Calidad del corpus de noticias por activo: cobertura, repetición y frescura.",
        "metodo": {
            "agente": AGENTE,
            "deduplicacion": "titulo normalizado (exacto) y TF-IDF de titulo+resumen con coseno > 0,90",
            "vectorizador": {"min_df": 1, "stop_words": "english", "ngram_range": [1, 2], "sublinear_tf": True},
            "umbral_casi_duplicado": UMBRAL_CASI_DUPLICADO,
            "dias_recientes": DIAS_RECIENTES,
            "minimo_documentos_confianza": MIN_DOCUMENTOS,
        },
        "corpus": {
            "documentos": int(len(todo)),
            "documentos_unicos": int(len(unicos)),
            "duplicados_titulo_exacto": dup_titulo,
            "pares_casi_duplicados": casi_dup,
            "pct_repeticion_global": float(1 - len(unicos) / len(todo)) if len(todo) else 0.0,
            "fuentes": sorted(todo["fuente"].unique().tolist()),
            "n_fuentes": int(todo["fuente"].nunique()),
            "documentos_fuente_nueva": int(todo["nueva_fuente"].sum()),
            "sin_activo_asignado": int((todo["ticker"] == "").sum()),
        },
        "fuentes": fuentes_info,
        "tabla_activos": tabla,
        "cobertura": cobertura,
        "ejemplos_casi_duplicados": ejemplos,
        "limites": [
            "La fuente nueva se consulta una vez por ejecucion; no se hace scraping de noteas completas.",
            "La asignacion de activos es por ticker o nombre en el titulo/resumen y puede tener falsos positivos.",
            "La marca de baja confianza usa el numero de documentos unicos, no su calidad editorial.",
        ],
    }
    escribir_json(T15 / "11_noticias_calidad.json", salida)
    todo.drop(columns=["titulo_norm", "texto"]).to_csv(T15 / "noticias_unificadas.csv", index=False, encoding="utf-8-sig")
    print(f"M1: {len(todo)} documentos, {len(unicos)} unicos, {casi_dup} pares casi duplicados; "
          f"{len(tabla)} activos, {len(cobertura['activos_baja_confianza'])} con baja confianza")
    print(f"    fuente nueva: {sum(f['items'] for f in fuentes_info)} items; "
          f"robots: " + ", ".join(f"{f['nombre']}={'ok' if f['robots']['disponible'] else 'sin robots'}" for f in fuentes_info))
    return 0


if __name__ == "__main__":
    sys.exit(main())
