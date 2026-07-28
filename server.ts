import express from "express";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import twilio from "twilio";
import path from "path";
import cors from "cors";
import fs from "fs/promises";
import { db } from "./src/db/index.ts";
import { employees, entries } from "./src/db/schema.ts";
import { notInArray } from "drizzle-orm";

const DB_FILE = path.join(process.cwd(), 'database.json');

async function initDB() {
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify({ employees: [], entries: [] }));
  }
}

async function seedCloudSQL() {
  try {
    // Check if we have employees in Cloud SQL
    const currentEmployees = await db.select().from(employees);
    if (currentEmployees.length === 0) {
      console.log("Cloud SQL empty. Seeding from database.json...");
      let fileData;
      try {
        fileData = await fs.readFile(DB_FILE, "utf-8");
      } catch {
        return;
      }
      const data = JSON.parse(fileData);
      if (data.employees && data.employees.length > 0) {
        for (const emp of data.employees) {
          await db.insert(employees).values({
            id: emp.id,
            name: emp.name,
            position: emp.position,
            email: emp.email,
            joinDate: emp.joinDate,
          }).onConflictDoNothing();
        }
      }
      if (data.entries && data.entries.length > 0) {
        for (const entry of data.entries) {
          await db.insert(entries).values({
            id: entry.id,
            employeeId: entry.employeeId,
            date: entry.date,
            clockIn: entry.clockIn,
            clockOut: entry.clockOut,
            totalWorkHours: Number(entry.totalWorkHours),
            overtimeHours: Number(entry.overtimeHours),
            weekendHours: Number(entry.weekendHours),
            notes: entry.notes || "",
          }).onConflictDoNothing();
        }
      }
      console.log("Cloud SQL seeded successfully!");
    }
  } catch (error) {
    console.error("Error seeding Cloud SQL:", error);
  }
}

