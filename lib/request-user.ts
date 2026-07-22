export function getRequestUser(request: Request): string | null {
  const email = request.headers.get("oai-authenticated-user-email");
  if (email) return email.toLowerCase();

  const host = new URL(request.url).hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "local-preview@studio.internal";
  }
  return null;
}

export function unauthorized() {
  return Response.json({ error: "请先通过团队工作区登录。" }, { status: 401 });
}
