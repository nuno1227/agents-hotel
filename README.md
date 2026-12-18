<div align="center">

# Agents Hotel

**Uma equipe de IA trabalhando no seu código, andar por andar.**

Peça uma tarefa. A Análise mapeia o projeto, o Desenvolvimento implementa e a Qualidade confere com evidências.<br>
Você acompanha cada etapa no prédio e recebe uma entrega com arquivos, testes e pendências.

[**Baixar extensão VSIX**](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [**Instalador Windows x64**](https://github.com/nuno1227/agents-hotel/releases/latest/download/Agents-Hotel-Setup-x64.exe) · [Guia completo](hotel/README.md) · [Novidades](CHANGELOG.md)

</div>

![Agents Hotel 2.0 no tema Noir, com a equipe concluindo uma edição no projeto de demonstração Aurora](docs/hotel-200-predio.png)

## Novo na 2.0 · Suite

- **Visual redesenhado.** Temas Noir e Linen, painéis translúcidos e títulos editoriais. Fontes incluídas, inclusive offline.
- **O Hotel avisa você.** Quando a equipe termina, para ou precisa de uma decisão, um aviso abre a tarefa certa.
- **Entregas melhores.** Cada especialista recebe o trabalho anterior intacto e segue instruções com formato de entrega. A Qualidade só aprova com evidência real.
- **Atalhos.** `/` para escrever, `Alt+1` a `Alt+5` para navegar e `?` para ver todos.

## Escolha onde usar

| Ambiente | Como começar |
| --- | --- |
| Antigravity IDE | Instale o VSIX e confirme o acesso com `agy models`. O Hotel usa os modelos da IDE por meio do Antigravity CLI. |
| VS Code | Instale o VSIX e conecte um provedor ao OpenCode. |
| Windows x64 | Execute o instalador e abra **Agents Hotel Desktop**. Mantenha a janela de controle aberta enquanto a equipe trabalha. |
| [Snoopy Code](https://github.com/nuno1227/snoopy-code) | O Hotel vem integrado ao editor. Abra **Agents Hotel** na barra lateral. |

Para usar o VSIX no Windows, você precisa de Python 3.11+ com Tk, do lançador `py`, do Bun e do CLI do ambiente escolhido. Em **Extensões → ⋯ → Instalar de VSIX**, selecione o arquivo baixado. Depois de concluir as tarefas em curso, execute **Developer: Reload Window**.

## Do pedido à entrega

1. **Confira a pasta e o modelo.** Comece com **Só analisar** para conhecer o projeto. Use **Editar original** para aplicar mudanças em um projeto de confiança.
2. **Escreva o pedido** e clique em **Iniciar**. Por exemplo: “Corrija a navegação do checkout pelo teclado e confira se o foco volta ao campo de frete quando houver erro”.
3. **Acompanhe o prédio.** O elevador mostra a etapa atual, o tempo e quem já entregou.
4. **Leia a entrega em Tarefas.** Ela mostra os arquivos alterados, as verificações executadas e o parecer da Qualidade. Se algo faltar, **Preparar continuação** monta um pedido focado no que ficou pendente. Nada é enviado sem sua confirmação.

![Tarefas mostrando uma entrega concluída com sintaxe verificada, dois arquivos alterados e evidências da equipe](docs/hotel-200-entrega.png)

## Mais do Hotel

- **Equipes.** Monte o seu fluxo de especialistas ou deixe a equipe automática escolher pelo tamanho do pedido.
- **Cidade.** Cada projeto vira um prédio. Alterne entre eles sem perder o histórico.
- **Cérebro.** Memória do projeto em Markdown, com busca, notas fixas e integração opcional com o Obsidian.
- **Atividade.** Tempo, tokens, falhas e aprovação por modelo nas rodadas do projeto.

![Atividade com sessões recentes, andares ocupados e desempenho por modelo](docs/hotel-200-atividade.png)

<details>
<summary><strong>Tema claro · Linen</strong></summary>

![Agents Hotel no tema claro Linen](docs/hotel-200-predio-claro.png)

</details>

## Segurança

No modo de edição, os agentes e os scripts do projeto podem executar comandos. Revise a origem do projeto, os acessos e o destino de uma publicação antes de autorizar. O provedor de IA recebe o contexto necessário para a tarefa. Os serviços do Hotel escutam apenas na interface local.

---

[Motor](hotel/) · [Interface](hotel/web/) · [Extensão](ide/) · [Licença MIT](LICENSE)

As capturas mostram um projeto de demonstração. O escritório usa o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca. As fontes Inter, Instrument Serif e JetBrains Mono seguem a [SIL Open Font License](hotel/web/fonts/OFL.txt).
