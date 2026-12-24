# Novidades do Agents Hotel

## 3.0.0

- O prédio agora é em 3D: dez andares mobiliados, elevador que anda de verdade, a cidade e a ponte refletidas no canal. No tema escuro é noite; no claro, dia.
- Clicar num andar leva a câmera para dentro da sala. Ali dá para ver quem está trabalhando e pedir algo só para aquela função. Esc volta ao prédio.
- **Editar sala** abre a sala em pixel de sempre, com os seus móveis no lugar.
- A Cafeteria e o Descanso também abrem em 3D e mostram quem está em pausa.
- Se a placa de vídeo não conseguir mostrar o 3D, o prédio em pixel aparece no lugar.
- O 3D desenha menos quando ninguém está mexendo, para pesar pouco.

## 2.9.0

- As salas ganharam janelas art déco com moldura dourada. Elas mostram a mesma cidade, ponte e canal do prédio, na hora certa: claro de dia, janelas acesas à noite.
- As janelas procuram sozinhas os trechos de parede livres, desviando de quadros, relógios e estantes. Plantas de chão ficam na frente do vidro, e quem passa perto da parede continua visível.
- A luz da janela entra no piso: luz do dia de manhã e à tarde, luar à noite.
- Na Cobertura, as janelas grandes passaram a mostrar a vista ao vivo.
- A janela da Cidade se chama agora "Cais dos hotéis".

## 2.8.0

- O prédio virou art déco: pilastras de pedra caneladas, cornijas entre os andares, platibanda com chevrons dourados, coroa escalonada com antena piscando, letreiro vertical "HOTEL" em neon na lateral e marquise dourada com lâmpadas na entrada.
- O Hotel agora fica num cais à beira de um canal. Do outro lado há uma cidade com ponte pênsil iluminada, caixas d'água e antenas com luz vermelha, tudo refletido na água com ondulação e brilhos que correm.
- O cenário muda com o dia: cidade clara de dia, janelas acesas e reflexos quentes à noite.
- As fachadas Âmbar, Cereja, Safira e Jade continuam como eram.

## 2.7.0

- O painel de cada andar mostra as últimas 5 tarefas que passaram por ele: resultado, tempo gasto pelo andar, testes, quando terminou e o modelo usado.
- Clicar numa tarefa do histórico abre ela na aba Tarefas.

## 2.6.0

- A sala abre com o maior zoom que cabe na tela; em monitor grande ela não fica mais pequena no meio.
- Os controles da sala usam a fonte do Hotel, e o destaque é papel e tinta. O vermelho fica só para alertas.
- Sem a vinheta escura nas bordas da sala; o fundo é liso.
- Sofás em vinho apagado e piso xadrez em dois tons de tinta, no lugar do rosa e do preto e branco.
- Andar sem tarefas mostra o retrato, o nome e a função de quem trabalha ali.
- A linha de estado da sala ficou curta ("Desenvolvimento · 2 trabalhando · 1 parado"); a dica foi para o texto ao passar o mouse.
- "Em descanso" virou uma pílula, como "Aguardando conversa".

## 2.5.1

- O aviso de versão nova consulta a página de releases do GitHub em vez da API, que tem limite de 60 consultas por hora por rede.

## 2.5.0

- Os controles da sala interativa seguem o tom do Hotel, sem o roxo do editor original, e estão em português (Editar sala, Ajustes, rádio, ferramentas do editor).
- Saíram das Ajustes da sala as opções da extensão original que não faziam nada no Hotel, e também a etiqueta "v0.7.5".
- O aviso "Em descanso" não fica mais por cima do "Aguardando conversa".

## 2.4.0

- Aviso de versão nova: quando sair uma release mais nova no GitHub, aparece "Nova versão" no topo, com link para baixar. O hotel consulta o GitHub no máximo a cada 6 horas; para desligar, defina `AGENTS_HOTEL_NO_UPDATE=1`.
- Aviso do Windows quando uma tarefa termina, falha ou pede sua aprovação, só se você não estiver olhando o hotel. A permissão é pedida no primeiro clique.
- Cabelo escuro ganhou um contorno suave e não some mais em fundo escuro.

