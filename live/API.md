# API local de atendimento

Execute com Node 22.23 e npm run live. Acesse http://127.0.0.1:8787 pelo endereço exato. No primeiro início defina NOTARE_ADMIN_PASSWORD (8 a 256 caracteres, escolha uma senha longa e exclusiva). O login inicial é admin. Remova a variável após o cadastro. Ela não redefine a senha de um banco existente. Senhas usam scrypt com sal individual.

Use uma única instância por NOTARE_HOME. O padrão é .notare na pasta pessoal. Mantenha esse diretório fora do repositório e restrinja as permissões ao usuário do serviço. O arquivo notare.sqlite usa WAL e contém dados pessoais, histórico e anexos sem criptografia própria. A pasta session contém credenciais exclusivas do canal. Proteja também os backups. O administrador aciona connect após iniciar o serviço. Encerrar o servidor preserva a sessão do canal. disconnect solicita desvinculação.

Para proxy reverso local configure NOTARE_ORIGIN com a origem pública HTTPS exata, por exemplo https://atendimento.example.org sem barra final. Preserve Host e Origin e desative o buffering de SSE. A aplicação escuta somente no loopback e ignora X-Forwarded-*. O cookie de oito horas é HttpOnly, SameSite=Strict e Secure com origem HTTPS. Reiniciar o servidor invalida sessões web.

## Protocolo

- GET /api/state requer sessão. O JSON contém me, users, chats, shortcuts, settings, wa e audit. Cada conversa inclui messages e records. IDs são strings. Datas são milissegundos Unix. A consulta opcional q filtra conversas por nome, telefone, CPF/CNPJ, protocolo, etiquetas, texto, notas ou registros. A busca ignora caixa e acentos.
- GET /api/events requer sessão. Cada evento message indica que o cliente deve consultar o estado novamente. Há um evento inicial e comentários de manutenção.
- GET /api/media/:id verifica o setor atual da conversa. Imagens JPEG, PNG, GIF e WebP, PDF e alguns áudios podem abrir no navegador. Outros tipos são enviados como download. O limite por BLOB recebido é 10 MiB.
- POST /api/action exige Origin correspondente e application/json até 128 KiB com action e os campos abaixo no mesmo objeto. Retorna o estado completo permitido após a ação. logout retorna me nulo e listas vazias. Erros têm um campo error textual. 401 indica sessão ou credenciais inválidas, 403 acesso negado, 409 conflito e 429 limite de tentativas.

## Ações e permissões

- login(login,password) aceita login sem distinção entre maiúsculas e minúsculas. logout() invalida a sessão.
- Somente admin pode executar user(id opcional,name,jobTitle,login,password,role,active), connect(), disconnect() e settings(settings). A senha é obrigatória na criação e opcional na edição. role é admin ou um ID de setor. sectors opcional lista de 1 a 20 IDs autorizados. Sem a lista vale o setor de role. Alterar usuário revoga as outras sessões dele. Desativação ou perda de acesso devolve à fila somente os atendimentos abertos afetados. O administrador não pode desativar ou rebaixar a própria conta.
- Admin vê todos os setores, o QR e as últimas 500 entradas de auditoria. A trilha completa fica no banco. Demais usuários veem conversas, documentos e atalhos dos setores autorizados e o diretório da equipe sem os logins alheios.
- start(phone,name) abre contato único com telefone internacional de 7 a 15 dígitos, na fila do setor do autor (triagem para admin). Não envia texto. Entradas de novos contatos vão à fila de triagem. Cada conta conectada mantém seu próprio histórico por contato.
- claim(chatId) exige conversa aberta e livre no setor visível. A atualização condicional sob transação imediata permite um único vencedor. reopen(chatId) devolve uma conversa encerrada à fila do último setor. Uma nova mensagem recebida também reabre, exceto resposta à avaliação. Ambas limpam closedAt.
- Apenas responsável ou admin, em conversa aberta, podem usar transfer(chatId,sector,ownerId), close(chatId), send(chatId,text), note(chatId,text), edit(chatId,name,cpf,tags) e record(chatId,record). Transferência exige destinatário ativo do setor ou admin, ou null para fila. A nota de transferência acompanha o histórico. close grava closedAt e libera o responsável. tags é uma lista de textos. Notas são internas. Um envio failed ou pending após interrupção pode ter chegado ao destino. Confira antes de repetir.
- record contém type (pedido, agenda, daje ou protesto), title, detail, dueAt (data ou null), status e id somente na edição. shortcut(shortcut) recebe sector, key, text e id somente na edição. deleteShortcut(id) remove o atalho. A equipe pode gerir atalhos dos setores autorizados.
- settings contém awayEnabled booleano, awayText e horas start e end em HH:mm, início anterior ao fim, horário da Bahia, todos os dias. A automação começa desligada. Quando habilitada, responde fora do intervalo de expediente, com o canal online e mensagem recebida a até cinco minutos da hora atual. Há no máximo uma tentativa de aviso de ausência por contato a cada 12 horas, inclusive após falha. Não há disparo retroativo.

