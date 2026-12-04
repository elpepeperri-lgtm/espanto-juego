# DECISIONES (tomadas sin preguntar, para revisar en la mañana)

- 2026-12-04 · Herramienta de capturas: `tools/captura.mjs` abre Edge en modo invisible y lo maneja desde node (sin descargar Playwright ni nada). Los fps que mide son de la PC con render por software, sirven para comparar antes/después, no son los del iPhone.
- 2026-12-04 · La noche corre con `noche.ps1`: la primera vuelta bifurca la sesión de hoy (conserva todo el contexto) y las siguientes siguen esa misma sesión bifurcada, para no chocar con la app abierta.
- 2026-12-04 · Permisos de la noche: lista cerrada (leer/editar solo dentro del proyecto, node, python, git sin force ni reset --hard). Lo que no está en la lista se rechaza solo, sin esperar a nadie. `node` y `python` técnicamente pueden tocar fuera de la carpeta; la regla de no hacerlo va en NOCHE.md.
- 2026-12-04 · Volver a un commit bueno: con `git revert` o `git restore --source=<commit> .` (no `reset --hard`, que borra trabajo sin rastro).
