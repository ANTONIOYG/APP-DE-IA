# WorkLog Pro

**WorkLog Pro** es una aplicación web integral para la gestión del control horario de empleados, registro de jornadas laborales y cálculo automatizado de horas extras con sus respectivos importes.

## Características Principales

- **Sistema Multiperfil (Roles):**
  - **Admin:** Gestión completa de empleados, informes globales, exportación e importación de base de datos (SQL, JSON, Excel). *(Credenciales de prueba: Usuario: `admin` / Contraseña: `admin`)*
  - **Empleado:** Control exclusivo sobre sus propios registros, opción de fichaje y acceso a informes de rendimiento mensuales personales. *(Autenticación con Nombre y correo)*
  
- **Control de Registro de Jornadas:**
  - Fácil ingreso de horas de entrada y salida, con descuento automático de 1 hora asignada por comida.
  - Soporte de Días Festivos: Si el usuario incluye la palabra `"festivo"` en las **Notas** al momento de fichar, el sistema automáticamente lo trata de manera especial.

- **Cálculo Avanzado de Horas Extras:**
  - **Lunes a Viernes:** Horas trabajadas que excedan las 8h regulares de jornada, tarifadas automáticamente a **15 € / hora**.
  - **Sábados, Domingos y Festivos:** Todas las horas trabajadas en el día cuentan como extra, tarifadas a **17 € / hora**.

- **Exportación e Informes:**
  - Botones de exportación directos a planillas `.xlsx` para control contable.
  - Visualización pre-filtrada en el panel de mandos con histórico mensual o global.
  - Copias de seguridad (Export/Import LocalStorage a JSON, volcado SQL).

## Stack Tecnológico

- **Framework Principal:** React 18
- **Lenguaje:** TypeScript 
- **Enrutamiento:** React Router DOM
- **Estilos:** Tailwind CSS y FontAwesome
- **Datos locales:** LocalStorage (`db.ts` simulando un DAO de base de datos)
- **Manipulación de Documentos:** `xlsx` (SheetJS)
- **Gráficos:** `recharts` (Módulos opcionales según uso del Dashboard)

## Iniciar la Aplicación en Desarrollo

1. Clona o descarga el repositorio y abre la terminal en la raíz.
2. Instala las dependencias necesarias:
   ```bash
   npm install
   ```
3. Levanta el servidor local de desarrollo de Vite:
   ```bash
   npm run dev
   ```
4. Navega en tu explorador hacia la URL indicada (usualmente `http://localhost:5173` o `http://localhost:3000`).

## Compilación a Producción

Para compilar y preparar los archivos optimizados (minificados):
```bash
npm run build
```

Esto generará una carpeta `dist/` con la aplicación estática lista para ser servida.