A resposta de estado carrega o histórico visível inteiro sem bytes dos anexos. Avalie volume e retenção antes de uso institucional. Rode node --test tests/live-api.cjs para testar localmente sem conectar um telefone.

## Fluxo de atendimento

A ação settings aceita atualizações parciais. Os campos omitidos mantêm o valor anterior. O administrador pode configurar os seguintes campos além do aviso de ausência.

- flowEnabled é booleano, inicialmente false. A ativação não dispara mensagens para conversas já abertas.
- welcomeText e claimText recebem até 2048 caracteres cada. claimText deve incluir {nome}, substituído pelo nome público e a função cadastrada de quem assumir.
- services é uma lista ordenada de 1 a 30 objetos {label,sector}. Cada nome de até 100 caracteres precisa ser único sem distinguir caixa e acentos. Use IDs de state.sectors. Números e comandos de saída humana são reservados.

Com o fluxo ativo, o primeiro contato recebido em cada novo ciclo, online e com até cinco minutos de diferença do relógio local, recebe o menu e o protocolo de atendimento. O aviso de ausência, quando devido, acompanha o menu. A escolha usa o número ou o nome do menu apresentado. O zero encaminha à equipe. Resposta desconhecida ou mídia nessa etapa também segue para triagem humana. A conversa guarda service ou uma string vazia. Ao assumir, o atendente interrompe o menu e o canal online envia a saudação. Desativar descarta menus pendentes.

Cada abertura ou reabertura gera um identificador local único em chat.protocol. Esse protocolo de atendimento não formaliza ato. Transferir preserva o identificador. edit ignora o antigo campo protocol. chat.protocols lista {protocol,startedAt,closedAt,ownerId} em ordem cronológica. A migração registra um ciclo por conversa existente e guarda o protocolo manual em legacyProtocol. A consulta q inclui protocolos atuais, anteriores e manuais. A migração não reconstrói ciclos nem autores já perdidos.

No fechamento com fluxo ativo e canal online, o cliente recebe o protocolo e pode responder com um número de 1 a 5. Enquanto a conversa permanecer encerrada com essa solicitação, respostas de um ou dois dígitos são tratadas separadamente. Apenas a primeira válida conta. Uma mensagem de texto inicia novo ciclo. A nota fica associada ao responsável no fechamento ou, na ausência dele, a quem encerrou. O estado e as páginas de histórico omitem as respostas identificadas pelo ID do canal.

As mensagens locais guardam authorName no momento do registro. Para mensagens anteriores à migração, usa-se o nome disponível na migração. O canal recebe a identificação em negrito na primeira linha, por exemplo `*Henrique Campos - Escrevente autorizado:*`, seguida de quebra de linha e texto. A função jobTitle é independente de role e login. Contas antigas sem função usam somente o nome. O campo authorJobTitle preserva a função da saída humana. O painel recebe o texto sem esse prefixo. Mensagens automáticas têm authorName igual a Atendimento automático e userId nulo. Somente saídas com userId indicam resposta humana para o SLA. Notas internas nunca são enviadas.

