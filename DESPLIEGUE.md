# Publicar Volley Dream Team en PythonAnywhere

Resultado: la página queda en `https://TUUSUARIO.pythonanywhere.com`, disponible siempre
desde el PC y el celular, sin tener tu PC encendido.

En todos los pasos, cambia `TUUSUARIO` por tu nombre de usuario de PythonAnywhere.

## 1. Crear la cuenta
1. Entra en https://www.pythonanywhere.com y pulsa **Pricing & signup**.
2. Elige **Create a Beginner account** (gratis).
3. El nombre de usuario será parte de la dirección (`usuario.pythonanywhere.com`): elígelo con cuidado.
4. Confirma el correo que te envían.

## 2. Subir el proyecto
1. Arriba a la derecha, abre **Files**.
2. Pulsa **Upload a file** y sube `volley-dream-team-pythonanywhere.zip`
   (está en la carpeta *Nuevos Proyectos*, junto a la carpeta del proyecto).
3. Abre **Consoles** → **Bash** y escribe, una línea cada vez:

   ```bash
   unzip volley-dream-team-pythonanywhere.zip
   pip3.13 install --user -r volley-dream-team/requirements.txt
   ```

   Si `pip3.13` no existe, usa la versión de Python más alta que te ofrezca el paso 3
   (por ejemplo `pip3.12`).

## 3. Crear la aplicación web
1. Abre la pestaña **Web** → **Add a new web app** → **Next**.
2. Elige **Manual configuration** (no "Flask") y después **Python 3.13** → **Next**.
3. En la sección **Code**:
   - **Source code:** `/home/TUUSUARIO/volley-dream-team`
   - **Working directory:** `/home/TUUSUARIO/volley-dream-team`
4. Pulsa el enlace del **WSGI configuration file**, borra todo su contenido, pega esto y pulsa **Save**:

   ```python
   import os
   import sys

   os.environ["VOLLEY_HTTPS"] = "1"  # La cookie de sesión solo viaja por HTTPS.

   path = "/home/TUUSUARIO/volley-dream-team"
   if path not in sys.path:
       sys.path.insert(0, path)

   from app import app as application
   ```

5. En **Static files** añade: URL `/static/` y directorio `/home/TUUSUARIO/volley-dream-team/static`.
6. En **Security**, activa **Force HTTPS**.
7. Arriba, pulsa el botón verde **Reload**.
8. Abre `https://TUUSUARIO.pythonanywhere.com`.

## 4. En el celular
Abre la dirección en el navegador y usa **Añadir a pantalla de inicio** (Chrome: menú ⋮;
Safari: botón Compartir). Queda como un icono más.

## Tus datos
- Las cuentas creadas en tu PC no se suben (la carpeta `instance/` queda fuera del ZIP a propósito).
  Regístrate de nuevo en la página publicada: así tu equipo se sincroniza entre el PC y el celular.
- Para conservar el equipo que tienes ahora: en tu PC pulsa **Exportar equipo** y en la página
  publicada pulsa **Importar equipo** con ese `.json`.

## Mantenimiento
- **Cada 3 meses**, en la pestaña **Web**, pulsa **Run until 3 months from today**.
  PythonAnywhere te avisa por correo antes; si no lo haces, la página se desactiva (no se borra).
- **Para publicar cambios:** sube los archivos modificados en **Files**, en su misma carpeta,
  y pulsa **Reload** en la pestaña **Web**. No borres la carpeta `instance/` del servidor:
  ahí están las cuentas.
- **Si aparece un error:** pestaña **Web** → **Error log**, al final del archivo.
