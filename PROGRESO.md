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
- 2026-12-03 · **Sorpresas 1–8** (`js/stealth.js`, `js/fire.js`, `js/envweapons.js`, `js3d/radar3d.js`, `js3d/storm3d.js`, `js3d/fire3d.js`, `js3d/fx3d.js`):
  - **Farol apagable (sigilo):** botón del farol (tecla F). Con el farol apagado todo se oscurece y los mitos solo te notan de cerca, si corres, si atacas o con un relámpago. Si te pierden, van al último sitio donde te vieron y buscan alrededor. Un ojo sobre cada uno lo muestra: rojo te ve, amarillo te busca. Golpe sin ser visto: x3 de daño (x1,6 a jefes).
  - **Sonido que se ve:** ondas en el borde de la pantalla del lado del ruido (rojo peligro, dorado robable, blanco pasos, cian ánimas).
  - **Impacto:** chispas 3D en el aire, golpe de cámara y sonido de cámara lenta en el parry perfecto y en los críticos.
  - **Tormenta:** cada rayo ilumina el monte con parpadeos, baja la niebla, deja ver siluetas de espantos y de la Patasola entre los árboles, y a veces una silueta cercana se vuelve real (emboscada).
  - **Lanzar el farol** (mantener el botón del farol, tecla G): bomba de fuego que quema a los cercanos y prende el pasto seco (manchas amarillas). El fuego se propaga, deja ceniza y la lluvia lo frena. Te quedas sin luz hasta recogerlo, y si cae al agua se apaga. Los enemigos que no te ven van a mirar dónde cayó (distracción).
  - **Entorno como arma:** atacar corriendo da un empujón que lanza lejos. Contra un árbol, una roca o una casa aturde y hace daño. A la quebrada honda, se lo lleva la corriente. Machetear un árbol tumba una rama sobre el enemigo más cercano bajo la copa (círculo rojo de aviso).
  - **Remates:** machete dorado sobre enemigos casi muertos o aturdidos. El siguiente golpe los remata con cámara lenta, chispas doradas y algo de vida. A los jefes, solo aturdidos y con menos del 12 %.
  - Capturas 11–13 en `capturas/`.

## Pendiente (en este orden)
1. Fase A del mundo abierto (vereda + Patasola + día y noche + aceite + mapa + guardado), con clima, noches especiales y persecución al amanecer.
2. Fases B–F y el resto de sorpresas.
3. Al final, el .ipa (Capacitor + GitHub Actions + Sideloadly).

## Notas técnicas
- Los cuerpos UBC usan un esqueleto estilo Unreal (`root`, `pelvis`, `spine_01`…). La GLB de animaciones de Godot usa otro esqueleto (`DEF-…`). Solución: convertir la FBX "Unreal" de la UAL a GLB en el navegador.
- La URL de descarga de itch dura 60 s: el script baja todos los archivos en paralelo.
- gltfpack fue bloqueado por el sistema de permisos y requiere aprobación del usuario.
- El navegador de pruebas del PC da ~27 fps tanto con la vista vieja como con la nueva: la cámara no bajó el rendimiento.
