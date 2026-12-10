---
name: instalar-gambiarra-agent
description: Use when someone shares the Gambiarra Agent repository and asks to install, update or open its pixel office in Antigravity, VS Code, a CLI or an app without a terminal.
---

# Instalar o Gambiarra Agent

**Primeiro pergunte:** “Onde quer ver o escritório: numa aba do Antigravity, no VS Code, numa janela separada ou em texto no terminal? Qual agente quer acompanhar?” Se uma escolha já foi informada, pergunte só o que falta. Não instale em todas as IDEs detectadas.

## Preparar

Confirme que a execução será no Windows do usuário, não num sandbox remoto. Verifique `py -3 --version`. Se não houver Python ou acesso local, explique o requisito e ofereça o procedimento manual. Não peça tokens no chat. Com acesso ao Git e autorização para o repo, clone `https://github.com/nuno1227/gambiarra-agent` numa pasta livre do usuário ou reutilize um clone confirmado. Sem Git, ofereça o ZIP ou o VSIX do README. Não substitua arquivos de um projeto existente.

## Aplicar só ao destino escolhido

| Destino | Ação a executar no computador local |
|---|---|
| Antigravity IDE | Localize `antigravity-ide.cmd` no PATH ou em `%LOCALAPPDATA%\Programs\Antigravity IDE\bin`. Use essa CLI com `--install-extension` e o caminho absoluto do `gambiarra-agent.vsix` do clone. |
| VS Code desktop | Use `code --install-extension` com o mesmo arquivo. Não use `code` como substituto silencioso para o Antigravity. |
| Terminal integrado ou externo | Na pasta do clone, execute `py -3 gambiarra.py terminal --once`. Num terminal interativo, ofereça `py -3 gambiarra.py terminal` para acompanhar ao vivo. |
| Janela nativa | Na pasta do clone, execute `py -3 gambiarra.py janela`. Precisa de desktop gráfico e Tkinter. |

Por exemplo, no PowerShell com o Antigravity no caminho padrão, a partir do clone:

```powershell
& "$env:LOCALAPPDATA\Programs\Antigravity IDE\bin\antigravity-ide.cmd" --install-extension (Resolve-Path .\gambiarra-agent.vsix).Path
```

Sem CLI da IDE, use **Extensões → ⋯ → Install from VSIX…**. Sem terminal integrado **e** sem extensões, explique antes de prosseguir que será preciso uma janela separada ou PowerShell externo. Se a IA não puder executar localmente, entregue o próximo passo manual e não declare a instalação concluída.

## Confirmar o resultado

Na IDE, confira `nuno1227.gambiarra-agent` em Extensões ou com a CLI escolhida e `--list-extensions --show-versions`. Abra **Gambiarra Agent: Abrir escritório** na paleta. Distinga “pacote instalado”, “painel abriu” e “atividade detectada”. No Antigravity, peça uma mensagem de teste e confirme que apareceu um personagem. Não há requisito de abrir a pasta do clone.

Em terminal/janela, teste `py -3 gambiarra.py run git --version` e `py -3 gambiarra.py terminal --once`. Explique que só comandos iniciados com `run` ou eventos locais compatíveis aparecem. Não prometa ler chats de outros aplicativos. Use o [README](../../README.md) para limites por fonte, atualização e remoção.
