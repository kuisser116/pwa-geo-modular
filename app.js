'use strict';

const CLAVE = 'pwa-geo-aviso-aceptado';
const ZONAS = [
  { id: 'cuernavaca', nombre: 'Cuernavaca Centro, Morelos', lat: 18.9242, lon: -99.2216 },
  { id: 'emiliano', nombre: 'Emiliano Zapata (UTEZ), Morelos', lat: 18.8783, lon: -99.2277 },
  { id: 'cdmx', nombre: 'Ciudad de México, Zócalo', lat: 19.4326, lon: -99.1332 },
  { id: 'guadalajara', nombre: 'Guadalajara Centro, Jalisco', lat: 20.6597, lon: -103.3496 },
  { id: 'monterrey', nombre: 'Monterrey Centro, Nuevo León', lat: 25.6866, lon: -100.3161 },
  { id: 'puebla', nombre: 'Puebla Centro, Puebla', lat: 19.0414, lon: -98.2063 },
  { id: 'merida', nombre: 'Mérida Centro, Yucatán', lat: 20.9674, lon: -89.5926 }
];

let ocupado = false;

/* ===== Utilidades pequeñas ===== */

// Atajo para buscar un elemento por id.
function $(id) { return document.getElementById(id); }

// Asegura dos dígitos (5 -> "05").
function dosDigitos(n) { return ('0' + n).slice(-2); }

// Convierte un timestamp a "hh:mm:ss".
function hora(ts) {
  const d = new Date(ts);
  return dosDigitos(d.getHours()) + ':' + dosDigitos(d.getMinutes()) + ':' + dosDigitos(d.getSeconds());
}

/* ===== Estado en pantalla ===== */

// Traduce el tipo de estado a su clase CSS.
function claseDe(tipo) {
  if (tipo === 'activa') return 'dot online';
  if (tipo === 'error') return 'dot offline';
  return 'dot';
}

// Pinta el puntito del encabezado.
function pintarBadge(clase, msg) {
  const b = $('badge-estado');
  if (b) { b.className = clase; b.title = msg; }
}

// Pinta el puntito de la barra de estado.
function pintarPunto(clase) {
  const p = $('punto-estado');
  if (p) p.className = clase;
}

// Pinta el texto de estado.
function pintarMensaje(msg) {
  const t = $('mensaje-estado');
  if (t) t.textContent = msg;
}

// Pinta los tres indicadores a la vez.
function estado(msg, tipo) {
  const clase = claseDe(tipo);
  pintarBadge(clase, msg);
  pintarPunto(clase);
  pintarMensaje(msg);
}

/* ===== Aviso ya aceptado (localStorage) ===== */

// ¿El usuario ya aceptó la tarjeta de pre-permiso?
function leerAviso() {
  try { return localStorage.getItem(CLAVE) === '1'; }
  catch (e) { return false; }
}

// Recuerda que el usuario ya aceptó la tarjeta.
function guardarAviso() {
  try { localStorage.setItem(CLAVE, '1'); }
  catch (e) { /* modo privado */ }
}

/* ===== Pintar el resultado ===== */

// Decide la etiqueta de precisión (manual o real).
function datosPrecision(manual, u) {
  if (manual) return { nivel: 'manual', etiqueta: 'Zona manual (referencia)', clase: 'manual' };
  return GeoHelper.clasificarPrecision(u.precisionMetros);
}

// Decide el nombre de la fuente de la ubicación.
function nombreFuente(manual, k) {
  if (manual) return 'Zona manual';
  return k.nivel === 'alta' ? 'GPS' : 'Wi-Fi / IP';
}

// Pinta la latitud con 6 decimales.
function pintarLatitud(u) { $('valor-latitud').textContent = Number(u.latitud).toFixed(6); }

// Pinta la longitud con 6 decimales.
function pintarLongitud(u) { $('valor-longitud').textContent = Number(u.longitud).toFixed(6); }

// Pinta el margen de error.
function pintarPrecision(u, manual) {
  $('valor-precision').textContent = (manual ? '≈ ' : '') + u.precisionMetros + ' m';
}

// Pinta la fuente (GPS, Wi-Fi/IP o manual).
function pintarFuente(fuente) { $('valor-fuente').textContent = fuente; }

// Pinta la hora de la lectura.
function pintarHora(u) { $('valor-hora').textContent = hora(u.timestamp); }

// Pinta la pastilla de precisión.
function pintarPastilla(k) {
  $('pastilla-precision').textContent = k.etiqueta;
  $('pastilla-precision').className = 'pastilla ' + k.clase;
}

// Muestra el bloque de resultado y oculta los avisos.
function mostrarResultado() {
  $('resultado').hidden = false;
  $('aviso-permiso').hidden = true;
  $('plan-b').hidden = true;
}

