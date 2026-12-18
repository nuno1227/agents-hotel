# Handoff — Agents Hotel

> Pra próxima sessão/agente continuar sem reler tudo. Atualize ao entregar.

- **Última entrega:** 2026-12-18 — v2.0.0 "Nanquim" (redesign visual que combina com o Snoopy Code)
  e diretrizes do kit-nuno. Publicado no `main` e na release v2.0.0 com o VSIX.
- **Próximo passo:** A CONFIRMAR com o nuno.
- **Não refazer:** A CONFIRMAR (consultar `30-Projetos/pixel-gambiarra.md` no vault e `PLANO.md`).
- **Armadilhas conhecidas:**
  - `hotel/web/suite.css` é cópia de `packages/app/public/torre/suite.css` do Snoopy Code. Mudou em um
    lugar, copie para o outro. Os tokens de cor ficam nos blocos do início do arquivo.
  - `hotel/motor` é cópia independente da Torre integrada ao Snoopy Code
    (`E:\Nuno\SnoopyCode\Projeto`). A cópia Python é antiga e o teste dela não valida a IDE.
  - `test_interface` precisa de Bun, Playwright e Chrome ou Edge. Para os testes simulados, deixe
    `TORRE_LIVE_MODEL` sem valor.
  - Histórico do motor fica em `%LOCALAPPDATA%/Agents Hotel/torre`.
  - `torre/` é submódulo (repo `torre-gambiarra`): commite lá dentro primeiro e depois atualize o
    ponteiro aqui. Clone novo precisa de `git submodule update --init`, e só funciona depois do push
    da branch da Torre.
