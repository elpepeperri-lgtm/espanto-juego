# ESPANTO: la vereda (diseño de mundo abierto)

Acción y exploración en 3D (Three.js) por una vereda colombiana conectada, sin pantallas de carga.
Un campesino con machete, ruana y farol enfrenta a cinco mitos. **Con un parry perfecto les roba su ataque**, y esos ataques sirven para pelear y también para **abrir caminos**.

Reglas que no cambian: **sin texto** (solo íconos, color, animación y sonido), mismos controles táctiles, PWA instalable que funciona sin internet, 60 fps en iPhone 16 Pro y pocos datos (terreno y objetos generados por código, modelos reutilizados).

Código de colores (igual que siempre): **blanco** = bloquear o parry · **dorado** = se puede robar · **rojo** = esquivar.

---

## 1. Mapa: la vereda

Unos **360 × 260 m**, todo conectado y cargado por trozos a medida que se camina (streaming). Cada zona tiene su ambiente, su música y su mito.

```
                 [ PÁRAMO / frailejones ]
                         |  (cuesta, niebla)
          [ BOSQUE DE NIEBLA: Madremonte ]
             /                         \
 [ MONTE: Patasola ]---[ CAFETAL: Tunda ]---[ CUEVA: Hombre Caimán ]
        |   \                |                      |
 [QUEBRADA]  \          [ PUEBLO ]            [ RÍO: Mohán ]
        \_____\______________|______________________/
                             |
                 [ CEMENTERIO VIEJO: final ]
```

| Zona | Ambiente | Música | Qué hay |
|---|---|---|---|
| **Pueblo** (centro) | Plaza, iglesia, casas apagadas, fogón | Gaita suave, guitarra | Base segura de día: descansar, guardar, comprar, mejorar. Las casas se encienden al rescatar gente |
| **Monte** | Selva densa, palmas, lianas | Tambor lento, grillos | Patasola, huellas, hierbas, primer secreto |
| **Quebrada** | Agua corriendo entre piedras, barrancos | Agua y marimba | Saltos entre piedras; orilla alta inalcanzable al principio |
| **Río** | Ancho, orillas de arena, canoas | Bombo grave | Mohán. El pescador desaparecido |
| **Cafetal** | Terrazas de café en ladera, secadero, trapiche | Cumbia a medio tiempo | Tunda. Recolectores y ganado perdido |
| **Bosque de niebla** | Árboles con musgo, niebla espesa | Gaita macho, viento | Madremonte |
| **Páramo** | Frailejones, laguna, frío y viento | Flautas lejanas | Guacas (tesoros), amuletos raros |
| **Cueva** | Galerías inundadas, murciélagos | Goteo y eco | Hombre Caimán. El minero atrapado |
| **Cementerio viejo** | Cruces torcidas, ánimas | Silencio y coro de voces | Jefe final: **El Espanto** |

## 2. Qué ataque robado abre qué camino

Siempre hay lugares que **se ven pero no se alcanzan** hasta tener el ataque correcto. En el mapa aparecen marcados con el ícono gris del ataque que falta.

| Ataque robado | De quién | En combate | Para explorar |
|---|---|---|---|
| **Alarido** | Espanto (enemigo menor) | Aturde en cono | Espanta manadas de perros, rompe tinajas y vidrios |
| **Salto** | Patasola | Caída con onda de choque | Cruzar la quebrada por los tramos anchos, subir a rocas, barrancos y terrazas del cafetal |
| **Remolino** | Mohán | Atrae y golpea | Abre un vado en el río (el agua se aparta), mueve la rueda del trapiche que abre compuertas, desagua la entrada de la cueva |
| **Dobles** | Tunda | Tres sombras atacan | Deja un señuelo que pisa una losa o distrae a un guardián mientras pasas |
| **Raíces** | Madremonte | Línea que inmoviliza | Hace puentes de raíz sobre barrancos y canales, rompe muros de tierra (derrumbes) |
| **Embestida** | Hombre Caimán | Carga que atraviesa | Rompe barricadas de madera, rocas grandes y el portón del cementerio |

## 3. Progresión (3–5 horas de juego)

