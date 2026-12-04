# DECISIONES (tomadas sin preguntar, para revisar en la mañana)

- 2026-12-04 · Herramienta de capturas: `tools/captura.mjs` abre Edge en modo invisible y lo maneja desde node (sin descargar Playwright ni nada). Los fps que mide son de la PC con render por software, sirven para comparar antes/después, no son los del iPhone.
- 2026-12-04 · La noche corre con `noche.ps1`: la primera vuelta bifurca la sesión de hoy (conserva todo el contexto) y las siguientes siguen esa misma sesión bifurcada, para no chocar con la app abierta.
- 2026-12-04 · Permisos de la noche: lista cerrada (leer/editar solo dentro del proyecto, node, python, git sin force ni reset --hard). Lo que no está en la lista se rechaza solo, sin esperar a nadie. `node` y `python` técnicamente pueden tocar fuera de la carpeta; la regla de no hacerlo va en NOCHE.md.
- 2026-12-04 · Volver a un commit bueno: con `git revert` o `git restore --source=<commit> .` (no `reset --hard`, que borra trabajo sin rastro).
- 2026-12-04 · C1 campesino: la luz de borde de los personajes estaba invertida (iluminaba toda la superficie y aplanaba la ropa); ahora es borde de verdad y también la tienen ropa, ruana y sombrero. De noche, los personajes tienen un tope suave de brillo para que el farol y la fogata no los quemen; de día, un relleno del cielo para que a contraluz no queden negros.
- 2026-12-04 · C1 farol: de día no alumbra (antes ponía la cara roja); de noche la luz sale 75 cm adelante y arriba de la mano, más suave, para alumbrar el camino sin quemar la ropa. La fogata del inicio alumbra menos de cerca (caída física).
- 2026-12-04 · C1 piel: la textura del cuerpo ya trae color de piel y se multiplicaba por el tono de cada personaje (caras rojas). Ahora se usa solo su luz y sombra, con el tono encima.
- 2026-12-04 · C1 ruana: lana con grupos de franjas cerca de los bordes (café oscuro, crema, terracota) y una fina crema en el centro. La terracota del centro parecía una raya de sangre: se quitó.
- 2026-12-04 · Herramientas: `captura('ruta.jpg')` dentro de --js toma varias fotos por corrida; `tools/hoja.py` junta capturas en una hoja para revisarlas.
