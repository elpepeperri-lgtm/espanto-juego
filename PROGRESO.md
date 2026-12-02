# Progreso

## Hecho
- 2026-12-02 · Versión 2D completa publicada: https://elpepeperri-lgtm.github.io/espanto-juego/ (5 jefes, PWA).
- 2026-12-02 · Prueba 3D (`proto.html`): campesino y Patasola animados, farol con sombras, monte con quebrada, niebla, lluvia y luciérnagas. Capturas en `capturas/`.
- 2026-12-02 · Descargado solo lo necesario, con lecturas parciales del zip (`tools/zipremoto.py`):
  - animaciones UAL: 2,4 MB;
  - personajes UBC: 15,7 MB;
  - Three.js: 1 MB.
- 2026-12-02 · Nuevo diseño de mundo abierto escrito en `PLAN.md`.

## Pendiente
- Aprobación del plan y de la descarga de las animaciones con esqueleto Unreal (~5 MB).
- Fase A (ver PLAN.md §12).

## Notas técnicas
- Los cuerpos UBC usan un esqueleto estilo Unreal (`root`, `pelvis`, `spine_01`…). La GLB de animaciones de Godot usa otro esqueleto (`DEF-…`). Solución: convertir la FBX "Unreal" de la UAL a GLB en el navegador.
- La URL de descarga de itch dura 60 s: el script baja todos los archivos en paralelo.
- gltfpack fue bloqueado por el sistema de permisos y requiere aprobación del usuario.
