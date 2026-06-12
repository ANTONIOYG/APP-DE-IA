import express from "express";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import twilio from "twilio";
import path from "path";
import cors from "cors";
import fs from "fs/promises";

const DB_FILE = path.join(process.cwd(), 'database.json');

async function initDB() {
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify({ employees: [], entries: [] }));
  }
}

async function startServer() {
  await initDB();
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // API routes FIRST
  app.get("/api/data", async (req, res) => {
    try {
      const data = await fs.readFile(DB_FILE, 'utf-8');
      res.json(JSON.parse(data));
    } catch (error) {
      res.status(500).json({ error: "Error reading database" });
    }
  });

  app.post("/api/data", async (req, res) => {
    try {
      await fs.writeFile(DB_FILE, JSON.stringify(req.body, null, 2));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Error writing database" });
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
        from: fromNumber, // e.g., 'whatsapp:+14155238886'
        to: `whatsapp:${toNumber}` // e.g., 'whatsapp:+34600000000'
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

      // Check for SMTP config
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