## 2.3.0

- Personagens repaginados, mais fofos: olhos grandes com brilho, bochechas e contorno suave. O elenco passou de 15 para 24 figuras, com homens e mulheres de vários tons de pele, cabelos (black, tranças, coque, dreads, lenço, careca e outros) e roupas.
- Quando mais de um especialista trabalha no mesmo andar, entram variações da função, como o dev e a dev, ou o DevOps e a DevOps.
- Em Hotel e IA → Andares, a Aparência mostra o retrato e o nome de cada figura, com a opção Automática.
- As salas interativas seguem o tom do prédio: parede de tinta, piso de madeira apagada e canto de estar cinza-azulado.
- Código reorganizado e formatado de um jeito só, sem mudar o funcionamento. Arquivos que não eram mais usados foram removidos.

## 2.2.0

- Personagens próprios do Hotel, desenhados para cada função: Maestro de fraque, Dev de moletom com fone, Qualidade de jaleco com lupa, DevOps de colete e boné, Arquiteta com planta azul, Analista com tablet, Planejadora com prancheta, carregador na Recepção e barista na Cafeteria. Eles aparecem no prédio, nas salas interativas, no Cérebro e no logo.
- O prédio reage ao que acontece: fogos ao lado do telhado quando uma entrega termina com todos os testes passando, luz vermelha piscando no andar com teste ou etapa falhando e hóspedes com mala esperando na porta para cada pedido na fila.
- A aba Equipes saiu. A equipe automática e os comandos `/time-…` já salvos continuam funcionando.
- Os geradores das artes ficam em `hotel/arte/`.

## 2.1.0

- Cada andar tem a sua sala desenhada: monitores de código no Desenvolvimento, quadro de testes na Qualidade, servidores com luzes piscando no DevOps, planta azul na Arquitetura, gráficos e estante na Análise, quadro de tarefas no Planejamento, janela panorâmica na Cobertura e balcão com chaves na Recepção.
- Ao clicar num andar, a câmera mergulha na sala.
- A decoração de Natal continua colorida no prédio Nanquim, e em dezembro cai uma neve fina. Com movimento reduzido, a cena fica parada.
- Cafeteria, Descanso, elevador e o interior das salas seguem o mesmo tom.
- Prédio e paisagem no visual Nanquim, com a fachada Nanquim como padrão. As outras fachadas continuam disponíveis.
- O prédio mostra o estado: andar com trabalho acende, andar que precisa de você ganha um alerta vermelho e os andares parados escurecem.
- O fundo usa o mesmo tamanho de pixel do prédio. Placas dos andares redesenhadas.

## 2.0.0

- Visual "Nanquim", o mesmo do Snoopy Code: tinta e papel monocromáticos, sem dourado nem laranja. O vermelho da coleira do Snoopy marca só o que está ativo.
- Títulos em Instrument Serif, interface em Inter e código em JetBrains Mono, com as fontes incluídas no pacote.
- Cantos mais redondos, botão Iniciar em pílula de papel e barra de progresso discreta. O tema claro inverte a mesma lógica.
- Dentro do Snoopy Code, o Hotel fica um tom acima da mesa e acompanha a folha da IDE.

## 1.9.0

- Navegação lateral em telas grandes, atalhos compactos em painéis estreitos e animações que respeitam a redução de movimento.
- Prédio e Tarefas distinguem decisões, validações e pendências. O status do pedido abre a tarefa correspondente.
- Resumo com arquivos criados, editados e excluídos, sintaxe local e testes do projeto. Uma revisão incompleta continua visível mesmo com os agentes encerrados.
- Continuação a partir das pendências, com revisão antes do envio e proteção do rascunho existente.
- A equipe automática identifica o gerenciador de pacotes e pede confirmação se os scripts mudarem ou se a verificação exigir um nome alternativo.
- A extensão inclui somente as capturas atuais do README e mantém o mesmo identificador para atualização.

