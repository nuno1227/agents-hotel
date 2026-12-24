# Agents Hotel independente

Abra Agents Hotel.pyw na raiz de Pixel-Gambiarra ou use o atalho do Windows. Mantenha a janela de controle aberta enquanto os agentes trabalham. O monitor clássico continua disponível nessa janela.

## 3.0.0 · Prédio em 3D

O prédio e as salas são desenhados em 3D (WebGL 2). `office_3d.js` estende o `office_canvas.js`: o motor gráfico fica em `hotel3d.js`, já compilado com o three.js, e os modelos prontos em `web/3d/*.maquete`. O desenho 2D virou uma película transparente por cima, só com placas e balões. `sala_3d.js` cuida da barra de pedido do andar e do botão **Editar sala**, que abre a sala em pixel. Sem WebGL 2, ou se a placa de vídeo reiniciar, o prédio em pixel volta sozinho.

Cafeteria e Descanso existem só na tela, o motor não os conhece: ao mexer em `app.js`, não feche esses andares por não estarem em `state.floors`.

## 2.9.0 · Janelas para o cais

As salas interativas ganharam janelas com moldura dourada que mostram a paisagem do prédio na hora certa do dia. `sala.js` (função `planWindows`) acha os trechos de parede sem móvel de parede, desenha as janelas por cima da sala e põe na frente os móveis de chão e os personagens. A vista vem de `windowView` no `office_canvas.js`, a mesma `_paintLandscape` do prédio, em escala de sala.

## 2.8.0 · Hotel no cais

A fachada Nanquim virou art déco (pilastras, cornijas, coroa com antena, neon "HOTEL" e marquise dourada) e o prédio fica num cais à beira de um canal, com a cidade e a ponte refletidas na água. A moldura é gerada por `arte/gen_art.py` (função `deco`) sobre os interiores de sempre. A paisagem é desenhada em `_paintLandscape`, e os brilhos da água e as luzes das antenas em `_drawSky`, no `office_canvas.js`.

## 2.7.0 · Histórico por andar

O painel de cada andar lista as últimas tarefas que passaram por ele, com resultado, tempo, testes, quando terminou e modelo. Um clique abre a tarefa na aba Tarefas.

## 2.6.0 · Acabamento

A sala abre com o maior zoom que cabe na tela, usa a fonte do Hotel e não tem mais vinheta nas bordas. Sofás e piso xadrez seguem a paleta, o destaque é papel e tinta (o vermelho fica para alertas) e um andar sem tarefas mostra o retrato e o nome de quem trabalha ali.

## 2.5.0 · Sala no tom do Hotel

Os controles da sala interativa (Editar sala, Ajustes, zoom e rádio) usam as cores do Hotel e estão em português. As opções da extensão original que não valem para o Hotel saíram das Ajustes, junto com a etiqueta de versão do editor.

## 2.4.0 · Avisos

O Hotel avisa pelo Windows quando uma tarefa termina, falha ou pede sua aprovação, só se você estiver em outra janela. Quando sai uma versão nova no GitHub, aparece "Nova versão" no topo, com link para baixar (consulta no máximo a cada 6 horas; `AGENTS_HOTEL_NO_UPDATE=1` desliga). O cabelo escuro dos personagens ganhou contorno para não sumir no fundo escuro. Para quem mexe no código, `py -3 -m hotel.sync_web <torre>` confere se as duas cópias da interface (Hotel e Snoopy Code) estão em dia.

## 2.3.0 · Elenco repaginado

São 24 personagens em pixel art, com variações de gênero, tom de pele e cabelo. Mais de um especialista no mesmo andar ganha variações da função. A Aparência de cada andar mostra o retrato da figura, e as salas interativas seguem o tom Nanquim do prédio.

## 2.2.0 · Elenco próprio

O Hotel tem personagens próprios, um para cada função, no prédio e nas salas. O prédio também reage a eventos. Quando uma entrega termina com todos os testes passando, estouram fogos ao lado do telhado. Um teste ou uma etapa falhando faz a luz do andar piscar em vermelho, e cada pedido na fila vira um hóspede esperando na porta. Com movimento reduzido, nada pisca e não há fogos. O atlas fica em `web/art/cast.png`. Para redesenhar, edite `arte/gen_cast.py` e rode `py -3 arte/gen_cast.py web/art`.

## 2.1.0 · Prédio vivo

O prédio conta o que está acontecendo. O andar com trabalho acende, o andar que precisa de você ganha um balão vermelho e os andares parados escurecem. Cada função tem a sua sala desenhada, e clicar num andar leva a câmera para dentro dela. A fachada Nanquim é o padrão. As fachadas Âmbar, Cereja, Safira e Jade continuam em **Cidade**. As salas ficam em `web/art/andar_*.png` e o prédio Nanquim em `web/art/tower_nanquim.png`.

