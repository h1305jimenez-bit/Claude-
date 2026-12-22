# Mano al fuego

Juego diario en español: siete afirmaciones, 15 segundos cada una. Decides si es verdad o mentira
y cuánto te atreves a jurarlo. No comparte código con el resto del repositorio.

- **Jugar en local:** abre `index.html` en el navegador. No hay que instalar nada.
- **Pruebas:** `node --test mano-al-fuego/*.test.js` desde la raíz del repositorio.
- **Añadir días:** agrega bloques al final de `retos.js`, y su avance en `AVANCES`. Al agotarse, los retos vuelven a empezar.

## Reglas

| Nivel | Aciertas | Fallas | Conviene con una certeza de |
|---|---|---|---|
| Me late | +40 | 0 | hasta 67 % |
| Seguro | +70 | −60 | 67 a 82 % |
| Mano al fuego | +100 | −200 | más de 82 % |

## Sitio y base de datos

El sitio corre en Vercel (<https://mano-al-fuego.vercel.app>) con `mano-al-fuego` como carpeta raíz. `api/partida.js` guarda cada partida en
Supabase y devuelve la comparación con los demás. Para conectar la base:

1. Crea un proyecto en Supabase y ejecuta `supabase/esquema.sql` en su SQL Editor.
2. En Vercel, añade `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (clave secreta, nunca la pública) y vuelve a desplegar.

Sin esas variables el juego funciona igual, pero sin comparación. Esta aparece a partir de 10 jugadores por día.

## Límites actuales

- La racha y el historial viven en el navegador de cada persona. No hay cuentas.
- Se guarda un identificador al azar por navegador, las respuestas y los puntos. Nada personal.
- Las respuestas correctas viajan al navegador y no hay límite de envíos: alguien decidido puede hacer trampa.
