# Guía de Creación de WorkLog Pro

Esta guía detalla los pasos, tecnologías y configuraciones necesarias para replicar la aplicación **WorkLog Pro**, un sistema de gestión de jornadas laborales y horas extras.

## 1. Tecnologías Utilizadas

### Frontend
- **React 19** con **Vite** como empaquetador.
- **Tailwind CSS** para el diseño visual.
- **Lucide React** para iconografía.
- **Recharts** para visualización de datos (gráficos de actividad).
- **XLSX (SheetJS)** para generación de reportes en formato Excel nativo (.xlsx).
- **React Router Dom** para la navegación.

### Backend
- **Node.js** con **Express**.
- **Nodemailer** para el envío de reportes mensuales por email.
- **Twilio SDK** para el envío de resúmenes por WhatsApp.
- **File System (fs/promises)** para persistencia de datos en un archivo JSON local.

## 2. Estructura del Proyecto

```text
/
├── components/          # Componentes de la interfaz (Dashboard, Logs, Employees, etc.)
├── DB/                  # Lógica de comunicación con la base de datos (API wrapper)
├── types/               # Definiciones de tipos TypeScript
├── App.tsx              # Componente principal y rutas
├── server.ts            # Servidor Express y API
├── database.json        # Almacenamiento persistente (generado automáticamente)
├── package.json         # Dependencias y scripts
└── .env.example         # Plantilla de variables de entorno
```

## 3. Configuración del Entorno

Es necesario configurar las siguientes variables de entorno para que las notificaciones funcionen:

### Correo Electrónico (SMTP)
- `SMTP_HOST`: Servidor SMTP (ej: smtp.gmail.com).
- `SMTP_PORT`: Puerto SMTP (ej: 587).
- `SMTP_USER`: Tu correo electrónico.
- `SMTP_PASS`: Contraseña de aplicación (no la personal).

### WhatsApp (Twilio)
- `TWILIO_ACCOUNT_SID`: Tu SID de cuenta de Twilio.
- `TWILIO_AUTH_TOKEN`: Tu Token de autenticación de Twilio.
- `TWILIO_WHATSAPP_NUMBER`: Número de WhatsApp de Twilio (ej: `whatsapp:+14155238886`).
- `WHATSAPP_TO_NUMBER`: Tu número de teléfono para recibir alertas (ej: `+34600000000`).

## 4. Pasos para la Implementación

### Paso 1: Instalación de Dependencias
```bash
npm install express nodemailer twilio xlsx react-router-dom recharts lucide-react cors
npm install -D tsx typescript vite @vitejs/plugin-react @types/express @types/node @types/nodemailer
```

### Paso 2: Servidor API (`server.ts`)
Configurar un servidor Express que:
1. Sirva los archivos estáticos de la aplicación.
2. Gestione los endpoints `/api/data` (GET/POST) para leer y escribir en `database.json`.
3. Implemente `/api/send-email` para enviar adjuntos en base64 (Excel).
4. Implemente `/api/send-whatsapp` para notificaciones rápidas.

### Paso 3: Lógica de Datos (`src/DB/db.ts`)
Crear un wrapper que centralice las llamadas a la API para:
- Guardar/Obtener empleados.
- Guardar/Obtener registros de jornada.
- Exportar/Importar backups en JSON y SQL.

### Paso 4: Componentes Principales
1. **Dashboard:** Resumen de horas, gráfico de actividad y botón de exportación mensual a Excel.
2. **Logs:** Formulario para registrar entradas/salidas y listado histórico.
3. **Employees:** Gestión de la plantilla (añadir/editar/eliminar).

### Paso 5: Exportación a Excel
Utilizar la librería `xlsx` para:
- Filtrar los registros del mes actual.
- Convertir los datos JSON a una hoja de cálculo.
- Generar el archivo `.xlsx` para descarga directa o envío por email.

## 5. Funcionalidades Clave
- **Fichaje Rápido:** Formulario simplificado en el dashboard para registros inmediatos.
- **Cálculo Automático:** El sistema resta 1 hora de descanso automáticamente y calcula horas extras a partir de las 8 horas de jornada.
- **Reporte Mensual Automático:** El sistema detecta el último día del mes y ofrece enviar el reporte por email a `antonioyg@gmail.com`.
- **Compatibilidad con Google Sheets:** Los archivos generados son `.xlsx` nativos, lo que garantiza que se abran perfectamente en Google Drive.
