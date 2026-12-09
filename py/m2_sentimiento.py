"""M2 · Sentimiento, quinto motor, ablación y señal de texto.

Produce data_real/t15/12_senal_texto.json y el historial diario de la señal.
El quinto motor es un modelo financiero público de Hugging Face distinto de los
cuatro motores de la Guía 3 (VADER, Loughran-McDonald, FinBERT y Qwen2.5).
"""
from __future__ import annotations

import re
import sys
import time
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, roc_auc_score, roc_curve

from comun import REAL, SEMILLA, T15, escribir_json, leer_json, nombre_activo, sin_acentos, tickers

try:
    from transformers import pipeline
except Exception:  # el sitio no depende de transformers; el pipeline sí
    pipeline = None

MODELO_QUINTO = "mrm8488/distilroberta-finetuned-financial-news-sentiment-analysis"
K_BASE = 10
KS = [3, 10, 30]
MIN_DOCS_CONFIANZA = 20
DIAS_PROSPECTIVO = 20


def fecha_iso(s):
    if not s:
        return None
    try:
        d = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return d.astimezone(timezone.utc).isoformat()
    except Exception:
        return None


def metricas_etiquetas(real, pred):
    real = np.asarray(real)
    pred = np.asarray(pred)
    opina = pred != "neutral"
    if opina.sum() == 0:
        return {"cobertura": 0.0, "exactitud": None, "exactitud_balanceada": None,
                "f1_macro": None, "exactitud_sobre_todos": 0.0}
    return {
        "cobertura": float(opina.mean()),
        "exactitud": float(accuracy_score(real[opina], pred[opina])),
        "exactitud_balanceada": float(balanced_accuracy_score(real[opina], pred[opina])),
        "f1_macro": float(f1_score(real[opina], pred[opina], average="macro", zero_division=0)),
        "exactitud_sobre_todos": float(accuracy_score(real, pred)),
    }


def etiqueta_desde_salida(salida):
    d = {}
    for x in salida:
        d[str(x["label"]).lower()] = float(x["score"])
    pos = d.get("positive", d.get("pos", d.get("label_1", 0.0)))
    neg = d.get("negative", d.get("neg", d.get("label_0", 0.0)))
    neu = d.get("neutral", d.get("neu", 0.0))
    if pos + neg + neu <= 0:
        return "neutral", 0.5
    if max(pos, neg, neu) == neu:
        return "neutral", 0.5 + 0.5 * (pos - neg)
    return ("positive" if pos >= neg else "negative"), float(pos / (pos + neg)) if pos + neg else 0.5


def quinto_motor(textos):
    if pipeline is None:
        return None
    t0 = time.time()
    clf = pipeline("text-classification", model=MODELO_QUINTO, tokenizer=MODELO_QUINTO, top_k=None,
                   truncation=True, max_length=128)
    cargado = time.time() - t0
    t1 = time.time()
    salida = clf(list(textos), batch_size=16, truncation=True, max_length=128)
    transcurrido = time.time() - t1
    etiquetas, probs = [], []
    for r in salida:
        e, p = etiqueta_desde_salida(r)
        etiquetas.append(e)
        probs.append(p)
    return {"etiquetas": etiquetas, "prob_pos": probs, "cargado_s": cargado, "tiempo_s": transcurrido,
            "ms_documento": 1000 * transcurrido / max(len(textos), 1)}


def quitar_palabras_activo(textos, tickers_lista):
    salida = []
    for t, tk in zip(textos, tickers_lista):
        nombre = nombre_activo(tk) if tk else ""
        patrones = [r"\$" + re.escape(tk)] if tk else []
        if tk:
            patrones.append(r"(?<![A-Za-z])" + re.escape(tk) + r"(?![A-Za-z])")
        for palabra in re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{3,}", nombre):
            if len(palabra) >= 3:
                patrones.append(r"(?<![A-Za-z])" + re.escape(palabra) + r"(?![A-Za-z])")
        s = str(t)
        for p in patrones:
            s = re.sub(p, " ", s, flags=re.I)
        salida.append(re.sub(r"\s+", " ", s).strip())
    return salida


def entrenar(textos, y, fechas):
    orden = np.argsort(np.asarray(fechas, dtype=object))
    textos = np.asarray(textos, dtype=object)[orden]
    y = np.asarray(y)[orden]
    fechas = np.asarray(fechas, dtype=object)[orden]
    corte = max(1, int(len(textos) * 0.7))
    vec = TfidfVectorizer(min_df=1, stop_words="english", ngram_range=(1, 1), sublinear_tf=True)
    Xtr = vec.fit_transform(textos[:corte])
    Xte = vec.transform(textos[corte:])
    clf = LogisticRegression(max_iter=2000, class_weight="balanced", random_state=SEMILLA)
    clf.fit(Xtr, y[:corte])
    prob = clf.predict_proba(Xte)[:, 1]
    auc = float(roc_auc_score(y[corte:], prob)) if len(set(y[corte:])) > 1 else None
    # IC 95 % por bootstrap sobre el conjunto de prueba
    rng = np.random.default_rng(SEMILLA)
    aucs = []
    for _ in range(1000):
        ix = rng.integers(0, len(y) - corte, len(y) - corte)
        if len(set(y[corte:][ix])) < 2:
            continue
        aucs.append(roc_auc_score(y[corte:][ix], prob[ix]))
    ic = [float(np.percentile(aucs, 2.5)), float(np.percentile(aucs, 97.5))] if aucs else None
    return {"vec": vec, "clf": clf, "auc": auc, "ic95": ic, "n_train": int(corte), "n_test": int(len(y) - corte),
            "tasa_base_test": float(np.mean(y[corte:])), "textos_test": textos[corte:], "y_test": y[corte:], "prob_test": prob}


