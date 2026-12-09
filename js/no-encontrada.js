/* Página «no encontrada» (404.html) — Spec W14 G.5.2: una ruta inválida tiene salida clara. Muestra la dirección
   pedida (como texto, nunca como HTML), ofrece el Dashboard, el buscador y la Ayuda, y mueve el foco al encabezado. */
(function (global) {
  "use strict";
  if (typeof document === "undefined") return;
  const EIA = global.EIA, { $ } = global;
  EIA.modulo({
    id: "no-encontrada",
    async cargar() { return {}; },
    pintar() {
      // decodeURI puede fallar con una dirección mal codificada (%E0%A4%A): entonces se muestra tal cual
      const pedida = global.location.pathname + global.location.search;
      let texto = pedida; try { texto = decodeURI(pedida); } catch (e) { /* se deja codificada */ }
      $("#ruta-pedida").textContent = texto;
      // El botón «Buscar» lo atiende js/common.js (data-abrir-buscador), igual que en el aviso de ruta inválida
      EIA.ruta.enfocar();
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
