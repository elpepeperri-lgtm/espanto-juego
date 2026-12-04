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
- 2026-12-03 · **Fase A del mundo abierto** (`js/explore.js`, `js3d/explore3d.js`, con `js/vereda.js` y `js3d/world3d.js` conectados). Ahora es el modo por defecto de `proto.html`; la arena vieja queda en `proto.html?arena`.
  - **La vereda:** 360 × 260 m con pueblo, monte, quebrada, orilla alta y más. Se dibuja por trozos de 32 m alrededor de la cámara; pasto, matas y rocas pequeñas solo cerca.
  - **Día y noche:** 14 min por día, con reloj de sol y luna. De noche salen ánimas, perros, espantos y fuegos fatuos (nunca en el pueblo). Al amanecer se van.
  - **Clima:** despejado, llovizna o aguacero con rayos. La lluvia gasta más aceite y el aguacero hace barro que resbala fuera del pueblo.
  - **Aceite del farol:** barra bajo el aguante. Se gasta con el farol prendido y se llena con gotas que hay en el mundo, en la tienda (10 monedas) o en el fogón.
  - **Fogón:** quedarse quieto al lado descansa, guarda, llena el aceite y, si es de noche, pasa al amanecer.
  - **Objetos:** 26 gotas de aceite, 34 hierbas, 50 monedas y un cofre secreto en la orilla alta (+25 de vida).
  - **Misión del niño:** la madre lo pide con un ícono. Las huellas de una pata se ven con el farol y unos golpes lejanos guían a la guarida. La Patasola lo cuida. Al vencerla se aprende el **Salto** y el niño te sigue; llevarlo con la madre ilumina su casa y da vida y monedas.
  - **Salto de exploración:** el botón robado, sin cargas, salta hasta 9,5 m y sube hasta 6 m. Cruza agua honda y sube a la orilla alta.
  - **Mapa** (botón bajo la pausa, tecla M): se revela al explorar y marca el pueblo, la misión, la guarida, los caminos cerrados con el ataque que falta, el cofre y tu posición.
  - **Muerte:** vuelves al fogón y pierdes la mitad de las monedas.
  - **Guardado** en el teléfono: reloj, aceite, monedas, vida, habilidades, misiones, objetos recogidos y mapa.
  - Capturas 14–18 en `capturas/`.
- 2026-12-03 · **Noches especiales, persecución y primer mito secreto** (`js/nights.js`):
  - **Luna llena** (20 % de las noches desde la segunda): luna grande en el cielo, más luz, mitos un 30 % más fuertes y monedas dobles.
  - **Noche de ánimas** (16 %): casi solo ánimas y fuegos fatuos, el doble de seguido, con niebla verdosa.
  - **Persecución** (30 % de las noches): un espanto cazador (doble de vida, más rápido, ignora el sigilo) te persigue. La calavera roja y el pueblo laten junto al reloj: hay que llegar al pueblo o aguantar hasta el sol.
  - **La Candileja:** si quemas mucho monte de noche (40 celdas), sale del fuego. Es una bola de fuego triple que persigue, embiste y prende el pasto por donde pasa; con parry queda aturdida. Al vencerla ya no te quema el fuego.
  - Los fuegos fatuos ahora son llamas de verdad con luz (antes eran una cápsula de prueba).
  - Con la cámara muy pegada entre árboles, el campesino se vuelve transparente para no tapar la vista.
  - Capturas 19–20.
- 2026-12-04 · **Fase B (primera parte):**
  - **El Mohán:** sale de noche en su recodo del río, al oeste de la orilla. Es un viejo barbudo y grande, con sombrero negro y ojos dorados, que se hunde al zambullirse y nada en el agua. Al vencerlo se aprende el **Remolino**.
  - **Remolino de exploración:** junto al río, el botón robado sin cargas levanta un camino de piedras del fondo durante 14 s y permite cruzar al otro lado (también salva los barrancos de la orilla). Si no hay río, el mismo botón hace el Salto.
  - **Segundo cofre** al otro lado del río: +1 carga de ataque robado.
  - **Herrero:** llega al pueblo cuando rescatas al niño. Quedarse a su lado mejora el machete (+20 % de daño) o la ruana (+20 de vida) por 30, 50 y 80 monedas.
  - **El mapa** marca el recodo del Mohán y el segundo cofre.
  - **Arreglos:**
    - Al darle a jugar desde el título se perdía la gente del pueblo; corregido.
    - Con árboles detrás, la cámara sube en vez de pegarse a la cara.
    - El agua se ve azul de día.
- 2026-12-04 · **Fase C (cafetal):**
  - **La Tunda:** de noche aparece al borde del cafetal disfrazada de la madre, llamándote con el ícono del niño. Se le nota que no tiene sombra y su "toc, toc" de pata de palo. Si la sigues te lleva a su guarida en las terrazas y te embosca; si la golpeas antes, se descubre aturdida. En 3D es una mujer con pata de palo y ojos rojos, que en la pelea se disfraza de ánima (la verdadera sí tiene sombra). Al vencerla se aprenden los **Dobles**.
  - **Trapiche:** tres losas de piedra y una puerta en un cerco. Con los Dobles (botón robado sin cargas, cerca de las losas) tres copias moradas pisan las tres a la vez y la puerta baja. Adentro está el **machete de oro** (+30 % de daño, se ve dorado).
  - **Curandera:** llega al pueblo tras vencer a la Tunda. Mejora el parry (+0,04 s de ventana) o da vida al hacer parry (+6), por 40 y 70 monedas.
  - El cafetal está en terrazas: hace falta el Salto para subir.