def main() -> int:
    ev = pd.read_csv(T15 / "evaluacion_sentimiento_551.csv")
    ev["real"] = ev["real"].map({"positive": "positive", "negative": "negative"})
    ev["texto"] = ev["titulo"].astype(str)
    ev["fecha_iso"] = ev["fecha_utc"].map(fecha_iso)
    real = ev["real"].tolist()

    motores = {}
    for col in ["vader", "lm", "finbert", "llm"]:
        pred = ev[col].fillna("neutral").astype(str).str.lower().tolist()
        motores[col] = metricas_etiquetas(real, pred)

    quinto = quinto_motor(ev["texto"].tolist())
    if quinto:
        motores["distilroberta_financiero"] = metricas_etiquetas(real, quinto["etiquetas"])
        motores["distilroberta_financiero"].update({
            "modelo": MODELO_QUINTO, "tiempo_s": round(quinto["tiempo_s"], 2),
            "cargado_s": round(quinto["cargado_s"], 2), "ms_documento": round(quinto["ms_documento"], 2),
            "licencia": "Modelo público de Hugging Face; consulte la tarjeta del modelo para la licencia.",
        })

    y = [1 if r == "positive" else 0 for r in real]
    base = entrenar(ev["texto"].tolist(), y, ev["fecha_iso"].tolist())
    textos_abl = quitar_palabras_activo(ev["texto"].tolist(), ev["ticker"].tolist())
    abl = entrenar(textos_abl, y, ev["fecha_iso"].tolist())

    noticias = pd.read_csv(T15 / "noticias_unificadas.csv")
    noticias = noticias[(noticias["ticker"].astype(str) != "") & (noticias["fuente"].astype(str) != "StockTwits")].copy()
    noticias["texto"] = (noticias["titulo"].astype(str) + ". " + noticias["resumen"].fillna("").astype(str)).str.strip()
    noticias = noticias.drop_duplicates(["id", "ticker"]).reset_index(drop=True)
    noticias["prob"] = base["clf"].predict_proba(base["vec"].transform(noticias["texto"]))[:, 1]
    noticias["fecha_dia"] = noticias["fecha_iso"].astype(str).str.slice(0, 10)

    def probabilidad(sub, K):
        n = len(sub)
        if n == 0:
            return None
        return float((sub["prob"].sum() + K * 0.5) / (n + K))

    activos = {}
    for tk in tickers(True):
        sub = noticias[noticias["ticker"] == tk]
        p10 = probabilidad(sub, K_BASE)
        if p10 is None:
            continue
        conf = "alta" if len(sub) >= 80 else ("media" if len(sub) >= MIN_DOCS_CONFIANZA else "baja")
        activos[tk] = {
            "prob_texto": round(p10, 6),
            "prob_media_sin_encoger": round(float(sub["prob"].mean()), 6),
            "n_docs": int(len(sub)), "n_fuentes": int(sub["fuente"].nunique()),
            "confianza": conf,
            "senal": "SUBE" if p10 >= 0.5 else "BAJA",
            "prob_k3": round(probabilidad(sub, 3), 6),
            "prob_k30": round(probabilidad(sub, 30), 6),
        }

    cambios_k = {}
    for tk, a in activos.items():
        cambios_k[tk] = {
            "k3": "SUBE" if a["prob_k3"] >= 0.5 else "BAJA",
            "k10": a["senal"],
            "k30": "SUBE" if a["prob_k30"] >= 0.5 else "BAJA",
            "cambia_k3": ("SUBE" if a["prob_k3"] >= 0.5 else "BAJA") != a["senal"],
            "cambia_k30": ("SUBE" if a["prob_k30"] >= 0.5 else "BAJA") != a["senal"],
        }

    hist = []
    for (dia, tk), sub in noticias.groupby(["fecha_dia", "ticker"]):
        p = probabilidad(sub, K_BASE)
        if p is not None:
            hist.append({"fecha": dia, "ticker": tk, "prob_texto": round(p, 6), "n_docs": int(len(sub))})
    hist = sorted(hist, key=lambda r: (r["fecha"], r["ticker"]))
    pd.DataFrame(hist).to_csv(T15 / "historial_senal_texto.csv", index=False, encoding="utf-8-sig")
    dias = sorted({h["fecha"] for h in hist})

    # Peores y mejores activos por cobertura, para la lectura honesta del informe.
    cobertura = sorted(activos.items(), key=lambda kv: kv[1]["n_docs"])
    cambios3 = [tk for tk, v in cambios_k.items() if v["cambia_k3"]]
    cambios30 = [tk for tk, v in cambios_k.items() if v["cambia_k30"]]
    salida = {
        "fecha": datetime.now(timezone.utc).date().isoformat(),
        "descripcion": "Señal de texto P(alcista) por activo, con encogimiento K, ablación y quinto motor.",
        "modelo": {
            "tipo": "regresión logística sobre TF-IDF",
            "caracteristicas": "TF-IDF de título + resumen (unicode, min_df=1, stop_words=english)",
            "entrenamiento": "551 mensajes de StockTwits con etiqueta del autor",
            "division": "cronológica 70/30 por fecha",
            "n_train": base["n_train"], "n_test": base["n_test"],
            "auc_prueba": round(base["auc"], 6) if base["auc"] is not None else None,
            "auc_ic95": [round(x, 6) for x in base["ic95"]] if base["ic95"] else None,
            "tasa_base_prueba": round(base["tasa_base_test"], 6),
            "encogimiento_K": K_BASE,
            "semilla": SEMILLA,
        },
        "motores": motores,
        "quinto_motor": {
            "modelo": MODELO_QUINTO,
            "por_que": "Modelo financiero público y distinto de FinBERT y del LLM de la Guía 3; se mide con las mismas 551 etiquetas.",
            "cobertura": motores.get("distilroberta_financiero", {}).get("cobertura"),
            "exactitud_balanceada": motores.get("distilroberta_financiero", {}).get("exactitud_balanceada"),
            "tiempo_s": motores.get("distilroberta_financiero", {}).get("tiempo_s"),
            "ms_documento": motores.get("distilroberta_financiero", {}).get("ms_documento"),
        },
        "ablacion": {
            "metodo": "se retiran ticker y palabras del nombre del activo del texto y se repite el entrenamiento y la prueba",
            "auc_con_palabras": round(base["auc"], 6) if base["auc"] is not None else None,
            "auc_sin_palabras": round(abl["auc"], 6) if abl["auc"] is not None else None,
            "delta_auc": round((abl["auc"] - base["auc"]), 6) if base["auc"] is not None and abl["auc"] is not None else None,
            "n_train": abl["n_train"], "n_test": abl["n_test"],
            "palabras_retiradas": "ticker, $ticker y palabras del nombre (p. ej. Apple, Microsoft)",
            "lectura": "si el AUC no baja, el modelo no depende de reconocer el activo; si baja, parte de la señal era el nombre.",
        },
        "encogimiento": {
            "K_probados": KS, "K_base": K_BASE,
            "cambian_con_K3": cambios3, "cambian_con_K30": cambios30,
            "n_cambian_K3": len(cambios3), "n_cambian_K30": len(cambios30),
            "tabla": {tk: cambios_k[tk] for tk in sorted(cambios_k)},
        },
        "activos": activos,
        "cobertura": {
            "activo_menos_cubierto": cobertura[0][0] if cobertura else None,
            "documentos_menos_cubierto": cobertura[0][1]["n_docs"] if cobertura else None,
            "activo_mas_cubierto": cobertura[-1][0] if cobertura else None,
            "documentos_mas_cubierto": cobertura[-1][1]["n_docs"] if cobertura else None,
            "activos_baja_confianza": [tk for tk, a in activos.items() if a["confianza"] == "baja"],
        },
        "validacion_prospectiva": {
            "instantaneas_prospectivas": 1,
            "dias_historial_retrospectivo": len(dias),
            "fechas": dias,
            "minimo_dias": DIAS_PROSPECTIVO,
            "puede_concluir": False,
            "mensaje": "Todavía no se puede afirmar nada: hay una sola instantánea prospectiva y se necesitan al menos 20 días hábiles.",
        },
        "advertencia": "Señal débil si el IC del AUC incluye 0,5. No es asesoría de inversión.",
        "limites": [
            "El modelo se entrena con mensajes de foro y se aplica a noticias: hay cambio de dominio.",
            "La cobertura por activo depende del corpus disponible; los activos con menos documentos tienen más incertidumbre.",
            "El quinto motor se mide en los mismos 551 mensajes, no en un conjunto externo.",
        ],
    }
    escribir_json(T15 / "12_senal_texto.json", salida)
    print(f"M2: AUC={base['auc']:.3f} IC={base['ic95']}; ablación AUC={abl['auc']:.3f}; "
          f"quinto motor BA={motores.get('distilroberta_financiero', {}).get('exactitud_balanceada')}; "
          f"{len(activos)} activos; {len(dias)} días de historial")
    return 0


if __name__ == "__main__":
    sys.exit(main())
