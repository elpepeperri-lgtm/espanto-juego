# Progreso

## Hecho
- 2026-12-02 · Versión 2D completa publicada: https://elpepeperri-lgtm.github.io/espanto-juego/ (5 jefes, PWA).
- 2026-12-02 · Prueba 3D (`proto.html`): campesino y Patasola animados, farol con sombras, monte con quebrada, niebla, lluvia y luciérnagas. Capturas en `capturas/`.
- 2026-12-02 · Descargado solo lo necesario, con lecturas parciales del zip (`tools/zipremoto.py`):
  - animaciones UAL: 2,4 MB;
  - personajes UBC: 15,7 MB;
  - Three.js: 1 MB.
- 2026-12-02 · Nuevo diseño de mundo abierto escrito en `PLAN.md`.
- 2026-12-02 · Personajes nuevos (cuerpos UBC con animaciones convertidas), terreno de la vereda (`js/vereda.js`) y dibujo por trozos (`js3d/world3d.js`), estos dos aún sin conectar.
- 2026-12-03 · **Cámara libre en tercera persona** (`js3d/camera3d.js`):
  - se gira con el dedo y el joystick sigue a la cámara;
  - no atraviesa árboles ni casas;
  - botón para fijar objetivo;
  - se acomoda sola al correr;
  - sensibilidad 1–5 en pausa.
  - Capturas 5 a 10 en `capturas/`.
- 2026-12-03 · Sonido posicional según hacia dónde mira la cámara.

## Pendiente (en este orden)
1. Sorpresas 1–8 de `PLAN.md` §13: farol apagado y sigilo, sonido que se ve, impacto del parry, tormenta con siluetas, lanzar el farol con fuego, entorno como arma y remates.
2. Fase A del mundo abierto (vereda + Patasola + día y noche + aceite + mapa + guardado), con clima, noches especiales y persecución al amanecer.
3. Fases B–F y el resto de sorpresas.
4. Al final, el .ipa (Capacitor + GitHub Actions + Sideloadly).

## Notas técnicas
- Los cuerpos UBC usan un esqueleto estilo Unreal (`root`, `pelvis`, `spine_01`…). La GLB de animaciones de Godot usa otro esqueleto (`DEF-…`). Solución: convertir la FBX "Unreal" de la UAL a GLB en el navegador.
- La URL de descarga de itch dura 60 s: el script baja todos los archivos en paralelo.
- gltfpack fue bloqueado por el sistema de permisos y requiere aprobación del usuario.
- El navegador de pruebas del PC da ~27 fps tanto con la vista vieja como con la nueva: la cámara no bajó el rendimiento.