## 1.8.1

- Tempos por atividade no elevador e no log, com aviso de etapas longas.
- Memória filtrada pelo pedido e preferência por modelos com histórico de qualidade em tarefas semelhantes.
- Reaproveitamento de edições e ajuste do esforço dependem do motor da IDE. A extensão conserva os recursos do provedor escolhido.

## 1.8.0

- Navegação horizontal com projeto, equipe e pedido visíveis. Shift+Enter adiciona uma linha.
- Equipes redesenha o grafo quando há mudanças. O painel consulta menos vezes o servidor quando ocioso.
- O catálogo do Antigravity agrupa atualizações simultâneas e tolera inicialização mais lenta.
- O instalador independente e o VSIX compartilham a lista dos módulos necessários.

## 1.7.0

- Workspace com conversa, alterações, comparação de capturas, divisória ajustável e Estúdio de referências visuais.
- Testes opcionais de navegação, cliques, preenchimento fictício e texto visível no desktop e celular antes e depois de editar.
- Maestro com orientações, pausa entre etapas, consulta a dois setores e limites por rodada. O piloto consulta Arquitetura na segunda tentativa de correção quando aplicável.
- Avaliações das entregas, desempenho por função e escolha opcional de modelo pelo histórico do projeto.
- Cérebro com grafo de notas, biblioteca global opcional, habilidades aprovadas, revisão de conflitos e índice de código local.
- Personagens reagem à atividade dos setores, incluindo testes, terminal e planejamento.

## 1.6.0

- Cérebro por projeto em Markdown com busca automática, notas fixas, links, referências e registro das entregas.
- Nova navegação adaptativa e revisão do Maestro com evidências por requisito nas edições da equipe automática.
- Escolha de um único modelo em todas as etapas e separação de falhas de código e bloqueios de validação.
- Inspeção visual opcional com capturas em duas larguras, referência pública e avaliação de design.

## 1.5.1

- A sala interativa continua recebendo o layout e os personagens quando a IDE bloqueia o armazenamento do navegador.
- Se o cenário não abrir, o Hotel tenta carregar a sala mais uma vez e oferece um botão para repetir a tentativa. Os pedidos dos agentes permanecem intactos.

## 1.5.0

- Modo Diretor com favoritos, entregas persistentes, prioridades, dependências e pausa por hotel.
- Limites de chamadas e tokens, uso diário por modelo e preferências locais.
- Comparação e restauração de arquivos de texto existentes em edições diretas.
- Cidade adaptativa, mapa e lista, atividades dos personagens e mesa com Cinema e Leitura.
- Correções de caminhos equivalentes, escopo de edição, agendamentos indisponíveis, contador global e proteção de pastas extras.

## 1.4.0

- Execuções simultâneas em projetos independentes, seleção de modelo e fila por pasta.
- Cidade com progresso por prédio, iluminação de atividade e atalhos para decisões pendentes.
- Limite de 1 a 6 execuções por instância. O padrão é 3.
- Proteção contra edições sobrepostas na mesma pasta, em subpastas e em caminhos equivalentes.
- Trocas de hotel descartam respostas atrasadas da seleção de modelo anterior.

## 1.3.2

- Sala panorâmica com vista da cidade, poltronas e iluminação quente.
- Destaque para o participante que fala, cartões de voto e placar com progresso.
- Histórico abre na fala mais recente e a decisão fica separada do botão de baixar ata.

## 1.3.1

- Novos interiores de cafeteria, descanso e recepção com janelas para o vale, animações e objetos próprios. Clique nos funcionários em pausa para preparar pedidos.
- Aparência compartilhada entre andares, salas e elevador. Sessões encerradas deixam de criar cópias e a sala indica quando o agente está em pausa ou reunião.
- Correções no destino do elevador para especialistas personalizados e na troca entre projetos.