Todos os usuários autenticados recebem ranking com {userId,name,jobTitle,role,active,avatarUrl,loggedMs,finished,ratingCount,ratingAvg}. A média fica nula sem avaliação. Os totais acumulam ciclos encerrados mesmo com o fluxo desligado. loggedMs mede presença com SSE ativo por usuário, compartilhada entre abas e sessões. Logout, expiração e fechamento da última conexão interrompem a contagem. O servidor registra intervalos a cada ping de 25 segundos e nas mudanças de presença. Uma interrupção abrupta pode perder o último intervalo. O tempo offline entre reinícios não é contabilizado.

## Perfil do usuário e foto

Qualquer usuário autenticado pode editar seus próprios dados com a ação profile(name,jobTitle,currentPassword opcional,newPassword opcional) e remover sua foto com removeAvatar(). POST /api/user-photo recebe imagem binária JPEG, PNG ou WebP até 2 MiB (validada por assinatura de bytes) e retorna o estado atualizado. GET /api/user-photo/:id entrega a foto autenticada com Cache-Control private, no-store. O campo avatarUrl é sincronizado em me, users e ranking.

## Conta conectada e acesso às conversas

O login da equipe e a conexão do WhatsApp são independentes. O acesso às conversas exige wa.status igual a online, wa.accountPhone com os dígitos do número autenticado e wa.sessionId da conexão atual. Sem conexão válida, o estado omite as conversas e as rotas de conversa retornam HTTP 503 para usuários autenticados.

Ao mudar de sessão, descarte respostas pendentes, páginas, anexos e seleções da sessão anterior. Mesmo que o contato tenha o mesmo telefone, o servidor separa os registros por conta. Os dados antigos sem identificação de conta ficam preservados fora da consulta.

O acervo exibe as mensagens que o WhatsApp disponibilizou para sincronização. Notas e registros operacionais locais não completam lacunas do acervo. O fim da paginação indica o fim dos dados disponíveis naquele momento. Não garante que todas as mensagens do aparelho tenham sido recebidas.

## Histórico e foto

GET /api/history?chatId=... aceita before opcional com o cursor opaco nextBefore da página anterior. Retorna {messages,nextBefore} com até 100 itens. A ação history(chatId) solicita importação anterior à mensagem mais antiga e retorna o estado normal. Consulte a página novamente após a importação. Lotes históricos não acionam o fluxo de atendimento. O servidor agrupa os avisos de atualização do acervo via SSE.

GET /api/photo?chatId=... retorna imagem ou 204, com Cache-Control private, no-store. A sessão e o setor são verificados novamente após a busca. Foto e histórico exigem a mesma visibilidade da conversa que os anexos.

Execute node --test tests/flow.cjs tests/live-api.cjs para validar o backend com canal simulado e dados temporários.

## Aceite, edição e exclusão

Mesmo com flowEnabled desligado, claim envia uma saudação de continuidade no canal online. Transferir envia um aviso automático e define transferPending como true, ownerId como null e pendingOwnerId como o ID indicado ou null para a fila. Somente o destinatário indicado pode aceitar uma transferência nominal por claim. O aceite libera as ações de atendimento e limpa a pendência. A desativação ou perda de acesso do destinatário devolve a pendência à fila.

Cada mensagem inclui external, editedAt, deletedAt, canEdit e canDelete. As ações editMessage(chatId,messageId,text) e deleteMessage(chatId,messageId) exigem visibilidade no setor e permitem operar sobre a própria saída humana enviada com ID externo ou sobre mensagens automáticas do atendimento pelo responsável/admin. Mídias enviadas aceitam exclusão, mas não edição textual. A edição usa a assinatura da época do envio. O canal decide se a operação é suportada. Em falha de envio, a API retorna 502 e mantém o conteúdo anterior. A auditoria registra horário, autor, operação, IDs e resultado sem o texto. O sucesso indica solicitação enviada, sem confirmação de alteração no aparelho do destinatário. Ao solicitar exclusão com sucesso, o servidor limpa o conteúdo local e exclui a cópia sincronizada correspondente. O registro local conserva os identificadores e deletedAt.

