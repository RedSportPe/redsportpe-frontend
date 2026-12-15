# RedsportpeFrontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.19.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## API (backend)

La web habla con el API de RedSport (repo `RedSportPe/redsport-api`, NestJS + MySQL). La dirección está en:

- `src/environments/environment.development.ts` → `ng serve` (local): `http://localhost:8080/api`
- `src/environments/environment.ts` → `ng build` (producción): `https://api.redsportperu.store/api`

`googleClientId` activa el botón "Continuar con Google" (vacío = no se muestra). Es un dato público; ninguna contraseña ni secreto va en estos archivos.

Para probar en local, levanta el API en el puerto 8080 con `CORS_ALLOWED_ORIGINS=http://localhost:4200` y luego `ng serve`.

Qué ya viene del API:

- **Cuenta:** iniciar sesión, registrarse, Google, los datos de entrega de Mi cuenta, cambiar el nombre y la contraseña. La administradora y la caja entran directo a su panel.
- **Tienda:** productos, detalle, promociones vigentes, nombres de colores y favoritos guardados en la cuenta.
- **Compra:** carrito guardado en la cuenta, crear el pedido, QR de pago de la tienda con número de operación, pedidos no pagados y Mis pedidos.
- **Administradora:** productos, fotos, stock, colores, tipos de prenda, descuentos, tiendas con el correo de su caja, el equipo de administradoras y pedidos (confirmar o rechazar el pago informado por el cliente, avanzar el despacho, cancelar) ya usan el API.
- **Caja:** la venta en tienda, el número de boleta y la lista de Ventas vienen del API. La caja solo vende prendas de su propia tienda.
- **Pedidos online en la caja:** todavía no se reparten por tienda; los maneja la administradora en Pedidos.

## Ramas y versiones (GitFlow)

- `main`: producción, lo que se publica en Hostinger.
- `develop`: ensayo; todo se prueba aquí.
- `feature/...`: sale de `develop` y vuelve por Pull Request.
- `release/x.y.z`: de `develop` a `main`, con etiqueta `vX.Y.Z` (SemVer).

Cada versión queda anotada en [CHANGELOG.md](CHANGELOG.md). Versión actual en `main`: **1.0.0**.

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
