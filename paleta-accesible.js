/* Generador de paletas accesibles: a partir de un color base crea una escala de 10 tonos
   (50-900) con luminosidad uniforme en OKLCH, mide el contraste de cada tono con texto blanco
   y negro (WCAG 2.2), sugiere su uso y exporta la escala como variables CSS o tokens JSON. */
(function () {
  "use strict";
  var raiz = document.getElementById("paleta-accesible");
  if (!raiz) return;

  // ---- color ----
  function hex2rgb(h) { h = h.replace("#", ""); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function rgb2hex(c) { return "#" + c.map(function (v) { v = Math.round(Math.min(1, Math.max(0, v)) * 255); return (v < 16 ? "0" : "") + v.toString(16); }).join(""); }
  function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function gam(v) { return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; }
  function rgb2oklch(c) {
    var r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    var L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    var A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    var B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return [L, Math.sqrt(A * A + B * B), Math.atan2(B, A)];
  }
  function oklch2rgb(L, C, H) {
    var A = C * Math.cos(H), B = C * Math.sin(H);
    var l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
    var m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
    var s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(gam);
  }
  function enGama(c) { return c.every(function (v) { return v >= -0.0005 && v <= 1.0005; }); }
  function aRgb(L, C, H) { // reduce el croma hasta que el color cabe en sRGB
    var c = oklch2rgb(L, C, H), i = 0;
    while (!enGama(c) && i++ < 40) { C *= 0.92; c = oklch2rgb(L, C, H); }
    return c;
  }
  function lumin(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  function contraste(a, b) { var x = lumin(a), y = lumin(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function nivel(r) { return r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "AA grande" : "No"; }

  var PASOS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  var LUZ = [0.97, 0.93, 0.86, 0.78, 0.69, 0.60, 0.51, 0.43, 0.35, 0.27];

  // ---- interfaz ----
  raiz.innerHTML =
    '<div class="pa-controles">' +
    '<label>Color base <input type="color" id="pa-color" value="#2a5db0"></label>' +
    '<label>Hexadecimal <input type="text" id="pa-hex" value="#2a5db0" size="8" spellcheck="false"></label>' +
    '<label>Nombre del token <input type="text" id="pa-nombre" value="primario" size="12" spellcheck="false"></label>' +
    '<label>Saturación <input type="range" id="pa-croma" min="20" max="140" value="100"> <output id="pa-croma-v">100 %</output></label>' +
    '</div>' +
    '<div class="pa-tabla-cont"><table class="pa-tabla"><caption>Escala generada y contraste de cada tono (WCAG 2.2)</caption>' +
    '<thead><tr><th scope="col">Tono</th><th scope="col">Muestra</th><th scope="col">Hex</th><th scope="col">Texto blanco encima</th><th scope="col">Texto negro encima</th><th scope="col">Uso sugerido</th></tr></thead><tbody></tbody></table></div>' +
    '<div class="pa-resumen" role="status" aria-live="polite"></div>' +
    '<div class="pa-export"><div role="tablist" aria-label="Formato de exportación">' +
    '<button type="button" role="tab" aria-selected="true" data-f="css">Variables CSS</button>' +
    '<button type="button" role="tab" aria-selected="false" data-f="json">Tokens JSON</button>' +
    '<button type="button" role="tab" aria-selected="false" data-f="scss">Sass</button></div>' +
    '<pre class="pa-codigo" tabindex="0" aria-label="Código para exportar"><code></code></pre>' +
    '<button type="button" class="btn btn-sm btn-outline-primary" id="pa-copiar">Copiar</button> ' +
    '<button type="button" class="btn btn-sm btn-outline-primary" id="pa-descargar">Descargar</button></div>';

  var $ = function (s) { return raiz.querySelector(s); };
  var formato = "css", escala = [];

  function genera() {
    var base = hex2rgb($("#pa-hex").value), lch = rgb2oklch(base);
    var factor = +$("#pa-croma").value / 100;
    $("#pa-croma-v").textContent = $("#pa-croma").value + " %";
    var blanco = [1, 1, 1], negro = [0, 0, 0];
    escala = PASOS.map(function (p, i) {
      // menos croma en los extremos, como en las paletas de los sistemas de diseño
      var curva = 1 - Math.pow(Math.abs(LUZ[i] - 0.6) / 0.45, 2) * 0.55;
      var c = aRgb(LUZ[i], lch[1] * factor * curva, lch[2]);
      return { paso: p, hex: rgb2hex(c), rgb: c, sobreBlanco: contraste(c, blanco), cBlanco: contraste(blanco, c), cNegro: contraste(negro, c) };
    });
    var nombre = ($("#pa-nombre").value || "color").trim().replace(/\s+/g, "-").toLowerCase();
    $(".pa-tabla tbody").innerHTML = escala.map(function (e) {
      var tb = e.cBlanco.toFixed(2), tn = e.cNegro.toFixed(2);
      return '<tr><th scope="row">' + nombre + "-" + e.paso + '</th>' +
        '<td><span class="pa-muestra" style="background:' + e.hex + ';color:' + (e.cBlanco >= e.cNegro ? "#fff" : "#000") + '">Aa</span></td>' +
        "<td><code>" + e.hex + "</code></td>" +
        '<td class="pa-' + (e.cBlanco >= 4.5 ? "ok" : e.cBlanco >= 3 ? "medio" : "no") + '">' + tb + " · " + nivel(e.cBlanco) + "</td>" +
        '<td class="pa-' + (e.cNegro >= 4.5 ? "ok" : e.cNegro >= 3 ? "medio" : "no") + '">' + tn + " · " + nivel(e.cNegro) + "</td>" +
        "<td>" + (e.cNegro >= 7 ? "Fondos (con texto oscuro)" : e.cBlanco < 3 ? "Bordes y decoración" : e.cBlanco < 4.5 ? "Iconos y texto grande" : "Texto y botones") + "</td></tr>";
    }).join("");
    var primeroTexto = escala.filter(function (e) { return e.sobreBlanco >= 4.5; })[0];
    var fondoClaro = escala.filter(function (e) { return e.cNegro >= 7; }).pop();
    $(".pa-resumen").innerHTML = (primeroTexto ? "Para <strong>texto sobre fondo blanco</strong> usa <code>" + nombre + "-" + primeroTexto.paso + "</code> o más oscuro. " : "Ningún tono alcanza 4,5:1 sobre blanco: oscurece el color base. ") +
      (fondoClaro ? "Para <strong>fondos claros</strong> con texto negro, hasta <code>" + nombre + "-" + fondoClaro.paso + "</code>. " : "") +
      "Un botón con texto blanco necesita al menos 4,5:1: elige un tono marcado como AA en la columna «Texto blanco encima».";
    pinta(nombre);
  }
  function codigo(nombre) {
    if (formato === "css") return ":root {\n" + escala.map(function (e) { return "  --" + nombre + "-" + e.paso + ": " + e.hex + ";"; }).join("\n") + "\n}\n";
    if (formato === "scss") return escala.map(function (e) { return "$" + nombre + "-" + e.paso + ": " + e.hex + ";"; }).join("\n") + "\n";
    var o = { color: {} }; o.color[nombre] = {};
    escala.forEach(function (e) { o.color[nombre][e.paso] = { $value: e.hex, $type: "color" }; });
    return JSON.stringify(o, null, 2) + "\n";
  }
  function pinta(nombre) { $(".pa-codigo code").textContent = codigo(nombre || ($("#pa-nombre").value || "color").trim().replace(/\s+/g, "-").toLowerCase()); }

  $("#pa-color").addEventListener("input", function () { $("#pa-hex").value = this.value; genera(); });
  $("#pa-hex").addEventListener("input", function () {
    if (/^#?[0-9a-f]{6}$/i.test(this.value.trim())) { var v = "#" + this.value.trim().replace("#", ""); $("#pa-color").value = v.toLowerCase(); genera(); }
  });
  $("#pa-nombre").addEventListener("input", genera);
  $("#pa-croma").addEventListener("input", genera);
  raiz.querySelectorAll('[role="tab"]').forEach(function (b) {
    b.addEventListener("click", function () {
      formato = b.dataset.f;
      raiz.querySelectorAll('[role="tab"]').forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
      pinta();
    });
  });
  $("#pa-copiar").addEventListener("click", function () {
    var t = $(".pa-codigo code").textContent, b = this;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = "Copiado"; setTimeout(function () { b.textContent = "Copiar"; }, 1500); }, function () {});
  });
  $("#pa-descargar").addEventListener("click", function () {
    var ext = { css: "css", json: "tokens.json", scss: "scss" }[formato];
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([$(".pa-codigo code").textContent], { type: "text/plain" }));
    a.download = "paleta." + ext; document.body.appendChild(a); a.click(); a.remove();
  });
  genera();
})();
