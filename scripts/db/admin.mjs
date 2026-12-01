// Da o quita acceso al panel a un usuario que YA existe en Supabase Auth (se crea en el dashboard:
// Authentication → Users → Add user). Usa la service role (solo en scripts de Node, nunca en el sitio).
//
//   pnpm db:add-admin correo@dominio.com
//   pnpm db:remove-admin correo@dominio.com
import { createClient } from "@supabase/supabase-js";

const [mode, emailArg] = process.argv.slice(2);
const email = (emailArg ?? "").trim().toLowerCase();
if (!["add", "remove"].includes(mode) || !email.includes("@")) {
  console.error("Uso: pnpm db:add-admin <correo>   ·   pnpm db:remove-admin <correo>");
  process.exit(1);
}
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env.local.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

let user;
for (let page = 1; !user; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email);
  if (data.users.length < 200) break;
}
if (!user) {
  console.error(`No existe en Supabase Auth un usuario con el correo ${email}.`);
  console.error("Créalo primero en el dashboard de Supabase (Authentication → Users → Add user) y vuelve a correr el comando.");
  process.exit(1);
}

const { data: row, error: readError } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
if (readError) throw readError;

if (mode === "add") {
  if (row) {
    console.log(`${email} ya era admin: puede entrar al panel. No se cambió nada.`);
  } else {
    const { error } = await db.from("admins").insert({ user_id: user.id });
    if (error) throw error;
    console.log(`Listo: ${email} ya puede entrar al panel con su contraseña.`);
  }
} else {
  if (!row) {
    console.log(`${email} no era admin. No se cambió nada.`);
  } else {
    const { count } = await db.from("admins").select("user_id", { count: "exact", head: true });
    if (count === 1) {
      console.error(`${email} es el único admin. Agrega otro antes de quitarlo (si no, nadie podría entrar al panel).`);
      process.exit(1);
    }
    const { error } = await db.from("admins").delete().eq("user_id", user.id);
    if (error) throw error;
    console.log(`Listo: ${email} ya no puede entrar al panel (su usuario sigue existiendo en Auth; bórralo en el dashboard si hace falta).`);
  }
}
