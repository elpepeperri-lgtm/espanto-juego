# >>> MENSAJE NUEVO DE ANDRÉS (04:51): lee MENSAJE_ANDRES.md ANTES de seguir <<<
Andrés pide una RENOVACIÓN GRÁFICA COMPLETA y después las sorpresas. El Bloque R va ANTES del Bloque D, y el Bloque D queda reemplazado por R9 (con el orden nuevo de MENSAJE_ANDRES.md, sección 9). Presupuesto de descarga: 200 MB (reemplaza el límite de 50 MB y el "no descargues nada"); juego publicado < 40 MB, con KTX2/Basis y meshopt/Draco; solo licencias claras (CC0 primero), todo en CREDITOS.md. Criterio de terminado: el del final de MENSAJE_ANDRES.md.

## Bloque R: renovación gráfica (detalle en MENSAJE_ANDRES.md)
- [ ] R1. Prueba A/B de estilo (HACER PRIMERO): plaza al atardecer y bosque de noche en A) realista PBR+HDRI y B) estilizado pintado tipo Genshin/Sable. Capturas lado a lado en capturas/estilo_AB/. Elegir la más profesional (si están parejas, la A) y explicarlo en el reporte.
- [ ] R2. Iluminación y posproceso: ACES/AgX, exposición adaptable, HDRI/IBL por hora, sol con CSM y sombras de contacto, SSAO/GTAO, bloom moderado, LUT por hora, viñeta, SMAA/TAA, niebla por altura, noche azul con farol y ventanas, calidad Alta/Media/Baja automática.
- [ ] R3. Materiales y texturas PBR (suelo, rocas, corteza, paredes encaladas, tejas, madera, empedrado, tela); terreno mezclado por altura y pendiente sin repetición; paredes con suciedad, desconchado y humedad; tejas con relieve.
- [ ] R4. Vegetación: ceiba con contrafuertes, guadua, yarumo, plátano, palma de cera, helechos arbóreos; copas con varias capas; viento con ráfagas; pasto verde natural (nada de amarillo neón); impostores/LOD; corregir los palos negros delgados del bosque.
- [ ] R5. Agua: mapas de flujo, normales animadas, color por profundidad, refracción, reflejo sin quemarse a blanco, espuma; orillas en pendiente con barro, juncos y raíces; salpicaduras al caminar.
- [ ] R6. Personajes y animación: evaluar humanos CC0 (p. ej. MakeHuman) dentro del presupuesto; piel con subsurface ligero, telas, ruana, sombrero vueltiao fiel; IK de pies, cabeza que mira, reposos variados; Patasola, Mohán y Madremonte más aterradores; nada atraviesa nada.
- [ ] R7. VFX: lluvia con salpicaduras, superficies mojadas, charcos con reflejo; fuego con chispas y humo; luciérnagas, polvo en rayos, niebla móvil; chispas de golpe, rastro del machete, tierra al rodar, destello del parry.
- [ ] R8. Cámara y presentación: FOV cómodo, movimiento suave, DOF sutil en cinemáticas; interfaz pulida con íconos del mismo estilo; corregir el círculo negro en el borde de la pantalla.
- [ ] R9. Sorpresas en el orden de MENSAJE_ANDRES.md, sección 9 (inicio inolvidable, apagar/lanzar farol, ondas de ruido, tormenta, sustos, fusión y entorno, abuela, tejo, música, mitos que pelean/amanecer/noches especiales, álbum/fiestas/miradores/mula, mitos secretos y El Espanto). Tras las primeras 6, jugar 20 minutos y arreglar lo aburrido.

# PLAN de la noche (en orden; marcar [x] al terminar cada tarea con commit)

Criterio de "quedó bien" en NOCHE.md (Parte B). El diseño completo del juego (mapa, mitos, progresión) está en DISENO.md. Capturas antes/después en capturas/noche/.

## Bloque C: mejoras visuales
- [x] C1. Campesino: color real de noche y en el título (sin silueta negra ni amarillo quemado); el farol no lo quema; luz de borde de luna; ruana de lana con franjas día y noche. Primeros planos frente/lado/espalda/corriendo/atacando, día y noche.
- [x] C2. Faroles de hierro y vidrio con brillo moderado y círculo de luz cálida en el suelo; luz de luna azul suave; luz de ventanas y puertas hacia la calle; siluetas de casas legibles. Noche misteriosa, no negra.
- [x] C3. Bosque natural: distribución con ruido (grupos, claros, trochas); capas (emergentes, dosel, sotobosque con heliconias, helechos, platanillo); bejucos, troncos caídos, raíces, piedras con musgo, hojarasca; troncos con forma y corteza variada; rayos de luz de día y niebla baja de noche.
- [x] C4. Suelo y pasto: pasto denso instanciado con alturas variadas y viento; flores, piedras, charcos, barro; empedrado en la plaza y tierra en las calles.
- [x] C5. Río: agua oscura y transparente, corriente visible, espuma solo en piedras y orillas, orillas con piedras y plantas.
- [x] C6. Cielo: cordillera a lo lejos, nubes con volumen, perspectiva atmosférica; luna y estrellas; con lluvia las nubes tapan la luna.
- [x] C7. Plaza: ceiba o fuente central, bancos, puestos, gente que se mueve por la plaza según la hora.
- [x] C8. Pantalla de inicio: campesino sin quemarse y relámpagos que iluminan la escena de vez en cuando.
- [x] C9. Rendimiento: medir; instancing, LOD, culling; calidad automática baja primero sombras y resolución, nunca personajes. Publicar bloque C (git push).

## Bloque D: sorpresas (sin texto)
- [x] D0. En REPORTE_MAÑANA.md: estado de las sorpresas pedidas antes (apagar el farol, ondas de sonido, tormenta con rayos, lanzar el farol, fusión de ataques, entorno como arma, mitos que se pelean, persecución al amanecer, noches especiales, mula, mitos secretos, clima).
- [x] D1. Inicio inolvidable: fiesta al atardecer (música, voladores, gente bailando) → cae la noche, se apagan los faroles, grito, la Patasola se lleva a un niño → persecución por el bosque con cámara de cine. Enganchado en 3 minutos.
- [x] D2. Abuela junto al fogón: sombras chinescas animadas en la pared con la pista del siguiente mito.
- [x] D3. Tejo en la tienda: minijuego con mechas que explotan; recompensas.
- [x] D4. Sustos bien medidos: farol que parpadea, sombras entre árboles, huellas que aparecen, silbido que se acerca (raros, no constantes).
- [x] D5. Música que reacciona: tiple tranquilo de día (bambuco/pasillo sintetizado), tambores tensos con un mito cerca.
- [x] D6. Álbum de espantos: libro con dibujos que se llena con mitos, ataques robados y fusiones.
- [x] D7. Fiestas del pueblo tras vencer cada mito: voladores, música, comida y algo nuevo desbloqueado.
- [ ] D8. Miradores secretos con vista del valle y tesoro.
- [ ] D9. Jefe final El Espanto en varias fases usando los ataques robados.
- [ ] D10. Ritmo: nunca más de 2 minutos sin que pase algo; viajes rápidos (mula o fogatas) si hay caminatas vacías. Publicar bloque D.

## Al final
- [ ] REPORTE_MAÑANA.md corto: qué cambió, qué capturas mirar, link, qué falta. Crear logs/TERMINADO.
