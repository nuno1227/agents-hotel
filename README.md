# Agents Hotel

Acompanhe uma equipe de IA em um hotel de pixel art. Cada prédio representa um projeto. Os andares mostram quem está analisando, desenvolvendo ou testando o pedido.

[**Baixar extensão VSIX**](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [**Instalador Windows**](https://github.com/nuno1227/agents-hotel/releases/latest/download/Agents-Hotel-Setup-x64.exe) · [Guia técnico](hotel/README.md)

![Prédio, elevador e campo de pedido no Agents Hotel](docs/hotel-180-predio.png)

## Escolha onde usar

| Ambiente | Como começar |
| --- | --- |
| Antigravity IDE | Instale o VSIX e confirme o login com `agy models`. O Hotel usa os modelos do Antigravity. |
| VS Code | Instale o VSIX e conecte um provedor no OpenCode. |
| Windows x64 | Execute o instalador e abra **Agents Hotel Desktop**. Mantenha a janela de controle aberta. |
| [Snoopy Code](https://github.com/nuno1227/snoopy-code) | A IDE já inclui o Hotel, além de editor, terminal e chat. Abra a aba **Agents Hotel**. |

Para usar a extensão no Windows, instale Python 3.11+ com Tk e o lançador `py`, Bun e o CLI correspondente. Em **Extensões → ⋯ → Instalar de VSIX**, selecione o arquivo baixado e recarregue a janela quando não houver trabalho em andamento.

## Seu primeiro pedido

> Analise o formulário de contato e explique por que o botão não funciona.

Confira a pasta e o modelo, escolha **Só analisar** e clique em **Iniciar**. Para aplicar mudanças, selecione **Editar original** em um projeto confiável. Esse modo pode modificar arquivos e executar comandos.

![Equipe com Desenvolvimento seguido de Qualidade](docs/hotel-180-equipes.png)

- **Equipes** define quem trabalha e em qual ordem.
- **Tarefas** reúne as respostas e o andamento das etapas.
- **Cérebro** guarda notas do projeto em Markdown.
- **Cidade** permite alternar entre projetos e reunir agentes para discutir decisões.

[Motor](hotel/) · [Interface](hotel/web/) · [Extensão](ide/) · [Histórico](CHANGELOG.md) · [Licença MIT](LICENSE)

As capturas usam projetos de demonstração. O escritório utiliza o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca.