## 2.0.0 · Nanquim

O Hotel usa a mesma linguagem visual do Snoopy Code: tinta sobre papel, cantos redondos e títulos serifados. A camada fica em `web/suite.css`, carregada por último, e as fontes ficam em `web/fonts/` (licença OFL). O vermelho aparece só no que está ativo. Para ajustar cores, edite os blocos de variáveis no início de `suite.css`.

## 1.9.0 · Acompanhamento e entrega

A navegação se adapta à largura do painel da IDE. Clique no status próximo ao pedido para abrir a tarefa. O elevador distingue trabalho em andamento, decisões e revisões pendentes. Use **Tarefas → Pendentes** para preparar uma continuação sem apagar um rascunho. Revise as condições e clique em **Iniciar** para enviar.

**Arquivos e testes.** O resumo reutiliza a comparação das etapas de edição. A lista exibe até 100 caminhos e sinaliza quando a comparação estiver incompleta. Outras edições na mesma pasta podem aparecer aqui. O histórico por etapa mostra os detalhes disponíveis. A verificação local de sintaxe lê código sem importar os módulos e tem limites de tamanho. Ela não substitui os testes do projeto.

Ao editar com a equipe automática, o Hotel procura no pacote da raiz uma verificação de tipos e um teste. São reconhecidos `typecheck`, `type-check`, `check:types`, `check`, `test`, `test:ci`, `test:unit` e `verificar`. O gerenciador considera `packageManager` e o arquivo de dependências travadas. Scripts padrão podem rodar automaticamente. Comandos alternativos ou configuração alterada durante a edição exigem confirmação. Os scripts de validação do próprio Hotel são independentes do terminal dos agentes e podem modificar arquivos ou acessar a rede. Use projetos de confiança.

**Acompanhamento**

O elevador mostra o tempo da etapa e a última atividade informada. Após 90 segundos sem entrega, o aviso sugere abrir o log. A execução continua. Os tempos são aproximados, pois cada provedor envia eventos diferentes. Uma pausa na transmissão pode incluir espera pela rede ou pelo modelo.

No modo automático, a seleção considera a tarefa e o histórico disponível. Com o aprendizado do Maestro ativo e o modelo desbloqueado, o Hotel compara resultados de tarefas semelhantes no mesmo provedor e usa o tempo para desempatar desempenhos próximos. Um modelo fixo continua fixo.

## Primeiros passos

1. Use a pasta ao lado do nome do Hotel para conferir ou trocar o projeto.
2. No **Prédio**, escreva o pedido. **Shift+Enter** insere uma linha e **Enter** envia. Para explorar antes de editar, use uma das sugestões iniciais do elevador. Elas preenchem um pedido em **Só analisar** e esperam sua confirmação.
3. Confira equipe, modelo e modo de edição. **Ajustes** reúne aprovações, limites e agendamento. **Iniciar** envia o pedido.
4. Use **Painel** para ver a conversa, a prévia e os arquivos. Em **Tarefas**, filtre pedidos e leia o resultado de cada etapa.
5. Use **Atividade** para consultar consumo e **Cérebro** para revisar a memória. No prédio, **Diretor** reúne fila e entregas. **Maestro** permite orientar uma execução em andamento.

A janela independente pode ficar minimizada. Encerrar o serviço interrompe o trabalho em andamento.

## Antigravity IDE

A extensão inicia o painel com `--antigravity`. É preciso Bun e Antigravity CLI com suporte a ACP. Confira `agy models` e use `agy login` se necessário. O modo Antigravity mantém suas preferências e rodadas em uma subpasta própria. As orientações sobre OpenCode abaixo são para o modo independente padrão e o VS Code.

## Mesa-redonda

Em Cidade → Reunião, escolha Nova mesa-redonda. Escreva a pauta, escolha um modelo e clique em Iniciar. São seis falas de IA em leitura. Análise apresenta A e B, Arquitetura contesta e Planejamento compara. Os três voltam a falar e votam. A maioria exige dois votos válidos.

Use Pedir a palavra até a penúltima fala para intervir na próxima. Você também pode ativar a aprovação entre etapas antes de começar. A ata inclui as falas, suas notas e os votos. Em Aprovar e implementar, revise o texto da decisão e confirme a pasta. Só esse texto segue como pedido de edição para a equipe automática.

## Cidade e rotina do Hotel

