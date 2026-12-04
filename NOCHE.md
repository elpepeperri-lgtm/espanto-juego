# MODO NOCTURNO: reglas y pedido completo (de Andrés, 2026-12-04)

## Cómo trabajar (Parte A)
- Ciclo de cada tarea: elegir la siguiente tarea de PLAN.md → implementarla → probarla → tomar capturas → criticarlas con dureza, como un director de arte exigente → corregir hasta que se vea bien → commit en git → siguiente.
- No preguntar nada. Decidir y anotar en DECISIONES.md.
- No romper el juego: commit después de cada tarea. Si algo se rompe y no se arregla en 20 minutos, volver al último commit bueno (`git revert` o `git restore --source=<commit> .`) y probar otro enfoque.
- Publicar en GitHub Pages (`git push origin main`) solo versiones que funcionen, al terminar cada bloque grande. Subir el número de caché en sw.js (espanto-vNN) al publicar.
- Capturas de cada bloque en capturas/noche/ con nombres claros de antes y después (ej. `c1-campesino-noche-antes.jpg`, `c1-campesino-noche-despues.jpg`).
- Al terminar: REPORTE_MAÑANA.md corto (qué cambió, qué capturas mirar, el link https://elpepeperri-lgtm.github.io/espanto-juego/ y qué falta) y crear logs/TERMINADO.
- Trabajar solo dentro de C:\juego-bacano. Nada de instalar programas ni descargar (límite total 50 MB; Andrés está con datos del celular).
- El .ipa NO se arma esta noche (solo al final del juego completo).

## Criterio de "quedó bien" (Parte B)
- Nada atraviesa nada: ni ropa con cuerpo, ni objetos con manos, ni animales con personas, ni cámara con personajes.
- Nada flota ni parpadea (sin z-fighting).
- Cada acción tiene respuesta de sonido y de imagen.
- No hay errores en la consola.
- Se mantiene la meta de rendimiento (medirla).
- Un desconocido que vea la captura diría que es un juego indie comercial, no un prototipo.

## Mejoras visuales en orden (Parte C)
1. CAMPESINO: de noche se ve como silueta negra plana; en el inicio se ve amarillo quemado. Color real, sin brillo propio, que el farol no lo queme. Rim light de luna para que la ropa se lea de noche. Ruana de lana tejida de colores tierra con franjas, de día y de noche (confirmar que no hay tela rasgada). Primeros planos frente, lado, espalda, corriendo y atacando, de día y de noche.
2. FAROLES Y LUZ DE NOCHE: hoy son cubos amarillos con halo gigante. Faroles de hierro y vidrio con brillo moderado y círculo de luz cálida en el suelo. Luz de luna azul suave, luz que sale de ventanas y puertas a la calle, siluetas de casas que se lean. La noche misteriosa, no negra.
3. BOSQUE (hoy parece plantación en fila): distribución natural con ruido (grupos densos, claros, trochas). Capas: árboles altos que sobresalen, dosel medio, sotobosque con heliconias, helechos, platanillo y matas. Bejucos colgando, troncos caídos, raíces, piedras con musgo, hojarasca. Troncos con forma y corteza variada (hoy cilindros lisos). Rayos de luz entre las hojas de día; niebla baja de noche.
4. SUELO Y PASTO: pasto denso con instancing, alturas variadas, con viento; más flores, piedras, charcos y barro. Empedrado en la plaza y tierra en las calles.
5. RÍO (hoy blanco brillante): agua oscura y transparente, corriente visible, espuma solo en piedras y orillas, orillas con piedras y plantas.
6. CIELO: montañas de la cordillera a lo lejos, nubes con volumen, perspectiva atmosférica. De noche luna y estrellas; con lluvia, nubes que tapan la luna.
7. PUEBLO: plaza vacía en el centro → ceiba o fuente central, bancos, puestos y gente que se mueve por la plaza según la hora.
8. PANTALLA DE INICIO: mantenerla (está excelente). Solo corregir el campesino quemado y agregar algún relámpago que ilumine la escena de vez en cuando.
9. RENDIMIENTO: 60 fps en iPhone como meta. Instancing, LODs, culling y calidad automática que baja primero sombras y resolución, nunca los personajes.

## Sorpresas (Parte D), sin texto
Primero, en REPORTE_MAÑANA.md: cuáles de las sorpresas pedidas antes están hechas (apagar el farol, ondas de sonido, tormenta con rayos, lanzar el farol, fusión de ataques, entorno como arma, mitos que se pelean, persecución al amanecer, noches especiales, mula, mitos secretos y clima). Luego:
1. Inicio inolvidable: atardecer con fiesta en el pueblo (música, voladores, gente bailando). Cae la noche, se apagan los faroles, un grito, la Patasola se lleva a un niño hacia el monte. Persecución por el bosque con cámara cinematográfica. Enganchado en los primeros 3 minutos.
2. La abuela junto al fogón: al acercarte cuenta la historia del siguiente mito con sombras chinescas animadas en la pared (sin palabras): la pista de cómo encontrarlo y vencerlo.
3. Tejo en la tienda: minijuego de lanzar el tejo a las mechas, que explotan con chispa y estruendo. Ganar da recompensas.
4. Sustos bien hechos: el farol parpadea, sombras entre los árboles, huellas que aparecen solas, un silbido lejano que se acerca. Raros y bien medidos.
5. Música que reacciona: tranquila de día (bambuco o pasillo con tiple, sintetizado), tambores tensos con un mito cerca.
6. Álbum de espantos: libro con dibujos que se llena con cada mito descubierto, sus ataques robados y sus fusiones.
7. Fiestas del pueblo: tras vencer cada mito, voladores, música y comida, y se desbloquea algo nuevo.
8. Lugares secretos con vista: miradores escondidos donde la cámara muestra el valle y das con un tesoro.
9. Jefe final épico: El Espanto, batalla en varias fases usando todos los ataques robados.
Regla de ritmo: nunca más de 2 minutos sin que pase algo (encuentro, hallazgo, susto o vista bonita). Si hay caminatas largas y vacías, agregar contenido o viajes rápidos (mula o fogatas).
Siempre: sin texto (salvo el logo del título), PWA, sin internet, pocos datos, todo lo posible generado por código.

## Notas técnicas para la noche
- Servidor local: http://localhost:8080 (noche.ps1 lo arranca con `python -I tools/devserver.py 8080`).
- Probar y capturar SIN navegador visible: `node tools/captura.mjs --out capturas/noche/NOMBRE.jpg --js "await jugar(); await hora(0.8); await foto({x:180*40,y:186*40},10,6,12,1); await espera(3000)" --fps`
  - Devuelve JSON con `errores` de consola y `fps` (render por software: sirve para comparar, no es el iPhone).
  - Ayudas dentro de --js: `jugar()` (sale del título), `hora(c)` (0.42 día, 0.535 atardecer, 0.8 noche), `foto(at, dx, dy, dz, lookY)` (cámara fija mirando a `at` en px del juego, 40 px = 1 m), `sinFoto()`, `espera(ms)`, `G_()` (estado del juego), `medirFps()`. Sin `jugar()` se captura la pantalla de título.
  - Para ver la captura, leer la imagen con la herramienta Read.
- Lugares (en metros; multiplicar por 40 para px): plaza del pueblo (180, 186), monte (78, 175), una ceiba en (98.6, 171.5), río en x≈300–310 (puntos de `Explore.world.rio`), niebla (105, 22), páramo (230, 18). Personajes: `G.npcs` (ids cabrera, cura, madre, tendero, abuelo, barrendera, arriero, ninoplaza, kid).
- Validar JS antes de probar: `node --input-type=module --check < archivo.js`.
- En scripts Python de parches dentro de Bash, las barras invertidas se colapsan: usar `chr(92)` o la herramienta Edit para líneas con `\`.
- Código: js3d/ (3D: chars3d personajes, cloth3d ruana y faldas, world3d mundo y agua, sky3d cielo, post3d posproceso, camera3d cámara, explore3d utilería del pueblo, animals3d animales, main3d arranque) y js/ (lógica: explore, vereda mapa, ui, icons, audio).
