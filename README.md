# Agents Hotel

Uma equipe de agentes de IA trabalhando para você, num hotel em 3D. Cada andar cuida de uma parte do pedido: analisar, programar, revisar. O andar que está trabalhando acende, e o que precisa de você ganha um aviso.

[**Baixar para Windows**](https://github.com/nuno1227/agents-hotel/releases/latest/download/Agents-Hotel-Setup-x64.exe) · [**Extensão para VS Code**](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [Novidades](CHANGELOG.md) · [Guia completo](hotel/README.md)

![Prédio do Agents Hotel em 3D, à noite, com o andar de Análise aceso e as etapas do pedido ao lado](docs/hotel-predio.png)

## Escolha onde usar

| Onde | Como começar |
| --- | --- |
| **Windows** | Execute o instalador e abra **Agents Hotel Desktop**. |
| **Snoopy Code** | Já vem junto. Abra **Agents Hotel** na barra lateral do [Snoopy Code](https://github.com/nuno1227/snoopy-code). |
| **VS Code** | Instale a extensão e conecte uma IA com `opencode auth login`. |
| **Antigravity** | Instale a extensão e confirme o acesso com `agy models`. |

A extensão precisa de Windows com Python 3.11 ou mais novo, Bun e o OpenCode ou o Antigravity CLI. Para instalar, vá em **Extensões → ⋯ → Instalar de VSIX**.

## Como funciona

1. Escolha a pasta do projeto e o modelo de IA.
2. Escreva o pedido e clique em **Iniciar**. **Só analisar** não altera nada; **Editar original** muda arquivos e roda comandos no projeto.
3. Clique num andar para entrar na sala e ver quem está trabalhando.
4. Em **Tarefas**, confira o que mudou, os testes e o que faltou.

![Sala de Análise em 3D, com duas pessoas e a barra para pedir algo só para esse andar](docs/hotel-sala.png)

## Bom saber

- **Sem placa 3D:** o prédio em pixel aparece no lugar, com as mesmas funções.
- **Sua privacidade:** o Hotel roda no seu computador. O serviço de IA que você escolher recebe o que for preciso para a tarefa.
- **Aviso do Windows:** o instalador ainda não tem assinatura digital.

As imagens mostram um projeto de demonstração. Código sob [licença MIT](LICENSE). As salas em pixel usam o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca, e o 3D usa [three.js](https://threejs.org).
