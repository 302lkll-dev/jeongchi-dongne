// 회원가입: 인증 메일 없이 바로 이용할 수 있는 계정을 만듭니다.
// 비밀 키는 Supabase가 이 함수에만 자동으로 넣어 주며, 사이트 코드에는 없습니다.
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGIN = "https://jeongchi-dongne.onrender.com";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const headers = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const reply = (status: number, code: string) => new Response(JSON.stringify({ code }), { status, headers });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, "bad_request");
  if (req.headers.get("origin") !== ORIGIN) return reply(403, "bad_request");
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, "bad_request"); }
  const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b?.password === "string" ? b.password : "";
  const nickname = typeof b?.nickname === "string" ? b.nickname.trim() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, "email_address_invalid");
  if (password.length < 8 || new TextEncoder().encode(password).length > 72) return reply(400, "weak_password");
  if (!nickname || nickname.length > 20 || b.agreed !== true) return reply(400, "bad_request");

  // 한 곳에서 대량 가입하는 것을 막음 (IP는 원래 값 대신 알아볼 수 없게 바꿔 하루만 보관)
  const ip = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(KEY + ip));
  const ipHash = Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, "0")).join("");
  const { data: ok, error: limitError } = await db.rpc("signup_allowed", { p_ip: ipHash });
  if (limitError) { console.error("limit", limitError.message); return reply(500, "server_error"); }
  if (!ok) return reply(429, "too_many");

  const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { nickname, agreed: "true" } });
  if (error) {
    const known = ["email_exists", "user_already_exists", "weak_password", "email_address_invalid"].includes(error.code ?? "");
    if (!known) console.error("create", error.code, error.message);
    return reply(known ? 400 : 500, known ? error.code! : "server_error");
  }
  return reply(200, "ok");
});
