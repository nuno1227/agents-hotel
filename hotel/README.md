# Agents Hotel independente

Abra Agents Hotel.pyw na raiz de Pixel-Gambiarra ou use o atalho do Windows. Mantenha a janela de controle aberta enquanto os agentes trabalham. O monitor clássico continua disponível nessa janela.

## Antigravity IDE

A extensão inicia o painel com `--antigravity`. É preciso Bun e Antigravity CLI com suporte a ACP. Confira `agy models` e use `agy login` se necessário. O modo Antigravity mantém suas preferências e rodadas em uma subpasta própria. As orientações sobre OpenCode abaixo são para o modo independente padrão e o VS Code.

## Mesa-redonda

Em Cidade → Reunião, escolha Nova mesa-redonda. Escreva a pauta, escolha um modelo e clique em Iniciar. São seis falas de IA em leitura. Análise apresenta A e B, Arquitetura contesta e Planejamento compara. Os três voltam a falar e votam. A maioria exige dois votos válidos.

Use Pedir a palavra até a penúltima fala para intervir na próxima. Você também pode ativar a aprovação entre etapas antes de começar. A ata inclui as falas, suas notas e os votos. Em Aprovar e implementar, revise o texto da decisão e confirme a pasta. Só esse texto segue como pedido de edição para a equipe automática.

## Cidade e rotina do Hotel

Em **Prédio → Cidade**, clique em um prédio para abrir o projeto correspondente no Hotel. A pasta aberta no editor permanece a mesma. O histórico local guarda até 24 caminhos recentes por ambiente, a partir da primeira visita na 1.2. Em **Fachada**, defina o letreiro, a cor e o acabamento. Adicione especialistas em **Hotel e IA** para abrir novos andares.

O ciclo segue a hora do aparelho. O clima dinâmico é uma simulação local por projeto em intervalos de 20 minutos, sem consultar localização. Você pode fixar o clima em **Ajustes**. Em **Cafeteria** ou **Descanso**, ative o som ambiente opcional. As pausas são visuais e não consomem chamadas de IA.

Para discutir uma decisão, abra **Cidade → Reunião → Preparar reunião**, escreva a pauta, escolha o modelo e clique em **Iniciar**. A Análise levanta os fatos, a Arquitetura compara alternativas e o Planejamento consolida os pareceres. São três etapas com consumo de IA. Para implementar a decisão, volte à equipe automática e escolha o modo de edição desejado.

## Controles da versão 1.0

- **Ajustes** guarda as escolhas por projeto. O modo econômico encurta o contexto e evita análise redundante em pedidos pontuais. A reserva é opcional e pode ter outro preço. Há uma tentativa extra por chamada, na mesma fonte, quando a cota acaba antes de qualquer progresso observado. No OpenCode, só em leitura. A consulta ao catálogo não mede saldo.
- **Permissões** permite negar terminal ou comandos comuns de publicação. No Antigravity, confira cada comando, inclusive scripts indiretos. No OpenCode, bloquear publicação também bloqueia o terminal dos agentes. Essas escolhas não controlam comandos executados fora do Hotel.
- **Tarefas** permite retomar usando o progresso salvo. Confira efeitos externos antes de repetir uma etapa. Para desfazer, primeiro salve os arquivos na IDE. A prévia inclui apenas texto com autoria confirmada no projeto original, dentro dos limites da comparação. Alterações posteriores no disco impedem a restauração. Não edite o mesmo arquivo durante o trabalho do agente. Cópias locais para desfazer podem conter o conteúdo dos arquivos.
- **Atividade** compara os modelos com dados das rodadas concluídas. Aprovação na primeira revisão é um indicador, sem garantia de qualidade.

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
