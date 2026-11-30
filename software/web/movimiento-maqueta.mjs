export const PUNTOS = [-6, -4.55, -1.65, 3.65, 6];

const TRAMOS = ["t_e1", "t_e2", "t_e3"];
const MEDIDAS = ["temp", "luz", "gas"];
const TIEMPO_SERVO = 700;
const limitar = (valor, maximo = 1) => Math.min(maximo, Math.max(0, valor));

export function estadoMaqueta(estado, ahora) {
  const ciclo = estado?.ciclo;
  const config = ciclo?.config ?? estado?.config;
  const velocidad = Number(estado?.conexion?.velocidad) || 1;
  const desde = Date.parse(ciclo?.fase_desde);
  const corte = Date.parse(ciclo?.detenido_en ?? ciclo?.fin);
  const ms = Number.isFinite(desde) ? Math.max(0, ((Number.isFinite(corte) ? corte : ahora) - desde) * velocidad) : 0;
  const estacion = limitar((ciclo?.estacion ?? 1) - 1, 2);
  const activa = !ciclo?.resultado && Boolean(ciclo);
  const fase = ciclo?.fase;
  const salida = fase === "SALIENDO";
  const marcha = fase === "AVANZANDO" || salida;
  const completado = ciclo?.resultado === "aprobada" || ciclo?.resultado === "rechazada";
  const midiendo = activa && ["DESPLEGANDO", "MIDIENDO", "RETIRANDO"].includes(fase);
  let x = PUNTOS[0];

  if (completado) {
    x = PUNTOS[4];
  } else if (marcha) {
    const indice = salida ? 3 : estacion;
    const duracion = Number(config?.[salida ? "t_salida" : TRAMOS[indice]]);
    const porTiempo = salida || Number(config?.modo_posicion) === 0;
    // La llegada solo se confirma cuando el controlador cambia de fase.
    const avance = porTiempo && duracion > 0 ? limitar(ms / duracion, 0.98) : 0;
    x = PUNTOS[indice] + (PUNTOS[indice + 1] - PUNTOS[indice]) * avance;
  } else if (ciclo && ["DESPLEGANDO", "MIDIENDO", "RETIRANDO"].includes(fase)) {
    x = PUNTOS[estacion + 1];
  }

  let servo = 0;
  if (midiendo && estacion > 0) {
    if (fase === "DESPLEGANDO") servo = limitar(ms / TIEMPO_SERVO);
    if (fase === "MIDIENDO") servo = 1;
    if (fase === "RETIRANDO") servo = 1 - limitar(ms / TIEMPO_SERVO);
  }

  return {
    x, estacion, ms, servo,
    marcha: activa && marcha,
    midiendo,
    senales: MEDIDAS.map((tipo, i) => {
      const prueba = ciclo?.pruebas?.find((p) => p.tipo === tipo);
      if (typeof prueba?.ok === "boolean") return prueba.ok ? "ok" : "falla";
      return midiendo && i === estacion ? "activa" : "espera";
    }),
    pwm: [config?.pwm_banda1 ?? 0, config?.pwm_banda2 ?? 0],
  };
}
