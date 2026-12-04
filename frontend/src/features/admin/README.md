# Panel administrativo conectado de Drop Zone

Este módulo usa la API privada y la base MySQL del proyecto. El login guarda la sesión en una cookie `HttpOnly`; no contiene credenciales de demostración. La autorización se valida otra vez en Express por rol.

## Rutas

- `/admin/login`: inicio de sesión administrativo.
- `/admin`: resumen y áreas de gestión, protegido por sesión.
- Al tocar el logo principal del sitio, el header abre `/admin/login`.

## Datos y funciones

El panel lee métricas y ventas de MySQL, muestra catálogo e inventario, permite registrar ventas, cambiar estados de pedidos, ajustar existencias con bitácora, administrar catálogo, clientes, promociones, facturación consecutiva, equipo y roles, exportar CSV e imprimir facturas. El asistente consulta Gemini desde el backend; la clave API nunca se envía al navegador.

La base original solo contiene el catálogo, no historial de ventas ni conteos de inventario. `backend/scripts/seed.js` sincroniza el catálogo y deja el inventario como **sin conteo**. `npm run seed:demo` agrega un conjunto separado para ver el panel con las cifras del mockup: ₡284.500 hoy, 18 pedidos, ticket de ₡15.806, cinco productos por reponer y ₡1.842.300 esta semana. El panel marca ese conjunto como **MODO DEMO**. No uses esa base de demostración como la base de ventas real.

Las instrucciones completas de instalación y conexión están en el `README.md` de la raíz de este ZIP.