1. **Pueblo (de día):** se aprende todo sin texto: moverse, el farol con su aceite, el fogón. Un niño perdido aparece como ícono sobre su mamá.
2. **Monte (de noche):** se siguen las huellas de una sola pata hasta la Patasola. Ganarle da el **Salto** y se rescata al niño. Se abre la **tienda**.
3. **Salto** → se cruza la quebrada → **Río**. De noche, al acercarse al agua, aparece el Mohán. Se gana el **Remolino** y se rescata al pescador. Se abre el **herrero**.
4. **Remolino** (vado) + **Salto** (terrazas) → **Cafetal**. La Tunda se disfraza de alguien del pueblo. Se gana **Dobles** y se recupera el ganado. Llega la **curandera**, que hace amuletos.
5. **Dobles** (losa que abre la cuesta) → **Bosque de niebla**. La Madremonte aparece si se cortan demasiados árboles, o en su guarida. Se ganan las **Raíces**. Se enciende la iglesia y se ganan más corazones.
6. **Raíces** (puente y derrumbe) + **Remolino** (desaguar) → **Cueva**. Se pelea con el Hombre Caimán, se gana la **Embestida** y se rescata al minero.
7. **Embestida** rompe el portón → **Cementerio**. **El Espanto** usa los ataques de los cinco mitos y hay que tenerlos todos. **Final:** amanece, el pueblo se ilumina y se hace fiesta.

El **páramo** es opcional: guacas, amuletos raros y una mejora máxima de la ruana.

## 4. Día y noche

- Un ciclo completo dura unos 14 minutos: **día ~8 min, noche ~6 min**. En el fogón del pueblo se puede descansar para que pase el tiempo.
- **De día:** calma. Se explora, se recoge, se compra y se mejora. Hay pocos enemigos (algún perro).
- **De noche:** salen los mitos, las ánimas y las manadas de perros. Los jefes solo aparecen de noche en su zona.
- **El farol gasta aceite** (barra con ícono de gota). Se recarga en la tienda, con botellas que se encuentran o en fogones. Sin aceite solo queda la luz de la luna, todo se ve mucho más oscuro y las ánimas se vuelven más fuertes.

## 5. Cosas para encontrar

- **Comida que cura:** arepa, plátano asado, aguapanela.
- **Aceite** para el farol.
- **Materiales:** hierro, cuero, lana, madera dura y colmillos. El herrero mejora el **machete** (3 niveles: daño y alcance) y la tienda mejora la **ruana** (3 niveles: defensa y aguante).
- **Amuletos** (se llevan hasta 3 puestos):

| Amuleto | Efecto |
|---|---|
| Escapulario | Ventana de parry más amplia |
| Ruda | Las ánimas no te ven |
| Tabaco | Más aguante |
| Vela bendita | El aceite dura más |
| Colmillo de caimán | Más daño |
| Pluma de garza | Esquiva más larga |
| Herradura | Encuentras más materiales |

- **Secretos y guacas:** cofres detrás de muros rompibles, en sitios altos o bajo el agua.

## 6. Gente del pueblo (sin texto)

Piden ayuda con un globo con ícono: un juguete por el niño perdido, un anzuelo por el pescador, una vaca por el ganado, una cesta de café por la recolectora y un pico por el minero. Al rescatarlos:

- Se enciende su casa.
- Aparecen el herrero, la tienda, la curandera y la iglesia.
- El pueblo se llena y la música se hace más alegre.

## 7. Cada mito se comporta distinto

- **Patasola:** se rastrea por sus huellas de una pata (se ven con el farol) y por el sonido de sus saltos. Embosca desde el monte.
- **Mohán:** aparece si te acercas al río de noche (burbujas y cambio de música). Te arrastra hacia el agua.
- **Madremonte:** su enojo sube cada vez que cortas árboles o arbustos con el machete. Si se enoja, aparece donde estés en zonas de bosque.
- **Tunda:** toma la forma de alguien del pueblo y te llama. Se le nota la pata de palo (sonido "toc") y que no tiene sombra. Si la sigues, te embosca.
- **Hombre Caimán:** acecha bajo el agua en la cueva y el río bajo. Se ve la estela en V.

## 8. Sorpresas

- Tormentas con relámpagos: el farol alumbra menos y a veces se apaga, y hay que prenderlo bajo techo.
- Ánimas que te siguen.
- Manadas de perros.
- Un mito que te persigue por el mapa hasta el amanecer si le robas su reliquia.
- Neblina súbita en el páramo.

