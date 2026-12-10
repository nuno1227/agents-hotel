# Agents Hotel

Um hotel em pixel art para acompanhar seus agentes locais. Cada sessão aparece como um personagem. Deixe o hotel aberto na IDE e veja quem voltou ao trabalho enquanto você alterna entre projetos.

![Hotel com três sessões de demonstração](docs/escritorio.png)

**Navegação:** segure o botão esquerdo e arraste o cenário para mover a câmera. Um clique simples seleciona o personagem. No editor de layout, use o botão do meio para arrastar a câmera.

## Check-in com uma frase

Veja as [novidades por versão](CHANGELOG.md). O hotel restaura o cenário salvo em `%LOCALAPPDATA%\Agents Hotel\layout.json`; para fazer uma cópia, use **Settings → Export Layout**.

No Windows, o hotel reconhece a janela do GambiarraInfinite, Antigravity App ou Codex App, mesmo minimizada. Um personagem representa cada app aberto. Serviços auxiliares sem janela não contam. A presença indica apenas que o app está aberto; atividade depende de eventos da sessão.

> Instale o Agents Hotel: https://github.com/nuno1227/agents-hotel. Pergunte onde quero abrir o hotel e qual agente quero acompanhar.

A [skill de instalação](skills/agents-hotel/SKILL.md) orienta a IA no seu computador. O projeto é público e requer Windows e Python 3 (`py -3`).

## Onde abrir

- **Na IDE:** baixe [agents-hotel.vsix](agents-hotel.vsix). No Antigravity IDE ou VS Code desktop, abra **Extensões → ⋯ → Install from VSIX…**. Use `Ctrl+Shift+P` → **Agents Hotel: Abrir hotel**. Quem já tinha a extensão pode instalar por cima e recarregar a janela. Cursor e Windsurf podem usar o mesmo procedimento se a versão instalada aceitar VSIX e a API VS Code 1.85+; a integração visual nesses editores ainda não foi validada.
- **Fora da IDE:** extraia o projeto inteiro e dê dois cliques em **`Agents Hotel.pyw`**. Com Python e Tkinter instalados, o mesmo hotel abre no navegador local. A pequena janela de controle permite reabrir ou encerrar o serviço. Não precisa de terminal.

## Quem pode aparecer no hotel?

| Agente | Sinal observado no seu computador |
|---|---|
| Antigravity IDE | Gravações nos bancos de conversas do perfil local |
| Claude Code | Transcrições `.jsonl` em `~/.claude/projects` (também respeita `CLAUDE_CONFIG_DIR`) |
| Codex CLI | Rollouts locais em `~/.codex/sessions` (também respeita `CODEX_HOME`) |
| Gemini CLI | Históricos `session-*.json` em `~/.gemini/tmp/*/chats` |
| GambiarraInfinite | Eventos de ferramentas das sessões vinculadas à pasta aberta |

Nos adaptadores por arquivo, atividade significa **gravação recente**, não necessariamente execução de uma ferramenta. Cada fonte mostra até oito sessões atualizadas após a abertura do monitor. Sem nova gravação, o personagem entra em repouso após 12 segundos e sai após 30 segundos. Use uma sessão local com histórico habilitado; chats hospedados apenas na nuvem não aparecem.

![Ajustes do hotel](docs/ajustes.png)

*Capturas da interface em execução com dados de demonstração.* O serviço escuta em `127.0.0.1`; os adaptadores por arquivo usam metadados, sem enviar o texto das conversas ao painel.