Em **Prédio → Cidade**, clique em um prédio para abrir o projeto correspondente no Hotel. A pasta aberta no editor permanece a mesma. O histórico local guarda até 24 caminhos recentes por ambiente, a partir da primeira visita na 1.2. Em **Fachada**, defina o letreiro, a cor e o acabamento. Adicione especialistas em **Hotel e IA** para abrir novos andares.

O ciclo segue a hora do aparelho. O clima dinâmico é uma simulação local por projeto em intervalos de 20 minutos, sem consultar localização. Você pode fixar o clima em **Ajustes**. Em **Cafeteria** ou **Descanso**, ative o som ambiente opcional. As pausas são visuais e não consomem chamadas de IA.

Para discutir uma decisão, abra **Cidade → Reunião → Preparar reunião**, escreva a pauta, escolha o modelo e clique em **Iniciar**. A Análise levanta os fatos, a Arquitetura compara alternativas e o Planejamento consolida os pareceres. São três etapas com consumo de IA. Para implementar a decisão, volte à equipe automática e escolha o modo de edição desejado.

## Controles por projeto

- **Ajustes** guarda as escolhas por projeto. O modo econômico encurta o contexto e evita análise redundante em pedidos pontuais. A reserva é opcional e pode ter outro preço. Há uma tentativa extra por chamada, na mesma fonte, quando a cota acaba antes de qualquer progresso observado. No OpenCode, só em leitura. A consulta ao catálogo não mede saldo.
- **Permissões** permite negar terminal ou comandos comuns de publicação. No Antigravity, confira cada comando, inclusive scripts indiretos. No OpenCode, bloquear publicação também bloqueia o terminal dos agentes. Essas escolhas não controlam comandos executados fora do Hotel.
- **Tarefas** permite retomar usando o progresso salvo. Confira efeitos externos antes de repetir uma etapa. Para desfazer, primeiro salve os arquivos na IDE. A prévia inclui apenas texto com autoria confirmada no projeto original, dentro dos limites da comparação. Alterações posteriores no disco impedem a restauração. Não edite o mesmo arquivo durante o trabalho do agente. Cópias locais para desfazer podem conter o conteúdo dos arquivos.
- **Atividade** compara os modelos com dados das rodadas concluídas. Aprovação na primeira revisão é um indicador, sem garantia de qualidade.

## Projetos, permissões e salas

A extensão abre na pasta da IDE quando há um projeto ativo. Sem projeto e sem histórico, o Hotel independente começa em uma pasta local vazia. Confira o nome da pasta no cabeçalho antes de enviar o pedido.

- **Modelos** vêm da fonte ativa. O Antigravity consulta o catálogo da própria IDE. No modo OpenCode, use `opencode auth login` para conectar uma conta. As contas do Snoopy Code ficam separadas.
- **Só analisar** permite explorar o projeto. **Editar original** permite alterações e comandos na pasta escolhida. Para revisar uma proposta antes de aplicar, use a equipe automática ou inclua Desenvolvimento e Qualidade.
- **Layout** salva a decoração de cada andar separadamente. Salve as mudanças antes de trocar de sala. O monitor clássico mantém o arquivo original.

## Ambiente

Windows, Python 3 com Tk, Bun, Git e OpenCode independente (testado com 1.19.4). O iniciador usa os recursos de escritorio-web e o servidor de ide/host.py. O motor em hotel/motor é uma cópia independente da versão integrada, com adaptador próprio. A pasta hotel sozinha não é um pacote de distribuição.

Os serviços escutam na interface local. O provedor escolhido recebe o conteúdo necessário ao trabalho. O histórico e agendamento do motor ficam em %LOCALAPPDATA%/Agents Hotel/torre. As sessões do OpenCode usam o armazenamento dele. O agendamento roda enquanto o Hotel está aberto.

## Validação na raiz do projeto

- `py -3 -X utf8 -m hotel.test_interface` testa os botões de ajustes com a política de scripts da IDE, a navegação e o campo de pedido em quatro tamanhos de janela. Usa Bun, Playwright e Chrome ou Edge com catálogo simulado.
- `py -3 -X utf8 -m hotel.test_reserve` simula o limite de uso do modelo principal e verifica a troca para a reserva.
- `py -3 -X utf8 -m hotel.test_flow` usa o serviço OpenCode e um provedor simulado no próprio computador.
- `bun test ./hotel --timeout 120000` executa os testes TypeScript. Deixe `TORRE_LIVE_MODEL` sem valor para os testes simulados. Para cobrir o navegador local, defina `HOTEL_VISUAL_TEST=1` e instale Playwright para Python com Chrome ou Edge.