## 1.3.0

- Mesa-redonda com seis falas, direito de resposta, intervenção entre falas, votação e ata em Markdown.
- Confira a decisão, ajuste o texto e confirme a edição do projeto para enviar à equipe automática. A reunião rápida de três pareceres continua disponível.

## 1.2.0

- Cidade reúne os últimos 24 projetos visitados no Hotel. Cada hotel pode ter seu próprio letreiro, acabamento e decoração.
- Céu, sol e lua seguem o relógio local. Clima simulado, pássaros, vagalumes e som ambiente opcional dão vida ao vale.
- Cafeteria e descanso ganharam andares próprios. Personalize as pausas dos personagens em Hotel e IA.
- Reúna Análise, Arquitetura e Planejamento para comparar alternativas com uma pauta em modo de leitura. Consulte as entregas reais em Tarefas.

## 1.0.0

- Recupere o progresso parcial de etapas interrompidas e confira o que falta antes de retomar.
- Confira a prévia em Tarefas para desfazer ou refazer edições confirmadas. Salve seus arquivos na IDE primeiro.
- Evite edições concorrentes em projetos sobrepostos. O Hotel mantém a análise em paralelo.
- Em Ajustes, limite comandos, escolha um modelo reserva, ative o modo econômico e consulte o diagnóstico.
- Compare tempo, consumo e revisões em Atividade. Navegue pelo prédio com o teclado e acompanhe as etapas em execução.

## 0.9.6

- O Hotel reconhece a autoria de edições quando o Antigravity informa caminhos do Windows no formato `/C:/...`.
- O analista recebe instruções para respeitar pedidos de resposta curta, como devolver apenas um código.

## 0.9.5

- Recupere etapas interrompidas preservando as concluídas e vincule novos pedidos à rodada anterior.
- Em Tarefas, veja a síntese local, filtre arquivos pela autoria registrada e abra diferenças longas sob demanda.
- Escritas coordenadas entre instâncias do Hotel e detecção de pedidos repetidos com variações de texto e anexos.
- Aprendizado local por projeto para seleção de modelos e sugestões de preferências.
- Novas interações nas salas e na fachada, com conversas em grupo, descanso, café, leitura e plantas.

## 0.9.3

- O Antigravity pode abrir uma pasta adicional sob demanda. O Hotel deixa de anexar trechos automáticos e oculta o bloco antigo no histórico.

## 0.9.2

- Busca automática no Obsidian por projeto, com índice local em memória, prévia e seleção de até três trechos por pedido.

## 0.9.1

- Pedidos podem incluir notas Markdown selecionadas do Vault do Obsidian.
- No Antigravity, a Qualidade pode devolver um comando pendente a Desenvolvimento, com autorização por comando. O painel orienta como habilitar o terminal para um pedido de publicação.

## 0.9.0

- O painel se adapta a janelas baixas. O modo imersivo amplia a vila. A fachada mostra o trabalho, as pausas e a conclusão dos setores, com clima opcional e suporte a movimento reduzido.
- Envie uma seleção do editor, salve rascunhos por projeto e veja o plano estimado antes de iniciar. A IDE avisa quando precisa de uma decisão ou quando uma tarefa termina.
- Confira o resumo, as verificações e as diferenças por etapa em Tarefas. Continue a partir dos resultados anteriores.
- Pedidos interrompidos ou enfileirados voltam para revisão manual ao reabrir. Confira edições parciais antes de reiniciar o pedido. As permissões de terminal precisam de nova autorização.
- Melhorias na seleção de modelos, validação ao repetir etapas, revisão proporcional e prevenção de pedidos duplicados. Correção de rotinas ocultas por letras de unidade diferentes no Windows.

## 0.8.7