## 9. Mapa con íconos

Desde el botón de pausa. Se revela al explorar (niebla de guerra) y marca:

- Pueblo y fogones.
- Mitos ya vistos.
- Gente que pide ayuda.
- Caminos cerrados, con el ícono del ataque que falta.
- Secretos encontrados contra los que faltan en cada zona.
- Tu posición.

## 10. Tecnología

- **Mundo por trozos** de 32 m. Se generan y se descargan alrededor del jugador: terreno con alturas, instancias de árboles, frailejones, café y rocas (con formas y tamaños variados), agua y senderos. Todo sale de una semilla más el trazado de zonas, río y caminos hecho a mano en código.
- **Lógica:** la misma del juego (2D por debajo), más alturas, bordes, muros y agua en una grilla espacial. Ahora hay muchos enemigos en el mundo; solo se actualizan los cercanos.
- **Personajes:** cuerpos CC0 de Quaternius (hombre y mujer con cara, piel, pelo y barba), más ropa por código (ruana, sombrero, pantalón y camisa pintados sobre el cuerpo). Las animaciones son de la Universal Animation Library (CC0).
- **Guardado:** progreso, inventario, mapa y día en `localStorage`, al descansar en fogones.
- **Rendimiento:** solo se dibujan los trozos cercanos, con instancias y niveles de detalle. Las sombras salen solo del farol. Si los fps bajan, primero se quitan sombras y efectos y nunca los personajes.

### Correcciones de la prueba

- La Patasola tendrá vestido raído visible.
- Rocas con formas, tamaños y colores variados.
- Un poco más de luz general.

---

## 11. Estimación honesta

### Tiempo (horas de trabajo mío)

| Fase | Contenido | Horas |
|---|---|---|
| **A · Primera versión jugable** | Motor de mundo grande (trozos, terreno, zonas), pueblo + monte + quebrada, día y noche, aceite, objetos básicos, mapa con niebla, rescate del niño, Patasola completa con rastreo, el Salto abriendo la quebrada, personajes nuevos con animaciones, enemigos 3D (ánima, perro, espanto) | **25–35 h** |
| B | Río + Mohán + Remolino (vado, compuertas) + pescador + herrero y tienda + mejoras + amuletos | 12–16 h |
| C | Cafetal + Tunda disfrazada + Dobles + ganado + curandera | 10–14 h |
| D | Bosque de niebla y páramo + Madremonte (enojo) + Raíces (puentes y muros) | 10–14 h |
| E | Cueva + Hombre Caimán + Embestida + minero | 10–12 h |
| F | Cementerio + El Espanto + final + sorpresas + balance y optimización | 12–16 h |
| **Total** | | **~80–110 h** |

Esto es mucho más grande que lo anterior: es un juego de exploración de varias horas. **Trabajando seguido, la fase A tarda unos 3–4 días** y el juego completo unas **3–4 semanas**.

### Datos

- **Ya descargado:** ~19 MB (animaciones 2,4 MB, Three.js 1 MB, personajes 15,7 MB).
- **Falta:**
  - Animaciones con el esqueleto de los personajes nuevos (versión Unreal del mismo paquete): **~5 MB**.
  - Lector de FBX de Three.js: ~0,2 MB.
  - Compresor gltfpack: ~0,35 MB (necesita tu aprobación cuando salga el aviso).
  - **Total: ~6 MB más.**
- **Juego final:** se apunta a **~15–20 MB** (texturas de personajes reducidas a 1024 px, animaciones recortadas y comprimidas). El límite era 30 MB.

### Riesgos

- El rendimiento en el iPhone solo se puede confirmar en el iPhone. Lo pruebo en el navegador del PC, y el juego baja la calidad solo si hace falta.
- Los cuerpos gratis de Quaternius son de proporción "superhéroe" (musculosos y estilizados). Con ruana, sombrero y luz nocturna se ven bien, pero no son fotorrealistas.

---

## 12. Orden propuesto

1. **Fase A**, para que puedas jugar algo completo pronto: pueblo + monte + quebrada, con día y noche y Patasola. Al ganarle se cruza la quebrada con el Salto y se llega a un secreto en la orilla alta. Incluye mapa, aceite, comida, rescate del niño y guardado.
2. Después, una zona y un mito por fase (B → F). Cada fase se publica en el mismo link.