// Pinta una ubicación completa (real o manual).
function pintar(u, manual) {
  const k = datosPrecision(manual, u);
  const fuente = nombreFuente(manual, k);
  pintarLatitud(u);
  pintarLongitud(u);
  pintarPrecision(u, manual);
  pintarFuente(fuente);
  pintarHora(u);
  pintarPastilla(k);
  mostrarResultado();
  estado('Ubicación lista: ' + k.etiqueta + '.', 'activa');
}

/* ===== Avisos (pre-permiso y plan B) ===== */

// Oculta la tarjeta de pre-permiso.
function ocultarAviso() { $('aviso-permiso').hidden = true; }

// Oculta el plan B.
function ocultarPlanB() { $('plan-b').hidden = true; }

// Oculta ambos avisos.
function ocultarAvisos() { ocultarAviso(); ocultarPlanB(); }

// Muestra la tarjeta de pre-permiso.
function mostrarAviso() {
  $('aviso-permiso').hidden = false;
  ocultarPlanB();
  $('btn-confirmar-permiso').focus();
}

// Muestra el plan B (selector manual de zona).
function planB(msg, denegado) {
  ocultarAviso();
  $('plan-b-texto').textContent = msg + ' Puedes elegir una zona de referencia.';
  $('plan-b').hidden = false;
  $('nota-permiso').hidden = !denegado;
  $('select-zona').focus();
}

/* ===== Solicitar ubicación ===== */

// Pide la ubicación y pinta o muestra el plan B.
function solicitar() {
  if (ocupado) return;
  ocupado = true;
  ocultarAvisos();
  estado('Solicitando ubicación...', 'proceso');
  obtenerUbicacionActual()
    .then(function (u) { pintar(u, false); })
    .catch(function (e) { estado(e.message, 'error'); planB(e.message, e.codigo === 1); })
    .finally(function () { ocupado = false; });
}

// Decide qué hacer según el estado del permiso.
function decidirPorPermiso(p) {
  if (p === 'granted' || (p === 'prompt' && leerAviso())) { solicitar(); return; }
  if (p === 'denied') {
    estado('Permiso de ubicación bloqueado.', 'error');
    planB('El permiso de ubicación está bloqueado.', true);
    return;
  }
  mostrarAviso();
}

// Salvavidas cuando no se pudo consultar el permiso.
function decidirSinPermiso() {
  if (leerAviso()) solicitar();
  else mostrarAviso();
}

// Botón "Adjuntar mi ubicación": primero consulta el permiso.
function alPulsar() {
  estado('Consultando permiso...', 'proceso');
  consultarEstadoPermisoGeo()
    .then(decidirPorPermiso)
    .catch(decidirSinPermiso);
}

// El usuario aceptó la tarjeta: pide la ubicación.
function confirmar() {
  guardarAviso();
  ocultarAvisos();
  solicitar();
}

// El usuario dijo "Ahora no".
function cancelar() {
  ocultarAvisos();
  estado('No se solicitó la ubicación.', 'apagada');
}

/* ===== Zona manual (plan B) ===== */

// Crea una opción del selector de zonas.
function crearOpcion(z) {
  const o = document.createElement('option');
  o.value = z.id;
  o.textContent = z.nombre;
  $('select-zona').appendChild(o);
}

// Llena el selector con todas las zonas.
function poblar() {
  ZONAS.forEach(crearOpcion);
}

// Busca una zona por su id.
function buscarZona(id) {
  return ZONAS.filter(function (x) { return x.id === id; })[0];
}

// Convierte una zona en un objeto de ubicación manual.
function zonaComoUbicacion(z) {
  return { latitud: z.lat, longitud: z.lon, precisionMetros: 5000, timestamp: Date.now() };
}

// Usa la zona seleccionada como referencia manual.
function usarZona() {
  const z = buscarZona($('select-zona').value);
  if (!z) return;
  pintar(zonaComoUbicacion(z), true);
}

// Botón "Zona manual".
function alZonaManual() {
  planB('Puedes usar una zona de referencia.', false);
}

/* ===== Arranque ===== */

// Registra el Service Worker.
function registrarSW() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(function () {});
}

// Punto de entrada: conecta todo.
function iniciar() {
  estado('Sin ubicación todavía.', 'apagada');
  poblar();
  $('btn-ubicacion').addEventListener('click', alPulsar);
  $('btn-zona-manual').addEventListener('click', alZonaManual);
  $('btn-confirmar-permiso').addEventListener('click', confirmar);
  $('btn-cancelar-permiso').addEventListener('click', cancelar);
  $('btn-usar-zona').addEventListener('click', usarZona);
  registrarSW();
}

document.addEventListener('DOMContentLoaded', iniciar);
