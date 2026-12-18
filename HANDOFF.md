# Handoff — Agents Hotel

> Pra próxima sessão/agente continuar sem reler tudo. Atualize ao entregar.

- **Última entrega:** 2026-12-18 — diretrizes do kit-nuno aplicadas na raiz (AGENTS.md mesclado com a
  regra de memória do vault que já existia). Código: v1.9.0, commit `169580a`.
- **Próximo passo:** A CONFIRMAR com o nuno.
- **Não refazer:** A CONFIRMAR (consultar `30-Projetos/pixel-gambiarra.md` no vault e `PLANO.md`).
- **Armadilhas conhecidas:**
  - `hotel/motor` é cópia independente da Torre integrada ao Snoopy Code
    (`E:\Nuno\SnoopyCode\Projeto`). A cópia Python é antiga e o teste dela não valida a IDE.
  - `test_interface` precisa de Bun, Playwright e Chrome ou Edge. Para os testes simulados, deixe
    `TORRE_LIVE_MODEL` sem valor.
  - Histórico do motor fica em `%LOCALAPPDATA%/Agents Hotel/torre`.
  - `torre/` é submódulo (repo `torre-gambiarra`): commite lá dentro primeiro e depois atualize o
    ponteiro aqui. Clone novo precisa de `git submodule update --init`, e só funciona depois do push
    da branch da Torre.
