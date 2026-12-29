# Liberação do Notare

Situação inicial: piloto local. Registre data, versão, responsável e resultado de cada etapa em ambiente privado. Não anexe credenciais, QR, dados de clientes ou capturas reais a issues públicas.

## Antes de vincular

- [ ] Escolher servidor único, domínio HTTPS e acesso restrito à equipe (rede interna ou VPN). Validar o certificado e a atualização simultânea de duas estações através do proxy.
- [ ] Criar usuários individuais para Triagem, Notas e Protesto. Reservar admin à administração. Testar saída, revogação e bloqueio de acesso a conversas e documentos de outro setor.
- [ ] Treinar com o index.html da raiz. Para o piloto, usar outro diretório NOTARE_HOME e número dedicado. Não importar dados do navegador.

## Ensaio com dois celulares autorizados

1. Registrar modelo, sistema e versão do WhatsApp. Usar Android e iOS, alternando os papéis na segunda rodada. No painel administrativo gerar o QR e vincular o aparelho A. Manter resposta automática desligada.
2. Pelo B enviar texto fictício, imagem, PDF e áudio. Confirmar uma única conversa, visualização, reprodução e download. Testar também arquivo acima de 10 MiB e mensagem de grupo. Não abrir arquivos de origem desconhecida.
3. Em duas estações tentar assumir ao mesmo tempo. Apenas uma deve conseguir. Conferir assinatura e entrega no B, nota interna invisível ao B e transferência para outro setor. Conferir histórico e auditoria.
4. Criar pedido, agenda e DAJE. Pesquisar um termo único e testar atalho, etiquetas, avisos e teclado. Encerrar e conferir CSV e impressão. O SLA considera só conversas respondidas, em tempo corrido, uma vez por conversa. Verificar separadamente a fila sem resposta.
5. Interromper a rede, restaurar e conferir conexão, duplicatas e pendências antes de reenviar. Reiniciar o serviço, entrar novamente e reconectar pelo painel. Testar início de conversa com outro contato autorizado. Conferir o aparelho vinculado e remover o vínculo ao terminar.
6. Validar navegação com TalkBack, VoiceOver e NVDA. Registrar falhas sem dados identificáveis.

## Decisão do canal

Baileys é uma conexão não oficial. Um número dedicado limita o impacto de eventual bloqueio, mas não garante continuidade. Avaliar com a administração o custo, o suporte e a disponibilidade do canal oficial antes da operação institucional. A caixa Cloud separada não assume a fila automaticamente. Definir telefone alternativo e responsável pela conciliação manual em caso de indisponibilidade.

## Privacidade e continuidade

- [ ] Administração e encarregado devem revisar o aviso exibido no painel, identificar responsável e contato, registrar finalidades, dados, compartilhamentos e procedimento para solicitações e incidentes.
- [ ] Aprovar separadamente prazos, marco inicial, exceções e responsáveis pelo descarte de mensagens, anexos, registros, auditoria, exportações e backups. Documentar e testar o descarte em cópia isolada. O piloto não aplica descarte automático do histórico.
- [ ] Restringir a pasta do serviço, proteger disco e cópias externas, validar restauração sem conectar o canal e registrar tempo de recuperação. Não manter a única cópia no servidor.
- [ ] Medir tempo de carga com volume representativo de dados fictícios. A API retorna todo o histórico visível. Se ficar lento, paginar antes da ampliação.
- [ ] Em falha grave, suspender envios, desligar automações, desconectar a conta, preservar evidências e acionar o atendimento alternativo. Antes de retomar, reconciliar mensagens pendentes e verificar permissões.

Somente registrar a virada após ensaio concluído, restauração verificada e aprovação da administração. Definir responsável pelo primeiro plantão e pela reversão.
