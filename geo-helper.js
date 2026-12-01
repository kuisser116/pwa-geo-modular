'use strict';

// Opciones por defecto recomendadas por la guía (Tema 6.3).
const OPCIONES_DEFECTO = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 };

// Traduce el código de error de geolocalización a un mensaje legible.
function traducirErrorGeolocalizacion(e) {
  const c = e && e.code;
  if (c === 1) return 'Permiso de ubicación denegado. Puedes ingresar tu zona manualmente.';
  if (c === 2) return 'No fue posible determinar tu ubicación (GPS o Wi-Fi no disponible).';
  if (c === 3) return 'Se agotó el tiempo de espera intentando obtener las coordenadas.';
  return 'Ocurrió un error inesperado al consultar la ubicación.';
}

// ¿El navegador soporta geolocalización?
function soportaGeolocalizacion() {
  return 'geolocation' in navigator;
}

// Une las opciones del usuario con las de por defecto.
function opcionesConDefecto(opciones) {
  return Object.assign({}, OPCIONES_DEFECTO, opciones || {});
}

// Convierte la posición nativa en un objeto simple.
function armarUbicacion(p) {
  return {
    latitud: p.coords.latitude,
    longitud: p.coords.longitude,
    precisionMetros: Math.round(p.coords.accuracy),
    timestamp: p.timestamp
  };
}

// Convierte el error nativo en un Error con mensaje y código.
function armarError(e) {
  const err = new Error(traducirErrorGeolocalizacion(e));
  err.codigo = e && e.code;
  return err;
}

// Lectura única de la posición actual, envuelta en Promesa.
function obtenerUbicacionActual(opciones) {
  return new Promise(function (resolve, reject) {
    if (!soportaGeolocalizacion()) {
      reject(new Error('Este navegador no soporta geolocalización.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      function (p) { resolve(armarUbicacion(p)); },
      function (e) { reject(armarError(e)); },
      opcionesConDefecto(opciones)
    );
  });
}

// Consulta el estado del permiso sin abrir el diálogo nativo.
function consultarEstadoPermisoGeo() {
  if (!('permissions' in navigator) || !navigator.permissions.query) return Promise.resolve('prompt');
  return navigator.permissions.query({ name: 'geolocation' })
    .then(function (r) { return r.state; })
    .catch(function () { return 'prompt'; });
}

// Clasifica la precisión: <30 m es GPS alta; el resto aproximada.
function clasificarPrecision(metros) {
  const n = Number(metros);
  if (!isFinite(n)) return { nivel: 'desconocida', etiqueta: 'Precisión desconocida', clase: 'manual' };
  if (n < 30) return { nivel: 'alta', etiqueta: 'Precisión GPS alta', clase: 'alta' };
  return { nivel: 'aproximada', etiqueta: 'Ubicación aproximada (Wi-Fi / IP)', clase: 'aproximada' };
}

// Expone el módulo reutilizable para cualquier app.
if (typeof window !== 'undefined') {
  window.GeoHelper = {
    obtenerUbicacionActual: obtenerUbicacionActual,
    consultarEstadoPermisoGeo: consultarEstadoPermisoGeo,
    clasificarPrecision: clasificarPrecision,
    traducirErrorGeolocalizacion: traducirErrorGeolocalizacion
  };
}