- Quando vários setores começam juntos, o elevador para em cada andar e os personagens entram nas salas um por vez. Os agentes continuam trabalhando em paralelo.
- O painel acompanha cada parada. Com movimento reduzido, os personagens aparecem diretamente nas salas.

## 0.8.6

- Ao reabrir um projeto no Windows, o Hotel reconhece a mesma pasta mesmo quando a letra da unidade muda entre maiúscula e minúscula. O histórico volta a aparecer.

## 0.8.5

- No Antigravity, o modo Editar original permite habilitar o terminal para uma rodada imediata e responder às solicitações de comando do CLI.
- Tarefas mostra a revisão pendente no progresso e permite preparar uma nova verificação.
- As verificações do projeto encontram o Bun mesmo quando ele está fora do PATH.

## 0.8.4

- O Hotel abre na pasta da janela da IDE. Em uma janela com várias pastas, usa a do arquivo ativo ou a primeira da lista quando nenhum arquivo pertence a elas.

## 0.8.3

- A aba **Agents Hotel** no painel inferior abre o hotel com a vila, o elevador e os modelos da IDE. Para acompanhar as sessões no escritório antigo, use **Agents Hotel: Monitor clássico** na paleta de comandos.

## 0.8.2 — A vila chega ao aplicativo e às extensões

- Os temas Ink e Cloud acompanham o sistema ou a IDE. As transições respeitam a preferência por movimento reduzido.
- O elevador mostra o pedido e o progresso da equipe. Em janelas estreitas, use **Elevador** para abrir ou recolher o painel.
- O log abre abaixo do cenário e fecha com **Esc**. A câmera mantém o hotel à vista durante o arraste e o zoom.
- O Antigravity mantém o catálogo do próprio CLI. O VS Code e o aplicativo continuam com o OpenCode por padrão.

## 0.8.1 — Modelos do Antigravity

- No Antigravity IDE, o Hotel consulta o catálogo da conta do CLI e envia cada etapa ao modelo escolhido via ACP.
- A conexão com o OpenCode continua disponível no VS Code e no lançador comum.
- Use o botão de atualizar modelos após mudar de conta. Sem acesso ao Antigravity, o Hotel exibe um aviso e não troca de provedor.

## 0.8.0 — O prédio chega à IDE

- Abra o hotel em uma aba pelo comando Agents Hotel: Abrir hotel. O monitor clássico continua no painel inferior.
- Envie pedidos, acompanhe o elevador e ajuste modelos por dificuldade.
- Personalize andares, personagens e layouts. O cenário acompanha o modo claro ou escuro do sistema.
- Use agents-hotel.cmd para iniciar o Hotel a partir de um terminal no Windows.

## 0.7.5 — Pensamentos na nuvem

- O ícone da atividade agora vem acompanhado de uma frase curta em português dentro da nuvem pixel.

## 0.7.4 — Bravinho

- Quando uma ferramenta do Gambiarra retorna erro, aparece uma marquinha vermelha de mangá junto à cabeça do agente por quatro segundos.

## 0.7.3 — Hóspedes em repouso

- Enquanto o painel estiver aberto, cada conversa detectada mantém seu personagem mesmo depois de ficar inativa. Novos prompts reativam o mesmo hóspede.

## 0.7.2 — Nuvens de pensamento

- Os balões de atividade viraram nuvenzinhas de 20 × 18 pixels com um desenho próprio para cada ação.

## 0.7.1 — Uma conversa, um hóspede

- Um prompt em uma conversa nova ou retomada do GambiarraInfinite já conta como atividade, mesmo antes da primeira ferramenta. Conversas simultâneas do workspace aparecem separadamente.

## 0.7.0 — Música na barra e balões de atividade

- Ao escolher uma faixa Spotify, a busca se recolhe. A barra do hotel mostra a faixa e controla pausa, próxima música, volume e mudo.
- Agentes ativos ganham balões pixel com sua atividade atual.

## 0.6.1 — Conexão do rádio

