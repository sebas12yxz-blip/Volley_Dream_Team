# Volley Dream Team

Arma tu equipo ideal con los titulares de las mejores selecciones de voleibol masculino.

## Instalación (Windows, PowerShell)

Necesitas Python 3.10 o superior. Desde esta carpeta:

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe app.py
```

Abre http://localhost:5000 en el navegador. Para detener el servidor, pulsa `Ctrl+C`.

En macOS o Linux, usa `venv/bin/python` en lugar de `.\venv\Scripts\python.exe`.

Para activar el entorno en PowerShell, ejecuta `.\venv\Scripts\Activate.ps1`. No es necesario si usas los comandos de arriba.

## Cuentas

Las cuentas y sus equipos se guardan en `instance/accounts.db`, en este equipo. Las contraseñas se guardan cifradas (hash) y no se pueden recuperar. No compartas la carpeta `instance`.

Este servidor es para uso local. Antes de publicar la web en internet, quita `debug=True`, usa HTTPS y limita los intentos de inicio de sesión.

## Fotos

Copia cada foto en `static/img/players/` con el `id` del jugador como nombre, por ejemplo `ishikawa_yuki.jpg`. También sirven `.png` y `.webp`. El tamaño recomendado es 600 × 800 px. Recarga la página para verla.

## Datos

Edita `data/players.json` y recarga la página. Si hay un error, la web indica el jugador o la línea.

- `position`: `S`, `OPP`, `OH`, `MB` o `L`.
- `hand`: `right`, `left` o `null`.
- `achievements[].type`: `gold`, `silver`, `bronze` o `award`.
- Usa `null` en los datos físicos que no conozcas.
- Las estadísticas de 1 a 99 son estimaciones, no datos oficiales.
- La edad y la media se calculan solas. Los pesos de la media están en `services/players.py`.
