# Fase 3 — Informe final

**Archivo para subir al aula virtual:** `Informe_Final_MotoCheck_Rendon_Ocampo.docx` (o el PDF de la misma carpeta).

La estructura sigue la guía *Cómo hacer informes* (APA 7) de la Facultad:

| Guía | En el informe |
|---|---|
| 1. Portada | Página 1 |
| 2–4. Tabla de contenido, de figuras y de anexos | Páginas 2–5 (más una lista de tablas) |
| 5. Introducción (3 párrafos) | Sección 1 |
| 6. Objetivo general + 4 específicos | Sección 2 |
| 7.1 Estado del arte: definiciones, historia, normatividad | 3.1 (problema, justificación, antecedentes, historia, normas, glosario) |
| 7.2 Desarrollo del producto | 3.2 (títulos, metodología, proceso, arquitectura, plano ISA, estados, conexiones, software) |
| 7.3 Tabla con nombre, foto, componentes, herramientas e insumos | 3.3 (Tablas 6 y 7) |
| 7.4 Cálculos | 3.4 (ADC, LEDs, PWM, corriente, tiempo de ciclo, umbrales) |
| 7.5 Simulación (imágenes) | 3.5 (panel con maqueta 3D en Three.js y simulador) |
| 7.6 Evidencias del montaje físico | 3.6 (Figuras 7–10) |
| — Resultados y discusión | 3.7 (datos reales de `docs/bitacora.md`) |
| 8–10. Conclusiones, agradecimientos, referencias (sangría francesa) | Secciones 4–6 |

Los números de página de las tablas de contenido vienen calculados. Si Word los muestra corridos después de editar, clic derecho sobre la tabla → *Actualizar campos* → *Actualizar toda la tabla*.

## Regenerar

```bash
npm install docx@9                      # una sola vez, en cualquier carpeta
cd figuras && node generar_figuras.cjs && for f in fig_*.svg; do rsvg-convert -z 1.5 "$f" -o "${f%.svg}.png"; done && cd ..
NODE_PATH=<esa carpeta>/node_modules node generar_informe.cjs
```

- Texto: `informe_texto.cjs`. Estructura, tablas y figuras: `generar_informe.cjs`.
- Diagramas editables (SVG): `figuras/generar_figuras.cjs`. La gráfica de lecturas usa los datos de la bitácora.
- Fotos: `preparar_fotos.py` recorta las fotos del montaje (sin rostros) y arma los collages.
