
import { GoogleGenAI } from "@google/genai";
import { TimeEntry, Employee } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });

export const getWorkInsights = async (employee: Employee, entries: TimeEntry[]) => {
  if (entries.length === 0) return "Aún no hay suficientes datos para generar insights.";

  const totalOvertime = entries.reduce((acc, curr) => acc + curr.overtimeHours, 0);
  const avgWorkHours = entries.reduce((acc, curr) => acc + curr.totalWorkHours, 0) / entries.length;

  const prompt = `Analiza los siguientes datos de jornada laboral para el empleado ${employee.name} (${employee.position}):
  - Total de horas extras acumuladas: ${totalOvertime.toFixed(2)} horas.
  - Promedio de horas trabajadas por día: ${avgWorkHours.toFixed(2)} horas.
  - La jornada estándar es de 8 horas más 1 hora de comida obligatoria (9 horas de presencia total).
  
  Por favor, proporciona 3 consejos breves en español sobre balance vida-trabajo y productividad basados en estos datos.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "No se pudieron obtener insights en este momento.";
  }
};
