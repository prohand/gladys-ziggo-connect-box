# Ziggo Connect Box

Siga su Ziggo Connect Box (Compal CH7465LG, también distribuida por UPC) en Gladys: los dispositivos conectados a su red, su presencia, el estado del módem y un botón de reinicio. Todo se queda en la red de casa: la integración habla directamente con el módem, nunca por Internet.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Ziggo Connect Box** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

- **Dirección del módem**: la dirección IP del módem, `192.168.178.1` en Ziggo (`192.168.0.1` en la mayoría de módems UPC). Es la dirección que escribe en el navegador para abrir el módem.
- **Contraseña de administrador**: la contraseña de la interfaz web del módem, impresa en la etiqueta bajo el módem si no la ha cambiado.
- **Enviar la contraseña en SHA-256**: déjelo desactivado; actívelo solo si el módem rechaza una contraseña que sabe correcta (algunos firmwares recientes la esperan cifrada).
- **Intervalo de actualización**: cada cuánto se lee el módem (60 segundos por defecto).
- **Retardo de ausencia**: cuánto tiempo debe faltar un dispositivo antes de considerarse ausente (180 segundos por defecto, como Home Assistant). Los teléfonos en reposo salen del Wi-Fi un momento: un retardo demasiado corto los hace ir y venir.

Guarde y haga clic en **Probar la conexión**: el mensaje indica el número de dispositivos en la red.

El módem solo acepta **una sesión de administrador a la vez**. La integración inicia y cierra sesión en cada lectura, así que puede seguir abriendo la interfaz web; si una lectura coincide con su sesión, falla una vez («Alguien ha iniciado sesión») y vuelve a funcionar cuando cierra la sesión.

## Dispositivos

En la pestaña **Descubrir**:

- **Ziggo Connect Box**: número de dispositivos conectados (total, Wi-Fi, por cable), temperaturas del módem y del sintonizador, tiempo encendido, canales de bajada enganchados y canales de subida.
- **Un dispositivo por cliente de la red** (teléfono, portátil, televisor…), con el nombre de host o la dirección MAC, y un sensor de presencia **Conectado**: 1 en la red, 0 tras el retardo de ausencia. Añada los teléfonos de la familia para saber quién está en casa.

Los dispositivos se identifican por su dirección MAC: puede renombrarlos en Gladys sin riesgo.

## Escenas y paneles

Disparadores:

- **Dispositivo conectado a la red** / **Dispositivo salió de la red**: filtro por dispositivo y por conexión (Wi-Fi, cable). Variables: nombre, dirección MAC, dirección IP, conexión.
- **Nuevo dispositivo en la red**: se unió un dispositivo nunca visto, útil para detectar intrusos.
- **Acceso a Internet cambiado**: el módem perdió o recuperó el acceso a Internet (filtro en línea / sin conexión).
- **Módem inaccesible**: la integración ya no puede leer el módem (apagado, reiniciando, contraseña incorrecta).

Acciones:

- **Actualizar la Connect Box**: lee el módem ahora; salidas: número de dispositivos conectados y acceso a Internet.
- **¿Está conectado un dispositivo?**: salidas: si el dispositivo elegido está en la red, su nombre y su dirección IP.
- **Reiniciar la Connect Box**: reinicia el módem (la red se corta unos minutos).

Widget de panel **Connect Box**: número de dispositivos, temperatura, tiempo encendido, lista de dispositivos conectados, acceso a Internet y canales, con los botones **Actualizar** y **Reiniciar el módem** (el reinicio pide confirmación).

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-ziggo-connect-box/issues).
