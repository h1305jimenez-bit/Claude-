# Mano al fuego

Juego diario en español: siete afirmaciones, 15 segundos cada una. Decides si es verdad o mentira
y cuánto te atreves a jurarlo. No comparte código con el resto del repositorio.

- **Jugar en local:** abre `index.html` en el navegador. No hay que instalar nada.
- **Pruebas:** `node --test mano-al-fuego/reglas.test.js` desde la raíz del repositorio.
- **Publicar:** sube `index.html`, `retos.js`, `reglas.js` y `pantalla.js` a cualquier hosting estático y
  pon la dirección final en la etiqueta `enlace-juego` de `index.html`.
- **Añadir días:** agrega bloques al final de `retos.js`, y su avance en `AVANCES`. Al agotarse, los retos vuelven a empezar.

## Reglas

| Nivel | Aciertas | Fallas | Conviene con una certeza de |
|---|---|---|---|
| Me late | +40 | 0 | hasta 67 % |
| Seguro | +70 | −60 | 67 a 82 % |
| Mano al fuego | +100 | −200 | más de 82 % |

## Límites actuales

- Racha e historial viven en el navegador de cada persona. No hay cuentas ni posición mundial.
- Las respuestas viajan al navegador, así que quien mire el código puede hacer trampa.
