---
name: agents-hotel
description: Use when someone asks to install or update Agents Hotel or visualize local coding agent sessions.
---

# Instalar Agents Hotel

Pergunte o que faltar: **“Em qual IDE quer abrir o hotel, ou prefere uma janela externa? Qual agente quer acompanhar?”** Consulte a tabela de fontes no [README](../../README.md). Diferencie suporte ao editor de suporte ao histórico de um agente.

1. Verifique Windows, Python 3 e acesso ao computador local. Se só tiver acesso a um chat remoto, entregue os passos manuais. Use um clone autorizado de `https://github.com/nuno1227/agents-hotel` ou ZIP extraído; não solicite tokens no chat.
2. Para Antigravity IDE, VS Code, Cursor ou Windsurf, localize **a CLI do editor escolhido** (`antigravity-ide`, `code`, `cursor` ou `windsurf`) e use `--install-extension` com o caminho absoluto de `agents-hotel.vsix`. Confirme que o editor aceita VSIX e API 1.85+. Sem CLI ou terminal, indique **Extensões → ⋯ → Install from VSIX…**.
3. Execute **Agents Hotel: Abrir hotel** na paleta. Em atualizações, use **Developer: Reload Window** se necessário. O ID interno `nuno1227.gambiarra-agent` foi preservado para atualizar instalações anteriores sem duplicar o painel.
4. Sem extensões compatíveis, explique que o hotel precisa abrir fora do aplicativo. Com Python e Tkinter instalados, abra `Agents Hotel.pyw` do clone completo pelo Explorer. Não ofereça painel textual.
5. Peça uma interação no agente escolhido e verifique o personagem. Se o painel estiver vazio, confirme que existe um histórico local no formato documentado e que teve atividade recente. Diferencie instalação confirmada, interface aberta e sessão detectada.
