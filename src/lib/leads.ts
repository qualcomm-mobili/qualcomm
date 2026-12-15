// Formularios de contacto: campos y validación. Puro: lo usan el formulario (cliente) y la server action.

export const LEAD_VARIANTS = ["contacto", "empresarial", "catalogo", "whatsapp"] as const;
export type LeadVariant = (typeof LEAD_VARIANTS)[number];
export type LeadValues = Record<string, string>;
export type LeadErrors = Record<string, string>;

export type LeadField = {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "date" | "select" | "textarea" | "consent";
  required?: boolean;
  options?: string[];
  autoComplete?: string;
  /** Teléfono de México: exactamente 10 dígitos (se acepta el +52). */
  mx?: boolean;
  /** Ocupa las dos columnas. */
  full?: boolean;
};

const nombre: LeadField = { name: "nombre", label: "Nombre", type: "text", required: true, autoComplete: "name" };
const correo: LeadField = { name: "correo", label: "Correo", type: "email", required: true, autoComplete: "email" };
const empresa: LeadField = { name: "empresa", label: "Empresa", type: "text", autoComplete: "organization" };
const telefono: LeadField = { name: "telefono", label: "Teléfono", type: "tel", autoComplete: "tel" };
const aviso: LeadField = { name: "aviso", label: "Acepto el aviso de privacidad", type: "consent", required: true, full: true };

export const LEAD_FORMS: Record<LeadVariant, { submit: string; fields: LeadField[] }> = {
  contacto: {
    submit: "Enviar mensaje",
    fields: [nombre, correo, { ...telefono, required: true }, empresa, { name: "mensaje", label: "Mensaje", type: "textarea", required: true, full: true }],
  },
  empresarial: {
    submit: "Solicitar cotización empresarial",
    fields: [
      nombre,
      { ...empresa, required: true },
      { name: "cargo", label: "Cargo", type: "text", autoComplete: "organization-title" },
      correo,
      { ...telefono, required: true },
      { name: "ciudad", label: "Ciudad", type: "text", required: true, autoComplete: "address-level2" },
      {
        name: "tipo",
        label: "Tipo de proyecto",
        type: "select",
        required: true,
        options: ["Oficina abierta", "Privados", "Sala de juntas", "Recepción", "Comedor", "Espacio educativo", "Proyecto completo", "Otro"],
      },
      { name: "puestos", label: "Número aproximado de puestos", type: "select", required: true, options: ["1 a 10", "11 a 25", "26 a 50", "51 a 100", "Más de 100", "Aún no lo sé"] },
      { name: "fecha", label: "Fecha estimada", type: "date", full: true },
      { name: "mensaje", label: "Cuéntanos sobre tu proyecto", type: "textarea", full: true },
      aviso,
    ],
  },
  catalogo: {
    submit: "Solicitar catálogo",
    fields: [nombre, correo, { ...empresa, full: true }],
  },
  // Antes de abrir WhatsApp: así llega el contacto aunque la persona no escriba.
  whatsapp: {
    submit: "Continuar",
    fields: [{ ...nombre, full: true }, { ...telefono, required: true, mx: true, full: true }, aviso],
  },
};

/** Campo trampa: las personas no lo ven; si llega lleno, es un bot. */
export const HONEYPOT = "sitio_web";

export const isLeadVariant = (v: unknown): v is LeadVariant => LEAD_VARIANTS.includes(v as LeadVariant);

const maxLength = (f: LeadField) => (f.type === "textarea" ? 4000 : 200);

/** Valores de los campos del formulario, recortados. Ignora cualquier campo que no sea suyo. */
export function readLead(variant: LeadVariant, data: FormData): LeadValues {
  return Object.fromEntries(
    LEAD_FORMS[variant].fields.map((f) => {
      const value = data.get(f.name);
      return [f.name, typeof value === "string" ? value.trim() : ""];
    }),
  );
}

export function validateLead(variant: LeadVariant, values: LeadValues): LeadErrors {
  const errors: LeadErrors = {};
  for (const f of LEAD_FORMS[variant].fields) {
    const v = values[f.name] ?? "";
    if (!v) {
      if (f.required) errors[f.name] = f.type === "consent" ? "Para enviar, acepta el aviso de privacidad." : f.type === "select" ? "Elige una opción." : `Escribe tu ${f.name === "mensaje" ? "mensaje" : f.label.toLowerCase()}.`;
      continue;
    }
    if (v.length > maxLength(f)) errors[f.name] = `Usa máximo ${maxLength(f)} caracteres.`;
    else if (f.type === "email" && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v)) errors[f.name] = "Revisa el correo; debe ser como nombre@empresa.com.";
    else if (f.mx && !/^(\+?52)?\d{10}$/.test(v.replace(/[\s().-]/g, ""))) errors[f.name] = "Escribe los 10 dígitos de tu teléfono.";
    else if (f.type === "tel" && v.replace(/\D/g, "").length < 10) errors[f.name] = "Escribe el teléfono con lada (10 dígitos).";
    else if (f.type === "select" && !f.options!.includes(v)) errors[f.name] = "Elige una opción.";
    else if (f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors[f.name] = "Revisa la fecha.";
  }
  return errors;
}

/** Campos llenos como [etiqueta, valor], para la confirmación y el correo. */
export const leadRows = (variant: LeadVariant, values: LeadValues): [string, string][] =>
  LEAD_FORMS[variant].fields.filter((f) => values[f.name]).map((f) => [f.label, f.type === "consent" ? "Sí" : f.type === "date" ? values[f.name].split("-").reverse().join("/") : values[f.name]]);

/** Texto plano "Campo: valor" para el correo. */
export const leadSummary = (variant: LeadVariant, values: LeadValues) =>
  leadRows(variant, values)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n");