- O login reconhece a sessão local do hotel e oferece o link do Spotify para copiar quando o navegador não abre automaticamente.

## 0.6.0 — Estação do lobby

- Busca, seleção e pausa do Spotify ficam no painel pixel do hotel. A autorização usa o navegador. Quando a IDE não oferece áudio protegido, escolha uma saída Spotify Connect nos controles da estação.

## 0.5.0 — Spotify Premium

- Busque pelo nome no hotel e escolha a faixa completa no player do navegador. A conexão usa o SDK oficial e login Spotify com PKCE.

## 0.4.3 — Rádio só com áudio

- A busca por título toca prévias do Deezer sem abrir vídeo. Para ouvir a faixa inteira, abra um arquivo de áudio do PC no mesmo player.

## 0.4.2 — Resultados do rádio

- Painel adaptável, com lista numerada e rolável. A seleção fica destacada e os outros vídeos continuam disponíveis para trocar de versão sem repetir a busca.

## 0.4.1 — Busca de música por nome

- Digite o nome no rádio e escolha entre até cinco vídeos do YouTube. Links de vídeo e playlist continuam funcionando.

## 0.4.0 — Rádio do Lobby

- Na engrenagem do rádio, escolha YouTube, cole o link de um vídeo ou playlist, clique em Carregar e dê play dentro do hotel. Requer internet e conteúdo que permita reprodução incorporada.

## 0.3.4 — Novidades dentro do hotel

- Clique na versão no canto inferior direito para consultar o histórico incluído no aplicativo.
- Export Layout agora baixa `agents-hotel-layout.json`. Os arquivos exportados anteriormente continuam compatíveis.

## 0.3.3 — Layout salvo e correção de hóspedes extras

- O escritório personalizado é salvo automaticamente em `%LOCALAPPDATA%\Agents Hotel\layout.json`. A IDE e o navegador restauram o mesmo cenário para o usuário do Windows.
- Para trazer um layout ainda aberto na versão anterior, use **Settings → Export Layout** antes de fechar e **Import Layout** depois de atualizar.
- Históricos anteriores à abertura do monitor não criam personagens. Nas fontes por arquivo, uma nova gravação indica atividade durante 12 segundos; após 30 segundos sem atualização, a sessão sai do hotel.

## 0.3.2 — Navegação com o mouse

- Segure o botão esquerdo e arraste para mover a câmera. Um clique simples continua selecionando o personagem. No editor de layout, o botão do meio move a câmera e o esquerdo continua editando o cenário.

## 0.3.1 — Presença de aplicativos no Windows

- O hotel passa a identificar janelas do GambiarraInfinite, Antigravity App e Codex App, inclusive minimizadas. Cada aplicativo recebe um personagem; serviços sem janela não contam. A janela indica que o app está aberto, enquanto a atividade depende de eventos da sessão.
- A detecção foi confirmada com o GambiarraInfinite. Codex App e Antigravity App ainda aguardam validação com as respectivas janelas abertas.

## 0.3.0 — Agents Hotel

- O Gambiarra Agent passou a se chamar **Agents Hotel**. A interface textual foi removida. Fora da IDE, `Agents Hotel.pyw` abre o escritório no navegador sem terminal.
- Claude Code, Codex CLI e Gemini CLI passaram a aparecer a partir das gravações de seus históricos locais. A skill de instalação e o pacote VSIX receberam o novo nome.

## Série 0.2 — Painel na IDE e instalação guiada

- Escritório gráfico no painel inferior da IDE. A versão 0.2.1 acrescentou detecção das conversas locais do Antigravity IDE, pacote VSIX, guia ilustrado e skill de instalação.
- Antes da migração para o Agents Hotel, também havia janela Tk, painel textual e lançador de processos.

## 0.1.0

- Cada sessão do GambiarraInfinite aparece como um personagem no escritório.
- A atividade das ferramentas e o retorno ao repouso são lidos localmente.
- O escritório compilado roda com Python, sem servidor Node.
