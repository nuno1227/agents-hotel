export function issue(error: unknown) {
  const text = String(error)
  if (/\b429\b|quota|rate.limit|resource.exhausted|cota esgotada|usage limit/i.test(text))
    return { kind: "quota", hint: "Limite de uso atingido. Confira a cota ou escolha outro modelo em Ajustes." }
  if (/\b(401|403)\b|unauthenticated|unauthorized|authentication required|not logged in/i.test(text))
    return { kind: "login", hint: "Confira o login e o acesso ao modelo na fonte selecionada." }
  if (/ECONN|ENOTFOUND|ETIMEDOUT|network|timeout|tempo esgotado|fetch failed|encerrou a conexão/i.test(text))
    return { kind: "network", hint: "Conexão interrompida. Confira a rede e atualize a lista de modelos." }
  return null
}
export function backupFor(model: string, backup: unknown, models: string[], started: boolean, error: unknown) {
  return !started &&
    typeof backup === "string" &&
    backup !== model &&
    backup.includes("/") &&
    backup.split("/")[0] === model.split("/")[0] &&
    models.includes(backup) &&
    issue(error)?.kind === "quota"
    ? backup
    : ""
}
export function publication(details: string) {
  return /\b(vercel|netlify|deploy(?:ment)?|publish|firebase\s+deploy|wrangler|surge|flyctl|gh\s+release|git\s+push)\b/i.test(
    details,
  )
}
export function commandAllowed(policy: any, details: string) {
  return !policy.terminalBlocked && !(policy.deployBlocked && publication(details))
}
