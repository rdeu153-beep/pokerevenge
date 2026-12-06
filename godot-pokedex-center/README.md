# Centro Pokédex — PokéRevenge

Proyecto independiente de Godot 4.7.2. La sala es una escena 2D reconstruida con formas y nodos; la imagen de referencia no se utiliza como fondo.

## Ejecutar

Abre esta carpeta con Godot y ejecuta `scenes/main.tscn` (también es la escena principal).
La prueba básica de escena, colisiones y flujo de interacción se ejecuta con `godot --headless --path . --script res://tests/smoke_test.gd`.

## Controles

- **WASD o flechas:** moverse en cuatro direcciones.
- **E:** interactuar con el objeto cercano.
- **Esc:** cerrar un panel.

La cámara sigue al Pokémon. Las paredes, vitrinas, terminales y muebles tienen colisión. La cápsula usa un `Sprite2D` 2D asignable, flotación y partículas cian.

## Interacciones provisionales

El terminal filtra cuatro fichas locales y permite cambiar el sprite de la cápsula. Las vitrinas muestran fichas, y los paneles de progreso, investigación, noticias y biblioteca son interfaces locales de muestra. No hay intercambio online.

Para ampliar el catálogo, añade sprites y fichas en `assets/pokemon/` y actualiza `CATALOG` en `interfaces/hud.gd`. La cápsula acepta IDs presentes en `POKEMON_TEXTURES` de `scripts/hologram_capsule.gd`.

## Licencia de los sprites

Los sprites de Bulbasaur, Charmander, Pikachu y Eevee y las animaciones de Bulbasaur se reutilizan del proyecto local y están atribuidos en `assets/pokemon/ATTRIBUTION.txt`, con registros de colaboradores en `assets/pokemon/credits/`. Están bajo CC BY-NC 4.0: no se pueden usar comercialmente. El resto del código de esta escena es independiente.
