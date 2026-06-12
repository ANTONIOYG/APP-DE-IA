# Manual de Usuario: WorkLog Pro

**WorkLog Pro** es una aplicación integral para la gestión del control horario, registro de jornadas laborales y cálculo automático de horas extras.

---

## 1. Acceso al Sistema (Login)

La aplicación cuenta con dos niveles de acceso basados en las credenciales introducidas:

### Administrador
- **Usuario:** `admin`
- **Email/Contraseña:** `admin`
- **Permisos:** Acceso total. Puede gestionar empleados, ver todos los registros, exportar/importar datos y ver informes globales.

### Empleado
- **Usuario:** Su nombre completo (ej: `Juan Pérez`)
- **Email:** Su dirección de correo registrada (ej: `juan@perez.com`)
- **Permisos:** Vista restringida. Solo puede ver sus propios datos, registrar sus jornadas y ver sus informes personales.

---

## 2. Funcionalidades Principales

### 📊 Dashboard (Panel de Control)
- **Resumen de Estadísticas:** Visualización de horas totales trabajadas, horas extras acumuladas e importe total a pagar por extras.
- **Resumen Mensual:** Tabla detallada por mes y empleado con el desglose de horas ordinarias y extras.
- **Alertas de Fin de Mes:** Notificación automática el último día del mes para generar el reporte Excel.

### 👥 Gestión de Empleados (Solo Admin)
- Listado completo de la plantilla.
- Alta, baja y edición de datos de empleados (Nombre, Cargo, Email, Fecha de alta).

### ⏱️ Control Horario (Jornada)
- **Registro de Jornada:** Formulario para introducir fecha, hora de entrada y hora de salida, así como notas y comentarios.
- **Cálculo Automático:** El sistema descuenta automáticamente 1 hora de descanso y calcula las horas extras:
  - **Lunes a Viernes:** Horas trabajadas por encima de 8h (a 15€/hora).
  - **Fines de semana y Festivos:** Todas las horas trabajadas cuentan como horas extras (a 17€/hora). *Nota: Para que el sistema reconozca un día como festivo, la palabra "festivo" debe estar incluida en las notas del registro.*
- **Historial:** Listado de todas las jornadas registradas con opción de edición y borrado.

### 📋 Informes
- Generación de informes mensuales detallados por empleado.
- Visualización de horas por día del mes.

---

## 3. Gestión de Datos y Exportación

### Exportación a Excel
- Se puede generar un archivo `.xlsx` con el reporte mensual completo, incluyendo cálculos de importes (15€/h extra laborable, 17€/h extra fin de semana).

### Copias de Seguridad (Solo Admin)
- **Exportar JSON:** Descarga una copia de seguridad de toda la base de datos local.
- **Importar JSON:** Permite restaurar datos desde un archivo de backup.
- **Exportar SQL:** Genera un script compatible con MySQL para migrar los datos a un servidor externo si fuera necesario.

---

## 4. Notas Técnicas
- **Almacenamiento:** Los datos se guardan localmente en el navegador (`LocalStorage`).
- **Seguridad:** El sistema de login es una capa de interfaz para organizar el trabajo; para entornos de alta seguridad se recomienda integración con backend real.
- **Diseño:** Interfaz optimizada para dispositivos móviles y escritorio (Responsive).