function buildMimeMessage({ to, subject, text, filename, content, contentType }: {
  to: string;
  subject: string;
  text: string;
  filename?: string;
  content?: string;
  contentType?: string;
}) {
  const boundary = 'foo_bar_baz_boundary';
  const mailLines = [
    `To: ${to}`,
    `Subject: =?utf-8?B?${Buffer.from(subject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    text,
    ''
  ];

  if (filename && content) {
    mailLines.push(
      `--${boundary}`,
      `Content-Type: ${contentType || 'application/octet-stream'}; name="${filename}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${filename}"`,
      '',
      content,
      ''
    );
  }

  mailLines.push(`--${boundary}--`);

  const rawEmail = mailLines.join('\r\n');
  return Buffer.from(rawEmail)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function startServer() {
  await initDB();
  // Try to seed Cloud SQL with initial data on boot
  await seedCloudSQL();

  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // API routes FIRST
  app.get("/api/data", async (req, res) => {
    try {
      const emps = await db.select().from(employees);
      const ents = await db.select().from(entries);
      res.json({ employees: emps, entries: ents });
    } catch (error: any) {
      console.error("Error reading Cloud SQL:", error);
      // Fallback to database.json if Cloud SQL fails
      try {
        const data = await fs.readFile(DB_FILE, 'utf-8');
        res.json(JSON.parse(data));
      } catch (fileErr) {
        res.status(500).json({ error: "Error reading database" });
      }
    }
  });

  app.post("/api/data", async (req, res) => {
    try {
      const { employees: clientEmployees, entries: clientEntries } = req.body;

      // 1. Sync Employees
      if (Array.isArray(clientEmployees)) {
        for (const emp of clientEmployees) {
          await db.insert(employees)
            .values({
              id: emp.id,
              name: emp.name,
              position: emp.position,
              email: emp.email,
              joinDate: emp.joinDate,
            })
            .onConflictDoUpdate({
              target: employees.id,
              set: {
                name: emp.name,
                position: emp.position,
                email: emp.email,
                joinDate: emp.joinDate,
              },
            });
        }
        
        // Cleanup deleted employees
        const clientEmpIds = clientEmployees.map(e => e.id);
        if (clientEmpIds.length > 0) {
          await db.delete(employees).where(notInArray(employees.id, clientEmpIds));
        } else {
          await db.delete(employees);
        }
      }

      // 2. Sync Entries
      if (Array.isArray(clientEntries)) {
        for (const entry of clientEntries) {
          await db.insert(entries)
            .values({
              id: entry.id,
              employeeId: entry.employeeId,
              date: entry.date,
              clockIn: entry.clockIn,
              clockOut: entry.clockOut,
              totalWorkHours: Number(entry.totalWorkHours),
              overtimeHours: Number(entry.overtimeHours),
              weekendHours: Number(entry.weekendHours),
              notes: entry.notes || "",
            })
            .onConflictDoUpdate({
              target: entries.id,
              set: {
                employeeId: entry.employeeId,
                date: entry.date,
                clockIn: entry.clockIn,
                clockOut: entry.clockOut,
                totalWorkHours: Number(entry.totalWorkHours),
                overtimeHours: Number(entry.overtimeHours),
                weekendHours: Number(entry.weekendHours),
                notes: entry.notes || "",
              },
            });
        }

        // Cleanup deleted entries
        const clientEntryIds = clientEntries.map(e => e.id);
        if (clientEntryIds.length > 0) {
          await db.delete(entries).where(notInArray(entries.id, clientEntryIds));
        } else {
          await db.delete(entries);
        }
      }

      // Also backup to database.json
      await fs.writeFile(DB_FILE, JSON.stringify(req.body, null, 2));
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error writing to Cloud SQL:", error);
      // Fallback backup write
      try {
        await fs.writeFile(DB_FILE, JSON.stringify(req.body, null, 2));
        res.json({ success: true, warning: "Saved to local JSON, Cloud SQL failed." });
      } catch (fileErr) {
        res.status(500).json({ error: "Error writing database" });
      }
    }
  });

  app.post("/api/send-gmail", async (req, res) => {
    try {
      const { to, subject, text, filename, content, contentType } = req.body;

      // Get authorization token from headers
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: "No se proporcionó el token de acceso de Gmail." });
      }
      const accessToken = authHeader.split('Bearer ')[1];

      // Build MIME message and encode
      const rawMessage = buildMimeMessage({ to, subject, text, filename, content, contentType });

      // Call Google Gmail API
      const googleResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ raw: rawMessage })
      });

      if (!googleResponse.ok) {
        const errText = await googleResponse.text();
        console.error("Error calling Gmail API:", errText);
        return res.status(googleResponse.status).json({ error: `Error de la API de Gmail: ${errText}` });
      }

      const result = await googleResponse.json();
      res.json({ success: true, messageId: result.id });
    } catch (error: any) {
      console.error("Error in /api/send-gmail:", error);
      res.status(500).json({ error: error.message || "Error al enviar el correo con Gmail." });
    }
  });

  app.post("/api/send-whatsapp", async (req, res) => {
    try {
      const { message } = req.body;

      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;
      const toNumber = process.env.WHATSAPP_TO_NUMBER;

      if (!accountSid || !authToken || !fromNumber || !toNumber) {
        return res.status(500).json({ 
          error: "Configuración de Twilio incompleta. Configura TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_NUMBER y WHATSAPP_TO_NUMBER en las variables de entorno." 
        });
      }

      const client = twilio(accountSid, authToken);
      await client.messages.create({
        body: message,
        from: fromNumber,
        to: `whatsapp:${toNumber}`
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error sending WhatsApp:", error);
      res.status(500).json({ error: error.message || "Error al enviar WhatsApp" });
    }
  });

  app.post("/api/send-email", async (req, res) => {
    try {
      const { to, subject, text, filename, content, contentType, encoding } = req.body;

      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT || 587;
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;

      if (!smtpHost || !smtpUser || !smtpPass) {
        return res.status(500).json({ 
          error: "Configuración de email incompleta. Configura SMTP_HOST, SMTP_USER y SMTP_PASS en las variables de entorno de AI Studio." 
        });
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(smtpPort),
        secure: Number(smtpPort) === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"WorkLog Pro" <${smtpUser}>`,
        to,
        subject,
        text,
        attachments: [
          {
            filename,
            content: encoding === 'base64' ? Buffer.from(content, 'base64') : (contentType === 'text/csv' ? '\uFEFF' + content : content),
            contentType: contentType || 'text/plain',
          }
        ]
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: error.message || "Error al enviar el email" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