- 2026-12-04 · **Fases D, E y F: la historia completa.**
  - **D · La Madremonte:** se enoja cada vez que macheteas un árbol o quemas monte (hoja junto al reloj que se pone roja). Con mucho enojo aparece donde estés, en el monte, la niebla, el cafetal o la orilla; de noche también te espera en el bosque de niebla. Es una mujer enorme con musgo, ramas y ojos verdes, que se hunde en la tierra. Al vencerla se aprenden las **Raíces**, que rompen el muro del santuario del páramo. Adentro, un cofre da +30 de aguante.
  - **E · El Hombre Caimán:** acecha de noche en el río junto a la cueva. Es un hombre con cabeza de caimán, dientes, cola y escamas, que nada. Al vencerlo se aprende la **Embestida**. El **minero** aparece en la boca de la cueva y regala un farol que gasta un 35 % menos de aceite.
  - **F · El cementerio y El Espanto:** el cementerio está al sur, pasando la quebrada ancha por los islotes (con el Salto). Tiene cerca, tumbas y cruces, y una barricada que rompe la Embestida. Con los cinco mitos vencidos, de noche, **El Espanto** sale en el centro: gigante, con sombrerón y ojos dorados. Usa los ataques de los cinco mitos (los dorados se roban con parry), llama espantos, ánimas y perros, y se acelera en cada fase.
  - **Final sin texto:** amanece, aparecen los íconos de los seis vencidos y un trofeo, y luego se sigue jugando libre.
  - Peleas de jefe en el mundo abierto: el anillo de espinas de la Madremonte se centra donde empieza la pelea.
- 2026-12-04 · **Sorpresas que faltaban:**
  - **Fusión de ataques:** si robas un ataque teniendo otro cargado, se combinan; el botón muestra los dos íconos con un anillo morado. Sale el primero y, donde termina, el segundo con una explosión (por ejemplo, Salto + Remolino: caes dentro de un remolino).
  - **Variedad:** de noche salen encuentros distintos, nunca el mismo dos veces seguidas: manada de perros, procesión de ánimas en fila, espanto con fuegos, mezcla, enjambre de fuegos fatuos, espanto élite (más vida, más monedas) o una pareja al azar. En la noche de ánimas, cerca del cementerio salen espantos.
  - **Mitos que se pelean:** si llevas a un jefe al territorio de otro mito vivo (por ejemplo, el Mohán hasta el Caimán), sale el otro y se atacan entre ellos. El rival huye cuando queda débil, y si lo rematas tú, cuenta como vencido.
  - **El Sombrerón** (secreto): de noche en el puente, si llevas 120 monedas o más. Tiene sombrero gigante, látigo, sombrero lanzado y perros. Al vencerlo recibes un 15 % menos de daño.
  - **El Silbón** (secreto): desde la tercera noche, en el páramo, el río, el cafetal, la cueva o el cementerio. Su silbido (do-re-mi-fa-sol-la-si) suena fuerte lejos y bajito cuando ya está cerca; al cuarto silbido aparece detrás. Es alto y flaco, con costal, y su silbido dorado se puede robar. Al vencerlo eres un 15 % más rápido.
  - **La mula:** en el establo del pueblo. Quedarse a su lado un segundo la monta; corre el doble. Si hay un mito cerca se asusta, te tumba y vuelve sola al establo. Atacar, bloquear o esquivar te bajan.
  - **Pistas sin texto:** cuando un poder de exploración sirve donde estás (río, losas, muro, barricada o barranco), el botón robado se ilumina con su ícono.
- 2026-12-04 · El link principal (`/`) ahora abre el juego 3D. La versión 2D quedó en `clasico.html`.
- 2026-12-04 · **.ipa para iPhone:** `.github/workflows/ipa.yml` arma la app en un Mac de GitHub, con Capacitor 6, horizontal, pantalla completa y vibración nativa. Comprueba que el juego va adentro y lo publica en Releases (`ipa-3`, 4 MB). Para instalarla, ver `INSTALAR-IPHONE.md`. Aún no se ha probado en un iPhone de verdad.

## Pendiente (en este orden)
1. Balance y rendimiento en el teléfono (ajustar con lo que reportes al jugar).
2. Al final, con el juego completo, el .ipa (Capacitor + GitHub Actions + Sideloadly).

## Notas técnicas
- Los cuerpos UBC usan un esqueleto estilo Unreal (`root`, `pelvis`, `spine_01`…). La GLB de animaciones de Godot usa otro esqueleto (`DEF-…`). Solución: convertir la FBX "Unreal" de la UAL a GLB en el navegador.
- La URL de descarga de itch dura 60 s: el script baja todos los archivos en paralelo.
- gltfpack fue bloqueado por el sistema de permisos y requiere aprobación del usuario.
- El navegador de pruebas del PC da ~27 fps tanto con la vista vieja como con la nueva: la cámara no bajó el rendimiento.
