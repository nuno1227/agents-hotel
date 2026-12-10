# Gambiarra Agent

**Um escritório em pixel art para ver seus agentes trabalhando.** No Antigravity, ele mora numa aba ao lado do Terminal: mande uma mensagem, volte para o escritório e acompanhe o personagem. Você pode continuar na pasta do seu projeto.

![Escritório do Gambiarra Agent com mesas, computadores e três sessões de exemplo](docs/escritorio.png)

*Captura da interface em execução com sessões fictícias. Nenhuma conversa pessoal aparece nos prints.*

## Instale com uma frase

Cole isto na IA que você usa para configurar seu computador:

> Instale o Gambiarra Agent: https://github.com/nuno1227/gambiarra-agent. Leia a skill de instalação e me pergunte onde quero abrir o escritório.

A [skill de instalação](skills/instalar-gambiarra-agent/SKILL.md) orienta a IA a escolher **o lugar onde o escritório aparece** e **a fonte que fornece atividade**. São escolhas diferentes: abrir um painel no VS Code, por exemplo, não dá acesso automático às conversas do Copilot.

O fluxo foi preparado para **Windows com Python 3** (`py -3`). O repositório é privado: a IA precisa de acesso pelo seu ambiente autenticado ou de uma cópia local. Um chat sem acesso ao seu computador pode orientar a instalação, mas não executá-la.

| Onde abrir | O que você vê | De onde vêm as sessões |
|---|---|---|
| **Antigravity IDE** | Aba gráfica no painel inferior, sem terminal aberto | Conversas recentes do perfil local do Antigravity, mesmo sem pasta aberta; GambiarraInfinite nas pastas abertas |
| **VS Code desktop** | A mesma extensão VSIX, em editor compatível com a API 1.85+ | As mesmas fontes locais; não há adaptador específico para chats do VS Code |
| **Terminal integrado ou PowerShell** | Lista de processos e estados, em texto | Comandos iniciados com `run` ou eventos coletados por `monitor.py` |
| **Janela separada** | Escritório compacto em Tk, sem navegador | As mesmas fontes do modo terminal; requer Tkinter |

**Seu aplicativo não tem terminal?** No Antigravity, instale a extensão pelo menu e use a aba gráfica. Em um aplicativo sem suporte a extensões, abra a janela separada a partir do PowerShell. Se o aplicativo também não expõe eventos compatíveis, a janela não consegue acompanhar o chat dele; ainda é possível acompanhar um CLI local iniciado com `run`.

## Abrir a aba gráfica

1. Baixe o [pacote pronto `gambiarra-agent.vsix`](gambiarra-agent.vsix). Não precisa compilar nem instalar Node.
2. Na IDE escolhida, abra **Extensões → ⋯ → Install from VSIX…** e selecione o arquivo.
3. Pressione `Ctrl+Shift+P` → **Gambiarra Agent: Abrir escritório**. Se o comando não aparecer após atualizar, execute **Developer: Reload Window**.
4. Para testar o Antigravity, envie uma mensagem no chat local e volte ao painel. O personagem reage quando a IDE grava atividade; isso não identifica a ferramenta usada nem garante que aquela conversa está em foco.

![Menu Settings aberto sobre o escritório em execução](docs/ajustes.png)

*O botão Settings abre os ajustes sem sair do escritório. As capturas mostram a interface gráfica compartilhada; o modo terminal é textual.*

## Experimentar sem extensão

Na pasta do clone ou ZIP extraído, rode um comando curto e consulte o estado:

```powershell
py -3 gambiarra.py run git --version
py -3 gambiarra.py terminal --once
```

Você deverá ver `git` com `saida 0` se ele estiver instalado. Para acompanhar continuamente, use `py -3 gambiarra.py terminal`; para a janela separada, `py -3 gambiarra.py janela`. Feche a janela ou use `Ctrl+C` para sair. `run` acompanha o ciclo do executável, não as suas chamadas internas.

Para sessões do **GambiarraInfinite**, o monitor avulso (`py -3 monitor.py`) considera a pasta do próprio clone. Ele alimenta a janela e o terminal. A extensão usa seu próprio serviço local e dispensa esse comando.

## Dados e manutenção

- A extensão serve o escritório em `127.0.0.1`. A presença do Antigravity é estimada pelos horários de gravação dos arquivos locais; não usa o texto do chat.
- Os modos avulsos guardam eventos em `.pixel-events.jsonl` e estados de processos em `.gambiarra-cli.db`, fora do Git. O wrapper não grava argumentos nem saída.
- Para remover a extensão, abra **Extensões → Gambiarra Agent → Desinstalar**. Nos modos avulsos, encerre o processo; remova a cópia local apenas se também quiser descartar os registros nela.
- Para desenvolver: a interface está em `fonte/webview-ui`, o pacote web em `escritorio-web` e a extensão em `ide`. `py -3 build_ide.py` empacota a interface compilada em VSIX. As [capturas são reproduzíveis](docs/capturar.py) com Playwright e Edge.

O cenário e o motor gráfico derivam do [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents). Os avisos de [licença do original](fonte/LICENSE) acompanham a distribuição. Consulte também o [histórico do projeto](CHANGELOG.md).