GET /api/whatsapp?q=&offset=0 retorna contacts, more e syncing. GET /api/history aceita também phone, before e q. As ações history com phone, recoverMedia com phone e messageId e archiveSend com phone, name opcional e text operam no arquivo sincronizado. POST /api/send-media?chatId=... ou ?phone=... envia arquivos e áudios (até 10 MiB, com X-File-Name, X-Caption e X-Ptt opcionais) autenticados e com assinatura do remetente por padrão. GET /api/archive-media/:id exige autenticação. Admin pode consultar contatos diretos sincronizados. Demais usuários precisam de conversa local no setor autorizado.

## Fila e equipe

- state.sectors contém {id,label} em ordem. Admin usa sector(id?,label) para criar ou renomear até 20 setores e deleteSector(id) para excluir. Triagem é obrigatória. Conversas abertas ou usuários ativos sem outro setor impedem a exclusão. Conversas encerradas e serviços passam à triagem e os atalhos do setor são removidos.
- users inclui sectors, availability, online (SSE), openChats e pendingTransfers. availability(status) aceita available, pause e lunch. Apenas available acumula loggedMs.
- transfer(chatId,sector,ownerId?,note?,service?,priority?) registra transferNote, transferBy, transferAt, transferFromSector e transferFromOwnerId. claim preserva a passagem até close ou reopen. settings.transferTimeoutMin (inteiro de 0 a 120, zero desativa) libera a reserva nominal ao expirar e mantém a transferência na fila. Só claim atribui uma conversa da fila, inclusive para responder pelo acervo.
- release(chatId,note?) devolve à fila. declineTransfer(chatId,reason?,mode?) permite ao destinatário, admin ou setor sem reserva devolver à origem (origin, padrão se válida) ou manter na fila atual (queue). reassign(chatId,sector?,ownerId?,note?) permite ao admin solicitar novo aceite ou liberar na fila sem destinatário. Essas operações são internas. Notas aceitam até 1000 caracteres e motivos até 500.
- priority(chatId,priority) aceita normal, legal ou urgent. service(chatId,service) define o assunto do ciclo aberto em até 100 caracteres. Ambos também são opcionais em edit. waitingSince marca o início da última sequência recebida sem saída válida, ignorando notas e falhas. awaitingReply exige sequência pendente e conversa aberta. Sem mensagens na fila, waitingSince usa createdAt.
- send aceita replyToId e send-media com chatId aceita X-Reply-To. Informe uma mensagem da conversa que não seja nota nem esteja apagada. replyTo é nulo ou {id,external,authorName,text,direction}, com até 240 caracteres e id nulo para citações recebidas sem referência local.

## Privacidade e sincronização

GET /api/state inclui allActive com os atendimentos abertos de todos os setores, do mais recente ao mais antigo. Cada resumo traz contato, setor, responsável, transferência, serviço, prioridade, protocolo, tempos de espera, privateToOther e canOpen. Não inclui mensagens ou registros. Sem sessão, allActive é vazio.

chats contém os detalhes acessíveis. Durante o atendimento, só o responsável e administradores têm acesso. Uma transferência nominal reserva os detalhes ao destinatário e aos administradores. O bloqueio vale também para o acervo, histórico por telefone ou ID, fotos, anexos e alterações (403). Administradores podem ter privateToOther e canOpen verdadeiros ao mesmo tempo.

POST /api/action com openWhatsapp(phone,name?) consulta a conversa existente sem alterar o responsável ou cria uma conversa na fila de triagem, sem mensagens automáticas. A criação exige acesso à triagem ou administração. Apenas claim atribui o atendimento.

wa.syncing, wa.syncedChats, wa.syncedMessages e wa.lastSyncAt indicam o progresso. GET /api/events avisa quando chegam lotes do acervo. history com chatId retorna 502 com o motivo informado pelo canal em caso de falha. Saídas do aparelho entram apenas em conversas existentes.

## Assinatura e modo fantasma

profile e user aceitam signature opcional de até 160 caracteres, sem asterisco ou quebra de linha. O valor aparece em me e users. Uma string vazia restaura o nome e a função. Para omitir a assinatura em um envio, use unsigned=true em send ou archiveSend, ou o cabeçalho X-Unsigned: 1 em POST /api/send-media. Nesse modo o áudio segue sem texto prévio. O histórico interno mantém unsigned e a autoria. Edições preservam o modo e a assinatura original.
