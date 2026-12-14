# Agents Hotel independente

Abra Agents Hotel.pyw na raiz de Pixel-Gambiarra ou use o atalho do Windows. Mantenha a janela de controle aberta enquanto os agentes trabalham. O monitor clássico continua disponível nessa janela.

## Primeiro pedido

1. Escolha a pasta do projeto. Na primeira abertura, o Hotel usa uma pasta vazia em %LOCALAPPDATA%/Agents Hotel/Projetos.
2. Escolha um modelo conectado no OpenCode. As contas do Nz Code não são importadas. Use opencode auth login para conectar uma conta se necessário.
3. Comece em Só analisar. A barra do prédio aceita equipes automáticas, personalizadas e especialistas individuais. O modo Editar original permite alterações e execução de comandos no projeto. Use somente projetos confiáveis.
4. Acompanhe as etapas no elevador e abra Tarefas para conferir as respostas. Enviar pela sala inicia um novo pedido ao departamento. Cobertura e recepção usam a equipe automática. Nos andares especializados, somente Desenvolvimento pode editar. Para uma proposta revisada, use a equipe automática ou uma equipe com desenvolvimento e revisão.
5. Dentro da sala, abra Layout e salve as mudanças antes de trocar de andar. Cada andar tem um arquivo em %LOCALAPPDATA%/Agents Hotel/salas. A recepção usa o layout clássico como ponto de partida quando existe. O monitor clássico mantém o arquivo original.

## Ambiente

Windows, Python 3 com Tk, Bun, Git e OpenCode independente (testado com 1.19.4). O iniciador usa os recursos de escritorio-web e o servidor de ide/host.py. O motor em hotel/motor é uma cópia independente da versão integrada, com adaptador próprio. A pasta hotel sozinha não é um pacote de distribuição.

Os serviços escutam na interface local. O provedor escolhido recebe o conteúdo necessário ao trabalho. O histórico e agendamento do motor ficam em %LOCALAPPDATA%/Agents Hotel/torre. As sessões do OpenCode usam o armazenamento dele. O agendamento roda enquanto o Hotel está aberto.

## Validação na raiz do projeto

- py -3 -X utf8 -m hotel.test_flow usa o serviço OpenCode e um provedor simulado no próprio computador.
- bun test ./hotel/motor executa os testes TypeScript. Deixe TORRE_LIVE_MODEL sem valor para os testes simulados.
