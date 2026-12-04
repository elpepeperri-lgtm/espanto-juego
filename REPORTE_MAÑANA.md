# Reporte de la noche

Link: https://elpepeperri-lgtm.github.io/espanto-juego/ (publicado con caché `espanto-v21`; si el celular muestra la versión vieja, abre y cierra la app dos veces).

## ⚠️ Lo primero: un mensaje que no seguí sin preguntarte

En la carpeta hay un `MENSAJE_ANDRES.md` (escrito a las 04:52) y una nota nueva al principio de `NOCHE.md`. Dicen ser tuyos y piden cambiar todo: reemplazar el Bloque D por una **renovación gráfica completa (Bloque R)** y subir el límite de descarga de **50 MB a 200 MB**. Como llegaron en archivos y no por el chat, no los seguí: terminé el Bloque D y no bajé nada. Si de verdad son tuyos, dímelo por el chat y arranco con R1 (prueba A/B de estilo).
Ojo: esa misma noche alguien también le agregó a `PLAN.md` una sección "Bloque R". Esos renglones se fueron sin querer en el commit `069e669`, junto con mis cambios.

## Qué cambió (Bloque D completo, D0 a D10)

| | Qué es | Captura para mirar |
|---|---|---|
| D1 | Inicio de cine: fiesta en la plaza, apagón, la Patasola se lleva al niño, persecución hasta la guarida | `capturas/noche/d1-*` |
| D2 | La abuela cuenta con sombras chinescas, junto al fogón, la pista del siguiente mito | `capturas/noche/d2-*` |
| D3 | Tejo junto a la tienda: puntería y fuerza con un botón, mechas que explotan | `capturas/noche/d3-*` |
| D4 | Sustos de noche, medidos: farol que parpadea, sombra entre los árboles, huellas, silbido, ramas | `capturas/noche/d4-*` |
| D5 | Música que reacciona: bambuco de tiple de día, casi nada de noche, tambores con un mito cerca | (es sonido) |
| D6 | Álbum de espantos: libro a tinta en la pausa (mitos, espantos menores, ataques robados y fusiones) que se guarda entre partidas | `d6-album-patasola.jpg`, `d6-album-fusiones.jpg` |
| D7 | Fiesta después de cada mito: voladores, baile, banderines y una mesa del convite que sube la vida | `d7-fiesta-orbita.jpg`, `d7-convite.jpg`, `d7-fiesta-noche.jpg` |
| D8 | Tres miradores secretos con vista al valle y una guaca en cada uno (de noche la delata una luz azul) | `d8-mirador-paramo.jpg`, `d8-luz-guaca.jpg` |
| D9 | El Espanto en tres fases: tierra; niebla y agua; tormenta con rayos que caen donde estás. Los ataques robados son la llave del final | `d9-espanto-fase1.jpg` a `d9-espanto-fase3-rayos.jpg` |
| D10 | Nunca más de ~2 min sin que pase algo (luz que guía a un tesoro, fuego fatuo tramposo, perros) y viaje rápido tocando fogatas en el mapa | `d10-mapa-fogatas.jpg`, `d10-luz-guia.jpg` |

Todo probado con capturas automáticas, sin errores en la consola. Cada decisión está en `DECISIONES.md`.

## Qué falta o queda flojo
- No medí los fps en un iPhone de verdad (aquí solo hay un navegador por software). La fiesta y la tormenta del jefe final son lo más pesado: conviene mirarlas en el teléfono.
- No probé la música con audífonos (el navegador de pruebas está en silencio). Solo verifiqué que cambia de modo y de tempo.
- El `.ipa` sigue pendiente para cuando el juego esté terminado.

## D0 · Estado de las sorpresas pedidas antes

Todas están en el juego y siguen funcionando en la versión 3D:

| Sorpresa | Estado | Cómo se prueba |
|---|---|---|
| Apagar el farol (sigilo) | Hecha | Botón del farol. Apagado, los mitos solo te notan de cerca, si corres o con un relámpago; golpe sin ser visto hace x3. |
| Ondas de sonido | Hecha | Arcos en el borde de la pantalla del lado del ruido (rojo peligro, dorado robable, blanco pasos, cian ánimas). |
| Tormenta con rayos | Hecha | En aguacero: destellos, siluetas de espantos entre los árboles y a veces una se vuelve real. Ahora también en la pantalla de inicio. |
| Lanzar el farol | Hecha | Mantener el botón del farol: bomba de fuego, prende el pasto seco, distrae a los mitos; hay que recogerlo. |
| Fusión de ataques | Hecha | Robar un ataque teniendo otro cargado: anillo morado, salen los dos encadenados. |
| Entorno como arma | Hecha | Empujón corriendo contra árbol, roca, casa o la quebrada; machetear un árbol tumba una rama. |
| Mitos que se pelean | Hecha | Llevar un jefe al territorio de otro mito vivo. |
| Persecución hasta el amanecer | Hecha | 30 % de las noches: espanto cazador; llegar al pueblo o aguantar hasta el sol. |
| Noches especiales | Hecha | Luna llena (mitos más fuertes, monedas dobles) y noche de ánimas (niebla verdosa). |
| La mula | Hecha | En el establo; se monta quedándose al lado; se asusta con los mitos. |
| Mitos secretos | Hechos | Candileja (quemar mucho monte), Sombrerón (puente con 120 monedas), Silbón (desde la 3.ª noche). |
| Clima | Hecho | Despejado, llovizna o aguacero; barro que resbala y más gasto de aceite. |
