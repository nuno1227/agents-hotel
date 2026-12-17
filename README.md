# Agents Hotel

Veja sua equipe de IA trabalhar em um hotel de pixel art. Cada projeto vira um prédio. Os andares mostram quem está trabalhando, e a aba **Tarefas** reúne o que mudou, quais testes passaram e o que ainda exige sua atenção.

[**Baixar extensão VSIX**](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [**Instalador Windows x64**](https://github.com/nuno1227/agents-hotel/releases/latest/download/Agents-Hotel-Setup-x64.exe) · [Guia completo](hotel/README.md) · [Novidades](CHANGELOG.md)

![Agents Hotel 1.9.0 no projeto de demonstração Aurora com uma revisão de teclado pendente](docs/hotel-190-predio.png)

## Escolha onde usar

| Ambiente | Como começar |
| --- | --- |
| Antigravity IDE | Instale o VSIX e confirme o acesso com `agy models`. O Hotel usa os modelos da IDE por meio do Antigravity CLI. |
| VS Code | Instale o VSIX e conecte um provedor ao OpenCode. |
| Windows x64 | Execute o instalador e abra **Agents Hotel Desktop**. Mantenha a janela de controle aberta enquanto a equipe trabalha. |
| [Snoopy Code](https://github.com/nuno1227/snoopy-code) | O Hotel vem integrado ao editor. Abra **Agents Hotel** na barra lateral. |

Para o VSIX no Windows, use Python 3.11+ com Tk e o lançador `py`, Bun e o CLI do ambiente escolhido. Em **Extensões → ⋯ → Instalar de VSIX**, selecione o arquivo baixado. Depois de concluir as tarefas em curso, execute **Developer: Reload Window** na paleta de comandos.

## Do pedido à entrega

1. Confira a pasta e o modelo. Comece com **Só analisar** para conhecer o projeto ou use **Editar original** para aplicar mudanças em um projeto de confiança.
2. Escreva o pedido e clique em **Iniciar**. Experimente “Corrija a navegação do checkout pelo teclado e confira se o foco volta ao campo de frete quando houver erro”.
3. Abra **Tarefas**. Confira os arquivos alterados, as verificações executadas e o parecer da equipe. O filtro **Pendentes** separa o que ainda precisa de atenção.
4. Use **Preparar continuação** para revisar um pedido focado no que faltou. Ele só é enviado quando você confirma.

![Tarefas mostrando o requisito em aberto, o teste que falhou e a opção de preparar uma continuação](docs/hotel-190-entrega.png)

Em **Equipes**, monte o fluxo de trabalho. Use **Cidade** para alternar entre projetos e **Cérebro** para consultar a memória em Markdown. O modo de edição e os scripts do projeto podem executar comandos. Revise a origem do projeto, os acessos e o destino de uma publicação antes de autorizar. O provedor de IA recebe o contexto necessário para a tarefa.

[Motor](hotel/) · [Interface](hotel/web/) · [Extensão](ide/) · [Licença MIT](LICENSE)

As capturas mostram um projeto de demonstração. O escritório utiliza o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca.
