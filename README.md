# Agents Hotel

Veja sua equipe de IA trabalhar em um hotel de pixel art. Cada projeto vira um prédio e cada função tem o seu andar: o andar com trabalho acende, o que precisa de você ganha um balão, e a aba **Tarefas** mostra o que mudou, quais testes passaram e o que ainda falta.

[**Baixar extensão VSIX**](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [**Instalador Windows x64**](https://github.com/nuno1227/agents-hotel/releases/latest/download/Agents-Hotel-Setup-x64.exe) · [Guia completo](hotel/README.md) · [Novidades](CHANGELOG.md)

![O prédio art déco do Agents Hotel à noite, num cais à beira do canal, com a cidade e a ponte refletidas na água e o elevador mostrando as três etapas do pedido](docs/hotel-predio.png)

## Escolha onde usar

| Ambiente | Como começar |
| --- | --- |
| [Snoopy Code](https://github.com/nuno1227/snoopy-code) | O Hotel vem integrado ao editor. Abra **Agents Hotel** na barra lateral. |
| Antigravity IDE | Instale o VSIX e confirme o acesso com `agy models`. O Hotel usa os modelos da IDE pelo Antigravity CLI. |
| VS Code | Instale o VSIX e conecte um provedor ao OpenCode (`opencode auth login`). |
| Windows x64 | Execute o instalador e abra **Agents Hotel Desktop**. Mantenha a janela de controle aberta enquanto a equipe trabalha. |

Para o VSIX no Windows, use Python 3.11+ com Tk e o lançador `py`, Bun e o CLI do ambiente escolhido. Em **Extensões → ⋯ → Instalar de VSIX**, selecione o arquivo baixado e depois execute **Developer: Reload Window**. Quando sair uma versão nova, o Hotel mostra **Nova versão** no topo.

## Do pedido à entrega

1. Confira a pasta e o modelo. Comece com **Só analisar** para conhecer o projeto ou use **Editar original** para aplicar mudanças num projeto de confiança.
2. Escreva o pedido e clique em **Iniciar**. O elevador mostra cada etapa (Análise, Desenvolvimento, Qualidade) e o tempo de cada uma.
3. Clique num andar para entrar na sala. Você vê os personagens trabalhando, o que cada um está fazendo e as últimas tarefas daquele andar, com resultado, tempo, testes e modelo.
4. Abra **Tarefas** para conferir os arquivos alterados, as verificações e o parecer da equipe. O filtro **Pendentes** separa o que ainda precisa de você, e **Preparar continuação** monta um pedido focado no que faltou.

![Sala do andar de Desenvolvimento com janelas douradas para o canal, dois personagens trabalhando e o painel lateral com as últimas tarefas do andar](docs/hotel-sala.png)

![Aba Tarefas com a lista de pedidos e a conferência da entrega: bun test e tsc passaram](docs/hotel-tarefas.png)

Se você estiver em outra janela, o Windows avisa quando uma tarefa termina, falha ou pede aprovação. Use **Cidade** para alternar entre projetos e marcar reuniões, **Maestro** para orientar uma execução em andamento, **Atividade** para comparar consumo e modelos, e **Cérebro** para consultar a memória do projeto em Markdown.

O modo de edição e os scripts do projeto podem executar comandos. Revise a origem do projeto, os acessos e o destino de uma publicação antes de autorizar. O provedor de IA recebe o contexto necessário para a tarefa.

[Motor](hotel/) · [Interface](hotel/web/) · [Extensão](ide/) · [Licença MIT](LICENSE)

As capturas mostram um projeto de demonstração. As salas interativas usam o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca.
