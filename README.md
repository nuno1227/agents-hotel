<div align="center">

# Agents Hotel

**Uma equipe de IA em um hotel de pixel art.**

[Baixar extensão](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [Instalador do NZ Code](https://github.com/nuno1227/nzcode/releases/latest/download/NZ-Code-Setup-x64.exe) · [Novidades](CHANGELOG.md)

![Prédio do Agents Hotel com oito andares e painel lateral de entregas](docs/hotel.png)

</div>

Escreva um pedido e acompanhe o trabalho de cada especialista. O elevador mostra quem recebeu a tarefa e o que já foi entregue. Abra um andar para conversar com a equipe ou mudar a posição dos móveis.

## Onde usar

| Ambiente | Como abrir | De onde vêm os modelos |
| --- | --- | --- |
| [NZ Code para Windows](https://github.com/nuno1227/nzcode) | **Agents Hotel** na barra lateral, já incluído | Provedores conectados na IDE |
| Antigravity IDE para Windows | Instale o VSIX e abra **Agents Hotel: Abrir hotel** | Antigravity CLI (`agy`) |
| VS Code para Windows | Instale o VSIX e abra **Agents Hotel: Abrir hotel** | OpenCode local |
| Outra IDE com terminal local no Windows | Rode o lançador abaixo. O painel abre no navegador | OpenCode local |
| Monitor clássico | **Agents Hotel: Monitor clássico** na paleta de comandos | Acompanha atividade local sem iniciar uma equipe |

O NZ Code tem uma integração própria. A extensão e o lançador funcionam de forma independente. As contas e o histórico do NZ Code ficam separados. Compatibilidade com terminal significa que a IDE pode executar o lançador. Para mostrar o prédio dentro do editor, é preciso suporte à extensão.

## Dentro do NZ Code

![O prédio do Hotel no NZ Code com a primeira etapa entregue e a segunda em andamento](docs/hotel-nz.png)

O [NZ Code para Windows](https://github.com/nuno1227/nzcode) traz o Hotel integrado à IDE. No tema Ink, a luz das janelas e dos postes da vila se repete nos controles em âmbar. O painel do elevador reúne o pedido, o número de etapas entregues e o especialista que está trabalhando agora. Clique em uma etapa para ler a resposta. Use **Elevador** para liberar espaço para o prédio.

Para mudar as cores do Hotel, abra [Aparência no NZ Code](docs/temas-nz.png). O cenário acompanha o modo claro ou escuro. [Veja a vila de dia](docs/hotel-nz-dia.png). Você também pode desativar as animações da interface.

*Esta imagem usa uma tarefa simulada. A extensão independente e o lançador continuam com a interface mostrada no início deste guia.*

## Comece em poucos minutos

Para a versão independente ou a extensão, use Windows x64 com Python 3.11 ou superior, Tk, o lançador `py` e Bun. Instale o Git para trabalhar com cópias.

**Antigravity IDE** · Instale o Antigravity CLI e confira a conta com `agy models`. Se necessário, entre com `agy login`. Escolha o modelo na barra do Hotel. O catálogo e a execução usam o CLI do Antigravity, sem iniciar o OpenCode. A conta do CLI e a seleção do chat da IDE podem ser diferentes.

A partir da extensão 0.8.1, novos terminais integrados herdam essa preferência após a ativação. Para selecionar a mesma fonte em outro terminal, execute `.\agents-hotel.cmd --antigravity`. A lista de modelos, os agendamentos e o histórico do motor ficam separados dos do OpenCode. O Hotel usa o modo de planejamento para análise e permite edições só na etapa de desenvolvimento autorizada. Solicitações de permissão interativas são recusadas. Tarefas que dependam dessas permissões podem ficar incompletas.

**VS Code e terminal comum** · Instale também o OpenCode e confira os comandos abaixo.

```powershell
py -3 -c "import tkinter"
bun --version
opencode --version
opencode auth login
```

**Na IDE** · Baixe o [VSIX](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix). Em Extensões, abra o menu **⋯ → Instalar do VSIX**. Recarregue a janela e use **Ctrl + Shift + P → Agents Hotel: Abrir hotel**. A extensão usa a API do VS Code 1.85 ou superior e requer um espaço de trabalho confiável.

**Pelo terminal** · No PowerShell, execute os comandos abaixo ou [baixe o ZIP](https://github.com/nuno1227/agents-hotel/archive/refs/heads/main.zip), extraia a pasta inteira e abra `agents-hotel.cmd`.

```powershell
git clone https://github.com/nuno1227/agents-hotel.git
cd agents-hotel
.\agents-hotel.cmd
```

Mantenha a aba ou janela de controle aberta durante a execução. Abra uma instância por vez para evitar agendamentos duplicados. Para atualizar uma cópia clonada, use `git pull --ff-only` na pasta do projeto.

## Primeiro pedido

1. Selecione uma pasta de projeto em **Escolher projeto**.
2. Em **Hotel e IA**, escolha um provedor. Você pode atribuir modelos diferentes a tarefas simples, complexas ou de revisão.
3. Selecione **Só analisar** e experimente o pedido abaixo.

> Leia o projeto e explique por onde começar. Liste três melhorias pequenas e diga como testar cada uma.

4. Veja o repasse no elevador e confira as respostas em **Tarefas**. Para personalizar uma sala, clique no andar, abra **Layout** e salve antes de sair.

**Editar original** permite alterar arquivos e executar comandos. Use esse modo em projetos confiáveis, de preferência com as mudanças anteriores salvas no Git. O provedor escolhido pode receber o pedido e o conteúdo necessário para executá-lo. Não inclua senhas nem chaves nos pedidos.

## Monitor clássico

![Sala do monitor clássico com personagens de demonstração](docs/escritorio.png)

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

## Código e licença

- [Motor e serviço local](hotel/) · [Interface do prédio](hotel/web/) · [Extensão](ide/) · [Editor das salas](fonte/webview-ui/)
- [Guia técnico e testes](hotel/README.md) · [Histórico de versões](CHANGELOG.md)

Agents Hotel é open source sob a [licença MIT](LICENSE). O escritório usa o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca. As imagens mostram dados de demonstração. O NZ Code é distribuído separadamente como instalador.
